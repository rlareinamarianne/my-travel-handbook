(() => {
  'use strict';

  /**
   * map-ui.js — 階段 6：自動判定、降級提示、地圖面板狀態機與時間軸雙向連動
   *
   * 嚴格遵守三條鐵律：
   * 1. UI 層只傳 WGS-84、只接 WGS-84，絕不直接呼叫 wgs84ToGcj02 / gcj02ToWgs84，
   *    亦絕不直接接觸 AMap 或 L 物件（一律經由 window.TravelMapCore）。
   * 2. fitBounds 與當日／全程切換前嚴格過濾有效座標，零點／單點安全退化不報錯。
   * 3. 狀態機清晰：預設收合（記憶於同旅程內）、切換旅程必 destroyActiveMap() 並重置收合、
   *    Key 填寫或清空皆銷毀舊實例重新解析引擎。
   */

  const EXPANDED_STORAGE_KEY = 'voyage_map_expanded_trips_v1';
  const TRAVEL_MODE_KEY = 'voyage_map_travel_mode_v1';

  const TRAVEL_MODE_META = {
    walking: { icon: '🚶', label: '步行' },
    cycling: { icon: '🚲', label: '騎行' },
    driving: { icon: '🚗', label: '駕車' },
    transit: { icon: '🚇', label: '大眾運輸' },
  };

  let mapExpanded = true;
  let mapScope = 'day'; // 'day' | 'all'
  let travelMode = loadTravelMode(); // 'walking' | 'cycling' | 'driving' | 'transit'
  let activeSpotId = null;
  let amapGuideDismissed = false;
  let syncToken = 0;
  let legToken = 0;

  function isExplorePanelVisible() {
    const explorePanel = document.getElementById('panel-explore');
    const managerView = document.getElementById('view-manager');
    if (!explorePanel || explorePanel.classList.contains('hidden')) return false;
    if (managerView && managerView.classList.contains('hidden')) return false;
    return true;
  }

  function app() {
    return window.TravelApp;
  }

  function core() {
    return window.TravelMapCore;
  }

  function hasValidWgs84(spot) {
    return (
      spot &&
      typeof spot.lat === 'number' &&
      typeof spot.lon === 'number' &&
      Number.isFinite(spot.lat) &&
      Number.isFinite(spot.lon)
    );
  }

  // ==================== PERSISTENT UI PREFERENCES ====================
  function loadTravelMode() {
    try {
      const m = localStorage.getItem(TRAVEL_MODE_KEY);
      return TRAVEL_MODE_META[m] ? m : 'walking';
    } catch {
      return 'walking';
    }
  }

  function saveTravelMode(mode) {
    travelMode = TRAVEL_MODE_META[mode] ? mode : 'walking';
    try {
      localStorage.setItem(TRAVEL_MODE_KEY, travelMode);
    } catch {}
  }

  function readTripExpandedPref(tripId) {
    try {
      const raw = localStorage.getItem(EXPANDED_STORAGE_KEY);
      const map = raw ? JSON.parse(raw) : {};
      return Boolean(map[tripId]);
    } catch {
      return false;
    }
  }

  function writeTripExpandedPref(tripId, expanded) {
    if (!tripId) return;
    try {
      const raw = localStorage.getItem(EXPANDED_STORAGE_KEY);
      const map = raw ? JSON.parse(raw) : {};
      map[tripId] = Boolean(expanded);
      localStorage.setItem(EXPANDED_STORAGE_KEY, JSON.stringify(map));
    } catch {}
  }

  // ==================== SPOTS COLLECTION (WGS-84 ONLY) ====================
  function getSpotsForCurrentScope() {
    const trip = app().getState();
    if (!trip) return [];

    if (mapScope === 'all') {
      const totalDays = app().getTripDays();
      const all = [];
      for (let d = 1; d <= totalDays; d++) {
        const daySpots = app().getSortedDaySpots(d);
        daySpots.forEach((s, idx) => {
          all.push({ ...s, _mapBadge: `D${d}` });
        });
      }
      return all;
    }

    const activeDay = app().getActiveDay();
    return app()
      .getSortedDaySpots(activeDay)
      .map((s, idx) => ({ ...s, _mapBadge: String(idx + 1) }));
  }

  // ==================== SUMMARY, BADGES & CONTROLS UI ====================
  function updateHeaderAndSummary() {
    if (!app() || !core()) return;
    const trip = app().getState();
    const activeDay = app().getActiveDay();
    const daySpots = app().getSortedDaySpots(activeDay);
    const dayValidCount = daySpots.filter(hasValidWgs84).length;

    // Collapsed lightweight summary (always visible even when map is collapsed)
    const summaryEl = document.getElementById('map-collapsed-summary');
    if (summaryEl) {
      if (mapScope === 'all') {
        const totalSpots = (trip.itinerary || []).length;
        const totalValid = (trip.itinerary || []).filter(hasValidWgs84).length;
        summaryEl.textContent = `全程共 ${totalSpots} 個景點，其中 ${totalValid} 個有座標`;
      } else {
        summaryEl.textContent = `本日共 ${daySpots.length} 個景點，其中 ${dayValidCount} 個有座標`;
      }
    }

    // Engine status pill
    const resolved = core().resolveEffectiveEngine(trip);
    const manualPref = core().getManualOverride();
    const pillEl = document.getElementById('map-engine-status-pill');
    if (pillEl) {
      const activeName = core().getActiveEngineName() || resolved.engineName;
      const engineLabel = activeName === 'amap' ? '高德地圖' : 'OSM 免費地圖';
      const prefix = manualPref === 'auto' ? '自動 · ' : '手動 · ';
      pillEl.textContent = `${prefix}${engineLabel}`;
    }

    // Mild dismissible Mainland China guidance when no AMap BYO Key is set
    const guideBanner = document.getElementById('map-amap-guide-banner');
    if (guideBanner) {
      const shouldShowGuide = resolved.isMainlandTrip && !core().hasAmapKey() && !amapGuideDismissed;
      guideBanner.classList.toggle('hidden', !shouldShowGuide);
    }

    // Toggle button state
    const toggleBtn = document.getElementById('btn-toggle-route-map');
    const toggleLabel = document.getElementById('btn-toggle-route-map-label');
    const bodyEl = document.getElementById('route-map-body');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(mapExpanded));
    if (toggleLabel) toggleLabel.textContent = mapExpanded ? '收合路線地圖 ▴' : '🗺️ 展開路線地圖';
    if (bodyEl) bodyEl.classList.toggle('hidden', !mapExpanded);

    // Scope buttons
    document.querySelectorAll('#map-scope-toggle [data-map-scope]').forEach((btn) => {
      const isAct = btn.dataset.mapScope === mapScope;
      btn.className = isAct
        ? 'px-2.5 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors'
        : 'px-2.5 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors';
    });

    // Travel mode buttons
    document.querySelectorAll('#map-travel-mode-group [data-travel-mode]').forEach((btn) => {
      const isAct = btn.dataset.travelMode === travelMode;
      btn.className = isAct
        ? 'px-2.5 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors'
        : 'px-2.5 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors';
    });

    // Quick engine override buttons
    document.querySelectorAll('#map-engine-override-group [data-engine-pref]').forEach((btn) => {
      const isAct = btn.dataset.enginePref === manualPref;
      btn.className = isAct
        ? 'px-2.5 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors'
        : 'px-2.5 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors';
    });
  }

  function showMapStatusBanner(message) {
    const el = document.getElementById('map-status-banner');
    if (!el) return;
    if (message) {
      el.textContent = message;
      el.classList.remove('hidden');
    } else {
      el.textContent = '';
      el.classList.add('hidden');
    }
  }

  // ==================== TIMELINE <-> MAP BIDIRECTIONAL SYNC ====================
  let highlightRafId = null;
  let highlightClearTimer = null;

  function highlightTimelineCard(spotId) {
    if (highlightClearTimer) {
      clearTimeout(highlightClearTimer);
      highlightClearTimer = null;
    }
    document.querySelectorAll('.spot-card-highlighted').forEach((el) => {
      el.classList.remove('spot-card-highlighted');
    });
    const card = document.querySelector(`[data-spot-card="${spotId}"]`);
    if (!card) return;
    card.classList.add('spot-card-highlighted');
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    highlightClearTimer = setTimeout(() => {
      card.classList.remove('spot-card-highlighted');
      highlightClearTimer = null;
    }, 2600);
  }

  function handleMarkerClick(spotId) {
    activeSpotId = spotId;
    const trip = app().getState();
    const spot = (trip.itinerary || []).find((s) => s.id === spotId);
    if (!spot) return;

    if (highlightRafId) {
      cancelAnimationFrame(highlightRafId);
      highlightRafId = null;
    }

    // 地圖位於獨立「探索」分頁，點擊標記後自動切回「每日行程時間軸」並高亮對應卡片
    if (typeof app().switchSubTab === 'function') {
      app().switchSubTab('itinerary');
    }
    const needSwitchDay = Number(spot.day) !== app().getActiveDay() && typeof app().setActiveDay === 'function';
    if (needSwitchDay) {
      app().setActiveDay(Number(spot.day));
    }
    highlightRafId = requestAnimationFrame(() => {
      highlightRafId = requestAnimationFrame(() => {
        highlightRafId = null;
        highlightTimelineCard(spotId);
      });
    });
  }

  async function focusSpotOnMap(spotId) {
    activeSpotId = spotId;
    const trip = app().getState();
    if (typeof app().switchSubTab === 'function') {
      app().switchSubTab('explore');
    }
    mapExpanded = true;
    writeTripExpandedPref(trip.id, true);
    updateHeaderAndSummary();

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await syncMapView();
    const inst = core().getActiveInstance();
    inst?.invalidateSize?.();
    inst?.focusSpot?.(spotId);
    document.getElementById('route-map-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ==================== MOUNT, RENDER MARKERS & DRAW ROUTES (WGS-84) ====================
  async function syncMapView() {
    if (!mapExpanded || !isExplorePanelVisible() || !app() || !core()) return;
    const canvas = document.getElementById('route-map-canvas');
    if (!canvas) return;

    const myToken = ++syncToken;
    const trip = app().getState();
    const allScopeSpots = getSpotsForCurrentScope();
    const validSpots = allScopeSpots.filter(hasValidWgs84);

    if (validSpots.length === 0) {
      core().destroyActiveMap();
      showMapStatusBanner('目前檢視範圍內尚無含座標的景點（標示「無座標」的景點會自動排除於地圖外）。');
      canvas.innerHTML =
        '<div class="h-full flex items-center justify-center text-xs text-ink-muted px-4 text-center">請由左側「地點靈感探索」加入含座標景點，或切至行程頁點擊「🧭 自動排順路」補齊座標後即可檢視路線。</div>';
      updateHeaderAndSummary();
      return;
    }

    try {
      const centerWgs84 = { lat: validSpots[0].lat, lon: validSpots[0].lon };
      const { instance, resolved } = await core().mountMap(canvas, trip, { centerWgs84, zoom: 13 });
      if (myToken !== syncToken) return;

      // 確保由隱藏分頁切入時容器尺寸重算正確，防止灰屏或中心偏移
      instance.invalidateSize?.();

      showMapStatusBanner(resolved?.reason || '');
      updateHeaderAndSummary();

      const debugGeo = window.TravelGeo ? window.TravelGeo.isDebugEnabled() : false;
      instance.setMarkers(validSpots, {
        onMarkerClick: handleMarkerClick,
        activeSpotId,
        debugGeo,
      });

      instance.clearRoutes();

      // Safe fitBounds (never pass empty array)
      const coordsWgs84 = validSpots.map((s) => ({ lat: s.lat, lon: s.lon }));
      if (coordsWgs84.length > 0) {
        instance.fitBounds(coordsWgs84);
      }

      // Draw sequential leg routes via TravelMapCore.planRoute (cached + throttled + fallback)
      for (let i = 0; i < validSpots.length - 1; i++) {
        if (myToken !== syncToken) return;
        const fromWgs = { lat: validSpots[i].lat, lon: validSpots[i].lon };
        const toWgs = { lat: validSpots[i + 1].lat, lon: validSpots[i + 1].lon };
        const route = await core().planRoute(fromWgs, toWgs, travelMode, trip);
        if (myToken !== syncToken) return;
        if (route?.polylineWgs84?.length >= 2) {
          instance.drawRoute(route.polylineWgs84, {
            color: route.estimated ? '#889990' : '#6B8E78',
            weight: route.estimated ? 3 : 4,
            dashed: Boolean(route.estimated),
          });
        }
      }
      // 地圖已掛載並將各段路線寫入快取後，順手刷新時間軸銜接條（直接命中快取，零額外 API 請求）
      if (myToken === syncToken) {
        refreshTimelineLegs();
      }
    } catch (err) {
      if (myToken !== syncToken) return;
      core().destroyActiveMap();
      showMapStatusBanner(err.message || '地圖載入失敗，已降級為純列表模式。');
      canvas.innerHTML =
        '<div class="h-full flex items-center justify-center text-xs text-ink-muted px-4 text-center">目前無法載入地圖瓦片（可能處於離線狀態或金鑰失效），您仍可正常使用下方行程列表與直線距離估算。</div>';
    }
  }

  // ==================== TIMELINE LEG CONNECTORS AUTO-RECALCULATION ====================
  function formatLegResultText(route) {
    const modeInfo = TRAVEL_MODE_META[route.mode] || TRAVEL_MODE_META.walking;
    const km = Math.max(0.1, Math.round((route.distanceMeters / 1000) * 10) / 10).toFixed(1);
    const mins = Math.max(1, Math.round((route.durationSeconds || 60) / 60));
    const noteSuffix = route.note ? ` · ${route.note}` : '';
    return `${modeInfo.icon} ${modeInfo.label}約 ${mins} 分鐘（${km} 公里${noteSuffix}）`;
  }

  async function refreshTimelineLegs() {
    if (!app() || !core()) return;
    const legEls = Array.from(document.querySelectorAll('[data-leg-from-id][data-leg-to-id]'));
    if (legEls.length === 0) return;

    const myToken = ++legToken;
    const trip = app().getState();
    const spotsById = new Map((trip.itinerary || []).map((s) => [s.id, s]));

    await Promise.all(
      legEls.map(async (el) => {
        const fromSpot = spotsById.get(el.dataset.legFromId);
        const toSpot = spotsById.get(el.dataset.legToId);
        if (!hasValidWgs84(fromSpot) || !hasValidWgs84(toSpot)) return;

        const route = await core().planRoute(
          { lat: fromSpot.lat, lon: fromSpot.lon },
          { lat: toSpot.lat, lon: toSpot.lon },
          travelMode,
          trip
        );
        if (myToken !== legToken) return;
        const textSpan = el.querySelector('[data-leg-text]');
        if (textSpan && route) {
          textSpan.textContent = formatLegResultText(route);
        }
      })
    );
  }

  // ==================== MAP SETTINGS MODAL (BYO AMAP KEY + DEBUG) ====================
  function updateUsageDisplay() {
    const el = document.getElementById('amap-usage-display');
    if (!el || !core()) return;
    const u = core().getAmapUsage();
    const b = u.todayBuckets || { map: 0, route: 0, geocode: 0 };
    el.textContent = `今日粗估（${u.todayDate} UTC+8）：地圖 ${b.map} / 路線 ${b.route} / 編碼 ${b.geocode}（合計 ${u.todayCount}，累計 ${u.totalCount} 次）`;
  }

  function openMapSettingsModal() {
    const modal = document.getElementById('map-settings-modal');
    if (!modal || !core()) return;

    const cfg = core().getAmapConfig();
    document.getElementById('map-settings-engine-select').value = core().getManualOverride();
    const keyInput = document.getElementById('amap-key-input');
    const secInput = document.getElementById('amap-security-input');
    keyInput.value = cfg.key || '';
    keyInput.type = 'password';
    secInput.value = cfg.securityJsCode || '';
    secInput.type = 'password';

    const debugToggle = document.getElementById('toggle-geo-debug');
    if (debugToggle && window.TravelGeo) {
      debugToggle.checked = window.TravelGeo.isDebugEnabled();
    }

    updateUsageDisplay();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeMapSettingsModal() {
    const modal = document.getElementById('map-settings-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // ==================== PUBLIC REFRESH & LIFECYCLE ====================
  function refresh() {
    if (!app()) return;
    updateHeaderAndSummary();
    refreshTimelineLegs();
    if (mapExpanded && isExplorePanelVisible()) {
      syncMapView();
    }
  }

  // 切換至「🗺️ 地圖與靈感探索」子分頁時：預設直接展開地圖，並在可見版面完成後重算尺寸與視野
  function onExploreTabShown() {
    if (!app()) return;
    mapExpanded = true;
    updateHeaderAndSummary();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!isExplorePanelVisible()) return;
        const inst = core()?.getActiveInstance?.();
        inst?.invalidateSize?.();
        syncMapView();
      });
    });
  }

  // 切換旅程時強制銷毀地圖實例（若停留在探索頁，refresh 會自動以新旅程重建）
  function resetForTrip() {
    syncToken++;
    legToken++;
    core()?.destroyActiveMap();
    mapExpanded = true;
    mapScope = 'day';
    activeSpotId = null;
    amapGuideDismissed = false;
    showMapStatusBanner('');
    updateHeaderAndSummary();
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Expand / Collapse Route Map (lazy load SDK on first expand)
    document.getElementById('btn-toggle-route-map')?.addEventListener('click', () => {
      const trip = app().getState();
      mapExpanded = !mapExpanded;
      writeTripExpandedPref(trip.id, mapExpanded);
      updateHeaderAndSummary();
      if (mapExpanded) {
        syncMapView();
      } else {
        core().destroyActiveMap();
      }
    });

    // Scope Toggle (Day vs All)
    document.getElementById('map-scope-toggle')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-map-scope]');
      if (!btn) return;
      mapScope = btn.dataset.mapScope === 'all' ? 'all' : 'day';
      updateHeaderAndSummary();
      if (mapExpanded) syncMapView();
    });

    // Travel Mode Toggle (Walking / Cycling / Driving / Transit)
    document.getElementById('map-travel-mode-group')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-travel-mode]');
      if (!btn) return;
      saveTravelMode(btn.dataset.travelMode);
      updateHeaderAndSummary();
      refreshTimelineLegs();
      if (mapExpanded) syncMapView();
    });

    // Quick Engine Override (Auto / OSM / AMap)
    document.getElementById('map-engine-override-group')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-engine-pref]');
      if (!btn) return;
      const pref = btn.dataset.enginePref;
      if (pref === 'amap' && !core().hasAmapKey()) {
        app().showToast('尚未設定高德 API Key，請先填入 BYO Key（目前自動降級為 OSM）', 'info');
        openMapSettingsModal();
        return;
      }
      core().setManualOverride(pref);
      core().destroyActiveMap();
      updateHeaderAndSummary();
      refreshTimelineLegs();
      if (mapExpanded) syncMapView();
    });

    // Mainland China gentle guide banner buttons
    document.getElementById('btn-guide-open-map-settings')?.addEventListener('click', openMapSettingsModal);
    document.getElementById('btn-dismiss-amap-guide')?.addEventListener('click', () => {
      amapGuideDismissed = true;
      updateHeaderAndSummary();
    });

    // Map Settings Modal
    document.getElementById('btn-open-map-settings')?.addEventListener('click', openMapSettingsModal);
    document.getElementById('btn-close-map-settings')?.addEventListener('click', closeMapSettingsModal);
    document.getElementById('btn-cancel-map-settings')?.addEventListener('click', closeMapSettingsModal);
    document.getElementById('map-settings-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'map-settings-modal') closeMapSettingsModal();
    });

    // Password visibility toggles inside Map Settings Modal
    document.querySelectorAll('#map-settings-modal [data-toggle-pwd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.togglePwd);
        if (!input) return;
        const isPwd = input.type === 'password';
        input.type = isPwd ? 'text' : 'password';
        btn.textContent = isPwd ? '隱藏' : '顯示';
      });
    });

    // One-click Clear AMap Key -> destroy active instance & immediately fall back to OSM
    document.getElementById('btn-clear-amap-key')?.addEventListener('click', () => {
      core().clearAmapConfig();
      document.getElementById('amap-key-input').value = '';
      document.getElementById('amap-security-input').value = '';
      core().destroyActiveMap();
      updateUsageDisplay();
      updateHeaderAndSummary();
      refreshTimelineLegs();
      if (mapExpanded) syncMapView();
      app().showToast('已清除高德 Key，地圖將自動使用 OSM 免費引擎', 'info');
    });

    // Save Map Settings
    document.getElementById('map-settings-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const prevKey = core().getAmapConfig().key;
      const enginePref = document.getElementById('map-settings-engine-select').value;
      const key = document.getElementById('amap-key-input').value.trim();
      const securityJsCode = document.getElementById('amap-security-input').value.trim();
      const debugGeo = Boolean(document.getElementById('toggle-geo-debug')?.checked);

      core().setManualOverride(enginePref);
      core().saveAmapConfig({ key, securityJsCode });
      window.TravelGeo?.setDebugEnabled(debugGeo);
      core().destroyActiveMap();

      closeMapSettingsModal();
      updateHeaderAndSummary();
      refreshTimelineLegs();
      if (mapExpanded) syncMapView();

      if (prevKey && key && prevKey !== key && typeof window.AMap !== 'undefined') {
        app().showToast('已儲存新高德 Key（因 SDK 單例已載入，建議重新整理頁面讓新 Key 生效）', 'info');
      } else {
        app().showToast('已儲存地圖引擎設定', 'success');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMapSettingsModal();
    });
  }

  window.TravelMapUI = {
    refresh,
    resetForTrip,
    onExploreTabShown,
    focusSpotOnMap,
    refreshTimelineLegs,
  };

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    refresh();
  });
})();
