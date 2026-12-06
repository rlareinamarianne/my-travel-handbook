(() => {
  'use strict';

  /**
   * TravelMapCore — 地圖與路線規劃統一抽象層（階段 2）
   *
   * 核心規範：
   * 1. 業務層（app.js / map-ui.js）僅能透過本抽象層操作地圖與路線規劃，
   *    嚴禁直接 new AMap.Map(...) 或 L.map(...)。
   * 2. 提供引擎單例註冊（registerEngine）、手動覆蓋切換（auto / osm / amap）、
   *    自動境內／境外判定與降級鏈（amap -> osm -> haversine/list）。
   * 3. 統一管理外部 SDK 單例腳本注入（loadScriptOnce / loadStylesheetOnce），
   *    確保切換旅程或切換引擎時絕不重複注入高德／Leaflet SDK，並於切換時銷毀舊實例防洩漏。
   * 4. 提供共用路線快取（記憶體 + localStorage）與並發節流佇列。
   */

  const ENGINE_PREF_KEY = 'voyage_map_engine_pref_v1';
  const AMAP_CONFIG_KEY = 'voyage_amap_byo_config_v1';
  const AMAP_USAGE_KEY = 'voyage_amap_usage_stats_v1';
  const ROUTE_CACHE_KEY = 'voyage_route_cache_v1';
  const ROUTE_CACHE_MAX_ITEMS = 160;
  const ROUTE_CACHE_TTL_MS = 7 * 24 * 3600 * 1000;

  // 僅匹配明確指向中國大陸的詞彙，不納入泛用「中國／China」，避免港澳台行程因國家欄填「中國」被誤判為高德
  const MAINLAND_NAME_RE =
    /中國內地|中国内地|中國大陸|中国大陆|大陸|大陆|廣州|广州|深圳|珠海|東莞|东莞|上海|北京|成都|重慶|重庆|西安|杭州|蘇州|苏州|南京|廈門|厦门|武漢|武汉|長沙|长沙|青島|青岛|桂林|麗江|丽江|三亞|三亚|哈爾濱|哈尔滨|橫琴|横琴/i;

  // 引擎註冊表：Map<engineName, engineFactory>
  const engineRegistry = new Map();
  // 單例 SDK 載入 Promise 池：確保同一個 SDK 腳本整個生命週期只注入一次
  const scriptLoadPromises = new Map();
  const styleLoadPromises = new Map();

  let activeEngineInstance = null;
  let activeEngineName = null;
  let activeContainerEl = null;

  // ==================== SINGLETON SCRIPT & CSS LOADER ====================
  function loadScriptOnce(id, src, timeoutMs = 10000) {
    if (scriptLoadPromises.has(id)) return scriptLoadPromises.get(id);

    const existing = document.getElementById(id);
    if (existing && existing.dataset.loaded === '1') {
      const resolved = Promise.resolve(true);
      scriptLoadPromises.set(id, resolved);
      return resolved;
    }

    const promise = new Promise((resolve, reject) => {
      const script = existing || document.createElement('script');
      script.id = id;
      script.src = src;
      script.async = true;

      const timer = setTimeout(() => {
        script.remove();
        scriptLoadPromises.delete(id);
        reject(new Error(`載入地圖 SDK 逾時（${id}）`));
      }, timeoutMs);

      script.onload = () => {
        clearTimeout(timer);
        script.dataset.loaded = '1';
        resolve(true);
      };
      script.onerror = () => {
        clearTimeout(timer);
        script.remove();
        scriptLoadPromises.delete(id);
        reject(new Error(`無法載入地圖 SDK（${id}），請檢查網路或金鑰設定`));
      };

      if (!existing) document.head.appendChild(script);
    });

    scriptLoadPromises.set(id, promise);
    return promise;
  }

  function loadStylesheetOnce(id, href) {
    if (styleLoadPromises.has(id)) return styleLoadPromises.get(id);
    if (document.getElementById(id)) {
      const resolved = Promise.resolve(true);
      styleLoadPromises.set(id, resolved);
      return resolved;
    }
    const promise = new Promise((resolve) => {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = () => resolve(true);
      link.onerror = () => resolve(false);
      document.head.appendChild(link);
    });
    styleLoadPromises.set(id, promise);
    return promise;
  }

  // ==================== AMAP BYO KEY & USAGE STORAGE ====================
  function getAmapConfig() {
    try {
      const raw = localStorage.getItem(AMAP_CONFIG_KEY);
      if (!raw) return { key: '', securityJsCode: '' };
      const parsed = JSON.parse(raw);
      return {
        key: String(parsed?.key || '').trim(),
        securityJsCode: String(parsed?.securityJsCode || '').trim(),
      };
    } catch {
      return { key: '', securityJsCode: '' };
    }
  }

  function saveAmapConfig({ key, securityJsCode }) {
    const cleaned = {
      key: String(key || '').trim(),
      securityJsCode: String(securityJsCode || '').trim(),
    };
    try {
      if (!cleaned.key && !cleaned.securityJsCode) {
        localStorage.removeItem(AMAP_CONFIG_KEY);
      } else {
        localStorage.setItem(AMAP_CONFIG_KEY, JSON.stringify(cleaned));
      }
    } catch {}
    return cleaned;
  }

  function clearAmapConfig() {
    try {
      localStorage.removeItem(AMAP_CONFIG_KEY);
    } catch {}
  }

  function hasAmapKey() {
    const cfg = getAmapConfig();
    return Boolean(cfg.key);
  }

  // 與高德計費日對齊：固定以北京時間（UTC+8, Asia/Shanghai）計算當日 YYYY-MM-DD，避免跨時區旅遊時提前或延遲歸零
  function getTodayKey() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
    } catch {
      const utc8 = new Date(Date.now() + 8 * 3600 * 1000);
      const y = utc8.getUTCFullYear();
      const m = String(utc8.getUTCMonth() + 1).padStart(2, '0');
      const d = String(utc8.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  function getAmapUsage() {
    const today = getTodayKey();
    const emptyBuckets = { map: 0, route: 0, geocode: 0 };
    try {
      const raw = localStorage.getItem(AMAP_USAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const isSameDay = parsed.todayDate === today;
      const todayBuckets = isSameDay && parsed.todayBuckets ? { ...emptyBuckets, ...parsed.todayBuckets } : { ...emptyBuckets };
      const todayCount = isSameDay ? Number(parsed.todayCount) || 0 : 0;
      return {
        todayDate: today,
        todayCount,
        todayBuckets,
        totalCount: Number(parsed.totalCount) || 0,
      };
    } catch {
      return { todayDate: today, todayCount: 0, todayBuckets: emptyBuckets, totalCount: 0 };
    }
  }

  function recordAmapUsage(category = 'route') {
    const current = getAmapUsage();
    const bucketKey = ['map', 'route', 'geocode'].includes(category) ? category : 'route';
    const nextBuckets = {
      ...current.todayBuckets,
      [bucketKey]: (current.todayBuckets[bucketKey] || 0) + 1,
    };
    const next = {
      todayDate: current.todayDate,
      todayCount: current.todayCount + 1,
      todayBuckets: nextBuckets,
      totalCount: current.totalCount + 1,
    };
    try {
      localStorage.setItem(AMAP_USAGE_KEY, JSON.stringify(next));
    } catch {}
    return next;
  }

  // ==================== ENGINE REGISTRY & PREFERENCE ====================
  function registerEngine(name, factory) {
    if (!name || typeof factory !== 'function') return;
    engineRegistry.set(String(name), factory);
  }

  function getRegisteredEngines() {
    return Array.from(engineRegistry.keys());
  }

  function getManualOverride() {
    try {
      const pref = localStorage.getItem(ENGINE_PREF_KEY);
      return ['auto', 'osm', 'amap'].includes(pref) ? pref : 'auto';
    } catch {
      return 'auto';
    }
  }

  function setManualOverride(pref) {
    const valid = ['auto', 'osm', 'amap'].includes(pref) ? pref : 'auto';
    try {
      localStorage.setItem(ENGINE_PREF_KEY, valid);
    } catch {}
    return valid;
  }

  /**
   * 依行程國家／城市或景點座標自動判定建議引擎：
   * 大陸境內 → amap；港澳台與海外 → osm
   * 規則：若行程已有座標點，一律以境內座標佔比（> 50%）為準（isInChinaMainland 已排除港澳台與朝鮮半島）；
   * 若尚無座標點，僅在明確命中大陸名稱詞彙（不含泛用「中國／China」）時才建議 amap。
   */
  function detectRecommendedEngine(trip) {
    if (!trip) return { recommended: 'osm', isMainlandTrip: false };
    const country = String(trip.country || '');
    const city = String(trip.destinationCity || '');
    const title = String(trip.title || '');

    const coords =
      window.TravelGeo && Array.isArray(trip.itinerary)
        ? trip.itinerary.filter(
            (s) =>
              typeof s.lat === 'number' &&
              typeof s.lon === 'number' &&
              Number.isFinite(s.lat) &&
              Number.isFinite(s.lon)
          )
        : [];

    if (coords.length > 0) {
      const mainlandHits = coords.filter((s) => window.TravelGeo.isInChinaMainland(s.lat, s.lon)).length;
      if (mainlandHits / coords.length > 0.5) {
        return { recommended: 'amap', isMainlandTrip: true };
      }
      return { recommended: 'osm', isMainlandTrip: false };
    }

    if (MAINLAND_NAME_RE.test(country) || MAINLAND_NAME_RE.test(city) || MAINLAND_NAME_RE.test(title)) {
      return { recommended: 'amap', isMainlandTrip: true };
    }

    return { recommended: 'osm', isMainlandTrip: false };
  }

  /**
   * 決定實際啟用引擎與降級資訊（嚴格遵循：高德 → OSM → 列表）
   */
  function resolveEffectiveEngine(trip) {
    const manual = getManualOverride();
    const { recommended, isMainlandTrip } = detectRecommendedEngine(trip);
    const desired = manual === 'auto' ? recommended : manual;

    if (desired === 'amap') {
      if (!engineRegistry.has('amap')) {
        return {
          engineName: 'osm',
          desired: 'amap',
          isMainlandTrip,
          degradedFrom: 'amap',
          missingAmapKey: false,
          reason: '高德引擎模組尚未載入，已自動降級為 OSM 地圖。',
        };
      }
      if (!hasAmapKey()) {
        return {
          engineName: 'osm',
          desired: 'amap',
          isMainlandTrip,
          degradedFrom: 'amap',
          missingAmapKey: true,
          reason: '偵測到中國大陸行程但尚未設定高德 API Key，已自動降級使用 OSM 免費地圖。',
        };
      }
      return {
        engineName: 'amap',
        desired: 'amap',
        isMainlandTrip,
        degradedFrom: null,
        missingAmapKey: false,
        reason: '',
      };
    }

    return {
      engineName: 'osm',
      desired: 'osm',
      isMainlandTrip,
      degradedFrom: null,
      missingAmapKey: isMainlandTrip && !hasAmapKey(),
      reason: '',
    };
  }

  // ==================== ACTIVE MAP INSTANCE LIFECYCLE ====================
  function destroyActiveMap() {
    if (activeEngineInstance) {
      try {
        activeEngineInstance.destroy?.();
      } catch (err) {
        console.warn('[TravelMapCore] 銷毀舊地圖實例時發生警告：', err);
      }
    }
    activeEngineInstance = null;
    activeEngineName = null;
    if (activeContainerEl) {
      activeContainerEl.innerHTML = '';
      activeContainerEl = null;
    }
  }

  async function mountMap(containerEl, trip, options = {}) {
    if (!containerEl) throw new Error('找不到地圖掛載容器');
    const resolved = resolveEffectiveEngine(trip);
    let targetName = options.forceEngine || resolved.engineName;

    // 若同一容器且已掛載相同引擎，直接複用實例不重複初始化
    if (activeEngineInstance && activeEngineName === targetName && activeContainerEl === containerEl) {
      return { instance: activeEngineInstance, engineName: targetName, resolved };
    }

    // 切換引擎或容器前，必先徹底銷毀舊實例防止 WebGL/DOM 洩漏
    destroyActiveMap();

    const tryMount = async (name) => {
      const factory = engineRegistry.get(name);
      if (!factory) throw new Error(`地圖引擎「${name}」尚未註冊`);
      const inst = factory();
      await inst.init(containerEl, options);
      activeEngineInstance = inst;
      activeEngineName = name;
      activeContainerEl = containerEl;
      return inst;
    };

    try {
      const instance = await tryMount(targetName);
      return { instance, engineName: targetName, resolved, fallbackError: '' };
    } catch (err) {
      console.warn(`[TravelMapCore] 引擎 ${targetName} 初始化失敗：`, err);
      // 完整降級鏈：高德失敗 → 自動降級至 OSM
      if (targetName === 'amap' && engineRegistry.has('osm')) {
        destroyActiveMap();
        try {
          const osmInst = await tryMount('osm');
          return {
            instance: osmInst,
            engineName: 'osm',
            resolved: {
              ...resolved,
              engineName: 'osm',
              degradedFrom: 'amap',
              reason: `高德地圖載入失敗（${err.message || '請檢查 Key 與網域白名單'}），已自動降級為 OSM 地圖。`,
            },
            fallbackError: err.message || '高德載入失敗',
          };
        } catch (osmErr) {
          throw new Error(`高德與 OSM 地圖皆無法載入（${osmErr.message}），已降級為純列表模式。`);
        }
      }
      throw new Error(`地圖載入失敗（${err.message || '可能處於離線狀態'}），已降級為純列表模式。`);
    }
  }

  function getActiveInstance() {
    return activeEngineInstance;
  }

  function getActiveEngineName() {
    return activeEngineName;
  }

  // ==================== ROUTE CACHE, THROTTLING & HAVERSINE FALLBACK ====================
  const memRouteCache = new Map();
  let activeRouteRequests = 0;
  const MAX_CONCURRENT_ROUTES = 2;
  const routeQueue = [];

  function makeRouteCacheKey(engineName, fromWgs84, toWgs84, mode) {
    return `${engineName}|${mode}|${Number(fromWgs84.lat).toFixed(4)},${Number(fromWgs84.lon).toFixed(4)}->${Number(toWgs84.lat).toFixed(4)},${Number(toWgs84.lon).toFixed(4)}`;
  }

  function readRouteCache(key) {
    const now = Date.now();
    const memHit = memRouteCache.get(key);
    if (memHit && now - memHit.ts < ROUTE_CACHE_TTL_MS) return memHit.value;

    try {
      const raw = localStorage.getItem(ROUTE_CACHE_KEY);
      if (!raw) return null;
      const store = JSON.parse(raw);
      const hit = store[key];
      if (hit && now - hit.ts < ROUTE_CACHE_TTL_MS) {
        memRouteCache.set(key, hit);
        return hit.value;
      }
    } catch {}
    return null;
  }

  function writeRouteCache(key, value) {
    const entry = { ts: Date.now(), value };
    memRouteCache.set(key, entry);
    try {
      const raw = localStorage.getItem(ROUTE_CACHE_KEY);
      const store = raw ? JSON.parse(raw) : {};
      store[key] = entry;
      const keys = Object.keys(store);
      if (keys.length > ROUTE_CACHE_MAX_ITEMS) {
        keys
          .sort((a, b) => (store[a]?.ts || 0) - (store[b]?.ts || 0))
          .slice(0, keys.length - ROUTE_CACHE_MAX_ITEMS)
          .forEach((k) => delete store[k]);
      }
      try {
        localStorage.setItem(ROUTE_CACHE_KEY, JSON.stringify(store));
      } catch {
        // 遇 QuotaExceeded：淘汰最舊一半快取後重試一次
        const sortedKeys = Object.keys(store).sort((a, b) => (store[a]?.ts || 0) - (store[b]?.ts || 0));
        sortedKeys.slice(0, Math.ceil(sortedKeys.length / 2)).forEach((k) => delete store[k]);
        localStorage.setItem(ROUTE_CACHE_KEY, JSON.stringify(store));
      }
    } catch {}
  }

  function enqueueThrottled(taskFn, maxQueueWaitMs = 12000) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let waitTimer = null;

      const finish = (fn, arg) => {
        if (settled) return;
        settled = true;
        if (waitTimer) clearTimeout(waitTimer);
        fn(arg);
      };

      const run = () => {
        if (settled) {
          const next = routeQueue.shift();
          if (next) next();
          return;
        }
        if (waitTimer) clearTimeout(waitTimer);
        activeRouteRequests++;
        Promise.resolve()
          .then(taskFn)
          .then((res) => finish(resolve, res), (err) => finish(reject, err))
          .finally(() => {
            activeRouteRequests--;
            const next = routeQueue.shift();
            if (next) next();
          });
      };

      if (activeRouteRequests < MAX_CONCURRENT_ROUTES) {
        run();
      } else {
        waitTimer = setTimeout(() => {
          finish(reject, new Error('路徑請求排隊逾時'));
        }, maxQueueWaitMs);
        routeQueue.push(run);
      }
    });
  }

  function estimateHaversineRoute(fromWgs84, toWgs84, mode = 'walking', note = '直線估算') {
    const meters = window.TravelGeo
      ? window.TravelGeo.haversineMeters(fromWgs84.lat, fromWgs84.lon, toWgs84.lat, toWgs84.lon)
      : 0;
    const speedMap = {
      walking: 1.25, // ~4.5 km/h
      cycling: 4.16, // ~15 km/h
      driving: 7.5, // ~27 km/h 都會區平均
      transit: 5.5, // ~20 km/h 含候車估算
    };
    const speed = speedMap[mode] || speedMap.walking;
    const durationSeconds = Math.max(120, Math.round(meters / speed));
    return {
      distanceMeters: Math.round(meters),
      durationSeconds,
      polylineWgs84: [
        { lat: Number(fromWgs84.lat), lon: Number(fromWgs84.lon) },
        { lat: Number(toWgs84.lat), lon: Number(toWgs84.lon) },
      ],
      mode,
      estimated: true,
      source: 'haversine',
      note,
    };
  }

  async function planRoute(fromWgs84, toWgs84, mode = 'walking', trip = null) {
    const resolved = resolveEffectiveEngine(trip);
    const engineName = activeEngineName || resolved.engineName;
    const cacheKey = makeRouteCacheKey(engineName, fromWgs84, toWgs84, mode);

    const cached = readRouteCache(cacheKey);
    if (cached) return { ...cached, fromCache: true };

    // 地圖尚未展開／未掛載時，嚴禁為銜接條主動實例化引擎或注入第三方 SDK，改回傳直線估算
    if (!activeEngineInstance || !activeEngineName) {
      return estimateHaversineRoute(fromWgs84, toWgs84, mode, '直線估算（展開地圖啟用精準路線）');
    }

    const factory = engineRegistry.get(engineName);
    if (!factory) {
      return estimateHaversineRoute(fromWgs84, toWgs84, mode, '直線估算');
    }

    try {
      const route = await enqueueThrottled(async () => {
        const runner = activeEngineName === engineName && activeEngineInstance ? activeEngineInstance : factory();
        if (typeof runner.planRoute !== 'function') {
          return estimateHaversineRoute(fromWgs84, toWgs84, mode, '直線估算');
        }
        return runner.planRoute(fromWgs84, toWgs84, mode);
      });

      if (route && Number.isFinite(route.distanceMeters)) {
        writeRouteCache(cacheKey, route);
        return route;
      }
    } catch (err) {
      console.warn(`[TravelMapCore] 路徑規劃 (${engineName}/${mode}) 失敗，降級直線估算：`, err);
    }

    return estimateHaversineRoute(fromWgs84, toWgs84, mode, '離線／逾時直線估算');
  }

  async function geocode(query, trip = null) {
    const resolved = resolveEffectiveEngine(trip);
    const engineName = activeEngineName || resolved.engineName;
    const factory = engineRegistry.get(engineName);
    if (factory) {
      try {
        const runner = activeEngineName === engineName && activeEngineInstance ? activeEngineInstance : factory();
        if (typeof runner.geocode === 'function') {
          const hit = await runner.geocode(query);
          if (hit) return hit;
        }
      } catch (err) {
        console.warn(`[TravelMapCore] 地理編碼 (${engineName}) 失敗：`, err);
      }
    }
    return null;
  }

  window.TravelMapCore = {
    registerEngine,
    getRegisteredEngines,
    getManualOverride,
    setManualOverride,
    detectRecommendedEngine,
    resolveEffectiveEngine,
    mountMap,
    destroyActiveMap,
    getActiveInstance,
    getActiveEngineName,
    planRoute,
    geocode,
    estimateHaversineRoute,
    loadScriptOnce,
    loadStylesheetOnce,
    getAmapConfig,
    saveAmapConfig,
    clearAmapConfig,
    hasAmapKey,
    getAmapUsage,
    recordAmapUsage,
  };
})();
