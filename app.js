(() => {
  'use strict';

  const STORAGE_KEY = 'voyage_journal_app_data_v1';
  const LIVE_RATES_CACHE_KEY = 'voyage_live_rates_cache_v1';

  // ==================== TRIP COVER COLOR THEMES ====================
  const TRIP_COVER_COLORS = {
    sage: {
      label: '森林鼠尾草',
      dot: 'bg-forest-sage',
      strip: 'bg-forest-sage',
      glow: 'bg-forest-sage/10',
      eyebrow: 'bg-forest-sage',
      badgeBg: 'bg-forest-sage-soft',
      badgeText: 'text-forest-sage-dark',
    },
    rose: {
      label: '陶土暖橘',
      dot: 'bg-forest-rose',
      strip: 'bg-forest-rose',
      glow: 'bg-forest-rose/10',
      eyebrow: 'bg-forest-rose',
      badgeBg: 'bg-forest-rose-soft',
      badgeText: 'text-forest-rose-dark',
    },
    slate: {
      label: '霧松青',
      dot: 'bg-forest-slate',
      strip: 'bg-forest-slate',
      glow: 'bg-forest-slate/10',
      eyebrow: 'bg-forest-slate',
      badgeBg: 'bg-forest-slate-soft',
      badgeText: 'text-forest-slate-dark',
    },
    ochre: {
      label: '暖麥金',
      dot: 'bg-forest-ochre',
      strip: 'bg-forest-ochre',
      glow: 'bg-forest-ochre/10',
      eyebrow: 'bg-forest-ochre',
      badgeBg: 'bg-forest-ochre-soft',
      badgeText: 'text-forest-ochre-dark',
    },
    lavender: {
      label: '暮霧灰綠',
      dot: 'bg-forest-lavender',
      strip: 'bg-forest-lavender',
      glow: 'bg-forest-lavender/10',
      eyebrow: 'bg-forest-lavender',
      badgeBg: 'bg-forest-lavender-soft',
      badgeText: 'text-ink-muted',
    },
  };

  // ==================== COLOR & CATEGORY METADATA ====================
  const SPOT_CATEGORIES = {
    景點體驗: { bg: 'bg-forest-sage-soft', text: 'text-ink', dot: 'bg-forest-sage', needsLocation: true },
    美食餐飲: { bg: 'bg-forest-rose-soft', text: 'text-forest-rose-dark', dot: 'bg-forest-rose', needsLocation: true },
    購物逛街: { bg: 'bg-cream-200', text: 'text-ink', dot: 'bg-forest-sage-dark', needsLocation: true },
    住宿入住: { bg: 'bg-forest-lavender-soft', text: 'text-ink', dot: 'bg-forest-lavender', needsLocation: true },
    '航班／班次': { bg: 'bg-forest-slate-soft', text: 'text-ink-muted', dot: 'bg-forest-slate', needsLocation: false, isTransitSemantic: true },
    '通關／交通樞紐': { bg: 'bg-forest-slate-soft', text: 'text-ink', dot: 'bg-forest-slate', needsLocation: true },
    寄放行李: { bg: 'bg-cream-200', text: 'text-ink', dot: 'bg-forest-slate', needsLocation: true, defaultDurationMins: 15 },
    '自由／備忘': { bg: 'bg-forest-ochre-soft/70', text: 'text-forest-ochre-dark', dot: 'bg-forest-ochre', needsLocation: false },
  };
  const LEGACY_SPOT_CATEGORY_MAP = {
    景點: '景點體驗',
    體驗: '景點體驗',
    美食: '美食餐飲',
    咖啡: '美食餐飲',
    購物: '購物逛街',
    住宿: '住宿入住',
    交通移動: '航班／班次',
    交通: '通關／交通樞紐',
    辦理手續: '通關／交通樞紐',
    自由活動: '自由／備忘',
    備忘提醒: '自由／備忘',
  };
  function normalizeSpotCategory(cat) {
    const raw = String(cat || '').trim();
    if (!raw) return '景點體驗';
    return LEGACY_SPOT_CATEGORY_MAP[raw] || raw;
  }
  function isHotelCategory(cat) {
    const c = normalizeSpotCategory(cat);
    return c === '住宿入住' || c === '住宿';
  }
  function isHubOrTransitCategory(cat) {
    const c = normalizeSpotCategory(cat);
    return c === '通關／交通樞紐' || c === '交通' || c === '辦理手續';
  }
  function isFlightOrTransitMoveCategory(cat) {
    const c = normalizeSpotCategory(cat);
    return c === '航班／班次' || c === '交通移動';
  }
  const DEFAULT_SPOT_CATEGORY_NAMES = Object.keys(SPOT_CATEGORIES);
  const CUSTOM_SPOT_CATEGORIES_KEY = 'travel_handbook_custom_categories';
  const ADD_CUSTOM_CATEGORY_SENTINEL = '__ADD_CUSTOM_CATEGORY__';
  const CUSTOM_CATEGORY_BADGE_META = {
    bg: 'bg-forest-sage-soft/90',
    text: 'text-forest-sage-dark',
    dot: 'bg-forest-sage',
    needsLocation: true,
  };

  let customSpotCategoryObjectsCache = null;

  // 相容舊版 string[] 與新版 { name, needsLocation }[]（附記憶體快取，寫入時自動失效）
  function loadCustomSpotCategoryObjects() {
    if (Array.isArray(customSpotCategoryObjectsCache)) {
      return customSpotCategoryObjectsCache;
    }
    try {
      const raw = localStorage.getItem(CUSTOM_SPOT_CATEGORIES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) {
        customSpotCategoryObjectsCache = [];
        return customSpotCategoryObjectsCache;
      }
      const seen = new Set(DEFAULT_SPOT_CATEGORY_NAMES);
      const clean = [];
      for (const item of parsed) {
        const isObj = item && typeof item === 'object';
        const name = String(isObj ? item.name : item || '').trim().slice(0, 12);
        const needsLocation = isObj ? item.needsLocation !== false : true;
        if (name && !seen.has(name)) {
          seen.add(name);
          clean.push({ name, needsLocation });
        }
      }
      customSpotCategoryObjectsCache = clean;
      return clean;
    } catch {
      customSpotCategoryObjectsCache = [];
      return customSpotCategoryObjectsCache;
    }
  }

  function loadCustomSpotCategories() {
    return loadCustomSpotCategoryObjects().map((c) => c.name);
  }

  function saveCustomSpotCategoryObjects(list) {
    const seen = new Set(DEFAULT_SPOT_CATEGORY_NAMES);
    const clean = [];
    for (const item of Array.isArray(list) ? list : []) {
      const isObj = item && typeof item === 'object';
      const name = String(isObj ? item.name : item || '').trim().slice(0, 12);
      const needsLocation = isObj ? item.needsLocation !== false : true;
      if (name && !seen.has(name)) {
        seen.add(name);
        clean.push({ name, needsLocation });
      }
    }
    customSpotCategoryObjectsCache = clean;
    try {
      localStorage.setItem(CUSTOM_SPOT_CATEGORIES_KEY, JSON.stringify(clean));
    } catch {}
    return clean;
  }

  function saveCustomSpotCategories(list) {
    return saveCustomSpotCategoryObjects(list).map((c) => c.name);
  }

  function getAllSpotCategoryNames() {
    return [...DEFAULT_SPOT_CATEGORY_NAMES, ...loadCustomSpotCategories()];
  }

  function categoryNeedsLocation(categoryName) {
    const name = String(categoryName || '').trim();
    const norm = normalizeSpotCategory(name);
    if (SPOT_CATEGORIES[norm]) return SPOT_CATEGORIES[norm].needsLocation !== false;
    const custom = loadCustomSpotCategoryObjects().find((c) => c.name === name);
    if (custom) return custom.needsLocation !== false;
    return true;
  }

  function spotNeedsLocation(spot) {
    if (!spot) return false;
    if (typeof spot.needsLocation === 'boolean') return spot.needsLocation;
    return categoryNeedsLocation(spot.category || '景點');
  }

  function getSpotCategoryMeta(categoryName) {
    return SPOT_CATEGORIES[normalizeSpotCategory(categoryName)] || CUSTOM_CATEGORY_BADGE_META;
  }

  // PACKING_CATEGORIES moved to packing.js; EXPENSE_CATEGORIES moved to expenses.js

  // ==================== CURRENCY METADATA & REFERENCE RATES (TO MOP) ====================
  const CURRENCIES = {
    MOP: { symbol: 'MOP $', name: '澳門元', rateToMop: 1 },
    HKD: { symbol: 'HK$', name: '港幣', rateToMop: 1.03 },
    TWD: { symbol: 'NT$', name: '新台幣', rateToMop: 0.25 },
    CNY: { symbol: '¥', name: '人民幣', rateToMop: 1.11 },
    JPY: { symbol: '¥', name: '日圓', rateToMop: 0.052 },
    KRW: { symbol: '₩', name: '韓元', rateToMop: 0.0058 },
    THB: { symbol: '฿', name: '泰銖', rateToMop: 0.23 },
    USD: { symbol: 'US$', name: '美元', rateToMop: 8.05 },
    EUR: { symbol: '€', name: '歐元', rateToMop: 8.70 },
    GBP: { symbol: '£', name: '英鎊', rateToMop: 10.20 },
    SGD: { symbol: 'S$', name: '新幣', rateToMop: 5.98 },
    MYR: { symbol: 'RM', name: '馬幣', rateToMop: 1.82 },
    VND: { symbol: '₫', name: '越南盾', rateToMop: 0.00032 },
    CHF: { symbol: 'CHF', name: '瑞士法郎', rateToMop: 9.12 },
    AUD: { symbol: 'A$', name: '澳幣', rateToMop: 5.25 },
    NZD: { symbol: 'NZ$', name: '紐幣', rateToMop: 4.82 },
    CAD: { symbol: 'CA$', name: '加幣', rateToMop: 5.85 },
  };

  function formatPrecisionRate(rate) {
    const num = Number(rate);
    if (!Number.isFinite(num) || num <= 0) return 1;
    if (num < 0.01) return Number(num.toFixed(6));
    if (num < 0.1) return Number(num.toFixed(5));
    return Number(num.toFixed(4));
  }

  function getReferenceRate(localCode, homeCode) {
    if (localCode === homeCode) return 1;
    const localToMop = CURRENCIES[localCode]?.rateToMop || 1;
    const homeToMop = CURRENCIES[homeCode]?.rateToMop || 1;
    return formatPrecisionRate(localToMop / homeToMop);
  }

  // ==================== LIVE EXCHANGE RATE API (KEYLESS + DUAL FALLBACK + CACHE) ====================
  function loadRatesCache() {
    try {
      const raw = localStorage.getItem(LIVE_RATES_CACHE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveRatesCache(homeCode, ratesMap, updatedDate) {
    try {
      const cache = loadRatesCache();
      cache[homeCode] = {
        rates: ratesMap,
        updatedAt: updatedDate,
      };
      localStorage.setItem(LIVE_RATES_CACHE_KEY, JSON.stringify(cache));
    } catch (err) {
      console.warn('無法寫入匯率快取：', err);
    }
  }

  function getCachedPairRate(homeCode, localCode) {
    if (homeCode === localCode) return { rate: 1, updatedAt: formatDateInput(new Date()) };
    const cache = loadRatesCache();
    const entry = cache[homeCode];
    const perHome = Number(entry?.rates?.[localCode]);
    if (Number.isFinite(perHome) && perHome > 0) {
      return {
        rate: formatPrecisionRate(1 / perHome),
        updatedAt: entry.updatedAt || '',
      };
    }
    return null;
  }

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

  async function fetchLiveRateFromApis(homeCode, localCode) {
    const todayStr = formatDateInput(new Date());

    // 1. Primary Source: open.er-api.com (supports MOP, HKD, TWD, CNY, JPY, KRW, THB, EUR, USD...)
    try {
      const primaryUrl = `https://open.er-api.com/v6/latest/${encodeURIComponent(homeCode)}`;
      const data = await fetchJsonWithTimeout(primaryUrl, 8000);
      const rawPerHome = Number(data?.rates?.[localCode]);
      if (data?.result === 'success' && Number.isFinite(rawPerHome) && rawPerHome > 0) {
        saveRatesCache(homeCode, data.rates, todayStr);
        return {
          rate: formatPrecisionRate(1 / rawPerHome),
          updatedAt: todayStr,
          source: 'open.er-api',
        };
      }
    } catch (err) {
      console.warn('主匯率來源連線失敗，切換備援來源：', err);
    }

    // 2. Fallback Source: fawazahmed0 currency-api via jsDelivr CDN
    const homeLower = homeCode.toLowerCase();
    const localLower = localCode.toLowerCase();
    const fallbackUrl = `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${encodeURIComponent(homeLower)}.json`;
    const fbData = await fetchJsonWithTimeout(fallbackUrl, 8000);
    const fbRatesLower = fbData?.[homeLower];
    const fbPerHome = Number(fbRatesLower?.[localLower]);

    if (fbRatesLower && Number.isFinite(fbPerHome) && fbPerHome > 0) {
      const upperRates = {};
      Object.keys(CURRENCIES).forEach((code) => {
        const val = Number(fbRatesLower[code.toLowerCase()]);
        if (Number.isFinite(val) && val > 0) upperRates[code] = val;
      });
      const dateStr = typeof fbData.date === 'string' && fbData.date ? fbData.date : todayStr;
      saveRatesCache(homeCode, upperRates, dateStr);
      return {
        rate: formatPrecisionRate(1 / fbPerHome),
        updatedAt: dateStr,
        source: 'currency-api',
      };
    }

    throw new Error('所有匯率來源皆無法取得該幣別報價');
  }

  async function syncLiveExchangeRate({ allowCacheFallback = false } = {}) {
    const trip = getActiveTrip();
    const home = getHomeCurrency();
    const local = getLocalCurrency();
    const btn = document.getElementById('btn-reset-rate');

    if (home === local) {
      trip.exchangeRate = 1;
      trip.rateSource = 'live';
      trip.rateUpdatedAt = formatDateInput(new Date());
      saveState();
      renderAll();
      return;
    }

    const originalHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span>🔄 抓取中...</span>';
    }

    try {
      const live = await fetchLiveRateFromApis(home, local);
      trip.exchangeRate = live.rate;
      trip.rateUpdatedAt = live.updatedAt;
      trip.rateSource = 'live';
      saveState();
      renderAll();
      showToast(`✓ 已同步即時匯率：1 ${local} = ${live.rate} ${home}`, 'success');
    } catch (err) {
      console.warn('即時匯率抓取失敗：', err);
      const cached = getCachedPairRate(home, local);
      if (allowCacheFallback && cached) {
        trip.exchangeRate = cached.rate;
        trip.rateUpdatedAt = cached.updatedAt;
        trip.rateSource = 'cache';
        saveState();
        renderAll();
        showToast(`離線模式：已套用上次快取匯率（${cached.updatedAt || '已快取'}）`, 'info');
      } else {
        // Keep current manual or previously cached rate intact; never overwrite with stale hardcoded numbers
        renderCurrencyControls();
        showToast('目前無法連線取得即時匯率，已保留您現有的匯率設定', 'info');
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
      }
    }
  }

  // ==================== SMART SCHEDULE PREFERENCES ====================
  const SCHEDULE_PACE_PRESETS = {
    relaxed: { maxHours: 9, bufferMins: 15, label: '悠閒慢旅' },
    balanced: { maxHours: 11, bufferMins: 10, label: '標準平衡' },
    intensive: { maxHours: 13.5, bufferMins: 5, label: '特種兵打卡' },
  };

  function normalizeSchedulePrefs(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const pace = SCHEDULE_PACE_PRESETS[src.pace] ? src.pace : 'balanced';
    const rawCheckin = Number(src.checkinBufferMins);
    const checkinBufferMins = Number.isFinite(rawCheckin)
      ? Math.max(10, Math.min(90, Math.round(rawCheckin)))
      : 25;
    const travelMode = ['driving', 'transit', 'walking'].includes(src.travelMode) ? src.travelMode : 'transit';
    const rawFallbackTravel = Number(src.fallbackTravelMins);
    const fallbackTravelMins = Number.isFinite(rawFallbackTravel)
      ? Math.max(5, Math.min(120, Math.round(rawFallbackTravel)))
      : 25;
    const onlineRouting = typeof src.onlineRouting === 'boolean' ? src.onlineRouting : true;
    const fallbackHotelName =
      typeof src.fallbackHotelName === 'string' ? src.fallbackHotelName.trim().slice(0, 60) : '';
    return {
      pace,
      checkinBufferMins,
      travelMode,
      fallbackTravelMins,
      onlineRouting,
      fallbackHotelName,
    };
  }

  function getSchedulePrefs(trip = null) {
    const target = trip || getActiveTrip();
    return normalizeSchedulePrefs(target?.schedulePrefs);
  }

  // ==================== DEFAULT BLANK TRIP TEMPLATE ====================
  function createBlankTrip(overrides = {}) {
    const today = new Date();
    const start = overrides.startDate || formatDateInput(today);
    const endDateObj = new Date(today);
    endDateObj.setDate(endDateObj.getDate() + 2);
    const end = overrides.endDate || formatDateInput(endDateObj);

    const homeCur = CURRENCIES[overrides.homeCurrency] ? overrides.homeCurrency : 'MOP';
    const localCur = CURRENCIES[overrides.defaultCurrency]
      ? overrides.defaultCurrency
      : CURRENCIES[overrides.localCurrency]
      ? overrides.localCurrency
      : 'MOP';

    return {
      id: overrides.id || uid('trip'),
      title: typeof overrides.title === 'string' && overrides.title.trim() ? overrides.title.trim() : '我的新旅程',
      destinationCity: typeof overrides.destinationCity === 'string' ? overrides.destinationCity.trim() : '',
      country: typeof overrides.country === 'string' ? overrides.country.trim() : '',
      startDate: start,
      endDate: end >= start ? end : start,
      coverColor: TRIP_COVER_COLORS[overrides.coverColor] ? overrides.coverColor : 'sage',
      tag: typeof overrides.tag === 'string' ? overrides.tag.trim() : '自由行',
      travelers: normalizeTripTravelers(overrides),
      budget: Number(overrides.budget) >= 0 ? Number(overrides.budget) : 0,
      homeCurrency: homeCur,
      localCurrency: localCur,
      defaultCurrency: localCur,
      exchangeRate:
        Number(overrides.exchangeRate) > 0
          ? Number(overrides.exchangeRate)
          : getReferenceRate(localCur, homeCur),
      rateUpdatedAt: typeof overrides.rateUpdatedAt === 'string' ? overrides.rateUpdatedAt : '',
      rateSource: ['live', 'manual', 'cache'].includes(overrides.rateSource) ? overrides.rateSource : '',
      itinerary: [],
      manualOrderDays: [],
      schedulePrefs: normalizeSchedulePrefs(overrides.schedulePrefs),
      packing: [],
      expenses: [],
      vouchers: [],
      reminders: {
        departEveEnabled: true,
        checkinEnabled: true,
        notifiedKeys: [],
      },
      journal: {
        theme: 'japanese',
        palette: 'sage',
        customColor: '#6B8E78',
        font: 'default',
        days: {},
      },
    };
  }

  function createDefaultStore() {
    const initialTrip = createBlankTrip({ title: '我的新旅程', tag: '自由行' });
    return {
      version: 2,
      activeTripId: initialTrip.id,
      trips: [initialTrip],
    };
  }

  // ==================== APP STATE ====================
  // 延後至檔案底部所有 const 宣告完成後再呼叫 loadStore()，避免 TDZ 導致 F5 重整回退空白
  let store = null;
  let uiState = {
    mainTab: 'manager',
    subTab: 'itinerary',
    activeDay: 1,
    itineraryFilter: 'all', // 'all' | 'incomplete'
    packingFilter: '全部',
    expenseFilter: '全部',
    expenseBreakdownMode: 'local', // 'local' | 'mop'
    lastExpenseCurrencyTripId: '',
    lastExpenseDefaultCurrency: '',
  };

  function getActiveTrip() {
    if (!store) {
      store = loadStore();
    }
    if (!store || !Array.isArray(store.trips) || store.trips.length === 0) {
      store = createDefaultStore();
    }
    let found = store.trips.find((t) => t.id === store.activeTripId);
    if (!found) {
      found = store.trips[0];
      store.activeTripId = found.id;
    }
    return found;
  }

  // ==================== UTILITIES ====================
  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function formatDateInput(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDate(dateStr) {
    if (!dateStr) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }

  function getTripDays() {
    const trip = getActiveTrip();
    const start = parseDate(trip.startDate);
    const end = parseDate(trip.endDate);
    if (!start || !end || end < start) return 1;
    const diffMs = end.getTime() - start.getTime();
    return Math.min(Math.max(Math.round(diffMs / 86400000) + 1, 1), 60);
  }

  function clampOrphanedSpotsAfterDateChange(trip = getActiveTrip()) {
    if (!trip || !Array.isArray(trip.itinerary)) return 0;
    const maxDay = getTripDays();
    let moved = 0;
    for (const s of trip.itinerary) {
      if (Number(s.day) > maxDay) {
        s.day = maxDay;
        delete s.order;
        moved++;
      }
    }
    if (uiState.activeDay > maxDay) uiState.activeDay = maxDay;
    return moved;
  }

  function getDateForDay(dayNumber) {
    const trip = getActiveTrip();
    const start = parseDate(trip.startDate);
    if (!start) return '';
    const d = new Date(start);
    d.setDate(d.getDate() + (dayNumber - 1));
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    return `${d.getMonth() + 1}/${d.getDate()} (${weekdays[d.getDay()]})`;
  }

  function getIsoDateForDay(dayNumber) {
    const trip = getActiveTrip();
    const start = parseDate(trip.startDate);
    if (!start) return '';
    const d = new Date(start);
    d.setDate(d.getDate() + (dayNumber - 1));
    return formatDateInput(d);
  }

  function getSortedDaySpots(dayNumber, trip = getActiveTrip()) {
    return (trip?.itinerary || [])
      .filter((s) => Number(s.day) === Number(dayNumber))
      .sort((a, b) => {
        const hasOrderA = typeof a.order === 'number' && Number.isFinite(a.order);
        const hasOrderB = typeof b.order === 'number' && Number.isFinite(b.order);
        if (hasOrderA && hasOrderB) {
          if (a.order !== b.order) return a.order - b.order;
        } else if (hasOrderA !== hasOrderB) {
          return hasOrderA ? -1 : 1;
        }
        const minA = parseTimeToMinutes(a.time);
        const minB = parseTimeToMinutes(b.time);
        if (minA !== null && minB !== null && minA !== minB) return minA - minB;
        if (minA !== null && minB === null) return -1;
        if (minA === null && minB !== null) return 1;
        return (a.time || '').localeCompare(b.time || '');
      });
  }

  function isDayManuallyOrdered(trip, dayNum) {
    return Array.isArray(trip?.manualOrderDays) && trip.manualOrderDays.includes(Number(dayNum));
  }

  function markDayManuallyOrdered(trip, dayNum) {
    if (!trip) return;
    if (!Array.isArray(trip.manualOrderDays)) trip.manualOrderDays = [];
    const d = Number(dayNum);
    if (!trip.manualOrderDays.includes(d)) trip.manualOrderDays.push(d);
  }

  function clearDayManuallyOrdered(trip, dayNum) {
    if (!trip || !Array.isArray(trip.manualOrderDays)) return;
    const d = Number(dayNum);
    trip.manualOrderDays = trip.manualOrderDays.filter((x) => x !== d);
  }

  function parseTimeToMinutes(timeStr) {
    if (typeof timeStr !== 'string' && typeof timeStr !== 'number') return null;
    const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
      return null;
    }
    return h * 60 + m;
  }

  function isTimeEarlier(timeA, timeB) {
    const a = parseTimeToMinutes(timeA);
    const b = parseTimeToMinutes(timeB);
    if (a === null || b === null) return false;
    return a < b;
  }

  function moveSpotInDay(spotId, delta) {
    const trip = getActiveTrip();
    const daySpots = getSortedDaySpots(uiState.activeDay, trip);
    const idx = daySpots.findIndex((s) => s.id === spotId);
    if (idx === -1) return;

    let targetIdx = idx + delta;
    if (uiState.itineraryFilter === 'incomplete') {
      const step = delta < 0 ? -1 : 1;
      targetIdx = idx + step;
      while (targetIdx >= 0 && targetIdx < daySpots.length && daySpots[targetIdx].completed) {
        targetIdx += step;
      }
    }
    if (targetIdx < 0 || targetIdx >= daySpots.length) return;

    // 保留各景點原本時間，僅透過 order 欄位更新顯示順序
    const [moved] = daySpots.splice(idx, 1);
    daySpots.splice(targetIdx, 0, moved);
    daySpots.forEach((s, i) => {
      s.order = i;
    });

    markDayManuallyOrdered(trip, uiState.activeDay);
    saveState();
    renderAll();
    showToast('已調整顯示順序，各景點時間未變動', 'info');
  }

  function reorderSpotWithinDay(draggedId, targetId, placeAfter) {
    if (!draggedId || !targetId || draggedId === targetId) return;
    const trip = getActiveTrip();
    const daySpots = getSortedDaySpots(uiState.activeDay, trip);
    const fromIdx = daySpots.findIndex((s) => s.id === draggedId);
    if (fromIdx === -1) return;

    const [moved] = daySpots.splice(fromIdx, 1);
    let toIdx = daySpots.findIndex((s) => s.id === targetId);
    if (toIdx === -1) return;
    if (placeAfter) toIdx += 1;

    daySpots.splice(toIdx, 0, moved);
    // 僅更新 order，保留每個景點原本預約的時間不覆蓋
    daySpots.forEach((s, i) => {
      s.order = i;
    });

    markDayManuallyOrdered(trip, uiState.activeDay);
    saveState();
    renderAll();
    showToast('已調整顯示順序，各景點時間未變動', 'info');
  }

  function moveSpotToAnotherDay(spotId, targetDay) {
    const trip = getActiveTrip();
    const d = Number(targetDay);
    const spot = trip.itinerary.find((s) => s.id === spotId);
    if (!spot || !Number.isInteger(d) || d < 1 || d > getTripDays()) return;
    if (Number(spot.day) === d) return;

    const oldDay = Number(spot.day);
    const targetDaySpots = getSortedDaySpots(d, trip);
    // 跨日規則：放入目標日末尾，保留原時間（若原時間為空則補 10:00）
    spot.day = d;
    if (!spot.time) spot.time = '10:00';
    spot.order = targetDaySpots.length;

    // 重新正規化原天數剩餘景點的 order
    getSortedDaySpots(oldDay, trip).forEach((s, i) => {
      s.order = i;
    });

    markDayManuallyOrdered(trip, d);
    uiState.activeDay = d;
    saveState();
    renderAll();
    showToast(`已將「${spot.name}」移至 Day ${d}（原時間已保留）`, 'success');
  }

  function getHomeCurrency() {
    const code = getActiveTrip()?.homeCurrency;
    return CURRENCIES[code] ? code : 'MOP';
  }

  function getLocalCurrency() {
    const trip = getActiveTrip();
    const code = trip?.defaultCurrency || trip?.localCurrency;
    return CURRENCIES[code] ? code : 'MOP';
  }

  function getExchangeRate() {
    const rate = Number(getActiveTrip()?.exchangeRate);
    if (Number.isFinite(rate) && rate > 0) return rate;
    return getReferenceRate(getLocalCurrency(), getHomeCurrency());
  }

  function formatMoney(num, currencyCode) {
    const code = CURRENCIES[currencyCode] ? currencyCode : 'MOP';
    const sym = CURRENCIES[code].symbol;
    const raw = Number(num);
    const value = Number.isFinite(raw) ? raw : 0;
    const rounded = Math.round(value * 100) / 100;
    const hasFraction = Math.abs(rounded - Math.round(rounded)) > 0.001;
    const formatted = rounded.toLocaleString('zh-TW', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    });
    return `${sym}${sym.endsWith('$') ? '' : ' '}${formatted}`;
  }

  function formatMop(num) {
    const raw = Number(num);
    const value = Number.isFinite(raw) ? raw : 0;
    const formatted = (Math.round(value * 100) / 100).toLocaleString('zh-TW', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `MOP $${formatted}`;
  }

  function formatMopShort(num) {
    const raw = Number(num);
    const value = Number.isFinite(raw) ? raw : 0;
    const formatted = (Math.round(value * 100) / 100).toLocaleString('zh-TW', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `$${formatted}`;
  }

  const BOOKING_STATUS_META = Object.freeze({
    booked_paid: {
      label: '✅ 已預訂・已付款',
      short: '✅ 已付',
      badgeClass: 'bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/30',
    },
    booked_onsite: {
      label: '📅 已預訂・現場付',
      short: '📅 現場付',
      badgeClass: 'bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/30',
    },
    to_book: {
      label: '🔔 待預訂／待購票',
      short: '🔔 待訂',
      badgeClass: 'bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/35',
    },
    onsite_pay: {
      label: '💵 現場購票／付款',
      short: '💵 現場買',
      badgeClass: 'bg-forest-slate-soft text-forest-slate-dark border border-forest-slate/30',
    },
  });

  function buildBookingStatusBadgeHtml(status, costSplitNote = '') {
    const meta = status ? BOOKING_STATUS_META[status] : null;
    const splitStr = String(costSplitNote || '').trim();
    if (!meta && !splitStr) return '';
    const parts = [];
    if (meta) {
      parts.push(
        `<span class="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full ${meta.badgeClass}">${meta.label}</span>`
      );
    }
    if (splitStr) {
      parts.push(
        `<span class="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full bg-cream-200/90 text-ink-muted border border-cream-300/80">👥 ${escapeHtml(splitStr)}</span>`
      );
    }
    return parts.join('');
  }

  // 精簡金額顯示（用於已有單位標註的統計卡與分類小卡，避免每格重複出現 MOP 代碼）
  function formatShortAmount(num, currencyCode, compactInt = false) {
    const code = CURRENCIES[currencyCode] ? currencyCode : 'MOP';
    const raw = Number(num);
    const value = Number.isFinite(raw) ? raw : 0;
    const rounded = Math.round(value * 100) / 100;
    const hasFraction = Math.abs(rounded - Math.round(rounded)) > 0.001;
    const forceTwoDecimals = code === 'MOP' && !compactInt;
    const digits = forceTwoDecimals || hasFraction ? 2 : 0;
    const formatted = rounded.toLocaleString('zh-TW', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    if (code === 'MOP') return `$${formatted}`;
    const sym = CURRENCIES[code].symbol;
    return `${sym}${sym.endsWith('$') ? '' : ' '}${formatted}`;
  }

  function formatCurrency(num) {
    if (getHomeCurrency() === 'MOP') return formatMop(num);
    return formatMoney(Math.round((Number(num) || 0) * 100) / 100, getHomeCurrency());
  }

  function getRateToMop(currencyCode) {
    const code = CURRENCIES[currencyCode] ? currencyCode : 'MOP';
    if (code === 'MOP') return 1;
    const local = getLocalCurrency();
    const home = getHomeCurrency();
    if (code === local) {
      if (home === 'MOP') return getExchangeRate();
      return getExchangeRate() * (CURRENCIES[home]?.rateToMop || 1);
    }
    const cached = getCachedPairRate('MOP', code);
    if (cached && Number.isFinite(cached.rate) && cached.rate > 0) return cached.rate;
    return CURRENCIES[code]?.rateToMop || 1;
  }

  function getExpenseInMop(item) {
    const amt = Number(item?.amount);
    if (!Number.isFinite(amt) || amt <= 0) return 0;
    const itemCur = CURRENCIES[item?.currency] ? item.currency : getLocalCurrency();
    if (itemCur === 'MOP') return amt;
    const local = getLocalCurrency();
    if (itemCur === local) return amt * getRateToMop(local);
    const storedRate = Number(item?.rateToHome);
    if (getHomeCurrency() === 'MOP' && Number.isFinite(storedRate) && storedRate > 0) {
      return amt * storedRate;
    }
    return amt * getRateToMop(itemCur);
  }

  function getRateToHome(currencyCode) {
    const home = getHomeCurrency();
    const code = CURRENCIES[currencyCode] ? currencyCode : home;
    if (code === home) return 1;
    if (code === getLocalCurrency()) return getExchangeRate();
    const cached = getCachedPairRate(home, code);
    if (cached && Number.isFinite(cached.rate) && cached.rate > 0) return cached.rate;
    return getReferenceRate(code, home);
  }

  function getExpenseInHomeCurrency(item) {
    const amt = Number(item?.amount);
    if (!Number.isFinite(amt) || amt <= 0) return 0;
    const home = getHomeCurrency();
    const local = getLocalCurrency();
    const itemCur = CURRENCIES[item?.currency] ? item.currency : local;
    if (itemCur === home) return amt;
    if (itemCur === local) return amt * getExchangeRate();
    const storedRate = Number(item?.rateToHome);
    const storedHome = String(item?.rateHomeCurrency || '').trim();
    const canUseStored =
      Number.isFinite(storedRate) &&
      storedRate > 0 &&
      (storedHome ? storedHome === home : home === 'MOP');
    if (canUseStored) return amt * storedRate;
    return amt * getRateToHome(itemCur);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ==================== DUAL MAP NAVIGATION (GOOGLE MAPS + AMAP) ====================
  const MAINLAND_CHINA_REGEX =
    /廣州|广州|深圳|珠海|上海|北京|成都|西安|杭州|重慶|重庆|南京|蘇州|苏州|武漢|武汉|長沙|长沙|廈門|厦门|青島|青岛|天津|鄭州|郑州|大連|大连|昆明|桂林|麗江|丽江|三亞|三亚|海口|佛山|東莞|东莞|中山|惠州|江門|江门|汕頭|汕头|潮州|橫琴|横琴|福田|羅湖|罗湖|南山|天河|越秀|番禺|海珠|青浦|浦東|浦东|朝陽|朝阳|西湖|中國內地|中国内地|大陸|大陆|省[\u4e00-\u9fa5]{1,6}市/;

  function isMainlandChinaQuery(query) {
    return MAINLAND_CHINA_REGEX.test(String(query || ''));
  }

  function buildDualMapButtonsHtml(query, options = {}) {
    const tripCity = String(getActiveTrip()?.destinationCity || '').trim();
    const rawName = String(options.name || '').trim();
    const rawLoc = String(options.location || '').trim();
    const fallbackQuery = String(query || '').trim();

    // 組合乾淨的搜尋關鍵字（優先「城市＋景點名稱＋具體地址」，避免重複城市名或只傳籠統省市）
    const parts = [];
    const baseText = [rawName, rawLoc].filter(Boolean).join(' ') || fallbackQuery;
    if (tripCity && baseText && !baseText.includes(tripCity)) {
      parts.push(tripCity);
    }
    if (rawName) parts.push(rawName);
    if (rawLoc && (!rawName || !rawLoc.includes(rawName))) {
      parts.push(rawLoc);
    }
    const searchKeyword = (parts.length > 0 ? parts.join(' ') : fallbackQuery).trim();
    if (!searchKeyword) return '';

    const encodedSearch = encodeURIComponent(searchKeyword);
    const googleUrl = `https://www.google.com/maps/search/?api=1&query=${encodedSearch}`;

    // 高德外部跳轉：有 WGS-84 座標時優先轉為 GCJ-02 並使用 uri.amap.com/marker（經度在前、緯度在後）
    const rawLat = typeof options.lat === 'number' ? options.lat : NaN;
    const rawLon =
      typeof options.lon === 'number'
        ? options.lon
        : typeof options.lng === 'number'
        ? options.lng
        : NaN;
    const hasCoord = Number.isFinite(rawLat) && Number.isFinite(rawLon);

    let amapUrl = `https://uri.amap.com/search?keyword=${encodedSearch}&callnative=0`;
    if (hasCoord) {
      const gcj = window.TravelGeo?.wgs84ToGcj02
        ? window.TravelGeo.wgs84ToGcj02(rawLat, rawLon)
        : { lat: rawLat, lon: rawLon };
      const gcjLng = Number(gcj.lon).toFixed(6);
      const gcjLat = Number(gcj.lat).toFixed(6);
      const markerName = rawName || fallbackQuery || searchKeyword;
      amapUrl = `https://uri.amap.com/marker?position=${gcjLng},${gcjLat}&name=${encodeURIComponent(markerName)}&src=travel-handbook&callnative=0`;
    }

    const activeTrip = getActiveTrip();
    const tripIsMainland = window.TravelMapCore?.detectRecommendedEngine
      ? Boolean(window.TravelMapCore.detectRecommendedEngine(activeTrip)?.isMainlandTrip)
      : isMainlandChinaQuery(`${activeTrip?.country || ''} ${activeTrip?.destinationCity || ''}`);
    const preferAmap = hasCoord
      ? Boolean(window.TravelGeo?.isInChinaMainland?.(rawLat, rawLon))
      : tripIsMainland;

    const primaryCls =
      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-forest-sage hover:bg-forest-sage-dark text-white border border-forest-sage transition-colors shrink-0 whitespace-nowrap';
    const navCls =
      'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-cream-50 hover:bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/35 transition-colors shrink-0 whitespace-nowrap';

    const googleDirUrl = hasCoord
      ? `https://www.google.com/maps/dir/?api=1&destination=${rawLat.toFixed(6)},${rawLon.toFixed(6)}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodedSearch}`;

    let amapNavUrl = amapUrl;
    if (hasCoord) {
      const gcj = window.TravelGeo?.wgs84ToGcj02
        ? window.TravelGeo.wgs84ToGcj02(rawLat, rawLon)
        : { lat: rawLat, lon: rawLon };
      const gcjLng = Number(gcj.lon).toFixed(6);
      const gcjLat = Number(gcj.lat).toFixed(6);
      const markerName = rawName || fallbackQuery || searchKeyword;
      amapNavUrl = `https://uri.amap.com/navigation?to=${gcjLng},${gcjLat},${encodeURIComponent(markerName)}&mode=walk&src=travel-handbook&callnative=1`;
    }

    // 一地一主力地圖＋一鍵直接導航：中國內地用高德；境外與港澳台用 Google 地圖
    return preferAmap
      ? `<span class="inline-flex items-center gap-1.5 shrink-0"><a href="${amapUrl}" target="_blank" rel="noopener noreferrer" title="在高德地圖查看地點資訊" class="${primaryCls}">🗺️ 高德地圖</a><a href="${amapNavUrl}" target="_blank" rel="noopener noreferrer" title="一鍵開啟高德地圖直接導航" class="${navCls}">🧭 導航</a></span>`
      : `<span class="inline-flex items-center gap-1.5 shrink-0"><a href="${googleUrl}" target="_blank" rel="noopener noreferrer" title="在 Google 地圖查看地點資訊" class="${primaryCls}">🗺️ Google 地圖</a><a href="${googleDirUrl}" target="_blank" rel="noopener noreferrer" title="一鍵開啟 Google 地圖路線導航" class="${navCls}">🧭 導航</a></span>`;
  }

  function hasValidCoords(spot) {
    return (
      spot &&
      typeof spot.lat === 'number' &&
      typeof spot.lon === 'number' &&
      Number.isFinite(spot.lat) &&
      Number.isFinite(spot.lon)
    );
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  const expandedLegLockSpotIds = new Set();

  function formatLegCoordFingerprint(spot) {
    if (!hasValidCoords(spot)) return '';
    return `${Number(spot.lat).toFixed(4)},${Number(spot.lon).toFixed(4)}`;
  }

  function buildLegModeLock(fromSpot, nextSpot, mode) {
    if (!fromSpot || !nextSpot || !['walk', 'transit', 'drive'].includes(mode)) return null;
    const fromCoord = formatLegCoordFingerprint(fromSpot);
    const toCoord = formatLegCoordFingerprint(nextSpot);
    if (!fromCoord || !toCoord) return null;
    return {
      mode,
      toSpotId: String(nextSpot.id || ''),
      day: Number(fromSpot.day) || 1,
      fromCoord,
      toCoord,
    };
  }

  function isLegModeLockValid(fromSpot, nextSpot) {
    const lock = fromSpot?.legModeLock;
    if (!lock || typeof lock !== 'object') return false;
    if (!['walk', 'transit', 'drive'].includes(lock.mode)) return false;
    if (!nextSpot || String(lock.toSpotId || '') !== String(nextSpot.id || '')) return false;
    if (Number(lock.day) !== (Number(fromSpot?.day) || 1)) return false;
    const curFrom = formatLegCoordFingerprint(fromSpot);
    const curTo = formatLegCoordFingerprint(nextSpot);
    if (!curFrom || !curTo) return false;
    return lock.fromCoord === curFrom && lock.toCoord === curTo;
  }

  function resolveLegTransportMode(fromSpot, km, trip = null) {
    const saved = fromSpot?.legTransportMode;
    if (saved === 'walk' || saved === 'transit' || saved === 'drive') return saved;
    const prefMode = getSchedulePrefs(trip).travelMode;
    if (prefMode === 'driving') return km <= 0.6 ? 'walk' : 'drive';
    if (prefMode === 'walking') return 'walk';
    return km <= 1.2 ? 'walk' : 'transit';
  }

  function legModeToEngineMode(mode) {
    if (mode === 'walk' || mode === 'walking') return 'walking';
    if (mode === 'drive' || mode === 'driving') return 'driving';
    return 'transit';
  }

  function formatLegDistanceText(km, mode = 'transit', isMainland = false) {
    const roundedKm = Math.max(0.1, Math.round(km * 10) / 10).toFixed(1);
    if (mode === 'walk') {
      const walkMin = Math.max(2, Math.round((km / 4.5) * 60));
      return `步行約 ${walkMin} 分鐘（${roundedKm} 公里 · 步行規劃）`;
    }
    if (mode === 'drive') {
      const speedKmh = km > 20 ? 38 : 26;
      const driveMin = Math.max(3, Math.round((km / speedKmh) * 60) + 4);
      return `駕車約 ${driveMin} 分鐘（${roundedKm} 公里 · ${isMainland ? '高德駕車' : '駕車路線'}）`;
    }
    const transitMin =
      km >= 10
        ? Math.max(15, Math.round((km / 42) * 60))
        : Math.max(8, Math.round((km / 26) * 60) + 6);
    return isMainland
      ? `地鐵／軌道約 ${transitMin} 分鐘（${roundedKm} 公里 · 地鐵優先）`
      : `大眾運輸約 ${transitMin} 分鐘（${roundedKm} 公里）`;
  }

  function normalizeTransitLeg(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const boardStation = String(raw.boardStation || '').trim();
    const boardLine = String(raw.boardLine || '').trim();
    const alightStation = String(raw.alightStation || '').trim();
    const transfers = Array.isArray(raw.transfers)
      ? raw.transfers
          .map((t) => ({
            station: String(t?.station || '').trim(),
            line: String(t?.line || '').trim(),
          }))
          .filter((t) => t.station)
      : [];
    const rawMins = Number(raw.minutes);
    const minutes = Number.isFinite(rawMins) && rawMins > 0 ? Math.min(360, Math.round(rawMins)) : null;
    const rawWalkBefore = Number(raw.walkBeforeMinutes);
    const walkBeforeMinutes =
      Number.isFinite(rawWalkBefore) && rawWalkBefore > 0 ? Math.min(180, Math.round(rawWalkBefore)) : null;
    const rawWalkAfter = Number(raw.walkAfterMinutes);
    const walkAfterMinutes =
      Number.isFinite(rawWalkAfter) && rawWalkAfter > 0 ? Math.min(180, Math.round(rawWalkAfter)) : null;
    const memo = String(raw.memo || '').trim().slice(0, 120);
    const hasElevator = Boolean(raw.hasElevator);
    const rawFare = Number(raw.fare);
    const fare = Number.isFinite(rawFare) && rawFare > 0 ? Math.round(rawFare * 100) / 100 : null;

    if (
      !boardStation &&
      !alightStation &&
      transfers.length === 0 &&
      !walkBeforeMinutes &&
      !walkAfterMinutes &&
      !memo &&
      !hasElevator &&
      !fare
    ) {
      return null;
    }
    return {
      boardStation,
      boardLine,
      transfers,
      alightStation,
      minutes,
      walkBeforeMinutes,
      walkAfterMinutes,
      memo,
      hasElevator,
      fare,
    };
  }

  function getTransitLegWalkMinutes(transitLeg) {
    const leg = normalizeTransitLeg(transitLeg);
    if (!leg) return 0;
    return (leg.walkBeforeMinutes || 0) + (leg.walkAfterMinutes || 0);
  }

  function hasTransitLeg(spot) {
    return Boolean(normalizeTransitLeg(spot?.transitLeg));
  }

  function formatTransitLegSummary(transitLeg, options = {}) {
    const leg = normalizeTransitLeg(transitLeg);
    if (!leg) return '';
    const compact = Boolean(options.compact);
    const includeMinutes = options.includeMinutes !== false;
    const parts = [];

    if (leg.walkBeforeMinutes) {
      parts.push(compact ? `🚶 ${leg.walkBeforeMinutes}分` : `🚶 步行 ${leg.walkBeforeMinutes} 分鐘`);
    }
    if (leg.boardStation) {
      const lineTag = leg.boardLine ? `（${leg.boardLine}）` : '';
      parts.push(compact ? `🚇 ${leg.boardStation}${lineTag}` : `🚇 上車：${leg.boardStation}${lineTag}`);
    }
    for (const tr of leg.transfers) {
      const lineTag = tr.line ? `（${tr.line}）` : '';
      parts.push(compact ? `🔄 ${tr.station}${lineTag}` : `🔄 中轉：${tr.station}${lineTag}`);
    }
    if (leg.alightStation) {
      const directTag =
        leg.transfers.length === 0 && leg.boardStation && !compact ? '（直達）' : '';
      parts.push(compact ? `🎯 ${leg.alightStation}` : `🎯 下車：${leg.alightStation}${directTag}`);
    }
    if (leg.walkAfterMinutes) {
      parts.push(compact ? `🚶 ${leg.walkAfterMinutes}分` : `🚶 步行 ${leg.walkAfterMinutes} 分鐘`);
    }
    if (parts.length === 0 && !leg.memo && !leg.hasElevator && !leg.fare && !leg.walkBeforeMinutes && !leg.walkAfterMinutes) return '';
    let result = parts.join(' ➔ ');
    const walkTotal = (leg.walkBeforeMinutes || 0) + (leg.walkAfterMinutes || 0);
    if (includeMinutes) {
      if (leg.minutes && walkTotal > 0) {
        const total = leg.minutes + walkTotal;
        const durText = compact
          ? `約 ${total} 分`
          : `總計約 ${total} 分鐘（乘車 ${leg.minutes}＋步行 ${walkTotal}）`;
        result = result ? `${result} · ${durText}` : durText;
      } else if (leg.minutes) {
        const durText = compact ? `約 ${leg.minutes} 分` : `乘車約 ${leg.minutes} 分鐘`;
        result = result ? `${result} · ${durText}` : durText;
      } else if (walkTotal > 0) {
        const durText = compact ? `步行 ${walkTotal} 分` : `步行合計 ${walkTotal} 分鐘`;
        result = result ? `${result} · ${durText}` : durText;
      }
    }
    const extras = [];
    if (leg.memo) extras.push(leg.memo);
    if (leg.hasElevator) extras.push('🛗有電梯');
    if (leg.fare) {
      const sym = CURRENCIES[getLocalCurrency()]?.symbol || `${getLocalCurrency()} `;
      extras.push(`${sym}${Number(leg.fare).toLocaleString()}`);
    }
    if (extras.length > 0) {
      result = result ? `${result} ｜ ${extras.join(' · ')}` : extras.join(' · ');
    }
    return result;
  }

  function formatCustomTransitCapsuleText(leg) {
    if (!leg || !leg.minutes) return '';
    const walkTotal = (leg.walkBeforeMinutes || 0) + (leg.walkAfterMinutes || 0);
    const total = leg.minutes + walkTotal;
    if (walkTotal > 0) {
      return `🚇 地鐵／軌道約 ${total} 分鐘（乘車 ${leg.minutes} 分＋步行 ${walkTotal} 分）`;
    }
    return `🚇 地鐵／軌道約 ${total} 分鐘（自訂站點耗時）`;
  }

  function buildTransitLegPillHtml(fromSpot, mode = 'transit') {
    const leg = normalizeTransitLeg(fromSpot?.transitLeg);
    if (leg) {
      const summary = formatTransitLegSummary(leg, { compact: false, includeMinutes: true });
      return `<div class="mt-1.5 max-w-full">
        <button
          type="button"
          data-open-transit-leg="${escapeHtml(fromSpot.id)}"
          title="點擊編輯上下車站與中轉站"
          class="group inline-flex flex-wrap items-center gap-1.5 max-w-full min-w-0 px-2.5 py-1 rounded-2xl bg-cream-50 hover:bg-forest-sage-soft/75 border border-forest-sage/30 text-[11px] font-medium text-ink transition-colors text-left"
        >
          <span class="min-w-0 break-words leading-snug">${escapeHtml(summary)}</span>
          <span class="text-[10px] text-forest-sage-dark/80 group-hover:text-forest-sage-dark shrink-0">✎</span>
        </button>
      </div>`;
    }
    if (mode !== 'transit') return '';
    return '';
  }

  function buildLegBadgeHtml(fromSpot, nextSpot) {
    const safeFromId = escapeHtml(fromSpot.id);
    const safeToId = escapeHtml(nextSpot.id);
    const isLocked = isLegModeLockValid(fromSpot, nextSpot);
    if (fromSpot.legModeLock && !isLocked) {
      delete fromSpot.legModeLock;
      delete fromSpot.legTransportMode;
      expandedLegLockSpotIds.delete(fromSpot.id);
    }
    const isTemporarilyExpanded = expandedLegLockSpotIds.has(fromSpot.id);
    const km = haversineKm(fromSpot.lat, fromSpot.lon, nextSpot.lat, nextSpot.lon);
    const mode = resolveLegTransportMode(fromSpot, km);
    const activeTrip = getActiveTrip();
    const isMainland = Boolean(
      window.TravelGeo?.isInChinaMainland?.(fromSpot.lat, fromSpot.lon) ||
        isMainlandChinaQuery(`${activeTrip?.country || ''} ${activeTrip?.destinationCity || ''} ${fromSpot.location || ''}`)
    );
    const customLeg = normalizeTransitLeg(fromSpot.transitLeg);
    const summaryText =
      mode === 'transit' && customLeg?.minutes
        ? formatCustomTransitCapsuleText(customLeg)
        : formatLegDistanceText(km, mode, isMainland);
    const modes = [
      { key: 'walk', label: '🚶 步行' },
      { key: 'transit', label: '🚇 公交' },
      { key: 'drive', label: '🚗 駕車' },
    ];
    const activeModeMeta = modes.find((m) => m.key === mode) || modes[1];

    let modeControlHtml = '';
    if (isLocked && !isTemporarilyExpanded) {
      modeControlHtml = `<button
        type="button"
        data-unlock-leg-mode="${safeFromId}"
        title="已鎖定交通方式，點此展開重選"
        class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-forest-sage hover:bg-forest-sage-dark text-white shadow-2xs transition-colors whitespace-nowrap"
      >🔒 ${activeModeMeta.label}</button>`;
    } else {
      const buttonsHtml = modes
        .map((m) => {
          const active = m.key === mode;
          return `<button
            type="button"
            data-set-leg-mode="${m.key}"
            data-leg-spot-id="${safeFromId}"
            data-leg-to-id="${safeToId}"
            class="px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors ${
              active
                ? 'bg-forest-sage text-white shadow-2xs'
                : 'text-ink-muted hover:text-forest-sage-dark hover:bg-cream-50/80'
            }"
          >${m.label}</button>`;
        })
        .join('');
      const cancelBtnHtml =
        isLocked && isTemporarilyExpanded
          ? `<button
              type="button"
              data-cancel-unlock-leg-mode="${safeFromId}"
              title="維持原鎖定方式"
              aria-label="維持原鎖定方式"
              class="px-1.5 py-0.5 rounded-full text-[10px] font-medium text-ink-muted hover:text-ink hover:bg-cream-200/80 transition-colors"
            >✕</button>`
          : '';
      modeControlHtml = `<span class="inline-flex items-center gap-0.5 bg-cream-50/75 p-0.5 rounded-full border border-forest-sage/20">
        ${buttonsHtml}
        ${cancelBtnHtml}
      </span>`;
    }

    const addStationBtnHtml =
      mode === 'transit' && !customLeg
        ? `<button
            type="button"
            data-open-transit-leg="${safeFromId}"
            title="設定上車站、中轉站與下車站"
            class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-cream-50/90 hover:bg-forest-sage hover:text-white text-forest-sage-dark border border-forest-sage/30 transition-colors whitespace-nowrap"
          >+ 上下車站</button>`
        : '';

    const transitPillHtml = buildTransitLegPillHtml(fromSpot, mode);

    return `<div class="relative pl-9 sm:pl-12 pt-3" data-leg-from-id="${safeFromId}" data-leg-to-id="${safeToId}">
      <div class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-2xl sm:rounded-full bg-forest-sage-soft/85 border border-forest-sage/25 text-[11px] font-medium text-forest-sage-dark">
        <span data-leg-text>${escapeHtml(summaryText)}</span>
        ${modeControlHtml}
        ${addStationBtnHtml}
      </div>
      ${transitPillHtml}
    </div>`;
  }

  function buildNoCoordTransitConnectorHtml(fromSpot) {
    const safeFromId = escapeHtml(fromSpot.id);
    const customLeg = normalizeTransitLeg(fromSpot?.transitLeg);
    if (customLeg) {
      const summary = formatTransitLegSummary(customLeg, { compact: false, includeMinutes: true });
      return `<div class="relative pl-9 sm:pl-12 pt-3">
        <button
          type="button"
          data-open-transit-leg="${safeFromId}"
          title="點擊編輯上下車站與中轉站"
          class="group inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-2xl bg-cream-50 hover:bg-forest-sage-soft/75 border border-forest-sage/30 text-[11px] font-medium text-ink transition-colors text-left"
        >
          <span>${escapeHtml(summary)}</span>
          <span class="text-[10px] text-forest-sage-dark/80 group-hover:text-forest-sage-dark">✎</span>
        </button>
      </div>`;
    }
    return `<div class="relative pl-9 sm:pl-12 pt-2.5">
      <button
        type="button"
        data-open-transit-leg="${safeFromId}"
        title="設定上車站、中轉站與下車站"
        class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-cream-50/85 hover:bg-forest-sage-soft text-ink-muted hover:text-forest-sage-dark border border-cream-300/80 transition-colors"
      >
        <span>🚇 + 上下車站</span>
      </button>
    </div>`;
  }

  // ==================== ROUTING, AIRPORT NODES & TIMELINE CALIBRATION (EXTRACTED TO routing.js) ====================
  function geocodeSpotQuick(query) {
    return window.TravelRouting?.geocodeSpotQuick(query) ?? Promise.resolve(null);
  }
  function lookupKnownAirport(queryText) {
    return window.TravelRouting?.lookupKnownAirport(queryText) ?? null;
  }
  function parseFlightEndpoints(spot) {
    return window.TravelRouting?.parseFlightEndpoints(spot) ?? { origin: '', destination: '' };
  }
  function isArrivalAirportSpot(spot) {
    return Boolean(window.TravelRouting?.isArrivalAirportSpot(spot));
  }
  function isDepartureAirportSpot(spot) {
    return Boolean(window.TravelRouting?.isDepartureAirportSpot(spot));
  }
  function isAirportTransferSpot(spot) {
    return Boolean(window.TravelRouting?.isAirportTransferSpot(spot));
  }
  function isFlightOrIntercitySpot(spot) {
    return Boolean(window.TravelRouting?.isFlightOrIntercitySpot(spot));
  }
  function syncAirportGroundNodesForDay(trip, dayNum) {
    return window.TravelRouting?.syncAirportGroundNodesForDay(trip, dayNum) ?? { added: 0, geocoded: 0 };
  }
  function isLocationRedundantWithTitle(title, location) {
    return Boolean(window.TravelRouting?.isLocationRedundantWithTitle(title, location));
  }
  function normalizeDurationMins(raw) {
    return window.TravelRouting?.normalizeDurationMins(raw) ?? null;
  }
  function formatDurationBadgeText(mins) {
    return window.TravelRouting?.formatDurationBadgeText(mins) ?? '';
  }
  function isFixedTimeAnchor(spot) {
    return Boolean(window.TravelRouting?.isFixedTimeAnchor(spot));
  }
  function isPlanBSpot(spot) {
    return Boolean(window.TravelRouting?.isPlanBSpot(spot));
  }
  function isRouteAnchorSpot(spot) {
    return Boolean(window.TravelRouting?.isRouteAnchorSpot(spot));
  }
  function roundToNearest5(mins) {
    return window.TravelRouting?.roundToNearest5(mins) ?? 0;
  }
  function formatMinutesToTime(totalMins) {
    return window.TravelRouting?.formatMinutesToTime(totalMins) ?? '00:00';
  }
  function formatExactMinutesToTime(totalMins, allowOvernight = false) {
    return window.TravelRouting?.formatExactMinutesToTime(totalMins, allowOvernight) ?? '00:00';
  }
  function getDefaultStayMinutes(spot) {
    return window.TravelRouting?.getDefaultStayMinutes(spot) ?? 90;
  }
  function parseStayMinutes(spot, trip = null) {
    return window.TravelRouting?.parseStayMinutes(spot, trip) ?? 90;
  }
  function estimateIntracityTravelMinutes(fromSpot, toSpot, resolvedLegs = null, trip = null) {
    return window.TravelRouting?.estimateIntracityTravelMinutes(fromSpot, toSpot, resolvedLegs, trip) ?? 20;
  }
  function extractAirportBufferMinutes(spot) {
    return window.TravelRouting?.extractAirportBufferMinutes(spot) ?? 120;
  }
  function recalculateDayTimeline(daySpots, trip = null, resolvedLegs = null) {
    return window.TravelRouting?.recalculateDayTimeline(daySpots, trip, resolvedLegs);
  }
  function recalculateActiveDayWithLegs(resolvedLegs, options = {}) {
    return window.TravelRouting?.recalculateActiveDayWithLegs(resolvedLegs, options);
  }
  function calibrateAllTripDaysTimes() {
    return window.TravelRouting?.calibrateAllTripDaysTimes();
  }
  function extractFlightArrivalMinutes(spot) {
    return window.TravelRouting?.extractFlightArrivalMinutes(spot) ?? null;
  }
  function shouldSkipIntracityLeg(fromSpot, toSpot) {
    return window.TravelRouting?.shouldSkipIntracityLeg(fromSpot, toSpot) ?? true;
  }
  function optimizeActiveDayRoute(options = {}) {
    return window.TravelRouting?.optimizeActiveDayRoute(options);
  }
  function getConfiguredTravelMinutesBetween(fromSpot, toSpot, trip = null) {
    return window.TravelRouting?.getConfiguredTravelMinutesBetween(fromSpot, toSpot, trip) ?? 0;
  }
  function autoCascadeAfterSpotSave(trip, dayNum, anchorSpotId) {
    return window.TravelRouting?.autoCascadeAfterSpotSave(trip, dayNum, anchorSpotId) ?? { shiftedCount: 0, conflict: null, snapshot: null };
  }

  // ==================== HOTEL SCHEDULER & MODAL (EXTRACTED TO itinerary.js) ====================
  function isSpotMatchingHotelRole(s, role) {
    return Boolean(window.TravelItinerary?.isSpotMatchingHotelRole?.(s, role));
  }
  function findExistingHotelRoleSpot(daySpots, role) {
    return window.TravelItinerary?.findExistingHotelRoleSpot?.(daySpots, role) || null;
  }
  function applyHotelScheduleForDay(trip, dayNum, totalDays, fallbackName, forceBreakfast = null) {
    return window.TravelItinerary?.applyHotelScheduleForDay?.(trip, dayNum, totalDays, fallbackName, forceBreakfast) || { added: 0, updated: 0 };
  }
  function openHotelScheduleModal() {
    window.TravelItinerary?.openHotelScheduleModal?.();
  }
  function closeHotelScheduleModal() {
    window.TravelItinerary?.closeHotelScheduleModal?.();
  }


  function showToast(message, type = 'info', options = {}) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const colors = {
      info: 'bg-ink text-cream-50 border-ink',
      success: 'bg-forest-sage-dark text-white border-forest-sage',
      warning: 'bg-forest-ochre-dark text-white border-forest-ochre',
      error: 'bg-forest-rose-dark text-white border-forest-rose',
    };

    const toast = document.createElement('div');
    toast.className = `toast-item pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-medium shadow-lg border ${colors[type] || colors.info}`;

    const textSpan = document.createElement('span');
    textSpan.textContent = message;
    toast.appendChild(textSpan);

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    };

    if (options?.actionLabel && typeof options?.onAction === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.textContent = options.actionLabel;
      actionBtn.className =
        'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 hover:bg-white/30 text-white border border-white/35 transition-colors shrink-0';
      actionBtn.addEventListener('click', () => {
        options.onAction();
        dismiss();
      });
      toast.appendChild(actionBtn);
    }

    container.appendChild(toast);

    const durationMs = Number(options?.durationMs) > 0 ? Number(options.durationMs) : options?.actionLabel ? 6500 : 2400;
    setTimeout(dismiss, durationMs);
  }

  function captureItinerarySnapshot(trip = null) {
    const t = trip || getActiveTrip();
    return {
      tripId: t.id,
      itinerary: JSON.parse(JSON.stringify(t.itinerary || [])),
      manualOrderDays: Array.isArray(t.manualOrderDays) ? [...t.manualOrderDays] : [],
    };
  }

  function restoreItinerarySnapshot(snapshot, restoredMessage = '已復原排程前的行程狀態') {
    if (!snapshot || !Array.isArray(snapshot.itinerary)) return false;
    const targetTrip = (store?.trips || []).find((t) => t.id === snapshot.tripId) || getActiveTrip();
    if (!targetTrip) return false;
    targetTrip.itinerary = JSON.parse(JSON.stringify(snapshot.itinerary));
    targetTrip.manualOrderDays = Array.isArray(snapshot.manualOrderDays) ? [...snapshot.manualOrderDays] : [];
    saveState();
    renderAll();
    window.TravelMapUI?.refresh?.();
    showToast(restoredMessage, 'info');
    return true;
  }

  // ==================== STORAGE & LEGACY V1 MIGRATION ====================
  function normalizeTrip(raw) {
    const today = formatDateInput(new Date());
    if (!raw || typeof raw !== 'object') return createBlankTrip();

    const homeCurrency = CURRENCIES[raw.homeCurrency] ? raw.homeCurrency : 'MOP';
    const localCurrency = CURRENCIES[raw.defaultCurrency]
      ? raw.defaultCurrency
      : CURRENCIES[raw.localCurrency]
      ? raw.localCurrency
      : 'MOP';
    const exchangeRate =
      Number(raw.exchangeRate) > 0
        ? Number(raw.exchangeRate)
        : getReferenceRate(localCurrency, homeCurrency);
    const startDate = typeof raw.startDate === 'string' && raw.startDate ? raw.startDate : today;
    const rawEnd = typeof raw.endDate === 'string' && raw.endDate ? raw.endDate : startDate;
    const endDate = rawEnd >= startDate ? rawEnd : startDate;

    const sanitizeId = (val, prefix) =>
      typeof val === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(val) ? val : uid(prefix);
    const sanitizeEntityList = (arr, prefix) =>
      Array.isArray(arr)
        ? arr
            .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
            .map((item) => ({ ...item, id: sanitizeId(item.id, prefix) }))
        : [];
    const normalizedItinerary = sanitizeEntityList(raw.itinerary, 'spot').map((spot) => {
      const cutoff = spot.cutoffAlert || spot.closingNote || '';
      const out = {
        ...spot,
        category: normalizeSpotCategory(spot.category || '景點體驗'),
      };
      if (cutoff) {
        out.cutoffAlert = cutoff;
        out.closingNote = cutoff;
      }
      if (out.lon === undefined && typeof out.lng === 'number' && Number.isFinite(out.lng)) {
        out.lon = out.lng;
      }
      if (out.advanceBookingDays !== undefined && out.advanceBookingDays !== null && out.advanceBookingDays !== '') {
        const advParsed = parseInt(out.advanceBookingDays, 10);
        if (Number.isInteger(advParsed) && advParsed >= 1 && advParsed <= 365) {
          out.advanceBookingDays = advParsed;
        } else {
          delete out.advanceBookingDays;
        }
      } else {
        delete out.advanceBookingDays;
      }
      if (typeof out.bookingOpenTime === 'string' && /^\d{2}:\d{2}$/.test(out.bookingOpenTime.trim())) {
        out.bookingOpenTime = out.bookingOpenTime.trim();
      } else {
        delete out.bookingOpenTime;
      }
      if (out.legModeLock && typeof out.legModeLock === 'object') {
        const lk = out.legModeLock;
        const lkDay = Number(lk.day);
        if (
          ['walk', 'transit', 'drive'].includes(lk.mode) &&
          typeof lk.toSpotId === 'string' &&
          lk.toSpotId.trim() &&
          Number.isInteger(lkDay) &&
          lkDay >= 1 &&
          typeof lk.fromCoord === 'string' &&
          typeof lk.toCoord === 'string' &&
          lk.fromCoord &&
          lk.toCoord
        ) {
          out.legModeLock = {
            mode: lk.mode,
            toSpotId: lk.toSpotId.trim(),
            day: lkDay,
            fromCoord: lk.fromCoord.trim(),
            toCoord: lk.toCoord.trim(),
          };
        } else {
          delete out.legModeLock;
        }
      } else {
        delete out.legModeLock;
      }
      return out;
    });
    const sanitizeJournalDays = (rawDays) => {
      const clean = {};
      if (!rawDays || typeof rawDays !== 'object' || Array.isArray(rawDays)) return clean;
      for (const [k, v] of Object.entries(rawDays)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          clean[k] = v;
        }
      }
      return clean;
    };

    return {
      id: sanitizeId(raw.id, 'trip'),
      title: typeof raw.title === 'string' ? raw.title : '未命名旅程',
      destinationCity: typeof raw.destinationCity === 'string' ? raw.destinationCity.trim() : '',
      country: typeof raw.country === 'string' ? raw.country.trim() : '',
      startDate,
      endDate,
      coverColor: TRIP_COVER_COLORS[raw.coverColor] ? raw.coverColor : 'sage',
      tag: typeof raw.tag === 'string' ? raw.tag : '',
      travelers: normalizeTripTravelers(raw),
      budget: Number(raw.budget) >= 0 ? Number(raw.budget) : 0,
      homeCurrency,
      localCurrency,
      defaultCurrency: localCurrency,
      exchangeRate,
      rateUpdatedAt: typeof raw.rateUpdatedAt === 'string' ? raw.rateUpdatedAt : '',
      rateSource: ['live', 'manual', 'cache'].includes(raw.rateSource) ? raw.rateSource : '',
      itinerary: normalizedItinerary,
      manualOrderDays: Array.isArray(raw.manualOrderDays)
        ? raw.manualOrderDays.map(Number).filter((d) => Number.isInteger(d) && d >= 1)
        : [],
      schedulePrefs: normalizeSchedulePrefs(raw.schedulePrefs),
      packing: sanitizeEntityList(raw.packing, 'pack'),
      expenses: sanitizeEntityList(raw.expenses, 'exp'),
      vouchers: sanitizeEntityList(raw.vouchers, 'vch'),
      reminders: {
        departEveEnabled:
          typeof raw.reminders?.departEveEnabled === 'boolean' ? raw.reminders.departEveEnabled : true,
        checkinEnabled:
          typeof raw.reminders?.checkinEnabled === 'boolean' ? raw.reminders.checkinEnabled : true,
        advanceBookingEnabled:
          typeof raw.reminders?.advanceBookingEnabled === 'boolean' ? raw.reminders.advanceBookingEnabled : true,
        notifiedKeys: Array.isArray(raw.reminders?.notifiedKeys) ? raw.reminders.notifiedKeys : [],
      },
      journal: (() => {
        const rawTheme = raw.journal?.theme;
        const legacyPaletteThemes = ['morandi', 'skycloud', 'terracotta', 'iceblue', 'starlight'];
        const isLegacyPaletteTheme = legacyPaletteThemes.includes(rawTheme);
        const validLayouts = ['japanese', 'vintage', 'magazine'];
        const validPalettes = ['sage', 'morandi', 'skycloud', 'terracotta', 'iceblue', 'starlight', 'custom'];
        const validFonts = ['default', 'pen', 'wenkai', 'cute', 'ink', 'sketch'];
        return {
          theme: validLayouts.includes(rawTheme) ? rawTheme : 'japanese',
          palette: validPalettes.includes(raw.journal?.palette)
            ? raw.journal.palette
            : isLegacyPaletteTheme
            ? rawTheme
            : 'sage',
          customColor:
            typeof raw.journal?.customColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.journal.customColor)
              ? raw.journal.customColor
              : '#6B8E78',
          font: validFonts.includes(raw.journal?.font) ? raw.journal.font : 'default',
          days: sanitizeJournalDays(raw.journal?.days),
        };
      })(),
      weatherCache:
        raw.weatherCache && typeof raw.weatherCache === 'object'
          ? raw.weatherCache
          : null,
    };
  }

  function migrateLegacySingleTrip(legacyData) {
    const tripMeta = legacyData.trip || {};
    return normalizeTrip({
      id: uid('trip'),
      title: typeof tripMeta.title === 'string' ? tripMeta.title : '我的旅行紀錄',
      startDate: tripMeta.startDate,
      endDate: tripMeta.endDate,
      coverColor: 'sage',
      tag: '已遷移旅程',
      budget: tripMeta.budget,
      homeCurrency: tripMeta.homeCurrency,
      localCurrency: tripMeta.localCurrency,
      exchangeRate: tripMeta.exchangeRate,
      itinerary: legacyData.itinerary,
      packing: legacyData.packing,
      expenses: legacyData.expenses,
      vouchers: legacyData.vouchers || [],
      journal: legacyData.journal,
    });
  }

  function normalizeStore(data) {
    if (!data || typeof data !== 'object') {
      return { store: createDefaultStore(), migrated: false };
    }

    // V2 Multi-Trip format
    if (Array.isArray(data.trips)) {
      const normalizedTrips = data.trips.map((t) => normalizeTrip(t));
      if (normalizedTrips.length === 0) {
        normalizedTrips.push(createBlankTrip({ title: '我的新旅程', tag: '自由行' }));
      }
      const hasActive = normalizedTrips.some((t) => t.id === data.activeTripId);
      return {
        store: {
          version: 2,
          activeTripId: hasActive ? data.activeTripId : normalizedTrips[0].id,
          trips: normalizedTrips,
        },
        migrated: false,
      };
    }

    // Legacy V1 Single-Trip format -> seamlessly migrate into trips[0]
    if (data.trip && typeof data.trip === 'object') {
      const migratedTrip = migrateLegacySingleTrip(data);
      return {
        store: {
          version: 2,
          activeTripId: migratedTrip.id,
          trips: [migratedTrip],
        },
        migrated: true,
      };
    }

    return { store: createDefaultStore(), migrated: false };
  }

  const SHARE_ID_URL_REGEX = /^[A-Za-z0-9_-]{16,32}$/;
  const activeShareId = (() => {
    try {
      const raw = new URLSearchParams(window.location.search).get('share')?.trim() || '';
      return SHARE_ID_URL_REGEX.test(raw) ? raw : '';
    } catch {
      return '';
    }
  })();
  const isShareReadOnlyMode = Boolean(activeShareId);
  let activeShareOptions = { includeExpenses: false, includeJournal: false, includePacking: false };

  function createSharedPlaceholderStore() {
    const today = formatDateInput(new Date());
    return {
      version: 2,
      activeTripId: 'shared_loading',
      trips: [
        {
          id: 'shared_loading',
          title: '正在載入分享旅程...',
          destination: '唯讀分享模式',
          startDate: today,
          endDate: today,
          coverColor: 'sage',
          tripType: 'free',
          travelers: { adults: 1, students: 0, children: 0, studentAges: [], childAges: [] },
          currency: 'JPY',
          homeCurrency: 'MOP',
          exchangeRate: 0.054,
          budget: 0,
          itinerary: [],
          packing: [],
          expenses: [],
          vouchers: [],
          journal: { days: {}, cover: {} },
        },
      ],
    };
  }

  function loadStore() {
    if (isShareReadOnlyMode) {
      return createSharedPlaceholderStore();
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = createDefaultStore();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      const parsed = JSON.parse(raw);
      const { store: normalized, migrated } = normalizeStore(parsed);
      if (migrated) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      }
      return normalized;
    } catch (err) {
      console.warn('無法讀取 localStorage，將使用預設資料：', err);
      return createDefaultStore();
    }
  }

  const LOCAL_UPDATED_AT_KEY = 'voyage_local_updated_at_v1';

  function getLocalUpdatedAt() {
    try {
      const n = Number(localStorage.getItem(LOCAL_UPDATED_AT_KEY));
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch {
      return 0;
    }
  }

  function setLocalUpdatedAt(ts) {
    if (isShareReadOnlyMode) return;
    try {
      localStorage.setItem(LOCAL_UPDATED_AT_KEY, String(Number(ts) || Date.now()));
    } catch {}
  }

  function saveState(options = {}) {
    if (isShareReadOnlyMode) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      if (!options.skipTimestamp) {
        setLocalUpdatedAt(Date.now());
      }
      if (!options.fromCloud) {
        window.TravelCloudSync?.notifyLocalChange?.();
      }
    } catch (err) {
      console.error('儲存失敗：', err);
      const isQuotaErr =
        err?.name === 'QuotaExceededError' || err?.code === 22 || err?.code === 1014;
      if (isQuotaErr) {
        const banner = document.getElementById('storage-warning-banner');
        const textEl = document.getElementById('storage-warning-text');
        if (textEl) {
          textEl.textContent = '瀏覽器儲存空間已滿（寫入失敗），建議先同步至雲端並清理舊照片以釋放空間。';
        }
        if (banner) banner.classList.remove('hidden');
      }
      showToast('瀏覽器儲存空間不足，請先同步至雲端並清理舊照片', 'error');
    }
  }

  // ==================== STORAGE QUOTA WARNING BANNER ====================
  async function refreshStorageWarning() {
    const banner = document.getElementById('storage-warning-banner');
    const textEl = document.getElementById('storage-warning-text');
    if (!banner || !textEl || !window.TravelStorage) return;

    const info = await window.TravelStorage.checkStorageQuota();
    if (info.supported && info.quotaBytes > 0 && info.nearLimit) {
      const pct = Math.round(info.usageRatio * 100);
      const usedStr = window.TravelStorage.formatBytes(info.usageBytes);
      const quotaStr = window.TravelStorage.formatBytes(info.quotaBytes);
      textEl.textContent = `瀏覽器儲存空間已使用 ${pct}%（${usedStr} / ${quotaStr}），建議先同步至雲端並清理舊照片以釋放空間。`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  // ==================== MULTI-TRIP SWITCHER & CRUD ====================
  function switchActiveTrip(tripId, options = {}) {
    const target = store.trips.find((t) => t.id === tripId);
    if (!target) return;
    if (store.activeTripId && store.activeTripId !== target.id) {
      window.TravelStorage?.revokeUrlsByTrip?.(store.activeTripId);
    }
    store.activeTripId = target.id;
    expandedLegLockSpotIds.clear();
    uiState.activeDay = 1;
    uiState.itineraryFilter = 'all';
    uiState.packingFilter = '全部';
    uiState.expenseFilter = '全部';
    resetExpenseForm();
    if (window.TravelJournal && typeof window.TravelJournal.resetForTrip === 'function') {
      window.TravelJournal.resetForTrip();
    }
    if (window.TravelVouchers && typeof window.TravelVouchers.resetForTrip === 'function') {
      window.TravelVouchers.resetForTrip();
    }
    if (window.TravelReminders && typeof window.TravelReminders.resetForTrip === 'function') {
      window.TravelReminders.resetForTrip();
    }
    if (window.TravelMapUI && typeof window.TravelMapUI.resetForTrip === 'function') {
      window.TravelMapUI.resetForTrip();
    }
    if (!options.silentSave) {
      saveState();
      renderAll();
    }
  }

  function renderTripSwitcher() {
    const selectEl = document.getElementById('trip-switcher-select');
    const dotEl = document.getElementById('trip-switcher-dot');
    const active = getActiveTrip();
    const colorMeta = TRIP_COVER_COLORS[active.coverColor] || TRIP_COVER_COLORS.sage;

    if (selectEl) {
      selectEl.innerHTML = store.trips
        .map((t) => {
          const label = t.title?.trim() || '未命名旅程';
          const tagSuffix = t.tag ? ` [${t.tag}]` : '';
          return `<option value="${escapeHtml(t.id)}" ${t.id === active.id ? 'selected' : ''}>${escapeHtml(label + tagSuffix)}</option>`;
        })
        .join('');
    }

    if (dotEl) {
      dotEl.className = `w-2.5 h-2.5 rounded-full ${colorMeta.dot} shrink-0 mr-2`;
    }
  }

  // ==================== RENDERING (LAZY TAB DIRTY FLAGS) ====================
  const dirtyTabs = {
    itinerary: true,
    packing: true,
    expenses: true,
    vouchers: true,
    journal: true,
    explore: true,
  };

  function safeRender(panelName, fn) {
    try {
      fn();
    } catch (err) {
      console.error(`[TravelApp] 面板渲染異常（${panelName}）：`, err);
      showToast(`${panelName} 顯示時發生異常，其他分頁仍可正常使用`, 'error');
    }
  }

  function flushActiveManagerSubTab() {
    const sub = uiState.subTab || 'itinerary';
    if (sub === 'itinerary' && dirtyTabs.itinerary) {
      dirtyTabs.itinerary = false;
      safeRender('每日行程', () => renderItinerary());
    } else if (sub === 'packing' && dirtyTabs.packing) {
      dirtyTabs.packing = false;
      safeRender('行李清單', () => renderPacking());
    } else if (sub === 'expenses' && dirtyTabs.expenses) {
      dirtyTabs.expenses = false;
      safeRender('旅費記帳', () => renderExpenses());
    } else if (sub === 'vouchers' && dirtyTabs.vouchers) {
      dirtyTabs.vouchers = false;
      safeRender('憑證夾', () => window.TravelVouchers?.render?.());
    }
  }

  function renderAll() {
    safeRender('旅程切換器', () => renderTripSwitcher());
    safeRender('旅程概覽', () => renderTripHeader());
    dirtyTabs.itinerary = true;
    dirtyTabs.packing = true;
    dirtyTabs.expenses = true;
    dirtyTabs.vouchers = true;
    dirtyTabs.journal = true;
    dirtyTabs.explore = true;

    safeRender('行程提醒', () => window.TravelReminders?.refresh?.());
    safeRender('探索選單', () => window.TravelAdvisor?.refreshDayOptions?.());

    const main = uiState.mainTab || 'manager';
    if (main === 'manager') {
      flushActiveManagerSubTab();
    } else if (main === 'journal') {
      dirtyTabs.journal = false;
      safeRender('手帳生成器', () => window.TravelJournal?.render?.());
    } else if (main === 'explore') {
      dirtyTabs.explore = false;
      safeRender('地點探索', () => window.TravelAdvisor?.refreshTripAnchors?.());
      safeRender('地圖檢視', () => window.TravelMapUI?.refresh?.());
    }
  }

  function normalizeAgeList(rawList, targetLen, allowAdultStudent = false) {
    const arr = Array.isArray(rawList) ? rawList : [];
    const out = [];
    for (let i = 0; i < targetLen; i++) {
      const v = arr[i];
      if (allowAdultStudent && v === '18+') {
        out.push('18+');
      } else if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) {
        const n = Math.max(0, Math.min(17, Math.round(Number(v))));
        out.push(String(n));
      } else {
        out.push('');
      }
    }
    return out;
  }

  function normalizeTripTravelers(trip) {
    const raw = trip?.travelers;
    const adults = Math.max(1, Math.min(20, Math.round(Number(raw?.adults ?? 1)) || 1));
    const students = Math.max(0, Math.min(20, Math.round(Number(raw?.students ?? 0)) || 0));
    const children = Math.max(0, Math.min(20, Math.round(Number(raw?.children ?? 0)) || 0));
    const studentAges = normalizeAgeList(raw?.studentAges, students, true);
    const childAges = normalizeAgeList(raw?.childAges, children, false);
    return { adults, students, children, studentAges, childAges, total: adults + students + children };
  }

  function formatTravelersSummary(t) {
    const parts = [];
    if (t.adults) parts.push(`${t.adults}大`);
    if (t.students) parts.push(`${t.students}青`);
    if (t.children) parts.push(`${t.children}小`);
    return parts.join('') || '1人';
  }

  function renderTripHeader() {
    const trip = getActiveTrip();
    const colorMeta = TRIP_COVER_COLORS[trip.coverColor] || TRIP_COVER_COLORS.sage;

    const titleInput = document.getElementById('trip-title-input');
    const startInput = document.getElementById('trip-start-date');
    const endInput = document.getElementById('trip-end-date');
    const durationBadge = document.getElementById('trip-duration-badge');
    const coverStrip = document.getElementById('trip-cover-strip');
    const ambientGlow = document.getElementById('trip-ambient-glow');
    const destPill = document.getElementById('trip-destination-pill');

    if (coverStrip) {
      coverStrip.className = `absolute top-0 inset-x-0 h-1.5 ${colorMeta.strip} transition-colors duration-300`;
    }
    if (ambientGlow) {
      ambientGlow.className = `pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full ${colorMeta.glow} blur-2xl transition-colors duration-300`;
    }
    if (destPill) {
      const parts = [trip.destinationCity, trip.country].filter(Boolean);
      if (parts.length > 0) {
        const curCode = trip.defaultCurrency || trip.localCurrency || 'JPY';
        destPill.textContent = `📍 ${parts.join(' · ')}（${curCode}）`;
        destPill.classList.remove('hidden');
        destPill.classList.add('inline-flex');
      } else {
        destPill.classList.remove('inline-flex');
        destPill.classList.add('hidden');
      }
    }

    const travelersPill = document.getElementById('trip-travelers-pill');
    if (travelersPill) {
      const t = normalizeTripTravelers(trip);
      if (t.total > 1) {
        travelersPill.textContent = `👥 ${formatTravelersSummary(t)}（共${t.total}人）`;
        travelersPill.classList.remove('hidden');
        travelersPill.classList.add('inline-flex');
      } else {
        travelersPill.classList.add('hidden');
        travelersPill.classList.remove('inline-flex');
      }
    }

    if (document.activeElement !== titleInput) {
      titleInput.value = trip.title;
    }
    startInput.value = trip.startDate;
    endInput.value = trip.endDate;

    const dateRangeLabel = document.getElementById('trip-date-range-label');
    if (dateRangeLabel) {
      const s = String(trip.startDate || '').trim();
      const e = String(trip.endDate || '').trim();
      if (s && e) {
        const sSlash = s.replace(/-/g, '/');
        const eSlash = e.replace(/-/g, '/');
        const sameYear = s.slice(0, 4) === e.slice(0, 4);
        dateRangeLabel.textContent = sameYear ? `${sSlash} – ${eSlash.slice(5)}` : `${sSlash} – ${eSlash}`;
      } else {
        dateRangeLabel.textContent = s ? s.replace(/-/g, '/') : '設定出發日期';
      }
    }

    const totalDays = getTripDays();
    const nights = Math.max(totalDays - 1, 0);
    durationBadge.textContent = nights > 0 ? `${totalDays} 天 ${nights} 夜` : '1 日輕旅行';

    // Clamp activeDay within totalDays
    if (uiState.activeDay > totalDays) {
      uiState.activeDay = totalDays;
    }

    const stickyDayEl = document.getElementById('sticky-bar-day-label');
    if (stickyDayEl) stickyDayEl.textContent = `Day ${uiState.activeDay}`;

    // Summary Metrics
    document.getElementById('stat-itinerary-count').textContent = trip.itinerary.length;

    const packTotal = trip.packing.length;
    const packDone = trip.packing.filter((item) => item.checked).length;
    const packPct = packTotal === 0 ? 0 : Math.round((packDone / packTotal) * 100);
    document.getElementById('stat-packing-percent').textContent = `${packPct}%`;
    document.getElementById('stat-packing-detail').textContent = `${packDone} / ${packTotal} 項`;

    const homeCur = getHomeCurrency();
    const expenseTotalHome = trip.expenses.reduce((sum, item) => sum + getExpenseInHomeCurrency(item), 0);
    document.getElementById('stat-expense-total').textContent = formatShortAmount(expenseTotalHome, homeCur, true);
    const statUnitEl = document.getElementById('stat-expense-unit');
    if (statUnitEl) statUnitEl.textContent = `${homeCur} 總計`;
  }

  // -------------------- A. ITINERARY (EXTRACTED TO itinerary.js) --------------------
  function renderItinerary() {
    window.TravelItinerary?.render?.();
  }

  // -------------------- B & C. PACKING + EXPENSES (EXTRACTED TO packing.js & expenses.js) --------------------
  function renderPacking() {
    window.TravelPacking?.render?.();
  }

  function renderCurrencyControls() {
    window.TravelExpenses?.renderCurrencyControls?.();
  }

  function renderExpenses() {
    window.TravelExpenses?.render?.();
  }

  function renderJournalPreview() {
    if (window.TravelJournal && typeof window.TravelJournal.render === 'function') {
      window.TravelJournal.render();
    }
    if (window.TravelAdvisor && typeof window.TravelAdvisor.refreshDayOptions === 'function') {
      window.TravelAdvisor.refreshDayOptions();
    }
    if (window.TravelAdvisor && typeof window.TravelAdvisor.refreshTripAnchors === 'function') {
      window.TravelAdvisor.refreshTripAnchors();
    }
    if (window.TravelVouchers && typeof window.TravelVouchers.render === 'function') {
      window.TravelVouchers.render();
    }
    if (window.TravelReminders && typeof window.TravelReminders.refresh === 'function') {
      window.TravelReminders.refresh();
    }
    if (window.TravelMapUI && typeof window.TravelMapUI.refresh === 'function') {
      window.TravelMapUI.refresh();
    }
  }

  // ==================== MODAL: SPOT ADD / EDIT & GLOBAL CUSTOM CATEGORIES (EXTRACTED TO spot-modal.js) ====================
  function populateSpotCategorySelect(selectedValue = '景點體驗') {
    return window.TravelSpotModal?.populateSpotCategorySelect(selectedValue);
  }
  function updateSpotLocationFieldState(categoryName) {
    return window.TravelSpotModal?.updateSpotLocationFieldState(categoryName);
  }
  function setCustomCategoryManagerOpen(open) {
    return window.TravelSpotModal?.setCustomCategoryManagerOpen(open);
  }
  function renderCustomCategoryManagerList() {
    return window.TravelSpotModal?.renderCustomCategoryManagerList();
  }
  function toggleCustomCategoryNeedsLocation(targetName) {
    return window.TravelSpotModal?.toggleCustomCategoryNeedsLocation(targetName);
  }
  function addCustomSpotCategory(rawName, needsLocation = true) {
    return window.TravelSpotModal?.addCustomSpotCategory(rawName, needsLocation) ?? false;
  }
  function renameCustomSpotCategory(oldName, rawNewName) {
    return window.TravelSpotModal?.renameCustomSpotCategory(oldName, rawNewName) ?? false;
  }
  function deleteCustomSpotCategory(targetName) {
    return window.TravelSpotModal?.deleteCustomSpotCategory(targetName);
  }
  function syncDurationPresetPills(rawVal) {
    return window.TravelSpotModal?.syncDurationPresetPills(rawVal);
  }
  function openSpotModal(spot = null) {
    return window.TravelSpotModal?.openSpotModal(spot);
  }
  function closeSpotModal() {
    return window.TravelSpotModal?.closeSpotModal();
  }

  // ==================== MODAL: TRIP CREATE / EDIT, CITY AUTOCOMPLETE & DELETE (EXTRACTED TO trip-modal.js) ====================
  function populateTripModalSelects() {
    return window.TravelTripModal?.populateTripModalSelects();
  }
  function hideCitySuggestions() {
    return window.TravelTripModal?.hideCitySuggestions();
  }
  function applyCitySelection(cityObj) {
    return window.TravelTripModal?.applyCitySelection(cityObj);
  }
  function renderCitySuggestions(query) {
    return window.TravelTripModal?.renderCitySuggestions(query);
  }
  function setTripModalColor(colorKey) {
    return window.TravelTripModal?.setTripModalColor(colorKey);
  }
  function updateTripModalRateHint() {
    return window.TravelTripModal?.updateTripModalRateHint();
  }
  function openTripModal(mode = 'create') {
    return window.TravelTripModal?.openTripModal(mode);
  }
  function closeTripModal() {
    return window.TravelTripModal?.closeTripModal();
  }
  function openDeleteTripModal() {
    return window.TravelTripModal?.openDeleteTripModal();
  }
  function closeDeleteTripModal() {
    return window.TravelTripModal?.closeDeleteTripModal();
  }


  // Route optimization preview modal & Pointer Events drag-and-drop moved to itinerary.js (window.TravelItinerary)
  function renderOptimizeConfirmPreview() {
    window.TravelItinerary?.renderOptimizeConfirmPreview?.();
  }
  function openOptimizeConfirmModal() {
    window.TravelItinerary?.openOptimizeConfirmModal?.();
  }
  function closeOptimizeConfirmModal() {
    window.TravelItinerary?.closeOptimizeConfirmModal?.();
  }
  function setupItineraryDragAndDrop() {
    window.TravelItinerary?.setupDragAndDrop?.();
  }

  // ==================== TAB SWITCHING (3 TOP-LEVEL VIEWS + 4 MANAGER SUB-TABS) ====================
  function switchMainTab(tabName) {
    const validTabs = ['manager', 'explore', 'journal'];
    const targetTab = validTabs.includes(tabName) ? tabName : 'manager';
    uiState.mainTab = targetTab;

    const views = {
      manager: document.getElementById('view-manager'),
      explore: document.getElementById('view-explore'),
      journal: document.getElementById('view-journal'),
    };
    const buttons = {
      manager: document.getElementById('tab-btn-manager'),
      explore: document.getElementById('tab-btn-explore'),
      journal: document.getElementById('tab-btn-journal'),
    };

    validTabs.forEach((key) => {
      const isAct = key === targetTab;
      if (views[key]) views[key].classList.toggle('hidden', !isAct);
      if (buttons[key]) {
        buttons[key].classList.toggle('active', isAct);
        buttons[key].setAttribute('aria-selected', isAct ? 'true' : 'false');
      }
    });

    document.querySelectorAll('[data-quick-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quickTab === targetTab);
    });
    const stickyAddBtn = document.getElementById('btn-sticky-add-spot');
    if (stickyAddBtn) {
      stickyAddBtn.classList.toggle('hidden', targetTab !== 'manager');
    }

    if (targetTab === 'explore') {
      if (dirtyTabs.explore) {
        dirtyTabs.explore = false;
        window.TravelAdvisor?.refreshTripAnchors?.();
      }
      window.TravelMapUI?.onExploreTabShown?.();
    } else if (targetTab === 'journal') {
      const activeFontId = getActiveJournalFontId();
      if (JOURNAL_HANDWRITING_FONTS[activeFontId]?.needsExtraFonts) {
        ensureJournalExtraFontsLoaded();
      }
      dirtyTabs.journal = false;
      window.TravelJournal?.render?.();
    } else if (targetTab === 'manager') {
      flushActiveManagerSubTab();
    }
  }

  function switchSubTab(subTabName) {
    if (subTabName === 'explore') {
      switchMainTab('explore');
      return;
    }
    uiState.subTab = subTabName;
    document.querySelectorAll('.sub-tab-btn').forEach((btn) => {
      const isActive = btn.dataset.subTab === subTabName;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    document.querySelectorAll('.sub-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `panel-${subTabName}`);
    });
    const smartMenu = document.getElementById('smart-schedule-menu');
    const smartTrigger = document.getElementById('btn-smart-schedule-menu');
    if (smartMenu) smartMenu.classList.add('hidden');
    if (smartTrigger) smartTrigger.setAttribute('aria-expanded', 'false');
    flushActiveManagerSubTab();
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Main tabs
    document.querySelectorAll('[data-main-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchMainTab(btn.dataset.mainTab));
    });

    // Sub tabs
    document.querySelectorAll('[data-sub-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchSubTab(btn.dataset.subTab));
    });

    // Dismiss storage warning banner
    document.getElementById('btn-dismiss-storage-warning')?.addEventListener('click', () => {
      document.getElementById('storage-warning-banner')?.classList.add('hidden');
    });

    // Storage warning banner: open Cloud Sync modal
    document.getElementById('btn-storage-warning-cloud')?.addEventListener('click', () => {
      window.TravelCloudSync?.openModal?.();
    });

    // Trip Switcher & Multi-Trip Modals
    document.getElementById('trip-switcher-select')?.addEventListener('change', (e) => {
      switchActiveTrip(e.target.value);
      const active = getActiveTrip();
      showToast(`已切換至旅程「${active.title || '未命名旅程'}」`, 'info');
    });

    document.getElementById('btn-open-new-trip')?.addEventListener('click', () => openTripModal('create'));
    document.getElementById('btn-edit-trip')?.addEventListener('click', () => openTripModal('edit'));
    document.getElementById('btn-delete-trip')?.addEventListener('click', () => {
      closeTripModal();
      openDeleteTripModal();
    });

    // Collapsible Currency & Exchange Rate Bar in Expenses (collapsed by default)
    document.getElementById('btn-toggle-currency-bar')?.addEventListener('click', () => {
      const body = document.getElementById('currency-bar-body');
      const btn = document.getElementById('btn-toggle-currency-bar');
      const label = document.getElementById('btn-toggle-currency-bar-label');
      if (!body || !btn) return;
      const willOpen = body.classList.contains('hidden');
      body.classList.toggle('hidden', !willOpen);
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (label) {
        const closedLabel = getHomeCurrency() === getLocalCurrency() ? '切換外幣／匯率 ▾' : '調整與試算 ▾';
        label.textContent = willOpen ? '收合設定 ▴' : closedLabel;
      }
    });

    document.getElementById('btn-close-trip-modal')?.addEventListener('click', closeTripModal);
    document.getElementById('btn-cancel-trip-modal')?.addEventListener('click', closeTripModal);

    document.getElementById('trip-color-picker')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-trip-color]');
      if (!btn) return;
      setTripModalColor(btn.dataset.tripColor);
    });

    document.getElementById('trip-modal-start')?.addEventListener('change', (e) => {
      const endInput = document.getElementById('trip-modal-end');
      if (endInput && endInput.value && endInput.value < e.target.value) {
        endInput.value = e.target.value;
      }
    });

    // City Autocomplete in Trip Modal
    const cityInput = document.getElementById('trip-modal-city');
    const citySuggestionsBox = document.getElementById('trip-city-suggestions');

    cityInput?.addEventListener('focus', () => {
      renderCitySuggestions(cityInput.value);
    });

    cityInput?.addEventListener('input', (e) => {
      const val = e.target.value;
      renderCitySuggestions(val);
      const exact = window.TravelCities?.findExactCity(val);
      if (exact) {
        const countrySel = document.getElementById('trip-modal-country');
        const currencySel = document.getElementById('trip-modal-currency');
        if (countrySel && exact.country) countrySel.value = exact.country;
        if (currencySel && exact.currency && CURRENCIES[exact.currency]) {
          currencySel.value = exact.currency;
          updateTripModalRateHint();
        }
      }
    });

    document.getElementById('trip-modal-currency')?.addEventListener('change', updateTripModalRateHint);

    citySuggestionsBox?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-city-pick]');
      if (!btn || !window.TravelCities) return;
      const picked = window.TravelCities.findExactCity(btn.dataset.cityPick);
      if (picked) {
        applyCitySelection(picked);
        updateTripModalRateHint();
      }
    });

    document.getElementById('trip-modal')?.addEventListener('click', (e) => {
      if (!e.target.closest('#trip-modal-city') && !e.target.closest('#trip-city-suggestions')) {
        hideCitySuggestions();
      }
    });

    document.getElementById('trip-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const mode = document.getElementById('trip-modal-mode').value;
      const rawTitle = document.getElementById('trip-modal-name').value.trim();
      const title = rawTitle || (mode === 'edit' ? '我的新旅程' : '新旅程');
      const destinationCity = document.getElementById('trip-modal-city')?.value.trim() || '';
      const country = document.getElementById('trip-modal-country')?.value.trim() || '';
      const selectedCurrency = document.getElementById('trip-modal-currency')?.value || 'JPY';
      const startDate = document.getElementById('trip-modal-start').value;
      const endDate = document.getElementById('trip-modal-end').value;
      const tag = document.getElementById('trip-modal-tag').value.trim();
      const coverColor = document.getElementById('trip-modal-color').value || 'sage';

      if (endDate < startDate) {
        showToast('結束日期不能早於出發日期', 'error');
        return;
      }

      // Save custom city mapping to localStorage if user typed a new city + country/currency
      if (destinationCity && window.TravelCities) {
        const savedCustom = window.TravelCities.saveCustomCityMapping({
          city: destinationCity,
          country,
          currency: selectedCurrency,
          symbol: CURRENCIES[selectedCurrency]?.symbol || selectedCurrency,
        });
        if (savedCustom) {
          showToast(`已記憶自訂城市「${destinationCity}」→ ${country || '其他地區'}（${selectedCurrency}）`, 'info');
        }
      }

      if (mode === 'edit') {
        const trip = getActiveTrip();
        const currencyChanged = (trip.defaultCurrency || trip.localCurrency) !== selectedCurrency;
        trip.title = title;
        trip.destinationCity = destinationCity;
        trip.country = country;
        trip.startDate = startDate;
        trip.endDate = endDate;
        trip.tag = tag;
        trip.travelers = readTripModalTravelers();
        trip.coverColor = TRIP_COVER_COLORS[coverColor] ? coverColor : 'sage';

        if (currencyChanged) {
          trip.localCurrency = selectedCurrency;
          trip.defaultCurrency = selectedCurrency;
          const cached = getCachedPairRate(getHomeCurrency(), selectedCurrency);
          if (cached) {
            trip.exchangeRate = cached.rate;
            trip.rateUpdatedAt = cached.updatedAt;
            trip.rateSource = 'cache';
          } else {
            trip.exchangeRate = getReferenceRate(selectedCurrency, getHomeCurrency());
            trip.rateSource = '';
          }
        }

        const movedOrphans = clampOrphanedSpotsAfterDateChange(trip);
        saveState();
        renderAll();
        closeTripModal();
        showToast(
          movedOrphans > 0
            ? `已更新旅程，並將 ${movedOrphans} 個超出天數的行程移至 Day ${getTripDays()}`
            : '已更新旅程資訊（歷史記帳紀錄不受影響）',
          movedOrphans > 0 ? 'warning' : 'success'
        );
        if (currencyChanged) {
          syncLiveExchangeRate({ allowCacheFallback: true });
        }
      } else {
        const homeCur = 'MOP';
        const cached = getCachedPairRate(homeCur, selectedCurrency);
        const newTrip = createBlankTrip({
          title,
          destinationCity,
          country,
          startDate,
          endDate,
          tag,
          travelers: readTripModalTravelers(),
          coverColor,
          homeCurrency: homeCur,
          localCurrency: selectedCurrency,
          defaultCurrency: selectedCurrency,
          exchangeRate: cached ? cached.rate : getReferenceRate(selectedCurrency, homeCur),
          rateUpdatedAt: cached ? cached.updatedAt : '',
          rateSource: cached ? 'cache' : '',
        });
        store.trips.push(newTrip);
        switchActiveTrip(newTrip.id);
        closeTripModal();
        showToast(`已建立並切換至「${newTrip.title}」（預設幣別 ${selectedCurrency}）！`, 'success');
        syncLiveExchangeRate({ allowCacheFallback: true });
      }
    });

    // Delete Trip Confirmation Modal
    document.getElementById('btn-cancel-delete-trip')?.addEventListener('click', closeDeleteTripModal);

    document.getElementById('btn-confirm-delete-trip')?.addEventListener('click', async () => {
      const active = getActiveTrip();
      const deletedId = active.id;
      const deletedTitle = active.title || '未命名旅程';
      store.trips = store.trips.filter((t) => t.id !== deletedId);

      // Clean up orphaned blobs for the deleted trip in IndexedDB
      if (window.TravelStorage) {
        await window.TravelStorage.deleteImagesByTrip(deletedId);
      }

      if (store.trips.length === 0) {
        const fresh = createBlankTrip({ title: '我的新旅程' });
        store.trips.push(fresh);
      }

      closeDeleteTripModal();
      switchActiveTrip(store.trips[0].id);
      refreshStorageWarning();
      showToast(`已刪除旅程「${deletedTitle}」`, 'info');
    });

    // Trip Title & Dates (Inline quick edit)
    let titleInputTimer = null;
    document.getElementById('trip-title-input').addEventListener('input', (e) => {
      const trip = getActiveTrip();
      trip.title = e.target.value;
      clearTimeout(titleInputTimer);
      titleInputTimer = setTimeout(() => {
        saveState();
        renderTripSwitcher();
      }, 300);
    });

    document.getElementById('trip-start-date').addEventListener('change', (e) => {
      const trip = getActiveTrip();
      trip.startDate = e.target.value;
      if (trip.endDate && trip.endDate < trip.startDate) {
        trip.endDate = trip.startDate;
      }
      const movedOrphans = clampOrphanedSpotsAfterDateChange(trip);
      saveState();
      renderAll();
      if (movedOrphans > 0) {
        showToast(`行程天數縮短，已將 ${movedOrphans} 個超出天數的景點移至 Day ${getTripDays()}`, 'warning', { durationMs: 5000 });
      }
    });

    document.getElementById('trip-end-date').addEventListener('change', (e) => {
      const trip = getActiveTrip();
      if (e.target.value < trip.startDate) {
        showToast('結束日期不能早於出發日期', 'error');
        e.target.value = trip.endDate;
        return;
      }
      trip.endDate = e.target.value;
      const movedOrphans = clampOrphanedSpotsAfterDateChange(trip);
      saveState();
      renderAll();
      if (movedOrphans > 0) {
        showToast(`行程天數縮短，已將 ${movedOrphans} 個超出天數的景點移至 Day ${getTripDays()}`, 'warning', { durationMs: 5000 });
      }
    });

    // Itinerary: Single-Row Day Stepper & Dropdown
    document.getElementById('day-select-dropdown')?.addEventListener('change', (e) => {
      const d = Number(e.target.value);
      if (!Number.isInteger(d) || d < 1 || d > getTripDays()) return;
      uiState.activeDay = d;
      renderItinerary();
      window.TravelMapUI?.refresh?.();
    });

    document.getElementById('btn-prev-day')?.addEventListener('click', () => {
      if (uiState.activeDay <= 1) return;
      uiState.activeDay -= 1;
      renderItinerary();
      window.TravelMapUI?.refresh?.();
    });

    document.getElementById('btn-next-day')?.addEventListener('click', () => {
      if (uiState.activeDay >= getTripDays()) return;
      uiState.activeDay += 1;
      renderItinerary();
      window.TravelMapUI?.refresh?.();
    });

    // Smart Schedule Dropdown (Trip-Level Tools: Hotel Schedule + Calibrate All Days)
    function closeSmartScheduleMenu() {
      const menu = document.getElementById('smart-schedule-menu');
      const trigger = document.getElementById('btn-smart-schedule-menu');
      if (menu) menu.classList.add('hidden');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    }

    document.getElementById('btn-smart-schedule-menu')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = document.getElementById('smart-schedule-menu');
      const trigger = document.getElementById('btn-smart-schedule-menu');
      if (!menu) return;
      const willOpen = menu.classList.contains('hidden');
      menu.classList.toggle('hidden', !willOpen);
      if (trigger) trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('smart-schedule-dropdown');
      if (wrap && !wrap.contains(e.target)) closeSmartScheduleMenu();
    });


    // Clickable Day Progress Pill: Toggle All / Incomplete Only
    document.getElementById('current-day-count')?.addEventListener('click', () => {
      const trip = getActiveTrip();
      const spots = getSortedDaySpots(uiState.activeDay, trip);
      if (spots.length === 0) return;
      uiState.itineraryFilter = uiState.itineraryFilter === 'incomplete' ? 'all' : 'incomplete';
      renderItinerary();
      window.TravelMapUI?.refreshTimelineLegs?.();
    });

    document.getElementById('btn-open-hotel-schedule')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
      openHotelScheduleModal();
    });
    document.getElementById('btn-close-hotel-schedule-modal')?.addEventListener('click', closeHotelScheduleModal);
    document.getElementById('btn-cancel-hotel-schedule')?.addEventListener('click', closeHotelScheduleModal);

    document.getElementById('hotel-schedule-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const totalDays = getTripDays();
      const scope =
        document.querySelector('input[name="hotel-schedule-scope"]:checked')?.value === 'day' ? 'day' : 'all';
      const fallbackName =
        document.getElementById('hotel-schedule-fallback-name')?.value.trim() || '酒店（待定）';
      const forceBreakfast = Boolean(document.getElementById('hotel-schedule-includes-breakfast')?.checked);

      const prevSnapshot = captureItinerarySnapshot(trip);
      const prevPrefs = normalizeSchedulePrefs(trip.schedulePrefs);
      const nextPrefs = normalizeSchedulePrefs({
        pace: document.getElementById('hotel-schedule-pace')?.value || prevPrefs.pace,
        checkinBufferMins: document.getElementById('hotel-schedule-checkin-buffer')?.value ?? prevPrefs.checkinBufferMins,
        travelMode: document.getElementById('hotel-schedule-travel-mode')?.value || prevPrefs.travelMode,
        fallbackTravelMins: document.getElementById('hotel-schedule-fallback-travel')?.value ?? prevPrefs.fallbackTravelMins,
        onlineRouting: Boolean(document.getElementById('hotel-schedule-online-routing')?.checked),
        fallbackHotelName: fallbackName,
      });
      trip.schedulePrefs = nextPrefs;
      window.TravelMapCore?.setOnlineRoutingEnabled?.(nextPrefs.onlineRouting);

      const targetDays =
        scope === 'day' ? [uiState.activeDay] : Array.from({ length: totalDays }, (_, i) => i + 1);

      let totalAdded = 0;
      let totalUpdated = 0;
      for (const d of targetDays) {
        const res = applyHotelScheduleForDay(trip, d, totalDays, fallbackName, forceBreakfast);
        totalAdded += res.added;
        totalUpdated += res.updated;
      }

      saveState();
      renderAll();
      window.TravelMapUI?.refresh?.();
      closeHotelScheduleModal();

      const paceLabel = SCHEDULE_PACE_PRESETS[nextPrefs.pace]?.label || '標準平衡';
      const undoOpts = {
        actionLabel: '復原',
        durationMs: 8000,
        onAction: () => {
          const activeTrip = (store?.trips || []).find((t) => t.id === prevSnapshot.tripId) || getActiveTrip();
          if (activeTrip) {
            activeTrip.schedulePrefs = prevPrefs;
            window.TravelMapCore?.setOnlineRoutingEnabled?.(prevPrefs.onlineRouting);
          }
          restoreItinerarySnapshot(prevSnapshot, '已復原酒店排程前的行程與參數');
        },
      };

      if (totalAdded === 0 && totalUpdated === 0) {
        showToast(`已儲存排程參數（${paceLabel}）；單日行程無需安排過夜酒店節點`, 'info');
      } else if (totalAdded === 0) {
        showToast(
          `🏨 已更新 ${totalUpdated} 個既有酒店排程節點並依「${paceLabel}」重新校準時間`,
          'success',
          undoOpts
        );
      } else {
        showToast(
          `🏨 已套用酒店排程（新增 ${totalAdded} 個${totalUpdated > 0 ? `、更新 ${totalUpdated} 個` : ''}節點 · ${paceLabel}）並完成時間校準`,
          'success',
          undoOpts
        );
      }
    });

    document.getElementById('btn-save-schedule-prefs-only')?.addEventListener('click', () => {
      const trip = getActiveTrip();
      const fallbackName =
        document.getElementById('hotel-schedule-fallback-name')?.value.trim() || '酒店（待定）';
      const shouldRecalcAll = Boolean(document.getElementById('hotel-schedule-recalc-all-after-save')?.checked);
      const prevPrefs = normalizeSchedulePrefs(trip.schedulePrefs);
      const nextPrefs = normalizeSchedulePrefs({
        pace: document.getElementById('hotel-schedule-pace')?.value || prevPrefs.pace,
        checkinBufferMins: document.getElementById('hotel-schedule-checkin-buffer')?.value ?? prevPrefs.checkinBufferMins,
        travelMode: document.getElementById('hotel-schedule-travel-mode')?.value || prevPrefs.travelMode,
        fallbackTravelMins: document.getElementById('hotel-schedule-fallback-travel')?.value ?? prevPrefs.fallbackTravelMins,
        onlineRouting: Boolean(document.getElementById('hotel-schedule-online-routing')?.checked),
        fallbackHotelName: fallbackName,
      });
      trip.schedulePrefs = nextPrefs;
      window.TravelMapCore?.setOnlineRoutingEnabled?.(nextPrefs.onlineRouting);

      const recalcCheckbox = document.getElementById('hotel-schedule-recalc-all-after-save');
      if (recalcCheckbox) recalcCheckbox.checked = false;

      closeHotelScheduleModal();
      if (shouldRecalcAll) {
        calibrateAllTripDaysTimes();
        return;
      }

      saveState();
      renderAll();
      window.TravelMapUI?.refresh?.();
      const paceLabel = SCHEDULE_PACE_PRESETS[nextPrefs.pace]?.label || '標準平衡';
      showToast(`⚙️ 已儲存排程節奏參數（${paceLabel}），未更動任何酒店節點`, 'success');
    });

    document.getElementById('btn-calibrate-all-times')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
      calibrateAllTripDaysTimes();
    });

    document.getElementById('btn-optimize-route')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
      const trip = getActiveTrip();
      const daySpots = getSortedDaySpots(uiState.activeDay, trip).filter((s) => !isPlanBSpot(s));
      if (daySpots.length < 2) {
        showToast(`Day ${uiState.activeDay} 至少需要 2 個景點才能整理路線與時間`, 'info');
        return;
      }
      openOptimizeConfirmModal();
    });

    document.getElementById('btn-open-cluster-modal')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
      window.TravelItinerary?.openClusterScheduleModal?.();
    });

    document.getElementById('btn-close-cluster-modal')?.addEventListener('click', () => {
      window.TravelItinerary?.closeClusterScheduleModal?.();
    });
    document.getElementById('btn-cancel-cluster-schedule')?.addEventListener('click', () => {
      window.TravelItinerary?.closeClusterScheduleModal?.();
    });
    document.getElementById('btn-confirm-cluster-schedule')?.addEventListener('click', () => {
      window.TravelItinerary?.confirmClusterSchedule?.();
    });
    document.getElementById('cluster-day-checkboxes')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cluster-day-toggle]');
      if (!btn) return;
      window.TravelItinerary?.toggleClusterDay?.(btn.dataset.clusterDayToggle);
    });
    document.getElementById('btn-cluster-select-all-days')?.addEventListener('click', () => {
      window.TravelItinerary?.selectAllClusterDays?.();
    });
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-toggle-shift-menu]') || e.target.closest('[data-shift-menu]')) return;
      document.querySelectorAll('[data-shift-menu]:not(.hidden)').forEach((m) => m.classList.add('hidden'));
    });

    document.getElementById('btn-open-ai-import-modal')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
    });

    document.getElementById('itinerary-health-bar')?.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-hotel-from-health]')) {
        openHotelScheduleModal();
        return;
      }
      if (e.target.closest('[data-goto-geocode-from-health]')) {
        switchMainTab('explore');
        showToast('已切換至「地圖探索」，可為未定位景點補齊座標', 'info');
        return;
      }
      if (e.target.closest('[data-fix-closed-days]')) {
        window.TravelRouting?.fixClosedDayConflictsForDay?.(getActiveTrip(), uiState.activeDay);
        return;
      }
      if (e.target.closest('[data-swap-rain-planb]')) {
        window.TravelRouting?.swapOutdoorWithPlanBForDay?.(getActiveTrip(), uiState.activeDay);
        return;
      }
      if (e.target.closest('[data-autofix-schedule]')) {
        window.TravelRouting?.autoFixDayScheduleOverlapAndOvertime?.(getActiveTrip(), uiState.activeDay);
        return;
      }
      if (e.target.closest('[data-decompress-day]')) {
        window.TravelRouting?.applyCrossDayDecompression?.(getActiveTrip(), uiState.activeDay);
        return;
      }
      if (e.target.closest('[data-open-optimize-from-health]')) {
        openOptimizeConfirmModal();
      }
    });

    document.getElementById('optimize-action-mode-group')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-optimize-mode]');
      if (!btn) return;
      window.TravelItinerary?.setOptimizeModalMode?.(btn.dataset.optimizeMode);
    });
    document.getElementById('optimize-start-mode')?.addEventListener('change', renderOptimizeConfirmPreview);
    document.getElementById('optimize-custom-start-spot')?.addEventListener('change', renderOptimizeConfirmPreview);
    document.getElementById('btn-cancel-optimize-confirm')?.addEventListener('click', closeOptimizeConfirmModal);
    document.getElementById('btn-confirm-optimize-route')?.addEventListener('click', () => {
      const mode = window.TravelItinerary?.getOptimizeModalMode?.() || 'route';
      const startMode = document.getElementById('optimize-start-mode')?.value || 'auto';
      const customStartId = document.getElementById('optimize-custom-start-spot')?.value || '';
      closeOptimizeConfirmModal();
      if (mode === 'time_only') {
        window.TravelRouting?.calibrateDayTimesOnly?.(getActiveTrip(), uiState.activeDay);
        return;
      }
      optimizeActiveDayRoute({ startMode, customStartId });
    });

    setupItineraryDragAndDrop();
    document.getElementById('btn-open-spot-modal').addEventListener('click', () => openSpotModal());
    document.getElementById('btn-sticky-add-spot')?.addEventListener('click', () => openSpotModal());
    document.getElementById('trip-date-display-btn')?.addEventListener('click', () => {
      if (!isShareReadOnlyMode) openTripModal('edit');
    });
    document.querySelectorAll('[data-quick-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchMainTab(btn.dataset.quickTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // Auto-reveal ultra-slim sticky bar once user scrolls past top header & trip overview card
    const stickyBar = document.getElementById('compact-sticky-bar');
    const topHeaderEl = document.getElementById('app-top-header');
    if (stickyBar && topHeaderEl) {
      const updateStickyBarVisibility = () => {
        const tripCard = uiState.mainTab === 'manager' ? document.getElementById('trip-overview-card') : null;
        const anchorEl = tripCard && tripCard.offsetParent !== null ? tripCard : topHeaderEl;
        const rect = anchorEl.getBoundingClientRect();
        const shouldShow = rect.bottom <= 8;
        stickyBar.classList.toggle('is-visible', shouldShow);
        stickyBar.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
      };
      let stickyRaf = null;
      window.addEventListener(
        'scroll',
        () => {
          if (stickyRaf !== null) return;
          stickyRaf = requestAnimationFrame(() => {
            stickyRaf = null;
            updateStickyBarVisibility();
          });
        },
        { passive: true }
      );
      window.addEventListener('resize', updateStickyBarVisibility, { passive: true });
      updateStickyBarVisibility();
    }
    document.getElementById('btn-close-spot-modal').addEventListener('click', closeSpotModal);
    document.getElementById('btn-cancel-spot-modal').addEventListener('click', closeSpotModal);

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
        e.preventDefault();
        openTripSearchModal();
        return;
      }
      if (e.key !== 'Escape') return;
      closeSmartScheduleMenu();
      const isOpen = (id) => {
        const el = document.getElementById(id);
        return Boolean(el && !el.classList.contains('hidden'));
      };
      if (isOpen('trip-search-modal')) closeTripSearchModal();
      if (isOpen('spot-modal')) closeSpotModal();
      if (isOpen('trip-modal')) closeTripModal();
      if (isOpen('delete-trip-modal')) closeDeleteTripModal();
      if (isOpen('optimize-confirm-modal')) closeOptimizeConfirmModal();
      if (isOpen('cluster-schedule-modal')) window.TravelItinerary?.closeClusterScheduleModal?.();
      if (isOpen('hotel-schedule-modal')) closeHotelScheduleModal();
      if (isOpen('transit-leg-modal')) closeTransitLegModal();
    });

    // Spot Category Select & Inline Custom Category Manager (Global Across All Trips)
    document.getElementById('spot-category')?.addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === ADD_CUSTOM_CATEGORY_SENTINEL) {
        e.target.value = window.TravelSpotModal?.getLastValidSpotCategory?.() || '景點體驗';
        setCustomCategoryManagerOpen(true);
        setTimeout(() => document.getElementById('custom-category-new-input')?.focus(), 40);
      } else {
        const nextCat = val || '景點體驗';
        window.TravelSpotModal?.setLastValidSpotCategory?.(nextCat);
        updateSpotLocationFieldState(nextCat);
        applySpotModalContextMode(nextCat, { isEdit: false });
        const defMins = SPOT_CATEGORIES[normalizeSpotCategory(nextCat)]?.defaultDurationMins;
        const durInp = document.getElementById('spot-duration-mins');
        if (defMins && durInp && !durInp.value) {
          durInp.value = String(defMins);
          syncDurationPresetPills(defMins);
        }
      }
    });

    document.getElementById('btn-manage-custom-categories')?.addEventListener('click', () => {
      const panel = document.getElementById('spot-category-manager-panel');
      const isHidden = !panel || panel.classList.contains('hidden');
      setCustomCategoryManagerOpen(isHidden);
      if (isHidden) {
        setTimeout(() => document.getElementById('custom-category-new-input')?.focus(), 40);
      }
    });

    document.getElementById('btn-close-category-manager')?.addEventListener('click', () => {
      setCustomCategoryManagerOpen(false);
    });

    document.getElementById('btn-add-custom-category')?.addEventListener('click', () => {
      const input = document.getElementById('custom-category-new-input');
      const locCheckbox = document.getElementById('custom-category-needs-location');
      if (!input) return;
      const needsLoc = locCheckbox ? locCheckbox.checked : true;
      if (addCustomSpotCategory(input.value, needsLoc)) {
        input.value = '';
        if (locCheckbox) locCheckbox.checked = true;
      }
    });

    document.getElementById('custom-category-new-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const input = e.target;
        const locCheckbox = document.getElementById('custom-category-needs-location');
        const needsLoc = locCheckbox ? locCheckbox.checked : true;
        if (addCustomSpotCategory(input.value, needsLoc)) {
          input.value = '';
          if (locCheckbox) locCheckbox.checked = true;
        }
      }
    });

    document.getElementById('custom-category-list')?.addEventListener('click', (e) => {
      const toggleLocBtn = e.target.closest('[data-toggle-cat-loc]');
      if (toggleLocBtn) {
        toggleCustomCategoryNeedsLocation(toggleLocBtn.dataset.toggleCatLoc);
        return;
      }

      const startRenameBtn = e.target.closest('[data-start-rename-cat]');
      if (startRenameBtn) {
        window.TravelSpotModal?.setEditingCustomCategoryName?.(startRenameBtn.dataset.startRenameCat);
        renderCustomCategoryManagerList();
        setTimeout(() => {
          document.querySelector('#custom-category-list [data-rename-input]')?.focus();
        }, 30);
        return;
      }

      const cancelBtn = e.target.closest('[data-cancel-rename-cat]');
      if (cancelBtn) {
        window.TravelSpotModal?.setEditingCustomCategoryName?.(null);
        renderCustomCategoryManagerList();
        return;
      }

      const confirmBtn = e.target.closest('[data-confirm-rename-cat]');
      if (confirmBtn) {
        const oldName = confirmBtn.dataset.confirmRenameCat;
        const input = document.querySelector('#custom-category-list [data-rename-input]');
        if (input) renameCustomSpotCategory(oldName, input.value);
        return;
      }

      const delBtn = e.target.closest('[data-delete-custom-cat]');
      if (delBtn) {
        deleteCustomSpotCategory(delBtn.dataset.deleteCustomCat);
      }
    });

    document.getElementById('custom-category-list')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const input = e.target.closest('[data-rename-input]');
        if (input) {
          e.preventDefault();
          renameCustomSpotCategory(input.dataset.renameInput, input.value);
        }
      }
    });

    // Quick Duration Preset Pills <-> #spot-duration-mins Two-Way Sync
    document.getElementById('spot-duration-presets')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-duration-preset]');
      if (!btn) return;
      const input = document.getElementById('spot-duration-mins');
      if (!input) return;
      const preset = btn.dataset.durationPreset;
      input.value = preset === 'clear' ? '' : preset;
      syncDurationPresetPills(input.value);
    });

    document.getElementById('spot-duration-mins')?.addEventListener('input', (e) => {
      syncDurationPresetPills(e.target.value);
    });

    let isSavingSpot = false;
    document.getElementById('spot-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSavingSpot) return;
      const submitBtn = document.querySelector('#spot-modal button[type="submit"][form="spot-form"], #spot-form button[type="submit"]');
      const saveAndAddBtn = document.getElementById('btn-save-spot-and-add');
      isSavingSpot = true;
      if (submitBtn) submitBtn.disabled = true;
      if (saveAndAddBtn) saveAndAddBtn.disabled = true;

      try {
        const trip = getActiveTrip();
        const editId = document.getElementById('spot-edit-id').value;
        const rawCat = document.getElementById('spot-category').value;
        const safeCat =
          rawCat && rawCat !== ADD_CUSTOM_CATEGORY_SENTINEL
            ? rawCat
            : window.TravelSpotModal?.getLastValidSpotCategory?.() || '景點體驗';
        const cutoffVal = document.getElementById('spot-cutoff-alert')?.value.trim() || '';
        const spotNameVal = document.getElementById('spot-name').value.trim();
        const editingSpotRef = editId ? trip.itinerary.find((s) => s.id === editId) : null;
        const isZeroStayHotelNode =
          editingSpotRef?.hotelRole === 'depart' ||
          editingSpotRef?.hotelRole === 'return' ||
          (isHotelCategory(safeCat) &&
            /^(?:🏨\s*)?(?:從.+出發|从.+出发|出發酒店|出发酒店|返回|回酒店|回飯店|回民宿|回住宿)/.test(spotNameVal));
        const rawDurationMins = normalizeDurationMins(document.getElementById('spot-duration-mins')?.value);
        const durationMins = isZeroStayHotelNode
          ? null
          : rawDurationMins ?? (SPOT_CATEGORIES[safeCat]?.defaultDurationMins || null);
        const isFixed = Boolean(document.getElementById('spot-is-fixed')?.checked);
        const openTime = document.getElementById('spot-open-time')?.value || '';
        const closeTime = document.getElementById('spot-close-time')?.value || '';
        const spotData = {
          day: Number(document.getElementById('spot-day').value) || 1,
          time: document.getElementById('spot-time').value,
          durationMins,
          isFixed,
          openTime,
          closeTime,
          name: spotNameVal,
          category: safeCat,
          location: document.getElementById('spot-location').value.trim(),
          planB: document.getElementById('spot-plan-b')?.value.trim() || '',
          isPlanB: Boolean(document.getElementById('spot-is-plan-b')?.checked),
          alertNote: document.getElementById('spot-alert-note')?.value.trim() || '',
          closedDays: window.TravelSpotModal?.getSpotClosedDaysFromUi?.() || [],
          cutoffAlert: cutoffVal,
          closingNote: cutoffVal,
          bookingStatus: document.getElementById('spot-booking-status')?.value || '',
          advanceBookingDays: (() => {
            const parsed = parseInt(String(document.getElementById('spot-advance-booking-days')?.value || '').trim(), 10);
            return Number.isInteger(parsed) && parsed >= 1 && parsed <= 365 ? parsed : null;
          })(),
          bookingOpenTime: (() => {
            const t = String(document.getElementById('spot-booking-open-time')?.value || '').trim();
            return /^\d{2}:\d{2}$/.test(t) ? t : '';
          })(),
          ...readSpotCostSplitPayload(),
          parkingInfo: document.getElementById('spot-parking-info')?.value.trim() || '',
          tollInfo: document.getElementById('spot-toll-info')?.value.trim() || '',
          mealType: shouldSaveSpotMealFields() ? document.getElementById('spot-meal-type')?.value || '' : '',
          actualMeal: shouldSaveSpotMealFields() ? document.getElementById('spot-actual-meal')?.value.trim() || '' : '',
          notes: document.getElementById('spot-notes').value.trim(),
          includeRefInJournal: Boolean(document.getElementById('spot-include-ref-in-journal')?.checked),
        };

        const pendingCoords = window.TravelSpotModal?.consumePendingCoords?.() || null;
        const clearCoordsRequested = Boolean(window.TravelSpotModal?.consumeClearCoordsFlag?.());
        const hasNewCoords =
          pendingCoords &&
          Number.isFinite(Number(pendingCoords.lat)) &&
          Number.isFinite(Number(pendingCoords.lon));
        if (hasNewCoords) {
          spotData.lat = Number(pendingCoords.lat);
          spotData.lon = Number(pendingCoords.lon);
        }

        if (!spotData.name) return;

        const existingSpot = editId ? trip.itinerary.find((s) => s.id === editId) : null;
        const draftImg = window.TravelSpotModal?.getDraftSpotRefImage?.() || { blob: null, removeExisting: false };
        let nextRefKey = existingSpot?.refImageRef || '';
        let nextRefFallback = existingSpot?.refImageFallback || '';
        if (draftImg.removeExisting && existingSpot?.refImageRef) {
          await window.TravelStorage?.deleteImage?.(existingSpot.refImageRef);
          nextRefKey = '';
          nextRefFallback = '';
        }
        if (draftImg.blob) {
          if (existingSpot?.refImageRef) {
            await window.TravelStorage?.deleteImage?.(existingSpot.refImageRef);
          }
          const resId = `spotref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          if (window.TravelStorage?.saveImage) {
            try {
              const savedImg = await window.TravelStorage.saveImage(trip.id, resId, draftImg.blob, 'spot_ref');
              nextRefKey = savedImg.key;
              nextRefFallback = savedImg.fallbackDataUrl || '';
            } catch (imgErr) {
              console.warn('[SpotForm] 景點參考圖儲存失敗，繼續儲存景點文字資料：', imgErr);
              showToast('參考圖儲存失敗（儲存空間可能不足），景點文字資料已保留', 'warning');
            }
          }
        }
        spotData.refImageRef = nextRefKey;
        if (nextRefFallback) spotData.refImageFallback = nextRefFallback;
        else delete spotData.refImageFallback;

        let savedSpotId = editId;
        let shouldCascade = false;

        if (editId) {
          const idx = trip.itinerary.findIndex((s) => s.id === editId);
          if (idx !== -1) {
            const prevSpot = trip.itinerary[idx];
            const prevDay = Number(prevSpot.day) || 1;
            const dayChanged = spotData.day !== prevDay;
            const prevDur = normalizeDurationMins(prevSpot.durationMins);
            const prevTime = prevSpot.time || '';
            const timeChanged = (spotData.time || '') !== prevTime;
            const durChanged = durationMins !== prevDur;
            shouldCascade = timeChanged || durChanged;
            const updatedSpot = { ...prevSpot, ...spotData };
            const cleanNameFn =
              window.TravelMapUI?.cleanSpotNameForGeocode || ((s) => String(s || '').trim());
            const locationChanged =
              String(prevSpot.location || '').trim() !== String(spotData.location || '').trim();
            const nameCoreChanged =
              cleanNameFn(prevSpot.name) !== cleanNameFn(spotData.name);
            const shouldClearCoords =
              !hasNewCoords && (clearCoordsRequested || locationChanged || nameCoreChanged);
            if (shouldClearCoords) {
              delete updatedSpot.lat;
              delete updatedSpot.lon;
              delete updatedSpot.coordSource;
            }
            if (dayChanged) {
              delete updatedSpot.order;
              if (isDayManuallyOrdered(trip, spotData.day)) {
                const targetDaySpots = getSortedDaySpots(spotData.day, trip);
                const maxOrder = targetDaySpots.reduce(
                  (max, s) => (typeof s.order === 'number' && Number.isFinite(s.order) ? Math.max(max, s.order) : max),
                  -1
                );
                updatedSpot.order = maxOrder + 1;
              }
            }
            trip.itinerary[idx] = updatedSpot;
            if (dayChanged && isDayManuallyOrdered(trip, prevDay)) {
              getSortedDaySpots(prevDay, trip).forEach((s, i) => {
                s.order = i;
              });
            }
            if (shouldClearCoords) {
              setTimeout(() => {
                window.TravelMapUI?.regeocodeSingleSpot?.(updatedSpot.id);
              }, 120);
            }
          }
        } else {
          savedSpotId = uid('spot');
          const newSpot = { id: savedSpotId, ...spotData };
          if (isDayManuallyOrdered(trip, spotData.day)) {
            const existingDaySpots = getSortedDaySpots(spotData.day, trip);
            const maxOrder = existingDaySpots.reduce(
              (max, s) => (typeof s.order === 'number' && Number.isFinite(s.order) ? Math.max(max, s.order) : max),
              -1
            );
            newSpot.order = maxOrder + 1;
          }
          trip.itinerary.push(newSpot);
          shouldCascade = Boolean(durationMins && durationMins > 0);
        }

        uiState.activeDay = spotData.day;

        let cascadeResult = { shiftedCount: 0, conflict: null, snapshot: null };
        if (shouldCascade && savedSpotId) {
          cascadeResult = autoCascadeAfterSpotSave(trip, spotData.day, savedSpotId);
        }

        saveState();
        renderAll();
        const keepOpen = !editId && Boolean(window.TravelSpotModal?.consumeKeepOpenAfterSpotSave?.());
        if (keepOpen) {
          window.TravelSpotModal?.prepareForNextSpotInModal?.({
            day: spotData.day,
            category: spotData.category,
          });
          showToast('已新增，可繼續輸入下一站', 'success');
        } else {
          closeSpotModal();

          if (cascadeResult.shiftedCount > 0 && Array.isArray(cascadeResult.snapshot)) {
            const undoSnapshot = cascadeResult.snapshot;
            const targetDay = spotData.day;
            showToast(`已依停留時間自動順推後續 ${cascadeResult.shiftedCount} 個行程`, 'success', {
              actionLabel: '復原',
              durationMs: 6500,
              onAction: () => {
                const activeTrip = getActiveTrip();
                const snapMap = new Map(undoSnapshot.map((item) => [item.id, item.time]));
                for (const s of activeTrip.itinerary || []) {
                  if (Number(s.day) === targetDay && snapMap.has(s.id)) {
                    s.time = snapMap.get(s.id);
                  }
                }
                saveState();
                renderAll();
                showToast('已復原順推前的行程時間', 'info');
              },
            });
          } else {
            const savedObj = !editId ? trip.itinerary.find((s) => s.id === savedSpotId) : null;
            const slotSuggestion =
              savedObj &&
              !savedObj.isFixed &&
              !savedObj.isPlanB &&
              hasValidCoords(savedObj) &&
              window.TravelRouting?.findBestInsertionSlot
                ? window.TravelRouting.findBestInsertionSlot(savedObj, spotData.day, trip)
                : null;

            if (slotSuggestion && slotSuggestion.hasCoordsContext && (slotSuggestion.savedKm >= 0.8 || slotSuggestion.avoidsAfterReturn)) {
              showToast(`已新增景點・建議${slotSuggestion.reason}`, 'success', {
                actionLabel: '改插最順路位',
                durationMs: 7500,
                onAction: () => moveSpotToSmartSlot(savedSpotId, spotData.day),
              });
            } else if (slotSuggestion?.betterDayHint) {
              const alt = slotSuggestion.betterDayHint;
              showToast(`已新增至 Day ${spotData.day}（放 Day ${alt.day} 可少繞 ${alt.savedVsTargetKm} km）`, 'success', {
                actionLabel: `改放 Day ${alt.day}`,
                durationMs: 7500,
                onAction: () => moveSpotToSmartSlot(savedSpotId, alt.day),
              });
            } else {
              showToast(editId ? '已更新行程景點' : '已新增行程景點', 'success');
            }
          }
        }

        if (cascadeResult.conflict) {
          const c = cascadeResult.conflict;
          showToast(
            `⚠️ 與固定行程「${c.spotName}（${c.fixedTime}）」衝突：前段預計 ${c.arriveTime} 抵達（超出 ${c.overMins} 分鐘）`,
            'warning',
            { durationMs: 6500 }
          );
        }
      } finally {
        isSavingSpot = false;
        if (submitBtn) submitBtn.disabled = false;
        if (saveAndAddBtn) saveAndAddBtn.disabled = false;
      }
    });

    document.getElementById('itinerary-day-vouchers-bar')?.addEventListener('click', async (e) => {
      const jumpBtn = e.target.closest('[data-jump-vouchers]');
      if (jumpBtn) {
        switchSubTab('vouchers');
        return;
      }
      const qrBtn = e.target.closest('[data-open-inline-qr]');
      if (qrBtn) {
        window.TravelVouchers?.openVoucherLightbox?.(qrBtn.dataset.openInlineQr, 0, qrBtn.dataset.inlineQrLeg || 'outbound');
        return;
      }
      const copyBtn = e.target.closest('[data-copy-day-ref]');
      if (copyBtn) {
        const ref = copyBtn.dataset.copyDayRef;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(ref);
          }
          showToast(`已複製訂位代號：${ref}`, 'success');
        } catch {
          showToast(`訂位代號：${ref}`, 'info');
        }
      }
    });

    document.getElementById('itinerary-timeline').addEventListener('change', (e) => {
      const checkEl = e.target.closest('[data-toggle-spot-completed]');
      if (!checkEl) return;
      const spotId = checkEl.dataset.toggleSpotCompleted;
      const trip = getActiveTrip();
      const target = (trip.itinerary || []).find((s) => s.id === spotId);
      if (!target) return;
      target.completed = Boolean(checkEl.checked);
      saveState();
      renderItinerary();
    });

    document.getElementById('itinerary-timeline').addEventListener('click', async (e) => {
      const moveClosedBtn = e.target.closest('[data-move-closed-spot]');
      if (moveClosedBtn) {
        const spotId = moveClosedBtn.dataset.moveClosedSpot;
        const targetDay = Number(moveClosedBtn.dataset.targetDay);
        window.TravelRouting?.moveClosedSpotToDay?.(getActiveTrip(), spotId, targetDay);
        return;
      }

      const openTransitBtn = e.target.closest('[data-open-transit-leg]');
      if (openTransitBtn) {
        openTransitLegModal(openTransitBtn.dataset.openTransitLeg);
        return;
      }

      const unlockLegBtn = e.target.closest('[data-unlock-leg-mode]');
      if (unlockLegBtn) {
        if (window.TravelCloudSync?.isReadOnlyShareMode?.()) return;
        const spotId = unlockLegBtn.dataset.unlockLegMode;
        if (spotId) {
          expandedLegLockSpotIds.add(spotId);
          renderItinerary();
        }
        return;
      }

      const cancelUnlockLegBtn = e.target.closest('[data-cancel-unlock-leg-mode]');
      if (cancelUnlockLegBtn) {
        const spotId = cancelUnlockLegBtn.dataset.cancelUnlockLegMode;
        if (spotId) {
          expandedLegLockSpotIds.delete(spotId);
          renderItinerary();
        }
        return;
      }

      const legModeBtn = e.target.closest('[data-set-leg-mode]');
      if (legModeBtn) {
        const spotId = legModeBtn.dataset.legSpotId;
        const toSpotId = legModeBtn.dataset.legToId || '';
        const mode = legModeBtn.dataset.setLegMode;
        const trip = getActiveTrip();
        const target = (trip.itinerary || []).find((s) => s.id === spotId);
        const nextSpot = toSpotId ? (trip.itinerary || []).find((s) => s.id === toSpotId) : null;
        if (target && ['walk', 'transit', 'drive'].includes(mode)) {
          const wasLocked = Boolean(nextSpot && isLegModeLockValid(target, nextSpot));
          const km =
            nextSpot && hasValidCoords(target) && hasValidCoords(nextSpot)
              ? haversineKm(target.lat, target.lon, nextSpot.lat, nextSpot.lon)
              : 0;
          const effectivePrevMode = wasLocked ? target.legModeLock.mode : resolveLegTransportMode(target, km, trip);

          expandedLegLockSpotIds.delete(spotId);
          target.legTransportMode = mode;
          if (nextSpot) {
            const lock = buildLegModeLock(target, nextSpot, mode);
            if (lock) target.legModeLock = lock;
          }
          saveState();
          renderItinerary();

          // 若點選的與目前實際顯示的交通方式相同（含首次鎖定預設模式），直接收折上鎖，不重抓路線也不改動時間
          if (mode === effectivePrevMode) {
            return;
          }

          const modeLabelMap = {
            walk: '🚶 步行',
            transit: '🚇 公交（地鐵優先）',
            drive: '🚗 駕車',
          };
          const changedModeLabel = modeLabelMap[mode] || mode;

          const legEl = document.querySelector(`[data-leg-from-id="${CSS.escape(spotId)}"]`);
          const legTextEl = legEl?.querySelector('[data-leg-text]');
          if (legTextEl) {
            legTextEl.textContent = '正在重新計算路線時間…';
          }

          const resolvedLegs =
            typeof window.TravelMapUI?.refreshTimelineLegs === 'function'
              ? await window.TravelMapUI.refreshTimelineLegs({
                  allowHeadless: true,
                  cascadeTimeline: false,
                })
              : null;

          const legInfo = nextSpot && resolvedLegs?.get?.(`${spotId}->${nextSpot.id}`);
          const minsSuffix = legInfo?.durationMins ? `（約 ${legInfo.durationMins} 分鐘）` : '';

          showToast(`已鎖定為「${changedModeLabel}${minsSuffix}」`, 'success', {
            actionLabel: '順延後續時間',
            durationMs: 7000,
            onAction: () => {
              recalculateActiveDayWithLegs(resolvedLegs || null, {
                cascadeFromSpotId: spotId,
                changedModeLabel,
                fromUserCascade: true,
              });
            },
          });
        }
        return;
      }

      const qrBtn = e.target.closest('[data-open-inline-qr]');
      if (qrBtn) {
        window.TravelVouchers?.openVoucherLightbox?.(qrBtn.dataset.openInlineQr, 0, qrBtn.dataset.inlineQrLeg || 'outbound');
        return;
      }

      const copyRefBtn = e.target.closest('[data-copy-day-ref]');
      if (copyRefBtn) {
        const ref = copyRefBtn.dataset.copyDayRef;
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(ref);
          showToast(`已複製訂位代號：${ref}`, 'success');
        } catch {
          showToast(`訂位代號：${ref}`, 'info');
        }
        return;
      }

      const resetFilterBtn = e.target.closest('[data-reset-itinerary-filter]');
      if (resetFilterBtn) {
        uiState.itineraryFilter = 'all';
        renderItinerary();
        window.TravelMapUI?.refreshTimelineLegs?.();
        return;
      }

      const focusMapBtn = e.target.closest('[data-focus-map-spot]');
      if (focusMapBtn) {
        window.TravelMapUI?.focusSpotOnMap?.(focusMapBtn.dataset.focusMapSpot);
        return;
      }

      const moveUpBtn = e.target.closest('[data-move-spot-up]');
      if (moveUpBtn) {
        moveSpotInDay(moveUpBtn.dataset.moveSpotUp, -1);
        return;
      }

      const moveDownBtn = e.target.closest('[data-move-spot-down]');
      if (moveDownBtn) {
        moveSpotInDay(moveDownBtn.dataset.moveSpotDown, 1);
        return;
      }

      const toggleShiftBtn = e.target.closest('[data-toggle-shift-menu]');
      if (toggleShiftBtn) {
        e.stopPropagation();
        const sid = toggleShiftBtn.dataset.toggleShiftMenu;
        document.querySelectorAll('[data-shift-menu]').forEach((m) => {
          if (m.dataset.shiftMenu !== sid) m.classList.add('hidden');
        });
        const menu = document.querySelector(`[data-shift-menu="${CSS.escape(sid)}"]`);
        if (menu) menu.classList.toggle('hidden');
        return;
      }

      const shiftSpotBtn = e.target.closest('[data-shift-spot]');
      if (shiftSpotBtn) {
        e.stopPropagation();
        const sid = shiftSpotBtn.dataset.shiftSpot;
        const deltaRaw = shiftSpotBtn.dataset.shiftDelta;
        document.querySelectorAll('[data-shift-menu]').forEach((m) => m.classList.add('hidden'));
        const deltaVal = deltaRaw === 'now' ? 'now' : Number(deltaRaw);
        window.TravelRouting?.shiftFromSpotInDay?.(getActiveTrip(), uiState.activeDay, sid, deltaVal);
        return;
      }

      const trip = getActiveTrip();
      const expBtn = e.target.closest('[data-spot-expense]');
      if (expBtn) {
        const spot = trip.itinerary.find((s) => s.id === expBtn.dataset.spotExpense);
        if (spot) {
          const catMap = {
            美食餐飲: '餐飲美食', 美食: '餐飲美食', 咖啡: '餐飲美食',
            '航班／班次': '交通移動', '通關／交通樞紐': '交通移動', 交通移動: '交通移動', 交通: '交通移動',
            住宿入住: '住宿飯店', 住宿: '住宿飯店',
            購物逛街: '伴手禮購物', 購物: '伴手禮購物',
            景點體驗: '門票體驗', 體驗: '門票體驗',
          };
          const expCat = spot.mealType || spot.actualMeal ? '餐飲美食' : catMap[normalizeSpotCategory(spot.category)] || '門票體驗';
          const dayIso = getIsoDateForDay(spot.day) || trip.startDate || '';
          const preferredName = String(spot.actualMeal || spot.name || '').trim();
          const cleanTitle = preferredName.replace(/^[✈️🚂🏨🎟️🛬🛫🍳]+\s*/, '').trim();
          const estAmt = Number(spot.estimatedCost) > 0 ? Number(spot.estimatedCost) : undefined;
          prefillExpenseForm({
            title: cleanTitle,
            date: dayIso,
            category: expCat,
            amount: estAmt,
            spotSplitMode: spot.splitMode || '',
            splitPeopleCount: Number(spot.splitPeopleCount) || 0,
          });
          showToast(
            estAmt ? `已帶入「${cleanTitle}」與預估金額，確認即可記帳` : `已帶入「${cleanTitle}」，輸入金額即可記帳`,
            'info'
          );
        }
        return;
      }

      const editBtn = e.target.closest('[data-edit-spot]');
      if (editBtn) {
        const spot = trip.itinerary.find((s) => s.id === editBtn.dataset.editSpot);
        if (spot) openSpotModal(spot);
        return;
      }

      const viewRefBtn = e.target.closest('[data-view-spot-ref]');
      if (viewRefBtn) {
        const spot = trip.itinerary.find((s) => s.id === viewRefBtn.dataset.viewSpotRef);
        if (spot?.refImageRef) {
          openSpotRefLightbox(spot);
        }
        return;
      }

      const deleteBtn = e.target.closest('[data-delete-spot]');
      if (deleteBtn) {
        const id = deleteBtn.dataset.deleteSpot;
        const origIdx = trip.itinerary.findIndex((s) => s.id === id);
        if (origIdx === -1) return;
        const removedSpot = JSON.parse(JSON.stringify(trip.itinerary[origIdx]));
        const targetTripId = trip.id;
        let undone = false;
        const imgCleanupTimer = removedSpot.refImageRef
          ? setTimeout(() => {
              if (!undone) {
                window.TravelStorage?.deleteImage?.(removedSpot.refImageRef);
              }
            }, 6000)
          : null;

        trip.itinerary.splice(origIdx, 1);
        saveState();
        renderAll();
        showToast(`已刪除「${removedSpot.name || '行程景點'}」`, 'info', {
          actionLabel: '復原',
          durationMs: 5500,
          onAction: () => {
            if (undone) return;
            undone = true;
            if (imgCleanupTimer) clearTimeout(imgCleanupTimer);
            const targetTrip = store.trips.find((t) => t.id === targetTripId);
            if (!targetTrip) return;
            if (!Array.isArray(targetTrip.itinerary)) targetTrip.itinerary = [];
            if (!targetTrip.itinerary.some((s) => s.id === removedSpot.id)) {
              const insertAt = Math.min(origIdx, targetTrip.itinerary.length);
              targetTrip.itinerary.splice(insertAt, 0, removedSpot);
            }
            saveState();
            renderAll();
            showToast('已復原刪除的行程景點', 'success');
          },
        });
      }
    });

    document.getElementById('itinerary-timeline')?.addEventListener('change', (e) => {
      const moveSel = e.target.closest('[data-quick-move-day]');
      if (!moveSel) return;
      const trip = getActiveTrip();
      const spotId = moveSel.dataset.quickMoveDay;
      const destDay = Number(moveSel.value);
      const totalDays = getTripDays();
      const spot = (trip.itinerary || []).find((s) => s.id === spotId);
      if (!spot || !Number.isInteger(destDay) || destDay < 1 || destDay > totalDays) return;
      const prevDay = Number(spot.day) || 1;
      if (destDay === prevDay) return;

      const prevOrder = spot.order;
      const targetTripId = trip.id;
      let undone = false;

      spot.day = destDay;
      delete spot.order;
      if (isDayManuallyOrdered(trip, destDay)) {
        const destSpots = getSortedDaySpots(destDay, trip).filter((s) => s.id !== spot.id);
        const maxOrder = destSpots.reduce(
          (max, s) => (typeof s.order === 'number' && Number.isFinite(s.order) ? Math.max(max, s.order) : max),
          -1
        );
        spot.order = maxOrder + 1;
      }
      if (isDayManuallyOrdered(trip, prevDay)) {
        getSortedDaySpots(prevDay, trip).forEach((s, i) => {
          s.order = i;
        });
      }

      saveState();
      renderAll();
      showToast(`已將「${spot.name}」移至 Day ${destDay}`, 'success', {
        actionLabel: '復原',
        durationMs: 5500,
        onAction: () => {
          if (undone) return;
          undone = true;
          const t = store.trips.find((tr) => tr.id === targetTripId);
          const sObj = (t?.itinerary || []).find((s) => s.id === spotId);
          if (!sObj) return;
          sObj.day = prevDay;
          if (typeof prevOrder === 'number' && Number.isFinite(prevOrder)) sObj.order = prevOrder;
          else delete sObj.order;
          saveState();
          renderAll();
          showToast(`已復原回 Day ${prevDay}`, 'info');
        },
      });
    });

    document.getElementById('btn-copy-day-itinerary')?.addEventListener('click', async () => {
      const trip = getActiveTrip();
      const dayNum = uiState.activeDay || 1;
      const spots = getSortedDaySpots(dayNum, trip);
      if (!spots.length) {
        showToast(`Day ${dayNum} 目前沒有行程可複製`, 'info');
        return;
      }
      const dateStr = getDateForDay(dayNum);
      const lines = [`🗓️ ${trip.title || trip.name || '旅程'}｜Day ${dayNum}${dateStr ? `（${dateStr}）` : ''}`];
      spots.forEach((s, i) => {
        const timePart = s.time ? `${s.time} ` : '';
        const planBTag = s.isPlanB ? ' [Plan B]' : '';
        lines.push(`${i + 1}. ${timePart}${s.name || '未命名行程'}${planBTag}`);
        if (s.location) lines.push(`   📍 ${s.location}`);
        if (s.cutoffAlert || s.closingNote) lines.push(`   ⏰ ${s.cutoffAlert || s.closingNote}`);
        if (s.alertNote) lines.push(`   ※ ${s.alertNote}`);
        if (s.notes) lines.push(`   📝 ${s.notes}`);
      });
      const text = lines.join('\n');
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        showToast(`已複製 Day ${dayNum} 行程（共 ${spots.length} 站），可直接貼上分享 📋`, 'success');
      } catch {
        showToast('複製失敗，請確認瀏覽器剪貼簿權限', 'error');
      }
    });

    // ==================== GLOBAL TRIP KEYWORD SEARCH ====================
    let tripSearchTimer = null;

    function renderTripSearchResults(rawQuery) {
      const container = document.getElementById('trip-search-results');
      if (!container) return;
      const q = String(rawQuery || '').trim().toLowerCase();
      if (!q) {
        container.innerHTML =
          '<p class="text-center text-ink-light py-6">輸入關鍵字（如餐廳名、地址、訂位代號或備忘）即可跨模組搜尋</p>';
        return;
      }

      const trip = getActiveTrip();
      const results = [];

      // 1. Itinerary spots & notes
      for (const s of trip.itinerary || []) {
        const hay = [s.name, s.location, s.notes, s.alertNote, s.cutoffAlert, s.closingNote, s.planB, s.actualMeal, s.category]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (hay.includes(q)) {
          const snippet = [s.location, s.notes, s.alertNote].filter(Boolean).join(' · ').slice(0, 64);
          results.push({
            type: 'spot',
            badge: `🗓️ Day ${Number(s.day) || 1}${s.time ? ` ${s.time}` : ''}`,
            title: s.name || '未命名景點',
            snippet,
            day: Number(s.day) || 1,
            spotId: s.id,
          });
        }
      }

      // 2. Expenses
      for (const ex of trip.expenses || []) {
        const hay = [ex.title, ex.category, ex.method, ex.currency].filter(Boolean).join(' ').toLowerCase();
        if (hay.includes(q)) {
          results.push({
            type: 'expense',
            badge: `💰 記帳 · ${ex.date || ''}`,
            title: ex.title || '旅費項目',
            snippet: `${formatMoney(ex.amount, ex.currency || getLocalCurrency())} · ${ex.category || ''} · ${ex.method || ''}`,
          });
        }
      }

      // 3. Vouchers
      for (const v of trip.vouchers || []) {
        const hay = [v.title, v.bookingRef, v.provider, v.from, v.to, v.address, v.venue, v.notes]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (hay.includes(q)) {
          const snippet = [v.bookingRef ? `編號 ${v.bookingRef}` : '', v.date || '', v.provider || '']
            .filter(Boolean)
            .join(' · ');
          results.push({
            type: 'voucher',
            badge: '🎫 憑證',
            title: v.title || '交通／住宿憑證',
            snippet,
          });
        }
      }

      // 4. Packing items
      for (const p of trip.packing || []) {
        const hay = [p.name, p.category].filter(Boolean).join(' ').toLowerCase();
        if (hay.includes(q)) {
          results.push({
            type: 'packing',
            badge: `🧳 行李 · ${p.checked ? '已完成' : '未完成'}`,
            title: p.name || '行李項目',
            snippet: `${p.category || '其他'} ×${Math.max(1, Number(p.qty) || 1)}`,
          });
        }
      }

      if (results.length === 0) {
        container.innerHTML = `<p class="text-center text-ink-muted py-6">找不到與「${escapeHtml(rawQuery)}」相符的紀錄</p>`;
        return;
      }

      container.innerHTML = results
        .slice(0, 30)
        .map(
          (r) => `
          <button
            type="button"
            data-search-jump-type="${escapeHtml(r.type)}"
            data-search-jump-day="${r.day || ''}"
            data-search-jump-spot="${escapeHtml(r.spotId || '')}"
            class="w-full text-left px-3.5 py-2.5 rounded-2xl bg-white hover:bg-forest-sage-soft/60 border border-cream-300/80 transition-colors space-y-0.5"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="font-medium text-ink text-xs sm:text-sm truncate">${escapeHtml(r.title)}</span>
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-cream-100 text-ink-muted border border-cream-300/70 shrink-0">${escapeHtml(r.badge)}</span>
            </div>
            ${r.snippet ? `<div class="text-[11px] text-ink-muted truncate">${escapeHtml(r.snippet)}</div>` : ''}
          </button>
        `
        )
        .join('');
    }

    function openTripSearchModal() {
      const modal = document.getElementById('trip-search-modal');
      const input = document.getElementById('trip-search-input');
      if (!modal) return;
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      if (input) {
        input.value = '';
        renderTripSearchResults('');
        setTimeout(() => input.focus(), 40);
      }
    }

    function closeTripSearchModal() {
      const modal = document.getElementById('trip-search-modal');
      if (!modal) return;
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    document.getElementById('btn-open-trip-search')?.addEventListener('click', openTripSearchModal);
    document.getElementById('btn-close-trip-search')?.addEventListener('click', closeTripSearchModal);
    document.getElementById('trip-search-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'trip-search-modal') closeTripSearchModal();
    });
    document.getElementById('trip-search-input')?.addEventListener('input', (e) => {
      clearTimeout(tripSearchTimer);
      const val = e.target.value;
      tripSearchTimer = setTimeout(() => renderTripSearchResults(val), 120);
    });
    document.getElementById('trip-search-results')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-search-jump-type]');
      if (!btn) return;
      const type = btn.dataset.searchJumpType;
      const dayNum = Number(btn.dataset.searchJumpDay) || 1;
      const spotId = btn.dataset.searchJumpSpot || '';
      closeTripSearchModal();
      switchMainTab('manager');
      if (type === 'spot') {
        switchSubTab('itinerary');
        uiState.activeDay = Math.min(Math.max(dayNum, 1), getTripDays());
        renderItinerary();
        if (spotId) {
          requestAnimationFrame(() => {
            const card = document.querySelector(`[data-spot-card="${CSS.escape(spotId)}"]`);
            if (card) {
              card.scrollIntoView({ behavior: 'smooth', block: 'center' });
              card.classList.add('ring-2', 'ring-forest-sage', 'rounded-2xl');
              setTimeout(() => card.classList.remove('ring-2', 'ring-forest-sage', 'rounded-2xl'), 1800);
            }
          });
        }
      } else if (type === 'expense') {
        switchSubTab('expenses');
      } else if (type === 'voucher') {
        switchSubTab('vouchers');
      } else if (type === 'packing') {
        switchSubTab('packing');
      }
    });

    // ==================== ONE-CLICK DUPLICATE TRIP TEMPLATE ====================
    document.getElementById('btn-duplicate-trip')?.addEventListener('click', () => {
      const activeTrip = getActiveTrip();
      if (!activeTrip) return;
      const cloned = JSON.parse(JSON.stringify(activeTrip));
      cloned.id = uid('trip');
      cloned.title = `${String(activeTrip.title || '新旅程').replace(/（副本）$/, '')}（副本）`;
      cloned.itinerary = (cloned.itinerary || []).map((s) => {
        const nextSpot = { ...s, id: uid('spot'), completed: false };
        delete nextSpot.refImageRef;
        delete nextSpot.refImageFallback;
        return nextSpot;
      });
      cloned.packing = (cloned.packing || []).map((p) => ({
        ...p,
        id: uid('pack'),
        checked: false,
      }));
      cloned.expenses = [];
      cloned.vouchers = [];
      cloned.journal = { theme: cloned.journal?.theme || 'japanese', palette: cloned.journal?.palette || 'sage', customColor: cloned.journal?.customColor || '#6B8E78', font: cloned.journal?.font || 'default', days: {} };
      delete cloned.shareId;
      delete cloned.shareEnabled;

      store.trips.push(cloned);
      store.activeTripId = cloned.id;
      uiState.activeDay = 1;
      closeTripModal();
      saveState();
      renderAll();
      showToast(`已複製為新旅程「${cloned.title}」（已重設完成狀態、開支與照片）`, 'success');
    });

    // ==================== SAFE MOBILE HORIZONTAL SWIPE TO SWITCH ITINERARY DAY ====================
    const itinerarySwipeRoot = document.getElementById('panel-itinerary');
    if (itinerarySwipeRoot) {
      let sx = 0;
      let sy = 0;
      let st = 0;
      let ignoreSwipe = false;
      itinerarySwipeRoot.addEventListener(
        'touchstart',
        (e) => {
          if (e.touches.length !== 1) {
            ignoreSwipe = true;
            return;
          }
          const target = e.target;
          if (target?.closest?.('input, textarea, select, button, a, [data-spot-drag-handle]')) {
            ignoreSwipe = true;
            return;
          }
          let cur = target;
          while (cur && cur !== itinerarySwipeRoot) {
            if (cur.scrollWidth > cur.clientWidth + 4) {
              ignoreSwipe = true;
              return;
            }
            cur = cur.parentElement;
          }
          ignoreSwipe = false;
          sx = e.touches[0].clientX;
          sy = e.touches[0].clientY;
          st = Date.now();
        },
        { passive: true }
      );
      itinerarySwipeRoot.addEventListener(
        'touchend',
        (e) => {
          if (ignoreSwipe || !e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - sx;
          const dy = e.changedTouches[0].clientY - sy;
          const dt = Date.now() - st;
          if (dt > 550 || Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
          const totalDays = getTripDays();
          if (dx < 0 && uiState.activeDay < totalDays) {
            uiState.activeDay += 1;
            renderItinerary();
          } else if (dx > 0 && uiState.activeDay > 1) {
            uiState.activeDay -= 1;
            renderItinerary();
          }
        },
        { passive: true }
      );
    }

    // Packing & Expense event bindings moved to packing.js (TravelPacking.bindEvents) & expenses.js (TravelExpenses.bindEvents)
  }

  function resetExpenseForm() {
    window.TravelExpenses?.resetExpenseForm?.();
  }

  function addSpotToItinerary(spotData) {
    const trip = getActiveTrip();
    const totalDays = getTripDays();
    const day = Math.min(Math.max(Number(spotData.day) || 1, 1), totalDays);
    const validCategories = getAllSpotCategoryNames();
    const normCat = normalizeSpotCategory(spotData.category);
    const category = validCategories.includes(normCat) ? normCat : '景點體驗';
    const cleanName = String(spotData.name || '').trim();
    if (!cleanName) return null;

    const cleanLocation = String(spotData.location || '').trim();
    const cleanNotes = String(spotData.notes || '').trim();
    const daySpots = getSortedDaySpots(day, trip);

    const mergeNotesStr = (a, b) => {
      let sa = String(a || '').trim();
      const sb = String(b || '').trim();
      if (!sa) return sb;
      if (!sb) return sa;
      // 若新備註包含「預計抵達：HH:MM」，先移除舊備註中的過期抵達時間避免重複與誤判
      if (/預計抵達[:：]\s*\d{1,2}:\d{2}/.test(sb)) {
        sa = sa
          .replace(/(?:^|\n)[^\n]*預計抵達[:：]\s*\d{1,2}:\d{2}[^\n]*/g, '')
          .trim();
        if (!sa) return sb;
      }
      if (sa.includes(sb)) return sa;
      if (sb.includes(sa)) return sb;
      return `${sa}\n${sb}`;
    };

    // 1. 檢查是否為同憑證或同酒店入住卡片 → 自動合併／更新，避免重複建立兩張卡
    let existing = null;
    if (spotData.voucherId) {
      existing = daySpots.find(
        (s) => s.voucherId === spotData.voucherId && (!spotData.voucherLeg || !s.voucherLeg || s.voucherLeg === spotData.voucherLeg)
      );
    }
    const isHotelCheckin =
      spotData.hotelRole === 'checkin' || (isHotelCategory(category) && /入住|check[\s-]*in/i.test(cleanName));
    if (!existing && isHotelCheckin) {
      existing = findExistingHotelRoleSpot(daySpots, 'checkin');
    }

    let targetSpot;
    let wasMerged = false;

    if (existing) {
      existing.name = cleanName;
      existing.category = category;
      if (spotData.time && !isHotelCheckin) {
        existing.time = spotData.time;
      }
      if (cleanLocation) existing.location = cleanLocation;
      existing.notes = mergeNotesStr(existing.notes, cleanNotes);
      if (spotData.voucherId) existing.voucherId = spotData.voucherId;
      if (spotData.voucherLeg) existing.voucherLeg = spotData.voucherLeg;
      if (spotData.hotelRole || isHotelCheckin) existing.hotelRole = spotData.hotelRole || 'checkin';
      if (typeof spotData.lat === 'number' && Number.isFinite(spotData.lat) && typeof spotData.lon === 'number' && Number.isFinite(spotData.lon)) {
        existing.lat = spotData.lat;
        existing.lon = spotData.lon;
      }
      // 若當日原本已存在多張重複的酒店入住卡片，一併整併移除，只保留唯一一張
      if (isHotelCheckin) {
        const extraDupIds = daySpots
          .filter((s) => s.id !== existing.id && isSpotMatchingHotelRole(s, 'checkin'))
          .map((s) => s.id);
        if (extraDupIds.length > 0) {
          trip.itinerary = trip.itinerary.filter((s) => !extraDupIds.includes(s.id));
        }
      }
      targetSpot = existing;
      wasMerged = true;
    } else {
      targetSpot = {
        id: uid('spot'),
        day,
        time: spotData.time || '10:00',
        name: cleanName,
        category,
        location: cleanLocation,
        notes: cleanNotes,
      };
      if (spotData.voucherId) targetSpot.voucherId = spotData.voucherId;
      if (spotData.voucherLeg) targetSpot.voucherLeg = spotData.voucherLeg;
      if (spotData.hotelRole || isHotelCheckin) targetSpot.hotelRole = spotData.hotelRole || 'checkin';
      if (typeof spotData.lat === 'number' && Number.isFinite(spotData.lat) && typeof spotData.lon === 'number' && Number.isFinite(spotData.lon)) {
        targetSpot.lat = spotData.lat;
        targetSpot.lon = spotData.lon;
      }

      const useSmartInsert =
        Boolean(spotData.smartInsert) &&
        !isHotelCheckin &&
        !spotData.voucherId &&
        !spotData.isPlanB &&
        hasValidCoords(targetSpot) &&
        typeof window.TravelRouting?.findBestInsertionSlot === 'function';

      if (useSmartInsert) {
        const slot = window.TravelRouting.findBestInsertionSlot(targetSpot, day, trip);
        trip.itinerary.push(targetSpot);
        if (slot && slot.hasCoordsContext) {
          const curDayAll = getSortedDaySpots(day, trip);
          const mainWithoutNew = curDayAll.filter((s) => !isPlanBSpot(s) && s.id !== targetSpot.id);
          const planBs = curDayAll.filter((s) => isPlanBSpot(s) && s.id !== targetSpot.id);
          const idx = Math.max(0, Math.min(slot.insertIndex, mainWithoutNew.length));
          mainWithoutNew.splice(idx, 0, targetSpot);
          recalculateDayTimeline(mainWithoutNew, trip);
          mainWithoutNew.forEach((s, i) => {
            s.order = i;
          });
          planBs.forEach((s, off) => {
            s.order = mainWithoutNew.length + off;
          });
          targetSpot._smartSlot = slot;
        }
      } else {
        trip.itinerary.push(targetSpot);
      }
    }

    // 2. 尊重當日抵達航班時間：若為酒店入住且當日有抵達航班，自動排在航班（及抵達機場）之後並順延至合理時間
    if (isHotelCheckin) {
      const updatedDaySpots = getSortedDaySpots(day, trip);
      const arrivalFlightIdx = updatedDaySpots.findIndex((s) => extractFlightArrivalMinutes(s) !== null);
      if (arrivalFlightIdx !== null && arrivalFlightIdx !== -1) {
        const flightSpot = updatedDaySpots[arrivalFlightIdx];
        const arrivalMins = extractFlightArrivalMinutes(flightSpot);
        const curIdx = updatedDaySpots.findIndex((s) => s.id === targetSpot.id);
        if (curIdx !== -1) {
          updatedDaySpots.splice(curIdx, 1);
          const newFlightIdx = updatedDaySpots.findIndex((s) => s.id === flightSpot.id);
          let insertAt = newFlightIdx + 1;
          while (insertAt < updatedDaySpots.length && isAirportTransferSpot(updatedDaySpots[insertAt])) {
            insertAt++;
          }
          updatedDaySpots.splice(insertAt, 0, targetSpot);
        }

        const origMins = parseTimeToMinutes(spotData.time || targetSpot.time);
        const minReasonableMins = roundToNearest5(arrivalMins + 60 + 25);
        if (origMins === null || origMins < minReasonableMins) {
          targetSpot.time = formatMinutesToTime(minReasonableMins);
        }

        recalculateDayTimeline(updatedDaySpots, trip);
        updatedDaySpots.forEach((s, i) => {
          s.order = i;
        });
      }
    }

    // 若住宿憑證勾選「含早餐」，自動於入住次日至退房日早晨標註酒店早餐；未勾選則留空不建立占位
    if (isHotelCheckin && spotData.includesBreakfast && Number(spotData.nights) > 0) {
      const nightsCount = Math.min(Number(spotData.nights), 30);
      const hotelTitle = String(spotData.hotelName || cleanName.replace(/^🏨\s*入住[:：]\s*/, '')).trim();
      for (let offset = 1; offset <= nightsCount; offset++) {
        const bfDay = day + offset;
        if (bfDay > totalDays) break;
        const bfDaySpots = getSortedDaySpots(bfDay, trip);
        let bfSpot = findExistingHotelRoleSpot(bfDaySpots, 'breakfast');
        if (bfSpot) {
          bfSpot.name = `🍳 ${hotelTitle} 早餐（酒店提供）`;
          bfSpot.category = '美食餐飲';
          bfSpot.mealType = '早餐';
          if (cleanLocation) bfSpot.location = cleanLocation;
        } else {
          bfSpot = {
            id: uid('spot'),
            day: bfDay,
            time: '08:00',
            name: `🍳 ${hotelTitle} 早餐（酒店提供）`,
            category: '美食餐飲',
            mealType: '早餐',
            location: cleanLocation,
            notes: '已含於住宿方案內（無需額外早餐費用）',
            hotelRole: 'breakfast',
            order: -1,
          };
          trip.itinerary.push(bfSpot);
          const reorderedBf = getSortedDaySpots(bfDay, trip);
          reorderedBf.forEach((s, idx) => {
            s.order = idx;
          });
        }
      }
    }

    uiState.activeDay = day;
    saveState();
    renderAll();
    window.TravelMapUI?.refresh?.();
    return Object.assign(targetSpot, { _merged: wasMerged });
  }

  function moveSpotToSmartSlot(spotId, targetDay = null) {
    const trip = getActiveTrip();
    const spot = (trip.itinerary || []).find((s) => s.id === spotId);
    if (!spot || !window.TravelRouting?.findBestInsertionSlot) return null;
    const prevSnapshot = captureItinerarySnapshot(trip);
    const oldDay = Number(spot.day) || 1;
    const destDay = targetDay ? Math.min(Math.max(Number(targetDay) || 1, 1), getTripDays()) : oldDay;

    spot.day = destDay;
    const slot = window.TravelRouting.findBestInsertionSlot(spot, destDay, trip);
    if (!slot) return null;

    const destAll = getSortedDaySpots(destDay, trip);
    const mainWithout = destAll.filter((s) => !isPlanBSpot(s) && s.id !== spot.id);
    const planBs = destAll.filter((s) => isPlanBSpot(s) && s.id !== spot.id);
    const idx = Math.max(0, Math.min(slot.insertIndex, mainWithout.length));
    mainWithout.splice(idx, 0, spot);
    recalculateDayTimeline(mainWithout, trip);
    mainWithout.forEach((s, i) => {
      s.order = i;
    });
    planBs.forEach((s, off) => {
      s.order = mainWithout.length + off;
    });

    if (oldDay !== destDay) {
      const oldAll = getSortedDaySpots(oldDay, trip);
      const oldMain = oldAll.filter((s) => !isPlanBSpot(s));
      const oldPlanB = oldAll.filter((s) => isPlanBSpot(s));
      if (oldMain.length >= 2) recalculateDayTimeline(oldMain, trip);
      oldMain.forEach((s, i) => {
        s.order = i;
      });
      oldPlanB.forEach((s, off) => {
        s.order = oldMain.length + off;
      });
    }

    uiState.activeDay = destDay;
    saveState();
    renderAll();
    window.TravelMapUI?.refresh?.();
    showToast(`🧭 已將「${spot.name}」移至 Day ${destDay}：${slot.reason}`, 'success', {
      actionLabel: '復原',
      durationMs: 7000,
      onAction: () => restoreItinerarySnapshot(prevSnapshot, '已復原移動前的行程順序'),
    });
    return slot;
  }

  function normalizeAiSpotCategory(rawCat) {
    const validCategories = getAllSpotCategoryNames();
    const cleaned = String(rawCat || '').trim();
    if (!cleaned) return '景點體驗';
    const mapped = normalizeSpotCategory(cleaned);
    if (validCategories.includes(mapped)) return mapped;
    const lower = cleaned.toLowerCase();
    if (/寄放|寄存|行李|locker|luggage/.test(lower)) return '寄放行李';
    if (/航班|飛機|飞机|班機|班机|高鐵|高铁|新幹線|新干线|動車|动车|火車|火车|flight|train/.test(lower)) return '航班／班次';
    if (/通關|通关|機場|机场|車站|车站|地鐵|地铁|捷運|捷运|樞紐|枢纽|交通|巴士|公車|公车|transit|station|airport/.test(lower)) return '通關／交通樞紐';
    if (/酒店|飯店|饭店|民宿|旅館|旅馆|住宿|入住|退房|hotel|resort|hostel/.test(lower)) return '住宿入住';
    if (/美食|餐廳|餐厅|餐飲|餐饮|咖啡|甜點|甜点|小吃|料理|拉麵|拉面|居酒屋|早餐|午餐|晚餐|下午茶|茶屋|茶室|food|restaurant|cafe|dining/.test(lower)) return '美食餐飲';
    if (/購物|购物|逛街|商場|商场|百貨|百货|藥妝|药妆|商店街|夜市|市場|市场|伴手禮|伴手礼|outlet|mall|shopping/.test(lower)) return '購物逛街';
    if (/自由|備忘|备忘|休息|彈性|弹性|散步|free|note|rest/.test(lower)) return '自由／備忘';
    if (/景點|景点|觀光|观光|博物館|博物馆|美術館|美术馆|公園|公园|寺廟|寺庙|神社|古蹟|古迹|體驗|体验|樂園|乐园|地標|地标|spot|attraction|sightseeing/.test(lower)) return '景點體驗';
    return '景點體驗';
  }

  function normalizeAiTimeStr(rawVal) {
    const str = String(rawVal || '').replace(/：/g, ':').trim();
    const m = str.match(/(\d{1,2}):(\d{2})/);
    if (!m) return '';
    const hh = Math.min(23, Math.max(0, Number(m[1])));
    const mm = Math.min(59, Math.max(0, Number(m[2])));
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  function normalizeAiClosedDays(rawVal) {
    if (rawVal === null || rawVal === undefined || rawVal === '') return [];
    const tokens = Array.isArray(rawVal)
      ? rawVal
      : String(rawVal)
          .split(/[、,，/／\s]+/)
          .filter(Boolean);
    const out = new Set();
    for (const t of tokens) {
      if (typeof t === 'number' && Number.isInteger(t) && t >= 0 && t <= 6) {
        out.add(t);
        continue;
      }
      const s = String(t || '').trim().toLowerCase();
      if (!s) continue;
      if (/^[0-6]$/.test(s)) {
        out.add(Number(s));
      } else if (/日|天|sun|7/.test(s)) {
        out.add(0);
      } else if (/一|mon|1/.test(s)) {
        out.add(1);
      } else if (/二|tue|2/.test(s)) {
        out.add(2);
      } else if (/三|wed|3/.test(s)) {
        out.add(3);
      } else if (/四|thu|4/.test(s)) {
        out.add(4);
      } else if (/五|fri|5/.test(s)) {
        out.add(5);
      } else if (/六|sat|6/.test(s)) {
        out.add(6);
      }
    }
    return Array.from(out).sort((a, b) => a - b);
  }

  function normalizeAiBookingStatus(rawVal) {
    const s = String(rawVal || '').trim().toLowerCase();
    if (!s) return 'none';
    if (s === 'booked' || /已預訂|已预订|已預約|已预约|已訂位|已订位|已購票|已购票|confirmed/.test(s)) return 'booked';
    if (s === 'pending' || /待預訂|待预订|需預訂|需预订|需預約|需预约|待訂位|待订位|搶票|抢票|待搶|todo/.test(s)) return 'pending';
    if (s === 'walkin' || /現場|现场|排隊|排队|walk/.test(s)) return 'walkin';
    return 'none';
  }

  function repairAiJsonSyntax(text) {
    // Strip BOM, zero-width chars, and smart quotes
    let s = String(text || '')
      .replace(/^\uFEFF/, '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'");

    // Strip // and /* */ comments and normalize full-width punctuation ONLY outside double-quoted strings
    let out = '';
    let inStr = false;
    let escaped = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      const next = s[i + 1];
      if (inStr) {
        if (escaped) {
          out += ch;
          escaped = false;
        } else if (ch === '\\') {
          out += ch;
          escaped = true;
        } else if (ch === '"') {
          out += ch;
          inStr = false;
        } else if (ch === '\n' || ch === '\r') {
          out += ' ';
        } else {
          out += ch;
        }
        continue;
      }
      if (ch === '"') {
        inStr = true;
        out += ch;
        continue;
      }
      if (ch === '/' && next === '/') {
        while (i < s.length && s[i] !== '\n') i++;
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i++;
        i++;
        continue;
      }
      if (ch === '，') {
        out += ',';
      } else if (ch === '：') {
        out += ':';
      } else {
        out += ch;
      }
    }

    // Remove trailing commas before ] or }
    return out.replace(/,\s*([}\]])/g, '$1').trim();
  }

  function flattenAiParsedStructure(parsed) {
    let rawList = null;
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const nested = parsed.itinerary || parsed.schedule || parsed.days || parsed.items || parsed.spots || parsed.plan;
      if (Array.isArray(nested)) {
        rawList = nested;
      } else if (parsed.name) {
        rawList = [parsed];
      }
    }
    if (!Array.isArray(rawList)) return [];

    const flattened = [];
    for (let i = 0; i < rawList.length; i++) {
      const entry = rawList[i];
      if (!entry || typeof entry !== 'object') continue;
      // Support nested day-grouped format: [{ day: 1, spots: [...] }]
      const childSpots = entry.spots || entry.items || entry.activities || entry.places || entry.schedule;
      if (Array.isArray(childSpots) && !entry.name) {
        const groupDay = Math.min(Math.max(Math.round(Number(entry.day) || i + 1), 1), 60);
        for (const child of childSpots) {
          if (child && typeof child === 'object') {
            flattened.push({ ...child, day: child.day ?? groupDay });
          }
        }
      } else {
        flattened.push(entry);
      }
    }
    return flattened;
  }

  function recoverTruncatedJsonObjects(text) {
    const recovered = [];
    let inStr = false;
    let escaped = false;
    let depth = 0;
    let startIdx = -1;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') {
        inStr = true;
        continue;
      }
      if (ch === '{') {
        if (depth === 0) startIdx = i;
        depth++;
      } else if (ch === '}') {
        if (depth > 0) depth--;
        if (depth === 0 && startIdx !== -1) {
          const slice = text.slice(startIdx, i + 1);
          try {
            const obj = JSON.parse(slice);
            if (obj && typeof obj === 'object') recovered.push(obj);
          } catch {
            // skip malformed chunk
          }
          startIdx = -1;
        }
      }
    }
    return flattenAiParsedStructure(recovered);
  }

  function sanitizeAiJsonInput(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) throw new Error('請先貼上 AI 產出的 JSON 內容。');

    const withoutFences = trimmed
      .replace(/```(?:json|javascript|js)?/gi, '')
      .replace(/```/g, '')
      .trim();

    const repaired = repairAiJsonSyntax(withoutFences);
    const candidates = [repaired];

    const firstBracket = repaired.indexOf('[');
    const lastBracket = repaired.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      candidates.push(repaired.slice(firstBracket, lastBracket + 1));
    }
    const firstBrace = repaired.indexOf('{');
    const lastBrace = repaired.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace && (firstBracket === -1 || firstBrace < firstBracket)) {
      candidates.push(repaired.slice(firstBrace, lastBrace + 1));
    }

    let rawItems = [];
    for (const candidate of candidates) {
      try {
        const parsed = JSON.parse(candidate);
        const flat = flattenAiParsedStructure(parsed);
        if (flat.length > 0) {
          rawItems = flat;
          break;
        }
      } catch {
        // try next candidate
      }
    }

    // Fallback: recover complete objects if AI output was truncated mid-stream
    let recoveredTruncated = false;
    if (rawItems.length === 0) {
      const recovered = recoverTruncatedJsonObjects(repaired);
      if (recovered.length > 0) {
        rawItems = recovered;
        recoveredTruncated = true;
      }
    }

    if (rawItems.length === 0) {
      throw new Error('無法解析為有效的 JSON 行程陣列，請確認已複製 AI 回覆的行程內容。');
    }

    const normalized = [];
    for (const raw of rawItems) {
      const name = String(raw?.name || raw?.title || raw?.place || '').trim();
      if (!name) continue;
      const dayMatch = String(raw?.day ?? '').match(/\d+/);
      const day = Math.min(Math.max(Math.round(Number(dayMatch ? dayMatch[0] : raw?.day) || 1), 1), 60);
      const time = normalizeAiTimeStr(raw?.time) || '10:00';
      const category = normalizeAiSpotCategory(raw?.category || raw?.type);
      const address = String(raw?.address || raw?.location || '').trim();
      const notes = String(raw?.notes || raw?.note || raw?.description || '').trim();
      const durationRaw = Number(raw?.durationMins ?? raw?.duration ?? raw?.stayMins);
      const durationMins =
        Number.isFinite(durationRaw) && durationRaw >= 10 && durationRaw <= 720
          ? Math.round(durationRaw / 5) * 5
          : null;
      const openTime = normalizeAiTimeStr(raw?.openTime);
      const closeTime = normalizeAiTimeStr(raw?.closeTime);
      const closedDays = normalizeAiClosedDays(raw?.closedDays);
      const cutoffAlert = String(raw?.cutoffAlert || raw?.alert || '').trim();
      const planB = String(raw?.planB || '').trim();
      const isFixed = Boolean(raw?.isFixed || raw?.fixedTime || raw?.locked);
      const bookingStatus = normalizeAiBookingStatus(raw?.bookingStatus || raw?.booking);

      normalized.push({
        day,
        time,
        name,
        category,
        address,
        notes,
        durationMins,
        openTime,
        closeTime,
        closedDays,
        cutoffAlert,
        planB,
        isFixed,
        bookingStatus,
      });
    }

    if (normalized.length === 0) {
      throw new Error('JSON 中未找到包含有效名稱（name）的行程項目。');
    }
    normalized._recoveredTruncated = recoveredTruncated;
    return normalized;
  }

  function importSpotsBatch(spotsArray, options = {}) {
    if (!Array.isArray(spotsArray) || spotsArray.length === 0) {
      return { count: 0, prevSnapshot: null, importMode: 'append', affectedDays: [] };
    }
    const trip = getActiveTrip();
    const prevSnapshot = captureItinerarySnapshot(trip);
    const importMode =
      options.importMode || (options.replaceExisting ? 'replace_all' : 'append');

    const prepared = [];
    const affectedDaysSet = new Set();
    let maxImportedDay = 1;

    for (const raw of spotsArray) {
      const name = String(raw?.name || '').trim();
      if (!name) continue;
      const day = Math.min(Math.max(Math.round(Number(raw?.day) || 1), 1), 60);
      if (day > maxImportedDay) maxImportedDay = day;
      affectedDaysSet.add(day);

      const time = normalizeAiTimeStr(raw?.time) || '10:00';
      const category = normalizeAiSpotCategory(raw?.category);
      const spot = {
        id: uid('spot'),
        day,
        time,
        name,
        category,
        location: String(raw?.address || raw?.location || '').trim(),
        notes: String(raw?.notes || '').trim(),
      };

      const durVal = Number(raw?.durationMins);
      if (Number.isFinite(durVal) && durVal >= 10 && durVal <= 720) {
        spot.durationMins = Math.round(durVal / 5) * 5;
      }
      const openTime = normalizeAiTimeStr(raw?.openTime);
      const closeTime = normalizeAiTimeStr(raw?.closeTime);
      if (openTime) spot.openTime = openTime;
      if (closeTime) spot.closeTime = closeTime;

      const closedDays = normalizeAiClosedDays(raw?.closedDays);
      if (closedDays.length > 0) spot.closedDays = closedDays;

      const cutoffAlert = String(raw?.cutoffAlert || '').trim();
      if (cutoffAlert) spot.cutoffAlert = cutoffAlert;

      const planB = String(raw?.planB || '').trim();
      if (planB) spot.planB = planB;

      if (raw?.isFixed) spot.isFixed = true;

      const bookingStatus = normalizeAiBookingStatus(raw?.bookingStatus);
      if (bookingStatus && bookingStatus !== 'none') spot.bookingStatus = bookingStatus;

      // 預設不採用 AI 猜測的經緯度（避免幻覺座標阻礙背景精準地理編碼），僅於明確指定 trustAiCoords 時採用
      if (options.trustAiCoords === true) {
        const parsedLat = raw?.lat !== null && raw?.lat !== '' && raw?.lat !== undefined ? Number(raw.lat) : NaN;
        const rawLonVal = raw?.lon ?? raw?.lng;
        const parsedLon = rawLonVal !== null && rawLonVal !== '' && rawLonVal !== undefined ? Number(rawLonVal) : NaN;
        if (
          Number.isFinite(parsedLat) &&
          Number.isFinite(parsedLon) &&
          Math.abs(parsedLat) <= 90 &&
          Math.abs(parsedLon) <= 180 &&
          !(parsedLat === 0 && parsedLon === 0)
        ) {
          spot.lat = parsedLat;
          spot.lon = parsedLon;
        }
      }

      prepared.push(spot);
    }

    if (prepared.length === 0) {
      return { count: 0, prevSnapshot: null, importMode, affectedDays: [], preservedAnchorCount: 0 };
    }

    let preservedAnchorCount = 0;
    const preservedAnchorKeys = new Set();

    if (importMode === 'replace_all') {
      trip.itinerary = [];
    } else if (importMode === 'replace_days') {
      const keepProtected = options.preserveAnchors !== false;
      trip.itinerary = (trip.itinerary || []).filter((s) => {
        const spotDay = Number(s.day) || 1;
        if (!affectedDaysSet.has(spotDay)) return true;
        const isProtected =
          keepProtected &&
          (isFixedTimeAnchor(s) || isFlightOrIntercitySpot(s) || isHotelCategory(s.category) || Boolean(s.hotelRole));
        if (isProtected) {
          preservedAnchorCount++;
          preservedAnchorKeys.add(`${spotDay}|${String(s.name || '').trim().toLowerCase()}`);
          return true;
        }
        return false;
      });
    }

    let addedCount = 0;
    for (const spot of prepared) {
      const key = `${spot.day}|${String(spot.name || '').trim().toLowerCase()}`;
      if (preservedAnchorKeys.has(key)) continue;
      trip.itinerary.push(spot);
      addedCount++;
    }

    // Automatically extend trip endDate if imported itinerary spans more days
    if (maxImportedDay > getTripDays()) {
      const startObj = parseDate(trip.startDate) || new Date();
      const newEndObj = new Date(startObj);
      newEndObj.setDate(newEndObj.getDate() + (maxImportedDay - 1));
      trip.endDate = formatDateInput(newEndObj);
    }

    // AI 匯入完成後，自動依備註停留時長與錨點規則校準涵蓋到的天數時間軸
    const daysAfterImport = getTripDays();
    const daysToRecalc =
      importMode === 'replace_all'
        ? Array.from({ length: daysAfterImport }, (_, idx) => idx + 1)
        : Array.from(affectedDaysSet).sort((a, b) => a - b);
    for (const d of daysToRecalc) {
      const daySpots = getSortedDaySpots(d, trip);
      if (daySpots.length >= 2) {
        recalculateDayTimeline(daySpots, trip);
        daySpots.forEach((s, idx) => {
          s.order = idx;
        });
      }
    }

    const affectedDays = Array.from(affectedDaysSet).sort((a, b) => a - b);
    uiState.activeDay = affectedDays[0] || 1;
    saveState();
    renderAll();
    window.TravelMapUI?.refresh?.();

    return {
      count: addedCount,
      prevSnapshot,
      importMode,
      affectedDays,
      preservedAnchorCount,
    };
  }

  function setActiveDay(dayNum) {
    const totalDays = getTripDays();
    const target = Math.min(Math.max(Number(dayNum) || 1, 1), totalDays);
    uiState.activeDay = target;
    const stickyDayEl = document.getElementById('sticky-bar-day-label');
    if (stickyDayEl) stickyDayEl.textContent = `Day ${target}`;
    renderItinerary();
    window.TravelMapUI?.refresh?.();
  }

  function preserveLocalMediaRefs(prevStore, nextStore, options = {}) {
    if (!prevStore?.trips || !nextStore?.trips) return;
    const { trustCloudImageDeletions = false } = options || {};
    const prevById = new Map(prevStore.trips.map((t) => [t.id, t]));
    for (const nextTrip of nextStore.trips) {
      const prevTrip = prevById.get(nextTrip.id);
      if (!prevTrip) continue;

      // 保留本機既有憑證截圖（IndexedDB imageRef / dataUrl，含去程與回程）
      const mergeLocalImageArray = (prevImgs, nextImgs) => {
        if (!Array.isArray(prevImgs) || prevImgs.length === 0) return nextImgs;
        if (!Array.isArray(nextImgs) || nextImgs.length === 0) {
          return trustCloudImageDeletions ? [] : prevImgs;
        }
        const prevImgMap = new Map(
          prevImgs.filter((i) => i && typeof i === 'object' && i.id).map((i) => [i.id, i])
        );
        return nextImgs.map((img) => {
          if (img && typeof img === 'object' && img.id && prevImgMap.has(img.id)) {
            const localImg = prevImgMap.get(img.id);
            return {
              ...img,
              imageRef: img.imageRef || localImg.imageRef || '',
              dataUrl: img.dataUrl || localImg.dataUrl || '',
            };
          }
          return img;
        });
      };

      if (Array.isArray(nextTrip.vouchers) && Array.isArray(prevTrip.vouchers)) {
        const prevVchMap = new Map(prevTrip.vouchers.map((v) => [v.id, v]));
        for (const v of nextTrip.vouchers) {
          const prevV = prevVchMap.get(v.id);
          if (!prevV) continue;
          if (Array.isArray(prevV.images) && prevV.images.length > 0) {
            v.images = mergeLocalImageArray(prevV.images, v.images);
          }
          if (v.returnLeg && Array.isArray(prevV.returnLeg?.images) && prevV.returnLeg.images.length > 0) {
            v.returnLeg.images = mergeLocalImageArray(prevV.returnLeg.images, v.returnLeg.images);
          }
        }
      }

      // 保留本機既有手帳封面主圖與拍立得照片（IndexedDB imageRef / dataUrl）
      if (prevTrip.journal && typeof prevTrip.journal === 'object' && nextTrip.journal && typeof nextTrip.journal === 'object') {
        if (!nextTrip.journal.coverPhotoRef && prevTrip.journal.coverPhotoRef && !trustCloudImageDeletions) {
          nextTrip.journal.coverPhotoRef = prevTrip.journal.coverPhotoRef;
        }
        if (
          nextTrip.journal.coverPhotoRef &&
          nextTrip.journal.coverPhotoRef === prevTrip.journal.coverPhotoRef &&
          !nextTrip.journal.coverPhotoFallback &&
          prevTrip.journal.coverPhotoFallback
        ) {
          nextTrip.journal.coverPhotoFallback = prevTrip.journal.coverPhotoFallback;
        }
      }
      if (prevTrip.journal?.days && typeof prevTrip.journal.days === 'object' && nextTrip.journal) {
        if (!nextTrip.journal.days || typeof nextTrip.journal.days !== 'object') {
          nextTrip.journal.days = {};
        }
        for (const [dayKey, prevDay] of Object.entries(prevTrip.journal.days)) {
          const prevArr = prevDay?.photos;
          if (!Array.isArray(prevArr) || prevArr.length === 0) continue;
          if (!nextTrip.journal.days[dayKey] || typeof nextTrip.journal.days[dayKey] !== 'object') {
            nextTrip.journal.days[dayKey] = { photos: [], stickers: [], weather: '', mood: '', summary: '' };
          }
          const nextArr = Array.isArray(nextTrip.journal.days[dayKey].photos)
            ? nextTrip.journal.days[dayKey].photos
            : [];
          if (nextArr.length === 0) {
            if (!trustCloudImageDeletions) {
              nextTrip.journal.days[dayKey].photos = prevArr;
            }
          } else {
            const prevPhotoMap = new Map(prevArr.filter((p) => p && p.id).map((p) => [p.id, p]));
            nextTrip.journal.days[dayKey].photos = nextArr.map((p) => {
              const localP = p && p.id ? prevPhotoMap.get(p.id) : null;
              return localP
                ? { ...p, imageRef: p.imageRef || localP.imageRef || '', dataUrl: p.dataUrl || localP.dataUrl || '' }
                : p;
            });
          }
        }
      }

      // 保留本機既有行程景點參考圖片（IndexedDB refImageRef / refImageFallback）
      if (Array.isArray(nextTrip.itinerary) && Array.isArray(prevTrip.itinerary)) {
        const prevSpotMap = new Map(prevTrip.itinerary.filter((s) => s && s.id).map((s) => [s.id, s]));
        for (const spot of nextTrip.itinerary) {
          const prevSpot = spot && spot.id ? prevSpotMap.get(spot.id) : null;
          if (!prevSpot) continue;
          if (!trustCloudImageDeletions && !spot.refImageRef && prevSpot.refImageRef) {
            spot.refImageRef = prevSpot.refImageRef;
          }
          if (!spot.refImageFallback && prevSpot.refImageFallback && spot.refImageRef === prevSpot.refImageRef) {
            spot.refImageFallback = prevSpot.refImageFallback;
          }
        }
      }
    }
  }

  function applyCloudStore(incomingStore, cloudUpdatedAt = Date.now(), options = {}) {
    const { store: normalized } = normalizeStore(incomingStore);
    preserveLocalMediaRefs(store, normalized, options);
    store = normalized;
    uiState.activeDay = 1;
    uiState.itineraryFilter = 'all';
    uiState.expenseFilter = '全部';
    uiState.packingFilter = '全部';
    saveState({ fromCloud: true, skipTimestamp: true });
    setLocalUpdatedAt(cloudUpdatedAt);
    window.TravelMapUI?.resetForTrip?.();
    renderAll();
  }

  function prefillExpenseForm(options = {}) {
    window.TravelExpenses?.prefillExpenseForm?.(options);
  }

  // ==================== HANDWRITING FONT SELECTOR (4 FULL TRADITIONAL CHINESE STACKS + ON-DEMAND LOADING) ====================
  const JOURNAL_HANDWRITING_STORAGE_KEY = 'journal_handwriting_font';
  const JOURNAL_EXTRA_FONTS_HREF =
    'https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&family=Huninn&family=LXGW+WenKai+TC:wght@400;700&display=swap';
  let journalExtraFontsPromise = null;

  function ensureJournalExtraFontsLoaded() {
    if (document.getElementById('journal-extra-fonts-css')) {
      return journalExtraFontsPromise || Promise.resolve(true);
    }
    if (journalExtraFontsPromise) return journalExtraFontsPromise;
    journalExtraFontsPromise = new Promise((resolve) => {
      const link = document.createElement('link');
      link.id = 'journal-extra-fonts-css';
      link.rel = 'stylesheet';
      link.href = JOURNAL_EXTRA_FONTS_HREF;
      link.onload = () => resolve(true);
      link.onerror = () => {
        link.remove();
        journalExtraFontsPromise = null;
        resolve(false);
      };
      document.head.appendChild(link);
    });
    return journalExtraFontsPromise;
  }

  const JOURNAL_LEGACY_FONT_FALLBACK = {
    pen: 'wenkai',
    sketch: 'wenkai',
  };

  const JOURNAL_HANDWRITING_FONTS = {
    default: {
      label: '清秀標準體',
      latinNum: "'Plus Jakarta Sans'",
      cjk: "'Noto Sans TC'",
      stack: "'Plus Jakarta Sans', 'Noto Sans TC', system-ui, sans-serif",
      lineHeight: '1.6',
    },
    wenkai: {
      label: '文楷隨筆體',
      latinNum: "'Caveat'",
      cjk: "'LXGW WenKai TC'",
      stack: "'Caveat', 'LXGW WenKai TC', 'Noto Serif TC', cursive, serif",
      lineHeight: '1.62',
      letterSpacing: 'normal',
      needsExtraFonts: true,
    },
    cute: {
      label: '圓潤可愛體',
      latinNum: "'Huninn'",
      cjk: "'Huninn'",
      stack: "'Huninn', 'LXGW WenKai TC', 'Noto Sans TC', sans-serif",
      lineHeight: '1.6',
      letterSpacing: 'normal',
      needsExtraFonts: true,
    },
    ink: {
      label: '復古墨水體',
      latinNum: "'Cormorant Garamond'",
      cjk: "'Noto Serif TC'",
      stack: "'Cormorant Garamond', 'Noto Serif TC', serif",
      lineHeight: '1.64',
      letterSpacing: '0.03em',
    },
  };

  function getActiveJournalFontId() {
    let stored = '';
    try {
      stored = localStorage.getItem(JOURNAL_HANDWRITING_STORAGE_KEY) || '';
    } catch {}
    return normalizeJournalFontId(stored || getActiveTrip()?.journal?.font || 'default');
  }

  async function ensureActiveJournalFontReady() {
    const activeId = getActiveJournalFontId();
    if (JOURNAL_HANDWRITING_FONTS[activeId]?.needsExtraFonts) {
      await ensureJournalExtraFontsLoaded();
    }
    if (!document.fonts) return;
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font load errors and fall back safely
    }
  }

  function normalizeJournalFontId(fontId) {
    if (JOURNAL_HANDWRITING_FONTS[fontId]) return fontId;
    if (JOURNAL_LEGACY_FONT_FALLBACK[fontId]) return JOURNAL_LEGACY_FONT_FALLBACK[fontId];
    return 'default';
  }

  function applyHandwritingFont(fontId, { persist = true, rerender = false } = {}) {
    const resolvedId = normalizeJournalFontId(fontId);
    const spec = JOURNAL_HANDWRITING_FONTS[resolvedId];
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--handwriting-latin-num', spec.latinNum);
    rootStyle.setProperty('--handwriting-cjk', spec.cjk);
    rootStyle.setProperty('--journal-font', spec.stack);
    rootStyle.setProperty('--journal-line-height', spec.lineHeight);
    rootStyle.setProperty('--journal-letter-spacing', spec.letterSpacing || 'normal');

    document.querySelectorAll('#journal-handwriting-switcher [data-font-id]').forEach((btn) => {
      const isAct = btn.dataset.fontId === resolvedId;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });

    if (persist) {
      try {
        localStorage.setItem(JOURNAL_HANDWRITING_STORAGE_KEY, resolvedId);
      } catch {}
      const trip = getActiveTrip();
      if (trip?.journal) {
        trip.journal.font = resolvedId;
        saveState();
      }
    }

    if (rerender) {
      window.TravelJournal?.render?.();
    }

    if (spec.needsExtraFonts) {
      ensureJournalExtraFontsLoaded()
        .then(() => (document.fonts && document.fonts.ready ? document.fonts.ready : null))
        .then(() => {
          if (uiState.mainTab === 'journal') {
            window.TravelJournal?.render?.();
          }
        });
    }
  }

  function initJournalFontSelector() {
    // Clean up obsolete local-font storage key if present
    try {
      localStorage.removeItem('handbook_selected_font');
    } catch {}

    let savedFontId = 'default';
    try {
      const stored = localStorage.getItem(JOURNAL_HANDWRITING_STORAGE_KEY);
      if (stored) {
        savedFontId = normalizeJournalFontId(stored);
      } else {
        const tripFont = getActiveTrip()?.journal?.font;
        if (tripFont) {
          savedFontId = normalizeJournalFontId(tripFont);
        }
      }
    } catch {}

    applyHandwritingFont(savedFontId, { persist: false, rerender: false });

    document.getElementById('journal-handwriting-switcher')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-font-id]');
      if (!btn) return;
      applyHandwritingFont(btn.dataset.fontId, { persist: true, rerender: true });
    });
  }

  // 所有 const 常數宣告完成後再從 localStorage 載入本機最新資料
  store = loadStore();

  // Transit Leg Modal moved to transit-ui.js (window.TravelTransit)
  function openTransitLegModal(spotId) {
    window.TravelTransit?.openModal?.(spotId);
  }

  function closeTransitLegModal() {
    window.TravelTransit?.closeModal?.();
  }

  // Expose shared bridge for journal.js, advisor.js, vouchers.js, reminders.js, map-ui.js & cloud-sync.js
  // Traveler age UI moved to trip-modal.js (window.TravelTripModal)
  function updateTripTravelerAgeHint(studentAges, childAges) {
    return window.TravelTripModal?.updateTripTravelerAgeHint(studentAges, childAges);
  }
  function setTripModalTravelers(t) {
    return window.TravelTripModal?.setTripModalTravelers(t);
  }
  function readTripModalTravelers() {
    return window.TravelTripModal?.readTripModalTravelers() || { adults: 1, students: 0, children: 0, studentAges: [], childAges: [] };
  }

  // Expense Fare Calculator (for multi-traveler trips with optional age-based rule switching)
  function formatTravelerAgeTag(v) {
    if (v === '18+') return '18+在學';
    if (v === '0') return '0歲嬰兒';
    if (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v))) return `${v}歲`;
    return '';
  }

  // Multi-traveler fare calculator & transit fare-to-expense moved to expenses.js & transit-ui.js
  function computeExpenseFareBuckets(trip, t, rule) {
    if (window.TravelExpenses?.computeExpenseFareBuckets) {
      return window.TravelExpenses.computeExpenseFareBuckets(trip, t, rule);
    }
    return { adultCount: t.adults, midCount: t.students, lowCount: t.children, freeCount: 0, midFactor: 0.8, lowFactor: 0.5, freeFactor: 0 };
  }

  // Spot ref image, cost split & context-adaptive drawer UI moved to spot-modal.js (window.TravelSpotModal)
  function resetSpotRefImageDraft() {
    return window.TravelSpotModal?.resetSpotRefImageDraft();
  }
  function openSpotRefLightbox(spot) {
    return window.TravelSpotModal?.openSpotRefLightbox(spot);
  }
  function readSpotCostSplitPayload() {
    return window.TravelSpotModal?.readSpotCostSplitPayload() || {
      splitMode: '',
      estimatedCost: null,
      splitPeopleCount: 1,
      costSplitExtra: '',
      costSplitNote: '',
    };
  }
  function shouldSaveSpotMealFields() {
    return window.TravelSpotModal?.shouldSaveSpotMealFields() ?? false;
  }
  function syncSpotMealFieldsVisibility(openDrawerIfChecked = false) {
    return window.TravelSpotModal?.syncSpotMealFieldsVisibility(openDrawerIfChecked);
  }
  function syncSpotModalDrawerBadges() {
    return window.TravelSpotModal?.syncSpotModalDrawerBadges();
  }
  function applySpotModalContextMode(rawCat, options = {}) {
    return window.TravelSpotModal?.applySpotModalContextMode(rawCat, options);
  }

  window.TravelApp = {
    getState: () => getActiveTrip(),
    getActiveTrip,
    getUiState: () => uiState,
    CURRENCIES,
    BOOKING_STATUS_META,
    buildBookingStatusBadgeHtml,
    resolveLegTransportMode,
    buildLegModeLock,
    isLegModeLockValid,
    formatLegDistanceText,
    normalizeTransitLeg,
    getTransitLegWalkMinutes,
    hasTransitLeg,
    formatTransitLegSummary,
    recalculateActiveDayWithLegs,
    getStore: () => store,
    getLocalUpdatedAt,
    applyCloudStore,
    isShareReadOnlyMode: () => isShareReadOnlyMode,
    getActiveShareId: () => activeShareId,
    applySharedTripSnapshot(sharedDoc) {
      if (!isShareReadOnlyMode || !sharedDoc || !sharedDoc.trip) return;
      activeShareOptions = {
        includeExpenses: Boolean(sharedDoc.options?.includeExpenses),
        includeJournal: Boolean(sharedDoc.options?.includeJournal),
        includePacking: Boolean(sharedDoc.options?.includePacking),
      };
      const normalized = normalizeStore({
        version: 2,
        activeTripId: sharedDoc.trip.id || 'shared_trip',
        trips: [sharedDoc.trip],
      }).store;
      store = normalized;
      uiState.activeDay = 1;

      // 依據作者勾選的分享範圍隱藏未分享分頁
      document.querySelector('[data-sub-tab="vouchers"]')?.classList.add('hidden');
      document.querySelector('[data-sub-tab="expenses"]')?.classList.toggle('hidden', !activeShareOptions.includeExpenses);
      document.querySelector('[data-sub-tab="packing"]')?.classList.toggle('hidden', !activeShareOptions.includePacking);
      document.getElementById('tab-btn-journal')?.classList.toggle('hidden', !activeShareOptions.includeJournal);

      renderAll();
      window.TravelMapUI?.refresh?.();
    },
    prefillExpenseForm,
    ensureActiveJournalFontReady,
    renderAll,
    renderTripHeader,
    renderItinerary,
    categoryNeedsLocation,
    spotNeedsLocation,
    isFlightOrIntercitySpot,
    isFixedTimeAnchor,
    isHotelCategory,
    shouldSkipIntracityLeg,
    getActiveDay: () => uiState.activeDay,
    setActiveDay,
    getSortedDaySpots,
    addSpotToItinerary,
    moveSpotToSmartSlot,
    sanitizeAiJsonInput,
    normalizeAiSpotCategory,
    importSpotsBatch,
    captureItinerarySnapshot,
    restoreItinerarySnapshot,
    getSchedulePrefs,
    SCHEDULE_PACE_PRESETS,
    getIsoDateForDay,
    buildDualMapButtonsHtml,
    refreshStorageWarning,
    switchMainTab,
    switchSubTab,
    saveState,
    getTripDays,
    getDateForDay,
    formatDateInput,
    getHomeCurrency,
    getLocalCurrency,
    getExchangeRate,
    getRateToHome,
    getExpenseInHomeCurrency,
    getCachedPairRate,
    getReferenceRate,
    syncLiveExchangeRate,
    formatMoney,
    formatMopShort,
    formatShortAmount,
    formatCurrency,
    normalizeTripTravelers,
    formatTravelersSummary,
    formatTravelerAgeTag,
    escapeHtml,
    showToast,
    uid,
    _itineraryDeps: {
      uiState,
      buildBookingStatusBadgeHtml,
      buildDualMapButtonsHtml,
      buildLegBadgeHtml,
      buildNoCoordTransitConnectorHtml,
      escapeHtml,
      extractFlightArrivalMinutes,
      formatDurationBadgeText,
      formatExactMinutesToTime,
      formatMinutesToTime,
      getActiveTrip,
      getConfiguredTravelMinutesBetween,
      getDateForDay,
      getIsoDateForDay,
      getSchedulePrefs,
      getSortedDaySpots,
      getSpotCategoryMeta,
      getTripDays,
      hasValidCoords,
      haversineKm,
      isAirportTransferSpot,
      isDayManuallyOrdered,
      isFixedTimeAnchor,
      isFlightOrIntercitySpot,
      isFlightOrTransitMoveCategory,
      isHotelCategory,
      isHubOrTransitCategory,
      isLocationRedundantWithTitle,
      isPlanBSpot,
      isRouteAnchorSpot,
      isTimeEarlier,
      moveSpotToAnotherDay,
      normalizeDurationMins,
      parseStayMinutes,
      parseTimeToMinutes,
      recalculateDayTimeline,
      reorderSpotWithinDay,
      shouldSkipIntracityLeg,
      showToast,
      spotNeedsLocation,
      switchMainTab,
      uid,
    },
    _spotModalDeps: {
      uiState,
      DEFAULT_SPOT_CATEGORY_NAMES,
      ADD_CUSTOM_CATEGORY_SENTINEL,
      loadCustomSpotCategories,
      loadCustomSpotCategoryObjects,
      saveCustomSpotCategoryObjects,
      getAllSpotCategoryNames,
      categoryNeedsLocation,
      normalizeSpotCategory,
      normalizeDurationMins,
      isFlightOrTransitMoveCategory,
      isHubOrTransitCategory,
      isHotelCategory,
      computeExpenseFareBuckets,
      getActiveTrip,
      getStore: () => store,
      getTripDays,
      getDateForDay,
      getIsoDateForDay,
      getSortedDaySpots,
      parseDate,
      parseTimeToMinutes,
      formatMinutesToTime,
      parseStayMinutes,
      getConfiguredTravelMinutesBetween,
      hasValidCoords,
      normalizeTripTravelers,
      formatTravelersSummary,
      escapeHtml,
      showToast,
      saveState,
      renderAll,
      renderItinerary,
    },
    _tripModalDeps: {
      CURRENCIES,
      TRIP_COVER_COLORS,
      getActiveTrip,
      getStore: () => store,
      getHomeCurrency,
      getCachedPairRate,
      getReferenceRate,
      formatDateInput,
      normalizeAgeList,
      normalizeTripTravelers,
      escapeHtml,
    },
    _routingDeps: {
      uiState,
      SPOT_CATEGORIES,
      SCHEDULE_PACE_PRESETS,
      getActiveTrip,
      getSchedulePrefs,
      getTripDays,
      getSortedDaySpots,
      clearDayManuallyOrdered,
      captureItinerarySnapshot,
      restoreItinerarySnapshot,
      hasValidCoords,
      haversineKm,
      parseTimeToMinutes,
      normalizeSpotCategory,
      spotNeedsLocation,
      isHotelCategory,
      isHubOrTransitCategory,
      normalizeTransitLeg,
      getTransitLegWalkMinutes,
      resolveLegTransportMode,
      legModeToEngineMode,
      saveState,
      renderAll,
      renderItinerary,
      showToast,
      uid,
    },
  };

  function getOngoingTripTodayDayNumber(trip) {
    if (!trip?.startDate) return null;
    const start = parseDate(trip.startDate);
    if (!start) return null;
    const end = parseDate(trip.endDate) || start;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startMid = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const endMid = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    if (today < startMid || today > endMid) return null;
    const diffDays = Math.round((today.getTime() - startMid.getTime()) / 86400000);
    return Math.min(Math.max(diffDays + 1, 1), getTripDays());
  }

  // ==================== INIT (ASYNC STORAGE INIT & LEGACY IMAGE MIGRATION) ====================
  async function init() {
    window.TravelRouting?.attach?.(window.TravelApp._routingDeps);
    window.TravelItinerary?.attach?.(window.TravelApp._itineraryDeps);
    window.TravelSpotModal?.attach?.(window.TravelApp._spotModalDeps);
    window.TravelTripModal?.attach?.(window.TravelApp._tripModalDeps);
    const trip = getActiveTrip();
    const ongoingDay = getOngoingTripTodayDayNumber(trip);
    if (ongoingDay !== null) {
      uiState.activeDay = ongoingDay;
    }
    initJournalFontSelector();
    bindEvents();
    window.TravelPacking?.bindEvents?.();
    window.TravelTransit?.bindEvents?.();
    window.TravelExpenses?.bindEvents?.();
    renderAll();
    window.TravelExpenses?.resetExpenseForm?.();

    if (isShareReadOnlyMode) {
      document.body.classList.add('share-readonly-mode');
      document.getElementById('share-readonly-banner')?.classList.remove('hidden');
      document.getElementById('btn-exit-share-readonly')?.addEventListener('click', () => {
        window.location.href = `${window.location.origin}${window.location.pathname}`;
      });
      return;
    }

    // 初始化 IndexedDB 並自動將舊版 localStorage 中的 base64 圖片無感遷移至 IndexedDB
    if (window.TravelStorage) {
      await window.TravelStorage.init();
      const migration = await window.TravelStorage.migrateLegacyBase64Images(store);
      if (migration.dirty) {
        saveState();
        renderAll();
        if (migration.migrated > 0) {
          showToast(`已自動將 ${migration.migrated} 張舊版圖片升級至大容量 IndexedDB 儲存空間 ✨`, 'success');
        }
      }
      if (migration.failed > 0) {
        showToast(`有 ${migration.failed} 張舊版圖片遷移暫時失敗，已保留原資料並將於下次啟動重試`, 'info');
      }
      await refreshStorageWarning();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();