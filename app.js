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
    景點: { bg: 'bg-forest-sage-soft', text: 'text-ink', dot: 'bg-forest-sage', needsLocation: true },
    美食: { bg: 'bg-forest-rose-soft', text: 'text-forest-rose-dark', dot: 'bg-forest-rose', needsLocation: true },
    體驗: { bg: 'bg-forest-ochre-soft', text: 'text-forest-ochre-dark', dot: 'bg-forest-ochre', needsLocation: true },
    咖啡: { bg: 'bg-forest-ochre-soft', text: 'text-forest-ochre-dark', dot: 'bg-forest-ochre', needsLocation: true },
    交通: { bg: 'bg-forest-slate-soft', text: 'text-ink', dot: 'bg-forest-slate', needsLocation: true },
    住宿: { bg: 'bg-forest-lavender-soft', text: 'text-ink', dot: 'bg-forest-lavender', needsLocation: true },
    購物: { bg: 'bg-cream-200', text: 'text-ink', dot: 'bg-forest-sage-dark', needsLocation: true },
    // 預設免定位純時間軸分類
    交通移動: { bg: 'bg-forest-slate-soft', text: 'text-ink-muted', dot: 'bg-forest-slate', needsLocation: false },
    辦理手續: { bg: 'bg-cream-200', text: 'text-ink-muted', dot: 'bg-ink-light', needsLocation: false },
    自由活動: { bg: 'bg-forest-ochre-soft/70', text: 'text-forest-ochre-dark', dot: 'bg-forest-ochre', needsLocation: false },
    備忘提醒: { bg: 'bg-cream-200', text: 'text-ink-muted', dot: 'bg-ink-light', needsLocation: false },
  };
  const DEFAULT_SPOT_CATEGORY_NAMES = Object.keys(SPOT_CATEGORIES);
  const CUSTOM_SPOT_CATEGORIES_KEY = 'travel_handbook_custom_categories';
  const ADD_CUSTOM_CATEGORY_SENTINEL = '__ADD_CUSTOM_CATEGORY__';
  const CUSTOM_CATEGORY_BADGE_META = {
    bg: 'bg-forest-sage-soft/90',
    text: 'text-forest-sage-dark',
    dot: 'bg-forest-sage',
    needsLocation: true,
  };

  // 相容舊版 string[] 與新版 { name, needsLocation }[]
  function loadCustomSpotCategoryObjects() {
    try {
      const raw = localStorage.getItem(CUSTOM_SPOT_CATEGORIES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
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
      return clean;
    } catch {
      return [];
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
    if (SPOT_CATEGORIES[name]) return SPOT_CATEGORIES[name].needsLocation !== false;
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
    return SPOT_CATEGORIES[categoryName] || CUSTOM_CATEGORY_BADGE_META;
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
  // 延後至檔案底部所有 const 常數宣告完成後再呼叫 loadStore()，避免 TDZ 導致讀取 localStorage 失敗回退空白資料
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
    return Math.min(Math.max(Math.floor(diffMs / 86400000) + 1, 1), 60);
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
        if (hasOrderA && hasOrderB && a.order !== b.order) {
          return a.order - b.order;
        }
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
    const targetIdx = idx + delta;
    if (idx === -1 || targetIdx < 0 || targetIdx >= daySpots.length) return;

    // 保留各景點原本時間，僅透過 order 欄位更新顯示順序
    daySpots.forEach((s, i) => {
      s.order = i;
    });
    const tempOrder = daySpots[idx].order;
    daySpots[idx].order = daySpots[targetIdx].order;
    daySpots[targetIdx].order = tempOrder;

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

  // 已明確標示「澳門元／MOP／折合約」時使用，省略重複的 MOP 字樣以釋放橫向空間
  function formatMopShort(num) {
    const raw = Number(num);
    const value = Number.isFinite(raw) ? raw : 0;
    const formatted = (Math.round(value * 100) / 100).toLocaleString('zh-TW', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `$${formatted}`;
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
    const itemCur = CURRENCIES[item?.currency] ? item.currency : getHomeCurrency();
    if (itemCur === 'MOP') return amt;
    const local = getLocalCurrency();
    if (itemCur === local) return amt * getRateToMop(local);
    const storedRate = Number(item?.rateToHome);
    if (getHomeCurrency() === 'MOP' && Number.isFinite(storedRate) && storedRate > 0) {
      return amt * storedRate;
    }
    return amt * getRateToMop(itemCur);
  }

  function getExpenseInHomeCurrency(item) {
    const amt = Number(item?.amount);
    if (!Number.isFinite(amt) || amt <= 0) return 0;
    const home = getHomeCurrency();
    const local = getLocalCurrency();
    const itemCur = CURRENCIES[item?.currency] ? item.currency : home;
    if (itemCur === home) return amt;
    if (itemCur === local) return amt * getExchangeRate();
    const storedRate = Number(item?.rateToHome);
    if (Number.isFinite(storedRate) && storedRate > 0) return amt * storedRate;
    return amt * getReferenceRate(itemCur, home);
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

  function formatLegDistanceText(km) {
    const roundedKm = Math.max(0.1, Math.round(km * 10) / 10).toFixed(1);
    const walkMin = Math.max(2, Math.round((km / 4.5) * 60));
    const driveMin = Math.max(3, Math.round((km / 25) * 60));
    return `相距約 ${roundedKm} 公里（步行約 ${walkMin} 分鐘 / 車程約 ${driveMin} 分鐘）`;
  }

  async function geocodeSpotQuick(query) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=zh-TW,zh,en&q=${encodeURIComponent(query)}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return null;
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) return null;
      const lat = Number(data[0].lat);
      const lon = Number(data[0].lon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon };
      return null;
    } catch {
      return null;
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
            category: '交通',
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
              category: '交通',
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
            category: '交通',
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

  function isFixedTimeAnchor(spot) {
    if (!spot) return false;
    const hasExplicitTime = parseTimeToMinutes(spot.time) !== null;
    if (spot.isFixedTime === true && hasExplicitTime) return true;
    // 「前往機場／送機」與自動生成的酒店排程／入住／寄放行李節點需配合時間軸推算，不鎖死為固定錨點
    if (
      isAirportTransferSpot(spot) ||
      spot.hotelRole ||
      spot.chainRole === 'hotel_checkin' ||
      spot.chainRole === 'luggage_drop'
    ) {
      return false;
    }
    if (spot.voucherId && hasExplicitTime) return true;
    if (isFlightOrIntercitySpot(spot) && hasExplicitTime) return true;
    const text = `${spot.name || ''} ${spot.notes || ''}`.replace(
      /(?:免|無需|无需|不用|不需|建議|建议|可)\s*(?:提前\s*)?(?:預約|预约|訂位|订位)/gi,
      ''
    );
    if (
      hasExplicitTime &&
      /(?:已預約|已预约|已訂位|已订位|起飛|起飞|發車|发车|開演|开演|場次|场次)/i.test(text)
    ) {
      return true;
    }
    return false;
  }

  function isRouteAnchorSpot(spot) {
    if (!spot) return false;
    if (!spotNeedsLocation(spot)) return true;
    return isFixedTimeAnchor(spot) || isFlightOrIntercitySpot(spot) || isAirportTransferSpot(spot) || spot.category === '交通';
  }

  function roundToNearest5(mins) {
    const clamped = Math.min(Math.max(Number(mins) || 0, 0), 23 * 60 + 55);
    return Math.round(clamped / 5) * 5;
  }

  function ceilToNearest5(mins) {
    const clamped = Math.min(Math.max(Number(mins) || 0, 0), 23 * 60 + 55);
    return Math.min(23 * 60 + 55, Math.ceil(clamped / 5) * 5);
  }

  function formatMinutesToTime(totalMins) {
    const safe = roundToNearest5(totalMins);
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function getDefaultStayMinutes(spot) {
    const cat = spot?.category || '景點';
    if (cat === '美食' || cat === '購物') return 60;
    if (cat === '咖啡') return 45;
    if (cat === '住宿' || cat === '交通') return 30;
    return 90; // 景點 / 體驗
  }

  /**
   * 精準解析卡片備註中的停留時長（支援單數與區間，區間取上限確保行程從容不趕路）：
   * - 「建議停留 1.5—2 小時」→ 120 分鐘
   * - 「40—50 分鐘」→ 50 分鐘
   * - 「半小時」→ 30 分鐘
   * 自動排除交通耗時／提前值機等非停留描述（如「乘地鐵約1小時到市區」、「提前2小時抵達」）。
   */
  // ==================== P1-2: 旅行節奏預設檔、疲勞係數與輕量休息提示引擎 ====================
  const TRIP_PACE_PRESETS = Object.freeze({
    relaxed: {
      key: 'relaxed',
      label: '悠閒慢旅',
      baseBufferMins: 15,
      fatigueAlpha: 0.08,
      maxDayHours: 9.0,
      restThresholdMins: 180, // 3.0 小時
    },
    balanced: {
      key: 'balanced',
      label: '標準平衡',
      baseBufferMins: 10,
      fatigueAlpha: 0.05,
      maxDayHours: 11.0,
      restThresholdMins: 210, // 3.5 小時
    },
    intensive: {
      key: 'intensive',
      label: '特種兵打卡',
      baseBufferMins: 5,
      fatigueAlpha: 0.0,
      maxDayHours: 13.5,
      restThresholdMins: 270, // 4.5 小時
    },
  });

  function getTripSchedulePrefs(trip) {
    const raw = trip?.schedulePrefs || {};
    return {
      hotelBufferMins: normalizeDurationMins(raw.hotelBufferMins, 25),
      fallbackTravelMins: normalizeDurationMins(raw.fallbackTravelMins, 25),
      travelMode: ['driving', 'transit', 'walking'].includes(raw.travelMode) ? raw.travelMode : 'driving',
      pace: TRIP_PACE_PRESETS[raw.pace] ? raw.pace : 'balanced',
    };
  }

  function getCategoryFatigueWeight(spot) {
    const cat = String(spot?.category || '景點');
    if (cat === '美食' || cat === '餐飲' || cat === '咖啡') return 0.35;
    if (cat === '住宿') return 0.2;
    if (cat === '交通') return 0.6;
    if (cat === '購物') return 1.0;
    return 1.15; // 景點 / 體驗 / 戶外
  }

  function isNaturalRestSpot(spot) {
    if (!spot) return false;
    const cat = String(spot.category || '');
    if (cat === '美食' || cat === '餐飲' || cat === '咖啡' || cat === '住宿') return true;
    return /咖啡|下午茶|茶屋|休息|小憩|午餐|晚餐|早餐|餐廳|café|cafe|coffee|tea/i.test(spot.name || '');
  }

  /**
   * 純分析函數（絕不修改 trip.itinerary、不影響景點數與手帳頁數）：
   * 1. 偵測連續活動達門檻（預設 3.5 小時）且無餐飲／休息間隔的插槽，輸出輕量 fatigueHints[]。
   * 2. 計算單日總時長與最晚結束時間，超過節奏上限或晚於 22:30 時輸出 overtimeWarning。
   */
  function analyzeDayFatigueAndPace(daySpots, trip = null) {
    const prefs = getTripSchedulePrefs(trip);
    const paceCfg = TRIP_PACE_PRESETS[prefs.pace] || TRIP_PACE_PRESETS.balanced;
    const fatigueHints = [];

    if (!Array.isArray(daySpots) || daySpots.length === 0) {
      return {
        paceKey: paceCfg.key,
        paceLabel: paceCfg.label,
        totalSpanHours: 0,
        maxDayHours: paceCfg.maxDayHours,
        overHours: 0,
        lastEndTime: null,
        overtimeWarning: null,
        fatigueHints,
      };
    }

    let continuousActiveMins = 0;
    let firstStartMins = null;
    let lastEndMins = null;

    for (let i = 0; i < daySpots.length; i++) {
      const spot = daySpots[i];
      if (!spot) continue;
      const startMins = parseTimeToMinutes(spot.time);
      const stayMins = parseStayMinutes(spot, trip);

      if (startMins !== null) {
        if (firstStartMins === null || startMins < firstStartMins) firstStartMins = startMins;
        const endM = startMins + stayMins;
        if (lastEndMins === null || endM > lastEndMins) lastEndMins = endM;
      }

      if (isNaturalRestSpot(spot) || isFlightOrIntercitySpot(spot)) {
        continuousActiveMins = 0;
        continue;
      }

      const prevSpot = i > 0 ? daySpots[i - 1] : null;
      const legMins = prevSpot && !isFlightOrIntercitySpot(prevSpot) ? estimateIntracityTravelMinutes(prevSpot, spot, trip) : 0;
      continuousActiveMins += stayMins + (continuousActiveMins > 0 ? legMins : 0);

      const hasNext = i < daySpots.length - 1;
      const nextIsRest = hasNext && isNaturalRestSpot(daySpots[i + 1]);
      if (hasNext && !nextIsRest && continuousActiveMins >= paceCfg.restThresholdMins) {
        const suggestedMins = startMins !== null ? roundToNearest5(startMins + stayMins + 10) : null;
        fatigueHints.push({
          afterSpotId: spot.id,
          suggestedTime: suggestedMins !== null ? formatMinutesToTime(suggestedMins) : '15:00',
          continuousHours: Math.round((continuousActiveMins / 60) * 10) / 10,
          restMins: 20,
          reason: `連續活動已達 ${(continuousActiveMins / 60).toFixed(1)} 小時，建議預留 20 分鐘喘息或喝杯咖啡`,
        });
        continuousActiveMins = 0;
      }
    }

    const totalSpanHours =
      firstStartMins !== null && lastEndMins !== null && lastEndMins > firstStartMins
        ? Math.round(((lastEndMins - firstStartMins) / 60) * 10) / 10
        : 0;
    const overHours = Math.max(0, Math.round((totalSpanHours - paceCfg.maxDayHours) * 10) / 10);
    const lastEndTime = lastEndMins !== null ? formatMinutesToTime(lastEndMins) : null;
    const tooLate = lastEndMins !== null && lastEndMins > 22 * 60 + 30;

    let overtimeWarning = null;
    if (overHours > 0) {
      overtimeWarning = {
        reason: 'over_hours',
        badgeText: `⚠️ 行程偏滿（${totalSpanHours.toFixed(1)}h，超時 ${overHours.toFixed(1)}h）`,
        detail: `目前「${paceCfg.label}」單日建議上限為 ${paceCfg.maxDayHours} 小時，今日共 ${totalSpanHours.toFixed(1)} 小時（預計 ${lastEndTime} 結束），建議移出 1 個彈性景點或切換節奏。`,
      };
    } else if (tooLate) {
      overtimeWarning = {
        reason: 'too_late',
        badgeText: `⚠️ 結束偏晚（預計 ${lastEndTime}）`,
        detail: `今日最後一站預計 ${lastEndTime} 結束（晚於 22:30），請留意夜間交通與體力保留。`,
      };
    }

    return {
      paceKey: paceCfg.key,
      paceLabel: paceCfg.label,
      totalSpanHours,
      maxDayHours: paceCfg.maxDayHours,
      overHours,
      lastEndTime,
      overtimeWarning,
      fatigueHints,
    };
  }

  function parseStayMinutes(spot, trip = null) {
    if (spot?.hotelRole === 'depart' || spot?.hotelRole === 'return') return 0;

    // 1. 航班／高鐵抵達節點：完整計入通關／出站緩衝時間（包含正好等於 60 分鐘的情況，不可跳過）
    if (spot?.chainRole === 'arrival_hub' || isArrivalAirportSpot(spot)) {
      const explicitDur = Number(spot?.durationMins);
      if (Number.isFinite(explicitDur) && explicitDur > 0) {
        return Math.min(180, Math.max(10, Math.round(explicitDur)));
      }
      const bufMatch = String(spot?.notes || '').match(/(?:緩衝|缓冲|通關|通关|出站)[^0-9]{0,8}(\d{1,3})\s*(?:分鐘|分钟|分|min)/i);
      if (bufMatch) {
        return Math.min(180, Math.max(10, Number(bufMatch[1])));
      }
      return 60;
    }

    // 2. 酒店 Check-in / Check-out / 寄放行李節點：優先採用節點上的辦理時長，否則取旅程設定（預設 25 分鐘）
    if (
      spot?.hotelRole === 'checkin' ||
      spot?.hotelRole === 'checkout' ||
      spot?.chainRole === 'hotel_checkin' ||
      spot?.chainRole === 'luggage_drop'
    ) {
      const explicitDur = Number(spot?.durationMins);
      if (Number.isFinite(explicitDur) && explicitDur > 0) {
        return Math.min(120, Math.max(10, Math.round(explicitDur)));
      }
      return spot?.chainRole === 'luggage_drop' ? 15 : getTripSchedulePrefs(trip).hotelBufferMins;
    }

    if (Number.isFinite(Number(spot?.durationMins)) && Number(spot.durationMins) > 0 && Number(spot.durationMins) !== 60) {
      return Math.min(360, Math.max(15, roundToNearest5(Number(spot.durationMins))));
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

  function getEffectiveRoutingMode(trip = null) {
    const mapMode = window.TravelMapUI?.getTravelMode?.();
    if (mapMode && ['walking', 'driving', 'transit'].includes(mapMode)) return mapMode;
    return getTripSchedulePrefs(trip).travelMode || 'transit';
  }

  function estimateIntracityTravelMinutes(fromSpot, toSpot, trip = null, travelMatrix = null) {
    const prefs = getTripSchedulePrefs(trip);
    const effectiveMode = getEffectiveRoutingMode(trip);

    // 1. 優先採用傳入的實測路線／車程矩陣（與地圖及時間軸標籤數值完全對齊）
    if (travelMatrix?.pairs && fromSpot?.id && toSpot?.id && !shouldSkipIntracityLeg(fromSpot, toSpot)) {
      const hit = travelMatrix.pairs.get(`${fromSpot.id}->${toSpot.id}`);
      if (hit && Number.isFinite(hit.durationMins)) {
        return Math.max(1, Math.round(hit.durationMins));
      }
    }

    // 2. 次優先：查詢本機地圖路線快取（高德地鐵優先／OSM 精準路線），確保離線與重算數值一致
    if (
      hasValidCoords(fromSpot) &&
      hasValidCoords(toSpot) &&
      !shouldSkipIntracityLeg(fromSpot, toSpot) &&
      window.TravelMapCore?.getCachedRoute
    ) {
      const cached = window.TravelMapCore.getCachedRoute(
        { lat: fromSpot.lat, lon: fromSpot.lon },
        { lat: toSpot.lat, lon: toSpot.lon },
        effectiveMode,
        trip
      );
      if (cached && Number.isFinite(cached.durationSeconds) && cached.durationSeconds > 0) {
        return Math.max(1, Math.round(cached.durationSeconds / 60));
      }
    }

    if (isAirportTransferSpot(toSpot)) {
      if (hasValidCoords(fromSpot) && hasValidCoords(toSpot)) {
        const km = haversineKm(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon);
        if (km <= 120) {
          return Math.max(45, Math.min(75, Math.round((km / 40) * 60) + 10));
        }
      }
      return 60; // 市區前往機場預設車程 60 分鐘
    }
    if (hasValidCoords(fromSpot) && hasValidCoords(toSpot) && !shouldSkipIntracityLeg(fromSpot, toSpot)) {
      const km = haversineKm(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon);
      if (effectiveMode === 'walking' || km <= 1.2) {
        return Math.max(10, Math.round(((km * 1.25) / 4.5) * 60));
      }
      const speedKmh = effectiveMode === 'transit' ? 18 : 24;
      return Math.max(10, Math.min(90, Math.round(((km * 1.35) / speedKmh) * 60)));
    }
    // 未預訂或無座標的酒店往返採用可編輯的 fallbackTravelMins（預設 25 分鐘）
    if (fromSpot?.hotelRole || toSpot?.hotelRole || fromSpot?.category === '住宿' || toSpot?.category === '住宿') {
      return prefs.fallbackTravelMins;
    }
    return Math.min(prefs.fallbackTravelMins, 25);
  }

  /**
   * 建構單日車程矩陣（單一事實來源）：
   * 統一透過 TravelMapCore.planRoute(..., { allowHeadless: true }) 取得與地圖／中間交通膠囊完全一致的路線耗時與快取，
   * 確保「膠囊顯示分鐘數」與「下一張卡片開始時間所加分鐘數」永遠讀取同一份資料，絕不脫鉤。
   */
  async function buildDayTravelMatrixWithMapRoutes(daySpots, trip = null) {
    const groundSpots = (Array.isArray(daySpots) ? daySpots : []).filter((s) => !isFlightOrIntercitySpot(s));
    const effectiveMode = getEffectiveRoutingMode(trip);
    const travelMatrix = {
      pairs: new Map(),
      stats: { cacheHits: 0, onlineHits: 0, haversineFallbacks: 0 },
    };

    const core = window.TravelMapCore;
    if (!core || groundSpots.length < 2) return travelMatrix;

    for (let i = 0; i < groundSpots.length - 1; i++) {
      const fromSpot = groundSpots[i];
      const toSpot = groundSpots[i + 1];
      if (!hasValidCoords(fromSpot) || !hasValidCoords(toSpot)) continue;
      if (shouldSkipIntracityLeg(fromSpot, toSpot)) continue;

      const pairId = `${fromSpot.id}->${toSpot.id}`;
      let route = null;
      if (typeof core.planRoute === 'function') {
        try {
          route = await core.planRoute(
            { lat: fromSpot.lat, lon: fromSpot.lon },
            { lat: toSpot.lat, lon: toSpot.lon },
            effectiveMode,
            trip,
            { allowHeadless: true }
          );
        } catch {
          route = null;
        }
      }
      if (route && Number.isFinite(route.durationSeconds) && route.durationSeconds > 0) {
        const mins = Math.max(1, Math.round(route.durationSeconds / 60));
        travelMatrix.pairs.set(pairId, {
          durationMins: mins,
          distanceKm: Math.round(((route.distanceMeters || 0) / 1000) * 100) / 100,
          source: route.source || 'route',
        });
        if (route.fromCache) travelMatrix.stats.cacheHits++;
        else if (route.estimated) travelMatrix.stats.haversineFallbacks++;
        else travelMatrix.stats.onlineHits++;
      }
    }

    return travelMatrix;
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
  function recalculateDayTimeline(daySpots, trip = null, travelMatrix = null, options = {}) {
    if (!Array.isArray(daySpots) || daySpots.length === 0) return { fatigueReport: null, shiftedCount: 0 };

    const cascadeAllAfterConflict = Boolean(options?.cascadeAllAfterConflict);
    const plannedMins = new Array(daySpots.length).fill(null);
    const lockedFlags = new Array(daySpots.length).fill(false);
    const forceWriteIndices = new Set();

    // 步驟 1：標記固定時間錨點（航班、高鐵、抵達樞紐與明確鎖定項）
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
        const travelMins = prevSpot ? estimateIntracityTravelMinutes(prevSpot, s, trip, travelMatrix) : 60;
        const suggestedLeave = roundToNearest5(Math.max(30, flightMins - bufferMins - travelMins));
        plannedMins[i] = Math.min(suggestedLeave, roundToNearest5(Math.max(0, flightMins - 30)));
        lockedFlags[i] = true;
      }
    }

    // 步驟 3：由前至後順推整日時間軸（統一公式：前段可出發時間 + 交通耗時 = 下段開始時間）
    const prefs = getTripSchedulePrefs(trip);
    const paceCfg = TRIP_PACE_PRESETS[prefs.pace] || TRIP_PACE_PRESETS.balanced;
    let accumulatedFatigueHours = 0;
    let shiftedCount = 0;

    for (let i = 0; i < daySpots.length; i++) {
      const s = daySpots[i];
      const existingMins = parseTimeToMinutes(s.time);

      // 計算依前一站推算出的最早合理開始時間
      let earliestFromPrev = null;
      if (i > 0) {
        const prevSpot = daySpots[i - 1];
        const prevFlightArrival = extractFlightArrivalMinutes(prevSpot);
        if (prevFlightArrival !== null) {
          const travelMins = estimateIntracityTravelMinutes(prevSpot, s, trip, travelMatrix);
          earliestFromPrev = isArrivalAirportSpot(s)
            ? roundToNearest5(prevFlightArrival)
            : ceilToNearest5(prevFlightArrival + 60 + travelMins);
        } else {
          const prevMins =
            plannedMins[i - 1] !== null ? plannedMins[i - 1] : parseTimeToMinutes(prevSpot.time) ?? 9 * 60;
          const stayOrBufferMins = parseStayMinutes(prevSpot, trip);
          const departMins = prevMins + stayOrBufferMins;
          const travelMins = estimateIntracityTravelMinutes(prevSpot, s, trip, travelMatrix);
          const isChainTransition = Boolean(
            prevSpot.chainRole === 'arrival_hub' ||
              isArrivalAirportSpot(prevSpot) ||
              prevSpot.hotelRole ||
              s.hotelRole ||
              prevSpot.chainRole === 'hotel_checkin' ||
              prevSpot.chainRole === 'luggage_drop' ||
              s.chainRole === 'hotel_checkin' ||
              s.chainRole === 'luggage_drop'
          );
          const fatigueExcess = Math.max(0, accumulatedFatigueHours - 5.0);
          const fatigueBuffer = isChainTransition
            ? 0
            : Math.min(30, roundToNearest5(paceCfg.baseBufferMins * (1 + paceCfg.fatigueAlpha * fatigueExcess)));
          earliestFromPrev = ceilToNearest5(departMins + travelMins + fatigueBuffer);
        }
      }

      if (lockedFlags[i]) {
        // 若啟用衝突順延模式（更新落地至入住鏈／酒店排程／重算路線），僅航班／高鐵起飛與抵達樞紐為硬錨點；
        // 其餘任何景點／餐廳／門票若原時間早於前段可抵達時間，一律自動順延避免時間倒流！
        const isHardTransportAnchor = Boolean(
          isFlightOrIntercitySpot(s) || s.chainRole === 'arrival_hub' || isArrivalAirportSpot(s)
        );
        if (
          cascadeAllAfterConflict &&
          !isHardTransportAnchor &&
          earliestFromPrev !== null &&
          plannedMins[i] !== null &&
          earliestFromPrev > plannedMins[i]
        ) {
          plannedMins[i] = earliestFromPrev;
          forceWriteIndices.add(i);
          shiftedCount++;
        }
        accumulatedFatigueHours += (parseStayMinutes(s, trip) / 60) * getCategoryFatigueWeight(s);
        continue;
      }

      // 往後找最近一個不可移動的硬錨點（cascade 模式下僅限出發航班／高鐵，絕不因後方景點／門票把酒店入住往回壓縮）
      let nextHardBoundMins = null;
      if (!cascadeAllAfterConflict) {
        for (let j = i + 1; j < daySpots.length; j++) {
          if (lockedFlags[j] && plannedMins[j] !== null) {
            nextHardBoundMins = plannedMins[j];
            break;
          }
        }
      } else {
        for (let j = i + 1; j < daySpots.length; j++) {
          const cand = daySpots[j];
          if (
            lockedFlags[j] &&
            plannedMins[j] !== null &&
            (isFlightOrIntercitySpot(cand) || (isAirportTransferSpot(cand) && !isArrivalAirportSpot(cand)))
          ) {
            nextHardBoundMins = plannedMins[j];
            break;
          }
        }
      }

      let targetMins = i === 0 ? (existingMins !== null ? existingMins : 9 * 60) : earliestFromPrev;

      // 酒店 Check-in 不可早於酒店規定最早入住時間（若有）
      if (s.chainRole === 'hotel_checkin' && Number.isFinite(Number(s._minCheckInMins))) {
        targetMins = Math.max(targetMins, Number(s._minCheckInMins));
      }

      if (nextHardBoundMins !== null && targetMins >= nextHardBoundMins) {
        const minFloor = i > 0 && plannedMins[i - 1] !== null ? plannedMins[i - 1] + 15 : 0;
        const safeCeiling = Math.max(0, nextHardBoundMins - 15);
        targetMins = roundToNearest5(Math.min(safeCeiling, Math.max(minFloor, nextHardBoundMins - 30)));
      }

      if (existingMins !== null && targetMins !== existingMins) {
        shiftedCount++;
      }
      plannedMins[i] = targetMins;
      accumulatedFatigueHours += (parseStayMinutes(s, trip) / 60) * getCategoryFatigueWeight(s);
    }

    // 步驟 4：寫回時間（非固定錨點與因衝突被順延的節點一律寫回）
    for (let i = 0; i < daySpots.length; i++) {
      if (plannedMins[i] !== null && (!isFixedTimeAnchor(daySpots[i]) || forceWriteIndices.has(i))) {
        daySpots[i].time = formatMinutesToTime(plannedMins[i]);
      }
    }

    return {
      fatigueReport: analyzeDayFatigueAndPace(daySpots, trip),
      shiftedCount,
    };
  }

  async function calibrateAllTripDaysTimes() {
    const trip = getActiveTrip();
    const totalDays = getTripDays();
    const prefs = getTripSchedulePrefs(trip);
    const menuTrigger = document.getElementById('btn-smart-schedule-menu');
    const originalTriggerHtml = menuTrigger ? menuTrigger.innerHTML : '';

    if (menuTrigger) {
      menuTrigger.disabled = true;
      menuTrigger.innerHTML = '<span>⏳ 校準時間中...</span>';
    }

    let calibratedDays = 0;
    let totalOnlineHits = 0;
    let totalCacheHits = 0;
    let totalOfflineHits = 0;

    try {
      for (let d = 1; d <= totalDays; d++) {
        const daySpots = getSortedDaySpots(d, trip);
        if (daySpots.length < 2) continue;
        let travelMatrix = null;
        if (window.TravelMapCore) {
          travelMatrix = await buildDayTravelMatrixWithMapRoutes(daySpots, trip);
          totalOnlineHits += travelMatrix?.stats?.onlineHits || 0;
          totalCacheHits += travelMatrix?.stats?.cacheHits || 0;
          totalOfflineHits += travelMatrix?.stats?.haversineFallbacks || 0;
        }
        recalculateDayTimeline(daySpots, trip, travelMatrix, { cascadeAllAfterConflict: true });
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

      const sourceNote =
        totalOnlineHits > 0
          ? `（含 ${totalOnlineHits} 段線上實測${totalCacheHits > 0 ? `、${totalCacheHits} 段快取` : ''}）`
          : totalCacheHits > 0
          ? `（命中 ${totalCacheHits} 段本機快取）`
          : totalOfflineHits > 0
          ? '（離線直線估算模式）'
          : '';
      showToast(`⏱️ 已完成整趟旅程 ${calibratedDays} 天時間校準${sourceNote}`, 'success');
    } finally {
      if (menuTrigger) {
        menuTrigger.disabled = false;
        menuTrigger.innerHTML = originalTriggerHtml;
      }
    }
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

  function findExistingHotelRoleSpot(daySpots, role) {
    const byRole = daySpots.find((s) => s.hotelRole === role);
    if (byRole) return byRole;
    if (role === 'checkout') {
      return daySpots.find((s) => s.category === '住宿' && /退房|check[\s-]*out/i.test(s.name || ''));
    }
    if (role === 'checkin') {
      return daySpots.find((s) => s.category === '住宿' && /入住|check[\s-]*in/i.test(s.name || ''));
    }
    if (role === 'depart') {
      return daySpots.find((s) => s.category === '住宿' && /出發|出发/.test(s.name || ''));
    }
    if (role === 'return') {
      return daySpots.find((s) => s.category === '住宿' && /返回|回酒店/.test(s.name || ''));
    }
    return null;
  }

  async function applyHotelScheduleForDay(trip, dayNum, totalDays, fallbackName) {
    const { checkInHotel, checkOutHotel, stayingHotel } = resolveDayHotelPlan(trip, dayNum, totalDays, fallbackName);
    if (!checkInHotel && !checkOutHotel && !stayingHotel) {
      return { added: 0, updated: 0, onlineHits: 0, cacheHits: 0 };
    }

    const prefs = getTripSchedulePrefs(trip);
    const bufMins = prefs.hotelBufferMins;
    const travelFallback = prefs.fallbackTravelMins;

    const daySpots = getSortedDaySpots(dayNum, trip);
    let added = 0;
    let updated = 0;

    const upsertRoleSpot = (role, { name, location, notes, defaultTime }) => {
      const existing = findExistingHotelRoleSpot(daySpots, role);
      if (existing) {
        existing.hotelRole = role;
        existing.name = name;
        if (location) existing.location = location;
        existing.notes = notes;
        updated++;
        return { spot: existing, isNew: false };
      }
      const created = normalizeSpot({
        id: uid('spot'),
        day: dayNum,
        time: defaultTime,
        name,
        category: '住宿',
        location: location || '',
        notes,
        hotelRole: role,
        durationMins: role === 'checkin' || role === 'checkout' ? bufMins : 60,
      });
      trip.itinerary.push(created);
      added++;
      return { spot: created, isNew: true };
    };

    const nextOrder = [...daySpots];

    // 1. 早晨：退房（Check-out）或從酒店出發
    if (checkOutHotel) {
      const { spot, isNew } = upsertRoleSpot('checkout', {
        name: `🏨 ${checkOutHotel.name} 退房／寄放行李`,
        location: checkOutHotel.address,
        notes: checkOutHotel.isPlaceholder
          ? `預留退房與寄放行李緩衝約 ${bufMins} 分鐘（日後預訂酒店後可隨時更新名稱與地址）`
          : `預計 ${checkOutHotel.checkOutTime} 前辦理退房，預留退房／寄放行李約 ${bufMins} 分鐘`,
        defaultTime: '08:30',
      });
      if (isNew) {
        const firstNonFlightIdx = nextOrder.findIndex((s) => !isFlightOrIntercitySpot(s));
        nextOrder.splice(firstNonFlightIdx === -1 ? 0 : firstNonFlightIdx, 0, spot);
      }
    } else if (stayingHotel) {
      const firstSpotTime = parseTimeToMinutes(nextOrder[0]?.time);
      const departDefault =
        firstSpotTime !== null ? formatMinutesToTime(Math.max(360, firstSpotTime - travelFallback)) : '08:30';
      const { spot, isNew } = upsertRoleSpot('depart', {
        name: `🏨 從 ${stayingHotel.name} 出發`,
        location: stayingHotel.address,
        notes: stayingHotel.isPlaceholder
          ? `每日出發起點占位，已預留往返市區約 ${travelFallback} 分鐘車程緩衝`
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
          ? `預留 Check-in 辦理與放行李約 ${bufMins} 分鐘（待預訂酒店後可替換為實際酒店名稱與地址）`
          : `辦理入住（${checkInHotel.checkInTime} 起），預留辦理與整理行李約 ${bufMins} 分鐘`,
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

    // 4. 統一透過地圖路線引擎取得與膠囊完全一致的點對點車程矩陣
    let travelMatrix = null;
    if (window.TravelMapCore) {
      travelMatrix = await buildDayTravelMatrixWithMapRoutes(nextOrder, trip);
    }

    // 5. 統一以共用引擎重算整日時間軸並向後級聯順延衝突節點
    recalculateDayTimeline(nextOrder, trip, travelMatrix, { cascadeAllAfterConflict: true });
    nextOrder.forEach((s, idx) => {
      s.order = idx;
    });

    return {
      added,
      updated,
      onlineHits: travelMatrix?.stats?.onlineHits || 0,
      cacheHits: travelMatrix?.stats?.cacheHits || 0,
    };
  }

  // ==================== P2-1: 交通憑證與酒店排程端到端聯動鏈 ====================
  const REGION_DETECT_RULES = [
    { region: 'MO', re: /澳門|澳门|macau|macao|mfm/i },
    { region: 'HK', re: /香港|hong\s*kong|hkg/i },
    { region: 'TW', re: /台北|臺北|桃園|桃园|松山|高雄|台中|臺中|台灣|臺灣|taipei|tpe|tsa|khh/i },
    { region: 'JP', re: /東京|东京|成田|羽田|大阪|關西|关西|京都|福岡|福冈|札幌|沖繩|冲绳|名古屋|日本|nrt|hnd|kix|fuk|cts|oka/i },
    { region: 'KR', re: /首爾|首尔|仁川|金浦|釜山|濟州|济州|韓國|韩国|icn|gmp|pus/i },
    { region: 'SG', re: /新加坡|樟宜|singapore|sin/i },
    { region: 'TH', re: /曼谷|素萬那普|廊曼|清邁|清迈|普吉|泰國|泰国|bkk|dmk/i },
    { region: 'CN', re: /南京|祿口|禄口|上海|浦東|浦东|虹橋|虹桥|北京|首都|大興|大兴|廣州|广州|白雲|白云|深圳|寶安|宝安|成都|杭州|重慶|重庆|西安|廈門|厦门|珠海|武漢|武汉|長沙|长沙|nkg|pvg|sha|pek|pkx|can|szx/i },
  ];

  function detectPlaceRegion(text) {
    const s = String(text || '').trim();
    if (!s) return null;
    for (const rule of REGION_DETECT_RULES) {
      if (rule.re.test(s)) return rule.region;
    }
    return null;
  }

  function classifyTransportVoucher(voucher) {
    if (!voucher || typeof voucher !== 'object') {
      return {
        kind: 'train_bus',
        label: '交通接駁',
        hubIcon: '🚉',
        exitBufferMins: 15,
        preDepartBufferMins: 30,
      };
    }

    const joined = `${voucher.codeNumber || ''} ${voucher.origin || ''} ${voucher.destination || ''} ${voucher.notes || ''}`;
    if (voucher.type === 'flight') {
      const originReg = detectPlaceRegion(voucher.origin);
      const destReg = detectPlaceRegion(voucher.destination);
      const isDomestic = Boolean(originReg && destReg && originReg === destReg);
      if (isDomestic) {
        return {
          kind: 'domestic_flight',
          label: '國內航班',
          hubIcon: '🛬',
          exitBufferMins: 35,
          preDepartBufferMins: 105,
        };
      }
      return {
        kind: 'intl_flight',
        label: '國際／跨區航班',
        hubIcon: '🛬',
        exitBufferMins: 60,
        preDepartBufferMins: 150,
      };
    }

    if (/船|渡輪|渡轮|ferry|噴射飛航|金光飛航|碼頭|码头/i.test(joined)) {
      return {
        kind: 'ferry',
        label: '渡輪／客船',
        hubIcon: '⛴️',
        exitBufferMins: 30,
        preDepartBufferMins: 45,
      };
    }

    if (/高鐵|高铁|動車|动车|新幹線|新干线|shinkansen|tgv|eurostar|\b[GDC]\d{1,4}\b/i.test(joined)) {
      return {
        kind: 'hsr',
        label: '高鐵／動車',
        hubIcon: '🚄',
        exitBufferMins: 15,
        preDepartBufferMins: 40,
      };
    }

    return {
      kind: 'train_bus',
      label: '火車／客運',
      hubIcon: '🚉',
      exitBufferMins: 15,
      preDepartBufferMins: 30,
    };
  }

  function getDayArrivalTransportVoucher(trip, dayNum) {
    const dayIso = getIsoDateForDay(dayNum);
    if (!dayIso || !Array.isArray(trip?.vouchers)) return null;
    return (
      trip.vouchers.find(
        (v) => v && (v.type === 'flight' || v.type === 'train') && v.date === dayIso
      ) || null
    );
  }

  async function generateArrivalToHotelChain(trip, dayNum, voucherId = null) {
    if (!trip || !Array.isArray(trip.itinerary)) {
      return { added: 0, updated: 0, mode: 'none', profile: null };
    }
    const dayIso = getIsoDateForDay(dayNum);
    const totalDays = getTripDays();
    const voucher = voucherId
      ? (trip.vouchers || []).find((v) => v && v.id === voucherId)
      : getDayArrivalTransportVoucher(trip, dayNum);

    if (!voucher || (voucher.type !== 'flight' && voucher.type !== 'train')) {
      return { added: 0, updated: 0, mode: 'none', profile: null };
    }

    const profile = classifyTransportVoucher(voucher);
    const prefs = getTripSchedulePrefs(trip);
    const { checkInHotel, stayingHotel } = resolveDayHotelPlan(trip, dayNum, totalDays, '酒店（待定）');
    const targetHotel = checkInHotel || stayingHotel;

    // 推算抵達時間（優先 endTime -> 備註抵達時間 -> startTime + 預估航程／車程）
    const endMins = parseTimeToMinutes(voucher.endTime);
    const startMins = parseTimeToMinutes(voucher.startTime);
    let arrivalMins = endMins;
    if (arrivalMins === null && startMins !== null) {
      arrivalMins = startMins + (voucher.type === 'flight' ? 120 : 60);
    }
    if (arrivalMins === null) arrivalMins = 14 * 60;

    const exitReadyMins = arrivalMins + profile.exitBufferMins;
    const destName = String(voucher.destination || trip.destinationCity || '抵達站點').trim();
    const knownAirport = voucher.type === 'flight' ? lookupKnownAirport(destName) : null;
    const hubDisplayName = knownAirport?.name || destName;

    let added = 0;
    let updated = 0;

    const upsertChainSpot = (chainRole, payload) => {
      let existing = trip.itinerary.find(
        (s) => Number(s.day) === dayNum && s.linkedVoucherId === voucher.id && s.chainRole === chainRole
      );
      if (!existing && chainRole === 'hotel_checkin') {
        existing = findExistingHotelRoleSpot(getSortedDaySpots(dayNum, trip), 'checkin');
      }
      if (existing) {
        Object.assign(existing, payload, {
          linkedVoucherId: voucher.id,
          chainRole,
        });
        updated++;
        return { spot: existing, isNew: false };
      }
      const created = normalizeSpot({
        id: uid('spot'),
        day: dayNum,
        linkedVoucherId: voucher.id,
        chainRole,
        ...payload,
      });
      trip.itinerary.push(created);
      added++;
      return { spot: created, isNew: true };
    };

    // 1. 抵達節點（機場／車站，含自動通關／出站耗時與內建機場座標）
    const hubPayload = {
      time: formatMinutesToTime(arrivalMins),
      name: `${profile.hubIcon} 抵達：${hubDisplayName}${voucher.terminal ? ` (${voucher.terminal})` : ''}`,
      category: '交通',
      location: hubDisplayName,
      notes: `銜接 ${voucher.codeNumber || profile.label}，已自動計入${profile.label}通關／出站緩衝 ${profile.exitBufferMins} 分鐘`,
      durationMins: profile.exitBufferMins,
      isFixedTime: true,
      airportRole: voucher.type === 'flight' ? 'arrival' : undefined,
      ...(knownAirport ? { lat: knownAirport.lat, lon: knownAirport.lon } : {}),
    };
    const { spot: hubSpot } = upsertChainSpot('arrival_hub', hubPayload);

    // 2. 銜接酒店節點（判斷早到「寄放行李」或正常「Check-in 入住」）
    let hotelChainMode = 'hub_only';
    if (targetHotel) {
      const checkInTargetMins = parseTimeToMinutes(targetHotel.checkInTime) ?? 15 * 60;
      const existingHotelSpot = trip.itinerary.find(
        (s) => s.category === '住宿' && hasValidCoords(s) && s.name?.includes(targetHotel.name)
      );

      let travelToHotelMins = prefs.fallbackTravelMins;
      if (hasValidCoords(hubSpot) && existingHotelSpot && window.TravelMapCore) {
        const mat = await buildDayTravelMatrixWithMapRoutes([hubSpot, existingHotelSpot], trip);
        const leg = mat?.pairs?.get(`${hubSpot.id}->${existingHotelSpot.id}`);
        if (leg && Number.isFinite(leg.durationMins)) {
          travelToHotelMins = Math.max(5, Math.round(leg.durationMins));
        }
      } else if (voucher.type === 'flight') {
        travelToHotelMins = Math.max(prefs.fallbackTravelMins, 45);
      }

      const hotelArriveMins = ceilToNearest5(exitReadyMins + travelToHotelMins);
      const isEarlyDrop = checkInHotel && hotelArriveMins < checkInTargetMins - 20;

      if (isEarlyDrop) {
        hotelChainMode = 'luggage_drop';
        upsertChainSpot('luggage_drop', {
          time: formatMinutesToTime(hotelArriveMins),
          name: `🧳 ${targetHotel.name} 寄放行李`,
          category: '住宿',
          location: targetHotel.address || '',
          notes: `提前抵達酒店寄放行李（正式入住時間 ${targetHotel.checkInTime} 起），預留約 15 分鐘整理後即可輕鬆展開行程`,
          durationMins: 15,
          isFixedTime: false,
          ...(existingHotelSpot ? { lat: existingHotelSpot.lat, lon: existingHotelSpot.lon } : {}),
        });
      } else {
        hotelChainMode = 'hotel_checkin';
        const checkinTimeMins = Math.max(hotelArriveMins, checkInTargetMins);
        upsertChainSpot('hotel_checkin', {
          time: formatMinutesToTime(checkinTimeMins),
          name: `🏨 ${targetHotel.name} Check-in 入住`,
          category: '住宿',
          location: targetHotel.address || '',
          notes: targetHotel.isPlaceholder
            ? `銜接抵達交通自動安排入住，預留辦理與放行李約 ${prefs.hotelBufferMins} 分鐘`
            : `銜接抵達交通辦理入住（${targetHotel.checkInTime} 起），預留辦理約 ${prefs.hotelBufferMins} 分鐘`,
          durationMins: prefs.hotelBufferMins,
          hotelRole: 'checkin',
          isFixedTime: false,
          _minCheckInMins: checkInTargetMins,
          ...(existingHotelSpot ? { lat: existingHotelSpot.lat, lon: existingHotelSpot.lon } : {}),
        });
      }
    }

    // 3. 重新排序並以共用引擎重算整日時間軸（融合地圖實測地鐵／公車耗時，並強制向後級聯順延所有衝突節點）
    const sortedDay = getSortedDaySpots(dayNum, trip);
    let travelMatrix = null;
    if (window.TravelMapCore) {
      travelMatrix = await buildDayTravelMatrixWithMapRoutes(sortedDay, trip);
    }
    const recalcResult = recalculateDayTimeline(sortedDay, trip, travelMatrix, { cascadeAllAfterConflict: true });
    sortedDay.forEach((s, idx) => {
      s.order = idx;
    });

    return {
      added,
      updated,
      shiftedCount: recalcResult?.shiftedCount || 0,
      mode: hotelChainMode,
      profile,
      dayIso,
    };
  }

  function recalculateActiveDayWithLegs(resolvedLegsMap) {
    if (!resolvedLegsMap || resolvedLegsMap.size === 0) return false;
    const trip = getActiveTrip();
    const daySpots = getSortedDaySpots(uiState.activeDay, trip);
    if (daySpots.length < 2) return false;

    const beforeTimes = daySpots.map((s) => s.time || '');
    recalculateDayTimeline(daySpots, trip, { pairs: resolvedLegsMap }, { cascadeAllAfterConflict: true });
    const changed = daySpots.some((s, idx) => (s.time || '') !== beforeTimes[idx]);
    if (changed) {
      saveState();
      renderItinerary();
      window.TravelMapUI?.refreshTimelineLegs?.({ cascadeTimeline: false });
      window.TravelJournal?.render?.();
    }
    return changed;
  }

  function openHotelScheduleModal() {
    const modal = document.getElementById('hotel-schedule-modal');
    if (!modal) return;
    const trip = getActiveTrip();
    const prefs = getTripSchedulePrefs(trip);
    const hotelVouchers = (trip.vouchers || []).filter((v) => v && v.type === 'hotel');

    const dayLabel = document.getElementById('hotel-schedule-day-radio-label');
    if (dayLabel) dayLabel.textContent = `僅套用 Day ${uiState.activeDay}`;

    const bufInput = document.getElementById('hotel-schedule-checkin-buffer');
    const modeSelect = document.getElementById('hotel-schedule-travel-mode');
    const fbTravelInput = document.getElementById('hotel-schedule-fallback-travel');
    const paceSelect = document.getElementById('hotel-schedule-pace');
    const onlineToggle = document.getElementById('hotel-schedule-online-routing');
    if (bufInput) bufInput.value = prefs.hotelBufferMins;
    if (modeSelect) modeSelect.value = prefs.travelMode;
    if (fbTravelInput) fbTravelInput.value = prefs.fallbackTravelMins;
    if (paceSelect) paceSelect.value = prefs.pace;
    if (onlineToggle) {
      onlineToggle.checked = window.TravelMapCore?.isOnlineRoutingEnabled
        ? window.TravelMapCore.isOnlineRoutingEnabled()
        : true;
    }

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

  // ==================== P0-2: 約束排順路演算法、多起點模式與衝突偵測引擎 ====================
  let pendingOptimizePlan = null;

  function calcSpotsPathKm(spots) {
    let km = 0;
    let prev = null;
    for (const s of spots) {
      if (!s || isFlightOrIntercitySpot(s) || !hasValidCoords(s)) continue;
      if (prev && !shouldSkipIntracityLeg(prev, s)) {
        km += haversineKm(prev.lat, prev.lon, s.lat, s.lon);
      }
      prev = s;
    }
    return km;
  }

  function estimateLegMinutesSimple(a, b) {
    if (!a || !b || shouldSkipIntracityLeg(a, b)) return 0;
    if (hasValidCoords(a) && hasValidCoords(b)) {
      const distKm = haversineKm(a.lat, a.lon, b.lat, b.lon);
      // 1.35x 市區繞路係數，均速約 22 km/h，下限 10 分鐘
      return Math.max(10, roundToNearest5(((distKm * 1.35) / 22) * 60));
    }
    return 20;
  }

  function evaluateFlexBlockCost(ordered, segStartMins, prevCoord, nextAnchorCoord, nextAnchorMins) {
    let totalKm = 0;
    let penalty = 0;
    let currMins = Number.isFinite(segStartMins) ? segStartMins : 9 * 60;
    let prevPos = prevCoord || null;

    for (let i = 0; i < ordered.length; i++) {
      const spot = ordered[i];
      if (prevPos && hasValidCoords(spot)) {
        const d = haversineKm(prevPos.lat, prevPos.lon, spot.lat, spot.lon);
        totalKm += d;
        currMins += Math.max(10, Math.round(((d * 1.35) / 22) * 60));
      } else if (i > 0) {
        currMins += 20;
      }

      const openMins = parseTimeToMinutes(spot.openTime);
      const closeMins = parseTimeToMinutes(spot.closeTime);
      const stayMins = parseStayMinutes(spot);

      if (openMins !== null && currMins < openMins - 15) {
        const wait = openMins - currMins;
        penalty += 25 + wait * 0.5;
        currMins = openMins;
      }
      if (closeMins !== null) {
        if (currMins >= closeMins) {
          penalty += 600 + (currMins - closeMins) * 2;
        } else if (currMins + stayMins > closeMins) {
          penalty += 300 + (currMins + stayMins - closeMins);
        }
      }

      currMins += stayMins;
      if (hasValidCoords(spot)) prevPos = { lat: spot.lat, lon: spot.lon };
    }

    if (nextAnchorCoord && prevPos) {
      const tailKm = haversineKm(prevPos.lat, prevPos.lon, nextAnchorCoord.lat, nextAnchorCoord.lon);
      totalKm += tailKm;
      currMins += Math.max(10, Math.round(((tailKm * 1.35) / 22) * 60));
    }
    if (nextAnchorMins !== null && Number.isFinite(nextAnchorMins) && currMins > nextAnchorMins) {
      penalty += 800 + (currMins - nextAnchorMins) * 3;
    }

    return { totalKm, penalty, score: totalKm + penalty };
  }

  function orderFlexBlockWithConstraints(block, segStartMins, prevCoord, nextAnchorCoord, nextAnchorMins, forcedStartId) {
    const withCoords = block.filter((s) => hasValidCoords(s));
    const withoutCoords = block.filter((s) => !hasValidCoords(s));
    if (withCoords.length < 2) {
      return { ordered: [...block], totalKm: calcSpotsPathKm(block), optimized: false };
    }

    let startSpot = null;
    if (forcedStartId) {
      startSpot = withCoords.find((s) => s.id === forcedStartId) || null;
    }
    if (!startSpot && prevCoord) {
      let bestScore = Infinity;
      for (const cand of withCoords) {
        const d = haversineKm(prevCoord.lat, prevCoord.lon, cand.lat, cand.lon);
        const closeMins = parseTimeToMinutes(cand.closeTime);
        const urgencyBias = closeMins !== null && closeMins <= segStartMins + 180 ? -2.5 : 0;
        if (d + urgencyBias < bestScore) {
          bestScore = d + urgencyBias;
          startSpot = cand;
        }
      }
    }
    if (!startSpot) {
      startSpot = hasValidCoords(block[0]) ? block[0] : withCoords[0];
    }

    // 1. 約束貪婪初始解（距離 + 營業時間急迫度）
    const remaining = withCoords.filter((s) => s.id !== startSpot.id);
    const ordered = [startSpot];
    let simMins = (Number.isFinite(segStartMins) ? segStartMins : 9 * 60) + parseStayMinutes(startSpot);

    while (remaining.length > 0) {
      const current = ordered[ordered.length - 1];
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const cand = remaining[i];
        const d = haversineKm(current.lat, current.lon, cand.lat, cand.lon);
        const estArrive = simMins + Math.max(10, Math.round(((d * 1.35) / 22) * 60));
        const openMins = parseTimeToMinutes(cand.openTime);
        const closeMins = parseTimeToMinutes(cand.closeTime);
        let twPenalty = 0;
        if (openMins !== null && estArrive < openMins - 15) {
          twPenalty += 12 + (openMins - estArrive) * 0.25;
        }
        if (closeMins !== null) {
          const stay = parseStayMinutes(cand);
          if (estArrive >= closeMins) twPenalty += 500;
          else if (estArrive + stay > closeMins) twPenalty += 220;
          else if (closeMins - (estArrive + stay) <= 60) twPenalty -= 2.0; // 快打烊優先
        }
        const score = d + twPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      const picked = remaining.splice(bestIdx, 1)[0];
      const legD = haversineKm(current.lat, current.lon, picked.lat, picked.lon);
      simMins += Math.max(10, Math.round(((legD * 1.35) / 22) * 60)) + parseStayMinutes(picked);
      ordered.push(picked);
    }

    // 2. 2-Opt 局部交換（僅接受總成本下降且不增加時間窗違規的交換）
    let bestRoute = [...ordered];
    let bestEval = evaluateFlexBlockCost(bestRoute, segStartMins, prevCoord, nextAnchorCoord, nextAnchorMins);
    const lockFirst = Boolean(forcedStartId || prevCoord);
    const startIdx = lockFirst ? 1 : 0;

    if (bestRoute.length >= 3 && bestRoute.length <= 20) {
      let improved = true;
      let iter = 0;
      while (improved && iter < 40) {
        improved = false;
        iter++;
        for (let i = startIdx; i < bestRoute.length - 1; i++) {
          for (let k = i + 1; k < bestRoute.length; k++) {
            const candidate = [
              ...bestRoute.slice(0, i),
              ...bestRoute.slice(i, k + 1).reverse(),
              ...bestRoute.slice(k + 1),
            ];
            const candEval = evaluateFlexBlockCost(candidate, segStartMins, prevCoord, nextAnchorCoord, nextAnchorMins);
            if (candEval.penalty <= bestEval.penalty && candEval.score + 0.01 < bestEval.score) {
              bestRoute = candidate;
              bestEval = candEval;
              improved = true;
            }
          }
        }
      }
    }

    return {
      ordered: [...bestRoute, ...withoutCoords],
      totalKm: bestEval.totalKm,
      optimized: true,
    };
  }

  function detectRoutePlanConflicts(simulatedSpots) {
    const conflicts = [];
    if (!Array.isArray(simulatedSpots)) return conflicts;

    for (let i = 0; i < simulatedSpots.length; i++) {
      const spot = simulatedSpots[i];
      if (!spot || isFlightOrIntercitySpot(spot)) continue;
      const arriveMins = parseTimeToMinutes(spot.time);
      if (arriveMins === null) continue;

      const stayMins = parseStayMinutes(spot);
      const leaveMins = arriveMins + stayMins;
      const openMins = parseTimeToMinutes(spot.openTime);
      const closeMins = parseTimeToMinutes(spot.closeTime);

      if (openMins !== null && arriveMins < openMins - 15) {
        conflicts.push({
          type: 'ARRIVE_BEFORE_OPEN',
          severity: 'warning',
          spotId: spot.id,
          spotName: spot.name,
          message: `「${spot.name}」預計 ${formatMinutesToTime(arriveMins)} 抵達，早於營業開始時間 ${spot.openTime}（需等候約 ${openMins - arriveMins} 分鐘）。`,
        });
      }

      if (closeMins !== null) {
        if (arriveMins >= closeMins) {
          conflicts.push({
            type: 'ARRIVE_AFTER_CLOSE',
            severity: 'error',
            spotId: spot.id,
            spotName: spot.name,
            message: `「${spot.name}」預計 ${formatMinutesToTime(arriveMins)} 抵達，已超過打烊時間 ${spot.closeTime}。`,
          });
        } else if (leaveMins > closeMins) {
          conflicts.push({
            type: 'ARRIVE_AFTER_CLOSE',
            severity: 'error',
            spotId: spot.id,
            spotName: spot.name,
            message: `「${spot.name}」預計停留至 ${formatMinutesToTime(leaveMins)}，會超過打烊時間 ${spot.closeTime}。`,
          });
        }
      }

      // 檢查是否能趕上下一個固定時間錨點（預約／航班）
      if (i + 1 < simulatedSpots.length) {
        const nextSpot = simulatedSpots[i + 1];
        const nextAnchorMins = parseTimeToMinutes(nextSpot.time);
        if (nextAnchorMins !== null && (isFixedTimeAnchor(nextSpot) || isFlightOrIntercitySpot(nextSpot))) {
          const travelMins = estimateLegMinutesSimple(spot, nextSpot);
          const projectedArriveNext = leaveMins + travelMins;
          if (projectedArriveNext > nextAnchorMins) {
            conflicts.push({
              type: 'ANCHOR_DEADLINE_BREACH',
              severity: 'error',
              spotId: nextSpot.id,
              spotName: nextSpot.name,
              message: `「${spot.name}」結束並移動後約 ${formatMinutesToTime(projectedArriveNext)}，將來不及趕上固定時段「${nextSpot.name} (${nextSpot.time})」。`,
            });
          }
        }
      }
    }

    return conflicts;
  }

  function findDayHotelAnchorCoord(trip, dayNum, daySpots) {
    const inDayHotel = daySpots.find(
      (s) => (s.hotelRole === 'depart' || s.hotelRole === 'checkout' || s.hotelRole === 'checkin' || s.category === '住宿') && hasValidCoords(s)
    );
    if (inDayHotel) return { lat: inDayHotel.lat, lon: inDayHotel.lon, name: inDayHotel.name, spotId: inDayHotel.id };
    const prevDayHotel = (trip?.itinerary || []).find(
      (s) => Number(s.day) === dayNum - 1 && (s.hotelRole === 'return' || s.hotelRole === 'checkin' || s.category === '住宿') && hasValidCoords(s)
    );
    if (prevDayHotel) return { lat: prevDayHotel.lat, lon: prevDayHotel.lon, name: prevDayHotel.name, spotId: null };
    return null;
  }

  function computeConstrainedDayRoutePlan(daySpots, trip, options = {}) {
    const startMode = options.startMode || 'auto';
    const customStartSpotId = options.customStartSpotId || '';
    const dayNum = Number(daySpots?.[0]?.day) || uiState.activeDay || 1;

    const beforeSpots = daySpots.map((s) => normalizeSpot({ ...s }));
    const beforeKm = calcSpotsPathKm(beforeSpots);

    // 依固定時間錨點（含 isFixedTime、航班、機場接駁、交通）分段
    const segments = [];
    let currentFlex = [];
    for (const spot of beforeSpots) {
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

    const hotelAnchor = findDayHotelAnchorCoord(trip, dayNum, beforeSpots);
    let startLabel = '智慧起點';
    if (startMode === 'hotel') startLabel = hotelAnchor ? `酒店起點（${hotelAnchor.name}）` : '酒店起點（未定位，改採首站）';
    else if (startMode === 'first') startLabel = '維持目前第一站';
    else if (startMode === 'custom') {
      const customTarget = beforeSpots.find((s) => s.id === customStartSpotId);
      startLabel = customTarget ? `指定起點（${customTarget.name}）` : '指定起點';
    }

    const finalOrder = [];
    let optimizedBlocks = 0;
    let firstFlexHandled = false;

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      if (seg.type === 'anchor') {
        finalOrder.push(seg.item);
        continue;
      }

      const block = seg.items;
      const prevPlaced = [...finalOrder].reverse().find((s) => hasValidCoords(s));
      const nextAnchor = segments.slice(sIdx + 1).find((x) => x.type === 'anchor')?.item || null;
      const nextAnchorCoord = nextAnchor && hasValidCoords(nextAnchor) ? { lat: nextAnchor.lat, lon: nextAnchor.lon } : null;
      const nextAnchorMins = nextAnchor ? parseTimeToMinutes(nextAnchor.time) : null;

      let segStartMins = parseTimeToMinutes(block[0]?.time) ?? 9 * 60;
      if (finalOrder.length > 0) {
        const lastPlaced = finalOrder[finalOrder.length - 1];
        const lastT = parseTimeToMinutes(lastPlaced.time);
        if (lastT !== null) segStartMins = lastT + parseStayMinutes(lastPlaced) + 15;
      }

      let prevCoord = prevPlaced ? { lat: prevPlaced.lat, lon: prevPlaced.lon } : null;
      let forcedStartId = null;

      if (startMode === 'custom' && customStartSpotId && block.some((s) => s.id === customStartSpotId)) {
        forcedStartId = customStartSpotId;
      } else if (!firstFlexHandled) {
        if (startMode === 'first') {
          forcedStartId = block.find((s) => hasValidCoords(s))?.id || null;
        } else if (startMode === 'hotel' && hotelAnchor) {
          prevCoord = { lat: hotelAnchor.lat, lon: hotelAnchor.lon };
          if (hotelAnchor.spotId && block.some((s) => s.id === hotelAnchor.spotId)) {
            forcedStartId = hotelAnchor.spotId;
          }
        } else if (startMode === 'auto' && !prevCoord && hotelAnchor) {
          prevCoord = { lat: hotelAnchor.lat, lon: hotelAnchor.lon };
        }
      }
      firstFlexHandled = true;

      const res = orderFlexBlockWithConstraints(
        block,
        segStartMins,
        prevCoord,
        nextAnchorCoord,
        nextAnchorMins,
        forcedStartId
      );
      if (res.optimized) optimizedBlocks++;
      res.ordered.forEach((spot) => finalOrder.push(spot));
    }

    // 於複本上模擬重算時間軸（完全不改動真實 trip.itinerary）
    recalculateDayTimeline(finalOrder, trip);
    const afterKm = calcSpotsPathKm(finalOrder);
    const savedKm = Math.max(0, beforeKm - afterKm);
    const conflicts = detectRoutePlanConflicts(finalOrder);
    const anchorCount = beforeSpots.filter((s) => isRouteAnchorSpot(s)).length;
    const changedCount = finalOrder.reduce((acc, s, i) => acc + (beforeSpots[i]?.id !== s.id ? 1 : 0), 0);

    return {
      dayNum,
      beforeSpots,
      afterSpots: finalOrder,
      beforeKm,
      afterKm,
      savedKm,
      conflicts,
      optimizedBlocks,
      anchorCount,
      changedCount,
      startMode,
      startLabel,
    };
  }

  function renderOptimizePreviewModal(plan) {
    if (!plan) return;
    const descEl = document.getElementById('optimize-confirm-desc');
    const summaryEl = document.getElementById('optimize-summary-bar');
    const conflictsEl = document.getElementById('optimize-conflicts-box');
    const previewListEl = document.getElementById('optimize-preview-list');
    const metaEl = document.getElementById('optimize-preview-meta');
    const confirmBtn = document.getElementById('btn-confirm-optimize-route');

    const manuallyOrdered = isDayManuallyOrdered(getActiveTrip(), plan.dayNum);
    if (descEl) {
      descEl.textContent = manuallyOrdered
        ? `Day ${plan.dayNum} 曾手動調整過順序；以下為約束順路預覽（已鎖定 ${plan.anchorCount} 個固定錨點），確認後才會套用。`
        : `以下為 Day ${plan.dayNum} 約束順路預覽（已鎖定 ${plan.anchorCount} 個固定錨點），確認無誤後才會套用至時間軸。`;
    }

    if (summaryEl) {
      const savedText = plan.savedKm >= 0.1 ? `省下 ${plan.savedKm.toFixed(1)} km` : '已接近最順路';
      summaryEl.innerHTML = `
        <div class="rounded-2xl bg-cream-100 border border-cream-300/80 p-2.5">
          <div class="text-[10px] text-ink-muted">原路線距離</div>
          <div class="font-serif text-sm sm:text-base font-semibold text-ink mt-0.5">${plan.beforeKm.toFixed(1)} km</div>
        </div>
        <div class="rounded-2xl bg-forest-sage-soft/85 border border-forest-sage/25 p-2.5">
          <div class="text-[10px] text-forest-sage-dark font-medium">優化後距離</div>
          <div class="font-serif text-sm sm:text-base font-semibold text-forest-sage-dark mt-0.5">${plan.afterKm.toFixed(1)} km</div>
          <div class="text-[10px] text-forest-sage-dark/80">${savedText}</div>
        </div>
        <div class="rounded-2xl ${plan.conflicts.length > 0 ? 'bg-forest-rose-soft/85 border-forest-rose/30' : 'bg-cream-100 border-cream-300/80'} border p-2.5">
          <div class="text-[10px] ${plan.conflicts.length > 0 ? 'text-forest-rose-dark' : 'text-ink-muted'}">時間衝突檢測</div>
          <div class="font-serif text-sm sm:text-base font-semibold ${plan.conflicts.length > 0 ? 'text-forest-rose-dark' : 'text-ink'} mt-0.5">${plan.conflicts.length} 項</div>
        </div>
      `;
    }

    if (conflictsEl) {
      if (plan.conflicts.length === 0) {
        conflictsEl.innerHTML = `
          <div class="rounded-2xl bg-forest-sage-soft/70 border border-forest-sage/25 px-3.5 py-2.5 text-xs text-forest-sage-dark flex items-center gap-2">
            <span>✅</span>
            <span>未偵測到營業時間打烊、過早等候或固定預約衝突，可安心套用。</span>
          </div>
        `;
      } else {
        const itemsHtml = plan.conflicts
          .map((c) => {
            const isErr = c.severity === 'error';
            return `
              <li class="flex items-start gap-2 text-xs ${isErr ? 'text-forest-rose-dark' : 'text-forest-ochre-dark'}">
                <span class="shrink-0 mt-0.5">${isErr ? '🔴' : '🟡'}</span>
                <span>${escapeHtml(c.message)}</span>
              </li>
            `;
          })
          .join('');
        conflictsEl.innerHTML = `
          <div class="rounded-2xl bg-forest-rose-soft/75 border border-forest-rose/30 px-3.5 py-3 space-y-1.5">
            <div class="text-xs font-semibold text-forest-rose-dark">⚠️ 偵測到 ${plan.conflicts.length} 項時間／營業時間衝突（建議確認後再套用）</div>
            <ul class="space-y-1">${itemsHtml}</ul>
          </div>
        `;
      }
    }

    if (metaEl) {
      metaEl.textContent = `${plan.startLabel}・共 ${plan.afterSpots.length} 站`;
    }

    if (previewListEl) {
      const conflictIds = new Set(plan.conflicts.map((c) => c.spotId));
      previewListEl.innerHTML = plan.afterSpots
        .map((spot, idx) => {
          const isAnchor = isRouteAnchorSpot(spot);
          const hasConflict = conflictIds.has(spot.id);
          const openWindow = spot.openTime || spot.closeTime ? `${spot.openTime || '—'}–${spot.closeTime || '—'}` : '';
          return `
            <div class="px-3.5 py-2 flex items-center justify-between gap-2 text-xs ${hasConflict ? 'bg-forest-rose-soft/45' : ''}">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-5 h-5 rounded-full ${isAnchor ? 'bg-forest-ochre-soft text-forest-ochre-dark' : 'bg-forest-sage-soft text-forest-sage-dark'} text-[11px] font-semibold inline-flex items-center justify-center shrink-0">${idx + 1}</span>
                <span class="font-mono text-[11px] text-ink-muted shrink-0">${escapeHtml(spot.time || '--:--')}</span>
                <span class="font-medium text-ink truncate">${escapeHtml(spot.name)}</span>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${openWindow ? `<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-cream-200/80 text-ink-muted">🕒 ${escapeHtml(openWindow)}</span>` : ''}
                ${isAnchor ? `<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-ochre-soft text-forest-ochre-dark font-medium">🔒 固定</span>` : ''}
                ${hasConflict ? `<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-rose/20 text-forest-rose-dark font-semibold">⚠️ 衝突</span>` : ''}
              </div>
            </div>
          `;
        })
        .join('');
    }

    if (confirmBtn) {
      confirmBtn.textContent = plan.conflicts.length > 0 ? '仍套用並標記衝突' : '套用順路建議';
    }
  }

  function applyPendingOptimizePlan() {
    if (!pendingOptimizePlan) return;
    const plan = pendingOptimizePlan;
    const trip = getActiveTrip();
    const idToReal = new Map((trip.itinerary || []).map((s) => [s.id, s]));

    plan.afterSpots.forEach((simSpot, idx) => {
      const real = idToReal.get(simSpot.id);
      if (real) {
        real.time = simSpot.time;
        real.order = idx;
      }
    });

    clearDayManuallyOrdered(trip, plan.dayNum);
    saveState();
    renderAll();
    window.TravelMapUI?.refresh?.();

    const conflictSuffix = plan.conflicts.length > 0 ? `（含 ${plan.conflicts.length} 項時間提醒，請留意時間軸）` : '';
    showToast(
      `✅ 已套用 Day ${plan.dayNum} 約束順路方案（市內段約 ${plan.afterKm.toFixed(1)} km${plan.savedKm >= 0.1 ? `，省下 ${plan.savedKm.toFixed(1)} km` : ''}）${conflictSuffix}`,
      plan.conflicts.length > 0 ? 'info' : 'success'
    );
    pendingOptimizePlan = null;
  }

  async function optimizeActiveDayRoute(options = {}) {
    const trip = getActiveTrip();
    const btn = document.getElementById('btn-optimize-route');
    const menuTrigger = document.getElementById('btn-smart-schedule-menu');

    const daySpots = getSortedDaySpots(uiState.activeDay, trip);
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
      let geocodedAny = false;
      for (const spot of missing.slice(0, 6)) {
        const q = [trip.destinationCity, spot.name, spot.location].filter(Boolean).join(' ');
        const coords = await geocodeSpotQuick(q);
        if (coords) {
          spot.lat = coords.lat;
          spot.lon = coords.lon;
          geocodedAny = true;
        }
      }
      if (geocodedAny) saveState();

      // 填充自選起點下拉清單
      const modeSelect = document.getElementById('optimize-start-mode');
      const customWrap = document.getElementById('optimize-custom-start-wrap');
      const customSelect = document.getElementById('optimize-custom-start-spot');
      const initialMode = options.startMode || 'auto';
      if (modeSelect) modeSelect.value = initialMode;
      if (customSelect) {
        const selectable = daySpots.filter((s) => !isFlightOrIntercitySpot(s));
        customSelect.innerHTML = selectable
          .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.time || '--:--')} ${escapeHtml(s.name)}</option>`)
          .join('');
      }
      if (customWrap) {
        customWrap.classList.toggle('hidden', initialMode !== 'custom');
        customWrap.classList.toggle('flex', initialMode === 'custom');
      }

      pendingOptimizePlan = computeConstrainedDayRoutePlan(daySpots, trip, {
        startMode: initialMode,
        customStartSpotId: customSelect?.value || '',
      });
      renderOptimizePreviewModal(pendingOptimizePlan);
      openOptimizeConfirmModal();
    } finally {
      if (btn) btn.disabled = false;
      if (menuTrigger) {
        menuTrigger.disabled = false;
        menuTrigger.innerHTML = originalTriggerHtml;
      }
    }
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const colors = {
      info: 'bg-ink text-cream-50 border-ink',
      success: 'bg-forest-sage-dark text-white border-forest-sage',
      error: 'bg-forest-rose-dark text-white border-forest-rose',
    };

    const toast = document.createElement('div');
    toast.className = `toast-item pointer-events-auto px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-medium shadow-lg border ${colors[type] || colors.info}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 2400);
  }

  // ==================== STORAGE, SPOT SCHEMA & LEGACY V1 MIGRATION ====================
  function normalizeHhMm(val) {
    if (typeof val !== 'string') return null;
    const m = val.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
      return null;
    }
    return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  }

  function normalizeDurationMins(val, fallback = 60) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      return Math.min(720, Math.max(5, Math.round(val)));
    }
    if (typeof val === 'string') {
      const s = val.trim().toLowerCase();
      if (!s) return fallback;
      const hourMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:小時|小时|hr|hrs|h)/i);
      const minMatch = s.match(/(\d+)\s*(?:分鐘|分钟|分|min|mins|m)(?!\w)/i);
      if (hourMatch || minMatch) {
        const total = (hourMatch ? Math.round(Number(hourMatch[1]) * 60) : 0) + (minMatch ? Number(minMatch[1]) : 0);
        if (total > 0) return Math.min(720, Math.max(5, total));
      }
      const pureNum = Number(s);
      if (Number.isFinite(pureNum) && pureNum > 0) {
        return Math.min(720, Math.max(5, Math.round(pureNum)));
      }
    }
    return fallback;
  }

  // ==================== BOOKING / PAYMENT STATUS META (SHARED WITH VOUCHERS & JOURNAL) ====================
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

  function mapSpotCategoryToExpenseCategory(spotCategory) {
    const c = String(spotCategory || '').trim();
    if (/美食|餐飲|咖啡|餐廳|小吃/.test(c)) return '餐飲美食';
    if (/交通|租車|自駕|停車|油費/.test(c)) return '交通移動';
    if (/住宿|酒店|飯店|旅宿/.test(c)) return '住宿飯店';
    if (/購物|伴手禮|藥妝|免稅/.test(c)) return '伴手禮購物';
    if (/景點|體驗|門票|樂園|展覽/.test(c)) return '門票體驗';
    return '其他';
  }

  function normalizeSpot(rawSpot) {
    if (!rawSpot || typeof rawSpot !== 'object') return rawSpot;
    const status = BOOKING_STATUS_META[rawSpot.bookingStatus] ? rawSpot.bookingStatus : '';
    return {
      ...rawSpot,
      isFixedTime: typeof rawSpot.isFixedTime === 'boolean' ? rawSpot.isFixedTime : false,
      openTime: normalizeHhMm(rawSpot.openTime),
      closeTime: normalizeHhMm(rawSpot.closeTime),
      durationMins: normalizeDurationMins(rawSpot.durationMins, 60),
      bookingStatus: status,
      costSplitNote: String(rawSpot.costSplitNote || '').trim(),
      cutoffAlert: String(rawSpot.cutoffAlert || '').trim(),
      planB: String(rawSpot.planB || '').trim(),
      parkingInfo: String(rawSpot.parkingInfo || '').trim(),
      tollInfo: String(rawSpot.tollInfo || '').trim(),
    };
  }

  // ==================== P0-1: AI JSON 容錯解析引擎 ====================
  const AI_FIELD_ALIAS_MAP = Object.freeze({
    day: ['day', 'dayIndex', 'day_number', 'dayNumber', 'dayNum', '天數', '第幾天', '天数', '第几天'],
    time: ['time', 'startTime', 'start_time', 'start', 'visitTime', '時間', '預計時間', '開始時間', '时间', '预计时间'],
    name: ['name', 'title', 'spot', 'spotName', 'spot_name', 'place', 'placeName', 'activity', '景點', '景點名稱', '名稱', '景点', '景点名称', '名称'],
    category: ['category', 'type', 'tag', 'kind', '類別', '分類', '类别', '分类'],
    location: ['location', 'address', 'addr', 'area', '地點', '地址', '地点'],
    notes: ['notes', 'note', 'description', 'desc', 'tips', 'memo', '備註', '說明', '备注', '说明'],
    durationMins: ['durationMins', 'duration_mins', 'duration', 'stayMinutes', 'stay_minutes', 'stayMins', '停留時間', '停留分鐘', '預計停留', '停留时间'],
    openTime: ['openTime', 'open_time', 'opensAt', '開門時間', '開始營業', '开门时间'],
    closeTime: ['closeTime', 'close_time', 'closesAt', '打烊時間', '結束營業', '打烊时间'],
    openHours: ['openHours', 'open_hours', 'openingHours', 'opening_hours', 'businessHours', '營業時間', '营业时间'],
    isFixedTime: ['isFixedTime', 'is_fixed_time', 'isFixed', 'fixed', 'reserved', 'booked', '固定時間', '已預約', '固定时间', '已预约'],
    lat: ['lat', 'latitude', '緯度', '纬度'],
    lon: ['lon', 'lng', 'longitude', '經度', '经度'],
  });

  function pickAliasedField(obj, aliasList) {
    if (!obj || typeof obj !== 'object') return undefined;
    const keyMap = new Map();
    for (const k of Object.keys(obj)) {
      keyMap.set(k.trim().toLowerCase(), k);
    }
    for (const alias of aliasList) {
      if (Object.prototype.hasOwnProperty.call(obj, alias) && obj[alias] !== undefined && obj[alias] !== null) {
        return obj[alias];
      }
      const matchedKey = keyMap.get(String(alias).toLowerCase());
      if (matchedKey !== undefined && obj[matchedKey] !== undefined && obj[matchedKey] !== null) {
        return obj[matchedKey];
      }
    }
    return undefined;
  }

  function mapAiCategory(rawCategory) {
    const val = String(rawCategory || '').trim();
    if (!val) return '景點';
    const lower = val.toLowerCase();
    const validCategories = typeof getAllSpotCategoryNames === 'function' ? getAllSpotCategoryNames() : ['景點', '餐飲', '交通', '住宿', '購物', '體驗'];
    if (validCategories.includes(val)) return val;
    if (/food|restaurant|cafe|coffee|dining|eat|餐飲|美食|餐廳|咖啡|小吃|早餐|午餐|晚餐/.test(lower)) return '餐飲';
    if (/transport|transit|flight|train|subway|bus|airport|交通|航班|高鐵|火車|機場|地鐵/.test(lower)) return '交通';
    if (/hotel|stay|lodging|hostel|resort|住宿|酒店|飯店|民宿/.test(lower)) return '住宿';
    if (/shop|mall|market|souvenir|購物|逛街|商場|夜市/.test(lower)) return '購物';
    if (/activity|experience|spa|show|ticket|體驗|活動|表演/.test(lower)) return '體驗';
    return '景點';
  }

  function parseAiTimeAndRange(rawTime) {
    const str = String(rawTime || '').trim();
    if (!str) return { time: '10:00', rangeDurationMins: null };

    // 支援時間區間字串，例如 "09:00-11:30"、"9:30 ~ 11:00"、"14:00至15:30"
    const rangeMatch = str.match(/(\d{1,2})\s*[:：]\s*(\d{2})\s*(?:-|~|～|—|–|to|至)\s*(\d{1,2})\s*[:：]\s*(\d{2})/i);
    if (rangeMatch) {
      const sh = Math.min(23, Math.max(0, Number(rangeMatch[1])));
      const sm = Math.min(59, Math.max(0, Number(rangeMatch[2])));
      const eh = Math.min(23, Math.max(0, Number(rangeMatch[3])));
      const em = Math.min(59, Math.max(0, Number(rangeMatch[4])));
      const startMins = sh * 60 + sm;
      const endMins = eh * 60 + em;
      const diff = endMins > startMins ? endMins - startMins : null;
      return {
        time: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
        rangeDurationMins: diff && diff >= 5 && diff <= 720 ? diff : null,
      };
    }

    const singleMatch = str.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
    if (singleMatch) {
      const sh = Math.min(23, Math.max(0, Number(singleMatch[1])));
      const sm = Math.min(59, Math.max(0, Number(singleMatch[2])));
      return {
        time: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
        rangeDurationMins: null,
      };
    }

    return { time: '10:00', rangeDurationMins: null };
  }

  function sanitizeAiJsonInput(rawText) {
    if (typeof rawText !== 'string' || !rawText.trim()) {
      throw new Error('匯入內容為空，請貼上 AI 生成的行程 JSON。');
    }

    // 1. 移除 Markdown 程式碼區塊包裹 (```json ... ``` 或 ``` ... ```)
    let cleaned = rawText
      .replace(/```(?:json|javascript|js)?\s*/gi, '')
      .replace(/```/g, '')
      .trim();

    // 2. 提取第一個 [ 到最後一個 ] 之間的內容，過濾 AI 前後廢話
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket === -1 || lastBracket === -1 || lastBracket <= firstBracket) {
      throw new Error('找不到有效的 JSON 陣列區段（需包含 [ ... ]），請確認 AI 輸出內容。');
    }
    cleaned = cleaned.slice(firstBracket, lastBracket + 1);

    // 3. 修復常見 LLM JSON 語法錯誤（中文全形雙引號、單行註解、尾隨逗號）
    cleaned = cleaned
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/,\s*([}\]])/g, '$1');

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (err) {
      throw new Error(`JSON 語法解析失敗，請檢查括號或引號格式：${err.message}`);
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('解析結果為空陣列，請確認至少包含一筆行程項目。');
    }

    // 4. 支援按天巢狀結構 [{ day: 1, spots: [...] }] 自動扁平化
    const flattened = [];
    for (const entry of parsed) {
      if (entry && typeof entry === 'object' && Array.isArray(entry.spots || entry.items || entry.itinerary)) {
        const parentDay = pickAliasedField(entry, AI_FIELD_ALIAS_MAP.day);
        const children = entry.spots || entry.items || entry.itinerary;
        for (const child of children) {
          if (child && typeof child === 'object') {
            flattened.push({ day: parentDay, ...child });
          }
        }
      } else if (entry && typeof entry === 'object') {
        flattened.push(entry);
      }
    }

    if (flattened.length === 0) {
      throw new Error('找不到可匯入的行程物件，請確認 JSON 結構。');
    }

    const batchTs = Date.now();
    let lastValidDay = 1;

    // 5. 透過 AI_FIELD_ALIAS_MAP 映射為系統標準 Spot 格式並驗證必要欄位
    return flattened.map((rawItem, index) => {
      const rawName = pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.name);
      const name = String(rawName ?? '').trim();
      if (!name) {
        throw new Error(`第 ${index + 1} 筆行程缺少必要欄位「景點名稱 (name)」，請補齊後再匯入。`);
      }

      const rawDay = pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.day);
      let day = lastValidDay;
      if (rawDay !== undefined) {
        const dayMatch = String(rawDay).match(/(\d+)/);
        if (dayMatch) {
          day = Math.min(60, Math.max(1, Number(dayMatch[1])));
          lastValidDay = day;
        }
      }

      const rawTime = pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.time);
      const { time, rangeDurationMins } = parseAiTimeAndRange(rawTime);

      const rawDuration = pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.durationMins);
      const durationMins =
        rawDuration !== undefined
          ? normalizeDurationMins(rawDuration, rangeDurationMins || 60)
          : rangeDurationMins || 60;

      let openTime = normalizeHhMm(String(pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.openTime) ?? ''));
      let closeTime = normalizeHhMm(String(pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.closeTime) ?? ''));
      const rawOpenHours = pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.openHours);
      if ((!openTime || !closeTime) && typeof rawOpenHours === 'string') {
        const ohMatch = rawOpenHours.match(/(\d{1,2})\s*[:：]\s*(\d{2})\s*(?:-|~|～|—|–|to|至)\s*(\d{1,2})\s*[:：]\s*(\d{2})/i);
        if (ohMatch) {
          if (!openTime) openTime = normalizeHhMm(`${ohMatch[1]}:${ohMatch[2]}`);
          if (!closeTime) closeTime = normalizeHhMm(`${ohMatch[3]}:${ohMatch[4]}`);
        }
      }

      const rawFixed = pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.isFixedTime);
      const notes = String(pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.notes) ?? '').trim();
      const isFixedTime =
        typeof rawFixed === 'boolean'
          ? rawFixed
          : typeof rawFixed === 'string'
          ? /^(true|1|yes|是)$/i.test(rawFixed.trim())
          : /預約|訂位|門票時段|班次|起飛|降落/.test(`${name} ${notes}`);

      const spot = normalizeSpot({
        id: `ai_import_${batchTs}_${index}`,
        type: 'ai_imported',
        day,
        time,
        name,
        category: mapAiCategory(pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.category)),
        location: String(pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.location) ?? '').trim(),
        notes,
        isFixedTime,
        openTime,
        closeTime,
        durationMins,
      });

      const rawLat = pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.lat);
      const rawLon = pickAliasedField(rawItem, AI_FIELD_ALIAS_MAP.lon);
      const parsedLat = rawLat !== undefined && rawLat !== '' ? Number(rawLat) : NaN;
      const parsedLon = rawLon !== undefined && rawLon !== '' ? Number(rawLon) : NaN;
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

      return spot;
    });
  }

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

    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid('trip'),
      title: typeof raw.title === 'string' ? raw.title : '未命名旅程',
      destinationCity: typeof raw.destinationCity === 'string' ? raw.destinationCity.trim() : '',
      country: typeof raw.country === 'string' ? raw.country.trim() : '',
      startDate,
      endDate,
      coverColor: TRIP_COVER_COLORS[raw.coverColor] ? raw.coverColor : 'sage',
      tag: typeof raw.tag === 'string' ? raw.tag : '',
      budget: Number(raw.budget) >= 0 ? Number(raw.budget) : 0,
      homeCurrency,
      localCurrency,
      defaultCurrency: localCurrency,
      exchangeRate,
      rateUpdatedAt: typeof raw.rateUpdatedAt === 'string' ? raw.rateUpdatedAt : '',
      rateSource: ['live', 'manual', 'cache'].includes(raw.rateSource) ? raw.rateSource : '',
      itinerary: Array.isArray(raw.itinerary)
        ? raw.itinerary.filter((s) => s && typeof s === 'object').map(normalizeSpot)
        : [],
      manualOrderDays: Array.isArray(raw.manualOrderDays)
        ? raw.manualOrderDays.map(Number).filter((d) => Number.isInteger(d) && d >= 1)
        : [],
      packing: Array.isArray(raw.packing) ? raw.packing : [],
      expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
      vouchers: Array.isArray(raw.vouchers) ? raw.vouchers : [],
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
          days: raw.journal?.days && typeof raw.journal.days === 'object' ? raw.journal.days : {},
        };
      })(),
      weatherCache:
        raw.weatherCache && typeof raw.weatherCache === 'object'
          ? raw.weatherCache
          : null,
      schedulePrefs: {
        hotelBufferMins: normalizeDurationMins(raw.schedulePrefs?.hotelBufferMins, 25),
        fallbackTravelMins: normalizeDurationMins(raw.schedulePrefs?.fallbackTravelMins, 25),
        travelMode: ['driving', 'transit', 'walking'].includes(raw.schedulePrefs?.travelMode)
          ? raw.schedulePrefs.travelMode
          : 'driving',
        pace: TRIP_PACE_PRESETS[raw.schedulePrefs?.pace] ? raw.schedulePrefs.pace : 'balanced',
      },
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
      console.error('[TravelApp] 無法讀取或解析 localStorage（已保留原始內容不覆寫）：', err);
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
      URL.revokeObjectURL(url);

      showToast(`已匯出全部 ${count} 趟旅程的完整 JSON 備份`, 'success');
    } catch (err) {
      console.error('匯出 JSON 備份失敗：', err);
      showToast('匯出備份失敗，請稍後再試', 'error');
    }
  }

  function handleImportJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('格式不符');
        }

        if (Array.isArray(parsed.trips)) {
          const { store: importedStore } = normalizeStore(parsed);
          store = importedStore;
          // 將匯入檔中的內嵌 base64 圖片還原至 IndexedDB，釋放 localStorage 空間
          if (window.TravelStorage) {
            await window.TravelStorage.migrateLegacyBase64Images(store);
          }
          switchActiveTrip(store.activeTripId, { silentSave: true });
          saveState();
          renderAll();
          refreshStorageWarning();
          showToast(`備份匯入成功，已還原 ${store.trips.length} 趟旅程與所有圖片！`, 'success');
        } else if (parsed.trip && typeof parsed.trip === 'object') {
          // Legacy v1 single-trip JSON -> import as a new trip without losing existing trips
          const migrated = migrateLegacySingleTrip(parsed);
          store.trips.push(migrated);
          if (window.TravelStorage) {
            await window.TravelStorage.migrateLegacyBase64Images(store);
          }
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
    store.activeTripId = target.id;
    uiState.activeDay = 1;
    uiState.itineraryFilter = 'all';
    uiState.packingFilter = '全部';
    uiState.expenseFilter = '全部';
    resetExpenseForm();
    if (target.journal?.font) {
      applyHandwritingFont(target.journal.font, { persist: false, rerender: false });
    }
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

  // ==================== RENDERING ====================
  function renderAll() {
    renderTripSwitcher();
    renderTripHeader();
    renderItinerary();
    renderPacking();
    renderExpenses();
    renderJournalPreview();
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
        destPill.classList.add('hidden');
        destPill.classList.remove('inline-flex');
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

    const expenseTotalMop = trip.expenses.reduce((sum, item) => sum + getExpenseInMop(item), 0);
    document.getElementById('stat-expense-total').textContent = formatShortAmount(expenseTotalMop, 'MOP', true);
    const statUnitEl = document.getElementById('stat-expense-unit');
    if (statUnitEl) statUnitEl.textContent = 'MOP 總計';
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
            spots.find((s) => s.hotelRole === 'checkin' || (s.category === '住宿' && /入住|check[\s-]*in/i.test(s.name || ''))) ||
            spots.find((s) => s.category === '住宿');
        } else if (item.kind === 'hotel_checkout') {
          targetSpot =
            spots.find((s) => s.hotelRole === 'checkout' || (s.category === '住宿' && /退房|check[\s-]*out/i.test(s.name || ''))) ||
            spots.find((s) => s.category === '住宿');
        } else {
          targetSpot =
            spots.find((s) => s.hotelRole === 'return' || s.hotelRole === 'depart') ||
            spots.find((s) => s.category === '住宿');
        }
      }

      // 3. Transport matching (codeNumber or category 交通/交通移動/辦理手續)
      if (!targetSpot && item.kind === 'transport') {
        if (item.codeNumber) {
          targetSpot = spots.find((s) => String(s.name || '').toUpperCase().includes(item.codeNumber.toUpperCase()));
        }
        if (!targetSpot) {
          targetSpot = spots.find((s) => ['交通', '交通移動', '辦理手續'].includes(s.category));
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
    const arrivalVoucher = getDayArrivalTransportVoucher(trip, dayNumber);
    const alreadyLinked = arrivalVoucher
      ? (trip.itinerary || []).some(
          (s) => Number(s.day) === dayNumber && s.linkedVoucherId === arrivalVoucher.id
        )
      : false;

    if (matched.length === 0 && !arrivalVoucher) {
      barEl.classList.add('hidden');
      barEl.innerHTML = '';
      return;
    }

    const arrivalChainBannerHtml = arrivalVoucher
      ? (() => {
          const prof = classifyTransportVoucher(arrivalVoucher);
          const vLabel = [arrivalVoucher.codeNumber, arrivalVoucher.destination].filter(Boolean).join(' ') || prof.label;
          return `
            <div class="pt-2 mt-1 border-t border-forest-sage/20 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-1.5 text-ink min-w-0">
                <span class="shrink-0">🔗</span>
                <span class="leading-snug">
                  偵測到${escapeHtml(prof.label)}（<strong>${escapeHtml(vLabel)}</strong>），已估算通關／出站 <strong>${prof.exitBufferMins} 分鐘</strong>，可串接落地至酒店入住鏈
                </span>
              </div>
              <button
                type="button"
                data-generate-arrival-chain="${escapeHtml(arrivalVoucher.id)}"
                class="px-3 py-1.5 rounded-xl bg-forest-sage hover:bg-forest-sage-dark text-white text-[11px] font-semibold transition-colors shrink-0 whitespace-nowrap"
              >
                ${alreadyLinked ? '🔄 更新落地至入住鏈' : '✨ 一鍵串接落地至入住'}
              </button>
            </div>
          `;
        })()
      : '';

    barEl.classList.remove('hidden');
    barEl.innerHTML = `
      ${
        matched.length > 0
          ? `<div class="flex items-center justify-between gap-2">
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
            </div>`
          : ''
      }
      ${arrivalChainBannerHtml}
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

    // P1-2: 單日疲勞與超時預警分析（純計算，不寫入 trip.itinerary、不影響景點數與手帳頁數）
    const fatigueReport = analyzeDayFatigueAndPace(spots, trip);
    const overtimePill = document.getElementById('itinerary-day-overtime-pill');
    if (overtimePill) {
      if (fatigueReport.overtimeWarning) {
        overtimePill.textContent = fatigueReport.overtimeWarning.badgeText;
        overtimePill.title = fatigueReport.overtimeWarning.detail;
        overtimePill.classList.remove('hidden');
      } else {
        overtimePill.classList.add('hidden');
      }
    }
    const restHintByAfterSpotId = new Map(fatigueReport.fatigueHints.map((h) => [h.afterSpotId, h]));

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
        const nextSpot = displaySpots[idx + 1];
        const skipLeg = nextSpot ? shouldSkipIntracityLeg(spot, nextSpot) : true;
        const legBadgeHtml =
          nextSpot && needsLoc && spotNeedsLocation(nextSpot) && !skipLeg && hasValidCoords(spot) && hasValidCoords(nextSpot)
            ? `<div class="relative pl-9 sm:pl-12 pt-3" data-leg-from-id="${spot.id}" data-leg-to-id="${nextSpot.id}">
                <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest-sage-soft/85 border border-forest-sage/25 text-[11px] font-medium text-forest-sage-dark">
                  <span data-leg-text>${escapeHtml(formatLegDistanceText(haversineKm(spot.lat, spot.lon, nextSpot.lat, nextSpot.lon)))}</span>
                </div>
              </div>`
            : '';

        return `
          <article class="relative pl-9 sm:pl-12 group min-w-0" data-spot-card="${spot.id}">
            <!-- Timeline Dot -->
            <div class="absolute left-[7px] sm:left-[11px] top-4 w-[18px] h-[18px] rounded-full ${isCompleted ? 'bg-forest-sage border-2 border-forest-sage text-white' : 'bg-cream-50 border-2 border-cream-300'} flex items-center justify-center z-10 transition-colors">
              ${isCompleted ? '<span class="text-[10px] font-bold leading-none">✓</span>' : `<span class="w-2.5 h-2.5 rounded-full ${meta.dot}"></span>`}
            </div>

            <!-- Card -->
            <div class="rounded-2xl ${isCompleted ? 'bg-forest-sage-soft/35 border-forest-sage/30' : 'bg-cream-100/65 hover:bg-cream-100 border-cream-300/80'} border p-4 sm:p-5 transition-all">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2 min-w-0">
                  <button
                    type="button"
                    data-spot-drag-handle="${spot.id}"
                    title="按住拖曳調整順序，或拖至上方天數標籤跨日移動"
                    aria-label="拖曳調整「${escapeHtml(spot.name)}」順序"
                    class="spot-drag-handle inline-flex items-center justify-center w-6 h-7 rounded-lg text-ink-light hover:text-forest-sage-dark hover:bg-forest-sage-soft/80 transition-colors shrink-0"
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
                    data-toggle-spot-completed="${spot.id}"
                    ${isCompleted ? 'checked' : ''}
                    title="${isCompleted ? '取消完成標記' : '標記為完成'}"
                    aria-label="標記「${escapeHtml(spot.name)}」為完成"
                    class="forest-checkbox shrink-0 cursor-pointer"
                  />
                  <span class="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-cream-50 border border-cream-300 ${isCompleted ? 'text-ink-muted' : 'text-ink'}">
                    ${escapeHtml(spot.time || '--:--')}
                  </span>
                  <span class="text-[11px] font-medium px-2.5 py-0.5 rounded-full ${meta.bg} ${meta.text}">
                    ${escapeHtml(spot.category || '景點')}${!needsLoc ? ' · 免定位' : ''}
                  </span>
                  ${buildBookingStatusBadgeHtml(spot.bookingStatus, spot.costSplitNote)}
                  <h3 class="font-serif text-base sm:text-lg font-semibold ${isCompleted ? 'line-through text-ink-muted' : 'text-ink'} transition-colors">
                    ${escapeHtml(spot.name)}
                  </h3>
                  ${
                    isCompleted
                      ? '<span class="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark font-medium">✓ 完成</span>'
                      : ''
                  }
                  ${
                    hasTimeInversion
                      ? '<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/25" title="此景點時間早於上一個景點，僅提示不自動改動時間">⏰ 時間順序與排列不一致</span>'
                      : ''
                  }
                </div>

                <!-- Actions: Quick Expense + Reorder Up/Down + Edit + Delete -->
                <div class="flex items-center gap-0.5 sm:opacity-80 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    data-quick-expense-spot="${spot.id}"
                    title="一鍵帶入記帳本"
                    class="px-2 py-1 rounded-lg text-[11px] font-medium text-forest-sage-dark bg-forest-sage-soft/75 hover:bg-forest-sage hover:text-white transition-colors mr-0.5"
                  >
                    💰 記帳
                  </button>
                  <button
                    type="button"
                    data-move-spot-up="${spot.id}"
                    title="上移"
                    ${idx === 0 ? 'disabled' : ''}
                    class="px-1.5 py-1 rounded-lg text-[11px] text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors disabled:opacity-30 disabled:pointer-events-none"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    data-move-spot-down="${spot.id}"
                    title="下移"
                    ${idx === displaySpots.length - 1 ? 'disabled' : ''}
                    class="px-1.5 py-1 rounded-lg text-[11px] text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors disabled:opacity-30 disabled:pointer-events-none"
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    data-edit-spot="${spot.id}"
                    title="編輯景點"
                    class="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-cream-200 transition-colors"
                  >
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    data-delete-spot="${spot.id}"
                    title="刪除景點"
                    class="p-1.5 rounded-lg text-ink-muted hover:text-forest-rose-dark hover:bg-forest-rose-soft transition-colors"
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
                spot.cutoffAlert || spot.parkingInfo || spot.tollInfo
                  ? `<div class="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      ${
                        spot.cutoffAlert
                          ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-forest-rose-soft/85 text-forest-rose-dark border border-forest-rose/30 font-medium">⏰ ${escapeHtml(spot.cutoffAlert)}</span>`
                          : ''
                      }
                      ${
                        spot.parkingInfo
                          ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-forest-slate-soft/80 text-forest-slate-dark border border-forest-slate/25">🅿️ ${escapeHtml(spot.parkingInfo)}</span>`
                          : ''
                      }
                      ${
                        spot.tollInfo
                          ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-forest-ochre-soft/80 text-forest-ochre-dark border border-forest-ochre/25">🛣️ ${escapeHtml(spot.tollInfo)}</span>`
                          : ''
                      }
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
              ${
                spot.planB
                  ? `<div class="mt-2.5 px-3 py-2 rounded-xl bg-cream-100/90 border border-dashed border-forest-slate/40 text-xs text-ink/90 flex items-start gap-1.5 leading-relaxed">
                      <span class="shrink-0 font-semibold text-forest-slate-dark">🔄 Plan B：</span>
                      <span class="min-w-0">${escapeHtml(spot.planB)}</span>
                    </div>`
                  : ''
              }
            </div>
          </article>
          ${
            (() => {
              const restHint = restHintByAfterSpotId.get(spot.id);
              if (!restHint) return '';
              return `
                <div class="ml-7 sm:ml-9 my-2 px-3 py-2 rounded-2xl border border-dashed border-forest-ochre/45 bg-forest-ochre-soft/45 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div class="flex items-center gap-1.5 text-forest-ochre-dark min-w-0">
                    <span class="shrink-0">☕</span>
                    <span class="leading-snug">${escapeHtml(restHint.reason)}</span>
                  </div>
                  <button
                    type="button"
                    data-convert-rest-time="${escapeHtml(restHint.suggestedTime)}"
                    class="px-2.5 py-1 rounded-lg bg-cream-50 hover:bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/30 text-[11px] font-medium transition-colors shrink-0 whitespace-nowrap"
                  >
                    ＋ 排入咖啡／休息點
                  </button>
                </div>
              `;
            })()
          }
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
                        data-toggle-pack="${item.id}"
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
                          ? `<span class="text-[11px] px-1.5 py-0.5 rounded-md bg-cream-200 text-ink-muted shrink-0">×${item.qty}</span>`
                          : ''
                      }
                    </label>
                    <button
                      type="button"
                      data-delete-pack="${item.id}"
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
    add('證件與錢包', isOutbound ? '護照／通行證及簽證' : '身份證件', 1);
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
      renderAll();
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
    renderAll();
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

    if (amt > 0 && cur !== 'MOP') {
      const convertedMop = amt * getRateToMop(cur);
      previewEl.textContent = `約 ${formatMop(convertedMop)}`;
      previewEl.classList.remove('hidden');
    } else {
      previewEl.classList.add('hidden');
    }
    renderExpenseQuickCurrencyPills(cur);
  }

  function renderExpenseQuickCurrencyPills(activeCur = null) {
    const container = document.getElementById('expense-quick-currency-pills');
    if (!container) return;
    const local = getLocalCurrency();
    const home = getHomeCurrency();
    const curVal = activeCur || document.getElementById('expense-currency')?.value || local;

    const candidates = [];
    const seen = new Set();
    const pushPill = (code, tag) => {
      if (!CURRENCIES[code] || seen.has(code)) return;
      seen.add(code);
      candidates.push({ code, tag });
    };
    pushPill(local, local !== home ? '當地' : '');
    pushPill(home, home !== local ? '基準' : '');
    if (home === 'MOP' || local === 'MOP' || local === 'CNY') {
      pushPill('HKD', '');
    }

    if (candidates.length <= 1) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML =
      '<span class="text-[11px] text-ink-light mr-0.5">快選幣別</span>' +
      candidates
        .map((c) => {
          const isAct = c.code === curVal;
          const label = c.tag ? `${c.code} ${c.tag}` : c.code;
          return `<button type="button" data-quick-exp-cur="${c.code}" class="px-2 py-0.5 rounded-lg text-[11px] font-medium transition-colors ${
            isAct
              ? 'bg-forest-sage text-white shadow-xs'
              : 'bg-cream-100 text-ink-muted border border-cream-300/80 hover:bg-cream-200 hover:text-ink'
          }">${label}</button>`;
        })
        .join('');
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
    const local = getLocalCurrency();
    const totalMop = trip.expenses.reduce((sum, e) => sum + getExpenseInMop(e), 0);
    const budget = Number(trip.budget) || 0;

    // Group expenses strictly by their recorded currency (never mix MOP/HKD raw numbers into local currency!)
    const byCurrency = new Map();
    for (const item of trip.expenses) {
      const code = CURRENCIES[item.currency] ? item.currency : local;
      const amt = Number(item.amount) || 0;
      const prev = byCurrency.get(code) || { raw: 0, mop: 0 };
      prev.raw += amt;
      prev.mop += getExpenseInMop(item);
      byCurrency.set(code, prev);
    }

    const localEntry = byCurrency.get(local) || { raw: 0, mop: 0 };
    const home = getHomeCurrency();
    const primaryLabelEl = document.getElementById('expense-local-primary-label');
    const primaryTotalEl = document.getElementById('expense-local-primary-total');
    const localMopSubEl = document.getElementById('expense-local-mop-sub');
    const otherBoxEl = document.getElementById('expense-other-currencies-box');
    const subtotalsEl = document.getElementById('expense-currency-subtotals');
    const finalTotalBoxEl = document.getElementById('expense-final-total-box');

    // Section 2: Other currencies / pre-trip bookings (MOP, HKD, etc., kept separate from local currency sum)
    const otherCodes = Array.from(byCurrency.keys())
      .filter((c) => c !== local)
      .sort((a, b) => {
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
          local === 'MOP' ? '澳門元原幣小計' : `折合約 ${formatMopShort(localEntry.mop)}`;
      }
    }
    if (finalTotalBoxEl) {
      finalTotalBoxEl.classList.toggle('hidden', isSameCurrencySingle);
    }

    if (otherBoxEl && subtotalsEl) {
      if (otherCodes.length > 0) {
        subtotalsEl.innerHTML = otherCodes
          .map((code) => {
            const entry = byCurrency.get(code);
            const curName = CURRENCIES[code]?.name || code;
            if (code === 'MOP') {
              return `
                <div class="flex items-center justify-between gap-2">
                  <span class="text-ink-muted">${escapeHtml(code)} ${escapeHtml(curName)}（原幣）</span>
                  <span class="num-display font-semibold text-ink whitespace-nowrap">${escapeHtml(formatMopShort(entry.raw))}</span>
                </div>
              `;
            }
            return `
              <div class="flex items-center justify-between gap-2">
                <span class="text-ink-muted">${escapeHtml(code)} ${escapeHtml(curName)}</span>
                <span class="num-display text-ink text-right whitespace-nowrap">
                  <span class="font-semibold">${escapeHtml(formatMoney(entry.raw, code))}</span>
                  <span class="text-[11px] text-ink-muted ml-1">（折合約 ${escapeHtml(formatMopShort(entry.mop))}）</span>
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

    // Section 3: Final Trip Total in MOP (標題已明確標示「折合澳門元」，省略重複 MOP 字樣)
    document.getElementById('expense-total-display').textContent = formatMopShort(totalMop);
    document.getElementById('expense-count-badge').textContent = `共 ${trip.expenses.length} 筆紀錄`;

    const localEqEl = document.getElementById('expense-local-equivalent');
    if (localEqEl) {
      if (local !== 'MOP') {
        localEqEl.textContent = `匯率 1 ${local} = ${getRateToMop(local)} MOP`;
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
      const ratio = Math.min(Math.round((totalMop / budget) * 100), 100);
      const diff = budget - totalMop;
      bar.style.width = `${ratio}%`;
      if (diff >= 0) {
        bar.className = 'h-full rounded-full bg-forest-sage transition-all duration-500';
        statusLabel.textContent = `已使用預算 ${Math.round((totalMop / budget) * 100)}%`;
        remainingText.textContent = `尚餘 ${formatMopShort(diff)}`;
        remainingText.className = 'num-display font-medium text-forest-sage-dark whitespace-nowrap';
      } else {
        bar.className = 'h-full rounded-full bg-forest-rose transition-all duration-500';
        statusLabel.textContent = '已超出預算';
        remainingText.textContent = `超支 ${formatMopShort(Math.abs(diff))}`;
        remainingText.className = 'num-display font-medium text-forest-rose-dark whitespace-nowrap';
      }
    } else {
      bar.style.width = '0%';
      statusLabel.textContent = '尚未設定預算';
      remainingText.textContent = '可於右上方設定預算上限';
      remainingText.className = 'text-ink-light';
    }

    // Category Breakdown: Default to Local Currency (never mixing other currencies' raw numbers),
    // with 1-click toggle to All-in-MOP view
    const modeToggle = document.getElementById('expense-breakdown-mode-toggle');
    const btnLocal = document.getElementById('btn-breakdown-local');
    const btnMop = document.getElementById('btn-breakdown-mop');
    const hintEl = document.getElementById('expense-breakdown-hint');
    const unitBadgeEl = document.getElementById('expense-breakdown-unit-badge');
    const effectiveMode = local === 'MOP' ? 'mop' : uiState.expenseBreakdownMode;
    const displayUnitCode = effectiveMode === 'local' ? local : 'MOP';

    if (unitBadgeEl) {
      unitBadgeEl.textContent = `單位：${displayUnitCode}`;
    }
    if (modeToggle) {
      modeToggle.classList.toggle('hidden', local === 'MOP');
    }
    if (btnLocal && btnMop) {
      btnLocal.textContent = `當地 (${local})`;
      const isLocalMode = effectiveMode === 'local';
      btnLocal.className = isLocalMode
        ? 'px-2.5 py-1 rounded-lg font-medium transition-colors bg-cream-50 text-ink shadow-xs'
        : 'px-2.5 py-1 rounded-lg font-medium transition-colors text-ink-muted hover:text-ink';
      btnMop.className = !isLocalMode
        ? 'px-2.5 py-1 rounded-lg font-medium transition-colors bg-cream-50 text-ink shadow-xs'
        : 'px-2.5 py-1 rounded-lg font-medium transition-colors text-ink-muted hover:text-ink';
    }
    if (hintEl) {
      if (local === 'MOP' && otherCodes.length === 0) {
        hintEl.classList.add('hidden');
      } else if (effectiveMode === 'local' && otherCodes.length > 0) {
        hintEl.textContent = `不含 ${otherCodes.join(' / ')} 原幣，可切換「全幣別折合 MOP」檢視全額`;
        hintEl.classList.remove('hidden');
      } else if (effectiveMode === 'mop' && (local !== 'MOP' || otherCodes.length > 0)) {
        hintEl.textContent = '已將所有幣別依匯率折算為澳門元統計';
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
          const sumMop = trip.expenses
            .filter((e) => e.category === cat)
            .reduce((acc, e) => acc + getExpenseInMop(e), 0);
          pct = totalMop > 0 ? Math.round((sumMop / totalMop) * 100) : 0;
          amountDisplay = formatShortAmount(sumMop, 'MOP');
        }

        return `
          <div class="rounded-2xl p-3 bg-cream-100/80 border border-cream-200 flex flex-col justify-between">
            <div class="flex items-center justify-between gap-1">
              <span class="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <span class="w-2 h-2 rounded-full ${meta.color}"></span>
                ${cat}
              </span>
              <span class="num-display text-[11px] text-ink-light">${pct}%</span>
            </div>
            <div class="num-display text-sm sm:text-base font-bold text-ink mt-1.5 whitespace-nowrap">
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
        const convertedMop = getExpenseInMop(item);
        const isNotMop = itemCur !== 'MOP';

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
                    isNotMop
                      ? `<span class="text-[10px] font-medium text-ink-light ml-0.5">${escapeHtml(itemCur)}</span>`
                      : ''
                  }
                </div>
                ${
                  isNotMop
                    ? `<div class="num-display text-[11px] text-ink-muted mt-0.5 whitespace-nowrap">折合約 ${escapeHtml(formatMopShort(convertedMop))}</div>`
                    : `<div class="text-[10px] text-ink-light mt-0.5">澳門元結算</div>`
                }
              </div>
              <div class="flex items-center gap-0.5 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  data-edit-expense="${item.id}"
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
                  data-delete-expense="${item.id}"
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
  let lastValidSpotCategory = '景點';

  function populateSpotCategorySelect(selectedValue = '景點') {
    const selectEl = document.getElementById('spot-category');
    if (!selectEl) return;

    const customList = loadCustomSpotCategories();
    const allKnown = [...DEFAULT_SPOT_CATEGORY_NAMES, ...customList];
    const targetVal =
      selectedValue && selectedValue !== ADD_CUSTOM_CATEGORY_SENTINEL ? String(selectedValue).trim() : '景點';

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
    selectEl.value = targetVal || '景點';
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
          spot.category = '景點';
          affectedSpots++;
        }
      }
    }

    if (editingCustomCategoryName === targetName) editingCustomCategoryName = null;
    const selectEl = document.getElementById('spot-category');
    const nextSelected = selectEl?.value === targetName ? '景點' : selectEl?.value || '景點';
    populateSpotCategorySelect(nextSelected);
    renderCustomCategoryManagerList();
    if (affectedSpots > 0) {
      saveState();
      renderAll();
    }
    showToast(
      affectedSpots > 0
        ? `已刪除「${targetName}」，${affectedSpots} 個原使用此類別的行程已安全回退為「景點」`
        : `已刪除自設類別「${targetName}」`,
      'info'
    );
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

    if (spot) {
      document.getElementById('spot-modal-title').textContent = '編輯行程景點';
      document.getElementById('spot-edit-id').value = spot.id;
      daySelect.value = Math.min(Number(spot.day) || 1, totalDays);
      document.getElementById('spot-time').value = spot.time || '09:30';
      document.getElementById('spot-name').value = spot.name || '';
      populateSpotCategorySelect(spot.category || '景點');
      document.getElementById('spot-location').value = spot.location || '';
      document.getElementById('spot-notes').value = spot.notes || '';
      const statusEl = document.getElementById('spot-booking-status');
      const splitEl = document.getElementById('spot-cost-split');
      const cutoffEl = document.getElementById('spot-cutoff-alert');
      const planBEl = document.getElementById('spot-plan-b');
      const parkingEl = document.getElementById('spot-parking-info');
      const tollEl = document.getElementById('spot-toll-info');
      const selfDriveEl = document.getElementById('spot-selfdrive-details');
      if (statusEl) statusEl.value = spot.bookingStatus || '';
      if (splitEl) splitEl.value = spot.costSplitNote || '';
      if (cutoffEl) cutoffEl.value = spot.cutoffAlert || '';
      if (planBEl) planBEl.value = spot.planB || '';
      if (parkingEl) parkingEl.value = spot.parkingInfo || '';
      if (tollEl) tollEl.value = spot.tollInfo || '';
      if (selfDriveEl) selfDriveEl.open = Boolean(spot.parkingInfo || spot.tollInfo);
      const fixedEl = document.getElementById('spot-is-fixed');
      const openEl = document.getElementById('spot-open-time');
      const closeEl = document.getElementById('spot-close-time');
      const durEl = document.getElementById('spot-duration-mins');
      const detailsEl = document.getElementById('spot-constraints-details');
      if (fixedEl) fixedEl.checked = Boolean(spot.isFixedTime);
      if (openEl) openEl.value = spot.openTime || '';
      if (closeEl) closeEl.value = spot.closeTime || '';
      if (durEl) durEl.value = spot.durationMins && spot.durationMins !== 60 ? spot.durationMins : '';
      if (detailsEl) detailsEl.open = Boolean(spot.isFixedTime || spot.openTime || spot.closeTime || (spot.durationMins && spot.durationMins !== 60));
    } else {
      document.getElementById('spot-modal-title').textContent = '新增行程景點';
      document.getElementById('spot-edit-id').value = '';
      daySelect.value = uiState.activeDay;
      document.getElementById('spot-time').value = '10:00';
      document.getElementById('spot-name').value = '';
      populateSpotCategorySelect('景點');
      document.getElementById('spot-location').value = '';
      document.getElementById('spot-notes').value = '';
      const statusEl = document.getElementById('spot-booking-status');
      const splitEl = document.getElementById('spot-cost-split');
      const cutoffEl = document.getElementById('spot-cutoff-alert');
      const planBEl = document.getElementById('spot-plan-b');
      const parkingEl = document.getElementById('spot-parking-info');
      const tollEl = document.getElementById('spot-toll-info');
      const selfDriveEl = document.getElementById('spot-selfdrive-details');
      if (statusEl) statusEl.value = '';
      if (splitEl) splitEl.value = '';
      if (cutoffEl) cutoffEl.value = '';
      if (planBEl) planBEl.value = '';
      if (parkingEl) parkingEl.value = '';
      if (tollEl) tollEl.value = '';
      if (selfDriveEl) selfDriveEl.open = false;
      const fixedEl = document.getElementById('spot-is-fixed');
      const openEl = document.getElementById('spot-open-time');
      const closeEl = document.getElementById('spot-close-time');
      const durEl = document.getElementById('spot-duration-mins');
      const detailsEl = document.getElementById('spot-constraints-details');
      if (fixedEl) fixedEl.checked = false;
      if (openEl) openEl.value = '';
      if (closeEl) closeEl.value = '';
      if (durEl) durEl.value = '';
      if (detailsEl) detailsEl.open = false;
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => document.getElementById('spot-name').focus(), 50);
  }

  function closeSpotModal() {
    const modal = document.getElementById('spot-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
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

  function openOptimizeConfirmModal() {
    const modal = document.getElementById('optimize-confirm-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeOptimizeConfirmModal() {
    const modal = document.getElementById('optimize-confirm-modal');
    if (!modal) return;
    pendingOptimizePlan = null;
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
        <div class="text-[10px] text-ink-muted" data-ghost-hint>拖曳至目標位置，或移至上方 Day 標籤跨日</div>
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

      if (hintEl) hintEl.textContent = '拖曳至目標位置，或移至上方 Day 標籤跨日';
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
      window.TravelMapUI?.onExploreTabShown?.();
    } else if (targetTab === 'journal') {
      renderJournalPreview();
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
    document.getElementById('trip-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'trip-modal') closeTripModal();
    });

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

        saveState();
        renderAll();
        closeTripModal();
        showToast('已更新旅程資訊（歷史記帳紀錄不受影響）', 'success');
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
    document.getElementById('delete-trip-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'delete-trip-modal') closeDeleteTripModal();
    });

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
    document.getElementById('trip-title-input').addEventListener('input', (e) => {
      const trip = getActiveTrip();
      trip.title = e.target.value;
      saveState();
      renderTripSwitcher();
    });

    document.getElementById('trip-start-date').addEventListener('change', (e) => {
      const trip = getActiveTrip();
      trip.startDate = e.target.value;
      if (trip.endDate && trip.endDate < trip.startDate) {
        trip.endDate = trip.startDate;
      }
      saveState();
      renderAll();
    });

    document.getElementById('trip-end-date').addEventListener('change', (e) => {
      const trip = getActiveTrip();
      if (e.target.value < trip.startDate) {
        showToast('結束日期不能早於出發日期', 'error');
        e.target.value = trip.endDate;
        return;
      }
      trip.endDate = e.target.value;
      saveState();
      renderAll();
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

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSmartScheduleMenu();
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
    document.getElementById('hotel-schedule-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'hotel-schedule-modal') closeHotelScheduleModal();
    });

    document.getElementById('hotel-schedule-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const totalDays = getTripDays();
      const submitBtn = document.getElementById('btn-submit-hotel-schedule');
      const scope =
        document.querySelector('input[name="hotel-schedule-scope"]:checked')?.value === 'day' ? 'day' : 'all';
      const fallbackName =
        document.getElementById('hotel-schedule-fallback-name')?.value.trim() || '酒店（待定）';

      // 儲存本旅程可編輯參數與本機線上實測車程開關
      const hotelBufferMins = Math.min(90, Math.max(10, Number(document.getElementById('hotel-schedule-checkin-buffer')?.value) || 25));
      const fallbackTravelMins = Math.min(120, Math.max(5, Number(document.getElementById('hotel-schedule-fallback-travel')?.value) || 25));
      const rawTravelMode = document.getElementById('hotel-schedule-travel-mode')?.value || 'driving';
      const travelMode = ['driving', 'transit', 'walking'].includes(rawTravelMode) ? rawTravelMode : 'driving';
      const rawPace = document.getElementById('hotel-schedule-pace')?.value || 'balanced';
      const pace = TRIP_PACE_PRESETS[rawPace] ? rawPace : 'balanced';
      const onlineRouting = Boolean(document.getElementById('hotel-schedule-online-routing')?.checked);

      trip.schedulePrefs = { hotelBufferMins, fallbackTravelMins, travelMode, pace };
      window.TravelMapCore?.setOnlineRoutingEnabled?.(onlineRouting);

      const targetDays =
        scope === 'day' ? [uiState.activeDay] : Array.from({ length: totalDays }, (_, i) => i + 1);

      const origText = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '⏳ 計算車程並套用中...';
      }

      let totalAdded = 0;
      let totalUpdated = 0;
      let totalOnlineHits = 0;
      let totalCacheHits = 0;
      try {
        for (const d of targetDays) {
          const res = await applyHotelScheduleForDay(trip, d, totalDays, fallbackName);
          totalAdded += res.added;
          totalUpdated += res.updated;
          totalOnlineHits += res.onlineHits || 0;
          totalCacheHits += res.cacheHits || 0;
        }

        saveState();
        renderAll();
        window.TravelMapUI?.refresh?.();
        closeHotelScheduleModal();

        const routeSuffix =
          totalOnlineHits > 0
            ? `（已採用 ${totalOnlineHits} 段實測車程）`
            : totalCacheHits > 0
            ? `（命中 ${totalCacheHits} 段快取車程）`
            : '';

        if (totalAdded === 0 && totalUpdated === 0) {
          showToast('單日行程無需安排過夜酒店節點', 'info');
        } else if (totalAdded === 0) {
          showToast(`🏨 已更新 ${totalUpdated} 個既有酒店排程節點並重新校準時間${routeSuffix}`, 'success');
        } else {
          showToast(
            `🏨 已套用酒店排程（新增 ${totalAdded} 個${totalUpdated > 0 ? `、更新 ${totalUpdated} 個` : ''}節點）${routeSuffix}`,
            'success'
          );
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origText;
        }
      }
    });

    document.getElementById('btn-calibrate-all-times')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
      calibrateAllTripDaysTimes();
    });

    document.getElementById('btn-optimize-route')?.addEventListener('click', () => {
      closeSmartScheduleMenu();
      optimizeActiveDayRoute();
    });

    function refreshOptimizePreviewByControl() {
      const trip = getActiveTrip();
      const daySpots = getSortedDaySpots(uiState.activeDay, trip);
      const mode = document.getElementById('optimize-start-mode')?.value || 'auto';
      const customWrap = document.getElementById('optimize-custom-start-wrap');
      const customId = document.getElementById('optimize-custom-start-spot')?.value || '';
      if (customWrap) {
        customWrap.classList.toggle('hidden', mode !== 'custom');
        customWrap.classList.toggle('flex', mode === 'custom');
      }
      pendingOptimizePlan = computeConstrainedDayRoutePlan(daySpots, trip, {
        startMode: mode,
        customStartSpotId: customId,
      });
      renderOptimizePreviewModal(pendingOptimizePlan);
    }

    document.getElementById('optimize-start-mode')?.addEventListener('change', refreshOptimizePreviewByControl);
    document.getElementById('optimize-custom-start-spot')?.addEventListener('change', refreshOptimizePreviewByControl);

    document.getElementById('btn-cancel-optimize-confirm')?.addEventListener('click', closeOptimizeConfirmModal);
    document.getElementById('optimize-confirm-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'optimize-confirm-modal') closeOptimizeConfirmModal();
    });
    document.getElementById('btn-confirm-optimize-route')?.addEventListener('click', () => {
      applyPendingOptimizePlan();
      closeOptimizeConfirmModal();
    });

    setupItineraryDragAndDrop();
    document.getElementById('btn-open-spot-modal').addEventListener('click', () => openSpotModal());
    document.getElementById('btn-close-spot-modal').addEventListener('click', closeSpotModal);
    document.getElementById('btn-cancel-spot-modal').addEventListener('click', closeSpotModal);

    document.getElementById('spot-modal').addEventListener('click', (e) => {
      if (e.target.id === 'spot-modal') closeSpotModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSmartScheduleMenu();
        closeSpotModal();
        closeTripModal();
        closeDeleteTripModal();
        closeOptimizeConfirmModal();
        closeHotelScheduleModal();
      }
    });

    // Spot Category Select & Inline Custom Category Manager (Global Across All Trips)
    document.getElementById('spot-category')?.addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === ADD_CUSTOM_CATEGORY_SENTINEL) {
        e.target.value = lastValidSpotCategory || '景點';
        setCustomCategoryManagerOpen(true);
        setTimeout(() => document.getElementById('custom-category-new-input')?.focus(), 40);
      } else {
        lastValidSpotCategory = val || '景點';
        updateSpotLocationFieldState(lastValidSpotCategory);
      }
    });

    document.getElementById('btn-toggle-category-manager')?.addEventListener('click', () => {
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

    document.getElementById('spot-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const editId = document.getElementById('spot-edit-id').value;
      const rawCat = document.getElementById('spot-category').value;
      const safeCat = rawCat && rawCat !== ADD_CUSTOM_CATEGORY_SENTINEL ? rawCat : lastValidSpotCategory || '景點';
      const spotData = normalizeSpot({
        day: Number(document.getElementById('spot-day').value) || 1,
        time: document.getElementById('spot-time').value,
        name: document.getElementById('spot-name').value.trim(),
        category: safeCat,
        location: document.getElementById('spot-location').value.trim(),
        notes: document.getElementById('spot-notes').value.trim(),
        bookingStatus: document.getElementById('spot-booking-status')?.value || '',
        costSplitNote: document.getElementById('spot-cost-split')?.value.trim() || '',
        cutoffAlert: document.getElementById('spot-cutoff-alert')?.value.trim() || '',
        planB: document.getElementById('spot-plan-b')?.value.trim() || '',
        parkingInfo: document.getElementById('spot-parking-info')?.value.trim() || '',
        tollInfo: document.getElementById('spot-toll-info')?.value.trim() || '',
        isFixedTime: Boolean(document.getElementById('spot-is-fixed')?.checked),
        openTime: document.getElementById('spot-open-time')?.value || null,
        closeTime: document.getElementById('spot-close-time')?.value || null,
        durationMins: document.getElementById('spot-duration-mins')?.value
          ? Number(document.getElementById('spot-duration-mins').value)
          : 60,
      });

      if (!spotData.name) return;

      if (editId) {
        const idx = trip.itinerary.findIndex((s) => s.id === editId);
        if (idx !== -1) {
          trip.itinerary[idx] = { ...trip.itinerary[idx], ...spotData };
          showToast('已更新行程景點', 'success');
        }
      } else {
        trip.itinerary.push({ id: uid('spot'), ...spotData });
        showToast('已新增行程景點', 'success');
      }

      uiState.activeDay = spotData.day;
      saveState();
      renderAll();
      window.TravelMapUI?.refresh?.();
      closeSpotModal();
    });

    document.getElementById('itinerary-day-vouchers-bar')?.addEventListener('click', async (e) => {
      const chainBtn = e.target.closest('[data-generate-arrival-chain]');
      if (chainBtn) {
        const voucherId = chainBtn.dataset.generateArrivalChain;
        const trip = getActiveTrip();
        const origText = chainBtn.textContent;
        chainBtn.disabled = true;
        chainBtn.textContent = '⏳ 串接行程鏈中...';
        try {
          const res = await generateArrivalToHotelChain(trip, uiState.activeDay, voucherId);
          saveState();
          renderAll();
          window.TravelMapUI?.refresh?.();
          const modeLabel =
            res.mode === 'luggage_drop'
              ? '（偵測早於入住時間，已安排先寄放行李）'
              : res.mode === 'hotel_checkin'
              ? '（已銜接酒店 Check-in）'
              : '';
          const shiftedNote = res.shiftedCount > 0 ? `，並已順延後續 ${res.shiftedCount} 個行程時間` : '';
          showToast(
            `🔗 已串接 Day ${uiState.activeDay} 落地至酒店行程鏈（新增 ${res.added}、更新 ${res.updated}${shiftedNote}）${modeLabel}`,
            'success'
          );
        } finally {
          chainBtn.disabled = false;
          chainBtn.textContent = origText;
        }
        return;
      }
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
      const restBtn = e.target.closest('[data-convert-rest-time]');
      if (restBtn) {
        const suggestedTime = restBtn.dataset.convertRestTime || '15:00';
        openSpotModal();
        const timeEl = document.getElementById('spot-time');
        const nameEl = document.getElementById('spot-name');
        const durEl = document.getElementById('spot-duration-mins');
        const notesEl = document.getElementById('spot-notes');
        const validCats = getAllSpotCategoryNames();
        const preferredCat = validCats.includes('咖啡') ? '咖啡' : validCats.includes('美食') ? '美食' : '景點';
        populateSpotCategorySelect(preferredCat);
        if (timeEl) timeEl.value = suggestedTime;
        if (nameEl) nameEl.value = '☕ 咖啡／休息小憩';
        if (durEl) durEl.value = '30';
        if (notesEl) notesEl.value = '建議喘息充電、補充水分與整理戰利品';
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
      const quickExpBtn = e.target.closest('[data-quick-expense-spot]');
      if (quickExpBtn) {
        const spot = trip.itinerary.find((s) => s.id === quickExpBtn.dataset.quickExpenseSpot);
        if (spot) {
          const isoDate = getIsoDateForDay(Number(spot.day) || uiState.activeDay);
          const expCategory = mapSpotCategoryToExpenseCategory(spot.category);
          prefillExpenseForm({
            title: spot.name,
            date: isoDate,
            category: expCategory,
          });
          showToast(`已帶入「${spot.name}」至記帳本，請輸入金額`, 'info');
        }
        return;
      }

      const editBtn = e.target.closest('[data-edit-spot]');
      if (editBtn) {
        const spot = trip.itinerary.find((s) => s.id === editBtn.dataset.editSpot);
        if (spot) openSpotModal(spot);
        return;
      }

      const deleteBtn = e.target.closest('[data-delete-spot]');
      if (deleteBtn) {
        const id = deleteBtn.dataset.deleteSpot;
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
      renderAll();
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
      renderAll();
      showToast('已移除行李項目', 'info');
    });

    document.getElementById('btn-uncheck-all-packing').addEventListener('click', () => {
      const trip = getActiveTrip();
      trip.packing.forEach((i) => (i.checked = false));
      saveState();
      renderAll();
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
      renderAll();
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

    document.getElementById('trip-exchange-rate')?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (val > 0) {
        const trip = getActiveTrip();
        trip.exchangeRate = val;
        trip.rateSource = 'manual';
        saveState();
        renderTripHeader();
        renderExpenses();
      }
    });

    document.getElementById('btn-reset-rate')?.addEventListener('click', () => {
      syncLiveExchangeRate({ allowCacheFallback: false });
    });

    document.getElementById('quick-convert-input')?.addEventListener('input', updateQuickConvertDisplay);
    document.getElementById('expense-amount')?.addEventListener('input', updateExpenseFormPreview);
    document.getElementById('expense-currency')?.addEventListener('change', updateExpenseFormPreview);

    // Expenses: Budget, Add/Edit, Delete, Filter
    document.getElementById('trip-budget-input').addEventListener('input', (e) => {
      const trip = getActiveTrip();
      trip.budget = Math.max(0, Number(e.target.value) || 0);
      saveState();
      renderExpenses();
    });

    document.getElementById('expense-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const editId = document.getElementById('expense-edit-id').value;
      const currency = document.getElementById('expense-currency')?.value || getHomeCurrency();
      const home = getHomeCurrency();
      const rateToHome =
        currency === home
          ? 1
          : currency === getLocalCurrency()
          ? getExchangeRate()
          : getReferenceRate(currency, home);

      const expenseData = {
        date: document.getElementById('expense-date').value,
        category: document.getElementById('expense-category').value,
        title: document.getElementById('expense-title').value.trim(),
        amount: Math.max(0.01, Number(document.getElementById('expense-amount').value) || 0),
        currency,
        rateToHome,
        method: document.getElementById('expense-method').value,
      };

      if (!expenseData.title || !expenseData.amount) return;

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
      renderAll();
    });

    document.getElementById('btn-cancel-expense-edit').addEventListener('click', resetExpenseForm);

    document.getElementById('expense-quick-currency-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-exp-cur]');
      if (!btn) return;
      const code = btn.dataset.quickExpCur;
      const curSel = document.getElementById('expense-currency');
      if (curSel && Array.from(curSel.options).some((o) => o.value === code)) {
        curSel.value = code;
        updateExpenseFormPreview();
      }
    });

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
        renderAll();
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
    if (submitBtn) submitBtn.textContent = '記帳';
    document.getElementById('btn-cancel-expense-edit')?.classList.add('hidden');
    updateExpenseFormPreview();
  }

  function addSpotToItinerary(spotData) {
    const trip = getActiveTrip();
    const totalDays = getTripDays();
    const day = Math.min(Math.max(Number(spotData.day) || 1, 1), totalDays);
    const validCategories = getAllSpotCategoryNames();
    const category = validCategories.includes(spotData.category) ? spotData.category : '景點';

    const newSpot = normalizeSpot({
      id: uid('spot'),
      day,
      time: spotData.time || '10:00',
      name: String(spotData.name || '').trim(),
      category,
      location: String(spotData.location || '').trim(),
      notes: String(spotData.notes || '').trim(),
      bookingStatus: spotData.bookingStatus || '',
      costSplitNote: spotData.costSplitNote || '',
      cutoffAlert: spotData.cutoffAlert || '',
      planB: spotData.planB || '',
      parkingInfo: spotData.parkingInfo || '',
      tollInfo: spotData.tollInfo || '',
    });

    if (typeof spotData.lat === 'number' && Number.isFinite(spotData.lat) && typeof spotData.lon === 'number' && Number.isFinite(spotData.lon)) {
      newSpot.lat = spotData.lat;
      newSpot.lon = spotData.lon;
    }
    if (spotData.voucherId) {
      newSpot.voucherId = String(spotData.voucherId);
      if (spotData.voucherLeg) {
        newSpot.voucherLeg = String(spotData.voucherLeg);
      }
    }

    if (!newSpot.name) return null;
    trip.itinerary.push(newSpot);
    uiState.activeDay = day;
    saveState();
    renderAll();
    window.TravelMapUI?.refresh?.();
    return newSpot;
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

      const spot = normalizeSpot({
        id: typeof raw?.id === 'string' && raw.id.trim() ? raw.id.trim() : uid('spot'),
        ...(raw?.type ? { type: raw.type } : {}),
        day,
        time,
        name,
        category: validCategories.includes(raw?.category) ? raw.category : mapAiCategory(raw?.category),
        location: String(raw?.address || raw?.location || '').trim(),
        notes: String(raw?.notes || '').trim(),
        isFixedTime: typeof raw?.isFixedTime === 'boolean' ? raw.isFixedTime : false,
        openTime: raw?.openTime ?? null,
        closeTime: raw?.closeTime ?? null,
        durationMins: raw?.durationMins ?? 60,
      });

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
    const activeTripAfterCloud = getActiveTrip();
    if (activeTripAfterCloud?.journal?.font) {
      applyHandwritingFont(activeTripAfterCloud.journal.font, { persist: false, rerender: false });
    }
    window.TravelMapUI?.resetForTrip?.();
    renderAll();
    window.TravelVouchers?.render?.();
    window.TravelJournal?.render?.();
    window.TravelReminders?.refresh?.();
    window.TravelMapUI?.refresh?.();
  }

  function prefillExpenseForm({ title = '', date = '', category = '' } = {}) {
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
    if (amtEl) amtEl.value = '';
    updateExpenseFormPreview();

    requestAnimationFrame(() => {
      document.getElementById('expense-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      amtEl?.focus();
    });
  }

  // ==================== HANDWRITING FONT SELECTOR (DEFAULT + 5 GOOGLE FONTS STACKS) ====================
  const JOURNAL_HANDWRITING_STORAGE_KEY = 'journal_handwriting_font';
  const JOURNAL_HANDWRITING_FONTS = {
    default: {
      label: '清秀標準體',
      latinNum: "'Plus Jakarta Sans'",
      cjk: "'Noto Sans TC'",
      stack: "'Plus Jakarta Sans', 'Noto Sans TC', system-ui, sans-serif",
      lineHeight: '1.6',
    },
    pen: {
      label: '硬筆鋼筆體',
      latinNum: "'Klee One'",
      cjk: "'Klee One'",
      stack: "'Klee One', 'LXGW WenKai TC', sans-serif",
      lineHeight: '1.62',
      letterSpacing: '0.01em',
    },
    wenkai: {
      label: '文楷隨筆體',
      latinNum: "'Caveat'",
      cjk: "'LXGW WenKai TC'",
      stack: "'Caveat', 'LXGW WenKai TC', 'Noto Serif TC', cursive, serif",
      lineHeight: '1.62',
      letterSpacing: 'normal',
    },
    cute: {
      label: '圓潤可愛體',
      latinNum: "'Mali'",
      cjk: "'Zen Maru Gothic'",
      stack: "'Mali', 'Zen Maru Gothic', 'LXGW WenKai TC', sans-serif",
      lineHeight: '1.6',
      letterSpacing: 'normal',
    },
    ink: {
      label: '復古墨水體',
      latinNum: "'Cormorant Garamond'",
      cjk: "'Shippori Mincho'",
      stack: "'Cormorant Garamond', 'Shippori Mincho', 'LXGW WenKai TC', serif",
      lineHeight: '1.64',
      letterSpacing: '0.03em',
    },
    sketch: {
      label: '旅行速寫體',
      latinNum: "'Architects Daughter'",
      cjk: "'Hachi Maru Pop'",
      stack: "'Architects Daughter', 'Hachi Maru Pop', 'Klee One', 'LXGW WenKai TC', sans-serif",
      lineHeight: '1.6',
    },
  };

  async function ensureActiveJournalFontReady() {
    if (!document.fonts) return;
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font load errors and fall back safely
    }
  }

  function applyHandwritingFont(fontId, { persist = true, rerender = false } = {}) {
    const resolvedId = JOURNAL_HANDWRITING_FONTS[fontId] ? fontId : 'default';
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
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => window.TravelJournal?.render?.());
      }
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
      if (stored && JOURNAL_HANDWRITING_FONTS[stored]) {
        savedFontId = stored;
      } else {
        const tripFont = getActiveTrip()?.journal?.font;
        if (tripFont && JOURNAL_HANDWRITING_FONTS[tripFont]) {
          savedFontId = tripFont;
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

  // 所有 const 常數與工具函式宣告完成後，優先從 localStorage 載入本機最新資料
  store = loadStore();

  // Expose shared bridge for journal.js, advisor.js, vouchers.js, reminders.js, map-ui.js & cloud-sync.js
  window.TravelApp = {
    getState: () => getActiveTrip(),
    getStore: () => store,
    BOOKING_STATUS_META,
    buildBookingStatusBadgeHtml,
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
    normalizeTrip,
    normalizeSpot,
    AI_FIELD_ALIAS_MAP,
    sanitizeAiJsonInput,
    computeConstrainedDayRoutePlan,
    detectRoutePlanConflicts,
    analyzeDayFatigueAndPace,
    TRIP_PACE_PRESETS,
    classifyTransportVoucher,
    generateArrivalToHotelChain,
    recalculateActiveDayWithLegs,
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
