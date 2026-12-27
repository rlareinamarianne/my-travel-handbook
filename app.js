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

  const PACKING_CATEGORIES = ['證件與錢包', '衣物穿搭', '電子產品', '日用盥洗', '其他'];

  const EXPENSE_CATEGORIES = {
    餐飲美食: { color: 'bg-forest-rose', soft: 'bg-forest-rose-soft', text: 'text-forest-rose-dark' },
    交通移動: { color: 'bg-forest-slate', soft: 'bg-forest-slate-soft', text: 'text-forest-slate-dark' },
    住宿飯店: { color: 'bg-forest-lavender', soft: 'bg-forest-lavender-soft', text: 'text-ink-muted' },
    門票體驗: { color: 'bg-forest-sage', soft: 'bg-forest-sage-soft', text: 'text-forest-sage-dark' },
    伴手禮購物: { color: 'bg-forest-ochre', soft: 'bg-forest-ochre-soft', text: 'text-forest-ochre-dark' },
    其他: { color: 'bg-cream-300', soft: 'bg-cream-200', text: 'text-ink-muted' },
  };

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
    if (Number.isFinite(storedRate) && storedRate > 0) return amt * storedRate;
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
      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-forest-sage hover:bg-forest-sage-dark text-white border border-forest-sage transition-colors shrink-0';

    // 一地一主力地圖：中國內地僅顯示高德地圖；境外與港澳台僅顯示 Google 地圖
    return preferAmap
      ? `<a href="${amapUrl}" target="_blank" rel="noopener noreferrer" title="在高德地圖開啟定位與導航" class="${primaryCls}">🧭 高德地圖</a>`
      : `<a href="${googleUrl}" target="_blank" rel="noopener noreferrer" title="在 Google 地圖開啟導航" class="${primaryCls}">🗺️ Google 地圖</a>`;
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

  function resolveLegTransportMode(fromSpot, km) {
    const saved = fromSpot?.legTransportMode;
    if (saved === 'walk' || saved === 'transit' || saved === 'drive') return saved;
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
    const buttonsHtml = modes
      .map((m) => {
        const active = m.key === mode;
        return `<button
          type="button"
          data-set-leg-mode="${m.key}"
          data-leg-spot-id="${safeFromId}"
          class="px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors ${
            active
              ? 'bg-forest-sage text-white shadow-2xs'
              : 'text-ink-muted hover:text-forest-sage-dark hover:bg-cream-50/80'
          }"
        >${m.label}</button>`;
      })
      .join('');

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
        <span class="inline-flex items-center gap-0.5 bg-cream-50/75 p-0.5 rounded-full border border-forest-sage/20">
          ${buttonsHtml}
        </span>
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

  async function geocodeSpotQuick(query) {
    if (typeof window.TravelMapCore?.geocodeNominatim === 'function') {
      const hit = await window.TravelMapCore.geocodeNominatim(query, { timeoutMs: 7000, minIntervalMs: 1050 });
      return hit ? { lat: hit.lat, lon: hit.lon } : null;
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=zh-TW,zh,en&q=${encodeURIComponent(query)}`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined,
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) return null;
      const lat = Number(data[0].lat);
      const lon = Number(data[0].lon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon };
      return null;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // ==================== INTERCITY / FLIGHT & AIRPORT GROUND NODE DETECTION ====================
  const FLIGHT_CODE_RE =
    /\b(?:CX|NX|BR|CI|JX|JL|NH|SQ|KE|OZ|UO|HX|MU|CA|CZ|HU|FM|TR|MM|GK|IT|AK|FD|TG|VN|MH|PR|QF|UA|AA|DL|BA|LH|AF|KL|EK|QR|3U|ZH|MF|9C|HO|HB|TW|LJ|ZE|7C)\s?\d{2,4}\b/i;
  const RAIL_CODE_RE = /\b[GDCZTK]\d{1,4}\b/i;

  // Built-in WGS-84 airport directory (offline-ready, zero API latency for major hubs)
  const KNOWN_AIRPORTS_WGS84 = [
    { name: '南京祿口國際機場', aliases: ['南京祿口', '南京禄口', '祿口', '禄口', '南京', 'NKG'], lat: 31.7348, lon: 118.8675 },
    { name: '澳門國際機場', aliases: ['澳門國際機場', '澳门国际机场', '澳門機場', '澳门机场', '澳門', '澳门', 'MFM'], lat: 22.1496, lon: 113.5915 },
    { name: '香港國際機場', aliases: ['香港國際機場', '香港国际机场', '香港機場', '赤鱲角', '香港', 'HKG'], lat: 22.308, lon: 113.9185 },
    { name: '桃園國際機場', aliases: ['桃園國際機場', '桃园国际机场', '桃園機場', '桃園', '台北桃園', 'TPE'], lat: 25.0797, lon: 121.2342 },
    { name: '台北松山機場', aliases: ['松山機場', '松山机场', '台北松山', 'TSA'], lat: 25.0694, lon: 121.5525 },
    { name: '高雄國際機場', aliases: ['小港機場', '高雄機場', '高雄', 'KHH'], lat: 22.5771, lon: 120.35 },
    { name: '東京成田國際機場', aliases: ['成田國際機場', '成田機場', '成田', 'NRT'], lat: 35.772, lon: 140.3929 },
    { name: '東京羽田國際機場', aliases: ['羽田國際機場', '羽田機場', '羽田', '東京', 'HND'], lat: 35.5494, lon: 139.7798 },
    { name: '大阪關西國際機場', aliases: ['關西國際機場', '关西国际机场', '關西機場', '關西', '大阪', 'KIX'], lat: 34.4347, lon: 135.2441 },
    { name: '首爾仁川國際機場', aliases: ['仁川國際機場', '仁川機場', '仁川', '首爾', '首尔', 'ICN'], lat: 37.4602, lon: 126.4407 },
    { name: '首爾金浦國際機場', aliases: ['金浦國際機場', '金浦機場', '金浦', 'GMP'], lat: 37.5583, lon: 126.7906 },
    { name: '上海浦東國際機場', aliases: ['浦東國際機場', '浦东国际机场', '浦東機場', '浦東', '浦东', '上海', 'PVG'], lat: 31.1443, lon: 121.8083 },
    { name: '上海虹橋國際機場', aliases: ['虹橋國際機場', '虹桥国际机场', '虹橋機場', '虹橋', '虹桥', 'SHA'], lat: 31.1979, lon: 121.3363 },
    { name: '北京首都國際機場', aliases: ['首都國際機場', '首都機場', '北京首都', '北京', 'PEK'], lat: 40.0799, lon: 116.6031 },
    { name: '北京大興國際機場', aliases: ['大興國際機場', '大兴国际机场', '大興機場', '大興', '大兴', 'PKX'], lat: 39.5098, lon: 116.4105 },
    { name: '廣州白雲國際機場', aliases: ['白雲國際機場', '白云国际机场', '白雲機場', '廣州', '广州', 'CAN'], lat: 23.3924, lon: 113.2988 },
    { name: '深圳寶安國際機場', aliases: ['寶安國際機場', '宝安国际机场', '寶安機場', '深圳', 'SZX'], lat: 22.6393, lon: 113.8107 },
    { name: '成都天府國際機場', aliases: ['天府國際機場', '天府機場', '成都天府', '成都', 'TFU'], lat: 30.3125, lon: 104.4413 },
    { name: '成都雙流國際機場', aliases: ['雙流國際機場', '双流国际机场', '雙流機場', 'CTU'], lat: 30.5785, lon: 103.9471 },
    { name: '杭州蕭山國際機場', aliases: ['蕭山國際機場', '萧山国际机场', '蕭山機場', '杭州', 'HGH'], lat: 30.2295, lon: 120.4344 },
    { name: '廈門高崎國際機場', aliases: ['高崎國際機場', '高崎機場', '廈門', '厦门', 'XMN'], lat: 24.544, lon: 118.1277 },
    { name: '新加坡樟宜機場', aliases: ['樟宜機場', '樟宜', '新加坡', 'SIN'], lat: 1.3644, lon: 103.9915 },
    { name: '曼谷素萬那普機場', aliases: ['素萬那普', '曼谷', 'BKK'], lat: 13.69, lon: 100.7501 },
    { name: '福岡機場', aliases: ['福岡機場', '福冈机场', '福岡', '福冈', 'FUK'], lat: 33.5859, lon: 130.4511 },
    { name: '札幌新千歲機場', aliases: ['新千歲機場', '新千岁机场', '新千歲', '札幌', 'CTS'], lat: 42.7752, lon: 141.6923 },
    { name: '沖繩那霸機場', aliases: ['那霸機場', '那霸', '沖繩', '冲绳', 'OKA'], lat: 26.1958, lon: 127.6459 },
  ];

  function lookupKnownAirport(queryText) {
    const raw = String(queryText || '').trim();
    if (!raw) return null;
    const upper = raw.toUpperCase();
    for (const ap of KNOWN_AIRPORTS_WGS84) {
      for (const alias of ap.aliases) {
        if (raw.includes(alias) || upper.includes(alias.toUpperCase())) {
          return ap;
        }
      }
    }
    return null;
  }

  function parseFlightEndpoints(spot) {
    const raw = `${spot?.name || ''} ${spot?.location || ''}`
      .replace(/[✈️✈🛫🛬]/g, ' ')
      .replace(FLIGHT_CODE_RE, ' ')
      .trim();
    const m = raw.match(/([^\s→➔\-<>()（）]{2,16})\s*(?:→|➔|->|飛往|飞往|飛回|飞回)\s*([^\s→➔\-<>()（）]{2,16})/);
    if (!m) return { origin: '', destination: '' };
    return { origin: m[1].trim(), destination: m[2].trim() };
  }

  function isArrivalAirportSpot(spot) {
    if (!spot) return false;
    if (spot.airportRole === 'arrival') return true;
    const name = String(spot.name || '');
    if (FLIGHT_CODE_RE.test(name) || /(?:→|➔|->)/.test(name)) return false;
    return /(?:🛬|抵達.*(?:機場|机场)|抵达.*(?:機場|机场)|落地.*(?:機場|机场))/.test(name);
  }

  function isDepartureAirportSpot(spot) {
    if (!spot) return false;
    if (spot.airportRole === 'departure') return true;
    if (isArrivalAirportSpot(spot)) return false;
    const name = String(spot.name || '');
    if (FLIGHT_CODE_RE.test(name) || /(?:→|➔|->)/.test(name)) return false;
    return /(?:🛫|前往.*(?:機場|机场)|去機場|去机场|送機|送机)/.test(name);
  }

  function isAirportTransferSpot(spot) {
    if (!spot) return false;
    if (spot.airportRole === 'arrival' || spot.airportRole === 'departure') return true;
    const name = String(spot.name || '');
    const text = `${name} ${spot.location || ''}`;
    // 若標題本身已包含航班號（如 NX127）或跨城箭頭，則屬於航班本身而非接駁項目
    if (FLIGHT_CODE_RE.test(name) || /(?:→|➔|->)/.test(name)) return false;
    return /(?:🛬|🛫|前往.*(?:機場|机场)|抵達.*(?:機場|机场)|抵达.*(?:機場|机场)|接機|接机|送機|送机|去機場|去机场|機場大巴|机场大巴|機場快線|机场快线|(?:國際機場|国际机场|機場|机场)\s*T[123])/i.test(
      text
    );
  }

  function isFlightOrIntercitySpot(spot) {
    if (!spot) return false;
    // 機場接駁地面節點（如「🛬 抵達：南京祿口國際機場」、「🛫 前往：澳門國際機場」）屬於當地地面交通，不視為空中航班
    if (isAirportTransferSpot(spot)) return false;
    const nameText = String(spot.name || '');
    const text = `${nameText} ${spot.location || ''}`;
    if (/[✈️✈]/.test(nameText)) return true;
    if (FLIGHT_CODE_RE.test(text) || RAIL_CODE_RE.test(text)) return true;
    if (/(?:→|➔|->|飛往|飞往|飛回|飞回)/.test(text)) return true;
    // 單純的車站／高鐵站等具體設施（未帶車次或跨城箭頭）視為市內目的地，保留地圖導航
    if (/(?:高鐵站|高铁站|火車站|火车站)/.test(nameText)) return false;
    if (/(?:航班|起飛|起飞|降落|登機|登机|值機|值机|高鐵|高铁|動車|动车)/.test(text)) return true;
    return false;
  }

  /**
   * 同步單日航班對應的「抵達機場」與「出發機場」地面接駁節點（冪等、不重複建立）：
   * - 去程抵達航班後方若無抵達機場節點 → 自動補上「🛬 抵達：<機場名>」並填入 WGS-84 機場座標
   * - 回程離境航班（或家出發→機場情境）前方若無出發機場節點 → 自動補上「🛫 前往：<機場名>」並填入 WGS-84 機場座標
   * - 既有缺座標的機場地面節點 → 自動以內建機場座標表補齊 WGS-84
   */
  function syncAirportGroundNodesForDay(trip, dayNum) {
    if (!trip || !Array.isArray(trip.itinerary)) return { added: 0, geocoded: 0 };
    const daySpots = getSortedDaySpots(dayNum, trip);
    if (daySpots.length === 0) return { added: 0, geocoded: 0 };

    let added = 0;
    let geocoded = 0;

    // 1. 先補齊既有地面機場節點的 WGS-84 座標
    for (const s of daySpots) {
      if (isAirportTransferSpot(s) && !hasValidCoords(s)) {
        const ap = lookupKnownAirport(`${s.name || ''} ${s.location || ''}`);
        if (ap) {
          s.lat = ap.lat;
          s.lon = ap.lon;
          if (!s.location) s.location = ap.name;
          geocoded++;
        }
      }
    }

    const destCity = String(trip.destinationCity || '').trim();
    const totalDays = getTripDays();
    const newSpots = [];

    for (let i = 0; i < daySpots.length; i++) {
      const s = daySpots[i];
      if (!isFlightOrIntercitySpot(s)) continue;
      const { origin, destination } = parseFlightEndpoints(s);
      if (!origin && !destination) continue;

      const destMatchesTrip = Boolean(destCity && destination && (destination.includes(destCity) || destCity.includes(destination)));
      const originMatchesTrip = Boolean(destCity && origin && (origin.includes(destCity) || destCity.includes(origin)));
      const isArrivingHere = destMatchesTrip || (!originMatchesTrip && dayNum === 1);
      const isDepartingHere = originMatchesTrip || (!destMatchesTrip && dayNum === totalDays && totalDays > 1);
      const hasPrecedingSpots = i > 0;

      // 情境 A：去程抵達目的地航班 → 確保後方有「🛬 抵達：<機場>」作為市區路線第 1 站
      if (isArrivingHere && destination) {
        const alreadyHasArrival = daySpots.some(
          (other, j) => j > i && (isArrivalAirportSpot(other) || (isAirportTransferSpot(other) && !isDepartureAirportSpot(other)))
        );
        if (!alreadyHasArrival) {
          const ap = lookupKnownAirport(destination);
          const airportName = ap ? ap.name : destination.includes('機場') || destination.includes('机场') ? destination : `${destination}國際機場`;
          const arrMins = extractFlightArrivalMinutes(s);
          const depMins = parseTimeToMinutes(s.time);
          const nodeMins = arrMins !== null ? arrMins : depMins !== null ? roundToNearest5(depMins + 120) : 14 * 60;
          const arrSpot = {
            id: uid('spot'),
            day: dayNum,
            time: formatMinutesToTime(nodeMins),
            name: `🛬 抵達：${airportName}`,
            category: '通關／交通樞紐',
            location: airportName,
            notes: '抵達機場並辦理入境／領取行李，由此開始市區地面路線（建議預留 30 分鐘）',
            airportRole: 'arrival',
            order: (Number(s.order) || i) + 0.25,
          };
          if (ap) {
            arrSpot.lat = ap.lat;
            arrSpot.lon = ap.lon;
          }
          newSpots.push(arrSpot);
          added++;
        }

        // 若起飛前已有「從家出發／市區」項目，也補上「🛫 前往：<出發機場>」讓家→機場路線完整
        if (hasPrecedingSpots && origin) {
          const alreadyHasDep = daySpots.some((other, j) => j < i && isAirportTransferSpot(other));
          if (!alreadyHasDep) {
            const apOrigin = lookupKnownAirport(origin);
            const originAirportName = apOrigin
              ? apOrigin.name
              : origin.includes('機場') || origin.includes('机场')
              ? origin
              : `${origin}國際機場`;
            const depMins = parseTimeToMinutes(s.time);
            const leaveMins = depMins !== null ? roundToNearest5(Math.max(30, depMins - 150)) : 8 * 60;
            const depSpot = {
              id: uid('spot'),
              day: dayNum,
              time: formatMinutesToTime(leaveMins),
              name: `🛫 前往：${originAirportName}`,
              category: '通關／交通樞紐',
              location: originAirportName,
              notes: '出發前往機場辦理值機與安檢（建議起飛前 120 分鐘抵達）',
              airportRole: 'departure',
              order: Math.max(0, (Number(s.order) || i) - 0.25),
            };
            if (apOrigin) {
              depSpot.lat = apOrigin.lat;
              depSpot.lon = apOrigin.lon;
            }
            newSpots.push(depSpot);
            added++;
          }
        }
      }

      // 情境 B：回程／離境航班 → 確保前方有「🛫 前往：<出發機場>」作為市區地面路線終點
      if (isDepartingHere && origin) {
        const alreadyHasDeparture = daySpots.some((other, j) => j < i && isAirportTransferSpot(other));
        if (!alreadyHasDeparture) {
          const ap = lookupKnownAirport(origin);
          const airportName = ap ? ap.name : origin.includes('機場') || origin.includes('机场') ? origin : `${origin}國際機場`;
          const depMins = parseTimeToMinutes(s.time);
          const leaveMins = depMins !== null ? roundToNearest5(Math.max(30, depMins - 165)) : 12 * 60;
          const depSpot = {
            id: uid('spot'),
            day: dayNum,
            time: formatMinutesToTime(leaveMins),
            name: `🛫 前往：${airportName}`,
            category: '通關／交通樞紐',
            location: airportName,
            notes: '提前出發前往機場辦理登機與安檢（建議起飛前 120 分鐘抵達機場）',
            airportRole: 'departure',
            order: Math.max(0, (Number(s.order) || i) - 0.25),
          };
          if (ap) {
            depSpot.lat = ap.lat;
            depSpot.lon = ap.lon;
          }
          newSpots.push(depSpot);
          added++;
        }
      }
    }

    if (newSpots.length > 0) {
      trip.itinerary.push(...newSpots);
      const reordered = getSortedDaySpots(dayNum, trip);
      reordered.forEach((sp, idx) => {
        sp.order = idx;
      });
    }

    return { added, geocoded };
  }

  function isLocationRedundantWithTitle(title, location) {
    const normalize = (s) =>
      String(s || '')
        .replace(/(?:➔|->|－>|—>)/g, '→')
        .replace(/\s+/g, '')
        .toLowerCase();
    const normLoc = normalize(location);
    if (!normLoc) return true;
    const normTitle = normalize(title);
    return normTitle.includes(normLoc) || normLoc === normTitle;
  }

  function normalizeDurationMins(raw) {
    if (raw === '' || raw === null || raw === undefined) return null;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.min(720, Math.round(n));
  }

  function formatDurationBadgeText(mins) {
    const safe = normalizeDurationMins(mins);
    if (!safe) return '';
    if (safe >= 60 && safe % 30 === 0) {
      const hrs = safe / 60;
      return `停留 ${Number.isInteger(hrs) ? hrs : hrs.toFixed(1)} 小時`;
    }
    return `停留 ${safe} 分`;
  }

  function isFixedTimeAnchor(spot) {
    if (!spot) return false;
    if (spot.isFixed === true) return true;
    // 「前往機場／送機」、自動生成的酒店排程節點、以及住宿入住卡片需配合航班抵達與時間軸推算，不鎖死為固定錨點
    if (isAirportTransferSpot(spot) || spot.hotelRole || isHotelCategory(spot.category)) return false;
    const hasExplicitTime = parseTimeToMinutes(spot.time) !== null;
    if (spot.voucherId && hasExplicitTime) return true;
    if (isFlightOrIntercitySpot(spot) && hasExplicitTime) return true;
    const text = `${spot.name || ''} ${spot.notes || ''}`;
    if (
      hasExplicitTime &&
      /(?:預約|预约|訂位|订位|起飛|起飞|發車|发车|開演|开演|場次|场次|Check-in|Check-out)/i.test(text)
    ) {
      return true;
    }
    return false;
  }

  function isPlanBSpot(spot) {
    return Boolean(spot?.isPlanB === true);
  }

  function isRouteAnchorSpot(spot) {
    if (!spot) return false;
    if (!spotNeedsLocation(spot)) return true;
    return isFixedTimeAnchor(spot) || isFlightOrIntercitySpot(spot) || isAirportTransferSpot(spot) || isHubOrTransitCategory(spot.category);
  }

  function roundToNearest5(mins) {
    const clamped = Math.min(Math.max(Number(mins) || 0, 0), 23 * 60 + 55);
    return Math.round(clamped / 5) * 5;
  }

  function formatMinutesToTime(totalMins) {
    const safe = roundToNearest5(totalMins);
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function formatExactMinutesToTime(totalMins, allowOvernight = false) {
    const raw = Math.max(Math.round(Number(totalMins) || 0), 0);
    if (allowOvernight && raw >= 1440) {
      const dayOffset = Math.floor(raw / 1440);
      const rem = raw % 1440;
      const h = Math.floor(rem / 60);
      const m = rem % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} (+${dayOffset})`;
    }
    const safe = Math.min(raw, 23 * 60 + 59);
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function getDefaultStayMinutes(spot) {
    const rawCat = String(spot?.category || '').trim();
    if (rawCat === '咖啡') return 45;
    const cat = normalizeSpotCategory(rawCat || '景點體驗');
    const metaDur = SPOT_CATEGORIES[cat]?.defaultDurationMins;
    if (typeof metaDur === 'number' && metaDur > 0) return metaDur;
    if (cat === '美食餐飲' || cat === '購物逛街') return 60;
    if (cat === '寄放行李') return 15;
    if (cat === '住宿入住' || cat === '通關／交通樞紐' || cat === '航班／班次') return 30;
    if (cat === '自由／備忘') return 30;
    return 90; // 景點體驗
  }

  /**
   * 精準解析卡片備註中的停留時長（支援單數與區間，區間取上限確保行程從容不趕路）：
   * - 「建議停留 1.5—2 小時」→ 120 分鐘
   * - 「40—50 分鐘」→ 50 分鐘
   * - 「半小時」→ 30 分鐘
   * 自動排除交通耗時／提前值機等非停留描述（如「乘地鐵約1小時到市區」、「提前2小時抵達」）。
   */
  function parseStayMinutes(spot) {
    const explicitDur = normalizeDurationMins(spot?.durationMins);
    if (explicitDur) return explicitDur;
    if (spot?.hotelRole === 'depart' || spot?.hotelRole === 'return') return 0;
    if (spot?.hotelRole === 'checkin' || spot?.hotelRole === 'checkout') return 25;
    if (isArrivalAirportSpot(spot)) {
      const m = String(spot?.notes || '').match(/(?:通關|出站|緩衝|缓冲)[^\d]{0,6}(\d{2,3})\s*(?:分鐘|分钟|分|min)/i);
      if (m && Number(m[1]) >= 15 && Number(m[1]) <= 180) return Number(m[1]);
      return 60;
    }

    const rawNotes = String(spot?.notes || '').trim();
    if (rawNotes) {
      // 去除非停留時長的交通／提前值機子句，避免誤把車程當成停留時間
      const cleaned = rawNotes
        .replace(/(?:提前|車程|车程|地鐵|地铁|公車|公交|巴士|步行|駕車|驾车|打車|打车|乘|搭乘)[^，。,.;；\n]{0,18}(?:小時|小时|分鐘|分钟|分|hr|h|min)/gi, ' ');

      // 1. 小時區間（例如 1.5-2小時、2~3小時、1.5至2小時）→ 取上限
      const hrRange = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:-|–|—|~|～|至|到)\s*(\d+(?:\.\d+)?)\s*(?:個?小時|个?小时|hr|hrs|h\b)/i);
      if (hrRange) {
        const hi = Math.max(Number(hrRange[1]), Number(hrRange[2]));
        if (Number.isFinite(hi) && hi > 0) return Math.min(360, Math.max(15, roundToNearest5(hi * 60)));
      }

      // 2. 分鐘區間（例如 40-50分鐘、30~45分）→ 取上限
      const minRange = cleaned.match(/(\d{1,3})\s*(?:-|–|—|~|～|至|到)\s*(\d{1,3})\s*(?:分鐘|分钟|分|mins?|m\b)/i);
      if (minRange) {
        const hi = Math.max(Number(minRange[1]), Number(minRange[2]));
        if (Number.isFinite(hi) && hi > 0) return Math.min(360, Math.max(15, roundToNearest5(hi)));
      }

      // 3. 單一小時（例如 建議停留2小時、約1.5小時）
      const singleHr = cleaned.match(/(?:停留|遊覽|游览|逛|用餐|參觀|参观|約|约)?\s*(\d+(?:\.\d+)?)\s*(?:個?小時|个?小时|hr|hrs)/i);
      if (singleHr) {
        const val = Number(singleHr[1]);
        if (Number.isFinite(val) && val > 0) return Math.min(360, Math.max(15, roundToNearest5(val * 60)));
      }

      // 4. 半小時
      if (/半個?小時|半个?小时/.test(cleaned)) {
        return 30;
      }

      // 5. 單一分鐘（例如 停留45分鐘、約30分鐘）
      const singleMin = cleaned.match(/(?:停留|遊覽|游览|逛|用餐|參觀|参观|約|约)?\s*(\d{2,3})\s*(?:分鐘|分钟|mins?)/i);
      if (singleMin) {
        const val = Number(singleMin[1]);
        if (Number.isFinite(val) && val >= 10) return Math.min(360, Math.max(15, roundToNearest5(val)));
      }
    }

    return getDefaultStayMinutes(spot);
  }

  function estimateIntracityTravelMinutes(fromSpot, toSpot, resolvedLegs = null, trip = null) {
    const customTransit = normalizeTransitLeg(fromSpot?.transitLeg);
    const isTransitContext = !fromSpot?.legTransportMode || fromSpot.legTransportMode === 'transit';
    const customWalkTotal = isTransitContext ? getTransitLegWalkMinutes(customTransit) : 0;
    if (isTransitContext && customTransit?.minutes) {
      return customTransit.minutes + customWalkTotal;
    }

    const legKey = fromSpot?.id && toSpot?.id ? `${fromSpot.id}->${toSpot.id}` : '';
    if (legKey && resolvedLegs instanceof Map && resolvedLegs.has(legKey)) {
      const exactMins = Number(resolvedLegs.get(legKey)?.durationMins);
      if (Number.isFinite(exactMins) && exactMins > 0) return exactMins;
    }

    if (hasValidCoords(fromSpot) && hasValidCoords(toSpot) && !shouldSkipIntracityLeg(fromSpot, toSpot)) {
      const km = haversineKm(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon);
      const legMode = resolveLegTransportMode(fromSpot, km);
      const engineMode = legModeToEngineMode(legMode);
      const cached = window.TravelMapCore?.getCachedRoute?.(
        { lat: fromSpot.lat, lon: fromSpot.lon },
        { lat: toSpot.lat, lon: toSpot.lon },
        engineMode,
        trip || getActiveTrip()
      );
      if (cached && Number.isFinite(cached.durationSeconds) && cached.durationSeconds > 0) {
        const baseMins = Math.max(1, Math.round(cached.durationSeconds / 60));
        return legMode === 'transit' ? baseMins + customWalkTotal : baseMins;
      }

      if (legMode === 'walk') {
        return Math.max(2, Math.round((km / 4.5) * 60));
      }
      if (legMode === 'drive') {
        const speedKmh = km > 20 ? 38 : 26;
        return Math.max(3, Math.round((km / speedKmh) * 60) + 4);
      }
      if (isAirportTransferSpot(toSpot) && km <= 120) {
        return Math.max(35, Math.min(85, Math.round((km / 42) * 60))) + customWalkTotal;
      }
      const transitEst =
        km >= 10
          ? Math.max(15, Math.round((km / 42) * 60))
          : Math.max(8, Math.round((km / 26) * 60) + 6);
      return transitEst + customWalkTotal;
    }

    if (isAirportTransferSpot(toSpot)) {
      return 60 + customWalkTotal; // 市區前往機場預設車程 60 分鐘
    }
    // 未預訂或無座標的酒店往返保留 25 分鐘合理市區車程緩衝
    if (fromSpot?.hotelRole || toSpot?.hotelRole || isHotelCategory(fromSpot?.category) || isHotelCategory(toSpot?.category)) {
      return 25 + customWalkTotal;
    }
    return 20 + customWalkTotal;
  }

  function extractAirportBufferMinutes(spot) {
    const notes = `${spot?.name || ''} ${spot?.notes || ''}`;
    const hrMatch = notes.match(/提前\s*(\d+(?:\.\d+)?)\s*(?:小時|小时|hr|h)/i);
    if (hrMatch) return Math.max(60, Math.min(240, Math.round(Number(hrMatch[1]) * 60)));
    const minMatch = notes.match(/提前\s*(\d{2,3})\s*(?:分鐘|分钟|min)/i);
    if (minMatch) return Math.max(60, Math.min(240, Number(minMatch[1])));
    return 120; // 預設登機緩衝 120 分鐘
  }

  /**
   * 全行程共用的單日時間推算核心（供自動排順路、AI 匯入與一鍵校準全旅程共用）：
   * 1. 固定時間錨點（航班、高鐵、憑證同步項目、明確預約時刻）絕不覆蓋原時間。
   * 2. 「前往機場／送機」依後方航班起飛時間減去「120 分鐘值機緩衝＋往機場車程」回推出發時間。
   * 3. 抵達航班（備註含「預計抵達：HH:MM」）以其抵達時間＋30 分鐘出關取行李作為下一站最早起算點。
   * 4. 一般市內景點依「上一站時間＋parseStayMinutes(上一站)＋兩站交通時間」依序順推（整 5 分鐘），
   *    確保上一站逛完才銜接下一站，且不超過後方最近固定錨點。
   */
  function recalculateDayTimeline(daySpots, trip = null, resolvedLegs = null) {
    if (!Array.isArray(daySpots) || daySpots.length === 0) return;

    const plannedMins = new Array(daySpots.length).fill(null);
    const lockedFlags = new Array(daySpots.length).fill(false);

    // 步驟 1：標記固定時間錨點（原時間不可改動）
    for (let i = 0; i < daySpots.length; i++) {
      const s = daySpots[i];
      const mins = parseTimeToMinutes(s.time);
      if (isFixedTimeAnchor(s) && mins !== null) {
        plannedMins[i] = mins;
        lockedFlags[i] = true;
      }
    }

    // 步驟 2：針對「前往機場／送機」（出發機場接駁）項目，依後方最近航班起飛時間回推出發時間（不含抵達機場）
    for (let i = 0; i < daySpots.length; i++) {
      const s = daySpots[i];
      if (lockedFlags[i] || isArrivalAirportSpot(s) || !isAirportTransferSpot(s)) continue;

      let flightIdx = -1;
      for (let j = i + 1; j < daySpots.length; j++) {
        if (isFlightOrIntercitySpot(daySpots[j]) && parseTimeToMinutes(daySpots[j].time) !== null) {
          flightIdx = j;
          break;
        }
      }
      if (flightIdx !== -1) {
        const flightMins = parseTimeToMinutes(daySpots[flightIdx].time);
        const bufferMins = extractAirportBufferMinutes(s);
        const prevSpot = i > 0 ? daySpots[i - 1] : null;
        const travelMins = prevSpot ? estimateIntracityTravelMinutes(prevSpot, s, resolvedLegs, trip) : 60;
        const suggestedLeave = roundToNearest5(Math.max(30, flightMins - bufferMins - travelMins));
        plannedMins[i] = Math.min(suggestedLeave, roundToNearest5(Math.max(0, flightMins - 30)));
        lockedFlags[i] = true;
      }
    }

    // 步驟 3：由前至後順推非錨點彈性景點時間（以第一站原時間或 09:00 起算）
    for (let i = 0; i < daySpots.length; i++) {
      if (lockedFlags[i]) continue;

      const s = daySpots[i];
      const existingMins = parseTimeToMinutes(s.time);

      // 往後找最近一個已鎖定錨點，作為本彈性景點的時間上限
      let nextBoundMins = null;
      for (let j = i + 1; j < daySpots.length; j++) {
        if (lockedFlags[j] && plannedMins[j] !== null) {
          nextBoundMins = plannedMins[j];
          break;
        }
      }

      let targetMins;
      if (i === 0) {
        targetMins = existingMins !== null ? existingMins : 9 * 60;
      } else {
        const prevSpot = daySpots[i - 1];
        const prevFlightArrival = extractFlightArrivalMinutes(prevSpot);
        if (prevFlightArrival !== null) {
          // 跨城抵達航班：若下一站是「抵達機場」地面節點則緊接落地時間；若是市區景點或酒店則加 60 分鐘通關領行李緩衝＋車程
          targetMins = isArrivalAirportSpot(s)
            ? roundToNearest5(prevFlightArrival)
            : roundToNearest5(prevFlightArrival + 60 + estimateIntracityTravelMinutes(prevSpot, s, resolvedLegs, trip));
        } else {
          const prevMins =
            plannedMins[i - 1] !== null ? plannedMins[i - 1] : parseTimeToMinutes(prevSpot.time) ?? 9 * 60;
          const stayMins = parseStayMinutes(prevSpot);
          const travelMins = estimateIntracityTravelMinutes(prevSpot, s, resolvedLegs, trip);
          targetMins = roundToNearest5(prevMins + stayMins + travelMins);
        }
      }

      if (nextBoundMins !== null && targetMins >= nextBoundMins) {
        const minFloor = i > 0 && plannedMins[i - 1] !== null ? plannedMins[i - 1] + 15 : 0;
        const safeCeiling = Math.max(0, nextBoundMins - 15);
        targetMins = roundToNearest5(Math.min(safeCeiling, Math.max(minFloor, nextBoundMins - 30)));
      }

      plannedMins[i] = targetMins;
    }

    // 步驟 4：寫回時間（僅更新非固定錨點項目，固定錨點保留原字串）
    for (let i = 0; i < daySpots.length; i++) {
      if (plannedMins[i] !== null && !isFixedTimeAnchor(daySpots[i])) {
        daySpots[i].time = formatMinutesToTime(plannedMins[i]);
      }
    }
  }

  function recalculateActiveDayWithLegs(resolvedLegs, options = {}) {
    const trip = getActiveTrip();
    const daySpots = getSortedDaySpots(uiState.activeDay, trip);
    if (daySpots.length < 2) return;

    const beforeTimes = daySpots.map((s) => s.time || '');
    const cascadeFromSpotId = options?.cascadeFromSpotId || null;

    if (cascadeFromSpotId) {
      const startIdx = daySpots.findIndex((s) => s.id === cascadeFromSpotId);
      if (startIdx >= 0 && startIdx < daySpots.length - 1) {
        for (let i = startIdx + 1; i < daySpots.length; i++) {
          const cur = daySpots[i];
          if (isFixedTimeAnchor(cur)) continue;

          const prev = daySpots[i - 1];
          const prevFlightArrival = extractFlightArrivalMinutes(prev);
          let nextMins;
          if (prevFlightArrival !== null) {
            nextMins = isArrivalAirportSpot(cur)
              ? prevFlightArrival
              : prevFlightArrival + 60 + estimateIntracityTravelMinutes(prev, cur, resolvedLegs, trip);
          } else {
            const prevMins = parseTimeToMinutes(prev.time) ?? 9 * 60;
            const stayMins = parseStayMinutes(prev);
            const travelMins = estimateIntracityTravelMinutes(prev, cur, resolvedLegs, trip);
            nextMins = prevMins + stayMins + travelMins;
          }
          cur.time = formatExactMinutesToTime(nextMins);
        }
      }
    } else {
      recalculateDayTimeline(daySpots, trip, resolvedLegs);
    }

    let shiftedCount = 0;
    for (let i = 0; i < daySpots.length; i++) {
      if ((daySpots[i].time || '') !== beforeTimes[i]) shiftedCount++;
    }

    if (shiftedCount > 0) {
      saveState();
      renderItinerary();
      window.TravelMapUI?.refreshTimelineLegs?.({ cascadeTimeline: false });
    }

    if (options?.changedModeLabel) {
      if (shiftedCount > 0) {
        showToast(`已切換為「${options.changedModeLabel}」，並自動順延後續 ${shiftedCount} 個行程時間`);
      } else {
        showToast(`已切換為「${options.changedModeLabel}」`);
      }
    }
  }

  function calibrateAllTripDaysTimes() {
    const trip = getActiveTrip();
    const totalDays = getTripDays();
    let calibratedDays = 0;

    for (let d = 1; d <= totalDays; d++) {
      const daySpots = getSortedDaySpots(d, trip);
      if (daySpots.length < 2) continue;
      recalculateDayTimeline(daySpots, trip);
      daySpots.forEach((spot, idx) => {
        spot.order = idx;
      });
      calibratedDays++;
    }

    if (calibratedDays === 0) {
      showToast('目前旅程各天尚無需校準的多站行程', 'info');
      return;
    }

    saveState();
    renderAll();
    window.TravelMapUI?.refresh?.();
    showToast(`⏱️ 已完成全旅程共 ${calibratedDays} 天的時間校準（依停留時長、路程與時間錨點更新）`, 'success');
  }

  // ==================== HOTEL DEPART / RETURN & CHECK-IN / CHECK-OUT SCHEDULER ====================
  function resolveDayHotelPlan(trip, dayNum, totalDays, fallbackName) {
    const dayIso = getIsoDateForDay(dayNum);
    const hotelVouchers = (trip.vouchers || []).filter((v) => v && v.type === 'hotel');

    const toHotelObj = (v) => ({
      name: String(v.hotelName || fallbackName || '酒店（待定）').trim(),
      address: String(v.address || '').trim(),
      checkInTime: v.startTime || '15:00',
      checkOutTime: v.endTime || '11:00',
      includesBreakfast: Boolean(v.includesBreakfast),
      isPlaceholder: false,
    });

    let checkInHotel = null;
    let checkOutHotel = null;
    let stayingHotel = null;

    if (dayIso && hotelVouchers.length > 0) {
      for (const v of hotelVouchers) {
        if (v.date === dayIso) checkInHotel = toHotelObj(v);
        if (v.endDate === dayIso) checkOutHotel = toHotelObj(v);
        if (v.date && v.endDate && dayIso > v.date && dayIso < v.endDate) {
          stayingHotel = toHotelObj(v);
        }
      }
    }

    // 若憑證夾無對應酒店，使用「酒店（待定）」占位（單日輕旅行不插入過夜酒店）
    if (!checkInHotel && !checkOutHotel && !stayingHotel && totalDays > 1) {
      const placeholder = {
        name: String(fallbackName || '').trim() || '酒店（待定）',
        address: '',
        checkInTime: '15:00',
        checkOutTime: '11:00',
        isPlaceholder: true,
      };
      if (dayNum === 1) {
        checkInHotel = placeholder;
      } else if (dayNum === totalDays) {
        checkOutHotel = placeholder;
      } else {
        stayingHotel = placeholder;
      }
    }

    return { checkInHotel, checkOutHotel, stayingHotel };
  }

  function isSpotMatchingHotelRole(s, role) {
    if (!s) return false;
    if (s.hotelRole === role) return true;
    if (!isHotelCategory(s.category)) return false;
    const n = s.name || '';
    if (role === 'checkout') return /退房|check[\s-]*out/i.test(n);
    if (role === 'checkin') return /入住|check[\s-]*in/i.test(n);
    if (role === 'depart') return /出發|出发/.test(n);
    if (role === 'return') return /返回|回酒店/.test(n);
    if (role === 'breakfast') return /酒店早餐|含早餐/.test(n);
    return false;
  }

  function findExistingHotelRoleSpot(daySpots, role) {
    const byRole = daySpots.find((s) => s.hotelRole === role);
    if (byRole) return byRole;
    return daySpots.find((s) => isSpotMatchingHotelRole(s, role)) || null;
  }

  function applyHotelScheduleForDay(trip, dayNum, totalDays, fallbackName, forceBreakfast = null) {
    const { checkInHotel, checkOutHotel, stayingHotel } = resolveDayHotelPlan(trip, dayNum, totalDays, fallbackName);
    if (!checkInHotel && !checkOutHotel && !stayingHotel) {
      return { added: 0, updated: 0 };
    }

    const daySpots = getSortedDaySpots(dayNum, trip);
    let added = 0;
    let updated = 0;

    const mergeNotesUnique = (oldNotes, newNotes) => {
      const a = String(oldNotes || '').trim();
      const b = String(newNotes || '').trim();
      if (!a) return b;
      if (!b) return a;
      if (a.includes(b)) return a;
      if (b.includes(a)) return b;
      return `${a}\n${b}`;
    };

    const upsertRoleSpot = (role, { name, location, notes, defaultTime }) => {
      const existing = findExistingHotelRoleSpot(daySpots, role);
      if (existing) {
        existing.hotelRole = role;
        // 若原卡片已由憑證同步建立，保留原名稱與備註重點，僅補齊缺漏資訊
        if (!existing.voucherId || /待定/.test(existing.name || '')) {
          existing.name = name;
        }
        if (location && !existing.location) existing.location = location;
        existing.notes = existing.voucherId ? mergeNotesUnique(existing.notes, notes) : notes;
        updated++;
        return { spot: existing, isNew: false };
      }
      const created = {
        id: uid('spot'),
        day: dayNum,
        time: defaultTime,
        name,
        category: '住宿入住',
        location: location || '',
        notes,
        hotelRole: role,
      };
      trip.itinerary.push(created);
      added++;
      return { spot: created, isNew: true };
    };

    const nextOrder = [...daySpots];

    // 0. 早餐：僅當「酒店有提供早餐」時才於早晨標註含早；未提供則完全留空，待旅途中實際用餐再自行新增
    const morningHotel = checkOutHotel || stayingHotel;
    const hasHotelBreakfast =
      morningHotel && (typeof forceBreakfast === 'boolean' ? forceBreakfast : Boolean(morningHotel.includesBreakfast));
    if (hasHotelBreakfast) {
      const { spot, isNew } = upsertRoleSpot('breakfast', {
        name: `🍳 ${morningHotel.name} 早餐（酒店提供）`,
        location: morningHotel.address,
        notes: '已含於住宿方案內（無需額外早餐費用）',
        defaultTime: '08:00',
      });
      spot.mealType = '早餐';
      spot.category = '美食餐飲';
      if (isNew) {
        const firstNonFlightIdx = nextOrder.findIndex((s) => !isFlightOrIntercitySpot(s));
        nextOrder.splice(firstNonFlightIdx === -1 ? 0 : firstNonFlightIdx, 0, spot);
      }
    }

    // 1. 早晨：退房（Check-out）或從酒店出發
    if (checkOutHotel) {
      const { spot, isNew } = upsertRoleSpot('checkout', {
        name: `🏨 ${checkOutHotel.name} 退房／寄放行李`,
        location: checkOutHotel.address,
        notes: checkOutHotel.isPlaceholder
          ? '預留退房與寄放行李緩衝約 25 分鐘（日後預訂酒店後可隨時更新名稱與地址）'
          : `預計 ${checkOutHotel.checkOutTime} 前辦理退房，預留退房／寄放行李約 25 分鐘`,
        defaultTime: '08:30',
      });
      if (isNew) {
        const firstNonFlightIdx = nextOrder.findIndex((s) => !isFlightOrIntercitySpot(s));
        nextOrder.splice(firstNonFlightIdx === -1 ? 0 : firstNonFlightIdx, 0, spot);
      }
    } else if (stayingHotel) {
      const firstSpotTime = parseTimeToMinutes(nextOrder[0]?.time);
      const departDefault = firstSpotTime !== null ? formatMinutesToTime(Math.max(360, firstSpotTime - 30)) : '08:30';
      const { spot, isNew } = upsertRoleSpot('depart', {
        name: `🏨 從 ${stayingHotel.name} 出發`,
        location: stayingHotel.address,
        notes: stayingHotel.isPlaceholder
          ? '每日出發起點占位，已預留往返市區約 25 分鐘車程緩衝'
          : '從住宿酒店出發，已預留前往首站之交通時間',
        defaultTime: departDefault,
      });
      if (isNew) {
        nextOrder.unshift(spot);
      }
    }

    // 2. 下午：Check-in 入住（入住日或換宿日）
    if (checkInHotel) {
      const checkInTargetMins = parseTimeToMinutes(checkInHotel.checkInTime) ?? 15 * 60;
      const { spot, isNew } = upsertRoleSpot('checkin', {
        name: `🏨 ${checkInHotel.name} Check-in 入住`,
        location: checkInHotel.address,
        notes: checkInHotel.isPlaceholder
          ? '預留 Check-in 辦理與放行李約 25 分鐘（待預訂酒店後可替換為實際酒店名稱與地址）'
          : `辦理入住（${checkInHotel.checkInTime} 起），預留辦理與整理行李約 25 分鐘`,
        defaultTime: formatMinutesToTime(checkInTargetMins),
      });
      if (isNew) {
        // 優先插入在抵達航班／抵達機場卡片之後，或第一個時間 >= Check-in 時段之前
        let insertIdx = nextOrder.length;
        const arrivalIdx = nextOrder.findIndex((s) => extractFlightArrivalMinutes(s) !== null);
        if (arrivalIdx !== -1) {
          insertIdx =
            nextOrder[arrivalIdx + 1] && isAirportTransferSpot(nextOrder[arrivalIdx + 1])
              ? arrivalIdx + 2
              : arrivalIdx + 1;
        } else {
          const afternoonIdx = nextOrder.findIndex((s) => {
            const m = parseTimeToMinutes(s.time);
            return m !== null && m >= checkInTargetMins;
          });
          if (afternoonIdx !== -1) insertIdx = afternoonIdx;
        }
        nextOrder.splice(insertIdx, 0, spot);
      }
    }

    // 3. 晚間：返回酒店（當晚有住宿時）
    const nightHotel = checkInHotel || stayingHotel;
    if (nightHotel) {
      const { spot, isNew } = upsertRoleSpot('return', {
        name: `🏨 返回 ${nightHotel.name}`,
        location: nightHotel.address,
        notes: nightHotel.isPlaceholder
          ? '當日行程結束返回住宿占位，已計入返程交通時間'
          : '當日行程結束返回酒店休息',
        defaultTime: '21:00',
      });
      if (isNew) {
        nextOrder.push(spot);
      }
    }

    // 3.4 合併清除當日多餘的重複同角色酒店卡片（保留主卡片並整合備註）
    const primaryCheckin = findExistingHotelRoleSpot(nextOrder, 'checkin');
    if (primaryCheckin) {
      const dupCheckins = nextOrder.filter((s) => s.id !== primaryCheckin.id && isSpotMatchingHotelRole(s, 'checkin'));
      for (const dup of dupCheckins) {
        primaryCheckin.notes = mergeNotesUnique(primaryCheckin.notes, dup.notes);
        if (!primaryCheckin.location && dup.location) primaryCheckin.location = dup.location;
        if (!primaryCheckin.voucherId && dup.voucherId) primaryCheckin.voucherId = dup.voucherId;
        const rmIdx = nextOrder.findIndex((s) => s.id === dup.id);
        if (rmIdx !== -1) nextOrder.splice(rmIdx, 1);
        trip.itinerary = trip.itinerary.filter((s) => s.id !== dup.id);
      }
    }

    // 3.5 若當日有抵達航班，確保 Check-in 節點排在「抵達航班＋抵達機場」之後，不出現人還在飛機上或未到機場就入住的情況
    const arrivalFlightIdx = nextOrder.findIndex((s) => extractFlightArrivalMinutes(s) !== null);
    if (arrivalFlightIdx !== -1) {
      const checkinIdx = nextOrder.findIndex((s) => s.hotelRole === 'checkin');
      // 找出抵達航班後方所有連續的抵達機場／機場接駁節點終點
      let afterAirportIdx = arrivalFlightIdx + 1;
      while (afterAirportIdx < nextOrder.length && isAirportTransferSpot(nextOrder[afterAirportIdx])) {
        afterAirportIdx++;
      }
      if (checkinIdx !== -1 && checkinIdx < afterAirportIdx) {
        const [checkinSpot] = nextOrder.splice(checkinIdx, 1);
        const newFlightIdx = nextOrder.findIndex((s) => extractFlightArrivalMinutes(s) !== null);
        let insertAfterAirport = newFlightIdx + 1;
        while (insertAfterAirport < nextOrder.length && isAirportTransferSpot(nextOrder[insertAfterAirport])) {
          insertAfterAirport++;
        }
        nextOrder.splice(insertAfterAirport, 0, checkinSpot);
      }
    }

    // 4. 統一以共用引擎重算當日時間軸（包含辦理緩衝、往返車程與航班錨點保護）
    recalculateDayTimeline(nextOrder, trip);
    nextOrder.forEach((s, idx) => {
      s.order = idx;
    });

    return { added, updated };
  }

  function openHotelScheduleModal() {
    const modal = document.getElementById('hotel-schedule-modal');
    if (!modal) return;
    const trip = getActiveTrip();
    const hotelVouchers = (trip.vouchers || []).filter((v) => v && v.type === 'hotel');

    const dayLabel = document.getElementById('hotel-schedule-day-radio-label');
    if (dayLabel) dayLabel.textContent = `僅套用 Day ${uiState.activeDay}`;

    const summaryEl = document.getElementById('hotel-schedule-voucher-summary');
    if (summaryEl) {
      if (hotelVouchers.length > 0) {
        const names = hotelVouchers.map((v) => `${v.hotelName || '住宿'}（${v.date || '?'}→${v.endDate || '?'}）`).join('、');
        summaryEl.textContent = `✓ 已從憑證夾偵測到 ${hotelVouchers.length} 筆住宿：${names}；未涵蓋日期將使用下方占位名稱。`;
      } else {
        summaryEl.textContent = '目前憑證夾尚無酒店預訂，將自動建立「酒店（待定）」占位並計入往返車程，日後訂好酒店可隨時更新。';
      }
    }

    const fallbackInput = document.getElementById('hotel-schedule-fallback-name');
    if (fallbackInput && !fallbackInput.value.trim()) {
      fallbackInput.value = '酒店（待定）';
    }
    const breakfastCb = document.getElementById('hotel-schedule-includes-breakfast');
    if (breakfastCb) {
      breakfastCb.checked = hotelVouchers.some((v) => Boolean(v.includesBreakfast));
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeHotelScheduleModal() {
    const modal = document.getElementById('hotel-schedule-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function extractFlightArrivalMinutes(spot) {
    if (!spot || !isFlightOrIntercitySpot(spot)) return null;
    const text = `${spot.notes || ''} ${spot.name || ''}`;
    const m = text.match(/(?:預計抵達|预计抵达|預計到達|预计到达|抵達時間|抵达时间|到達時間|到达时间|抵達|抵达)\s*[:：]?\s*(\d{1,2}:\d{2})/i);
    if (!m) return null;
    return parseTimeToMinutes(m[1]);
  }

  /**
   * 精準區分「航班本身前後銜接」與「同城機場往返市區交通」：
   * - 只要起點或終點本身是跨城航班／高鐵（如 NX128、NX127），該航班「之前」與「之後」緊鄰路段
   *   一律跳過市內大眾運輸／步行／駕車估算，避免出現不合理的市內分鐘數。
   * - 「抵達機場（如南京祿口國際機場T2）→ 市區景點／酒店」與「市區景點 → 前往機場」皆不屬航班本身，
   *   在同城 120 km 範圍內正常計算市內交通。
   */
  function shouldSkipIntracityLeg(fromSpot, toSpot) {
    if (!fromSpot || !toSpot) return true;
    if (isFlightOrIntercitySpot(fromSpot) || isFlightOrIntercitySpot(toSpot)) return true;
    if (hasValidCoords(fromSpot) && hasValidCoords(toSpot)) {
      if (haversineKm(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon) > 120) return true;
    }
    return false;
  }

  async function optimizeActiveDayRoute(options = {}) {
    const trip = getActiveTrip();
    const btn = document.getElementById('btn-optimize-route');
    const menuTrigger = document.getElementById('btn-smart-schedule-menu');

    // 尊重手動時間軸，不再自動插入跨城機場地面接駁節點

    // 先嚴格依明確時間（HH:MM）排序；同時間時維持「出發機場 → 航班 → 抵達機場」正確順序
    const allActiveSpots = trip.itinerary.filter((s) => Number(s.day) === uiState.activeDay);
    const planBSpots = allActiveSpots.filter((s) => isPlanBSpot(s));
    const daySpots = allActiveSpots
      .filter((s) => !isPlanBSpot(s))
      .sort((a, b) => {
        const ta = parseTimeToMinutes(a.time);
        const tb = parseTimeToMinutes(b.time);
        if (ta !== null && tb !== null && ta !== tb) return ta - tb;
        if (ta !== null && tb === null) return -1;
        if (ta === null && tb !== null) return 1;
        if (isDepartureAirportSpot(a) && isFlightOrIntercitySpot(b)) return -1;
        if (isFlightOrIntercitySpot(a) && isDepartureAirportSpot(b)) return 1;
        if (isArrivalAirportSpot(a) && isFlightOrIntercitySpot(b)) return 1;
        if (isFlightOrIntercitySpot(a) && isArrivalAirportSpot(b)) return -1;
        if (isAirportTransferSpot(a) && isFlightOrIntercitySpot(b)) return -1;
        if (isFlightOrIntercitySpot(a) && isAirportTransferSpot(b)) return 1;
        return 0;
      });

    if (daySpots.length < 2) {
      showToast(`Day ${uiState.activeDay} 至少需要 2 個景點才能進行順路排序`, 'info');
      return;
    }

    const originalTriggerHtml = menuTrigger ? menuTrigger.innerHTML : '';
    if (btn) btn.disabled = true;
    if (menuTrigger) {
      menuTrigger.disabled = true;
      menuTrigger.innerHTML = '<span>⏳ 計算順路中...</span>';
    }

    try {
      // 僅針對需要定位的市內彈性景點補齊缺漏座標（跳過免定位分類與跨城航班）
      const missing = daySpots.filter((s) => spotNeedsLocation(s) && !hasValidCoords(s) && !isFlightOrIntercitySpot(s));
      for (const spot of missing.slice(0, 6)) {
        const q = [trip.destinationCity, spot.name, spot.location].filter(Boolean).join(' ');
        const coords = await geocodeSpotQuick(q);
        if (coords) {
          spot.lat = coords.lat;
          spot.lon = coords.lon;
        }
      }

      // 依固定時間錨點（航班、前往機場、交通節點）分段；只對同段內的市內彈性景點做順路微調
      const segments = [];
      let currentFlex = [];
      for (const spot of daySpots) {
        if (isRouteAnchorSpot(spot)) {
          if (currentFlex.length > 0) {
            segments.push({ type: 'flex', items: currentFlex });
            currentFlex = [];
          }
          segments.push({ type: 'anchor', item: spot });
        } else {
          currentFlex.push(spot);
        }
      }
      if (currentFlex.length > 0) {
        segments.push({ type: 'flex', items: currentFlex });
      }

      const finalOrder = [];
      let optimizedBlocks = 0;
      let totalKm = 0;

      for (const seg of segments) {
        if (seg.type === 'anchor') {
          // 錨點嚴格保留原時間與原相對順序，絕不被排到較早時間前或「前往機場」之前
          finalOrder.push(seg.item);
          continue;
        }

        const block = seg.items;
        const withCoords = block.filter((s) => hasValidCoords(s));
        const withoutCoords = block.filter((s) => !hasValidCoords(s));

        if (withCoords.length < 2) {
          block.forEach((s) => finalOrder.push(s));
          continue;
        }

        optimizedBlocks++;
        // 依使用者選擇的起點模式決定本段起點（預設 auto）
        const startMode = options?.startMode || 'auto';
        const customStartId = options?.customStartId || '';
        const prevPlaced = [...finalOrder].reverse().find((s) => hasValidCoords(s));
        let startSpot = hasValidCoords(block[0]) ? block[0] : withCoords[0];
        if (startMode === 'custom' && customStartId) {
          const customHit = withCoords.find((s) => s.id === customStartId);
          if (customHit) startSpot = customHit;
        } else if (startMode === 'hotel') {
          const hotelHit = withCoords.find((s) => s.hotelRole || isHotelCategory(s.category));
          if (hotelHit) startSpot = hotelHit;
        } else if (startMode === 'auto' && prevPlaced) {
          let bestStartDist = Infinity;
          for (const cand of withCoords) {
            const d = haversineKm(prevPlaced.lat, prevPlaced.lon, cand.lat, cand.lon);
            if (d < bestStartDist) {
              bestStartDist = d;
              startSpot = cand;
            }
          }
        }

        const remaining = withCoords.filter((s) => s.id !== startSpot.id);
        const ordered = [startSpot];
        while (remaining.length > 0) {
          const current = ordered[ordered.length - 1];
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < remaining.length; i++) {
            const d = haversineKm(current.lat, current.lon, remaining[i].lat, remaining[i].lon);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          totalKm += bestDist;
          ordered.push(remaining.splice(bestIdx, 1)[0]);
        }

        const reorderedBlock = [...ordered, ...withoutCoords];
        reorderedBlock.forEach((spot) => {
          finalOrder.push(spot);
        });
      }

      // 依錨點保護、備註停留時長、去機場回推與彈性景點順推重算合理時間（四捨五入至整 5 分鐘）
      recalculateDayTimeline(finalOrder, trip);

      // 寫回遞增 order（確保任何情況下都不會讓晚時間排在早時間前）
      finalOrder.forEach((spot, idx) => {
        spot.order = idx;
      });
      planBSpots.forEach((spot, offset) => {
        spot.order = finalOrder.length + offset;
      });

      clearDayManuallyOrdered(trip, uiState.activeDay);
      saveState();
      renderAll();
      window.TravelMapUI?.refresh?.();

      if (optimizedBlocks > 0) {
        showToast(
          `已完成 Day ${uiState.activeDay} 順路排序與時間重算（已保護航班／固定預約時間，市內段約 ${totalKm.toFixed(1)} 公里）`,
          'success'
        );
      } else {
        showToast(`Day ${uiState.activeDay} 已依時間錨點整理順序並更新建議出發時間`, 'info');
      }
    } finally {
      if (btn) btn.disabled = false;
      if (menuTrigger) {
        menuTrigger.disabled = false;
        menuTrigger.innerHTML = originalTriggerHtml;
      }
    }
  }

  /**
   * 取得兩站之間「已設定」的移動／交通分鐘數（供景點儲存後自動順推使用）：
   * 1. 若有自訂站點乘車／步行時間，優先採用；
   * 2. 若地圖路線已有快取實測耗時，採用快取耗時；
   * 3. 若無任何已設定交通分鐘數，回傳 0（直接接續上一站離開時間，不額外添加隱形緩衝空檔）。
   */
  function getConfiguredTravelMinutesBetween(fromSpot, toSpot, trip = null) {
    if (!fromSpot || !toSpot || shouldSkipIntracityLeg(fromSpot, toSpot)) return 0;

    const customTransit = normalizeTransitLeg(fromSpot.transitLeg);
    const isTransitContext = !fromSpot.legTransportMode || fromSpot.legTransportMode === 'transit';
    const customWalkTotal = isTransitContext ? getTransitLegWalkMinutes(customTransit) : 0;
    if (isTransitContext && customTransit?.minutes) {
      return customTransit.minutes + customWalkTotal;
    }

    if (hasValidCoords(fromSpot) && hasValidCoords(toSpot)) {
      const km = haversineKm(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon);
      const legMode = resolveLegTransportMode(fromSpot, km);
      const engineMode = legModeToEngineMode(legMode);
      const cached = window.TravelMapCore?.getCachedRoute?.(
        { lat: fromSpot.lat, lon: fromSpot.lon },
        { lat: toSpot.lat, lon: toSpot.lon },
        engineMode,
        trip || getActiveTrip()
      );
      if (cached && Number.isFinite(cached.durationSeconds) && cached.durationSeconds > 0) {
        const baseMins = Math.max(1, Math.round(cached.durationSeconds / 60));
        return legMode === 'transit' ? baseMins + customWalkTotal : baseMins;
      }
    }

    return customWalkTotal;
  }

  /**
   * 儲存景點後自動順推當日（同一天）後續行程：
   * - 僅順推排在 anchorSpotId 之後的同日景點，跨日完全隔離。
   * - 遇到 isFixed === true 的固定時間錨點即刻停止，不修改其時間；若重疊則回傳衝突資訊。
   * - 回傳當日順推前的時間快照供 Toast「復原」按鈕一鍵還原。
   */
  function autoCascadeAfterSpotSave(trip, dayNum, anchorSpotId) {
    const daySpots = getSortedDaySpots(dayNum, trip).filter((s) => !isPlanBSpot(s));
    const startIdx = daySpots.findIndex((s) => s.id === anchorSpotId);
    if (startIdx < 0 || startIdx >= daySpots.length - 1) {
      return { shiftedCount: 0, conflict: null, snapshot: null };
    }

    const snapshot = daySpots.map((s) => ({ id: s.id, time: s.time || '' }));
    let shiftedCount = 0;
    let conflict = null;

    for (let i = startIdx + 1; i < daySpots.length; i++) {
      const prev = daySpots[i - 1];
      const cur = daySpots[i];
      const prevStart = parseTimeToMinutes(prev.time);
      if (prevStart === null) break;

      const prevStay = normalizeDurationMins(prev.durationMins) || 0;
      const prevLeave = prevStart + prevStay;
      const travelMins = getConfiguredTravelMinutesBetween(prev, cur, trip);
      const expectedCurStart = prevLeave + travelMins;

      if (cur.isFixed === true) {
        const fixedStart = parseTimeToMinutes(cur.time);
        if (fixedStart !== null && expectedCurStart > fixedStart) {
          conflict = {
            spotId: cur.id,
            spotName: cur.name || '固定行程',
            fixedTime: cur.time || '',
            arriveTime: formatExactMinutesToTime(expectedCurStart),
            overMins: expectedCurStart - fixedStart,
          };
        }
        break;
      }

      const nextTimeStr = formatExactMinutesToTime(expectedCurStart);
      if (nextTimeStr !== (cur.time || '')) {
        cur.time = nextTimeStr;
        shiftedCount++;
      }
    }

    return { shiftedCount, conflict, snapshot };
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
      packing: sanitizeEntityList(raw.packing, 'pack'),
      expenses: sanitizeEntityList(raw.expenses, 'exp'),
      vouchers: sanitizeEntityList(raw.vouchers, 'vch'),
      reminders: {
        departEveEnabled:
          typeof raw.reminders?.departEveEnabled === 'boolean' ? raw.reminders.departEveEnabled : true,
        checkinEnabled:
          typeof raw.reminders?.checkinEnabled === 'boolean' ? raw.reminders.checkinEnabled : true,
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

  function loadStore() {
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
    try {
      localStorage.setItem(LOCAL_UPDATED_AT_KEY, String(Number(ts) || Date.now()));
    } catch {}
  }

  function saveState(options = {}) {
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
          textEl.textContent = '瀏覽器儲存空間已滿（寫入失敗），請立即匯出 JSON 備份以免資料遺失！';
        }
        if (banner) banner.classList.remove('hidden');
      }
      showToast('瀏覽器儲存空間不足，請先匯出 JSON 備份', 'error');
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
      textEl.textContent = `瀏覽器儲存空間已使用 ${pct}%（${usedStr} / ${quotaStr}），接近配額上限，建議立即匯出 JSON 備份！`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  // ==================== EXPORT / IMPORT JSON (WITH INDEXEDDB IMAGE BUNDLING) ====================
  async function embedImagesForExport(storeSnapshot) {
    if (!window.TravelStorage || window.TravelStorage.isFallbackMode()) return storeSnapshot;
    const cloned = JSON.parse(JSON.stringify(storeSnapshot));

    for (const trip of cloned.trips || []) {
      // 1. Embed Journal Polaroid photos from IndexedDB
      const days = trip.journal?.days;
      if (days && typeof days === 'object') {
        for (const dayKey of Object.keys(days)) {
          const photos = days[dayKey]?.photos;
          if (!Array.isArray(photos)) continue;
          for (const photo of photos) {
            if (photo && photo.imageRef && !photo.dataUrl) {
              const blob = await window.TravelStorage.getImageBlob(photo.imageRef);
              if (blob) {
                photo.dataUrl = await window.TravelStorage.blobToDataUrl(blob);
              }
            }
          }
        }
      }

      // 2. Embed Voucher screenshots / QR codes from IndexedDB (outbound & returnLeg)
      if (Array.isArray(trip.vouchers)) {
        const embedImageArray = async (imgArr) => {
          if (!Array.isArray(imgArr)) return;
          for (let i = 0; i < imgArr.length; i++) {
            const entry = imgArr[i];
            if (entry && typeof entry === 'object' && entry.imageRef && !entry.dataUrl) {
              const blob = await window.TravelStorage.getImageBlob(entry.imageRef);
              if (blob) {
                entry.dataUrl = await window.TravelStorage.blobToDataUrl(blob);
              }
            }
          }
        };
        for (const voucher of trip.vouchers) {
          await embedImageArray(voucher.images);
          if (voucher.returnLeg && Array.isArray(voucher.returnLeg.images)) {
            await embedImageArray(voucher.returnLeg.images);
          }
        }
      }

      // 3. Embed Itinerary Spot reference screenshots from IndexedDB
      if (Array.isArray(trip.itinerary)) {
        for (const spot of trip.itinerary) {
          if (spot && spot.refImageRef && !spot.refImageFallback) {
            const blob = await window.TravelStorage.getImageBlob(spot.refImageRef);
            if (blob) {
              spot.refImageFallback = await window.TravelStorage.blobToDataUrl(blob);
            }
          }
        }
      }
    }

    return cloned;
  }

  async function exportBackupJson() {
    const dateStamp = formatDateInput(new Date()).replace(/-/g, '');
    const count = store.trips.length;
    const filename = `旅途拾光備份_${count}趟旅程_${dateStamp}.json`;

    try {
      showToast('正在打包旅程資料與圖片備份...', 'info');
      const exportPayload = await embedImagesForExport(store);
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      showToast(`已匯出全部 ${count} 趟旅程的完整 JSON 備份`, 'success');
    } catch (err) {
      console.error('匯出 JSON 備份失敗：', err);
      showToast('匯出備份失敗，請稍後再試', 'error');
    }
  }

  function handleImportJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
    if (file.size > MAX_IMPORT_BYTES) {
      showToast('匯入檔案過大（超過 50 MB），請分批備份後再試', 'error');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      console.error('讀取備份檔案失敗：', reader.error);
      showToast('無法讀取備份檔案，請重新選擇再試', 'error');
      event.target.value = '';
    };
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('格式不符');
        }

        if (Array.isArray(parsed.trips)) {
          const { store: importedStore } = normalizeStore(parsed);
          // 先完成圖片遷移再替換記憶體中的 store，確保失敗時不會留下半殘狀態
          if (window.TravelStorage) {
            await window.TravelStorage.migrateLegacyBase64Images(importedStore);
          }
          store = importedStore;
          switchActiveTrip(store.activeTripId, { silentSave: true });
          saveState();
          renderAll();
          refreshStorageWarning();
          showToast(`備份匯入成功，已還原 ${store.trips.length} 趟旅程與所有圖片！`, 'success');
        } else if (parsed.trip && typeof parsed.trip === 'object') {
          // Legacy v1 single-trip JSON -> import as a new trip without losing existing trips
          const migrated = migrateLegacySingleTrip(parsed);
          const tempStore = { trips: [migrated] };
          if (window.TravelStorage) {
            await window.TravelStorage.migrateLegacyBase64Images(tempStore);
          }
          store.trips.push(migrated);
          switchActiveTrip(migrated.id, { silentSave: true });
          saveState();
          renderAll();
          refreshStorageWarning();
          showToast(`已將舊版單一旅程匯入為「${migrated.title}」！`, 'success');
        } else {
          throw new Error('格式不符');
        }
      } catch (err) {
        console.error('匯入失敗：', err);
        showToast('匯入失敗：請確認檔案為有效的旅行管家 JSON 備份', 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsText(file);
  }

  // ==================== MULTI-TRIP SWITCHER & CRUD ====================
  function switchActiveTrip(tripId, options = {}) {
    const target = store.trips.find((t) => t.id === tripId);
    if (!target) return;
    if (store.activeTripId && store.activeTripId !== target.id) {
      window.TravelStorage?.revokeUrlsByTrip?.(store.activeTripId);
    }
    store.activeTripId = target.id;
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

  function flushActiveManagerSubTab() {
    const sub = uiState.subTab || 'itinerary';
    if (sub === 'itinerary' && dirtyTabs.itinerary) {
      dirtyTabs.itinerary = false;
      renderItinerary();
    } else if (sub === 'packing' && dirtyTabs.packing) {
      dirtyTabs.packing = false;
      renderPacking();
    } else if (sub === 'expenses' && dirtyTabs.expenses) {
      dirtyTabs.expenses = false;
      renderExpenses();
    } else if (sub === 'vouchers' && dirtyTabs.vouchers) {
      dirtyTabs.vouchers = false;
      window.TravelVouchers?.render?.();
    }
  }

  function renderAll() {
    renderTripSwitcher();
    renderTripHeader();
    dirtyTabs.itinerary = true;
    dirtyTabs.packing = true;
    dirtyTabs.expenses = true;
    dirtyTabs.vouchers = true;
    dirtyTabs.journal = true;
    dirtyTabs.explore = true;

    window.TravelReminders?.refresh?.();
    window.TravelAdvisor?.refreshDayOptions?.();

    const main = uiState.mainTab || 'manager';
    if (main === 'manager') {
      flushActiveManagerSubTab();
    } else if (main === 'journal') {
      dirtyTabs.journal = false;
      window.TravelJournal?.render?.();
    } else if (main === 'explore') {
      dirtyTabs.explore = false;
      window.TravelAdvisor?.refreshTripAnchors?.();
      window.TravelMapUI?.refresh?.();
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

    const totalDays = getTripDays();
    const nights = Math.max(totalDays - 1, 0);
    durationBadge.textContent = nights > 0 ? `${totalDays} 天 ${nights} 夜` : '1 日輕旅行';

    // Clamp activeDay within totalDays
    if (uiState.activeDay > totalDays) {
      uiState.activeDay = totalDays;
    }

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

  // -------------------- A. ITINERARY --------------------
  function getDayVoucherItems(trip, dayNumber) {
    const dayIso = getIsoDateForDay(dayNumber);
    const vouchers = Array.isArray(trip.vouchers) ? trip.vouchers : [];
    if (!dayIso || vouchers.length === 0) return [];

    const matched = [];
    for (const v of vouchers) {
      if (v.type === 'hotel') {
        const hasQr = Array.isArray(v.images) && v.images.length > 0;
        if (v.date === dayIso) {
          matched.push({
            voucherId: v.id,
            leg: 'outbound',
            kind: 'hotel_checkin',
            icon: '🏨',
            tag: '今日入住',
            time: v.startTime || '15:00',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
            detail: [v.roomType, v.address].filter(Boolean).join(' · '),
            hasQr,
          });
        } else if (v.endDate && v.endDate === dayIso) {
          matched.push({
            voucherId: v.id,
            leg: 'outbound',
            kind: 'hotel_checkout',
            icon: '🏨',
            tag: '今日退房',
            time: v.endTime || '11:00',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
            detail: v.address || '',
            hasQr,
          });
        } else if (v.date && v.endDate && v.date < dayIso && v.endDate > dayIso) {
          matched.push({
            voucherId: v.id,
            leg: 'outbound',
            kind: 'hotel_stay',
            icon: '🏨',
            tag: '今晚續住',
            time: '',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
            detail: v.address || '',
            hasQr,
          });
        }
      } else if (v.type === 'flight' || v.type === 'train') {
        const icon = v.type === 'flight' ? '✈️' : '🚂';
        const isRT = v.tripMode === 'roundtrip' && v.returnLeg;
        if (v.date === dayIso) {
          const route = [v.origin, v.destination].filter(Boolean).join(' ➔ ');
          const title = [v.codeNumber, route].filter(Boolean).join(' ');
          matched.push({
            voucherId: v.id,
            leg: 'outbound',
            kind: 'transport',
            icon,
            tag: isRT ? (v.type === 'flight' ? '去程航班' : '去程車次') : (v.type === 'flight' ? '航班' : '車次'),
            time: v.startTime || '',
            label: title || '交通票券',
            ref: v.bookingRef || '',
            detail: [v.terminal, v.seat ? `座位 ${v.seat}` : ''].filter(Boolean).join(' · '),
            hasQr: Array.isArray(v.images) && v.images.length > 0,
            codeNumber: v.codeNumber || '',
          });
        }
        if (isRT && v.returnLeg.date === dayIso) {
          const ret = v.returnLeg;
          const retOrigin = ret.origin || v.destination;
          const retDest = ret.destination || v.origin;
          const route = [retOrigin, retDest].filter(Boolean).join(' ➔ ');
          const title = [ret.codeNumber, route].filter(Boolean).join(' ');
          matched.push({
            voucherId: v.id,
            leg: 'return',
            kind: 'transport',
            icon,
            tag: v.type === 'flight' ? '回程航班' : '回程車次',
            time: ret.startTime || '',
            label: title || '回程交通票券',
            ref: v.bookingRef || '',
            detail: [ret.terminal, ret.seat ? `座位 ${ret.seat}` : ''].filter(Boolean).join(' · '),
            hasQr: Array.isArray(ret.images) && ret.images.length > 0,
            codeNumber: ret.codeNumber || '',
          });
        }
      } else if (v.date === dayIso) {
        matched.push({
          voucherId: v.id,
          leg: 'outbound',
          kind: 'ticket',
          icon: '🎟️',
          tag: '門票憑證',
          time: v.startTime || '',
          label: v.ticketTitle || '門票憑證',
          ref: v.bookingRef || '',
          detail: v.venue || '',
          hasQr: Array.isArray(v.images) && v.images.length > 0,
        });
      }
    }
    return matched;
  }

  function matchDayVouchersToSpots(spots, dayVouchers) {
    const bySpotId = new Map();
    const unmatched = [];
    if (!Array.isArray(dayVouchers) || dayVouchers.length === 0) return { bySpotId, unmatched };
    if (!Array.isArray(spots) || spots.length === 0) return { bySpotId, unmatched: dayVouchers };

    const attach = (spotId, item) => {
      if (!bySpotId.has(spotId)) bySpotId.set(spotId, []);
      bySpotId.get(spotId).push(item);
    };

    for (const item of dayVouchers) {
      let targetSpot = null;

      // 1. Direct voucherId link
      targetSpot = spots.find(
        (s) => s.voucherId === item.voucherId && (!s.voucherLeg || s.voucherLeg === item.leg)
      );

      // 2. Hotel matching (check-in / check-out / staying)
      if (!targetSpot && item.kind.startsWith('hotel_')) {
        if (item.kind === 'hotel_checkin') {
          targetSpot =
            spots.find((s) => s.hotelRole === 'checkin' || (isHotelCategory(s.category) && /入住|check[\s-]*in/i.test(s.name || ''))) ||
            spots.find((s) => isHotelCategory(s.category));
        } else if (item.kind === 'hotel_checkout') {
          targetSpot =
            spots.find((s) => s.hotelRole === 'checkout' || (isHotelCategory(s.category) && /退房|check[\s-]*out/i.test(s.name || ''))) ||
            spots.find((s) => isHotelCategory(s.category));
        } else {
          targetSpot =
            spots.find((s) => s.hotelRole === 'return' || s.hotelRole === 'depart') ||
            spots.find((s) => isHotelCategory(s.category));
        }
      }

      // 3. Transport matching (codeNumber or category 交通/交通移動/辦理手續)
      if (!targetSpot && item.kind === 'transport') {
        if (item.codeNumber) {
          targetSpot = spots.find((s) => String(s.name || '').toUpperCase().includes(item.codeNumber.toUpperCase()));
        }
        if (!targetSpot) {
          targetSpot = spots.find(
            (s) =>
              isFlightOrTransitMoveCategory(s.category) ||
              isHubOrTransitCategory(s.category) ||
              isFlightOrIntercitySpot(s) ||
              ['交通', '交通移動', '辦理手續'].includes(s.category)
          );
        }
      }

      // 4. Ticket matching (title overlap)
      if (!targetSpot && item.kind === 'ticket') {
        const kw = String(item.label || '').slice(0, 4);
        if (kw) {
          targetSpot = spots.find((s) => String(s.name || '').includes(kw));
        }
      }

      if (targetSpot) {
        attach(targetSpot.id, item);
      } else {
        unmatched.push(item);
      }
    }

    return { bySpotId, unmatched };
  }

  function buildInlineVoucherCapsulesHtml(items) {
    if (!Array.isArray(items) || items.length === 0) return '';
    return `
      <div class="mt-2.5 flex flex-wrap gap-1.5">
        ${items
          .map(
            (m) => `
            <div class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-forest-sage-soft/75 border border-forest-sage/25 text-[11px] text-ink max-w-full">
              <span>${m.icon}</span>
              <span class="px-1.5 py-0.5 rounded-md bg-cream-50 text-forest-sage-dark font-semibold text-[10px]">${escapeHtml(m.tag)}</span>
              ${m.time ? `<span class="font-mono font-semibold text-forest-sage-dark">${escapeHtml(m.time)}</span>` : ''}
              <span class="font-medium truncate max-w-[180px]">${escapeHtml(m.label)}</span>
              ${m.detail ? `<span class="text-ink-muted truncate max-w-[160px]">· ${escapeHtml(m.detail)}</span>` : ''}
              ${
                m.ref
                  ? `<button type="button" data-copy-day-ref="${escapeHtml(m.ref)}" title="點擊複製訂位代號" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-cream-50 hover:bg-forest-sage hover:text-white font-mono text-[10px] text-ink-muted border border-cream-300/80 transition-colors">
                      <span>${escapeHtml(m.ref)}</span>
                      <span>📋</span>
                    </button>`
                  : ''
              }
              ${
                m.hasQr
                  ? `<button type="button" data-open-inline-qr="${escapeHtml(m.voucherId)}" data-inline-qr-leg="${escapeHtml(m.leg || 'outbound')}" title="開啟高對比電子票券／QR Code" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-forest-sage hover:bg-forest-sage-dark text-white font-medium text-[10px] transition-colors">
                      <span>🔍 QR</span>
                    </button>`
                  : ''
              }
            </div>
          `
          )
          .join('')}
      </div>
    `;
  }

  function renderDayVouchersBar(trip, dayNumber, unmatchedItems = null) {
    const barEl = document.getElementById('itinerary-day-vouchers-bar');
    if (!barEl) return;

    const matched = Array.isArray(unmatchedItems) ? unmatchedItems : getDayVoucherItems(trip, dayNumber);
    if (matched.length === 0) {
      barEl.classList.add('hidden');
      barEl.innerHTML = '';
      return;
    }

    barEl.classList.remove('hidden');
    barEl.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-semibold text-forest-sage-dark flex items-center gap-1.5">
          <span>🎫</span>
          <span>當日其他憑證與住宿提示（${matched.length}）</span>
        </span>
        <button
          type="button"
          data-jump-vouchers="true"
          class="text-[11px] font-medium text-forest-sage-dark hover:text-ink underline underline-offset-2 transition-colors"
        >
          查看憑證夾 →
        </button>
      </div>
      <div class="flex flex-wrap gap-2">
        ${matched
          .map(
            (m) => `
            <div class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cream-50/95 border border-forest-sage/25 text-xs text-ink">
              <span>${m.icon}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-sage-soft text-forest-sage-dark font-medium">${escapeHtml(m.tag)}</span>
              ${m.time ? `<span class="font-mono text-[11px] text-forest-sage-dark font-semibold">${escapeHtml(m.time)}</span>` : ''}
              <span class="font-medium">${escapeHtml(m.label)}</span>
              ${
                m.ref
                  ? `<button type="button" data-copy-day-ref="${escapeHtml(m.ref)}" title="點擊複製訂位代號" class="ml-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-cream-200 hover:bg-forest-sage hover:text-white font-mono text-[11px] text-ink-muted transition-colors">
                      <span>${escapeHtml(m.ref)}</span>
                      <span class="text-[10px]">📋</span>
                    </button>`
                  : ''
              }
              ${
                m.hasQr
                  ? `<button type="button" data-open-inline-qr="${escapeHtml(m.voucherId)}" data-inline-qr-leg="${escapeHtml(m.leg || 'outbound')}" title="開啟高對比電子票券／QR Code" class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-forest-sage hover:bg-forest-sage-dark text-white font-medium text-[11px] transition-colors">
                      <span>🔍 QR</span>
                    </button>`
                  : ''
              }
            </div>
          `
          )
          .join('')}
      </div>
    `;
  }

  function renderItinerary() {
    window.TravelWeather?.refresh?.();
    const trip = getActiveTrip();
    const totalDays = getTripDays();
    const daySelectEl = document.getElementById('day-select-dropdown');
    const prevDayBtn = document.getElementById('btn-prev-day');
    const nextDayBtn = document.getElementById('btn-next-day');
    const timelineEl = document.getElementById('itinerary-timeline');

    const dayVouchers = getDayVoucherItems(trip, uiState.activeDay);

    // Populate Single-Row Day Dropdown & Prev/Next Stepper Buttons
    if (daySelectEl) {
      let optsHtml = '';
      for (let d = 1; d <= totalDays; d++) {
        const count = trip.itinerary.filter((s) => Number(s.day) === d).length;
        const dateLabel = getDateForDay(d);
        const label = `Day ${d}${dateLabel ? ` · ${dateLabel}` : ''}${count > 0 ? ` (${count})` : ''}`;
        optsHtml += `<option value="${d}" ${d === uiState.activeDay ? 'selected' : ''}>${escapeHtml(label)}</option>`;
      }
      daySelectEl.innerHTML = optsHtml;
      daySelectEl.value = String(uiState.activeDay);
    }
    if (prevDayBtn) prevDayBtn.disabled = uiState.activeDay <= 1;
    if (nextDayBtn) nextDayBtn.disabled = uiState.activeDay >= totalDays;

    // Heading (if present)
    const headingEl = document.getElementById('current-day-heading');
    if (headingEl) {
      const activeDateStr = getDateForDay(uiState.activeDay);
      headingEl.textContent = activeDateStr
        ? `Day ${uiState.activeDay}・${activeDateStr}`
        : `Day ${uiState.activeDay}`;
    }

    // Spots for current day sorted by manual order / time
    const spots = getSortedDaySpots(uiState.activeDay, trip);
    const { bySpotId: vouchersBySpotId, unmatched: unmatchedDayVouchers } = matchDayVouchersToSpots(spots, dayVouchers);
    renderDayVouchersBar(trip, uiState.activeDay, unmatchedDayVouchers);

    const completedCount = spots.filter((s) => Boolean(s.completed)).length;
    const remainingCount = spots.length - completedCount;
    const filterActive = uiState.itineraryFilter === 'incomplete';
    const countBtn = document.getElementById('current-day-count');
    if (countBtn) {
      if (spots.length === 0) {
        countBtn.textContent = '0 個行程';
        countBtn.setAttribute('aria-pressed', 'false');
        countBtn.title = '本日尚無行程';
        countBtn.className =
          'text-xs px-3 py-1 rounded-full bg-cream-200 text-ink-muted border border-transparent font-medium shrink-0';
      } else if (filterActive) {
        countBtn.textContent = `僅看未完成（剩 ${remainingCount} 項）✕`;
        countBtn.setAttribute('aria-pressed', 'true');
        countBtn.title = '目前僅顯示未完成行程，點擊恢復顯示全部';
        countBtn.className =
          'text-xs px-3 py-1 rounded-full bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/35 hover:bg-forest-sage hover:text-white transition-colors font-medium shrink-0 cursor-pointer';
      } else {
        countBtn.textContent = `已完成 ${completedCount} / ${spots.length} 個行程`;
        countBtn.setAttribute('aria-pressed', 'false');
        countBtn.title = '點擊切換：僅看未完成行程';
        countBtn.className =
          'text-xs px-3 py-1 rounded-full bg-cream-200 hover:bg-forest-sage-soft text-ink-muted hover:text-forest-sage-dark border border-transparent hover:border-forest-sage/25 transition-colors font-medium shrink-0 cursor-pointer';
      }
    }

    const overtimePill = document.getElementById('itinerary-day-overtime-pill');
    if (overtimePill) {
      let totalStayMins = 0;
      let latestEndMins = 0;
      for (const s of spots) {
        const dur = normalizeDurationMins(s.durationMins) || 0;
        totalStayMins += dur;
        const st = parseTimeToMinutes(s.time);
        if (st !== null) {
          latestEndMins = Math.max(latestEndMins, st + dur);
        }
      }
      const isOvertime = spots.length >= 3 && (latestEndMins >= 22 * 60 + 30 || totalStayMins >= 10 * 60);
      overtimePill.classList.toggle('hidden', !isOvertime);
      overtimePill.classList.toggle('inline-flex', isOvertime);
      if (isOvertime) {
        overtimePill.title =
          latestEndMins >= 22 * 60 + 30
            ? `當日最晚行程結束於 ${formatExactMinutesToTime(latestEndMins)}，建議適度精簡`
            : `當日已安排停留總時長達 ${Math.round((totalStayMins / 60) * 10) / 10} 小時，行程較滿`;
      }
    }

    if (spots.length === 0) {
      timelineEl.className = 'relative';
      timelineEl.innerHTML = `
        <div class="text-center py-12 px-4 rounded-2xl bg-cream-100/70 border border-dashed border-cream-300 space-y-3">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-forest-sage-soft flex items-center justify-center text-forest-sage-dark">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </div>
          <div>
            <p class="font-serif text-base text-ink font-medium">Day ${uiState.activeDay} 還沒有安排行程</p>
            <p class="text-xs text-ink-muted mt-1">點擊右上角「新增行程景點」，開始勾勒今天的旅行風景</p>
          </div>
        </div>
      `;
      return;
    }

    const displaySpots = filterActive ? spots.filter((s) => !s.completed) : spots;
    if (displaySpots.length === 0) {
      timelineEl.className = 'relative';
      timelineEl.innerHTML = `
        <div class="text-center py-10 px-4 rounded-2xl bg-forest-sage-soft/45 border border-dashed border-forest-sage/35 space-y-3">
          <div class="w-11 h-11 mx-auto rounded-2xl bg-forest-sage-soft flex items-center justify-center text-forest-sage-dark text-lg">✓</div>
          <div>
            <p class="font-serif text-base text-ink font-medium">Day ${uiState.activeDay} 的行程已全部完成</p>
            <p class="text-xs text-ink-muted mt-1">目前為「僅看未完成」檢視，共已完成 ${spots.length} 個行程</p>
          </div>
          <button
            type="button"
            data-reset-itinerary-filter
            class="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-medium bg-cream-50 hover:bg-forest-sage text-forest-sage-dark hover:text-white border border-forest-sage/30 transition-colors"
          >
            顯示全部行程
          </button>
        </div>
      `;
      return;
    }

    timelineEl.className = 'relative space-y-5 timeline-rail';
    timelineEl.innerHTML = displaySpots
      .map((spot, idx) => {
        const meta = getSpotCategoryMeta(spot.category);
        const isCompleted = Boolean(spot.completed);
        const needsLoc = spotNeedsLocation(spot);
        const isIntercityCard = isFlightOrIntercitySpot(spot);
        const showIntercityLocation =
          isIntercityCard && Boolean(spot.location) && !isLocationRedundantWithTitle(spot.name, spot.location);
        const prevSpot = idx > 0 ? displaySpots[idx - 1] : null;
        const hasTimeInversion = prevSpot && isTimeEarlier(spot.time, prevSpot.time);
        const explicitDurationMins = normalizeDurationMins(spot.durationMins);
        const curStartMins = parseTimeToMinutes(spot.time);
        const timeRangeLabel =
          explicitDurationMins && curStartMins !== null
            ? `${escapeHtml(spot.time)} - ${formatExactMinutesToTime(curStartMins + explicitDurationMins, true)}`
            : escapeHtml(spot.time || '--:--');
        const durationBadgeText = explicitDurationMins ? formatDurationBadgeText(explicitDurationMins) : '';
        let hasFixedConflict = false;
        if (prevSpot && spot.isFixed === true && curStartMins !== null) {
          const prevStart = parseTimeToMinutes(prevSpot.time);
          if (prevStart !== null) {
            const prevLeave = prevStart + (normalizeDurationMins(prevSpot.durationMins) || 0);
            const prevTravel = getConfiguredTravelMinutesBetween(prevSpot, spot, trip);
            if (prevLeave + prevTravel > curStartMins) {
              hasFixedConflict = true;
            }
          }
        }
        const nextSpot = displaySpots[idx + 1];
        const skipLeg = nextSpot ? shouldSkipIntracityLeg(spot, nextSpot) : true;
        const legBadgeHtml =
          nextSpot && needsLoc && spotNeedsLocation(nextSpot) && !skipLeg
            ? hasValidCoords(spot) && hasValidCoords(nextSpot)
              ? buildLegBadgeHtml(spot, nextSpot)
              : buildNoCoordTransitConnectorHtml(spot)
            : '';

        const safeSpotId = escapeHtml(spot.id);
        return `
          <article class="relative pl-9 sm:pl-12 group min-w-0 ${isPlanBSpot(spot) ? 'opacity-80' : ''}" data-spot-card="${safeSpotId}">
            <!-- Timeline Dot -->
            <div class="absolute left-[7px] sm:left-[11px] top-4 w-[18px] h-[18px] rounded-full ${isCompleted ? 'bg-forest-sage border-2 border-forest-sage text-white' : 'bg-cream-50 border-2 border-cream-300'} flex items-center justify-center z-10 transition-colors">
              ${isCompleted ? '<span class="text-[10px] font-bold leading-none">✓</span>' : `<span class="w-2.5 h-2.5 rounded-full ${meta.dot}"></span>`}
            </div>

            <!-- Card -->
            <div class="rounded-2xl ${isCompleted ? 'bg-forest-sage-soft/35 border-forest-sage/30' : 'bg-cream-100/65 hover:bg-cream-100 border-cream-300/80'} border p-3.5 sm:p-5 transition-all">
              <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 sm:gap-2">
                <div class="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    data-spot-drag-handle="${safeSpotId}"
                    title="按住拖曳調整當日順序"
                    aria-label="拖曳調整「${escapeHtml(spot.name)}」順序"
                    class="spot-drag-handle inline-flex items-center justify-center w-7 h-8 sm:w-6 sm:h-7 rounded-lg text-ink-light hover:text-forest-sage-dark hover:bg-forest-sage-soft/80 transition-colors shrink-0"
                  >
                    <svg class="w-3.5 h-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                      <circle cx="5.5" cy="3.5" r="1.2" />
                      <circle cx="10.5" cy="3.5" r="1.2" />
                      <circle cx="5.5" cy="8" r="1.2" />
                      <circle cx="10.5" cy="8" r="1.2" />
                      <circle cx="5.5" cy="12.5" r="1.2" />
                      <circle cx="10.5" cy="12.5" r="1.2" />
                    </svg>
                  </button>
                  <input
                    type="checkbox"
                    data-toggle-spot-completed="${safeSpotId}"
                    ${isCompleted ? 'checked' : ''}
                    title="${isCompleted ? '取消完成標記' : '標記為完成'}"
                    aria-label="標記「${escapeHtml(spot.name)}」為完成"
                    class="forest-checkbox shrink-0 cursor-pointer"
                  />
                  <span class="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-cream-50 border border-cream-300 ${isCompleted ? 'text-ink-muted' : 'text-ink'}">
                    ${timeRangeLabel}
                  </span>
                  ${
                    durationBadgeText
                      ? `<span class="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-forest-sage-soft/80 text-forest-sage-dark border border-forest-sage/25 font-medium">${isFlightOrTransitMoveCategory(spot.category) || isFlightOrIntercitySpot(spot) ? '✈️ 航程／移動 ' : '⏱️ '}${escapeHtml(durationBadgeText)}</span>`
                      : ''
                  }
                  ${
                    spot.isFixed === true
                      ? '<span class="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted border border-cream-300 font-medium" title="固定時間錨點：自動順推與排順路時不移動">🔒 固定</span>'
                      : ''
                  }
                  ${
                    hasFixedConflict
                      ? '<span class="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/30 font-medium" title="前一站離開加交通時間已晚於此固定行程開始時間">⚠️ 與前段時間重疊</span>'
                      : ''
                  }
                  <span class="text-[11px] font-medium px-2.5 py-0.5 rounded-full ${meta.bg} ${meta.text}">
                    ${escapeHtml(spot.category || '景點體驗')}${!needsLoc ? ' · 免定位' : ''}
                  </span>
                  ${
                    spot.mealType
                      ? `<span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/25">🍽️ ${escapeHtml(spot.mealType)}</span>`
                      : ''
                  }
                  <h3 class="font-serif text-base sm:text-lg font-semibold ${isCompleted ? 'line-through text-ink-muted' : 'text-ink'} transition-colors">
                    ${escapeHtml(spot.name)}
                  </h3>
                  ${
                    isCompleted
                      ? '<span class="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark font-medium">✓ 完成</span>'
                      : ''
                  }
                  ${
                    isPlanBSpot(spot)
                      ? '<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted border border-dashed border-ink-light font-medium" title="彈性備案：不計入主線路線優化與時間順推">🔄 備案 Plan B</span>'
                      : ''
                  }
                  ${buildBookingStatusBadgeHtml(spot.bookingStatus, spot.costSplitNote)}
                  ${
                    spot.parkingInfo
                      ? `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-slate-soft text-forest-slate-dark border border-forest-slate/25" title="停車資訊">🅿️ ${escapeHtml(spot.parkingInfo)}</span>`
                      : ''
                  }
                  ${
                    spot.tollInfo
                      ? `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-slate-soft text-forest-slate-dark border border-forest-slate/25" title="過路費／油費備忘">🛣️ ${escapeHtml(spot.tollInfo)}</span>`
                      : ''
                  }
                  ${
                    spot.cutoffAlert || spot.closingNote
                      ? `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/25" title="關門／截止提醒">⏳ ${escapeHtml(spot.cutoffAlert || spot.closingNote)}</span>`
                      : ''
                  }
                  ${
                    spot.alertNote
                      ? `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/30 font-medium" title="重點防踩雷提醒">※ ${escapeHtml(spot.alertNote)}</span>`
                      : ''
                  }
                  ${
                    hasTimeInversion
                      ? '<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/25" title="此景點時間早於上一個景點，僅提示不自動改動時間">⏰ 時間順序與排列不一致</span>'
                      : ''
                  }
                </div>

                <!-- Actions: Reorder Up/Down + Edit + Delete (Full-width touch-friendly row on mobile) -->
                <div class="flex items-center gap-1.5 sm:gap-0.5 pt-2 sm:pt-0 border-t border-cream-200/80 sm:border-t-0 shrink-0 sm:opacity-80 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    data-move-spot-up="${safeSpotId}"
                    title="上移"
                    ${idx === 0 ? 'disabled' : ''}
                    class="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center px-2 sm:px-1.5 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors disabled:opacity-30 disabled:pointer-events-none"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    data-move-spot-down="${safeSpotId}"
                    title="下移"
                    ${idx === displaySpots.length - 1 ? 'disabled' : ''}
                    class="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center px-2 sm:px-1.5 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors disabled:opacity-30 disabled:pointer-events-none"
                  >
                    ▼
                  </button>
                  ${
                    spot.refImageRef
                      ? `<button
                          type="button"
                          data-view-spot-ref="${safeSpotId}"
                          title="檢視景點參考圖／截圖"
                          class="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors text-sm sm:text-xs leading-none"
                        >
                          📷
                        </button>`
                      : ''
                  }
                  <button
                    type="button"
                    data-spot-expense="${safeSpotId}"
                    title="以此項目快速記帳"
                    class="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-ochre-dark hover:bg-forest-ochre-soft transition-colors text-sm sm:text-xs leading-none"
                  >
                    💰
                  </button>
                  <button
                    type="button"
                    data-edit-spot="${safeSpotId}"
                    title="編輯景點"
                    class="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-ink hover:bg-cream-200 transition-colors"
                  >
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    data-delete-spot="${safeSpotId}"
                    title="刪除景點"
                    class="ml-auto sm:ml-1 min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-forest-rose/30 sm:border-0 text-ink-muted hover:text-forest-rose-dark hover:bg-forest-rose-soft transition-colors"
                  >
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              </div>

              ${
                !needsLoc
                  ? spot.location
                    ? `<div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <div class="flex items-center gap-1.5 min-w-0">
                          <span class="text-[11px] shrink-0">📝</span>
                          <span class="truncate">${escapeHtml(spot.location)}</span>
                        </div>
                      </div>`
                    : ''
                  : isIntercityCard
                  ? showIntercityLocation
                    ? `<div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <div class="flex items-center gap-1.5 min-w-0">
                          <svg class="w-3.5 h-3.5 text-forest-slate-dark shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          <span class="truncate">${escapeHtml(spot.location)}</span>
                        </div>
                      </div>`
                    : ''
                  : spot.location
                  ? `<div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <div class="flex items-center gap-1.5 min-w-0">
                        <svg class="w-3.5 h-3.5 text-forest-slate-dark shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span class="truncate">${escapeHtml(spot.location)}</span>
                        ${
                          !hasValidCoords(spot)
                            ? '<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-ochre-soft text-forest-ochre-dark shrink-0" title="此景點尚無經緯度，可至「地圖與靈感探索」點「補齊座標」">⚠️ 未定位</span>'
                            : ''
                        }
                      </div>
                      ${buildDualMapButtonsHtml(`${spot.name} ${spot.location}`, {
                        name: spot.name,
                        location: spot.location,
                        lat: spot.lat,
                        lon: spot.lon,
                      })}
                    </div>`
                  : `<div class="mt-2.5 flex flex-wrap items-center ${hasValidCoords(spot) ? 'justify-end' : 'justify-between'} gap-2">
                      ${
                        !hasValidCoords(spot)
                          ? '<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-ochre-soft text-forest-ochre-dark" title="此景點尚無經緯度，可至「地圖與靈感探索」點「補齊座標」">⚠️ 未定位</span>'
                          : ''
                      }
                      ${buildDualMapButtonsHtml(spot.name, {
                        name: spot.name,
                        location: spot.location,
                        lat: spot.lat,
                        lon: spot.lon,
                      })}
                    </div>`
              }

              ${buildInlineVoucherCapsulesHtml(vouchersBySpotId.get(spot.id))}
              ${
                spot.actualMeal
                  ? `<div class="mt-2.5 px-3 py-2 rounded-xl bg-forest-sage-soft/75 border border-forest-sage/30 text-xs text-ink flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="font-semibold text-forest-sage-dark">✅ 實際用餐：</span>
                        <span class="font-medium">${escapeHtml(spot.actualMeal)}</span>
                        <span class="text-[11px] text-ink-muted ml-1.5">（原預計：${escapeHtml(spot.name)}）</span>
                      </div>
                      <button
                        type="button"
                        data-spot-expense="${safeSpotId}"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-cream-50 hover:bg-forest-ochre hover:text-white text-forest-ochre-dark border border-forest-ochre/30 transition-colors shrink-0"
                      >
                        💰 以實際餐點記帳
                      </button>
                    </div>`
                  : ''
              }
              ${
                spot.planB
                  ? `<div class="mt-2.5 px-3 py-2 rounded-xl bg-forest-slate-soft/65 border border-forest-slate/20 text-xs text-ink">
                      <span class="font-semibold text-forest-slate-dark">🔀 備選方案：</span>
                      <span>${escapeHtml(spot.planB)}</span>
                    </div>`
                  : ''
              }
              ${
                spot.notes
                  ? `<div class="mt-3 pl-3 border-l-2 border-forest-rose/60 text-xs sm:text-sm text-ink/85 leading-relaxed whitespace-pre-line">
                      ${escapeHtml(spot.notes)}
                    </div>`
                  : ''
              }
            </div>
          </article>
          ${legBadgeHtml}
        `;
      })
      .join('');
  }

  // -------------------- B. PACKING LIST --------------------
  function renderPacking() {
    const trip = getActiveTrip();
    updateSmartPackingContextText();
    const total = trip.packing.length;
    const done = trip.packing.filter((i) => i.checked).length;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);

    document.getElementById('packing-progress-text').textContent = `${pct}%`;
    document.getElementById('packing-count-text').textContent = `${done} / ${total} 項已完成`;
    document.getElementById('packing-progress-bar').style.width = `${pct}%`;

    const encouragement = document.getElementById('packing-encouragement');
    if (total === 0) {
      encouragement.textContent = '建立您的專屬行李清單，出發前不再手忙腳亂';
    } else if (pct === 100) {
      encouragement.textContent = '萬事俱備！帶著好心情準備出發吧 ✦';
    } else if (pct >= 60) {
      encouragement.textContent = '進度很棒，再檢查最後幾樣就大功告成囉';
    } else {
      encouragement.textContent = '逐項確認，讓出發更從容優雅';
    }

    // Filter pills
    const filterOptions = ['全部', ...PACKING_CATEGORIES];
    document.getElementById('packing-filter-pills').innerHTML = filterOptions
      .map((cat) => {
        const active = uiState.packingFilter === cat;
        return `
          <button
            type="button"
            data-packing-filter="${cat}"
            class="px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-forest-sage text-white'
                : 'bg-cream-50 text-ink-muted border border-cream-300 hover:bg-cream-200'
            }"
          >
            ${cat}
          </button>
        `;
      })
      .join('');

    // Group items by category
    const container = document.getElementById('packing-list-container');
    const filtered =
      uiState.packingFilter === '全部'
        ? trip.packing
        : trip.packing.filter((i) => i.category === uiState.packingFilter);

    if (filtered.length === 0) {
      container.className = 'grid grid-cols-1';
      container.innerHTML = `
        <div class="bg-cream-50 rounded-3xl border border-dashed border-cream-300 p-10 text-center text-sm text-ink-muted">
          目前此分類沒有行李項目，試著在上方新增一項吧！
        </div>
      `;
      return;
    }

    const categoriesToShow =
      uiState.packingFilter === '全部'
        ? PACKING_CATEGORIES.filter((cat) => filtered.some((i) => i.category === cat))
        : [uiState.packingFilter];

    container.className = 'grid grid-cols-1 md:grid-cols-2 gap-4';
    container.innerHTML = categoriesToShow
      .map((cat) => {
        const items = filtered.filter((i) => i.category === cat);
        const catDone = items.filter((i) => i.checked).length;

        return `
          <div class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card p-5 flex flex-col">
            <div class="flex items-center justify-between pb-3 mb-3 border-b border-cream-200">
              <h3 class="font-serif text-base font-semibold text-ink">${escapeHtml(cat)}</h3>
              <span class="text-xs px-2.5 py-0.5 rounded-full bg-cream-200 text-ink-muted">
                ${catDone} / ${items.length}
              </span>
            </div>

            <ul class="space-y-2.5 flex-1">
              ${items
                .map(
                  (item) => `
                  <li class="flex items-center justify-between gap-2.5 group py-1">
                    <label class="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        data-toggle-pack="${escapeHtml(item.id)}"
                        class="forest-checkbox"
                        ${item.checked ? 'checked' : ''}
                      />
                      <span class="text-sm truncate transition-colors ${
                        item.checked ? 'line-through text-ink-light' : 'text-ink'
                      }">
                        ${escapeHtml(item.name)}
                      </span>
                      ${
                        Number(item.qty) > 1
                          ? `<span class="text-[11px] px-1.5 py-0.5 rounded-md bg-cream-200 text-ink-muted shrink-0">×${escapeHtml(item.qty)}</span>`
                          : ''
                      }
                    </label>
                    <button
                      type="button"
                      data-delete-pack="${escapeHtml(item.id)}"
                      title="刪除項目"
                      class="p-1 rounded-lg text-ink-light hover:text-forest-rose-dark hover:bg-forest-rose-soft sm:opacity-0 sm:group-hover:opacity-100 transition-all"
                    >
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </li>
                `
                )
                .join('')}
            </ul>
          </div>
        `;
      })
      .join('');
  }

  // -------------------- B2. SMART PACKING LIST GENERATOR --------------------
  function summarizeTripWeatherForPacking(trip) {
    const totalDays = getTripDays();
    const tempsMin = [];
    const tempsMax = [];
    let hasRain = false;
    let hasSnow = false;

    for (let d = 1; d <= totalDays; d++) {
      const w = window.TravelWeather?.getWeatherForDay?.(trip, d);
      if (!w) continue;
      if (Number.isFinite(Number(w.tMin))) tempsMin.push(Number(w.tMin));
      if (Number.isFinite(Number(w.tMax))) tempsMax.push(Number(w.tMax));
      const code = Number(w.code);
      if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) hasRain = true;
      if ((code >= 71 && code <= 77) || code === 85 || code === 86) hasSnow = true;
      if (typeof w.precipProb === 'number' && w.precipProb >= 40) hasRain = true;
    }

    const minTemp = tempsMin.length > 0 ? Math.min(...tempsMin) : null;
    const maxTemp = tempsMax.length > 0 ? Math.max(...tempsMax) : null;
    const tempSwing = minTemp !== null && maxTemp !== null ? maxTemp - minTemp : 0;

    return {
      hasData: minTemp !== null && maxTemp !== null,
      minTemp,
      maxTemp,
      isCold: minTemp !== null && minTemp < 15,
      isHot: maxTemp !== null && maxTemp >= 28,
      isRainy: hasRain || hasSnow,
      isSnowy: hasSnow,
      isLargeSwing: tempSwing >= 10,
    };
  }

  function updateSmartPackingContextText() {
    const ctxEl = document.getElementById('packing-smart-context');
    if (!ctxEl) return;
    const trip = getActiveTrip();
    const days = getTripDays();
    const nights = Math.max(days - 1, 0);
    const dest = [trip.destinationCity, trip.country].filter(Boolean).join(' · ') || '目前旅程';
    const w = summarizeTripWeatherForPacking(trip);

    const weatherDesc = w.hasData
      ? `預計 ${w.minTemp}°C～${w.maxTemp}°C${w.isRainy ? '・有降雨機會' : ''}${w.isCold ? '・偏冷' : w.isHot ? '・炎熱' : ''}`
      : '尚未取得天氣預報（將依天數與地點生成基礎建議）';

    ctxEl.textContent = `依據「${dest}・${days} 天 ${nights} 夜・${weatherDesc}」生成參考清單`;
  }

  function buildSmartPackingSuggestions(trip, options = {}) {
    const days = getTripDays();
    const w = summarizeTripWeatherForPacking(trip);
    const destText = `${trip.destinationCity || ''} ${trip.country || ''} ${trip.title || ''}`;
    const isOutbound = Boolean(trip.country && !/澳門|澳门/.test(trip.country));
    const underwearQty = days > 6 ? 6 : Math.min(days + 1, 7);
    const topQty = days <= 3 ? days : Math.min(Math.max(days - 1, 3), 6);

    const items = [];
    const add = (category, name, qty = 1) => {
      if (!items.some((x) => x.name === name)) {
        items.push({ category, name, qty });
      }
    };

    // 1. 證件與錢包
    const tComp = normalizeTripTravelers(trip);
    add('證件與錢包', isOutbound ? '護照／通行證及簽證' : '身份證件', 1);
    if (tComp.students > 0 || tComp.children > 0) {
      add('證件與錢包', '學生證／兒童護照正本（青少年交通卡與優惠購票用）', 1);
    }
    add('證件與錢包', '當地現金與信用卡', 1);
    add('證件與錢包', '旅遊保險與憑證備份', 1);

    // 2. 衣物穿搭（依天數與天氣）
    add('衣物穿搭', '替換上衣', topQty);
    add('衣物穿搭', '下著（長褲／裙裝）', Math.min(Math.max(Math.ceil(days / 2), 2), 4));
    add('衣物穿搭', '內衣褲與襪子', underwearQty);
    add('衣物穿搭', '睡衣', 1);
    add('衣物穿搭', '好走的休閒鞋', 1);

    if (w.isCold) {
      add('衣物穿搭', '保暖外套／羽絨衣', 1);
      add('衣物穿搭', '針織／發熱內搭', Math.min(days, 3));
      add('衣物穿搭', '圍巾／手套', 1);
    } else if (w.isHot) {
      add('衣物穿搭', '透氣短袖／輕薄衣物', topQty);
      add('衣物穿搭', '遮陽帽與墨鏡', 1);
    }
    if (w.isLargeSwing || (!w.isCold && !w.isHot)) {
      add('衣物穿搭', '薄外套（防溫差／冷氣）', 1);
    }
    if (w.isRainy) {
      add('衣物穿搭', '防潑水外套／替換鞋襪', 1);
    }
    if (options.beach || /沖繩|冲绳|峇里|三亞|三亚|布吉|普吉|夏威夷|海島|海岛/.test(destText)) {
      add('衣物穿搭', '泳衣與沙灘拖鞋', 1);
    }

    // 3. 電子產品
    add('電子產品', '手機與充電線', 1);
    add('電子產品', '行動電源', 1);
    if (options.adapter || isOutbound) {
      add('電子產品', '萬用轉接插頭', 1);
      add('電子產品', '漫遊／eSIM／當地網卡', 1);
    }

    // 4. 日用盥洗
    add('日用盥洗', '個人盥洗與保養分裝組', 1);
    add('日用盥洗', '面紙與濕紙巾', 1);
    if (w.isCold) {
      add('日用盥洗', '護唇膏與保濕乳液', 1);
    }
    if (w.isHot || options.beach) {
      add('日用盥洗', '防曬乳', 1);
    }

    // 5. 其他
    add('其他', '常備藥品與 OK 繃', 1);
    if (w.isRainy) {
      add('其他', '摺疊傘／輕便雨衣', 1);
    }
    if (days >= 4) {
      add('其他', '衣物收納袋與髒衣袋', 1);
      add('其他', '小包裝洗衣精／洗衣紙', 1);
    }
    if (options.hike || /山|健行|郊外|國家公園|国家公园|富士山|阿爾卑斯/.test(destText)) {
      add('其他', '防蚊液與輕便後背包', 1);
    }
    if (options.beach) {
      add('其他', '防水手機袋', 1);
    }

    return items;
  }

  function applySmartPackingList(mode = 'merge') {
    const trip = getActiveTrip();
    const options = {
      beach: Boolean(document.getElementById('smart-pack-opt-beach')?.checked),
      hike: Boolean(document.getElementById('smart-pack-opt-hike')?.checked),
      adapter: Boolean(document.getElementById('smart-pack-opt-adapter')?.checked),
    };
    const suggestions = buildSmartPackingSuggestions(trip, options);

    if (mode === 'replace') {
      trip.packing = suggestions.map((s) => ({
        id: uid('pack'),
        name: s.name,
        category: s.category,
        qty: s.qty,
        checked: false,
      }));
      saveState();
      renderPacking();
      showToast(`✨ 已重新生成 ${trip.packing.length} 項行李參考清單`, 'success');
      return;
    }

    // Smart merge: preserve existing items & checked state, only add missing suggestions
    const existingNames = new Set((trip.packing || []).map((i) => String(i.name || '').trim()));
    let added = 0;
    for (const s of suggestions) {
      if (!existingNames.has(s.name)) {
        trip.packing.push({
          id: uid('pack'),
          name: s.name,
          category: s.category,
          qty: s.qty,
          checked: false,
        });
        existingNames.add(s.name);
        added++;
      }
    }
    saveState();
    renderPacking();
    showToast(
      added > 0 ? `✨ 已智慧補齊 ${added} 項行李建議（保留您原本的進度）` : '目前清單已涵蓋所有建議項目！',
      'success'
    );
  }

  // -------------------- C. EXPENSES & CURRENCY CONVERTER --------------------
  function updateQuickConvertDisplay() {
    const input = document.getElementById('quick-convert-input');
    const output = document.getElementById('quick-convert-output');
    if (!input || !output) return;
    const val = Number(input.value) || 0;
    const converted = val * getExchangeRate();
    output.textContent = formatMoney(converted, getHomeCurrency());
  }

  function updateExpenseFormPreview() {
    const previewEl = document.getElementById('expense-conversion-preview');
    const amtInput = document.getElementById('expense-amount');
    const curSelect = document.getElementById('expense-currency');
    const curBadge = document.getElementById('expense-amount-currency-badge');
    if (!amtInput || !curSelect) return;

    const cur = CURRENCIES[curSelect.value] ? curSelect.value : getLocalCurrency();
    if (curBadge && CURRENCIES[cur]) {
      curBadge.textContent = cur;
    }

    if (!previewEl) return;
    const amt = Number(amtInput.value) || 0;

    const home = getHomeCurrency();
    if (amt > 0 && cur !== home) {
      const convertedHome = amt * getRateToHome(cur);
      previewEl.textContent = `約 ${formatCurrency(convertedHome)}`;
      previewEl.classList.remove('hidden');
    } else {
      previewEl.classList.add('hidden');
    }
  }

  function renderCurrencyControls() {
    const trip = getActiveTrip();
    const home = getHomeCurrency();
    const local = getLocalCurrency();
    const rate = getExchangeRate();

    const homeSel = document.getElementById('trip-home-currency');
    const localSel = document.getElementById('trip-local-currency');
    const rateInput = document.getElementById('trip-exchange-rate');
    const pairLabel = document.getElementById('rate-label-pair');
    const summaryText = document.getElementById('rate-summary-text');
    const budgetLabel = document.getElementById('trip-budget-label');
    const statusEl = document.getElementById('rate-sync-status');
    const resetRateBtn = document.getElementById('btn-reset-rate');
    const toggleCurrencyBody = document.getElementById('currency-bar-body');
    const toggleCurrencyLabel = document.getElementById('btn-toggle-currency-bar-label');
    const isSameCurrency = home === local;

    if (homeSel) homeSel.value = home;
    if (localSel) localSel.value = local;
    if (rateInput && document.activeElement !== rateInput) {
      rateInput.value = rate;
    }
    if (pairLabel) pairLabel.textContent = `1 ${local} = ? ${home}`;
    if (summaryText) {
      summaryText.textContent = isSameCurrency
        ? `幣別：${home} ${CURRENCIES[home]?.name || ''}`
        : `1 ${local} ≈ ${rate} ${home}`;
    }
    if (budgetLabel) budgetLabel.textContent = '旅費預算';
    if (resetRateBtn) {
      resetRateBtn.classList.toggle('hidden', isSameCurrency);
    }
    if (toggleCurrencyLabel && toggleCurrencyBody?.classList.contains('hidden')) {
      toggleCurrencyLabel.textContent = isSameCurrency ? '切換外幣／匯率 ▾' : '調整與試算 ▾';
    }

    if (statusEl) {
      if (isSameCurrency) {
        statusEl.textContent = '';
        statusEl.classList.add('hidden');
      } else {
        statusEl.classList.remove('hidden');
        if (trip.rateSource === 'live' && trip.rateUpdatedAt) {
          statusEl.textContent = `✓ 已同步即時匯率（${trip.rateUpdatedAt}）`;
          statusEl.className = 'text-[11px] font-medium text-forest-sage-dark';
        } else if (trip.rateSource === 'cache' && trip.rateUpdatedAt) {
          statusEl.textContent = `📦 快取匯率（${trip.rateUpdatedAt}）`;
          statusEl.className = 'text-[11px] font-medium text-forest-slate-dark';
        } else if (trip.rateSource === 'manual') {
          statusEl.textContent = '✎ 已手動微調匯率';
          statusEl.className = 'text-[11px] font-medium text-forest-ochre-dark';
        } else {
          statusEl.textContent = '點擊更新同步即時匯率';
          statusEl.className = 'text-[11px] font-medium text-ink-light';
        }
      }
    }

    // Sync expense form currency selector: auto-default to active trip's defaultCurrency on trip/currency change,
    // while keeping all currencies available for single-expense manual override without touching historical records
    const expCurSel = document.getElementById('expense-currency');
    if (expCurSel) {
      const prevVal = expCurSel.value;
      const tripChanged = uiState.lastExpenseCurrencyTripId !== trip.id;
      const defaultCurChanged = uiState.lastExpenseDefaultCurrency !== local;

      const options = [];
      const addedCodes = new Set();
      const pushOpt = (code, suffix = '') => {
        if (!CURRENCIES[code] || addedCodes.has(code)) return;
        addedCodes.add(code);
        options.push({
          code,
          label: `${code} ${CURRENCIES[code].name}${suffix}`,
        });
      };

      if (local !== home) {
        pushOpt(local, ' · 當地');
      }
      pushOpt(home, '');
      Object.keys(CURRENCIES).forEach((code) => pushOpt(code, ''));

      expCurSel.innerHTML = options
        .map((opt) => `<option value="${opt.code}">${opt.label}</option>`)
        .join('');

      const preferredDefault = local !== home ? local : home;
      if (tripChanged || defaultCurChanged || !prevVal || !addedCodes.has(prevVal)) {
        expCurSel.value = preferredDefault;
        uiState.lastExpenseCurrencyTripId = trip.id;
        uiState.lastExpenseDefaultCurrency = local;
      } else {
        expCurSel.value = prevVal;
      }
    }

    updateQuickConvertDisplay();
    updateExpenseFormPreview();
  }

  function renderExpenses() {
    renderCurrencyControls();

    const trip = getActiveTrip();
    const home = getHomeCurrency();
    const homeName = CURRENCIES[home]?.name || home;
    const local = getLocalCurrency();
    const totalHome = trip.expenses.reduce((sum, e) => sum + getExpenseInHomeCurrency(e), 0);
    const budget = Number(trip.budget) || 0;

    // Group expenses strictly by their recorded currency (never mix MOP/HKD raw numbers into local currency!)
    const byCurrency = new Map();
    for (const item of trip.expenses) {
      const code = CURRENCIES[item.currency] ? item.currency : local;
      const amt = Number(item.amount) || 0;
      const prev = byCurrency.get(code) || { raw: 0, homeVal: 0 };
      prev.raw += amt;
      prev.homeVal += getExpenseInHomeCurrency(item);
      byCurrency.set(code, prev);
    }

    const localEntry = byCurrency.get(local) || { raw: 0, homeVal: 0 };
    const primaryLabelEl = document.getElementById('expense-local-primary-label');
    const primaryTotalEl = document.getElementById('expense-local-primary-total');
    const localMopSubEl = document.getElementById('expense-local-mop-sub');
    const otherBoxEl = document.getElementById('expense-other-currencies-box');
    const subtotalsEl = document.getElementById('expense-currency-subtotals');
    const finalTotalBoxEl = document.getElementById('expense-final-total-box');
    const finalTotalLabelEl = document.getElementById('expense-final-total-label');

    // Section 2: Other currencies / pre-trip bookings (home currency, MOP, HKD, etc., kept separate from local currency sum)
    const otherCodes = Array.from(byCurrency.keys())
      .filter((c) => c !== local)
      .sort((a, b) => {
        if (a === home) return -1;
        if (b === home) return 1;
        if (a === 'MOP') return -1;
        if (b === 'MOP') return 1;
        if (a === 'HKD') return -1;
        if (b === 'HKD') return 1;
        return a.localeCompare(b);
      });

    // 同幣別且無混用其他外幣時，隱藏重複的綠色折合方塊，只保留單一清晰的總支出顯示
    const isSameCurrencySingle = local === home && otherCodes.length === 0;

    if (primaryLabelEl) {
      primaryLabelEl.textContent = isSameCurrencySingle
        ? '旅程總支出'
        : `當地貨幣支出小計（${CURRENCIES[local]?.name || local}）`;
    }
    if (primaryTotalEl) {
      primaryTotalEl.textContent =
        local === 'MOP' ? formatMopShort(localEntry.raw) : formatMoney(localEntry.raw, local);
    }
    if (localMopSubEl) {
      if (isSameCurrencySingle) {
        localMopSubEl.classList.add('hidden');
      } else {
        localMopSubEl.classList.remove('hidden');
        localMopSubEl.textContent =
          local === home ? `${homeName}原幣小計` : `折合約 ${formatShortAmount(localEntry.homeVal, home)}`;
      }
    }
    if (finalTotalBoxEl) {
      finalTotalBoxEl.classList.toggle('hidden', isSameCurrencySingle);
    }
    if (finalTotalLabelEl) {
      finalTotalLabelEl.textContent = `旅程總支出（折合${homeName}）`;
    }

    if (otherBoxEl && subtotalsEl) {
      if (otherCodes.length > 0) {
        subtotalsEl.innerHTML = otherCodes
          .map((code) => {
            const entry = byCurrency.get(code);
            const curName = CURRENCIES[code]?.name || code;
            if (code === home) {
              return `
                <div class="flex items-center justify-between gap-2">
                  <span class="text-ink-muted">${escapeHtml(code)} ${escapeHtml(curName)}（原幣）</span>
                  <span class="num-display font-semibold text-ink whitespace-nowrap">${escapeHtml(formatShortAmount(entry.raw, home))}</span>
                </div>
              `;
            }
            return `
              <div class="flex items-center justify-between gap-2">
                <span class="text-ink-muted">${escapeHtml(code)} ${escapeHtml(curName)}</span>
                <span class="num-display text-ink text-right whitespace-nowrap">
                  <span class="font-semibold">${escapeHtml(formatMoney(entry.raw, code))}</span>
                  <span class="text-[11px] text-ink-muted ml-1">（折合約 ${escapeHtml(formatShortAmount(entry.homeVal, home))}）</span>
                </span>
              </div>
            `;
          })
          .join('');
        otherBoxEl.classList.remove('hidden');
      } else {
        otherBoxEl.classList.add('hidden');
        subtotalsEl.innerHTML = '';
      }
    }

    // Section 3: Final Trip Total in Home Currency
    document.getElementById('expense-total-display').textContent = formatShortAmount(totalHome, home);
    document.getElementById('expense-count-badge').textContent = `共 ${trip.expenses.length} 筆紀錄`;

    const travelers = normalizeTripTravelers(trip);
    const perPersonEl = document.getElementById('expense-per-person-badge');
    if (perPersonEl) {
      if (travelers.total > 1 && totalHome > 0) {
        perPersonEl.textContent = `· 人均約 ${formatShortAmount(totalHome / travelers.total, home)} / 人`;
        perPersonEl.classList.remove('hidden');
      } else {
        perPersonEl.classList.add('hidden');
      }
    }
    const calcWrap = document.getElementById('expense-traveler-calc-wrap');
    if (calcWrap) {
      calcWrap.classList.toggle('hidden', travelers.total <= 1);
      if (travelers.total > 1) {
        const stuTags = (travelers.studentAges || []).map(formatTravelerAgeTag).filter(Boolean);
        const chiTags = (travelers.childAges || []).map(formatTravelerAgeTag).filter(Boolean);
        const allAgeTags = [...stuTags, ...chiTags];
        const sumEl = document.getElementById('expense-fare-calc-summary');
        if (sumEl) {
          sumEl.textContent = allAgeTags.length
            ? `(${formatTravelersSummary(travelers)} · ${allAgeTags.join(', ')})`
            : `(${formatTravelersSummary(travelers)})`;
        }
        updateExpenseFareCalcPreview();
      }
    }

    const localEqEl = document.getElementById('expense-local-equivalent');
    if (localEqEl) {
      if (local !== home) {
        localEqEl.textContent = `匯率 1 ${local} = ${getExchangeRate()} ${home}`;
      } else {
        localEqEl.textContent = '包含所有外幣折算合計';
      }
    }

    const budgetInput = document.getElementById('trip-budget-input');
    if (document.activeElement !== budgetInput) {
      budgetInput.value = budget > 0 ? budget : '';
    }

    const bar = document.getElementById('budget-progress-bar');
    const remainingText = document.getElementById('budget-remaining-text');
    const statusLabel = document.getElementById('budget-status-label');

    if (budget > 0) {
      const ratio = Math.min(Math.round((totalHome / budget) * 100), 100);
      const diff = budget - totalHome;
      bar.style.width = `${ratio}%`;
      if (diff >= 0) {
        bar.className = 'h-full rounded-full bg-forest-sage transition-all duration-500';
        statusLabel.textContent = `已使用預算 ${Math.round((totalHome / budget) * 100)}%`;
        remainingText.textContent = `尚餘 ${formatShortAmount(diff, home)}`;
        remainingText.className = 'num-display font-medium text-forest-sage-dark whitespace-nowrap';
      } else {
        bar.className = 'h-full rounded-full bg-forest-rose transition-all duration-500';
        statusLabel.textContent = '已超出預算';
        remainingText.textContent = `超支 ${formatShortAmount(Math.abs(diff), home)}`;
        remainingText.className = 'num-display font-medium text-forest-rose-dark whitespace-nowrap';
      }
    } else {
      bar.style.width = '0%';
      statusLabel.textContent = '尚未設定預算';
      remainingText.textContent = '可於右上方設定預算上限';
      remainingText.className = 'text-ink-light';
    }

    // Category Breakdown: Default to Local Currency (never mixing other currencies' raw numbers),
    // with 1-click toggle to All-in-Home view
    const modeToggle = document.getElementById('expense-breakdown-mode-toggle');
    const btnLocal = document.getElementById('btn-breakdown-local');
    const btnMop = document.getElementById('btn-breakdown-mop');
    const hintEl = document.getElementById('expense-breakdown-hint');
    const unitBadgeEl = document.getElementById('expense-breakdown-unit-badge');
    const effectiveMode = local === home ? 'mop' : uiState.expenseBreakdownMode;
    const displayUnitCode = effectiveMode === 'local' ? local : home;

    if (unitBadgeEl) {
      unitBadgeEl.textContent = `單位：${displayUnitCode}`;
    }
    if (modeToggle) {
      modeToggle.classList.toggle('hidden', local === home);
    }
    if (btnLocal && btnMop) {
      btnLocal.textContent = `當地 (${local})`;
      btnMop.textContent = `全幣別折合 ${home}`;
      const isLocalMode = effectiveMode === 'local';
      btnLocal.className = isLocalMode
        ? 'px-2.5 py-1 rounded-lg font-medium transition-colors bg-cream-50 text-ink shadow-xs'
        : 'px-2.5 py-1 rounded-lg font-medium transition-colors text-ink-muted hover:text-ink';
      btnMop.className = !isLocalMode
        ? 'px-2.5 py-1 rounded-lg font-medium transition-colors bg-cream-50 text-ink shadow-xs'
        : 'px-2.5 py-1 rounded-lg font-medium transition-colors text-ink-muted hover:text-ink';
    }
    if (hintEl) {
      if (local === home && otherCodes.length === 0) {
        hintEl.classList.add('hidden');
      } else if (effectiveMode === 'local' && otherCodes.length > 0) {
        hintEl.textContent = `不含 ${otherCodes.join(' / ')} 原幣，可切換「全幣別折合 ${home}」檢視全額`;
        hintEl.classList.remove('hidden');
      } else if (effectiveMode === 'mop' && (local !== home || otherCodes.length > 0)) {
        hintEl.textContent = `已將所有幣別依匯率折算為${homeName}統計`;
        hintEl.classList.remove('hidden');
      } else {
        hintEl.classList.add('hidden');
      }
    }

    const breakdownEl = document.getElementById('expense-category-breakdown');
    const categories = Object.keys(EXPENSE_CATEGORIES);
    breakdownEl.innerHTML = categories
      .map((cat) => {
        const meta = EXPENSE_CATEGORIES[cat];
        let amountDisplay = '';
        let pct = 0;

        if (effectiveMode === 'local') {
          const sumLocal = trip.expenses
            .filter((e) => e.category === cat && (CURRENCIES[e.currency] ? e.currency : local) === local)
            .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
          pct = localEntry.raw > 0 ? Math.round((sumLocal / localEntry.raw) * 100) : 0;
          amountDisplay = formatShortAmount(sumLocal, local);
        } else {
          const sumHome = trip.expenses
            .filter((e) => e.category === cat)
            .reduce((acc, e) => acc + getExpenseInHomeCurrency(e), 0);
          pct = totalHome > 0 ? Math.round((sumHome / totalHome) * 100) : 0;
          amountDisplay = formatShortAmount(sumHome, home);
        }

        return `
          <div class="rounded-2xl p-3 bg-cream-100/80 border border-cream-200 flex flex-col justify-between">
            <div class="flex items-center justify-between gap-1">
              <span class="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <span class="w-2 h-2 rounded-full ${meta.color}"></span>
                ${cat}
              </span>
              <span class="text-[11px] text-ink-light">${pct}%</span>
            </div>
            <div class="font-serif text-sm sm:text-base font-semibold text-ink mt-1.5">
              ${escapeHtml(amountDisplay)}
            </div>
          </div>
        `;
      })
      .join('');

    // Filter Pills
    const filterOptions = ['全部', ...categories];
    document.getElementById('expense-filter-pills').innerHTML = filterOptions
      .map((cat) => {
        const active = uiState.expenseFilter === cat;
        return `
          <button
            type="button"
            data-expense-filter="${cat}"
            class="px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-forest-sage text-white'
                : 'bg-cream-100 text-ink-muted border border-cream-300 hover:bg-cream-200'
            }"
          >
            ${cat}
          </button>
        `;
      })
      .join('');

    // Expense List
    const listEl = document.getElementById('expense-list-container');
    const filtered = (
      uiState.expenseFilter === '全部'
        ? trip.expenses
        : trip.expenses.filter((e) => e.category === uiState.expenseFilter)
    )
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="py-10 text-center text-sm text-ink-muted">
          尚無旅費紀錄，開始記下旅途中的每一筆小確幸吧！
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const meta = EXPENSE_CATEGORIES[item.category] || EXPENSE_CATEGORIES['其他'];
        const itemCur = CURRENCIES[item.currency] ? item.currency : local;
        const convertedHome = getExpenseInHomeCurrency(item);
        const isNotHome = itemCur !== home;

        return `
          <div class="py-3.5 flex items-center justify-between gap-3 group">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-2.5 h-2.5 rounded-full ${meta.color} shrink-0"></span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-medium text-ink truncate">${escapeHtml(item.title)}</span>
                  <span class="text-[11px] px-2 py-0.5 rounded-full ${meta.soft} ${meta.text}">
                    ${escapeHtml(item.category)}
                  </span>
                </div>
                <div class="text-xs text-ink-light mt-0.5 flex items-center gap-2">
                  <span>${escapeHtml(item.date || '')}</span>
                  <span>·</span>
                  <span>${escapeHtml(item.method || '現金')}</span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <div class="text-right">
                <div class="num-display text-base sm:text-lg font-bold text-ink leading-tight whitespace-nowrap">
                  ${escapeHtml(itemCur === 'MOP' ? formatMopShort(item.amount) : formatMoney(item.amount, itemCur))}
                  ${
                    isNotHome
                      ? `<span class="text-[10px] font-medium text-ink-light ml-0.5">${escapeHtml(itemCur)}</span>`
                      : ''
                  }
                </div>
                ${
                  isNotHome
                    ? `<div class="num-display text-[11px] text-ink-muted mt-0.5 whitespace-nowrap">折合約 ${escapeHtml(formatShortAmount(convertedHome, home))}</div>`
                    : `<div class="text-[10px] text-ink-light mt-0.5">${escapeHtml(homeName)}結算</div>`
                }
              </div>
              <div class="flex items-center gap-0.5 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  data-edit-expense="${escapeHtml(item.id)}"
                  title="編輯紀錄"
                  class="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-cream-200 transition-colors"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                <button
                  type="button"
                  data-delete-expense="${escapeHtml(item.id)}"
                  title="刪除紀錄"
                  class="p-1.5 rounded-lg text-ink-muted hover:text-forest-rose-dark hover:bg-forest-rose-soft transition-colors"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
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

  // ==================== MODAL: SPOT ADD / EDIT & GLOBAL CUSTOM CATEGORIES ====================
  let editingCustomCategoryName = null;
  let lastValidSpotCategory = '景點體驗';

  function populateSpotCategorySelect(selectedValue = '景點體驗') {
    const selectEl = document.getElementById('spot-category');
    if (!selectEl) return;

    const customList = loadCustomSpotCategories();
    const allKnown = [...DEFAULT_SPOT_CATEGORY_NAMES, ...customList];
    const targetVal =
      selectedValue && selectedValue !== ADD_CUSTOM_CATEGORY_SENTINEL ? String(selectedValue).trim() : '景點體驗';

    let html = DEFAULT_SPOT_CATEGORY_NAMES.map(
      (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`
    ).join('');

    if (customList.length > 0) {
      html += `<optgroup label="自設類別（跨旅程共用）">${customList
        .map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`)
        .join('')}</optgroup>`;
    }

    if (targetVal && !allKnown.includes(targetVal)) {
      html += `<option value="${escapeHtml(targetVal)}">${escapeHtml(targetVal)}</option>`;
    }

    html += `<option value="${ADD_CUSTOM_CATEGORY_SENTINEL}">＋ 自設類別...</option>`;
    selectEl.innerHTML = html;
    selectEl.value = targetVal || '景點體驗';
    lastValidSpotCategory = selectEl.value;
    updateSpotLocationFieldState(selectEl.value);
  }

  function updateSpotLocationFieldState(categoryName) {
    const needsLoc = categoryNeedsLocation(categoryName);
    const hintEl = document.getElementById('spot-location-mode-hint');
    const wrapEl = document.getElementById('spot-location-field-wrap');
    const locInput = document.getElementById('spot-location');

    if (hintEl) {
      hintEl.textContent = needsLoc
        ? '📍 此類別會納入地圖標記與順路排序'
        : '🚫 免定位類別：僅顯示於時間軸與手帳，不計入地圖';
      hintEl.className = needsLoc
        ? 'mt-1 text-[11px] text-forest-sage-dark leading-snug'
        : 'mt-1 text-[11px] text-ink-muted leading-snug';
    }
    if (wrapEl) {
      wrapEl.classList.toggle('opacity-60', !needsLoc);
    }
    if (locInput) {
      locInput.placeholder = needsLoc
        ? '輸入地點名稱或詳細地址（選填）'
        : '此類型無需地圖定位（可留空）';
    }
  }

  function setCustomCategoryManagerOpen(open) {
    const panel = document.getElementById('spot-category-manager-panel');
    if (!panel) return;
    panel.classList.toggle('hidden', !open);
    if (open) {
      renderCustomCategoryManagerList();
    } else {
      editingCustomCategoryName = null;
    }
  }

  function renderCustomCategoryManagerList() {
    const listEl = document.getElementById('custom-category-list');
    if (!listEl) return;

    const customList = loadCustomSpotCategoryObjects();
    if (customList.length === 0) {
      listEl.innerHTML =
        '<div class="text-[11px] text-ink-light py-1">尚未建立自設類別，輸入上方名稱並勾選是否需定位後點「＋ 新增」即可跨所有旅程共用。</div>';
      return;
    }

    listEl.innerHTML = customList
      .map((catObj) => {
        const cat = catObj.name;
        const needsLoc = catObj.needsLocation !== false;
        if (editingCustomCategoryName === cat) {
          return `
            <div class="flex items-center gap-1.5 bg-white rounded-xl border border-forest-sage/50 px-2.5 py-1.5">
              <input
                type="text"
                maxlength="12"
                data-rename-input="${escapeHtml(cat)}"
                value="${escapeHtml(cat)}"
                aria-label="重新命名類別"
                class="safari-field flex-1 min-w-0 min-h-[36px] px-2 py-1 rounded-lg bg-cream-100 border border-cream-300 text-xs sm:text-sm text-ink focus:outline-none focus:border-forest-sage"
              />
              <button
                type="button"
                data-confirm-rename-cat="${escapeHtml(cat)}"
                class="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium bg-forest-sage hover:bg-forest-sage-dark text-white transition-colors shrink-0"
              >
                儲存
              </button>
              <button
                type="button"
                data-cancel-rename-cat
                class="min-h-[36px] px-2 py-1 rounded-lg text-xs text-ink-muted hover:bg-cream-200 transition-colors shrink-0"
              >
                取消
              </button>
            </div>
          `;
        }
        return `
          <div class="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-cream-300/80 px-3 py-1.5">
            <span class="text-xs sm:text-sm font-medium text-ink truncate">${escapeHtml(cat)}</span>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-toggle-cat-loc="${escapeHtml(cat)}"
                title="切換此類別是否需要地圖定位"
                class="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  needsLoc
                    ? 'bg-forest-sage-soft text-forest-sage-dark border-forest-sage/30 hover:bg-forest-sage hover:text-white'
                    : 'bg-cream-100 text-ink-muted border-cream-300 hover:bg-cream-200'
                }"
              >
                ${needsLoc ? '📍 需定位' : '🚫 免定位'}
              </button>
              <button
                type="button"
                data-start-rename-cat="${escapeHtml(cat)}"
                class="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium bg-cream-100 hover:bg-forest-sage-soft text-ink-muted hover:text-forest-sage-dark border border-cream-300/80 transition-colors"
              >
                重新命名
              </button>
              <button
                type="button"
                data-delete-custom-cat="${escapeHtml(cat)}"
                class="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium bg-cream-100 hover:bg-forest-rose-soft text-ink-muted hover:text-forest-rose-dark border border-cream-300/80 transition-colors"
              >
                刪除
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function toggleCustomCategoryNeedsLocation(targetName) {
    const list = loadCustomSpotCategoryObjects();
    const item = list.find((c) => c.name === targetName);
    if (!item) return;
    item.needsLocation = !item.needsLocation;
    saveCustomSpotCategoryObjects(list);

    const selectEl = document.getElementById('spot-category');
    if (selectEl && selectEl.value === targetName) {
      updateSpotLocationFieldState(targetName);
    }
    renderCustomCategoryManagerList();
    renderItinerary();
    window.TravelMapUI?.refresh?.();
    showToast(`「${targetName}」已設為${item.needsLocation ? '需要地圖定位' : '免定位（純時間軸）'}`, 'info');
  }

  function addCustomSpotCategory(rawName, needsLocation = true) {
    const name = String(rawName || '').trim().slice(0, 12);
    if (!name) {
      showToast('請輸入自設類別名稱', 'info');
      return false;
    }
    if (getAllSpotCategoryNames().includes(name)) {
      populateSpotCategorySelect(name);
      showToast(`「${name}」類別已存在，已為您選取`, 'info');
      return true;
    }
    const next = [...loadCustomSpotCategoryObjects(), { name, needsLocation: needsLocation !== false }];
    saveCustomSpotCategoryObjects(next);
    populateSpotCategorySelect(name);
    renderCustomCategoryManagerList();
    showToast(`已新增自設類別「${name}」（${needsLocation !== false ? '需定位' : '免定位'}・全旅程共用）`, 'success');
    return true;
  }

  function renameCustomSpotCategory(oldName, rawNewName) {
    const newName = String(rawNewName || '').trim().slice(0, 12);
    if (!newName) {
      showToast('類別名稱不能為空', 'info');
      return false;
    }
    if (newName === oldName) {
      editingCustomCategoryName = null;
      renderCustomCategoryManagerList();
      return true;
    }
    if (getAllSpotCategoryNames().includes(newName)) {
      showToast(`「${newName}」已存在，請使用其他名稱`, 'info');
      return false;
    }

    const updatedList = loadCustomSpotCategoryObjects().map((c) =>
      c.name === oldName ? { ...c, name: newName } : c
    );
    saveCustomSpotCategoryObjects(updatedList);

    // Sync all spots across ALL trips that used the old category name
    let updatedSpots = 0;
    for (const trip of store.trips || []) {
      for (const spot of trip.itinerary || []) {
        if (spot.category === oldName) {
          spot.category = newName;
          updatedSpots++;
        }
      }
    }

    editingCustomCategoryName = null;
    const selectEl = document.getElementById('spot-category');
    const nextSelected = selectEl?.value === oldName ? newName : selectEl?.value || newName;
    populateSpotCategorySelect(nextSelected);
    renderCustomCategoryManagerList();
    if (updatedSpots > 0) {
      saveState();
      renderAll();
    }
    showToast(
      updatedSpots > 0
        ? `已將「${oldName}」重新命名為「${newName}」，並同步更新 ${updatedSpots} 個行程標籤`
        : `已將「${oldName}」重新命名為「${newName}」`,
      'success'
    );
    return true;
  }

  function deleteCustomSpotCategory(targetName) {
    const nextList = loadCustomSpotCategoryObjects().filter((c) => c.name !== targetName);
    saveCustomSpotCategoryObjects(nextList);

    // Safe fallback for any existing spots across ALL trips using the deleted category
    let affectedSpots = 0;
    for (const trip of store.trips || []) {
      for (const spot of trip.itinerary || []) {
        if (spot.category === targetName) {
          spot.category = '景點體驗';
          affectedSpots++;
        }
      }
    }

    if (editingCustomCategoryName === targetName) editingCustomCategoryName = null;
    const selectEl = document.getElementById('spot-category');
    const nextSelected = selectEl?.value === targetName ? '景點體驗' : selectEl?.value || '景點體驗';
    populateSpotCategorySelect(nextSelected);
    renderCustomCategoryManagerList();
    if (affectedSpots > 0) {
      saveState();
      renderAll();
    }
    showToast(
      affectedSpots > 0
        ? `已刪除「${targetName}」，${affectedSpots} 個原使用此類別的行程已安全回退為「景點體驗」`
        : `已刪除自設類別「${targetName}」`,
      'info'
    );
  }

  // ==================== DYNAMIC FORM ENHANCEMENTS (MEALS & HOTEL BREAKFAST) ====================
  function syncDurationPresetPills(rawVal) {
    const num = normalizeDurationMins(rawVal);
    document.querySelectorAll('#spot-duration-presets [data-duration-preset]').forEach((btn) => {
      const preset = btn.dataset.durationPreset;
      if (preset === 'clear') return;
      const isActive = num !== null && Number(preset) === num;
      btn.classList.toggle('bg-forest-sage', isActive);
      btn.classList.toggle('text-white', isActive);
      btn.classList.toggle('border-forest-sage', isActive);
      btn.classList.toggle('bg-cream-100', !isActive);
      btn.classList.toggle('text-ink-muted', !isActive);
      btn.classList.toggle('border-cream-300', !isActive);
    });
  }

  function openSpotModal(spot = null) {
    const modal = document.getElementById('spot-modal');
    const totalDays = getTripDays();
    const daySelect = document.getElementById('spot-day');

    let optionsHtml = '';
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = getDateForDay(d);
      optionsHtml += `<option value="${d}">Day ${d}${dateStr ? ` (${dateStr})` : ''}</option>`;
    }
    daySelect.innerHTML = optionsHtml;
    setCustomCategoryManagerOpen(false);

    const durationEl = document.getElementById('spot-duration-mins');
    const isFixedEl = document.getElementById('spot-is-fixed');
    const openTimeEl = document.getElementById('spot-open-time');
    const closeTimeEl = document.getElementById('spot-close-time');
    const constraintsDetailsEl = document.getElementById('spot-constraints-details');
    const planBEl = document.getElementById('spot-plan-b');
    const closingEl = document.getElementById('spot-cutoff-alert');
    const statusEl = document.getElementById('spot-booking-status');
    const splitEl = document.getElementById('spot-cost-split');
    const parkingEl = document.getElementById('spot-parking-info');
    const tollEl = document.getElementById('spot-toll-info');
    const mealTypeEl = document.getElementById('spot-meal-type');
    const actualMealEl = document.getElementById('spot-actual-meal');
    if (spot) {
      document.getElementById('spot-modal-title').textContent = '編輯行程景點';
      document.getElementById('spot-edit-id').value = spot.id;
      daySelect.value = Math.min(Number(spot.day) || 1, totalDays);
      document.getElementById('spot-time').value = spot.time || '09:30';
      const durVal = normalizeDurationMins(spot.durationMins);
      if (durationEl) durationEl.value = durVal ? String(durVal) : '';
      if (isFixedEl) isFixedEl.checked = Boolean(spot.isFixed);
      if (openTimeEl) openTimeEl.value = spot.openTime || '';
      if (closeTimeEl) closeTimeEl.value = spot.closeTime || '';
      if (constraintsDetailsEl) {
        constraintsDetailsEl.open = Boolean(spot.isFixed || spot.openTime || spot.closeTime);
      }
      syncDurationPresetPills(durVal);
      document.getElementById('spot-name').value = spot.name || '';
      populateSpotCategorySelect(normalizeSpotCategory(spot.category || '景點體驗'));
      document.getElementById('spot-location').value = spot.location || '';
      if (planBEl) planBEl.value = spot.planB || '';
      const alertNoteEl = document.getElementById('spot-alert-note');
      const isPlanBEl = document.getElementById('spot-is-plan-b');
      if (alertNoteEl) alertNoteEl.value = spot.alertNote || '';
      if (isPlanBEl) isPlanBEl.checked = Boolean(spot.isPlanB);
      loadSpotRefImagePreview(spot);
      if (closingEl) closingEl.value = spot.cutoffAlert || spot.closingNote || '';
      if (statusEl) statusEl.value = spot.bookingStatus || '';
      if (parkingEl) parkingEl.value = spot.parkingInfo || '';
      if (tollEl) tollEl.value = spot.tollInfo || '';
      if (constraintsDetailsEl) {
        constraintsDetailsEl.open = Boolean(spot.isFixed || spot.openTime || spot.closeTime || spot.parkingInfo || spot.tollInfo);
      }
      if (mealTypeEl) mealTypeEl.value = spot.mealType || '';
      if (actualMealEl) actualMealEl.value = spot.actualMeal || '';
      document.getElementById('spot-notes').value = spot.notes || '';
      initSpotCostSplitUi(spot);
      applySpotModalContextMode(normalizeSpotCategory(spot.category || '景點體驗'), {
        isEdit: true,
        spot,
      });
    } else {
      document.getElementById('spot-modal-title').textContent = '新增行程景點';
      document.getElementById('spot-edit-id').value = '';
      daySelect.value = uiState.activeDay;
      document.getElementById('spot-time').value = '10:00';
      if (durationEl) durationEl.value = '';
      if (isFixedEl) isFixedEl.checked = false;
      if (openTimeEl) openTimeEl.value = '';
      if (closeTimeEl) closeTimeEl.value = '';
      if (constraintsDetailsEl) constraintsDetailsEl.open = false;
      const alertNoteElNew = document.getElementById('spot-alert-note');
      const isPlanBElNew = document.getElementById('spot-is-plan-b');
      if (alertNoteElNew) alertNoteElNew.value = '';
      if (isPlanBElNew) isPlanBElNew.checked = false;
      resetSpotRefImageDraft();
      syncDurationPresetPills(null);
      document.getElementById('spot-name').value = '';
      populateSpotCategorySelect('景點體驗');
      document.getElementById('spot-location').value = '';
      if (planBEl) planBEl.value = '';
      if (closingEl) closingEl.value = '';
      if (statusEl) statusEl.value = '';
      if (parkingEl) parkingEl.value = '';
      if (tollEl) tollEl.value = '';
      if (mealTypeEl) mealTypeEl.value = '';
      if (actualMealEl) actualMealEl.value = '';
      const alsoChkNew = document.getElementById('spot-also-dining');
      if (alsoChkNew) alsoChkNew.checked = false;
      document.getElementById('spot-notes').value = '';
      initSpotCostSplitUi(null);
      applySpotModalContextMode('景點體驗', { isEdit: false });
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => document.getElementById('spot-name').focus(), 50);
  }

  function closeSpotModal() {
    const modal = document.getElementById('spot-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    resetSpotRefImageDraft();
  }

  // ==================== MODAL: TRIP CREATE / EDIT, CITY AUTOCOMPLETE & DELETE ====================
  function populateTripModalSelects() {
    const countrySel = document.getElementById('trip-modal-country');
    const currencySel = document.getElementById('trip-modal-currency');

    if (countrySel && countrySel.options.length === 0) {
      const countries = window.TravelCities?.COUNTRY_OPTIONS || ['日本', '韓國', '中國內地', '澳門', '香港', '台灣', '其他地區'];
      countrySel.innerHTML =
        `<option value="">未指定國家／地區</option>` +
        countries.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }

    if (currencySel && currencySel.options.length === 0) {
      currencySel.innerHTML = Object.entries(CURRENCIES)
        .map(([code, meta]) => `<option value="${code}">${code} ${meta.name} (${meta.symbol})</option>`)
        .join('');
    }
  }

  function hideCitySuggestions() {
    const box = document.getElementById('trip-city-suggestions');
    if (box) box.classList.add('hidden');
  }

  function applyCitySelection(cityObj) {
    if (!cityObj) return;
    const cityInput = document.getElementById('trip-modal-city');
    const countrySel = document.getElementById('trip-modal-country');
    const currencySel = document.getElementById('trip-modal-currency');

    if (cityInput) cityInput.value = cityObj.city;
    if (countrySel && cityObj.country) {
      if (!Array.from(countrySel.options).some((o) => o.value === cityObj.country)) {
        const opt = document.createElement('option');
        opt.value = cityObj.country;
        opt.textContent = cityObj.country;
        countrySel.appendChild(opt);
      }
      countrySel.value = cityObj.country;
    }
    if (currencySel && cityObj.currency && CURRENCIES[cityObj.currency]) {
      currencySel.value = cityObj.currency;
    }
    const curTrav = readTripModalTravelers();
    updateTripTravelerAgeHint(curTrav.studentAges, curTrav.childAges);
    hideCitySuggestions();
  }

  function renderCitySuggestions(query) {
    const box = document.getElementById('trip-city-suggestions');
    if (!box || !window.TravelCities) return;

    const matches = window.TravelCities.searchCities(query, 8);
    if (matches.length === 0) {
      const cleanQ = String(query || '').trim();
      if (!cleanQ) {
        hideCitySuggestions();
        return;
      }
      box.innerHTML = `
        <div class="px-3.5 py-2.5 text-xs text-ink-muted">
          找不到「${escapeHtml(cleanQ)}」，您可直接手動選擇下方國家與幣別，儲存後將自動記憶此城市 ✨
        </div>
      `;
      box.classList.remove('hidden');
      return;
    }

    box.innerHTML = matches
      .map((item) => {
        const curMeta = CURRENCIES[item.currency];
        const sym = item.symbol || curMeta?.symbol || item.currency;
        return `
          <button
            type="button"
            role="option"
            data-city-pick="${escapeHtml(item.city)}"
            class="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm hover:bg-forest-sage-soft/80 transition-colors flex items-center justify-between gap-2"
          >
            <span class="text-ink font-medium truncate">
              ${escapeHtml(item.city)} <span class="text-ink-muted font-normal">· ${escapeHtml(item.country)}（${escapeHtml(item.currency)} ${escapeHtml(sym)}）</span>
            </span>
            ${
              item.isCustom
                ? '<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark shrink-0">已記憶</span>'
                : ''
            }
          </button>
        `;
      })
      .join('');
    box.classList.remove('hidden');
  }

  function setTripModalColor(colorKey) {
    const validColor = TRIP_COVER_COLORS[colorKey] ? colorKey : 'sage';
    const hiddenInput = document.getElementById('trip-modal-color');
    if (hiddenInput) hiddenInput.value = validColor;
    document.querySelectorAll('#trip-color-picker [data-trip-color]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.tripColor === validColor);
    });
  }

  function updateTripModalRateHint() {
    const hintEl = document.getElementById('trip-modal-rate-hint');
    const currencySel = document.getElementById('trip-modal-currency');
    if (!hintEl || !currencySel) return;

    const mode = document.getElementById('trip-modal-mode')?.value || 'create';
    const selectedCur = CURRENCIES[currencySel.value] ? currencySel.value : 'MOP';
    const trip = getActiveTrip();
    const homeCur = mode === 'edit' ? getHomeCurrency() : 'MOP';

    if (mode === 'edit' && selectedCur === (trip.defaultCurrency || trip.localCurrency) && trip.rateSource === 'manual') {
      hintEl.textContent = `保留已自訂匯率：1 ${selectedCur} = ${trip.exchangeRate} ${homeCur}`;
      return;
    }
    if (selectedCur === homeCur) {
      hintEl.textContent = `同幣別 1 : 1 結算（${homeCur}）`;
      return;
    }
    const cached = getCachedPairRate(homeCur, selectedCur);
    const rate = cached ? cached.rate : getReferenceRate(selectedCur, homeCur);
    hintEl.textContent = `自動帶入參考匯率：1 ${selectedCur} ≈ ${rate} ${homeCur}`;
  }

  function openTripModal(mode = 'create') {
    const modal = document.getElementById('trip-modal');
    if (!modal) return;
    populateTripModalSelects();
    hideCitySuggestions();

    const isEdit = mode === 'edit';
    document.getElementById('trip-modal-mode').value = isEdit ? 'edit' : 'create';
    document.getElementById('trip-modal-title').textContent = isEdit ? '編輯旅程資訊' : '新增旅程';
    document.getElementById('btn-submit-trip-modal').textContent = isEdit ? '儲存變更' : '建立旅程';
    const deleteTripBtn = document.getElementById('btn-delete-trip');
    if (deleteTripBtn) {
      deleteTripBtn.classList.toggle('hidden', !isEdit);
      deleteTripBtn.classList.toggle('inline-flex', isEdit);
    }

    const countrySel = document.getElementById('trip-modal-country');
    const currencySel = document.getElementById('trip-modal-currency');

    if (isEdit) {
      const trip = getActiveTrip();
      document.getElementById('trip-modal-name').value = trip.title || '';
      document.getElementById('trip-modal-city').value = trip.destinationCity || '';
      if (countrySel) {
        if (trip.country && !Array.from(countrySel.options).some((o) => o.value === trip.country)) {
          const opt = document.createElement('option');
          opt.value = trip.country;
          opt.textContent = trip.country;
          countrySel.appendChild(opt);
        }
        countrySel.value = trip.country || '';
      }
      if (currencySel) {
        currencySel.value = trip.defaultCurrency || trip.localCurrency || 'JPY';
      }
      document.getElementById('trip-modal-start').value = trip.startDate || formatDateInput(new Date());
      document.getElementById('trip-modal-end').value = trip.endDate || trip.startDate || formatDateInput(new Date());
      document.getElementById('trip-modal-tag').value = trip.tag || '';
      setTripModalTravelers(normalizeTripTravelers(trip));
      setTripModalColor(trip.coverColor || 'sage');
    } else {
      const today = new Date();
      const endObj = new Date(today);
      endObj.setDate(endObj.getDate() + 2);
      document.getElementById('trip-modal-name').value = '新旅程';
      document.getElementById('trip-modal-city').value = '';
      if (countrySel) countrySel.value = '';
      if (currencySel) currencySel.value = 'JPY';
      document.getElementById('trip-modal-start').value = formatDateInput(today);
      document.getElementById('trip-modal-end').value = formatDateInput(endObj);
      document.getElementById('trip-modal-tag').value = '自由行';
      setTripModalTravelers({ adults: 1, students: 0, children: 0 });
      setTripModalColor('sage');
    }

    updateTripModalRateHint();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => {
      const nameInput = document.getElementById('trip-modal-name');
      if (nameInput) {
        nameInput.focus();
        if (!isEdit) nameInput.select();
      }
    }, 50);
  }

  function closeTripModal() {
    hideCitySuggestions();
    const modal = document.getElementById('trip-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function openDeleteTripModal() {
    const modal = document.getElementById('delete-trip-modal');
    if (!modal) return;
    const trip = getActiveTrip();
    const titleEl = document.getElementById('delete-trip-modal-title');
    const descEl = document.getElementById('delete-trip-modal-desc');

    if (titleEl) {
      titleEl.textContent = `確定要刪除「${trip.title || '未命名旅程'}」嗎？`;
    }
    if (descEl) {
      const stats = `包含 ${trip.itinerary.length} 個行程景點、${trip.packing.length} 項行李與 ${trip.expenses.length} 筆旅費紀錄。`;
      const lastHint =
        store.trips.length <= 1
          ? '這是目前唯一的一趟旅程，刪除後系統將自動建立一趟空白新旅程。'
          : '此動作無法復原，建議先點擊右上角「匯出」備份。';
      descEl.textContent = `${stats}${lastHint}`;
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeDeleteTripModal() {
    const modal = document.getElementById('delete-trip-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function buildOptimizeRoutePreview(daySpots, startMode = 'auto', customStartId = '', trip = null) {
    const clonedSpots = daySpots.map((s) => ({ ...s }));
    const segments = [];
    let currentFlex = [];
    for (const spot of clonedSpots) {
      if (isRouteAnchorSpot(spot)) {
        if (currentFlex.length > 0) {
          segments.push({ type: 'flex', items: currentFlex });
          currentFlex = [];
        }
        segments.push({ type: 'anchor', item: spot });
      } else {
        currentFlex.push(spot);
      }
    }
    if (currentFlex.length > 0) segments.push({ type: 'flex', items: currentFlex });

    const finalOrder = [];
    let totalKm = 0;
    let anchorCount = 0;

    for (const seg of segments) {
      if (seg.type === 'anchor') {
        anchorCount++;
        finalOrder.push(seg.item);
        continue;
      }
      const block = seg.items;
      const withCoords = block.filter((s) => hasValidCoords(s));
      const withoutCoords = block.filter((s) => !hasValidCoords(s));
      if (withCoords.length < 2) {
        block.forEach((s) => finalOrder.push(s));
        continue;
      }

      const prevPlaced = [...finalOrder].reverse().find((s) => hasValidCoords(s));
      let startSpot = hasValidCoords(block[0]) ? block[0] : withCoords[0];
      if (startMode === 'custom' && customStartId) {
        const customHit = withCoords.find((s) => s.id === customStartId);
        if (customHit) startSpot = customHit;
      } else if (startMode === 'hotel') {
        const hotelHit = withCoords.find((s) => s.hotelRole || isHotelCategory(s.category));
        if (hotelHit) startSpot = hotelHit;
      } else if (startMode === 'auto' && prevPlaced) {
        let bestDist = Infinity;
        for (const cand of withCoords) {
          const d = haversineKm(prevPlaced.lat, prevPlaced.lon, cand.lat, cand.lon);
          if (d < bestDist) {
            bestDist = d;
            startSpot = cand;
          }
        }
      }

      const remaining = withCoords.filter((s) => s.id !== startSpot.id);
      const ordered = [startSpot];
      while (remaining.length > 0) {
        const current = ordered[ordered.length - 1];
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < remaining.length; i++) {
          const d = haversineKm(current.lat, current.lon, remaining[i].lat, remaining[i].lon);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        totalKm += bestDist;
        ordered.push(remaining.splice(bestIdx, 1)[0]);
      }
      [...ordered, ...withoutCoords].forEach((s) => finalOrder.push(s));
    }

    recalculateDayTimeline(finalOrder, trip);

    const conflicts = [];
    for (const s of finalOrder) {
      const startM = parseTimeToMinutes(s.time);
      if (startM === null) continue;
      const stayM = parseStayMinutes(s);
      const openM = parseTimeToMinutes(s.openTime);
      const closeM = parseTimeToMinutes(s.closeTime);
      const isOvernightVenue = openM !== null && closeM !== null && closeM <= openM;
      const effectiveCloseM = isOvernightVenue ? closeM + 1440 : closeM;
      const effectiveStartM = isOvernightVenue && startM < closeM ? startM + 1440 : startM;
      if (openM !== null && effectiveStartM < openM) {
        conflicts.push(`「${s.name}」預計 ${s.time} 抵達，早於開始營業時間 ${s.openTime}`);
      }
      if (effectiveCloseM !== null && effectiveStartM + stayM > effectiveCloseM) {
        conflicts.push(`「${s.name}」預計停留至 ${formatExactMinutesToTime(effectiveStartM + stayM, true)}，晚於打烊時間 ${s.closeTime}`);
      }
    }

    return { finalOrder, totalKm, anchorCount, conflicts };
  }

  function renderOptimizeConfirmPreview() {
    const trip = getActiveTrip();
    const daySpots = getSortedDaySpots(uiState.activeDay, trip).filter((s) => !isPlanBSpot(s));
    const startModeEl = document.getElementById('optimize-start-mode');
    const customWrap = document.getElementById('optimize-custom-start-wrap');
    const customSpotEl = document.getElementById('optimize-custom-start-spot');
    const summaryEl = document.getElementById('optimize-summary-bar');
    const conflictsEl = document.getElementById('optimize-conflicts-box');
    const metaEl = document.getElementById('optimize-preview-meta');
    const listEl = document.getElementById('optimize-preview-list');

    const startMode = startModeEl?.value || 'auto';
    if (customWrap) {
      const isCustom = startMode === 'custom';
      customWrap.classList.toggle('hidden', !isCustom);
      customWrap.classList.toggle('flex', isCustom);
    }
    const customStartId = customSpotEl?.value || '';

    const { finalOrder, totalKm, anchorCount, conflicts } = buildOptimizeRoutePreview(
      daySpots,
      startMode,
      customStartId,
      trip
    );

    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="rounded-2xl bg-cream-100 border border-cream-300/80 px-2.5 py-2">
          <div class="text-[10px] text-ink-muted">行程站點</div>
          <div class="font-serif text-sm font-semibold text-ink mt-0.5">${finalOrder.length} 站</div>
        </div>
        <div class="rounded-2xl bg-cream-100 border border-cream-300/80 px-2.5 py-2">
          <div class="text-[10px] text-ink-muted">保護錨點</div>
          <div class="font-serif text-sm font-semibold text-ink mt-0.5">${anchorCount} 個</div>
        </div>
        <div class="rounded-2xl bg-forest-sage-soft/75 border border-forest-sage/25 px-2.5 py-2">
          <div class="text-[10px] text-forest-sage-dark">市內直線參考</div>
          <div class="font-serif text-sm font-semibold text-forest-sage-dark mt-0.5">${totalKm.toFixed(1)} km</div>
        </div>
      `;
    }

    if (conflictsEl) {
      if (conflicts.length > 0) {
        conflictsEl.innerHTML = `
          <div class="rounded-2xl bg-forest-ochre-soft/85 border border-forest-ochre/35 px-3.5 py-2.5 text-xs text-forest-ochre-dark space-y-1">
            <div class="font-semibold">⚠️ 偵測到 ${conflicts.length} 項營業時間衝突提醒</div>
            <ul class="list-disc pl-4 space-y-0.5 text-[11px]">
              ${conflicts.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
            </ul>
          </div>
        `;
      } else {
        conflictsEl.innerHTML = `
          <div class="rounded-2xl bg-forest-sage-soft/65 border border-forest-sage/25 px-3.5 py-2 text-[11px] font-medium text-forest-sage-dark">
            ✓ 未偵測到與固定錨點或營業時間之衝突
          </div>
        `;
      }
    }

    if (metaEl) {
      metaEl.textContent = `Day ${uiState.activeDay} · 共 ${finalOrder.length} 站`;
    }

    if (listEl) {
      listEl.innerHTML = finalOrder
        .map((s, idx) => {
          const locked = isFixedTimeAnchor(s);
          return `
            <div class="px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-5 h-5 rounded-full bg-cream-200 text-ink-muted text-[10px] font-semibold inline-flex items-center justify-center shrink-0">${idx + 1}</span>
                <span class="font-mono font-semibold text-forest-sage-dark shrink-0">${escapeHtml(s.time || '--:--')}</span>
                <span class="font-medium text-ink truncate">${escapeHtml(s.name)}</span>
              </div>
              <span class="text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                locked ? 'bg-cream-200 text-ink-muted' : 'bg-forest-sage-soft text-forest-sage-dark'
              }">${locked ? '🔒 固定' : escapeHtml(s.category || '景點')}</span>
            </div>
          `;
        })
        .join('');
    }
  }

  function openOptimizeConfirmModal() {
    const modal = document.getElementById('optimize-confirm-modal');
    if (!modal) return;
    const trip = getActiveTrip();
    const daySpots = getSortedDaySpots(uiState.activeDay, trip);
    const descEl = document.getElementById('optimize-confirm-desc');
    if (descEl) {
      descEl.textContent = `您已手動調整過 Day ${uiState.activeDay} 的行程順序，確認預覽無誤後才會套用至時間軸（航班與固定錨點將保持原時段）。`;
    }
    const customSpotEl = document.getElementById('optimize-custom-start-spot');
    if (customSpotEl) {
      customSpotEl.innerHTML = daySpots
        .filter((s) => !isFlightOrIntercitySpot(s) && spotNeedsLocation(s))
        .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(`${s.time || '--:--'} ${s.name}`)}</option>`)
        .join('');
    }
    const startModeEl = document.getElementById('optimize-start-mode');
    if (startModeEl) startModeEl.value = 'auto';

    renderOptimizeConfirmPreview();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeOptimizeConfirmModal() {
    const modal = document.getElementById('optimize-confirm-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // ==================== POINTER EVENTS DRAG & DROP (SAME-DAY + CROSS-DAY) ====================
  function setupItineraryDragAndDrop() {
    const timelineEl = document.getElementById('itinerary-timeline');
    if (!timelineEl) return;

    let dragState = null;
    let autoScrollRaf = null;
    const EDGE_SCROLL_ZONE = 88; // 距視窗上下緣 88px 內觸發平滑自動滾動
    const MAX_SCROLL_STEP = 14;

    function stopAutoScroll() {
      if (autoScrollRaf !== null) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = null;
      }
    }

    function runAutoScrollStep() {
      if (!dragState) {
        stopAutoScroll();
        return;
      }
      const y = dragState.lastClientY;
      const vh = window.innerHeight;
      let deltaY = 0;

      if (y < EDGE_SCROLL_ZONE) {
        const ratio = Math.min(1, (EDGE_SCROLL_ZONE - y) / EDGE_SCROLL_ZONE);
        deltaY = -Math.ceil(MAX_SCROLL_STEP * ratio);
      } else if (y > vh - EDGE_SCROLL_ZONE) {
        const ratio = Math.min(1, (y - (vh - EDGE_SCROLL_ZONE)) / EDGE_SCROLL_ZONE);
        deltaY = Math.ceil(MAX_SCROLL_STEP * ratio);
      }

      if (deltaY !== 0) {
        window.scrollBy(0, deltaY);
        autoScrollRaf = requestAnimationFrame(runAutoScrollStep);
      } else {
        stopAutoScroll();
      }
    }

    function clearDropIndicators() {
      document.querySelectorAll('.spot-drop-before, .spot-drop-after').forEach((el) => {
        el.classList.remove('spot-drop-before', 'spot-drop-after');
      });
      document.querySelectorAll('[data-day-tab]').forEach((tab) => {
        tab.classList.remove('day-tab-drop-ready', 'day-tab-drop-hover');
      });
    }

    function cancelDrag() {
      stopAutoScroll();
      document.body.classList.remove('is-spot-dragging');
      if (!dragState) return;
      dragState.cardEl?.classList.remove('spot-card-dragging');
      dragState.ghostEl?.remove();
      clearDropIndicators();
      dragState = null;
    }

    timelineEl.addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('[data-spot-drag-handle]');
      if (!handle) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const spotId = handle.dataset.spotDragHandle;
      const cardEl = handle.closest('[data-spot-card]');
      const trip = getActiveTrip();
      const spot = trip.itinerary.find((s) => s.id === spotId);
      if (!cardEl || !spot) return;

      e.preventDefault();
      handle.setPointerCapture?.(e.pointerId);
      document.body.classList.add('is-spot-dragging');

      // Build floating ghost preview
      const ghost = document.createElement('div');
      ghost.className = 'spot-drag-ghost text-xs text-ink space-y-0.5';
      ghost.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="font-mono font-semibold text-forest-sage-dark">${escapeHtml(spot.time || '--:--')}</span>
          <span class="font-serif font-semibold truncate">${escapeHtml(spot.name)}</span>
        </div>
        <div class="text-[10px] text-ink-muted" data-ghost-hint>拖曳至目標位置以調整順序</div>
      `;
      ghost.style.left = `${Math.min(window.innerWidth - 220, Math.max(12, e.clientX - 28))}px`;
      ghost.style.top = `${Math.max(12, e.clientY - 26)}px`;
      document.body.appendChild(ghost);

      cardEl.classList.add('spot-card-dragging');

      // Highlight other Day tabs as cross-day drop targets
      document.querySelectorAll('[data-day-tab]').forEach((tab) => {
        if (Number(tab.dataset.dayTab) !== uiState.activeDay) {
          tab.classList.add('day-tab-drop-ready');
        }
      });

      dragState = {
        spotId,
        cardEl,
        ghostEl: ghost,
        lastClientY: e.clientY,
        targetDay: null,
        targetSpotId: null,
        placeAfter: false,
      };
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragState) return;
      const { ghostEl, spotId } = dragState;
      dragState.lastClientY = e.clientY;
      ghostEl.style.left = `${Math.min(window.innerWidth - 220, Math.max(12, e.clientX - 28))}px`;
      ghostEl.style.top = `${Math.max(12, e.clientY - 26)}px`;

      // Edge auto-scroll for long itineraries & dragging up to Day tabs
      if (e.clientY < EDGE_SCROLL_ZONE || e.clientY > window.innerHeight - EDGE_SCROLL_ZONE) {
        if (autoScrollRaf === null) {
          autoScrollRaf = requestAnimationFrame(runAutoScrollStep);
        }
      } else {
        stopAutoScroll();
      }

      // Reset current hover visuals (keep day-tab-drop-ready)
      document.querySelectorAll('.spot-drop-before, .spot-drop-after').forEach((el) => {
        el.classList.remove('spot-drop-before', 'spot-drop-after');
      });
      document.querySelectorAll('.day-tab-drop-hover').forEach((el) => {
        el.classList.remove('day-tab-drop-hover');
      });

      dragState.targetDay = null;
      dragState.targetSpotId = null;

      const elemUnder = document.elementFromPoint(e.clientX, e.clientY);
      const hintEl = ghostEl.querySelector('[data-ghost-hint]');

      // 1. Check cross-day drop over Day Tab
      const dayTab = elemUnder?.closest?.('[data-day-tab]');
      if (dayTab && Number(dayTab.dataset.dayTab) !== uiState.activeDay) {
        const d = Number(dayTab.dataset.dayTab);
        dayTab.classList.add('day-tab-drop-hover');
        dragState.targetDay = d;
        if (hintEl) hintEl.textContent = `放開移至 Day ${d}（原時間保留）`;
        return;
      }

      // 2. Check same-day drop over another spot card
      const overCard = elemUnder?.closest?.('[data-spot-card]');
      if (overCard && overCard.dataset.spotCard !== spotId) {
        const rect = overCard.getBoundingClientRect();
        const isAfter = e.clientY > rect.top + rect.height / 2;
        const innerBox = overCard.querySelector('.rounded-2xl') || overCard;
        innerBox.classList.add(isAfter ? 'spot-drop-after' : 'spot-drop-before');
        dragState.targetSpotId = overCard.dataset.spotCard;
        dragState.placeAfter = isAfter;
        if (hintEl) hintEl.textContent = isAfter ? '放開插在此景點下方' : '放開插在此景點上方';
        return;
      }

      if (hintEl) hintEl.textContent = '拖曳至目標位置以調整順序';
    });

    window.addEventListener('pointerup', () => {
      if (!dragState) return;
      const { spotId, targetDay, targetSpotId, placeAfter } = dragState;
      cancelDrag();

      if (targetDay !== null) {
        moveSpotToAnotherDay(spotId, targetDay);
      } else if (targetSpotId) {
        reorderSpotWithinDay(spotId, targetSpotId, placeAfter);
      }
    });

    window.addEventListener('pointercancel', cancelDrag);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dragState) cancelDrag();
    });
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

    // Export / Import JSON (Desktop & Mobile compact trigger)
    document.getElementById('btn-export-json').addEventListener('click', exportBackupJson);
    document.querySelectorAll('[data-trigger-export]').forEach((btn) => {
      btn.addEventListener('click', exportBackupJson);
    });
    document.getElementById('input-import-json').addEventListener('change', handleImportJson);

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

      if (totalAdded === 0 && totalUpdated === 0) {
        showToast('單日行程無需安排過夜酒店節點', 'info');
      } else if (totalAdded === 0) {
        showToast(`🏨 已更新 ${totalUpdated} 個既有酒店排程節點並重新校準時間（無重複堆疊）`, 'success');
      } else {
        showToast(
          `🏨 已套用酒店排程（新增 ${totalAdded} 個${totalUpdated > 0 ? `、更新 ${totalUpdated} 個` : ''}節點）並完成時間校準`,
          'success'
        );
      }
    });

    document.getElementById('btn-calibrate-all-times')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
      calibrateAllTripDaysTimes();
    });

    document.getElementById('btn-optimize-route')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
      const trip = getActiveTrip();
      const daySpots = getSortedDaySpots(uiState.activeDay, trip);
      if (daySpots.length >= 2 && isDayManuallyOrdered(trip, uiState.activeDay)) {
        openOptimizeConfirmModal();
      } else {
        optimizeActiveDayRoute();
      }
    });

    document.getElementById('optimize-start-mode')?.addEventListener('change', renderOptimizeConfirmPreview);
    document.getElementById('optimize-custom-start-spot')?.addEventListener('change', renderOptimizeConfirmPreview);
    document.getElementById('btn-cancel-optimize-confirm')?.addEventListener('click', closeOptimizeConfirmModal);
    document.getElementById('btn-confirm-optimize-route')?.addEventListener('click', () => {
      const startMode = document.getElementById('optimize-start-mode')?.value || 'auto';
      const customStartId = document.getElementById('optimize-custom-start-spot')?.value || '';
      closeOptimizeConfirmModal();
      optimizeActiveDayRoute({ startMode, customStartId });
    });

    setupItineraryDragAndDrop();
    document.getElementById('btn-open-spot-modal').addEventListener('click', () => openSpotModal());
    document.getElementById('btn-close-spot-modal').addEventListener('click', closeSpotModal);
    document.getElementById('btn-cancel-spot-modal').addEventListener('click', closeSpotModal);

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      closeSmartScheduleMenu();
      const isOpen = (id) => {
        const el = document.getElementById(id);
        return Boolean(el && !el.classList.contains('hidden'));
      };
      if (isOpen('spot-modal')) closeSpotModal();
      if (isOpen('trip-modal')) closeTripModal();
      if (isOpen('delete-trip-modal')) closeDeleteTripModal();
      if (isOpen('optimize-confirm-modal')) closeOptimizeConfirmModal();
      if (isOpen('hotel-schedule-modal')) closeHotelScheduleModal();
      if (isOpen('transit-leg-modal')) closeTransitLegModal();
    });

    // Spot Category Select & Inline Custom Category Manager (Global Across All Trips)
    document.getElementById('spot-category')?.addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === ADD_CUSTOM_CATEGORY_SENTINEL) {
        e.target.value = lastValidSpotCategory || '景點體驗';
        setCustomCategoryManagerOpen(true);
        setTimeout(() => document.getElementById('custom-category-new-input')?.focus(), 40);
      } else {
        lastValidSpotCategory = val || '景點體驗';
        updateSpotLocationFieldState(lastValidSpotCategory);
        applySpotModalContextMode(lastValidSpotCategory, { isEdit: false });
        const defMins = SPOT_CATEGORIES[normalizeSpotCategory(lastValidSpotCategory)]?.defaultDurationMins;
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
        editingCustomCategoryName = startRenameBtn.dataset.startRenameCat;
        renderCustomCategoryManagerList();
        setTimeout(() => {
          document.querySelector('#custom-category-list [data-rename-input]')?.focus();
        }, 30);
        return;
      }

      const cancelBtn = e.target.closest('[data-cancel-rename-cat]');
      if (cancelBtn) {
        editingCustomCategoryName = null;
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
      isSavingSpot = true;
      if (submitBtn) submitBtn.disabled = true;

      try {
        const trip = getActiveTrip();
        const editId = document.getElementById('spot-edit-id').value;
        const rawCat = document.getElementById('spot-category').value;
        const safeCat = rawCat && rawCat !== ADD_CUSTOM_CATEGORY_SENTINEL ? rawCat : lastValidSpotCategory || '景點體驗';
        const cutoffVal = document.getElementById('spot-cutoff-alert')?.value.trim() || '';
        const rawDurationMins = normalizeDurationMins(document.getElementById('spot-duration-mins')?.value);
        const durationMins = rawDurationMins ?? (SPOT_CATEGORIES[safeCat]?.defaultDurationMins || null);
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
          name: document.getElementById('spot-name').value.trim(),
          category: safeCat,
          location: document.getElementById('spot-location').value.trim(),
          planB: document.getElementById('spot-plan-b')?.value.trim() || '',
          isPlanB: Boolean(document.getElementById('spot-is-plan-b')?.checked),
          alertNote: document.getElementById('spot-alert-note')?.value.trim() || '',
          cutoffAlert: cutoffVal,
          closingNote: cutoffVal,
          bookingStatus: document.getElementById('spot-booking-status')?.value || '',
          ...readSpotCostSplitPayload(),
          parkingInfo: document.getElementById('spot-parking-info')?.value.trim() || '',
          tollInfo: document.getElementById('spot-toll-info')?.value.trim() || '',
          mealType: shouldSaveSpotMealFields() ? document.getElementById('spot-meal-type')?.value || '' : '',
          actualMeal: shouldSaveSpotMealFields() ? document.getElementById('spot-actual-meal')?.value.trim() || '' : '',
          notes: document.getElementById('spot-notes').value.trim(),
          includeRefInJournal: Boolean(document.getElementById('spot-include-ref-in-journal')?.checked),
        };

        if (!spotData.name) return;

        const existingSpot = editId ? trip.itinerary.find((s) => s.id === editId) : null;
        let nextRefKey = existingSpot?.refImageRef || '';
        let nextRefFallback = existingSpot?.refImageFallback || '';
        if (draftSpotRefImage.removeExisting && existingSpot?.refImageRef) {
          await window.TravelStorage?.deleteImage?.(existingSpot.refImageRef);
          nextRefKey = '';
          nextRefFallback = '';
        }
        if (draftSpotRefImage.blob) {
          if (existingSpot?.refImageRef) {
            await window.TravelStorage?.deleteImage?.(existingSpot.refImageRef);
          }
          const resId = `spotref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          if (window.TravelStorage?.saveImage) {
            try {
              const savedImg = await window.TravelStorage.saveImage(trip.id, resId, draftSpotRefImage.blob, 'spot_ref');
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
          showToast(editId ? '已更新行程景點' : '已新增行程景點', 'success');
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
      const openTransitBtn = e.target.closest('[data-open-transit-leg]');
      if (openTransitBtn) {
        openTransitLegModal(openTransitBtn.dataset.openTransitLeg);
        return;
      }

      const legModeBtn = e.target.closest('[data-set-leg-mode]');
      if (legModeBtn) {
        const spotId = legModeBtn.dataset.legSpotId;
        const mode = legModeBtn.dataset.setLegMode;
        const trip = getActiveTrip();
        const target = (trip.itinerary || []).find((s) => s.id === spotId);
        if (target && ['walk', 'transit', 'drive'].includes(mode)) {
          const modeLabelMap = {
            walk: '🚶 步行',
            transit: '🚇 公交（地鐵優先）',
            drive: '🚗 駕車',
          };
          const changedModeLabel = modeLabelMap[mode] || mode;
          target.legTransportMode = mode;
          saveState();
          renderItinerary();

          const legEl = document.querySelector(`[data-leg-from-id="${CSS.escape(spotId)}"]`);
          const legTextEl = legEl?.querySelector('[data-leg-text]');
          if (legTextEl) {
            legTextEl.textContent = '正在重新計算路線時間…';
          }

          if (typeof window.TravelMapUI?.refreshTimelineLegs === 'function') {
            await window.TravelMapUI.refreshTimelineLegs({
              allowHeadless: true,
              cascadeTimeline: true,
              cascadeFromSpotId: spotId,
              changedModeLabel,
            });
          } else {
            recalculateActiveDayWithLegs(null, {
              cascadeFromSpotId: spotId,
              changedModeLabel,
            });
          }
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
          prefillExpenseForm({ title: cleanTitle, date: dayIso, category: expCat, amount: estAmt });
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
        const targetSpot = trip.itinerary.find((s) => s.id === id);
        if (targetSpot?.refImageRef) {
          window.TravelStorage?.deleteImage?.(targetSpot.refImageRef);
        }
        trip.itinerary = trip.itinerary.filter((s) => s.id !== id);
        saveState();
        renderAll();
        showToast('已刪除該行程景點', 'info');
      }
    });

    // Smart Packing List Generator Toggle & Actions
    document.getElementById('btn-toggle-smart-packing')?.addEventListener('click', () => {
      const panel = document.getElementById('packing-smart-panel');
      const btn = document.getElementById('btn-toggle-smart-packing');
      if (!panel) return;
      const willOpen = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !willOpen);
      if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) updateSmartPackingContextText();
    });

    document.getElementById('btn-smart-packing-merge')?.addEventListener('click', () => {
      applySmartPackingList('merge');
    });

    document.getElementById('btn-smart-packing-replace')?.addEventListener('click', () => {
      applySmartPackingList('replace');
    });

    // Packing List: Add, Toggle, Delete, Filter
    document.getElementById('packing-add-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const nameInput = document.getElementById('packing-item-name');
      const category = document.getElementById('packing-item-category').value;
      const qty = Math.max(1, Number(document.getElementById('packing-item-qty').value) || 1);
      const name = nameInput.value.trim();
      if (!name) return;

      trip.packing.push({
        id: uid('pack'),
        name,
        category,
        qty,
        checked: false,
      });

      nameInput.value = '';
      document.getElementById('packing-item-qty').value = '1';
      saveState();
      renderPacking();
      showToast('已加入行李清單', 'success');
    });

    document.getElementById('packing-filter-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-packing-filter]');
      if (!btn) return;
      uiState.packingFilter = btn.dataset.packingFilter;
      renderPacking();
    });

    document.getElementById('packing-list-container').addEventListener('change', (e) => {
      const checkbox = e.target.closest('[data-toggle-pack]');
      if (!checkbox) return;
      const trip = getActiveTrip();
      const item = trip.packing.find((i) => i.id === checkbox.dataset.togglePack);
      if (item) {
        item.checked = checkbox.checked;
        saveState();
        renderTripHeader();
        renderPacking();
        window.TravelReminders?.refresh?.();
      }
    });

    document.getElementById('packing-list-container').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-pack]');
      if (!delBtn) return;
      const trip = getActiveTrip();
      trip.packing = trip.packing.filter((i) => i.id !== delBtn.dataset.deletePack);
      saveState();
      renderPacking();
      showToast('已移除行李項目', 'info');
    });

    document.getElementById('btn-uncheck-all-packing').addEventListener('click', () => {
      const trip = getActiveTrip();
      trip.packing.forEach((i) => (i.checked = false));
      saveState();
      renderPacking();
      showToast('已重設所有行李勾選狀態', 'info');
    });

    document.getElementById('btn-clear-checked-packing').addEventListener('click', () => {
      const trip = getActiveTrip();
      const before = trip.packing.length;
      trip.packing = trip.packing.filter((i) => !i.checked);
      if (trip.packing.length === before) {
        showToast('目前沒有已勾選的項目', 'info');
        return;
      }
      saveState();
      renderPacking();
      showToast('已清除所有已勾選的行李項目', 'info');
    });

    // Currency & Exchange Rate Settings
    document.getElementById('trip-home-currency')?.addEventListener('change', (e) => {
      const trip = getActiveTrip();
      trip.homeCurrency = e.target.value;
      const cached = getCachedPairRate(trip.homeCurrency, getLocalCurrency());
      if (cached) {
        trip.exchangeRate = cached.rate;
        trip.rateUpdatedAt = cached.updatedAt;
        trip.rateSource = 'cache';
      } else {
        trip.exchangeRate = getReferenceRate(getLocalCurrency(), trip.homeCurrency);
        trip.rateSource = '';
      }
      saveState();
      renderAll();
      syncLiveExchangeRate({ allowCacheFallback: true });
    });

    document.getElementById('trip-local-currency')?.addEventListener('change', (e) => {
      const trip = getActiveTrip();
      trip.localCurrency = e.target.value;
      trip.defaultCurrency = e.target.value;
      const cached = getCachedPairRate(getHomeCurrency(), trip.localCurrency);
      if (cached) {
        trip.exchangeRate = cached.rate;
        trip.rateUpdatedAt = cached.updatedAt;
        trip.rateSource = 'cache';
      } else {
        trip.exchangeRate = getReferenceRate(trip.localCurrency, getHomeCurrency());
        trip.rateSource = '';
      }
      saveState();
      renderAll();
      syncLiveExchangeRate({ allowCacheFallback: true });
    });

    let rateInputTimer = null;
    document.getElementById('trip-exchange-rate')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (val > 0) {
        const trip = getActiveTrip();
        trip.exchangeRate = val;
        trip.rateSource = 'manual';
        clearTimeout(rateInputTimer);
        rateInputTimer = setTimeout(() => {
          saveState();
          renderTripHeader();
          renderExpenses();
        }, 300);
      }
    });

    document.getElementById('btn-reset-rate')?.addEventListener('click', () => {
      syncLiveExchangeRate({ allowCacheFallback: false });
    });

    document.getElementById('quick-convert-input')?.addEventListener('input', updateQuickConvertDisplay);
    document.getElementById('expense-amount')?.addEventListener('input', updateExpenseFormPreview);
    document.getElementById('expense-currency')?.addEventListener('change', updateExpenseFormPreview);

    // Expenses: Budget, Add/Edit, Delete, Filter
    let budgetInputTimer = null;
    document.getElementById('trip-budget-input').addEventListener('input', (e) => {
      const trip = getActiveTrip();
      trip.budget = Math.max(0, Number(e.target.value) || 0);
      clearTimeout(budgetInputTimer);
      budgetInputTimer = setTimeout(() => {
        saveState();
        renderExpenses();
      }, 300);
    });

    document.getElementById('expense-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const editId = document.getElementById('expense-edit-id').value;
      const currency = document.getElementById('expense-currency')?.value || getHomeCurrency();
      const home = getHomeCurrency();
      const rateToHome = getRateToHome(currency);

      const parsedAmt = Number(document.getElementById('expense-amount').value);
      const expenseData = {
        date: document.getElementById('expense-date').value,
        category: document.getElementById('expense-category').value,
        title: document.getElementById('expense-title').value.trim(),
        amount: Number.isFinite(parsedAmt) && parsedAmt > 0 ? Math.round(parsedAmt * 100) / 100 : 0,
        currency,
        rateToHome,
        method: document.getElementById('expense-method').value,
      };

      if (!expenseData.title) return;
      if (!expenseData.amount) {
        showToast('請輸入大於 0 的有效金額', 'error');
        return;
      }

      if (editId) {
        const idx = trip.expenses.findIndex((item) => item.id === editId);
        if (idx !== -1) {
          trip.expenses[idx] = { ...trip.expenses[idx], ...expenseData };
          showToast('已更新旅費紀錄', 'success');
        }
        resetExpenseForm();
      } else {
        trip.expenses.push({ id: uid('exp'), ...expenseData });
        document.getElementById('expense-title').value = '';
        document.getElementById('expense-amount').value = '';
        updateExpenseFormPreview();
        showToast('已新增一筆旅費', 'success');
      }

      saveState();
      renderTripHeader();
      renderExpenses();
    });

    document.getElementById('btn-cancel-expense-edit').addEventListener('click', resetExpenseForm);

    document.getElementById('expense-breakdown-mode-toggle')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-breakdown-mode]');
      if (!btn) return;
      uiState.expenseBreakdownMode = btn.dataset.breakdownMode === 'mop' ? 'mop' : 'local';
      renderExpenses();
    });

    document.getElementById('expense-filter-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-expense-filter]');
      if (!btn) return;
      uiState.expenseFilter = btn.dataset.expenseFilter;
      renderExpenses();
    });

    document.getElementById('expense-list-container').addEventListener('click', (e) => {
      const trip = getActiveTrip();
      const editBtn = e.target.closest('[data-edit-expense]');
      if (editBtn) {
        const item = trip.expenses.find((x) => x.id === editBtn.dataset.editExpense);
        if (!item) return;
        document.getElementById('expense-edit-id').value = item.id;
        document.getElementById('expense-date').value = item.date || trip.startDate;
        document.getElementById('expense-category').value = item.category || '餐飲美食';
        document.getElementById('expense-title').value = item.title || '';
        document.getElementById('expense-amount').value = item.amount || '';
        const curSel = document.getElementById('expense-currency');
        if (curSel && item.currency) {
          if (!Array.from(curSel.options).some((o) => o.value === item.currency) && CURRENCIES[item.currency]) {
            const opt = document.createElement('option');
            opt.value = item.currency;
            opt.textContent = `${item.currency} ${CURRENCIES[item.currency].name}`;
            curSel.appendChild(opt);
          }
          curSel.value = item.currency;
        }
        document.getElementById('expense-method').value = item.method || '現金';
        document.getElementById('expense-form-title').textContent = '編輯旅費紀錄';
        document.getElementById('btn-submit-expense').textContent = '更新';
        document.getElementById('btn-cancel-expense-edit').classList.remove('hidden');
        updateExpenseFormPreview();
        document.getElementById('expense-title').focus();
        return;
      }

      const delBtn = e.target.closest('[data-delete-expense]');
      if (delBtn) {
        const id = delBtn.dataset.deleteExpense;
        trip.expenses = trip.expenses.filter((x) => x.id !== id);
        if (document.getElementById('expense-edit-id').value === id) {
          resetExpenseForm();
        }
        saveState();
        renderTripHeader();
        renderExpenses();
        showToast('已刪除該筆旅費紀錄', 'info');
      }
    });
  }

  function resetExpenseForm() {
    const trip = getActiveTrip();
    const editIdEl = document.getElementById('expense-edit-id');
    if (editIdEl) editIdEl.value = '';
    const dateEl = document.getElementById('expense-date');
    if (dateEl) dateEl.value = trip.startDate || formatDateInput(new Date());
    const titleEl = document.getElementById('expense-title');
    if (titleEl) titleEl.value = '';
    const amtEl = document.getElementById('expense-amount');
    if (amtEl) amtEl.value = '';
    const formTitleEl = document.getElementById('expense-form-title');
    if (formTitleEl) formTitleEl.textContent = '新增一筆旅費';
    const submitBtn = document.getElementById('btn-submit-expense');
    if (submitBtn) submitBtn.textContent = '＋ 記帳';
    document.getElementById('btn-cancel-expense-edit')?.classList.add('hidden');
    updateExpenseFormPreview();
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
      trip.itinerary.push(targetSpot);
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

  function importSpotsBatch(spotsArray, options = {}) {
    if (!Array.isArray(spotsArray) || spotsArray.length === 0) return 0;
    const trip = getActiveTrip();
    const validCategories = getAllSpotCategoryNames();

    if (options.replaceExisting) {
      trip.itinerary = [];
    }

    let maxImportedDay = 1;
    let addedCount = 0;

    for (const raw of spotsArray) {
      const name = String(raw?.name || '').trim();
      if (!name) continue;
      const day = Math.min(Math.max(Math.round(Number(raw?.day) || 1), 1), 60);
      if (day > maxImportedDay) maxImportedDay = day;

      const timeMatch = String(raw?.time || '').match(/(\d{1,2}):(\d{2})/);
      const time = timeMatch
        ? `${String(Math.min(23, Math.max(0, Number(timeMatch[1])))).padStart(2, '0')}:${String(Math.min(59, Math.max(0, Number(timeMatch[2])))).padStart(2, '0')}`
        : '10:00';

      const normCat = normalizeSpotCategory(raw?.category);
      const spot = {
        id: uid('spot'),
        day,
        time,
        name,
        category: validCategories.includes(normCat) ? normCat : '景點體驗',
        location: String(raw?.address || raw?.location || '').trim(),
        notes: String(raw?.notes || '').trim(),
      };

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

      trip.itinerary.push(spot);
      addedCount++;
    }

    // Automatically extend trip endDate if imported itinerary spans more days
    if (addedCount > 0 && maxImportedDay > getTripDays()) {
      const startObj = parseDate(trip.startDate) || new Date();
      const newEndObj = new Date(startObj);
      newEndObj.setDate(newEndObj.getDate() + (maxImportedDay - 1));
      trip.endDate = formatDateInput(newEndObj);
    }

    if (addedCount > 0) {
      // AI 匯入完成後，自動依備註停留時長與錨點規則校準每一天的時間軸
      const daysAfterImport = getTripDays();
      for (let d = 1; d <= daysAfterImport; d++) {
        const daySpots = getSortedDaySpots(d, trip);
        if (daySpots.length >= 2) {
          recalculateDayTimeline(daySpots, trip);
          daySpots.forEach((s, idx) => {
            s.order = idx;
          });
        }
      }
      uiState.activeDay = 1;
      saveState();
      renderAll();
      window.TravelMapUI?.refresh?.();
    }

    return addedCount;
  }

  function setActiveDay(dayNum) {
    const totalDays = getTripDays();
    const target = Math.min(Math.max(Number(dayNum) || 1, 1), totalDays);
    uiState.activeDay = target;
    renderItinerary();
    window.TravelMapUI?.refresh?.();
  }

  function preserveLocalMediaRefs(prevStore, nextStore) {
    if (!prevStore?.trips || !nextStore?.trips) return;
    const prevById = new Map(prevStore.trips.map((t) => [t.id, t]));
    for (const nextTrip of nextStore.trips) {
      const prevTrip = prevById.get(nextTrip.id);
      if (!prevTrip) continue;

      // 保留本機既有憑證截圖（IndexedDB imageRef / dataUrl，含去程與回程）
      const mergeLocalImageArray = (prevImgs, nextImgs) => {
        if (!Array.isArray(prevImgs) || prevImgs.length === 0) return nextImgs;
        if (!Array.isArray(nextImgs) || nextImgs.length === 0) return prevImgs;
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

      // 保留本機既有手帳拍立得照片（IndexedDB imageRef / dataUrl，對應 trip.journal.days[dayKey].photos）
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
            nextTrip.journal.days[dayKey].photos = prevArr;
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
          if (!spot.refImageRef && prevSpot.refImageRef) {
            spot.refImageRef = prevSpot.refImageRef;
          }
          if (!spot.refImageFallback && prevSpot.refImageFallback) {
            spot.refImageFallback = prevSpot.refImageFallback;
          }
        }
      }
    }
  }

  function applyCloudStore(incomingStore, cloudUpdatedAt = Date.now()) {
    const { store: normalized } = normalizeStore(incomingStore);
    preserveLocalMediaRefs(store, normalized);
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

  function prefillExpenseForm({ title = '', date = '', category = '', amount = '' } = {}) {
    switchMainTab('manager');
    switchSubTab('expenses');
    resetExpenseForm();

    const titleEl = document.getElementById('expense-title');
    const dateEl = document.getElementById('expense-date');
    const catEl = document.getElementById('expense-category');
    const curEl = document.getElementById('expense-currency');
    const amtEl = document.getElementById('expense-amount');

    if (titleEl && title) titleEl.value = String(title).trim();
    if (dateEl && /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) {
      dateEl.value = date;
    }
    if (catEl && category && Array.from(catEl.options).some((o) => o.value === category)) {
      catEl.value = category;
    }
    if (curEl) {
      const localCur = getLocalCurrency();
      if (Array.from(curEl.options).some((o) => o.value === localCur)) {
        curEl.value = localCur;
      }
    }
    const parsedAmt = Number(amount);
    if (amtEl) amtEl.value = Number.isFinite(parsedAmt) && parsedAmt > 0 ? String(parsedAmt) : '';
    updateExpenseFormPreview();

    requestAnimationFrame(() => {
      document.getElementById('expense-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      amtEl?.focus();
    });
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

  // Transit Leg Modal (Boarding / Transfers / Alighting Stations)
  function collectTransitTransfersFromDom() {
    const rows = Array.from(document.querySelectorAll('#transit-transfers-list [data-transfer-row]'));
    return rows.map((row) => ({
      station: row.querySelector('[data-transfer-station]')?.value?.trim() || '',
      line: row.querySelector('[data-transfer-line]')?.value?.trim() || '',
    }));
  }

  function updateTransitLegPreview() {
    const previewEl = document.getElementById('transit-leg-preview');
    if (!previewEl) return;
    const draft = normalizeTransitLeg({
      boardStation: document.getElementById('transit-board-station')?.value || '',
      boardLine: document.getElementById('transit-board-line')?.value || '',
      transfers: collectTransitTransfersFromDom(),
      alightStation: document.getElementById('transit-alight-station')?.value || '',
      minutes: document.getElementById('transit-leg-minutes')?.value || '',
      walkBeforeMinutes: document.getElementById('transit-walk-before')?.value || '',
      walkAfterMinutes: document.getElementById('transit-walk-after')?.value || '',
      memo: document.getElementById('transit-leg-memo')?.value || '',
      hasElevator: Boolean(document.getElementById('transit-leg-has-elevator')?.checked),
      fare: document.getElementById('transit-leg-fare')?.value || '',
    });
    previewEl.textContent = draft
      ? formatTransitLegSummary(draft, { compact: false, includeMinutes: true })
      : '🚇 填寫上車站與下車站後，將自動組成轉乘路線條';
  }

  function renderTransitTransferRows(transfers = []) {
    const listEl = document.getElementById('transit-transfers-list');
    if (!listEl) return;
    if (!Array.isArray(transfers) || transfers.length === 0) {
      listEl.innerHTML =
        '<div class="text-[11px] text-ink-light px-3 py-2 rounded-xl bg-cream-100/70 border border-dashed border-cream-300">目前為「直達」（0 站中轉），如需轉車請點右上角「+ 新增中轉站」</div>';
      updateTransitLegPreview();
      return;
    }
    listEl.innerHTML = transfers
      .map(
        (tr, idx) => `
          <div data-transfer-row class="flex items-center gap-1.5">
            <span class="text-[11px] text-ink-muted w-5 text-center shrink-0">${idx + 1}.</span>
            <input
              type="text"
              data-transfer-station
              value="${escapeHtml(tr.station || '')}"
              placeholder="中轉站（如：表參道）"
              class="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white border border-cream-300 text-xs text-ink placeholder:text-ink-light focus:outline-none focus:border-forest-sage"
            />
            <input
              type="text"
              data-transfer-line
              value="${escapeHtml(tr.line || '')}"
              placeholder="換乘路線（選填）"
              class="w-28 sm:w-32 px-2.5 py-1.5 rounded-xl bg-white border border-cream-300 text-xs text-ink placeholder:text-ink-light focus:outline-none focus:border-forest-sage"
            />
            <button
              type="button"
              data-remove-transfer-row="${idx}"
              class="w-7 h-7 rounded-lg text-ink-light hover:text-forest-rose-dark hover:bg-forest-rose-soft/70 transition-colors shrink-0"
              title="移除此中轉站"
            >✕</button>
          </div>
        `
      )
      .join('');
    updateTransitLegPreview();
  }

  function openTransitLegModal(spotId) {
    const trip = getActiveTrip();
    const daySpots = getSortedDaySpots(uiState.activeDay, trip);
    const idx = daySpots.findIndex((s) => s.id === spotId);
    const target = idx >= 0 ? daySpots[idx] : (trip.itinerary || []).find((s) => s.id === spotId);
    if (!target) return;
    const nextSpot = idx >= 0 && idx < daySpots.length - 1 ? daySpots[idx + 1] : null;

    const modal = document.getElementById('transit-leg-modal');
    if (!modal) return;

    document.getElementById('transit-leg-spot-id').value = target.id;
    const subtitleEl = document.getElementById('transit-leg-modal-subtitle');
    if (subtitleEl) {
      subtitleEl.textContent = nextSpot
        ? `${target.name} ➔ ${nextSpot.name}`
        : `${target.name}（出發站點設定）`;
    }

    const existing = normalizeTransitLeg(target.transitLeg);
    document.getElementById('transit-board-station').value = existing?.boardStation || '';
    document.getElementById('transit-board-line').value = existing?.boardLine || '';
    document.getElementById('transit-alight-station').value = existing?.alightStation || '';
    document.getElementById('transit-leg-minutes').value = existing?.minutes || '';
    document.getElementById('transit-walk-before').value = existing?.walkBeforeMinutes || '';
    document.getElementById('transit-walk-after').value = existing?.walkAfterMinutes || '';
    const memoEl = document.getElementById('transit-leg-memo');
    const elevEl = document.getElementById('transit-leg-has-elevator');
    const fareEl = document.getElementById('transit-leg-fare');
    if (memoEl) memoEl.value = existing?.memo || '';
    if (elevEl) elevEl.checked = Boolean(existing?.hasElevator);
    if (fareEl) fareEl.value = existing?.fare || '';
    document.getElementById('btn-transit-to-expense')?.classList.toggle('hidden', !(existing?.fare > 0));
    renderTransitTransferRows(existing?.transfers || []);

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.getElementById('transit-board-station')?.focus();
  }

  function closeTransitLegModal() {
    const modal = document.getElementById('transit-leg-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  document.getElementById('btn-close-transit-leg-modal')?.addEventListener('click', closeTransitLegModal);
  document.getElementById('btn-cancel-transit-leg')?.addEventListener('click', closeTransitLegModal);

  document.getElementById('btn-add-transit-transfer')?.addEventListener('click', () => {
    const current = collectTransitTransfersFromDom();
    current.push({ station: '', line: '' });
    renderTransitTransferRows(current);
    const inputs = document.querySelectorAll('#transit-transfers-list [data-transfer-station]');
    inputs[inputs.length - 1]?.focus();
  });

  document.getElementById('transit-transfers-list')?.addEventListener('click', (e) => {
    const rmBtn = e.target.closest('[data-remove-transfer-row]');
    if (!rmBtn) return;
    const rmIdx = Number(rmBtn.dataset.removeTransferRow);
    const current = collectTransitTransfersFromDom();
    if (Number.isFinite(rmIdx) && rmIdx >= 0 && rmIdx < current.length) {
      current.splice(rmIdx, 1);
      renderTransitTransferRows(current);
    }
  });

  document.getElementById('transit-leg-form')?.addEventListener('input', updateTransitLegPreview);

  document.getElementById('btn-clear-transit-leg')?.addEventListener('click', () => {
    const spotId = document.getElementById('transit-leg-spot-id')?.value;
    const trip = getActiveTrip();
    const target = (trip.itinerary || []).find((s) => s.id === spotId);
    if (target) {
      delete target.transitLeg;
      saveState();
      renderItinerary();
      window.TravelMapUI?.refreshTimelineLegs?.({ cascadeTimeline: false });
      window.TravelMapUI?.renderMapSpotOrderList?.();
      window.TravelJournal?.render?.();
      showToast('已清除此段上下車站與中轉站設定', 'info');
    }
    closeTransitLegModal();
  });

  document.getElementById('transit-leg-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const spotId = document.getElementById('transit-leg-spot-id')?.value;
    const trip = getActiveTrip();
    const target = (trip.itinerary || []).find((s) => s.id === spotId);
    if (!target) {
      closeTransitLegModal();
      return;
    }

    const normalized = normalizeTransitLeg({
      boardStation: document.getElementById('transit-board-station')?.value || '',
      boardLine: document.getElementById('transit-board-line')?.value || '',
      transfers: collectTransitTransfersFromDom(),
      alightStation: document.getElementById('transit-alight-station')?.value || '',
      minutes: document.getElementById('transit-leg-minutes')?.value || '',
      walkBeforeMinutes: document.getElementById('transit-walk-before')?.value || '',
      walkAfterMinutes: document.getElementById('transit-walk-after')?.value || '',
      memo: document.getElementById('transit-leg-memo')?.value || '',
      hasElevator: Boolean(document.getElementById('transit-leg-has-elevator')?.checked),
      fare: document.getElementById('transit-leg-fare')?.value || '',
    });

    if (normalized) {
      target.transitLeg = normalized;
      target.legTransportMode = 'transit';
    } else {
      delete target.transitLeg;
    }

    saveState();
    closeTransitLegModal();
    renderItinerary();

    const walkTotal = getTransitLegWalkMinutes(normalized);
    if (normalized?.minutes) {
      const totalMins = normalized.minutes + walkTotal;
      recalculateActiveDayWithLegs(null, {
        cascadeFromSpotId: spotId,
        changedModeLabel:
          walkTotal > 0
            ? `🚇 地鐵＋步行（共 ${totalMins} 分鐘）`
            : `🚇 地鐵站點（約 ${totalMins} 分鐘）`,
      });
    } else if (walkTotal > 0) {
      const modeLabel = `🚇 公交＋自訂步行 ${walkTotal} 分鐘`;
      if (typeof window.TravelMapUI?.refreshTimelineLegs === 'function') {
        await window.TravelMapUI.refreshTimelineLegs({
          allowHeadless: true,
          cascadeTimeline: true,
          cascadeFromSpotId: spotId,
          changedModeLabel: modeLabel,
        });
      } else {
        recalculateActiveDayWithLegs(null, {
          cascadeFromSpotId: spotId,
          changedModeLabel: modeLabel,
        });
      }
    } else {
      window.TravelMapUI?.refreshTimelineLegs?.({ cascadeTimeline: false });
      showToast(normalized ? '已更新上下車站與中轉站' : '已清除站點設定', 'success');
    }

    window.TravelMapUI?.renderMapSpotOrderList?.();
    window.TravelJournal?.render?.();
  });

  // Expose shared bridge for journal.js, advisor.js, vouchers.js, reminders.js, map-ui.js & cloud-sync.js
  function buildAgeOptionsHtml(selectedVal, allowAdultStudent) {
    let opts = `<option value="">未指定</option>`;
    if (allowAdultStudent) {
      opts += `<option value="18+"${selectedVal === '18+' ? ' selected' : ''}>18+ 在學</option>`;
    }
    for (let age = 0; age <= 17; age++) {
      const valStr = String(age);
      const label = age === 0 ? '0 歲（嬰兒）' : `${age} 歲`;
      opts += `<option value="${valStr}"${selectedVal === valStr ? ' selected' : ''}>${label}</option>`;
    }
    return opts;
  }

  function updateTripTravelerAgeHint(studentAges, childAges) {
    const hintEl = document.getElementById('trip-traveler-age-hint');
    if (!hintEl) return;
    const country = document.getElementById('trip-modal-country')?.value || '';
    const filledNums = [...studentAges, ...childAges]
      .filter((v) => v !== '' && v !== '18+' && Number.isFinite(Number(v)))
      .map(Number);
    const has18Plus = studentAges.includes('18+');

    if (filledNums.length === 0 && !has18Plus) {
      hintEl.textContent = '💡 依主要購票身分分組即可；選填歲數可自動提示當地交通與門票分界。';
      return;
    }

    const notes = [];
    if (country === '中國內地') {
      if (filledNums.some((a) => a < 2)) notes.push('未滿 2 歲屬嬰兒機票');
      if (filledNums.some((a) => a >= 2 && a < 12)) notes.push('2–11 歲多為機票兒童票');
      if (filledNums.some((a) => a >= 6 && a < 14)) notes.push('6–13 歲可買內地高鐵兒童票');
      if (filledNums.some((a) => a >= 12 && a < 18)) notes.push('12+ 機票／14+ 高鐵多算成人票，景區仍享未成年半價');
      if (has18Plus) notes.push('18+ 在學建議帶學生證備查');
    } else if (country === '日本') {
      if (filledNums.some((a) => a < 6)) notes.push('未滿 6 歲多數鐵道免票（不佔座）');
      if (filledNums.some((a) => a >= 6 && a < 12)) notes.push('6–11 歲（小學生）多為兒童半價');
      if (filledNums.some((a) => a >= 12 && a < 18)) notes.push('12 歲以上中學生起鐵道多算大人運賃，部分景點有中／高生票');
      if (has18Plus) notes.push('大學生部分美術館／設施需出示學生證');
    } else if (country === '韓國') {
      if (filledNums.some((a) => a < 6)) notes.push('未滿 6 歲多數大眾交通免費');
      if (filledNums.some((a) => a >= 6 && a < 13)) notes.push('6–12 歲多適用兒童票價');
      if (filledNums.some((a) => a >= 13 && a < 19)) notes.push('13–18 歲青少年交通卡／景區可享青少年優惠');
      if (has18Plus) notes.push('18+ 在學依各景點規定出示學生證');
    } else {
      if (filledNums.some((a) => a < 2)) notes.push('未滿 2 歲屬嬰兒機票');
      if (filledNums.some((a) => a >= 2 && a < 12)) notes.push('2–11 歲多適用航空與景區兒童票');
      if (filledNums.some((a) => a >= 12 && a < 18)) notes.push('12–17 歲多數機票算成人，景區可留意青少年／學生優惠');
      if (has18Plus) notes.push('18+ 在學建議隨身攜帶學生證');
    }

    hintEl.textContent = notes.length > 0
      ? `💡 ${country ? `${country}參考：` : '參考：'}${notes.join('；')}。`
      : '💡 各地區交通與景區年齡認定不同，建議行前再核對官網規定。';
  }

  function renderTripModalTravelerAges(students, children, studentAges = [], childAges = []) {
    const wrapEl = document.getElementById('trip-traveler-ages-wrap');
    const listEl = document.getElementById('trip-traveler-ages-list');
    if (!wrapEl || !listEl) return;

    const totalMinorOrStudent = students + children;
    if (totalMinorOrStudent <= 0) {
      wrapEl.classList.add('hidden');
      listEl.innerHTML = '';
      return;
    }

    wrapEl.classList.remove('hidden');
    const normStu = normalizeAgeList(studentAges, students, true);
    const normChi = normalizeAgeList(childAges, children, false);
    const chips = [];

    for (let i = 0; i < students; i++) {
      chips.push(`
        <label class="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-cream-50 border border-cream-300 text-[11px] text-ink">
          <span class="text-ink-muted font-medium">青${i + 1}</span>
          <select data-traveler-age-role="student" data-traveler-age-idx="${i}" class="bg-transparent text-[11px] font-medium text-ink focus:outline-none cursor-pointer">
            ${buildAgeOptionsHtml(normStu[i], true)}
          </select>
        </label>
      `);
    }
    for (let i = 0; i < children; i++) {
      chips.push(`
        <label class="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-cream-50 border border-cream-300 text-[11px] text-ink">
          <span class="text-ink-muted font-medium">童${i + 1}</span>
          <select data-traveler-age-role="child" data-traveler-age-idx="${i}" class="bg-transparent text-[11px] font-medium text-ink focus:outline-none cursor-pointer">
            ${buildAgeOptionsHtml(normChi[i], false)}
          </select>
        </label>
      `);
    }
    listEl.innerHTML = chips.join('');
    updateTripTravelerAgeHint(normStu, normChi);
  }

  function readTripModalTravelerAges(students, children) {
    const studentAges = Array(students).fill('');
    const childAges = Array(children).fill('');
    document.querySelectorAll('#trip-traveler-ages-list [data-traveler-age-role]').forEach((sel) => {
      const role = sel.dataset.travelerAgeRole;
      const idx = Number(sel.dataset.travelerAgeIdx);
      if (role === 'student' && idx >= 0 && idx < students) {
        studentAges[idx] = sel.value || '';
      } else if (role === 'child' && idx >= 0 && idx < children) {
        childAges[idx] = sel.value || '';
      }
    });
    return { studentAges, childAges };
  }

  function setTripModalTravelers(t) {
    const safe = {
      adults: Math.max(1, Math.min(20, Number(t?.adults ?? 1) || 1)),
      students: Math.max(0, Math.min(20, Number(t?.students ?? 0) || 0)),
      children: Math.max(0, Math.min(20, Number(t?.children ?? 0) || 0)),
    };
    ['adults', 'students', 'children'].forEach((k) => {
      const inp = document.getElementById(`trip-traveler-${k}`);
      const valEl = document.getElementById(`trip-traveler-${k}-val`);
      if (inp) inp.value = String(safe[k]);
      if (valEl) valEl.textContent = String(safe[k]);
    });
    renderTripModalTravelerAges(
      safe.students,
      safe.children,
      t?.studentAges || [],
      t?.childAges || []
    );
  }

  function readTripModalTravelers() {
    const adults = Math.max(1, Number(document.getElementById('trip-traveler-adults')?.value) || 1);
    const students = Math.max(0, Number(document.getElementById('trip-traveler-students')?.value) || 0);
    const children = Math.max(0, Number(document.getElementById('trip-traveler-children')?.value) || 0);
    const { studentAges, childAges } = readTripModalTravelerAges(students, children);
    return { adults, students, children, studentAges, childAges };
  }

  document.getElementById('trip-modal')?.addEventListener('change', (e) => {
    if (e.target.matches('[data-traveler-age-role]') || e.target.id === 'trip-modal-country') {
      const cur = readTripModalTravelers();
      updateTripTravelerAgeHint(cur.studentAges, cur.childAges);
    }
  });

  document.getElementById('trip-modal')?.addEventListener('click', (e) => {
    const presetBtn = e.target.closest('[data-traveler-preset]');
    if (presetBtn) {
      const [a, s, c] = String(presetBtn.dataset.travelerPreset || '1,0,0').split(',').map(Number);
      const prev = readTripModalTravelers();
      setTripModalTravelers({
        adults: a,
        students: s,
        children: c,
        studentAges: prev.studentAges,
        childAges: prev.childAges,
      });
      return;
    }
    const stepBtn = e.target.closest('[data-traveler-step]');
    if (stepBtn) {
      const [key, deltaStr] = String(stepBtn.dataset.travelerStep || '').split(':');
      const delta = Number(deltaStr) || 0;
      const cur = readTripModalTravelers();
      if (key in cur) {
        cur[key] = Math.max(key === 'adults' ? 1 : 0, Math.min(20, cur[key] + delta));
        setTripModalTravelers(cur);
      }
    }
  });

  // Expense Fare Calculator (for multi-traveler trips with optional age-based rule switching)
  function formatTravelerAgeTag(v) {
    if (v === '18+') return '18+在學';
    if (v === '0') return '0歲嬰兒';
    if (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v))) return `${v}歲`;
    return '';
  }

  let expenseFareCalcMode = 'same';
  let expenseFareCalcRule = 'general';

  function computeExpenseFareBuckets(trip, t, rule) {
    const country = trip?.country || '';
    const stuAges = t.studentAges || [];
    const chiAges = t.childAges || [];
    const stuTags = stuAges.map(formatTravelerAgeTag).filter(Boolean);
    const chiTags = chiAges.map(formatTravelerAgeTag).filter(Boolean);

    if (rule === 'general') {
      const hasAnyAge = stuTags.length > 0 || chiTags.length > 0;
      const hint = hasAnyAge
        ? `💡 目前依旅程分組計算（${[...stuTags, ...chiTags].join('、')}）。若購買機票或高鐵，可切換上方「計費規則」自動重分。`
        : '';
      return {
        adultCount: t.adults,
        adultAges: [],
        midLabel: '學生單價',
        midCount: t.students,
        midAges: stuTags,
        midFactor: 0.8,
        midPlaceholder: '預設8折 · 免費填0',
        lowLabel: '兒童單價',
        lowCount: t.children,
        lowAges: chiTags,
        lowFactor: 0.5,
        lowPlaceholder: '預設5折 · 免費填0',
        freeLabel: '免票',
        freeCount: 0,
        freeAges: [],
        freeFactor: 0,
        freePlaceholder: '預設0',
        hint,
      };
    }

    const adultAges = [];
    const midAges = [];
    const lowAges = [];
    const freeAges = [];
    let adultCount = t.adults;
    let midCount = 0;
    let lowCount = 0;
    let freeCount = 0;
    let hasUnfilled = false;

    const classify = (rawAge, fallbackBucket) => {
      if (rawAge === '' || rawAge === null || rawAge === undefined) {
        hasUnfilled = true;
        if (fallbackBucket === 'mid') midCount += 1;
        else lowCount += 1;
        return;
      }
      if (rawAge === '18+') {
        adultCount += 1;
        adultAges.push('18+在學');
        return;
      }
      const age = Number(rawAge);
      if (rule === 'flight') {
        if (age >= 12) {
          adultCount += 1;
          adultAges.push(`${age}歲`);
        } else if (age >= 2) {
          lowCount += 1;
          lowAges.push(`${age}歲`);
        } else {
          freeCount += 1;
          freeAges.push(formatTravelerAgeTag(rawAge));
        }
      } else {
        // rail rule
        if (country === '中國內地') {
          if (age >= 14) {
            adultCount += 1;
            adultAges.push(`${age}歲`);
          } else if (age >= 6) {
            lowCount += 1;
            lowAges.push(`${age}歲`);
          } else {
            freeCount += 1;
            freeAges.push(formatTravelerAgeTag(rawAge));
          }
        } else if (country === '日本') {
          if (age >= 12) {
            adultCount += 1;
            adultAges.push(`${age}歲`);
          } else if (age >= 6) {
            lowCount += 1;
            lowAges.push(`${age}歲`);
          } else {
            freeCount += 1;
            freeAges.push(formatTravelerAgeTag(rawAge));
          }
        } else {
          if (age >= 19) {
            adultCount += 1;
            adultAges.push(`${age}歲`);
          } else if (age >= 13) {
            midCount += 1;
            midAges.push(`${age}歲`);
          } else if (age >= 6) {
            lowCount += 1;
            lowAges.push(`${age}歲`);
          } else {
            freeCount += 1;
            freeAges.push(formatTravelerAgeTag(rawAge));
          }
        }
      }
    };

    for (let i = 0; i < t.students; i++) classify(stuAges[i], 'mid');
    for (let i = 0; i < t.children; i++) classify(chiAges[i], 'low');

    let hint = '';
    if (rule === 'flight') {
      hint = '✈️ 機票規則：12 歲以上計入成人票、2–11 歲計為兒童票（預設75折）、0–1 歲計為嬰兒票（預設1折）。';
    } else if (country === '中國內地') {
      hint = '🚄 內地高鐵規則：14 歲以上成人票、6–13 歲兒童票（5折）、未滿 6 歲免票（不佔座預設 0）。';
    } else if (country === '日本') {
      hint = '🚄 日本鐵道規則：12 歲以上大人運賃、6–11 歲兒童半價、未滿 6 歲免票（預設 0）。';
    } else {
      hint = '🚄 鐵道通用規則：依各年齡層分組試算，免票兒童可直接填 0。';
    }
    if (hasUnfilled) hint += '（未填歲數的成員暫依原分組計算）';

    return {
      adultCount,
      adultAges,
      midLabel: rule === 'flight' ? '青年／未指定' : '青少年票',
      midCount,
      midAges,
      midFactor: rule === 'flight' ? 1 : 0.8,
      midPlaceholder: rule === 'flight' ? '未填歲數' : '預設8折',
      lowLabel: rule === 'flight' ? '兒童機票' : '兒童票',
      lowCount,
      lowAges,
      lowFactor: rule === 'flight' ? 0.75 : 0.5,
      lowPlaceholder: rule === 'flight' ? '預設75折 · 可自訂' : '預設5折 · 免費填0',
      freeLabel: rule === 'flight' ? '嬰兒票' : '免票兒童',
      freeCount,
      freeAges,
      freeFactor: rule === 'flight' ? 0.1 : 0,
      freePlaceholder: rule === 'flight' ? '預設1折 · 可填0' : '預設0',
      hint,
    };
  }

  function updateExpenseFareCalcPreview() {
    const trip = getActiveTrip();
    const t = normalizeTripTravelers(trip);
    const adultPrice = Math.max(0, Number(document.getElementById('fare-calc-adult')?.value) || 0);
    const stuInput = document.getElementById('fare-calc-student');
    const chiInput = document.getElementById('fare-calc-child');
    const freeInput = document.getElementById('fare-calc-free');
    const ruleRow = document.getElementById('fare-calc-rule-row');
    const hintEl = document.getElementById('fare-calc-age-hint');

    const activeRule = expenseFareCalcMode === 'tiered' ? expenseFareCalcRule : 'general';
    const b = computeExpenseFareBuckets(trip, t, activeRule);

    if (ruleRow) {
      ruleRow.classList.toggle('hidden', expenseFareCalcMode !== 'tiered' || (t.students + t.children <= 0));
    }

    const setElText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setElText('fare-calc-adult-count', String(expenseFareCalcMode === 'same' ? t.total : b.adultCount));
    setElText('fare-calc-adult-ages', expenseFareCalcMode === 'tiered' && b.adultAges.length ? ` · 含${b.adultAges.join(', ')}` : '');

    setElText('fare-calc-student-label', b.midLabel);
    setElText('fare-calc-student-count', String(b.midCount));
    setElText('fare-calc-student-ages', b.midAges.length ? ` · ${b.midAges.join(', ')}` : '');
    if (stuInput) stuInput.placeholder = b.midPlaceholder;

    setElText('fare-calc-child-label', b.lowLabel);
    setElText('fare-calc-child-count', String(b.lowCount));
    setElText('fare-calc-child-ages', b.lowAges.length ? ` · ${b.lowAges.join(', ')}` : '');
    if (chiInput) chiInput.placeholder = b.lowPlaceholder;

    setElText('fare-calc-free-label', b.freeLabel);
    setElText('fare-calc-free-count', String(b.freeCount));
    setElText('fare-calc-free-ages', b.freeAges.length ? ` · ${b.freeAges.join(', ')}` : '');
    if (freeInput) freeInput.placeholder = b.freePlaceholder;

    document.getElementById('fare-calc-student-wrap')?.classList.toggle('hidden', expenseFareCalcMode !== 'tiered' || b.midCount <= 0);
    document.getElementById('fare-calc-child-wrap')?.classList.toggle('hidden', expenseFareCalcMode !== 'tiered' || b.lowCount <= 0);
    document.getElementById('fare-calc-free-wrap')?.classList.toggle('hidden', expenseFareCalcMode !== 'tiered' || b.freeCount <= 0);

    if (hintEl) {
      if (expenseFareCalcMode === 'tiered' && b.hint) {
        hintEl.textContent = b.hint;
        hintEl.classList.remove('hidden');
      } else {
        hintEl.textContent = '';
        hintEl.classList.add('hidden');
      }
    }

    const activeExpCur = document.getElementById('expense-currency')?.value || getLocalCurrency();
    const isZeroDecimalCur = ['JPY', 'KRW', 'VND', 'TWD'].includes(activeExpCur);
    const roundUnitPrice = (val) => (isZeroDecimalCur ? Math.round(val) : Math.round(val * 100) / 100);

    let total = 0;
    if (expenseFareCalcMode === 'same') {
      total = adultPrice * t.total;
      if (stuInput) stuInput.disabled = true;
      if (chiInput) chiInput.disabled = true;
      if (freeInput) freeInput.disabled = true;
    } else {
      if (stuInput) stuInput.disabled = false;
      if (chiInput) chiInput.disabled = false;
      if (freeInput) freeInput.disabled = false;
      const midPrice =
        stuInput && stuInput.value !== '' ? Math.max(0, Number(stuInput.value) || 0) : roundUnitPrice(adultPrice * b.midFactor);
      const lowPrice =
        chiInput && chiInput.value !== '' ? Math.max(0, Number(chiInput.value) || 0) : roundUnitPrice(adultPrice * b.lowFactor);
      const freePrice =
        freeInput && freeInput.value !== '' ? Math.max(0, Number(freeInput.value) || 0) : roundUnitPrice(adultPrice * b.freeFactor);
      total = adultPrice * b.adultCount + midPrice * b.midCount + lowPrice * b.lowCount + freePrice * b.freeCount;
    }
    const previewEl = document.getElementById('fare-calc-total-preview');
    const rounded = Math.round(total * 100) / 100;
    if (previewEl) previewEl.textContent = `合計：${rounded.toLocaleString()}`;
    return rounded;
  }

  document.getElementById('btn-toggle-expense-fare-calc')?.addEventListener('click', () => {
    const panel = document.getElementById('expense-fare-calc-panel');
    const btn = document.getElementById('btn-toggle-expense-fare-calc');
    if (!panel || !btn) return;
    const willOpen = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !willOpen);
    btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    if (willOpen) updateExpenseFareCalcPreview();
  });

  document.getElementById('expense-fare-calc-panel')?.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-fare-mode]');
    if (modeBtn) {
      expenseFareCalcMode = modeBtn.dataset.fareMode === 'tiered' ? 'tiered' : 'same';
      document.querySelectorAll('#expense-fare-calc-panel [data-fare-mode]').forEach((b) => {
        const act = b.dataset.fareMode === expenseFareCalcMode;
        b.classList.toggle('bg-forest-sage', act);
        b.classList.toggle('text-white', act);
        b.classList.toggle('text-ink-muted', !act);
      });
      updateExpenseFareCalcPreview();
      return;
    }
    const ruleBtn = e.target.closest('[data-fare-rule]');
    if (ruleBtn) {
      const nextRule = ruleBtn.dataset.fareRule;
      expenseFareCalcRule = nextRule === 'flight' || nextRule === 'rail' ? nextRule : 'general';
      ['fare-calc-student', 'fare-calc-child', 'fare-calc-free'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      document.querySelectorAll('#expense-fare-calc-panel [data-fare-rule]').forEach((b) => {
        const act = b.dataset.fareRule === expenseFareCalcRule;
        b.classList.toggle('bg-forest-sage', act);
        b.classList.toggle('text-white', act);
        b.classList.toggle('bg-cream-50', !act);
        b.classList.toggle('border', !act);
        b.classList.toggle('border-cream-300', !act);
        b.classList.toggle('text-ink-muted', !act);
      });
      updateExpenseFareCalcPreview();
    }
  });

  document.getElementById('expense-fare-calc-panel')?.addEventListener('input', updateExpenseFareCalcPreview);

  document.getElementById('btn-apply-fare-calc')?.addEventListener('click', () => {
    const total = updateExpenseFareCalcPreview();
    const amtInput = document.getElementById('expense-amount');
    if (amtInput && total > 0) {
      amtInput.value = String(total);
      updateExpenseFormPreview();
      amtInput.focus();
      showToast(`已代入全團試算金額：${total.toLocaleString()}`, 'success');
    }
  });

  // Transit Fare -> Bring to Expense
  document.getElementById('transit-leg-fare')?.addEventListener('input', (e) => {
    const val = Number(e.target.value) || 0;
    document.getElementById('btn-transit-to-expense')?.classList.toggle('hidden', val <= 0);
  });

  document.getElementById('btn-transit-to-expense')?.addEventListener('click', () => {
    const fare = Number(document.getElementById('transit-leg-fare')?.value) || 0;
    if (fare <= 0) return;
    const trip = getActiveTrip();
    const travelers = normalizeTripTravelers(trip);
    const board = document.getElementById('transit-board-station')?.value.trim();
    const alight = document.getElementById('transit-alight-station')?.value.trim();
    const titleText =
      board && alight
        ? `交通：${board} ➔ ${alight}`
        : document.getElementById('transit-leg-modal-subtitle')?.textContent || '交通車資';
    const totalAmt = Math.round(fare * travelers.total * 100) / 100;
    closeTransitLegModal();
    switchMainTab('manager');
    switchSubTab('expenses');
    const titleEl = document.getElementById('expense-title');
    const amtEl = document.getElementById('expense-amount');
    const catEl = document.getElementById('expense-category');
    const curEl = document.getElementById('expense-currency');
    if (titleEl) titleEl.value = travelers.total > 1 ? `${titleText} (${travelers.total}人)` : titleText;
    if (amtEl) amtEl.value = String(totalAmt);
    if (catEl) catEl.value = '交通移動';
    if (curEl) curEl.value = getLocalCurrency();
    updateExpenseFormPreview();
    document.getElementById('expense-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast(`已帶入車資（${totalAmt.toLocaleString()} ${getLocalCurrency()}），可直接確認記帳`, 'success');
  });

  const draftSpotRefImage = {
    blob: null,
    previewUrl: '',
    removeExisting: false,
  };

  function setSpotRefPreviewUi(srcUrl, includeInJournal = false) {
    const wrap = document.getElementById('spot-ref-image-preview-wrap');
    const img = document.getElementById('spot-ref-image-preview');
    const chk = document.getElementById('spot-include-ref-in-journal');
    if (img) img.src = srcUrl || '';
    if (wrap) wrap.classList.toggle('hidden', !srcUrl);
    if (chk) chk.checked = Boolean(includeInJournal);
  }

  function resetSpotRefImageDraft() {
    if (draftSpotRefImage.previewUrl && draftSpotRefImage.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(draftSpotRefImage.previewUrl);
    }
    draftSpotRefImage.blob = null;
    draftSpotRefImage.previewUrl = '';
    draftSpotRefImage.removeExisting = false;
    const fileInput = document.getElementById('spot-ref-image-input');
    if (fileInput) fileInput.value = '';
    setSpotRefPreviewUi('', false);
  }

  async function loadSpotRefImagePreview(spot) {
    resetSpotRefImageDraft();
    if (!spot?.refImageRef) return;
    const url = window.TravelStorage?.getImageUrl
      ? await window.TravelStorage.getImageUrl(spot.refImageRef, spot.refImageFallback || '')
      : spot.refImageFallback || '';
    setSpotRefPreviewUi(url || '', Boolean(spot.includeRefInJournal));
  }

  async function openSpotRefLightbox(spot) {
    const box = document.getElementById('voucher-lightbox');
    const imgEl = document.getElementById('voucher-lightbox-img');
    const capEl = document.getElementById('voucher-lightbox-caption');
    if (!box || !imgEl) return;
    const url = window.TravelStorage?.getImageUrl
      ? await window.TravelStorage.getImageUrl(spot.refImageRef, spot.refImageFallback || '')
      : spot.refImageFallback || '';
    if (!url) {
      showToast('此參考圖僅存於原上傳裝置的本機儲存空間', 'info');
      return;
    }
    imgEl.src = url;
    if (capEl) capEl.textContent = `${spot.name || '景點'} · 參考截圖`;
    box.classList.remove('hidden');
    box.classList.add('flex');
  }

  document.getElementById('spot-ref-image-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const blob = window.TravelStorage?.compressImageToBlob
        ? await window.TravelStorage.compressImageToBlob(file, { maxEdge: 1200, targetBytes: 250 * 1024 })
        : file;
      if (draftSpotRefImage.previewUrl && draftSpotRefImage.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(draftSpotRefImage.previewUrl);
      }
      draftSpotRefImage.blob = blob;
      draftSpotRefImage.previewUrl = URL.createObjectURL(blob);
      draftSpotRefImage.removeExisting = false;
      const keepChecked = Boolean(document.getElementById('spot-include-ref-in-journal')?.checked);
      setSpotRefPreviewUi(draftSpotRefImage.previewUrl, keepChecked);
    } catch {
      showToast('參考圖讀取失敗，請換一張圖片再試', 'error');
    }
  });

  document.getElementById('btn-remove-spot-ref-image')?.addEventListener('click', () => {
    if (draftSpotRefImage.previewUrl && draftSpotRefImage.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(draftSpotRefImage.previewUrl);
    }
    draftSpotRefImage.blob = null;
    draftSpotRefImage.previewUrl = '';
    draftSpotRefImage.removeExisting = true;
    const fileInput = document.getElementById('spot-ref-image-input');
    if (fileInput) fileInput.value = '';
    setSpotRefPreviewUi('', false);
  });

  let activeSpotSplitMode = '';

  function getSpotSplitModeDefaultCount() {
    const t = normalizeTripTravelers(getActiveTrip());
    return t.total || 1;
  }

  function renderSpotSplitChips(mode) {
    document.querySelectorAll('#spot-split-mode-chips [data-spot-split-mode]').forEach((btn) => {
      const act = Boolean(mode) && btn.dataset.spotSplitMode === mode;
      btn.className = act
        ? 'spot-split-chip px-2 py-1 rounded-lg text-[11px] font-medium bg-forest-sage text-white transition-colors'
        : 'spot-split-chip px-2 py-1 rounded-lg text-[11px] font-medium bg-cream-100 text-ink-muted hover:text-ink border border-cream-300 transition-colors';
    });
  }

  function normalizeSpotSplitPeopleCount(rawVal, fallback = 1) {
    const parsed = Number(rawVal);
    const base = Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
    return Math.max(1, Math.min(20, Math.round(Number(base) || 1)));
  }

  function updateSpotCostSplitPreview() {
    const trip = getActiveTrip();
    const t = normalizeTripTravelers(trip);
    const estEl = document.getElementById('spot-split-est-total');
    const peopleEl = document.getElementById('spot-split-people-count');
    const extraEl = document.getElementById('spot-cost-split');
    const chipEl = document.getElementById('spot-split-per-person-chip');
    const previewEl = document.getElementById('spot-split-summary-preview');

    const total = Math.max(0, Number(estEl?.value) || 0);
    const count = normalizeSpotSplitPeopleCount(peopleEl?.value, t.total || 1);
    const extra = (extraEl?.value || '').trim();

    if (!activeSpotSplitMode && total <= 0 && !extra) {
      if (chipEl) {
        chipEl.textContent = '選填';
        chipEl.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted';
      }
      if (previewEl) previewEl.textContent = '未設定';
      syncSpotModalDrawerBadges();
      return '';
    }

    // 僅填寫補充備註、未選擇拆帳模式亦未填預估總額時，直接顯示備註，不強制加上 AA 前綴
    if (!activeSpotSplitMode && total <= 0 && extra) {
      if (chipEl) {
        chipEl.textContent = '已備註';
        chipEl.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark';
      }
      if (previewEl) previewEl.textContent = extra;
      syncSpotModalDrawerBadges();
      return extra;
    }

    const mode = activeSpotSplitMode || 'aa';
    const modeNames = {
      aa: `${count}人 AA 分攤`,
      age: `${formatTravelersSummary(t)}分齡計`,
      pool: '公費／統一付款',
      self: '各自自費',
    };
    const base = modeNames[mode] || `${count}人 AA 分攤`;
    let perText = '';
    if (total > 0 && mode === 'aa') {
      const per = Math.round((total / count) * 100) / 100;
      perText = `約 ${per.toLocaleString()}/人`;
    } else if (total > 0 && mode === 'age') {
      const b = computeExpenseFareBuckets(trip, t, 'general');
      const weight =
        b.adultCount + b.midCount * b.midFactor + b.lowCount * b.lowFactor + b.freeCount * b.freeFactor || 1;
      const perAdult = Math.round((total / weight) * 100) / 100;
      perText = `成人約 ${perAdult.toLocaleString()}/人`;
    } else if (total > 0) {
      perText = `預估 ${total.toLocaleString()}`;
    }

    const chipText = perText ? `${base.split(' ')[0]} · ${perText}` : base;
    if (chipEl) {
      chipEl.textContent = chipText;
      chipEl.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark';
    }
    const parts = [base];
    if (total > 0) {
      parts.push(
        `預估 ${total.toLocaleString()}${perText && mode !== 'pool' && mode !== 'self' ? `（${perText}）` : ''}`
      );
    }
    if (extra) parts.push(extra);
    const full = parts.join(' · ');
    if (previewEl) previewEl.textContent = full;
    syncSpotModalDrawerBadges();
    return full;
  }

  function initSpotCostSplitUi(spot) {
    const trip = getActiveTrip();
    const t = normalizeTripTravelers(trip);
    const hintEl = document.getElementById('spot-split-traveler-hint');
    if (hintEl) {
      hintEl.textContent = t.total > 1 ? `（旅程：${formatTravelersSummary(t)}，共${t.total}人）` : '（單人）';
    }
    const estEl = document.getElementById('spot-split-est-total');
    const peopleEl = document.getElementById('spot-split-people-count');
    const extraEl = document.getElementById('spot-cost-split');

    activeSpotSplitMode = spot?.splitMode || '';
    if (estEl) estEl.value = Number(spot?.estimatedCost) > 0 ? String(spot.estimatedCost) : '';
    if (peopleEl) peopleEl.value = String(normalizeSpotSplitPeopleCount(spot?.splitPeopleCount, t.total || 1));
    if (extraEl) {
      const hasStructuredSplit = Boolean(spot?.splitMode || Number(spot?.estimatedCost) > 0);
      extraEl.value = spot?.costSplitExtra ?? (hasStructuredSplit ? '' : spot?.costSplitNote ?? '');
    }
    renderSpotSplitChips(activeSpotSplitMode);
    updateSpotCostSplitPreview();
  }

  function readSpotCostSplitPayload() {
    const t = normalizeTripTravelers(getActiveTrip());
    const estVal = Number(document.getElementById('spot-split-est-total')?.value) || 0;
    const peopleVal = normalizeSpotSplitPeopleCount(document.getElementById('spot-split-people-count')?.value, t.total || 1);
    const extraVal = document.getElementById('spot-cost-split')?.value.trim() || '';
    const summary = updateSpotCostSplitPreview();
    return {
      splitMode: activeSpotSplitMode || '',
      estimatedCost: estVal > 0 ? Math.round(estVal * 100) / 100 : null,
      splitPeopleCount: peopleVal,
      costSplitExtra: extraVal,
      costSplitNote: summary || extraVal,
    };
  }

  function isDiningCategoryName(cat) {
    const c = normalizeSpotCategory(cat);
    return c === '美食餐飲' || /餐|食|茶|啡/.test(c);
  }

  function shouldSaveSpotMealFields() {
    const cat = document.getElementById('spot-category')?.value || '';
    if (isDiningCategoryName(cat)) return true;
    const wrap = document.getElementById('spot-also-dining-wrap');
    const chk = document.getElementById('spot-also-dining');
    if (wrap && !wrap.classList.contains('hidden')) {
      return Boolean(chk?.checked);
    }
    return false;
  }

  function syncSpotMealFieldsVisibility(openDrawerIfChecked = false) {
    const showMeal = shouldSaveSpotMealFields();
    document.getElementById('spot-meal-type-wrap')?.classList.toggle('hidden', !showMeal);
    document.getElementById('spot-actual-meal-wrap')?.classList.toggle('hidden', !showMeal);
    const iconEl = document.getElementById('spot-booking-drawer-icon');
    const titleEl = document.getElementById('spot-booking-drawer-title');
    if (iconEl) iconEl.textContent = showMeal ? '🍽️' : '💳';
    if (titleEl) titleEl.textContent = showMeal ? '餐飲記錄與預訂拆帳' : '預訂付款與費用拆帳';
    const drawer = document.getElementById('drawer-spot-dining-booking');
    if (openDrawerIfChecked && showMeal && drawer) {
      drawer.open = true;
    }
    syncSpotModalDrawerBadges();
  }

  function syncSpotModalDrawerBadges() {
    const cutoff = document.getElementById('spot-cutoff-alert')?.value.trim();
    const alertNote = document.getElementById('spot-alert-note')?.value.trim();
    const isPlanB = Boolean(document.getElementById('spot-is-plan-b')?.checked);
    const planBNote = document.getElementById('spot-plan-b')?.value.trim();
    const alertsBadge = document.getElementById('spot-alerts-badge');
    if (alertsBadge) {
      const bits = [];
      if (cutoff) bits.push('⏰');
      if (alertNote) bits.push('※');
      if (isPlanB || planBNote) bits.push('Plan B');
      alertsBadge.textContent = bits.length ? bits.join(' · ') : '選填';
      alertsBadge.className = bits.length
        ? 'text-[10px] px-2 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark font-medium'
        : 'text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted font-normal';
    }

    const diningBadge = document.getElementById('spot-dining-badge');
    if (diningBadge) {
      const mealVal = shouldSaveSpotMealFields() ? document.getElementById('spot-meal-type')?.value : '';
      const statusVal = document.getElementById('spot-booking-status')?.value;
      const statusMap = { booked_paid: '已付款', booked_onsite: '已訂位', to_book: '待預訂', onsite_pay: '現場付' };
      const bits = [mealVal, statusMap[statusVal] || ''].filter(Boolean);
      if (
        activeSpotSplitMode ||
        Number(document.getElementById('spot-split-est-total')?.value) > 0 ||
        document.getElementById('spot-cost-split')?.value?.trim()
      ) {
        bits.push('已設拆帳');
      }
      diningBadge.textContent = bits.length ? bits.join(' · ') : '選填';
      diningBadge.className = bits.length
        ? 'text-[10px] px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark font-medium'
        : 'text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted font-normal';
    }

    const advBadge = document.getElementById('spot-adv-badge');
    if (advBadge) {
      const isFixed = Boolean(document.getElementById('spot-is-fixed')?.checked);
      const hasDrive = Boolean(
        document.getElementById('spot-parking-info')?.value.trim() ||
          document.getElementById('spot-toll-info')?.value.trim()
      );
      const bits = [];
      if (isFixed) bits.push('🔒 固定');
      if (hasDrive) bits.push('🚗 自駕');
      advBadge.textContent = bits.length ? bits.join(' · ') : '選填';
      advBadge.className = bits.length
        ? 'text-[10px] px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark font-medium'
        : 'text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted font-normal';
    }
  }

  function applySpotModalContextMode(rawCat, options = {}) {
    const cat = normalizeSpotCategory(rawCat);
    const spot = options.spot || null;
    const isEdit = Boolean(options.isEdit);

    const isDining = isDiningCategoryName(cat);
    const isTransit = isFlightOrTransitMoveCategory(cat);
    const isHub = isHubOrTransitCategory(cat) || cat === '寄放行李';
    const isHotel = isHotelCategory(cat);
    const allowAlsoDining = !isDining && (cat === '購物逛街' || cat === '景點體驗' || isHotel);

    const alsoWrap = document.getElementById('spot-also-dining-wrap');
    const alsoChk = document.getElementById('spot-also-dining');
    if (alsoWrap) alsoWrap.classList.toggle('hidden', !allowAlsoDining);
    if (alsoChk && isEdit) {
      alsoChk.checked = Boolean(spot?.mealType || spot?.actualMeal);
    } else if (alsoChk && !isEdit && !allowAlsoDining) {
      alsoChk.checked = false;
    } else if (alsoChk && !isEdit && allowAlsoDining) {
      const hasMealValues = Boolean(
        document.getElementById('spot-meal-type')?.value ||
          document.getElementById('spot-actual-meal')?.value?.trim()
      );
      if (hasMealValues) alsoChk.checked = true;
    }

    const nameLbl = document.getElementById('label-spot-name');
    const durLbl = document.getElementById('label-spot-duration-mins');
    const durQuickLbl = document.getElementById('label-spot-duration-quick');
    const locLbl = document.getElementById('spot-location-label');
    const cutoffLbl = document.getElementById('label-spot-cutoff-alert');
    const refLbl = document.getElementById('label-spot-ref-image');
    const notesEl = document.getElementById('spot-notes');

    if (isTransit) {
      if (nameLbl) nameLbl.textContent = '班次 / 跨城移動名稱 *';
      if (durLbl) durLbl.textContent = '航程 / 車程（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 航程快選：';
      if (locLbl) locLbl.textContent = '起訖站點或補充說明（免進地圖）';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 關櫃 / 登機 / 末班車截止';
      if (refLbl) refLbl.textContent = '電子登機證／月台指引截圖';
      if (notesEl) notesEl.placeholder = '記錄航廈、座位、行李額度或接駁備忘...';
    } else if (isHub) {
      if (nameLbl) nameLbl.textContent = '樞紐 / 手續 / 寄放點名稱 *';
      if (durLbl) durLbl.textContent = '緩衝 / 辦理（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 緩衝快選：';
      if (locLbl) locLbl.textContent = '機場 / 車站 / 寄放地址';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 末班車 / 櫃台關閉 / 最晚取件';
      if (refLbl) refLbl.textContent = '航廈路線／置物櫃位置截圖';
      if (notesEl) notesEl.placeholder = '記錄領行李、買交通卡、置物櫃樓層與尺寸...';
    } else if (isHotel) {
      if (nameLbl) nameLbl.textContent = '飯店 / 住宿名稱 *';
      if (durLbl) durLbl.textContent = '辦理 / 休息（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 停留快選：';
      if (locLbl) locLbl.textContent = '飯店地址';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 入住 / 退房截止時間';
      if (refLbl) refLbl.textContent = '飯店外觀／大門入口截圖';
      if (notesEl) notesEl.placeholder = '記錄房號、Wi-Fi、寄放行李規定或早餐時間...';
    } else if (isDining) {
      if (nameLbl) nameLbl.textContent = '餐廳 / 咖啡廳名稱 *';
      if (durLbl) durLbl.textContent = '用餐（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 用餐快選：';
      if (locLbl) locLbl.textContent = '地點 / 地址';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 最後點餐 / 營業提醒';
      if (refLbl) refLbl.textContent = '菜單／排隊取號截圖';
      if (notesEl) notesEl.placeholder = '記錄必點菜色、排隊領號或低消規定...';
    } else {
      if (nameLbl) nameLbl.textContent = '景點 / 活動名稱 *';
      if (durLbl) durLbl.textContent = '預計停留（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 停留快選：';
      if (locLbl) locLbl.textContent = '地點 / 地址';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 截止 / 最後入場 / 營業提醒';
      if (refLbl) refLbl.textContent = '景點參考圖／乘車截圖';
      if (notesEl) notesEl.placeholder = '記下想拍的畫面、必吃餐點、交通提醒或旅行當下的心情...';
    }

    const alertsDrawer = document.getElementById('drawer-spot-alerts');
    const bookingDrawer = document.getElementById('drawer-spot-dining-booking');
    const hasAlertData = Boolean(
      spot?.cutoffAlert || spot?.closingNote || spot?.alertNote || spot?.isPlanB || spot?.planB
    );
    const hasBookingData = Boolean(
      spot?.mealType || spot?.actualMeal || spot?.bookingStatus || spot?.costSplitNote || spot?.estimatedCost
    );
    if (alertsDrawer) {
      alertsDrawer.open = isEdit ? hasAlertData : (isTransit || isHub);
    }
    if (bookingDrawer) {
      bookingDrawer.open = isEdit ? (hasBookingData || isDining) : (isDining || isHotel);
    }

    const refCard = document.getElementById('spot-ref-image-card');
    if (refCard) {
      refCard.classList.toggle('border-forest-sage/50', isTransit || isHub);
      refCard.classList.toggle('bg-forest-sage-soft/35', isTransit || isHub);
    }

    syncSpotMealFieldsVisibility(false);
  }

  document.getElementById('spot-also-dining')?.addEventListener('change', (e) => {
    const mealEl = document.getElementById('spot-meal-type');
    if (e.target.checked && mealEl && !mealEl.value) {
      mealEl.value = '晚餐';
    }
    syncSpotMealFieldsVisibility(e.target.checked);
  });

  document.getElementById('spot-split-mode-chips')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-spot-split-mode]');
    if (!btn) return;
    const nextMode = btn.dataset.spotSplitMode || '';
    activeSpotSplitMode = activeSpotSplitMode === nextMode ? '' : nextMode;
    renderSpotSplitChips(activeSpotSplitMode);
    updateSpotCostSplitPreview();
  });

  ['spot-split-est-total', 'spot-split-people-count', 'spot-cost-split'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', updateSpotCostSplitPreview);
  });

  ['spot-cutoff-alert', 'spot-alert-note', 'spot-plan-b', 'spot-is-plan-b', 'spot-meal-type', 'spot-booking-status', 'spot-is-fixed', 'spot-parking-info', 'spot-toll-info'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', syncSpotModalDrawerBadges);
    document.getElementById(id)?.addEventListener('change', syncSpotModalDrawerBadges);
  });

  window.TravelApp = {
    getState: () => getActiveTrip(),
    BOOKING_STATUS_META,
    buildBookingStatusBadgeHtml,
    resolveLegTransportMode,
    formatLegDistanceText,
    normalizeTransitLeg,
    hasTransitLeg,
    formatTransitLegSummary,
    recalculateActiveDayWithLegs,
    getStore: () => store,
    getLocalUpdatedAt,
    applyCloudStore,
    prefillExpenseForm,
    ensureActiveJournalFontReady,
    renderItinerary,
    categoryNeedsLocation,
    spotNeedsLocation,
    isFlightOrIntercitySpot,
    shouldSkipIntracityLeg,
    getActiveDay: () => uiState.activeDay,
    setActiveDay,
    getSortedDaySpots,
    addSpotToItinerary,
    importSpotsBatch,
    buildDualMapButtonsHtml,
    refreshStorageWarning,
    switchMainTab,
    switchSubTab,
    saveState,
    getTripDays,
    getDateForDay,
    formatCurrency,
    escapeHtml,
    showToast,
    uid,
  };

  // ==================== INIT (ASYNC STORAGE INIT & LEGACY IMAGE MIGRATION) ====================
  async function init() {
    const trip = getActiveTrip();
    document.getElementById('expense-date').value = trip.startDate || formatDateInput(new Date());
    initJournalFontSelector();
    bindEvents();
    renderAll();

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