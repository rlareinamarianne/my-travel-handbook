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
  const ROUTE_CACHE_KEY = 'voyage_route_cache_v4';
  const ROUTE_CACHE_MAX_ITEMS = 160;
  const ROUTE_CACHE_TTL_MS = 7 * 24 * 3600 * 1000;

  // P1-1: On-Demand Batch Travel Matrix (L1 LRU Cache + L2 OSRM Table API + L3 Haversine + Circuit Breaker)
  const ONLINE_ROUTING_PREF_KEY = 'travel_handbook_online_routing';
  const MATRIX_CACHE_KEY = 'voyage_travel_matrix_cache_v1';
  const MATRIX_CACHE_MAX_ITEMS = 500;
  const MATRIX_CACHE_TTL_MS = 7 * 24 * 3600 * 1000;
  const MATRIX_TIMEOUT_MS = 3500;
  const CIRCUIT_BREAKER_THRESHOLD = 2;
  const CIRCUIT_BREAKER_COOLDOWN_MS = 10 * 60 * 1000;

  let consecutiveMatrixFailures = 0;
  let matrixCircuitOpenUntil = 0;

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
  function loadScriptOnce(id, src, timeoutMs = 10000, options = {}) {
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
      if (options.integrity) script.integrity = options.integrity;
      if (options.crossOrigin) script.crossOrigin = options.crossOrigin;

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

  function loadStylesheetOnce(id, href, options = {}) {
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
      if (options.integrity) link.integrity = options.integrity;
      if (options.crossOrigin) link.crossOrigin = options.crossOrigin;
      link.onload = () => resolve(true);
      link.onerror = () => {
        styleLoadPromises.delete(id);
        link.remove();
        resolve(false);
      };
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
  let routeStoreMem = null;
  let activeRouteRequests = 0;
  const MAX_CONCURRENT_ROUTES = 2;
  const routeQueue = [];

  function loadRouteStoreMem() {
    if (routeStoreMem && typeof routeStoreMem === 'object') return routeStoreMem;
    try {
      const raw = localStorage.getItem(ROUTE_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      routeStoreMem = parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      routeStoreMem = {};
    }
    return routeStoreMem;
  }

  function makeRouteCacheKey(engineName, fromWgs84, toWgs84, mode) {
    return `${engineName}|${mode}|${Number(fromWgs84.lat).toFixed(4)},${Number(fromWgs84.lon).toFixed(4)}->${Number(toWgs84.lat).toFixed(4)},${Number(toWgs84.lon).toFixed(4)}`;
  }

  function readRouteCache(key) {
    const now = Date.now();
    const memHit = memRouteCache.get(key);
    if (memHit && now - memHit.ts < ROUTE_CACHE_TTL_MS) return memHit.value;

    const store = loadRouteStoreMem();
    const hit = store[key];
    if (hit && now - hit.ts < ROUTE_CACHE_TTL_MS) {
      memRouteCache.set(key, hit);
      return hit.value;
    }
    return null;
  }

  function writeRouteCache(key, value) {
    const entry = { ts: Date.now(), value };
    memRouteCache.set(key, entry);
    try {
      const store = loadRouteStoreMem();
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
    const roadFactor = mode === 'walking' ? 1.2 : 1.28;
    const approxMeters = meters * roadFactor;
    // 大眾運輸降級估算（地鐵為主、公車為補充）：
    // 長距離（>=10km，如機場線／地鐵快線）採 42 km/h；市區中程（>=2km，優先地鐵）採 26 km/h；短程接駁採 18 km/h
    const transitSpeedMps = meters >= 10000 ? 42 / 3.6 : meters >= 2000 ? 26 / 3.6 : 18 / 3.6;
    const speedMap = {
      walking: 1.25, // ~4.5 km/h
      driving: 8.5, // ~30.6 km/h
      transit: transitSpeedMps,
    };
    const speed = speedMap[mode] || speedMap.walking;
    const durationSeconds = Math.max(120, Math.round(approxMeters / speed));
    const displayNote = note && !note.includes('估算') ? `${note}（估算）` : note || '估算';
    const transitSubType =
      mode === 'transit' ? (meters >= 2000 ? 'subway' : 'bus') : undefined;
    return {
      distanceMeters: Math.round(approxMeters),
      durationSeconds,
      polylineWgs84: [
        { lat: Number(fromWgs84.lat), lon: Number(fromWgs84.lon) },
        { lat: Number(toWgs84.lat), lon: Number(toWgs84.lon) },
      ],
      mode,
      transitSubType,
      estimated: true,
      source: 'haversine',
      note: displayNote,
    };
  }

  function getCachedRoute(fromWgs84, toWgs84, mode = 'walking', trip = null) {
    if (!fromWgs84 || !toWgs84) return null;
    const resolved = resolveEffectiveEngine(trip);
    const engineName = activeEngineName || resolved.engineName;
    const cacheKey = makeRouteCacheKey(engineName, fromWgs84, toWgs84, mode);
    const hit = readRouteCache(cacheKey);
    return hit ? { ...hit, fromCache: true } : null;
  }

  async function planRoute(fromWgs84, toWgs84, mode = 'walking', trip = null, options = {}) {
    const resolved = resolveEffectiveEngine(trip);
    const engineName = activeEngineName || resolved.engineName;
    const cacheKey = makeRouteCacheKey(engineName, fromWgs84, toWgs84, mode);

    const cached = readRouteCache(cacheKey);
    if (cached) return { ...cached, fromCache: true };

    // 地圖尚未展開時：除非呼叫端明確要求 allowHeadless（例如點擊「更新落地至入住鏈」或「校準時間」需要精準高德路線），否則不主動注入 SDK
    const allowHeadless = Boolean(options?.allowHeadless);
    if (!allowHeadless && (!activeEngineInstance || !activeEngineName)) {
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
        return runner.planRoute(fromWgs84, toWgs84, mode, trip);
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

  // ==================== P1-1: ON-DEMAND BATCH TRAVEL MATRIX (3-TIER CACHE & CIRCUIT BREAKER) ====================
  function isOnlineRoutingEnabled() {
    try {
      const val = localStorage.getItem(ONLINE_ROUTING_PREF_KEY);
      if (val === null) return true; // 預設開啟，但嚴格按需觸發（絕不背景偷跑）
      return val !== 'false' && val !== '0';
    } catch {
      return true;
    }
  }

  function setOnlineRoutingEnabled(enabled) {
    try {
      localStorage.setItem(ONLINE_ROUTING_PREF_KEY, enabled ? 'true' : 'false');
    } catch {
      // ignore storage quota
    }
    return Boolean(enabled);
  }

  function isRoutingCircuitOpen() {
    return Date.now() < matrixCircuitOpenUntil;
  }

  function recordRoutingSuccess() {
    consecutiveMatrixFailures = 0;
    matrixCircuitOpenUntil = 0;
  }

  function recordRoutingFailure() {
    consecutiveMatrixFailures += 1;
    if (consecutiveMatrixFailures >= CIRCUIT_BREAKER_THRESHOLD) {
      matrixCircuitOpenUntil = Date.now() + CIRCUIT_BREAKER_COOLDOWN_MS;
    }
  }

  function getRoutingEngineStatus() {
    return {
      onlineEnabled: isOnlineRoutingEnabled(),
      circuitOpen: isRoutingCircuitOpen(),
      consecutiveFailures: consecutiveMatrixFailures,
      cooldownRemainingSec: isRoutingCircuitOpen()
        ? Math.max(0, Math.ceil((matrixCircuitOpenUntil - Date.now()) / 1000))
        : 0,
    };
  }

  function makeMatrixPairCacheKey(mode, from, to) {
    const fLat = Number(from.lat).toFixed(3);
    const fLon = Number(from.lon).toFixed(3);
    const tLat = Number(to.lat).toFixed(3);
    const tLon = Number(to.lon).toFixed(3);
    return `${mode}|${fLat},${fLon}|${tLat},${tLon}`;
  }

  function loadMatrixCacheMap() {
    try {
      const raw = localStorage.getItem(MATRIX_CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveMatrixCacheMap(cacheObj) {
    try {
      const now = Date.now();
      const entries = Object.entries(cacheObj).filter(
        ([, v]) => v && Number.isFinite(v.ts) && now - v.ts < MATRIX_CACHE_TTL_MS
      );
      entries.sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0));
      const trimmed = Object.fromEntries(entries.slice(0, MATRIX_CACHE_MAX_ITEMS));
      localStorage.setItem(MATRIX_CACHE_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore localStorage quota errors
    }
  }

  function clearMatrixPairCache() {
    try {
      localStorage.removeItem(MATRIX_CACHE_KEY);
    } catch {
      // ignore
    }
  }

  function estimateMatrixPairHaversine(from, to, mode = 'driving') {
    const meters = window.TravelGeo
      ? window.TravelGeo.haversineMeters(from.lat, from.lon, to.lat, to.lon)
      : 0;
    const distanceKm = Math.round((meters / 1000) * 100) / 100;
    const speedKmhMap = {
      driving: 24,
      transit: 18,
      walking: 4.5,
    };
    const speedKmh = speedKmhMap[mode] || speedKmhMap.driving;
    const roadFactor = mode === 'walking' ? 1.25 : 1.35;
    const durationMins = Math.max(5, Math.round(((distanceKm * roadFactor) / speedKmh) * 60));
    return {
      durationMins,
      distanceKm,
      source: 'haversine',
    };
  }

  async function fetchOsrmTableMatrix(coordList, mode = 'driving') {
    if (!Array.isArray(coordList) || coordList.length < 2) return null;
    // 公共 router.project-osrm.org 僅支援 driving，步行不應發送 foot 請求避免誤觸斷路器
    if (mode === 'walking') return null;
    const profile = 'driving';
    const coordsParam = coordList
      .map((c) => `${Number(c.lon).toFixed(5)},${Number(c.lat).toFixed(5)}`)
      .join(';');
    const url = `https://router.project-osrm.org/table/v1/${profile}/${coordsParam}?annotations=duration,distance`;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), MATRIX_TIMEOUT_MS) : null;
    try {
      const resp = await fetch(url, {
        method: 'GET',
        signal: controller ? controller.signal : undefined,
      });
      if (!resp.ok) {
        throw new Error(`OSRM HTTP ${resp.status}`);
      }
      const data = await resp.json();
      if (!data || data.code !== 'Ok' || !Array.isArray(data.durations)) {
        throw new Error('OSRM Table payload invalid');
      }
      recordRoutingSuccess();
      return {
        durations: data.durations,
        distances: Array.isArray(data.distances) ? data.distances : null,
      };
    } catch (err) {
      recordRoutingFailure();
      console.warn('[TravelMapCore] OSRM Table API 失敗，自動降級離線估算：', err?.message || err);
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * 統一按需批量車程引擎（僅傳送匿名經緯度，不傳景點名稱）：
   * L1 本機 7 天 LRU 快取 -> L2 OSRM Table 單次批量 API (3.5s timeout + 斷路器) -> L3 Haversine 離線降級
   */
  function collectMatrixPairSpecs(validSpots, safeMode, fullMatrix = false) {
    const specs = [];
    if (fullMatrix) {
      const capped = validSpots.slice(0, 20);
      for (let i = 0; i < capped.length; i++) {
        for (let j = 0; j < capped.length; j++) {
          if (i === j) continue;
          const from = capped[i];
          const to = capped[j];
          specs.push({
            from,
            to,
            pairId: `${from.id}->${to.id}`,
            cKey: makeMatrixPairCacheKey(safeMode, from, to),
          });
        }
      }
      return specs;
    }
    for (let i = 0; i < validSpots.length - 1; i++) {
      const from = validSpots[i];
      const to = validSpots[i + 1];
      specs.push({
        from,
        to,
        pairId: `${from.id}->${to.id}`,
        cKey: makeMatrixPairCacheKey(safeMode, from, to),
      });
    }
    return specs;
  }

  function getCachedTravelMatrixSync(spots, mode = 'driving', options = {}) {
    const safeMode = ['driving', 'transit', 'walking'].includes(mode) ? mode : 'driving';
    const fullMatrix = Boolean(options?.fullMatrix);
    const validSpots = (Array.isArray(spots) ? spots : []).filter(
      (s) =>
        s &&
        s.id &&
        Number.isFinite(Number(s.lat)) &&
        Number.isFinite(Number(s.lon)) &&
        Math.abs(Number(s.lat)) <= 90 &&
        Math.abs(Number(s.lon)) <= 180 &&
        !(Number(s.lat) === 0 && Number(s.lon) === 0)
    );
    const pairs = new Map();
    let cacheHits = 0;
    let missingCount = 0;
    if (validSpots.length < 2) {
      return { pairs, stats: { cacheHits, missingCount, totalPairs: 0, onlineEnabled: isOnlineRoutingEnabled() } };
    }
    const cacheMap = loadMatrixCacheMap();
    const now = Date.now();
    const specs = collectMatrixPairSpecs(validSpots, safeMode, fullMatrix);
    for (const spec of specs) {
      const cached = cacheMap[spec.cKey];
      if (cached && now - (cached.ts || 0) < MATRIX_CACHE_TTL_MS && Number.isFinite(cached.durationMins)) {
        pairs.set(spec.pairId, {
          durationMins: cached.durationMins,
          distanceKm: cached.distanceKm,
          source: 'cache',
        });
        cacheHits++;
      } else {
        missingCount++;
      }
    }
    return {
      pairs,
      stats: {
        cacheHits,
        missingCount,
        totalPairs: specs.length,
        onlineEnabled: isOnlineRoutingEnabled(),
        circuitOpen: isRoutingCircuitOpen(),
      },
    };
  }

  async function getTravelMatrix(spots, mode = 'driving', options = {}) {
    const safeMode = ['driving', 'transit', 'walking'].includes(mode) ? mode : 'driving';
    const fullMatrix = Boolean(options?.fullMatrix);
    const validSpots = (Array.isArray(spots) ? spots : []).filter(
      (s) =>
        s &&
        s.id &&
        Number.isFinite(Number(s.lat)) &&
        Number.isFinite(Number(s.lon)) &&
        Math.abs(Number(s.lat)) <= 90 &&
        Math.abs(Number(s.lon)) <= 180 &&
        !(Number(s.lat) === 0 && Number(s.lon) === 0)
    );

    const pairs = new Map();
    const stats = {
      cacheHits: 0,
      onlineHits: 0,
      haversineFallbacks: 0,
      onlineEnabled: isOnlineRoutingEnabled(),
      circuitOpen: isRoutingCircuitOpen(),
      fullMatrix,
    };

    if (validSpots.length < 2) return { pairs, stats };

    const cacheMap = loadMatrixCacheMap();
    const now = Date.now();
    let cacheDirty = false;
    const missingPairs = [];
    const specs = collectMatrixPairSpecs(validSpots, safeMode, fullMatrix);

    // 1. 先查 L1 本機 7 天快取（依 fullMatrix 決定查相鄰對或完整 N×N 起迄對）
    for (const spec of specs) {
      const cached = cacheMap[spec.cKey];
      if (cached && now - (cached.ts || 0) < MATRIX_CACHE_TTL_MS && Number.isFinite(cached.durationMins)) {
        pairs.set(spec.pairId, {
          durationMins: cached.durationMins,
          distanceKm: cached.distanceKm,
          source: 'cache',
        });
        stats.cacheHits++;
      } else {
        missingPairs.push(spec);
      }
    }

    // 2. 若有未命中且允許線上實測、在線且斷路器未開啟 -> 單次 OSRM Table 批量查詢
    //    公共 OSRM 僅支援 driving（transit 以 driving * 1.25 估算）；walking 直接降級 L3 Haversine 避免無效請求
    const isNavigatorOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    if (
      missingPairs.length > 0 &&
      safeMode !== 'walking' &&
      stats.onlineEnabled &&
      isNavigatorOnline &&
      !stats.circuitOpen
    ) {
      const batchSpots = validSpots.slice(0, fullMatrix ? 20 : 25);
      const spotIndexMap = new Map(batchSpots.map((s, idx) => [s.id, idx]));
      const table = await fetchOsrmTableMatrix(batchSpots, safeMode);
      stats.circuitOpen = isRoutingCircuitOpen();

      if (table) {
        const transitFactor = safeMode === 'transit' ? 1.25 : 1.0;
        for (const item of missingPairs) {
          const iFrom = spotIndexMap.get(item.from.id);
          const iTo = spotIndexMap.get(item.to.id);
          if (iFrom !== undefined && iTo !== undefined) {
            const rawSec = table.durations?.[iFrom]?.[iTo];
            const rawMeters = table.distances?.[iFrom]?.[iTo];
            if (Number.isFinite(rawSec) && rawSec >= 0) {
              const durationMins = Math.max(5, Math.round((rawSec * transitFactor) / 60));
              const distanceKm = Number.isFinite(rawMeters)
                ? Math.round((rawMeters / 1000) * 100) / 100
                : estimateMatrixPairHaversine(item.from, item.to, safeMode).distanceKm;
              const entry = { durationMins, distanceKm, source: 'osrm' };
              pairs.set(item.pairId, entry);
              cacheMap[item.cKey] = { durationMins, distanceKm, ts: now };
              cacheDirty = true;
              stats.onlineHits++;
            }
          }
        }
      }
    }

    if (cacheDirty) saveMatrixCacheMap(cacheMap);

    // 3. 任何未命中的路段自動無感降級為 L3 Haversine 離線估算
    for (const item of missingPairs) {
      if (!pairs.has(item.pairId)) {
        pairs.set(item.pairId, estimateMatrixPairHaversine(item.from, item.to, safeMode));
        stats.haversineFallbacks++;
      }
    }

    return { pairs, stats };
  }


  // ==================== SHARED NOMINATIM GEOCODER (CACHE + TIMEOUT + 1s THROTTLE) ====================
  const nominatimCache = new Map();
  const nominatimInFlight = new Map();
  const NOMINATIM_CACHE_MAX = 200;
  let nominatimQueueTail = Promise.resolve();
  let lastNominatimCallTs = 0;

  function sleepMsLocal(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function geocodeNominatim(query, options = {}) {
    const cleaned = String(query || '').trim();
    if (!cleaned) return null;

    const cacheKey = cleaned.toLowerCase();
    if (nominatimCache.has(cacheKey)) {
      return nominatimCache.get(cacheKey);
    }
    if (nominatimInFlight.has(cacheKey)) {
      return nominatimInFlight.get(cacheKey);
    }

    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 7000;
    const minIntervalMs = Number(options.minIntervalMs) >= 0 ? Number(options.minIntervalMs) : 1050;

    const runTask = async () => {
      const waitMs = Math.max(0, minIntervalMs - (Date.now() - lastNominatimCallTs));
      if (waitMs > 0) await sleepMsLocal(waitMs);
      lastNominatimCallTs = Date.now();

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=zh-TW,zh,en&q=${encodeURIComponent(cleaned)}`;
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller ? controller.signal : undefined,
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (!Array.isArray(data) || data.length === 0) {
          return null;
        }
        const lat = Number(data[0].lat);
        const lon = Number(data[0].lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        const hit = {
          lat,
          lon,
          displayName: data[0].display_name || cleaned,
          source: 'osm',
        };
        if (nominatimCache.size >= NOMINATIM_CACHE_MAX) {
          const oldestKey = nominatimCache.keys().next().value;
          if (oldestKey !== undefined) nominatimCache.delete(oldestKey);
        }
        nominatimCache.set(cacheKey, hit);
        return hit;
      } catch {
        return null;
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    const queued = nominatimQueueTail.then(runTask, runTask);
    nominatimQueueTail = queued.then(
      () => undefined,
      () => undefined
    );
    nominatimInFlight.set(cacheKey, queued);
    try {
      return await queued;
    } finally {
      nominatimInFlight.delete(cacheKey);
    }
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
    getCachedRoute,
    geocode,
    geocodeNominatim,
    estimateHaversineRoute,
    isOnlineRoutingEnabled,
    setOnlineRoutingEnabled,
    getTravelMatrix,
    getCachedTravelMatrixSync,
    getRoutingEngineStatus,
    isRoutingCircuitOpen,
    recordRoutingSuccess,
    recordRoutingFailure,
    clearMatrixPairCache,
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