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
    景點: { bg: 'bg-forest-sage-soft', text: 'text-ink', dot: 'bg-forest-sage' },
    美食: { bg: 'bg-forest-rose-soft', text: 'text-forest-rose-dark', dot: 'bg-forest-rose' },
    體驗: { bg: 'bg-forest-ochre-soft', text: 'text-forest-ochre-dark', dot: 'bg-forest-ochre' },
    咖啡: { bg: 'bg-forest-ochre-soft', text: 'text-forest-ochre-dark', dot: 'bg-forest-ochre' },
    交通: { bg: 'bg-forest-slate-soft', text: 'text-ink', dot: 'bg-forest-slate' },
    住宿: { bg: 'bg-forest-lavender-soft', text: 'text-ink', dot: 'bg-forest-lavender' },
    購物: { bg: 'bg-cream-200', text: 'text-ink', dot: 'bg-forest-sage-dark' },
  };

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
    MOP: { symbol: 'MOP$', name: '澳門元', rateToMop: 1 },
    HKD: { symbol: 'HK$', name: '港幣', rateToMop: 1.03 },
    TWD: { symbol: 'NT$', name: '新台幣', rateToMop: 0.25 },
    CNY: { symbol: '¥', name: '人民幣', rateToMop: 1.11 },
    JPY: { symbol: '¥', name: '日圓', rateToMop: 0.053 },
    KRW: { symbol: '₩', name: '韓元', rateToMop: 0.0058 },
    THB: { symbol: '฿', name: '泰銖', rateToMop: 0.23 },
    USD: { symbol: 'US$', name: '美元', rateToMop: 8.03 },
    EUR: { symbol: '€', name: '歐元', rateToMop: 8.70 },
    GBP: { symbol: '£', name: '英鎊', rateToMop: 10.15 },
    SGD: { symbol: 'S$', name: '新幣', rateToMop: 5.98 },
    AUD: { symbol: 'A$', name: '澳幣', rateToMop: 5.25 },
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

  // ==================== DEFAULT SAMPLE DATA & BLANK TRIP ====================
  function createBlankTrip(overrides = {}) {
    const today = new Date();
    const start = overrides.startDate || formatDateInput(today);
    const endDateObj = new Date(today);
    endDateObj.setDate(endDateObj.getDate() + 3);
    const end = overrides.endDate || formatDateInput(endDateObj);

    return {
      id: overrides.id || uid('trip'),
      title: typeof overrides.title === 'string' && overrides.title.trim() ? overrides.title.trim() : '我的新旅程',
      startDate: start,
      endDate: end >= start ? end : start,
      coverColor: TRIP_COVER_COLORS[overrides.coverColor] ? overrides.coverColor : 'sage',
      tag: typeof overrides.tag === 'string' ? overrides.tag.trim() : '',
      budget: Number(overrides.budget) >= 0 ? Number(overrides.budget) : 0,
      homeCurrency: CURRENCIES[overrides.homeCurrency] ? overrides.homeCurrency : 'MOP',
      localCurrency: CURRENCIES[overrides.localCurrency] ? overrides.localCurrency : 'JPY',
      exchangeRate:
        Number(overrides.exchangeRate) > 0
          ? Number(overrides.exchangeRate)
          : getReferenceRate(
              CURRENCIES[overrides.localCurrency] ? overrides.localCurrency : 'JPY',
              CURRENCIES[overrides.homeCurrency] ? overrides.homeCurrency : 'MOP'
            ),
      itinerary: [],
      packing: [],
      expenses: [],
      vouchers: [],
      journal: {
        theme: 'japanese',
        days: {},
      },
    };
  }

  function createDefaultSampleTrip() {
    const today = new Date();
    const start = formatDateInput(today);
    const endDateObj = new Date(today);
    endDateObj.setDate(endDateObj.getDate() + 3);
    const end = formatDateInput(endDateObj);

    const day2Obj = new Date(today);
    day2Obj.setDate(day2Obj.getDate() + 1);
    const day2Str = formatDateInput(day2Obj);

    return {
      id: uid('trip'),
      title: '京都・慢旅四日散步',
      startDate: start,
      endDate: end,
      coverColor: 'sage',
      tag: '慢旅散步',
      budget: 8000,
      homeCurrency: 'MOP',
      localCurrency: 'JPY',
      exchangeRate: 0.053,
      itinerary: [
        {
          id: uid('spot'),
          day: 1,
          time: '10:00',
          name: '抵達京都車站・寄放行李',
          category: '交通',
          location: 'JR 京都駅中央口',
          lat: 34.9858,
          lon: 135.7588,
          notes: '先到地下街買 ICOCA 與咖啡，輕裝出發去老街散步。',
        },
        {
          id: uid('spot'),
          day: 1,
          time: '12:30',
          name: '錦市場午餐與京漬物巡禮',
          category: '美食',
          location: '京都市中京區錦小路通',
          lat: 35.005,
          lon: 135.7649,
          notes: '必吃玉子燒、豆乳甜甜圈，順路買一小包抹茶粉帶回飯店泡。',
        },
        {
          id: uid('spot'),
          day: 1,
          time: '15:30',
          name: '鴨川河畔散步・跳烏龜石',
          category: '景點',
          location: '鴨川三角洲（出町柳）',
          lat: 35.0298,
          lon: 135.7717,
          notes: '傍晚的陽光灑在水面上非常溫柔，適合坐在河岸邊寫幾句手帳小記。',
        },
        {
          id: uid('spot'),
          day: 2,
          time: '08:30',
          name: '清水寺晨間參拜與二年坂',
          category: '景點',
          location: '京都市東山區清水一丁目',
          lat: 34.9949,
          lon: 135.785,
          notes: '趁人潮還沒湧入前先拍下石板路的靜謐氛圍，早晨空氣特別清冽。',
        },
        {
          id: uid('spot'),
          day: 2,
          time: '11:00',
          name: '町家手沖咖啡小憩',
          category: '咖啡',
          location: '東山區八坂通附近',
          lat: 34.9983,
          lon: 135.7793,
          notes: '點一杯中淺焙單品與肉桂捲，在木造老屋裡慢慢整理上午拍的照片。',
        },
      ],
      packing: [
        { id: uid('pack'), name: '護照與紙本機票備份', category: '證件與錢包', qty: 1, checked: true },
        { id: uid('pack'), name: '日幣現金與海外回饋信用卡', category: '證件與錢包', qty: 1, checked: true },
        { id: uid('pack'), name: '好走的平底步行鞋', category: '衣物穿搭', qty: 1, checked: true },
        { id: uid('pack'), name: '大地色系針織外套', category: '衣物穿搭', qty: 2, checked: false },
        { id: uid('pack'), name: '行動電源與快充線', category: '電子產品', qty: 1, checked: false },
        { id: uid('pack'), name: '底片相機與備用電池', category: '電子產品', qty: 1, checked: true },
        { id: uid('pack'), name: '旅行分裝保養品與護手霜', category: '日用盥洗', qty: 1, checked: false },
        { id: uid('pack'), name: '隨身折疊傘與環保袋', category: '其他', qty: 1, checked: false },
      ],
      expenses: [
        {
          id: uid('exp'),
          date: start,
          category: '交通移動',
          title: '關西機場 Haruka 特急車票',
          amount: 3400,
          currency: 'JPY',
          rateToHome: 0.053,
          method: '信用卡',
        },
        {
          id: uid('exp'),
          date: start,
          category: '住宿飯店',
          title: '京都町家旅宿（三晚）',
          amount: 2480,
          currency: 'MOP',
          rateToHome: 1,
          method: '信用卡',
        },
        {
          id: uid('exp'),
          date: start,
          category: '餐飲美食',
          title: '錦市場午餐與豆乳甜點',
          amount: 2800,
          currency: 'JPY',
          rateToHome: 0.053,
          method: '現金',
        },
        {
          id: uid('exp'),
          date: day2Str,
          category: '門票體驗',
          title: '清水寺參拜門票',
          amount: 500,
          currency: 'JPY',
          rateToHome: 0.053,
          method: '現金',
        },
        {
          id: uid('exp'),
          date: day2Str,
          category: '餐飲美食',
          title: '東山町家手沖咖啡與點心',
          amount: 1650,
          currency: 'JPY',
          rateToHome: 0.053,
          method: 'MPay / 行動支付',
        },
      ],
      vouchers: [
        {
          id: uid('vch'),
          type: 'flight',
          origin: 'MFM 澳門',
          destination: 'KIX 大阪關西',
          codeNumber: 'NX856',
          date: start,
          endDate: '',
          startTime: '08:30',
          endTime: '13:10',
          seat: '12A',
          terminal: '澳門國際機場 → 關西 T1',
          bookingRef: 'KIX88M',
          notes: '含 23kg 託運行李，起飛前 2 小時辦理登機',
          images: [],
        },
        {
          id: uid('vch'),
          type: 'hotel',
          hotelName: '京都町家風情旅宿',
          roomType: '和式庭園雙床房（含早餐）',
          address: '京都市中京區烏丸通六角下ル',
          date: start,
          endDate: end,
          startTime: '15:00',
          endTime: '11:00',
          bookingRef: 'BK-2026-90412',
          notes: '15:00 後可辦理 Check-in，11:00 前退房；可提前免費寄放行李',
          images: [],
        },
      ],
      journal: {
        theme: 'japanese',
        days: {},
      },
    };
  }

  function createDefaultStore() {
    const sample = createDefaultSampleTrip();
    return {
      version: 2,
      activeTripId: sample.id,
      trips: [sample],
    };
  }

  // ==================== APP STATE ====================
  let store = loadStore();
  let uiState = {
    mainTab: 'manager',
    subTab: 'itinerary',
    activeDay: 1,
    packingFilter: '全部',
    expenseFilter: '全部',
  };

  function getActiveTrip() {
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

  function moveSpotInDay(spotId, delta) {
    const trip = getActiveTrip();
    const daySpots = getSortedDaySpots(uiState.activeDay, trip);
    const idx = daySpots.findIndex((s) => s.id === spotId);
    const targetIdx = idx + delta;
    if (idx === -1 || targetIdx < 0 || targetIdx >= daySpots.length) return;

    // Normalize sequential order for this day, then swap adjacent spots
    daySpots.forEach((s, i) => {
      s.order = i;
    });
    const tempOrder = daySpots[idx].order;
    daySpots[idx].order = daySpots[targetIdx].order;
    daySpots[targetIdx].order = tempOrder;

    saveState();
    renderAll();
  }

  function getHomeCurrency() {
    const code = getActiveTrip()?.homeCurrency;
    return CURRENCIES[code] ? code : 'MOP';
  }

  function getLocalCurrency() {
    const code = getActiveTrip()?.localCurrency;
    return CURRENCIES[code] ? code : 'JPY';
  }

  function getExchangeRate() {
    const rate = Number(getActiveTrip()?.exchangeRate);
    return rate > 0 ? rate : getReferenceRate(getLocalCurrency(), getHomeCurrency());
  }

  function formatMoney(num, currencyCode) {
    const code = CURRENCIES[currencyCode] ? currencyCode : getHomeCurrency();
    const sym = CURRENCIES[code].symbol;
    const value = Number(num) || 0;
    const rounded = Math.round(value * 100) / 100;
    const hasFraction = Math.abs(rounded - Math.round(rounded)) > 0.001;
    const formatted = rounded.toLocaleString('zh-TW', {
      minimumFractionDigits: hasFraction ? 1 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    });
    return `${sym} ${formatted}`;
  }

  function formatCurrency(num) {
    return formatMoney(Math.round(Number(num) || 0), getHomeCurrency());
  }

  function getExpenseInHomeCurrency(item) {
    const amt = Number(item.amount) || 0;
    const home = getHomeCurrency();
    const local = getLocalCurrency();
    const itemCur = item.currency || home;
    if (itemCur === home) return amt;
    if (itemCur === local) return amt * getExchangeRate();
    const storedRate = Number(item.rateToHome);
    if (storedRate > 0) return amt * storedRate;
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

  function buildDualMapButtonsHtml(query) {
    const cleaned = String(query || '').trim();
    if (!cleaned) return '';

    const encoded = encodeURIComponent(cleaned);
    const googleUrl = `https://www.google.com/maps/search/?api=1&query=${encoded}`;
    const amapUrl = `https://uri.amap.com/search?query=${encoded}`;
    const preferAmap = isMainlandChinaQuery(cleaned);

    const primaryCls =
      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-forest-sage hover:bg-forest-sage-dark text-white border border-forest-sage transition-colors shrink-0';
    const secondaryCls =
      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-cream-50 hover:bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/35 transition-colors shrink-0';

    const googleBtn = `<a href="${googleUrl}" target="_blank" rel="noopener noreferrer" title="在 Google 地圖開啟導航" class="${preferAmap ? secondaryCls : primaryCls}">🗺️ Google 地圖</a>`;
    const amapBtn = `<a href="${amapUrl}" target="_blank" rel="noopener noreferrer" title="在高德地圖開啟搜尋與導航" class="${preferAmap ? primaryCls : secondaryCls}">🧭 高德地圖</a>`;

    return `<span class="inline-flex flex-wrap items-center gap-1.5">${preferAmap ? `${amapBtn}${googleBtn}` : `${googleBtn}${amapBtn}`}</span>`;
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

  async function optimizeActiveDayRoute() {
    const trip = getActiveTrip();
    const btn = document.getElementById('btn-optimize-route');
    const daySpots = trip.itinerary
      .filter((s) => Number(s.day) === uiState.activeDay)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    if (daySpots.length < 2) {
      showToast(`Day ${uiState.activeDay} 至少需要 2 個景點才能進行順路排序`, 'info');
      return;
    }

    const originalHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '🧭 計算最短路徑中...';
    }

    try {
      // Auto-fill missing coordinates via Nominatim so manually typed/imported spots can also be optimized
      const missing = daySpots.filter((s) => !hasValidCoords(s));
      for (const spot of missing.slice(0, 6)) {
        const q = spot.location ? `${spot.name} ${spot.location}` : spot.name;
        const coords = await geocodeSpotQuick(q);
        if (coords) {
          spot.lat = coords.lat;
          spot.lon = coords.lon;
        }
      }

      const withCoords = daySpots.filter((s) => hasValidCoords(s));
      const withoutCoords = daySpots.filter((s) => !hasValidCoords(s));

      if (withCoords.length < 2) {
        showToast('找不到足夠的景點經緯度座標，建議從上方「地點靈感探索」加入景點後再排順路', 'error');
        return;
      }

      // Nearest-Neighbor Haversine starting from the first spot of the day
      const startSpot = hasValidCoords(daySpots[0]) ? daySpots[0] : withCoords[0];
      const remaining = withCoords.filter((s) => s.id !== startSpot.id);
      const ordered = [startSpot];
      let totalKm = 0;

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

      const finalOrder = [...ordered, ...withoutCoords];
      const originalTimeSlots = daySpots.map((s) => s.time || '10:00');
      finalOrder.forEach((spot, idx) => {
        spot.time = originalTimeSlots[idx] || spot.time || '10:00';
        spot.order = idx;
      });

      saveState();
      renderAll();
      showToast(
        `已完成 Day ${uiState.activeDay} 智能順路排序！以「${startSpot.name}」為起點，全程約 ${totalKm.toFixed(1)} 公里`,
        'success'
      );
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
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

  // ==================== STORAGE & LEGACY V1 MIGRATION ====================
  function normalizeTrip(raw) {
    const today = formatDateInput(new Date());
    if (!raw || typeof raw !== 'object') return createBlankTrip();

    const homeCurrency = CURRENCIES[raw.homeCurrency] ? raw.homeCurrency : 'MOP';
    const localCurrency = CURRENCIES[raw.localCurrency] ? raw.localCurrency : 'JPY';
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
      startDate,
      endDate,
      coverColor: TRIP_COVER_COLORS[raw.coverColor] ? raw.coverColor : 'sage',
      tag: typeof raw.tag === 'string' ? raw.tag : '',
      budget: Number(raw.budget) >= 0 ? Number(raw.budget) : 0,
      homeCurrency,
      localCurrency,
      exchangeRate,
      rateUpdatedAt: typeof raw.rateUpdatedAt === 'string' ? raw.rateUpdatedAt : '',
      rateSource: ['live', 'manual', 'cache'].includes(raw.rateSource) ? raw.rateSource : '',
      itinerary: Array.isArray(raw.itinerary) ? raw.itinerary : [],
      packing: Array.isArray(raw.packing) ? raw.packing : [],
      expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
      vouchers: Array.isArray(raw.vouchers) ? raw.vouchers : [],
      journal: {
        theme: ['japanese', 'vintage', 'magazine', 'morandi'].includes(raw.journal?.theme)
          ? raw.journal.theme
          : 'japanese',
        days:
          raw.journal?.days && typeof raw.journal.days === 'object'
            ? raw.journal.days
            : {},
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
        normalizedTrips.push(createDefaultSampleTrip());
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

  let savePulseTimer = null;
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      const indicator = document.getElementById('autosave-indicator');
      if (indicator) {
        indicator.classList.add('opacity-50');
        clearTimeout(savePulseTimer);
        savePulseTimer = setTimeout(() => indicator.classList.remove('opacity-50'), 220);
      }
    } catch (err) {
      console.error('儲存失敗：', err);
      showToast('瀏覽器儲存空間不足，請先匯出 JSON 備份', 'error');
    }
  }

  // ==================== EXPORT / IMPORT JSON ====================
  function exportBackupJson() {
    const dateStamp = formatDateInput(new Date()).replace(/-/g, '');
    const count = store.trips.length;
    const filename = `旅途拾光備份_${count}趟旅程_${dateStamp}.json`;

    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    showToast(`已匯出全部 ${count} 趟旅程的 JSON 備份`, 'success');
  }

  function handleImportJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('格式不符');
        }

        if (Array.isArray(parsed.trips)) {
          const { store: importedStore } = normalizeStore(parsed);
          store = importedStore;
          switchActiveTrip(store.activeTripId, { silentSave: true });
          saveState();
          renderAll();
          showToast(`備份匯入成功，已還原 ${store.trips.length} 趟旅程！`, 'success');
        } else if (parsed.trip && typeof parsed.trip === 'object') {
          // Legacy v1 single-trip JSON -> import as a new trip without losing existing trips
          const migrated = migrateLegacySingleTrip(parsed);
          store.trips.push(migrated);
          switchActiveTrip(migrated.id, { silentSave: true });
          saveState();
          renderAll();
          showToast(`已將舊版單一旅程匯入為「${migrated.title}」！`, 'success');
        } else {
          throw new Error('格式不符');
        }
      } catch (err) {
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
    uiState.packingFilter = '全部';
    uiState.expenseFilter = '全部';
    resetExpenseForm();
    if (window.TravelJournal && typeof window.TravelJournal.resetForTrip === 'function') {
      window.TravelJournal.resetForTrip();
    }
    if (window.TravelVouchers && typeof window.TravelVouchers.resetForTrip === 'function') {
      window.TravelVouchers.resetForTrip();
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
    const eyebrowLine = document.getElementById('trip-eyebrow-line');
    const tagBadge = document.getElementById('trip-tag-badge');
    const countPill = document.getElementById('trip-count-pill');

    if (coverStrip) {
      coverStrip.className = `absolute top-0 inset-x-0 h-1.5 ${colorMeta.strip} transition-colors duration-300`;
    }
    if (ambientGlow) {
      ambientGlow.className = `pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full ${colorMeta.glow} blur-2xl transition-colors duration-300`;
    }
    if (eyebrowLine) {
      eyebrowLine.className = `w-5 h-[1px] ${colorMeta.eyebrow}`;
    }
    if (tagBadge) {
      if (trip.tag && trip.tag.trim()) {
        tagBadge.textContent = trip.tag.trim();
        tagBadge.className = `inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${colorMeta.badgeBg} ${colorMeta.badgeText}`;
        tagBadge.classList.remove('hidden');
      } else {
        tagBadge.classList.add('hidden');
      }
    }
    if (countPill) {
      countPill.textContent = `共 ${store.trips.length} 趟旅程`;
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

    const expenseTotal = trip.expenses.reduce((sum, item) => sum + getExpenseInHomeCurrency(item), 0);
    document.getElementById('stat-expense-total').textContent = formatCurrency(expenseTotal);
    const statUnitEl = document.getElementById('stat-expense-unit');
    if (statUnitEl) statUnitEl.textContent = `${getHomeCurrency()} 總計`;
  }

  // -------------------- A. ITINERARY --------------------
  function renderDayVouchersBar(trip, dayNumber) {
    const barEl = document.getElementById('itinerary-day-vouchers-bar');
    if (!barEl) return;

    const dayIso = getIsoDateForDay(dayNumber);
    const vouchers = Array.isArray(trip.vouchers) ? trip.vouchers : [];
    if (!dayIso || vouchers.length === 0) {
      barEl.classList.add('hidden');
      barEl.innerHTML = '';
      return;
    }

    const matched = [];
    for (const v of vouchers) {
      if (v.type === 'hotel') {
        if (v.date === dayIso) {
          matched.push({
            icon: '🏨',
            tag: '今日入住',
            time: v.startTime || '15:00',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
          });
        } else if (v.endDate && v.endDate === dayIso) {
          matched.push({
            icon: '🏨',
            tag: '今日退房',
            time: v.endTime || '11:00',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
          });
        } else if (v.date && v.endDate && v.date < dayIso && v.endDate > dayIso) {
          matched.push({
            icon: '🏨',
            tag: '續住',
            time: '',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
          });
        }
      } else if (v.date === dayIso) {
        if (v.type === 'flight' || v.type === 'train') {
          const icon = v.type === 'flight' ? '✈️' : '🚂';
          const route = [v.origin, v.destination].filter(Boolean).join(' ➔ ');
          const title = [v.codeNumber, route].filter(Boolean).join(' ');
          matched.push({
            icon,
            tag: v.type === 'flight' ? '航班' : '車次',
            time: v.startTime || '',
            label: title || '交通票券',
            ref: v.bookingRef || '',
          });
        } else {
          matched.push({
            icon: '🎟️',
            tag: '憑證',
            time: v.startTime || '',
            label: v.ticketTitle || '門票憑證',
            ref: v.bookingRef || '',
          });
        }
      }
    }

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
          <span>當日憑證與住宿提示（${matched.length}）</span>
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
            </div>
          `
          )
          .join('')}
      </div>
    `;
  }

  function renderItinerary() {
    const trip = getActiveTrip();
    const totalDays = getTripDays();
    const dayTabsEl = document.getElementById('day-tabs-container');
    const timelineEl = document.getElementById('itinerary-timeline');

    renderDayVouchersBar(trip, uiState.activeDay);

    // Render Day Pills
    let tabsHtml = '';
    for (let d = 1; d <= totalDays; d++) {
      const isActive = d === uiState.activeDay;
      const count = trip.itinerary.filter((s) => Number(s.day) === d).length;
      const dateLabel = getDateForDay(d);
      tabsHtml += `
        <button
          type="button"
          data-day-tab="${d}"
          class="px-3 py-1.5 rounded-2xl text-xs sm:text-sm font-medium border transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            isActive
              ? 'bg-forest-sage text-white border-forest-sage shadow-xs'
              : 'bg-cream-50 text-ink-muted border-cream-300 hover:bg-cream-200 hover:text-ink'
          }"
        >
          <span>Day ${d}</span>
          ${dateLabel ? `<span class="text-[11px] ${isActive ? 'text-white/85' : 'text-ink-light'}">${escapeHtml(dateLabel)}</span>` : ''}
          ${count > 0 ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/25 text-white' : 'bg-cream-200 text-ink-muted'}">${count}</span>` : ''}
        </button>
      `;
    }
    dayTabsEl.innerHTML = tabsHtml;

    // Heading
    const activeDateStr = getDateForDay(uiState.activeDay);
    document.getElementById('current-day-heading').textContent = activeDateStr
      ? `Day ${uiState.activeDay}・${activeDateStr}`
      : `Day ${uiState.activeDay}`;

    // Spots for current day sorted by manual order / time
    const spots = getSortedDaySpots(uiState.activeDay, trip);

    document.getElementById('current-day-count').textContent = `${spots.length} 個行程`;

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

    timelineEl.className = 'relative space-y-5 timeline-rail';
    timelineEl.innerHTML = spots
      .map((spot, idx) => {
        const meta = SPOT_CATEGORIES[spot.category] || SPOT_CATEGORIES['景點'];
        const nextSpot = spots[idx + 1];
        const legBadgeHtml =
          nextSpot && hasValidCoords(spot) && hasValidCoords(nextSpot)
            ? `<div class="relative pl-12 pt-3">
                <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest-sage-soft/85 border border-forest-sage/25 text-[11px] font-medium text-forest-sage-dark">
                  <span>🧭</span>
                  <span>${escapeHtml(formatLegDistanceText(haversineKm(spot.lat, spot.lon, nextSpot.lat, nextSpot.lon)))}</span>
                </div>
              </div>`
            : '';

        return `
          <article class="relative pl-12 group">
            <!-- Timeline Dot -->
            <div class="absolute left-[11px] top-4 w-[18px] h-[18px] rounded-full bg-cream-50 border-2 border-cream-300 flex items-center justify-center z-10">
              <span class="w-2.5 h-2.5 rounded-full ${meta.dot}"></span>
            </div>

            <!-- Card -->
            <div class="rounded-2xl bg-cream-100/65 hover:bg-cream-100 border border-cream-300/80 p-4 sm:p-5 transition-all">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-cream-50 border border-cream-300 text-ink">
                    ${escapeHtml(spot.time || '--:--')}
                  </span>
                  <span class="text-[11px] font-medium px-2.5 py-0.5 rounded-full ${meta.bg} ${meta.text}">
                    ${escapeHtml(spot.category || '景點')}
                  </span>
                  <h3 class="font-serif text-base sm:text-lg font-semibold text-ink">
                    ${escapeHtml(spot.name)}
                  </h3>
                </div>

                <!-- Actions: Reorder Up/Down + Edit + Delete -->
                <div class="flex items-center gap-0.5 sm:opacity-80 sm:group-hover:opacity-100 transition-opacity">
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
                    ${idx === spots.length - 1 ? 'disabled' : ''}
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
                spot.location
                  ? `<div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <div class="flex items-center gap-1.5 min-w-0">
                        <svg class="w-3.5 h-3.5 text-forest-slate-dark shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span class="truncate">${escapeHtml(spot.location)}</span>
                        ${hasValidCoords(spot) ? '<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-sage-soft/70 text-forest-sage-dark shrink-0">已定位</span>' : ''}
                      </div>
                      ${buildDualMapButtonsHtml(`${spot.name} ${spot.location}`)}
                    </div>`
                  : `<div class="mt-2.5 flex items-center justify-end">
                      ${buildDualMapButtonsHtml(spot.name)}
                    </div>`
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
    if (!previewEl || !amtInput || !curSelect) return;

    const amt = Number(amtInput.value) || 0;
    const cur = curSelect.value || getHomeCurrency();
    const home = getHomeCurrency();

    if (amt > 0 && cur !== home) {
      const rate = cur === getLocalCurrency() ? getExchangeRate() : getReferenceRate(cur, home);
      const converted = amt * rate;
      previewEl.textContent = `換算 ≈ ${formatMoney(converted, home)}`;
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
    const budgetLabel = document.getElementById('trip-budget-label');
    const statusEl = document.getElementById('rate-sync-status');

    if (homeSel) homeSel.value = home;
    if (localSel) localSel.value = local;
    if (rateInput && document.activeElement !== rateInput) {
      rateInput.value = rate;
    }
    if (pairLabel) pairLabel.textContent = `1 ${local} = ? ${home}`;
    if (budgetLabel) budgetLabel.textContent = `旅費預算 (${home})`;

    if (statusEl) {
      if (home === local) {
        statusEl.textContent = '同幣別 1 : 1 結算';
        statusEl.className = 'text-[11px] font-medium text-ink-light';
      } else if (trip.rateSource === 'live' && trip.rateUpdatedAt) {
        statusEl.textContent = `✓ 已同步即時匯率（${trip.rateUpdatedAt}）`;
        statusEl.className = 'text-[11px] font-medium text-forest-sage-dark';
      } else if (trip.rateSource === 'cache' && trip.rateUpdatedAt) {
        statusEl.textContent = `📦 快取匯率（${trip.rateUpdatedAt}）`;
        statusEl.className = 'text-[11px] font-medium text-forest-slate-dark';
      } else if (trip.rateSource === 'manual') {
        statusEl.textContent = '✎ 已手動微調匯率';
        statusEl.className = 'text-[11px] font-medium text-forest-ochre-dark';
      } else {
        statusEl.textContent = '點擊右側按鈕同步即時匯率';
        statusEl.className = 'text-[11px] font-medium text-ink-light';
      }
    }

    // Sync expense form currency selector (keep user's current choice if still valid)
    const expCurSel = document.getElementById('expense-currency');
    if (expCurSel) {
      const prevVal = expCurSel.value;
      const options = [];
      if (local !== home) {
        options.push({ code: local, label: `${local} ${CURRENCIES[local].name} (當地)` });
      }
      options.push({ code: home, label: `${home} ${CURRENCIES[home].name} (基準)` });

      expCurSel.innerHTML = options
        .map((opt) => `<option value="${opt.code}">${opt.label}</option>`)
        .join('');

      if (prevVal && options.some((o) => o.code === prevVal)) {
        expCurSel.value = prevVal;
      } else {
        expCurSel.value = local !== home ? local : home;
      }
    }

    updateQuickConvertDisplay();
    updateExpenseFormPreview();
  }

  function renderExpenses() {
    renderCurrencyControls();

    const trip = getActiveTrip();
    const home = getHomeCurrency();
    const local = getLocalCurrency();
    const rate = getExchangeRate();
    const total = trip.expenses.reduce((sum, e) => sum + getExpenseInHomeCurrency(e), 0);
    const budget = Number(trip.budget) || 0;

    document.getElementById('expense-total-display').textContent = formatCurrency(total);
    document.getElementById('expense-count-badge').textContent = `共 ${trip.expenses.length} 筆紀錄`;

    const localEqEl = document.getElementById('expense-local-equivalent');
    if (localEqEl) {
      if (local !== home && rate > 0) {
        localEqEl.textContent = `約等於當地貨幣 ${formatMoney(Math.round(total / rate), local)}`;
      } else {
        localEqEl.textContent = '';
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
      const ratio = Math.min(Math.round((total / budget) * 100), 100);
      const diff = budget - total;
      bar.style.width = `${ratio}%`;
      if (diff >= 0) {
        bar.className = 'h-full rounded-full bg-forest-sage transition-all duration-500';
        statusLabel.textContent = `已使用預算 ${Math.round((total / budget) * 100)}%`;
        remainingText.textContent = `尚餘 ${formatCurrency(diff)}`;
        remainingText.className = 'font-medium text-forest-sage-dark';
      } else {
        bar.className = 'h-full rounded-full bg-forest-rose transition-all duration-500';
        statusLabel.textContent = '已超出預算';
        remainingText.textContent = `超支 ${formatCurrency(Math.abs(diff))}`;
        remainingText.className = 'font-medium text-forest-rose-dark';
      }
    } else {
      bar.style.width = '0%';
      statusLabel.textContent = '尚未設定預算';
      remainingText.textContent = '可於右上方輸入預算上限';
      remainingText.className = 'text-ink-light';
    }

    // Category Breakdown
    const breakdownEl = document.getElementById('expense-category-breakdown');
    const categories = Object.keys(EXPENSE_CATEGORIES);
    breakdownEl.innerHTML = categories
      .map((cat) => {
        const meta = EXPENSE_CATEGORIES[cat];
        const sum = trip.expenses
          .filter((e) => e.category === cat)
          .reduce((acc, e) => acc + getExpenseInHomeCurrency(e), 0);
        const pct = total > 0 ? Math.round((sum / total) * 100) : 0;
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
              ${formatCurrency(sum)}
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
        const itemCur = item.currency || home;
        const convertedHome = getExpenseInHomeCurrency(item);
        const isForeign = itemCur !== home;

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
                <div class="font-serif text-sm sm:text-base font-semibold text-ink">
                  ${formatCurrency(convertedHome)}
                </div>
                ${
                  isForeign
                    ? `<div class="text-[11px] text-ink-muted font-mono">${formatMoney(item.amount, itemCur)}</div>`
                    : ''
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
    if (window.TravelVouchers && typeof window.TravelVouchers.render === 'function') {
      window.TravelVouchers.render();
    }
  }

  // ==================== MODAL: SPOT ADD / EDIT ====================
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

    if (spot) {
      document.getElementById('spot-modal-title').textContent = '編輯行程景點';
      document.getElementById('spot-edit-id').value = spot.id;
      daySelect.value = Math.min(Number(spot.day) || 1, totalDays);
      document.getElementById('spot-time').value = spot.time || '09:30';
      document.getElementById('spot-name').value = spot.name || '';
      document.getElementById('spot-category').value = spot.category || '景點';
      document.getElementById('spot-location').value = spot.location || '';
      document.getElementById('spot-notes').value = spot.notes || '';
    } else {
      document.getElementById('spot-modal-title').textContent = '新增行程景點';
      document.getElementById('spot-edit-id').value = '';
      daySelect.value = uiState.activeDay;
      document.getElementById('spot-time').value = '10:00';
      document.getElementById('spot-name').value = '';
      document.getElementById('spot-category').value = '景點';
      document.getElementById('spot-location').value = '';
      document.getElementById('spot-notes').value = '';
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

  // ==================== MODAL: TRIP CREATE / EDIT & DELETE ====================
  function setTripModalColor(colorKey) {
    const validColor = TRIP_COVER_COLORS[colorKey] ? colorKey : 'sage';
    const hiddenInput = document.getElementById('trip-modal-color');
    if (hiddenInput) hiddenInput.value = validColor;
    document.querySelectorAll('#trip-color-picker [data-trip-color]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.tripColor === validColor);
    });
  }

  function openTripModal(mode = 'create') {
    const modal = document.getElementById('trip-modal');
    if (!modal) return;
    const isEdit = mode === 'edit';
    document.getElementById('trip-modal-mode').value = isEdit ? 'edit' : 'create';
    document.getElementById('trip-modal-title').textContent = isEdit ? '編輯旅程資訊' : '新增旅程';
    document.getElementById('btn-submit-trip-modal').textContent = isEdit ? '儲存變更' : '建立旅程';

    if (isEdit) {
      const trip = getActiveTrip();
      document.getElementById('trip-modal-name').value = trip.title || '';
      document.getElementById('trip-modal-start').value = trip.startDate || formatDateInput(new Date());
      document.getElementById('trip-modal-end').value = trip.endDate || trip.startDate || formatDateInput(new Date());
      document.getElementById('trip-modal-tag').value = trip.tag || '';
      setTripModalColor(trip.coverColor || 'sage');
    } else {
      const today = new Date();
      const endObj = new Date(today);
      endObj.setDate(endObj.getDate() + 3);
      document.getElementById('trip-modal-name').value = '';
      document.getElementById('trip-modal-start').value = formatDateInput(today);
      document.getElementById('trip-modal-end').value = formatDateInput(endObj);
      document.getElementById('trip-modal-tag').value = '';
      setTripModalColor('sage');
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => document.getElementById('trip-modal-name').focus(), 50);
  }

  function closeTripModal() {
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

  // ==================== TAB SWITCHING ====================
  function switchMainTab(tabName) {
    uiState.mainTab = tabName;
    const managerView = document.getElementById('view-manager');
    const journalView = document.getElementById('view-journal');
    const managerBtn = document.getElementById('tab-btn-manager');
    const journalBtn = document.getElementById('tab-btn-journal');

    if (tabName === 'manager') {
      managerView.classList.remove('hidden');
      journalView.classList.add('hidden');
      managerBtn.classList.add('bg-cream-50', 'text-ink', 'shadow-xs');
      managerBtn.classList.remove('text-ink-muted');
      journalBtn.classList.remove('bg-cream-50', 'text-ink', 'shadow-xs');
      journalBtn.classList.add('text-ink-muted');
    } else {
      managerView.classList.add('hidden');
      journalView.classList.remove('hidden');
      journalBtn.classList.add('bg-cream-50', 'text-ink', 'shadow-xs');
      journalBtn.classList.remove('text-ink-muted');
      managerBtn.classList.remove('bg-cream-50', 'text-ink', 'shadow-xs');
      managerBtn.classList.add('text-ink-muted');
      renderJournalPreview();
    }
  }

  function switchSubTab(subTabName) {
    uiState.subTab = subTabName;
    document.querySelectorAll('.sub-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.subTab === subTabName);
    });
    document.querySelectorAll('.sub-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `panel-${subTabName}`);
    });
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
    document.getElementById('btn-delete-trip')?.addEventListener('click', openDeleteTripModal);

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

    document.getElementById('trip-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const mode = document.getElementById('trip-modal-mode').value;
      const title = document.getElementById('trip-modal-name').value.trim();
      const startDate = document.getElementById('trip-modal-start').value;
      const endDate = document.getElementById('trip-modal-end').value;
      const tag = document.getElementById('trip-modal-tag').value.trim();
      const coverColor = document.getElementById('trip-modal-color').value || 'sage';

      if (!title) return;
      if (endDate < startDate) {
        showToast('結束日期不能早於出發日期', 'error');
        return;
      }

      if (mode === 'edit') {
        const trip = getActiveTrip();
        trip.title = title;
        trip.startDate = startDate;
        trip.endDate = endDate;
        trip.tag = tag;
        trip.coverColor = TRIP_COVER_COLORS[coverColor] ? coverColor : 'sage';
        saveState();
        renderAll();
        closeTripModal();
        showToast('已更新旅程資訊', 'success');
      } else {
        const newTrip = createBlankTrip({
          title,
          startDate,
          endDate,
          tag,
          coverColor,
        });
        store.trips.push(newTrip);
        switchActiveTrip(newTrip.id);
        closeTripModal();
        showToast(`已建立並切換至新旅程「${newTrip.title}」！`, 'success');
      }
    });

    // Delete Trip Confirmation Modal
    document.getElementById('btn-cancel-delete-trip')?.addEventListener('click', closeDeleteTripModal);
    document.getElementById('delete-trip-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'delete-trip-modal') closeDeleteTripModal();
    });

    document.getElementById('btn-confirm-delete-trip')?.addEventListener('click', () => {
      const active = getActiveTrip();
      const deletedTitle = active.title || '未命名旅程';
      store.trips = store.trips.filter((t) => t.id !== active.id);

      if (store.trips.length === 0) {
        const fresh = createBlankTrip({ title: '我的新旅程' });
        store.trips.push(fresh);
      }

      closeDeleteTripModal();
      switchActiveTrip(store.trips[0].id);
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

    // Itinerary: Day tabs & Spot Actions (Event Delegation)
    document.getElementById('day-tabs-container').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-day-tab]');
      if (!btn) return;
      uiState.activeDay = Number(btn.dataset.dayTab);
      renderItinerary();
    });

    document.getElementById('btn-optimize-route')?.addEventListener('click', optimizeActiveDayRoute);
    document.getElementById('btn-open-spot-modal').addEventListener('click', () => openSpotModal());
    document.getElementById('btn-close-spot-modal').addEventListener('click', closeSpotModal);
    document.getElementById('btn-cancel-spot-modal').addEventListener('click', closeSpotModal);

    document.getElementById('spot-modal').addEventListener('click', (e) => {
      if (e.target.id === 'spot-modal') closeSpotModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSpotModal();
        closeTripModal();
        closeDeleteTripModal();
      }
    });

    document.getElementById('spot-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const editId = document.getElementById('spot-edit-id').value;
      const spotData = {
        day: Number(document.getElementById('spot-day').value) || 1,
        time: document.getElementById('spot-time').value,
        name: document.getElementById('spot-name').value.trim(),
        category: document.getElementById('spot-category').value,
        location: document.getElementById('spot-location').value.trim(),
        notes: document.getElementById('spot-notes').value.trim(),
      };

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
      closeSpotModal();
    });

    document.getElementById('itinerary-day-vouchers-bar')?.addEventListener('click', async (e) => {
      const jumpBtn = e.target.closest('[data-jump-vouchers]');
      if (jumpBtn) {
        switchSubTab('vouchers');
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

    document.getElementById('itinerary-timeline').addEventListener('click', (e) => {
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
    const validCategories = Object.keys(SPOT_CATEGORIES);
    const category = validCategories.includes(spotData.category) ? spotData.category : '景點';

    const newSpot = {
      id: uid('spot'),
      day,
      time: spotData.time || '10:00',
      name: String(spotData.name || '').trim(),
      category,
      location: String(spotData.location || '').trim(),
      notes: String(spotData.notes || '').trim(),
    };

    if (typeof spotData.lat === 'number' && Number.isFinite(spotData.lat) && typeof spotData.lon === 'number' && Number.isFinite(spotData.lon)) {
      newSpot.lat = spotData.lat;
      newSpot.lon = spotData.lon;
    }

    if (!newSpot.name) return null;
    trip.itinerary.push(newSpot);
    uiState.activeDay = day;
    saveState();
    renderAll();
    return newSpot;
  }

  function importSpotsBatch(spotsArray, options = {}) {
    if (!Array.isArray(spotsArray) || spotsArray.length === 0) return 0;
    const trip = getActiveTrip();
    const validCategories = Object.keys(SPOT_CATEGORIES);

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

      const spot = {
        id: uid('spot'),
        day,
        time,
        name,
        category: validCategories.includes(raw?.category) ? raw.category : '景點',
        location: String(raw?.location || '').trim(),
        notes: String(raw?.notes || '').trim(),
      };

      if (typeof raw?.lat === 'number' && Number.isFinite(raw.lat) && typeof raw?.lon === 'number' && Number.isFinite(raw.lon)) {
        spot.lat = raw.lat;
        spot.lon = raw.lon;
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
      uiState.activeDay = 1;
      saveState();
      renderAll();
    }

    return addedCount;
  }

  // Expose shared bridge for journal.js, advisor.js & vouchers.js (returns currently active trip)
  window.TravelApp = {
    getState: () => getActiveTrip(),
    getStore: () => store,
    getActiveDay: () => uiState.activeDay,
    getSortedDaySpots,
    addSpotToItinerary,
    importSpotsBatch,
    buildDualMapButtonsHtml,
    saveState,
    getTripDays,
    getDateForDay,
    formatCurrency,
    escapeHtml,
    showToast,
    uid,
  };

  // ==================== INIT ====================
  function init() {
    const trip = getActiveTrip();
    document.getElementById('expense-date').value = trip.startDate || formatDateInput(new Date());
    bindEvents();
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
