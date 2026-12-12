(() => {
  'use strict';

  /**
   * weather.js — 免 API Key 天氣同步與參考模組（Open-Meteo）
   *
   * 設計原則：
   * 1. 100% 純前端免費開源（Open-Meteo Geocoding / Forecast / Archive），無需任何 API Key。
   * 2. 16 天內行程呼叫 Forecast API 取得精準預報與降雨機率；超過 16 天的遠期行程自動降級呼叫
   *    Archive API 查詢「去年同期」歷史天氣並清楚標註「去年同期參考」。
   * 3. 查詢結果快取於 trip.weatherCache，隨 localStorage 與 cloud-sync.js 自動持久化與跨裝置同步；
   *    離線或未設定目的地城市時優雅隱藏，絕不阻塞既有功能。
   */

  const FORECAST_TTL_MS = 3 * 3600 * 1000; // 預報快取 3 小時
  const ARCHIVE_TTL_MS = 7 * 24 * 3600 * 1000; // 歷史參考快取 7 天
  const FORECAST_MAX_DAYS_AHEAD = 15; // 含今日共 16 天

  const inFlightKeys = new Set();
  const app = () => window.TravelApp;

  // ==================== DATE HELPERS ====================
  function toIsoDate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseIsoDate(iso) {
    if (!iso || typeof iso !== 'string') return null;
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function addDaysIso(iso, deltaDays) {
    const dt = parseIsoDate(iso);
    if (!dt) return '';
    dt.setDate(dt.getDate() + deltaDays);
    return toIsoDate(dt);
  }

  function shiftYearIso(iso, deltaYears) {
    const dt = parseIsoDate(iso);
    if (!dt) return '';
    const targetYear = dt.getFullYear() + deltaYears;
    const month = dt.getMonth();
    const day = dt.getDate();
    // 閏年 2/29 安全退回 2/28
    const safeDay = month === 1 && day === 29 ? 28 : day;
    return toIsoDate(new Date(targetYear, month, safeDay));
  }

  function enumerateTripDates(trip) {
    if (!trip?.startDate) return [];
    const totalDays = Math.min(Math.max(app()?.getTripDays?.() || 1, 1), 31);
    const list = [];
    for (let i = 0; i < totalDays; i++) {
      const iso = addDaysIso(trip.startDate, i);
      if (iso) list.push(iso);
    }
    return list;
  }

  function getIsoDateForTripDay(trip, dayNum) {
    if (!trip?.startDate) return '';
    const offset = Math.max(0, (Number(dayNum) || 1) - 1);
    return addDaysIso(trip.startDate, offset);
  }

  // ==================== WMO WEATHER CODE MAPPING ====================
  function mapWmoCode(code) {
    const n = Number(code);
    if (!Number.isFinite(n)) {
      return { icon: '🌤️', label: '多雲', journalKey: 'cloudy' };
    }
    if (n === 0 || n === 1) {
      return { icon: '☀️', label: '晴朗', journalKey: 'sunny' };
    }
    if (n === 2) {
      return { icon: '⛅', label: '晴時微風', journalKey: 'breeze' };
    }
    if (n === 3 || n === 45 || n === 48) {
      return { icon: '☁️', label: '多雲／陰', journalKey: 'cloudy' };
    }
    if ((n >= 51 && n <= 67) || (n >= 80 && n <= 82)) {
      return { icon: '🌧️', label: '有雨', journalKey: 'rainy' };
    }
    if ((n >= 71 && n <= 77) || n === 85 || n === 86) {
      return { icon: '❄️', label: '降雪', journalKey: 'rainy' };
    }
    if (n >= 95 && n <= 99) {
      return { icon: '⛈️', label: '雷陣雨', journalKey: 'rainy' };
    }
    return { icon: '🌤️', label: '多雲', journalKey: 'cloudy' };
  }

  // ==================== OPEN-METEO API CALLS (ZERO API KEY) ====================
  async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function getTripQueryMeta(trip) {
    const city = String(trip?.destinationCity || '').trim();
    const country = String(trip?.country || '').trim();
    const queryName = city || country;
    return {
      city,
      country,
      queryName,
      queryKey: queryName ? `${city}|${country}` : '',
    };
  }

  async function geocodeDestination(city, country) {
    const primaryName = city || country;
    if (!primaryName) return null;

    const trySearch = async (name, lang) => {
      const langParam = lang ? `&language=${encodeURIComponent(lang)}` : '';
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6${langParam}&format=json`;
      const data = await fetchJsonWithTimeout(url);
      return Array.isArray(data?.results) ? data.results : [];
    };

    let results = await trySearch(primaryName, 'zh');
    if (results.length === 0) {
      results = await trySearch(primaryName, '');
    }
    if (results.length === 0 && city && country) {
      results = await trySearch(`${city} ${country}`, '');
    }
    if (results.length === 0) return null;

    // 若有填國家名稱，優先匹配同國家結果
    const normalizedCountry = country.toLowerCase();
    const matched =
      (normalizedCountry &&
        results.find((r) => String(r.country || '').toLowerCase().includes(normalizedCountry))) ||
      results[0];

    return {
      lat: Number(matched.latitude),
      lon: Number(matched.longitude),
      resolvedName: matched.name || primaryName,
    };
  }

  async function fetchForecastRange(lat, lon, startIso, endIso) {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&start_date=${encodeURIComponent(startIso)}&end_date=${encodeURIComponent(endIso)}`;
    const data = await fetchJsonWithTimeout(url);
    const daily = data?.daily;
    if (!daily || !Array.isArray(daily.time)) return {};

    const out = {};
    for (let i = 0; i < daily.time.length; i++) {
      const iso = daily.time[i];
      const tMax = daily.temperature_2m_max?.[i];
      const tMin = daily.temperature_2m_min?.[i];
      if (!Number.isFinite(Number(tMax)) || !Number.isFinite(Number(tMin))) continue;
      out[iso] = {
        code: Number(daily.weather_code?.[i] ?? 0),
        tMax: Math.round(Number(tMax)),
        tMin: Math.round(Number(tMin)),
        precipProb: Number.isFinite(Number(daily.precipitation_probability_max?.[i]))
          ? Math.round(Number(daily.precipitation_probability_max[i]))
          : null,
        source: 'forecast',
      };
    }
    return out;
  }

  async function fetchArchiveRange(lat, lon, tripDates, shiftBackOneYear) {
    if (!Array.isArray(tripDates) || tripDates.length === 0) return {};
    const queryDates = tripDates.map((d) => (shiftBackOneYear ? shiftYearIso(d, -1) : d));
    const startIso = queryDates[0];
    const endIso = queryDates[queryDates.length - 1];

    const url =
      `https://archive-api.open-meteo.com/v1/archive?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&timezone=auto&start_date=${encodeURIComponent(startIso)}&end_date=${encodeURIComponent(endIso)}`;
    const data = await fetchJsonWithTimeout(url);
    const daily = data?.daily;
    if (!daily || !Array.isArray(daily.time)) return {};

    const byQueryIso = new Map();
    for (let i = 0; i < daily.time.length; i++) {
      const tMax = daily.temperature_2m_max?.[i];
      const tMin = daily.temperature_2m_min?.[i];
      if (!Number.isFinite(Number(tMax)) || !Number.isFinite(Number(tMin))) continue;
      byQueryIso.set(daily.time[i], {
        code: Number(daily.weather_code?.[i] ?? 0),
        tMax: Math.round(Number(tMax)),
        tMin: Math.round(Number(tMin)),
        precipProb: null,
        source: shiftBackOneYear ? 'archive' : 'past',
      });
    }

    const out = {};
    for (let i = 0; i < tripDates.length; i++) {
      const hit = byQueryIso.get(queryDates[i]);
      if (hit) out[tripDates[i]] = hit;
    }
    return out;
  }

  // ==================== CACHE & SYNC ORCHESTRATOR ====================
  function isCacheFreshForTrip(trip, dates, queryKey) {
    const cache = trip?.weatherCache;
    if (!cache || cache.queryKey !== queryKey || !cache.days) return false;
    if (!dates.every((d) => Boolean(cache.days[d]))) return false;

    const age = Date.now() - (Number(cache.fetchedAt) || 0);
    const hasForecast = dates.some((d) => cache.days[d]?.source === 'forecast');
    const ttl = hasForecast ? FORECAST_TTL_MS : ARCHIVE_TTL_MS;
    return age < ttl;
  }

  async function syncTripWeather(trip, { force = false, manual = false } = {}) {
    if (!trip) return false;
    const { city, country, queryKey } = getTripQueryMeta(trip);
    if (!queryKey) {
      if (manual) {
        app()?.showToast?.('請先在「編輯旅程」填寫目的地城市或國家，即可自動取得天氣', 'info');
      }
      renderItineraryWeatherPill();
      return false;
    }

    const dates = enumerateTripDates(trip);
    if (dates.length === 0) return false;

    if (!force && isCacheFreshForTrip(trip, dates, queryKey)) {
      renderItineraryWeatherPill();
      return true;
    }

    if (!navigator.onLine) {
      if (manual) {
        app()?.showToast?.('目前離線中，已顯示本機快取天氣', 'info');
      }
      renderItineraryWeatherPill();
      return false;
    }

    const flightKey = `${trip.id}|${queryKey}|${dates[0]}|${dates[dates.length - 1]}`;
    if (inFlightKeys.has(flightKey)) return false;
    inFlightKeys.add(flightKey);
    setRefreshButtonLoading(true);

    try {
      let lat = trip.weatherCache?.queryKey === queryKey ? Number(trip.weatherCache.lat) : NaN;
      let lon = trip.weatherCache?.queryKey === queryKey ? Number(trip.weatherCache.lon) : NaN;
      let resolvedName = trip.weatherCache?.queryKey === queryKey ? trip.weatherCache.resolvedName : city || country;

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        const geo = await geocodeDestination(city, country);
        if (!geo) {
          if (manual) app()?.showToast?.(`找不到「${city || country}」的天氣地點資訊`, 'info');
          return false;
        }
        lat = geo.lat;
        lon = geo.lon;
        resolvedName = geo.resolvedName;
      }

      const todayIso = toIsoDate(new Date());
      const forecastLimitIso = addDaysIso(todayIso, FORECAST_MAX_DAYS_AHEAD);

      const forecastDates = dates.filter((d) => d >= todayIso && d <= forecastLimitIso);
      const futureArchiveDates = dates.filter((d) => d > forecastLimitIso);
      const pastArchiveDates = dates.filter((d) => d < todayIso);

      const mergedDays = { ...(trip.weatherCache?.queryKey === queryKey ? trip.weatherCache.days : {}) };

      const tasks = [];
      if (forecastDates.length > 0) {
        tasks.push(
          fetchForecastRange(lat, lon, forecastDates[0], forecastDates[forecastDates.length - 1]).then((res) => {
            Object.assign(mergedDays, res);
          })
        );
      }
      if (futureArchiveDates.length > 0) {
        tasks.push(
          fetchArchiveRange(lat, lon, futureArchiveDates, true).then((res) => {
            Object.assign(mergedDays, res);
          })
        );
      }
      if (pastArchiveDates.length > 0) {
        tasks.push(
          fetchArchiveRange(lat, lon, pastArchiveDates, false).then((res) => {
            Object.assign(mergedDays, res);
          })
        );
      }

      await Promise.all(tasks);

      trip.weatherCache = {
        queryKey,
        lat,
        lon,
        resolvedName,
        fetchedAt: Date.now(),
        days: mergedDays,
      };

      app()?.saveState?.();
      const stillOnSameTrip = app()?.getState?.()?.id === trip.id;
      if (stillOnSameTrip) {
        renderItineraryWeatherPill();
        window.TravelJournal?.render?.();
      }

      if (manual && stillOnSameTrip) {
        const hasArchive = dates.some((d) => mergedDays[d]?.source === 'archive');
        app()?.showToast?.(
          hasArchive ? `已更新「${resolvedName}」天氣（遠期採去年同期參考）` : `已更新「${resolvedName}」最新天氣預報`,
          'success'
        );
      }
      return true;
    } catch (err) {
      console.warn('[TravelWeather] 抓取天氣失敗：', err);
      if (manual && app()?.getState?.()?.id === trip.id) {
        app()?.showToast?.('暫時無法連線 Open-Meteo 天氣服務，請稍後再試', 'info');
      }
      return false;
    } finally {
      inFlightKeys.delete(flightKey);
      setRefreshButtonLoading(inFlightKeys.size > 0);
    }
  }

  // ==================== PUBLIC HELPERS & UI RENDERING ====================
  function getWeatherForDay(trip, dayNum) {
    if (!trip?.weatherCache?.days) return null;
    const { queryKey } = getTripQueryMeta(trip);
    if (!queryKey || trip.weatherCache.queryKey !== queryKey) return null;
    const iso = getIsoDateForTripDay(trip, dayNum);
    if (!iso) return null;
    const entry = trip.weatherCache.days[iso];
    if (!entry) return null;
    return {
      ...entry,
      iso,
      meta: mapWmoCode(entry.code),
      cityLabel: trip.weatherCache.resolvedName || trip.destinationCity || trip.country || '',
    };
  }

  function getJournalWeatherForDay(trip, dayNum) {
    const info = getWeatherForDay(trip, dayNum);
    return info?.meta?.journalKey || '';
  }

  function setRefreshButtonLoading(loading) {
    const btn = document.getElementById('btn-refresh-day-weather');
    if (!btn) return;
    btn.disabled = loading;
    btn.classList.toggle('animate-spin', loading);
  }

  function renderItineraryWeatherPill() {
    const wrap = document.getElementById('itinerary-day-weather-wrap');
    const pill = document.getElementById('itinerary-day-weather-pill');
    const refreshBtn = document.getElementById('btn-refresh-day-weather');
    if (!wrap || !pill || !app()) return;

    const trip = app().getState();
    const { queryKey } = getTripQueryMeta(trip);
    if (!queryKey) {
      wrap.classList.add('hidden');
      return;
    }

    wrap.classList.remove('hidden');
    const activeDay = app().getActiveDay();
    const info = getWeatherForDay(trip, activeDay);

    if (!info) {
      pill.textContent = navigator.onLine ? '🌤️ 讀取天氣中...' : '🌤️ 離線無快取';
      pill.title = '免 API Key 即時天氣（Open-Meteo）';
      if (refreshBtn) refreshBtn.classList.remove('hidden');
      return;
    }

    const tempStr = `${info.tMin}°–${info.tMax}°C`;
    let suffix = '';
    if (info.source === 'archive') {
      suffix = ' · 去年同期參考';
    } else if (info.source === 'past') {
      suffix = ' · 歷史天氣';
    } else if (typeof info.precipProb === 'number') {
      suffix = ` · 降雨 ${info.precipProb}%`;
    }

    pill.textContent = `${info.meta.icon} ${tempStr}${suffix}`;
    pill.title = `${info.cityLabel}（${info.iso} ${info.meta.label}）— 資料來源：Open-Meteo`;
    if (refreshBtn) refreshBtn.classList.remove('hidden');
  }

  function refresh() {
    if (!app()) return;
    const trip = app().getState();
    renderItineraryWeatherPill();
    syncTripWeather(trip, { force: false, manual: false });
  }

  function bindEvents() {
    document.getElementById('btn-refresh-day-weather')?.addEventListener('click', () => {
      if (!app()) return;
      syncTripWeather(app().getState(), { force: true, manual: true });
    });
  }

  window.TravelWeather = {
    refresh,
    getWeatherForDay,
    getJournalWeatherForDay,
    mapWmoCode,
  };

  function init() {
    bindEvents();
    refresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();