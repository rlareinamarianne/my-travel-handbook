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

  const TRAVEL_MODE_META = {
    walking: { icon: '🚶', label: '步行' },
    driving: { icon: '🚗', label: '駕車' },
    transit: { icon: '🚇', label: '大眾運輸' },
  };

  let mapExpanded = true;
  let mapScope = 'day'; // 'day' | 'all'
  let activeSpotId = null;
  let amapGuideDismissed = false;
  let syncToken = 0;
  let legToken = 0;
  let lastRouteTotals = null; // { scopeKey, distanceKm, durationMins, legCount }

  function isExplorePanelVisible() {
    const exploreView = document.getElementById('view-explore');
    if (!exploreView || exploreView.classList.contains('hidden')) return false;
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

  // ==================== FALLBACK TRAVEL MODE & NAVIGATION HELPERS ====================
  function getFallbackTravelMode() {
    const pref = app()?.getSchedulePrefs?.()?.travelMode;
    if (pref === 'walking' || pref === 'walk') return 'walking';
    if (pref === 'driving' || pref === 'drive') return 'driving';
    return 'transit';
  }

  function formatTotalDurationText(totalMins) {
    const mins = Math.max(0, Math.round(Number(totalMins) || 0));
    if (mins < 60) return `${mins} 分鐘`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h} 小時 ${m} 分鐘` : `${h} 小時`;
  }

  function buildSpotQuickNavUrl(spot) {
    if (!hasValidWgs84(spot)) return '';
    const lat = Number(spot.lat);
    const lon = Number(spot.lon);
    const preferAmap = Boolean(window.TravelGeo?.isInChinaMainland?.(lat, lon));
    if (preferAmap) {
      const gcj = window.TravelGeo?.wgs84ToGcj02 ? window.TravelGeo.wgs84ToGcj02(lat, lon) : { lat, lon };
      const name = encodeURIComponent(String(spot.name || '目的地').trim());
      return `https://uri.amap.com/navigation?to=${Number(gcj.lon).toFixed(6)},${Number(gcj.lat).toFixed(6)},${name}&mode=walk&src=travel-handbook&callnative=1`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}`;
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

  // ==================== SPOTS COLLECTION (WGS-84 ONLY; FLIGHTS EXCLUDED FROM GROUND NUMBERING) ====================
  function isFlightSpot(spot) {
    return Boolean(app()?.isFlightOrIntercitySpot?.(spot));
  }

  function isExcludedFromMap(spot) {
    if (!spot) return true;
    if (isFlightSpot(spot)) return true;
    if (typeof app()?.spotNeedsLocation === 'function' && !app().spotNeedsLocation(spot)) return true;
    return false;
  }

  function getSpotsForCurrentScope() {
    const trip = app().getState();
    if (!trip) return [];

    if (mapScope === 'all') {
      const totalDays = app().getTripDays();
      const all = [];
      for (let d = 1; d <= totalDays; d++) {
        const daySpots = app().getSortedDaySpots(d);
        daySpots.forEach((s) => {
          all.push({ ...s, _mapBadge: isFlightSpot(s) ? '✈️' : `D${d}` });
        });
      }
      return all;
    }

    const activeDay = app().getActiveDay();
    let groundIdx = 0;
    return app()
      .getSortedDaySpots(activeDay)
      .map((s) => {
        if (isExcludedFromMap(s)) return { ...s, _mapBadge: isFlightSpot(s) ? '✈️' : '📝' };
        groundIdx++;
        return { ...s, _mapBadge: String(groundIdx) };
      });
  }

  // ==================== SUMMARY, BADGES & CONTROLS UI ====================
  function updateHeaderAndSummary() {
    if (!app() || !core()) return;
    const trip = app().getState();
    const activeDay = app().getActiveDay();
    const daySpots = app().getSortedDaySpots(activeDay);
    const dayGroundSpots = daySpots.filter((s) => !isExcludedFromMap(s));
    const dayValidCount = dayGroundSpots.filter(hasValidWgs84).length;

    // Collapsed lightweight summary & conditional missing-coord rescue button (flights completely excluded)
    const summaryEl = document.getElementById('map-collapsed-summary');
    const geocodeBtn = document.getElementById('btn-geocode-missing-spots');
    const scopeSpots = mapScope === 'all' ? trip.itinerary || [] : daySpots;
    const scopeGroundSpots = scopeSpots.filter((s) => !isExcludedFromMap(s));
    const scopeValidCount = scopeGroundSpots.filter(hasValidWgs84).length;
    const missingCount = scopeGroundSpots.filter(
      (s) => !hasValidWgs84(s) && String(s?.name || '').trim()
    ).length;

    const scopeKey = `${trip.id || ''}:${mapScope}:${mapScope === 'day' ? activeDay : 'all'}`;
    if (summaryEl) {
      const totals = lastRouteTotals && lastRouteTotals.scopeKey === scopeKey && lastRouteTotals.legCount > 0 ? lastRouteTotals : null;
      const prefix = mapScope === 'all' ? `全程 · ${scopeGroundSpots.length} 站` : `Day ${activeDay} · ${dayGroundSpots.length} 站`;
      if (totals) {
        const kmStr = (Math.round(totals.distanceKm * 10) / 10).toFixed(1);
        const durStr = formatTotalDurationText(totals.durationMins);
        const missingNote = missingCount > 0 ? `（尚缺 ${missingCount} 座標）` : '';
        summaryEl.textContent = `${prefix} · 總移動約 ${kmStr} km · 預計通勤 ${durStr}${missingNote}`;
      } else if (mapScope === 'all') {
        summaryEl.textContent = `全程共 ${scopeGroundSpots.length} 站（${scopeValidCount} 個有座標）`;
      } else {
        summaryEl.textContent = `Day ${activeDay} 共 ${dayGroundSpots.length} 站（${dayValidCount} 個有座標）`;
      }
    }
    if (geocodeBtn && !isBatchGeocoding) {
      geocodeBtn.classList.toggle('hidden', missingCount === 0);
      geocodeBtn.classList.toggle('inline-flex', missingCount > 0);
      if (missingCount > 0) {
        geocodeBtn.textContent = `📍 補齊座標 (${missingCount})`;
      }
    }

    // Quick Day Switcher & Ordered Spot List
    renderMapDaySwitcher();
    renderMapSpotOrderList();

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
    const bodyEl = document.getElementById('route-map-body');
    if (bodyEl) bodyEl.classList.remove('hidden');

    // Scope buttons
    document.querySelectorAll('#map-scope-toggle [data-map-scope]').forEach((btn) => {
      const isAct = btn.dataset.mapScope === mapScope;
      btn.className = isAct
        ? 'min-h-[36px] px-2 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors'
        : 'min-h-[36px] px-2 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors';
    });

    // Quick engine override buttons
    document.querySelectorAll('#map-engine-override-group [data-engine-pref]').forEach((btn) => {
      const isAct = btn.dataset.enginePref === manualPref;
      btn.className = isAct
        ? 'min-h-[34px] px-2.5 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors whitespace-nowrap'
        : 'min-h-[34px] px-2.5 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap';
    });
  }

  function renderMapDaySwitcher() {
    const switcher = document.getElementById('map-day-switcher');
    if (!switcher || !app()) return;
    if (mapScope !== 'day') {
      switcher.classList.add('hidden');
      switcher.innerHTML = '';
      return;
    }

    const totalDays = Math.max(1, Number(app().getTripDays?.() || 1));
    const activeDay = Number(app().getActiveDay?.() || 1);
    const trip = app().getState();
    switcher.classList.remove('hidden');

    let html = '<span class="text-[11px] text-ink-light mr-0.5 shrink-0">切換天數：</span>';
    for (let d = 1; d <= totalDays; d++) {
      const isAct = d === activeDay;
      const count = (trip?.itinerary || []).filter((s) => Number(s.day) === d).length;
      html += `<button type="button" data-map-day="${d}" class="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium transition-colors ${
        isAct
          ? 'bg-forest-sage text-white shadow-xs'
          : 'bg-cream-100 hover:bg-forest-sage-soft text-ink-muted hover:text-forest-sage-dark border border-cream-300/80'
      }"><span>Day ${d}</span>${
        count > 0
          ? `<span class="text-[10px] px-1 rounded-full ${isAct ? 'bg-white/25 text-white' : 'bg-cream-200 text-ink-muted'}">${count}</span>`
          : ''
      }</button>`;
    }
    switcher.innerHTML = html;
  }

  function renderMapSpotOrderList() {
    const listEl = document.getElementById('map-spot-order-list');
    if (!listEl || !app()) return;
    const spots = getSpotsForCurrentScope();
    if (spots.length === 0) {
      listEl.innerHTML =
        '<div class="text-[11px] text-ink-light py-2 text-center">此範圍尚無行程景點</div>';
      return;
    }

    listEl.innerHTML = spots
      .map((s, idx) => {
        const isFlight = isFlightSpot(s);
        const hasCoord = !isFlight && hasValidWgs84(s);
        const badge = s._mapBadge || '•';
        const isAct = s.id === activeSpotId;
        const safeName = app().escapeHtml(s.name || '未命名景點');
        const safeTime = app().escapeHtml(s.time || '--:--');
        const transitHintHtml =
          idx < spots.length - 1 && app().hasTransitLeg?.(s)
            ? `<div class="pl-6 pr-2 py-0.5 text-[10px] text-forest-sage-dark/90 leading-snug truncate" title="${app().escapeHtml(
                app().formatTransitLegSummary(s.transitLeg, { compact: false, includeMinutes: true })
              )}">↳ ${app().escapeHtml(
                app().formatTransitLegSummary(s.transitLeg, { compact: true, includeMinutes: true })
              )}</div>`
            : '';
        if (isFlight) {
          return `
            <div class="w-full px-2 py-1.5 rounded-xl bg-cream-200/65 border border-cream-300/60 text-[11px] text-ink-muted flex items-center gap-1.5">
              <span class="w-5 h-5 rounded-full text-[10px] inline-flex items-center justify-center shrink-0 bg-cream-50">✈️</span>
              <span class="min-w-0 flex-1 truncate">${safeName}</span>
              <span class="text-[10px] text-ink-light shrink-0">空中航段</span>
            </div>
          `;
        }
        if (!hasCoord) {
          return `
            <button
              type="button"
              data-map-edit-spot="${app().escapeHtml(s.id)}"
              title="點此編輯景點並補填地址或座標"
              class="w-full text-left px-2 py-1.5 rounded-xl border border-dashed border-forest-ochre/45 bg-forest-ochre-soft/35 hover:bg-forest-ochre-soft/75 text-[11px] text-ink-muted hover:text-ink transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span class="w-5 h-5 rounded-full text-[10px] font-semibold inline-flex items-center justify-center shrink-0 bg-cream-200 text-ink-muted">${app().escapeHtml(badge)}</span>
              <span class="min-w-0 flex-1 truncate">${safeName}</span>
              <span class="text-[10px] font-medium text-forest-ochre-dark shrink-0 whitespace-nowrap">補座標 ✎</span>
            </button>
            ${transitHintHtml}
          `;
        }
        const navUrl = buildSpotQuickNavUrl(s);
        return `
          <div class="flex items-center gap-1">
            <button
              type="button"
              data-map-list-focus="${app().escapeHtml(s.id)}"
              class="min-w-0 flex-1 text-left px-2 py-1.5 rounded-xl border text-[11px] transition-colors flex items-center gap-1.5 cursor-pointer ${
                isAct
                  ? 'bg-forest-sage-soft border-forest-sage/40 text-ink font-semibold'
                  : 'bg-cream-50 hover:bg-forest-sage-soft/60 border-cream-300/75 text-ink'
              }"
            >
              <span class="w-5 h-5 rounded-full text-[10px] font-semibold inline-flex items-center justify-center shrink-0 bg-forest-sage text-white">${app().escapeHtml(badge)}</span>
              <span class="min-w-0 flex-1 truncate">${safeName}</span>
              <span class="font-mono text-[10px] text-ink-muted shrink-0">${safeTime}</span>
            </button>
            ${
              navUrl
                ? `<a href="${app().escapeHtml(navUrl)}" target="_blank" rel="noopener noreferrer" title="一鍵開啟外部地圖導航至「${safeName}」" aria-label="導航至 ${safeName}" class="w-7 h-7 rounded-lg bg-cream-50 hover:bg-forest-sage text-forest-sage-dark hover:text-white border border-cream-300/80 inline-flex items-center justify-center text-xs shrink-0 transition-colors">🧭</a>`
                : ''
            }
          </div>
          ${transitHintHtml}
        `;
      })
      .join('');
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

    // 地圖位於獨立一級「地圖與靈感探索」主分頁，點擊標記後自動切回「旅行管家 → 每日行程時間軸」並高亮對應卡片
    if (typeof app().switchMainTab === 'function') {
      app().switchMainTab('manager');
    }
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
    if (typeof app().switchMainTab === 'function') {
      app().switchMainTab('explore');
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
  async function syncMapView(options = {}) {
    if (!mapExpanded || !isExplorePanelVisible() || !app() || !core()) return;
    const canvas = document.getElementById('route-map-canvas');
    if (!canvas) return;

    const myToken = ++syncToken;
    const trip = app().getState();
    const allScopeSpots = getSpotsForCurrentScope();
    // 空中航班絕不作為地面地圖標記或 Polyline 節點（地面路線從「抵達機場」開始、至「出發機場」結束）
    const validSpots = allScopeSpots.filter((s) => !isExcludedFromMap(s) && hasValidWgs84(s) && !s.isPlanB);

    if (validSpots.length === 0) {
      lastRouteTotals = null;
      core().destroyActiveMap();
      // 避免同時顯示頂部粉紅橫幅與空畫布造成雙重空白占位，精簡為單一清爽空狀態
      showMapStatusBanner('');
      canvas.classList.add('map-canvas-empty');
      canvas.innerHTML =
        '<div class="h-full flex flex-col items-center justify-center gap-2 text-xs text-ink-muted px-6 text-center"><span class="text-xl opacity-70">🗺️</span><p class="font-medium text-ink">目前範圍尚無含座標的景點</p><p class="text-[11px] text-ink-light">可點上方「📍 補齊座標」自動定位，或回到行程頁新增／匯入景點</p></div>';
      updateHeaderAndSummary();
      return;
    }

    canvas.classList.remove('map-canvas-empty');
    if (!core().getActiveInstance()) {
      canvas.innerHTML = '';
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

      // Draw sequential leg routes via TravelMapCore.planRoute (skipping cross-city / flight legs)
      let totalDistanceKm = 0;
      let totalDurationMins = 0;
      let plannedLegCount = 0;
      for (let i = 0; i < validSpots.length - 1; i++) {
        if (myToken !== syncToken) return;
        const fromSpot = validSpots[i];
        const toSpot = validSpots[i + 1];
        if (app().shouldSkipIntracityLeg?.(fromSpot, toSpot)) continue;
        const fromWgs = { lat: fromSpot.lat, lon: fromSpot.lon };
        const toWgs = { lat: toSpot.lat, lon: toSpot.lon };
        const legMode = resolveEffectiveLegMode(fromSpot, toSpot);
        const route = await core().planRoute(fromWgs, toWgs, legMode, trip);
        if (myToken !== syncToken) return;
        if (route) {
          const customLeg = legMode === 'transit' ? fromSpot?.transitLeg : null;
          const customRideMins = customLeg && Number(customLeg.minutes) > 0 ? Math.round(Number(customLeg.minutes)) : 0;
          const customWalkMins =
            (customLeg && Number(customLeg.walkBeforeMinutes) > 0 ? Math.round(Number(customLeg.walkBeforeMinutes)) : 0) +
            (customLeg && Number(customLeg.walkAfterMinutes) > 0 ? Math.round(Number(customLeg.walkAfterMinutes)) : 0);
          const legMins = customRideMins
            ? customRideMins + customWalkMins
            : Math.max(1, Math.round((route.durationSeconds || 60) / 60)) + (legMode === 'transit' ? customWalkMins : 0);
          totalDistanceKm += (Number(route.distanceMeters) || 0) / 1000;
          totalDurationMins += legMins;
          plannedLegCount += 1;
        }
        if (Array.isArray(route?.segmentsWgs84) && route.segmentsWgs84.length > 0) {
          // 大眾運輸分段繪製：步行接駁段以虛線顯示，公交／地鐵段以實線顯示
          for (const seg of route.segmentsWgs84) {
            if (!Array.isArray(seg?.points) || seg.points.length < 2) continue;
            const isWalkSeg = seg.kind === 'walk';
            instance.drawRoute(seg.points, {
              color: isWalkSeg ? '#567561' : '#6B8E78',
              weight: isWalkSeg ? 3.5 : 4.5,
              dashed: isWalkSeg,
            });
          }
        } else if (route?.polylineWgs84?.length >= 2) {
          instance.drawRoute(route.polylineWgs84, {
            color: route.estimated ? '#889990' : '#6B8E78',
            weight: route.estimated ? 3 : 4,
            dashed: Boolean(route.estimated),
          });
        }
      }
      // 記錄當日／全程總移動距離與總通勤時間，並刷新標題摘要與時間軸銜接條
      if (myToken === syncToken) {
        const activeDay = Number(app().getActiveDay?.() || 1);
        const scopeKey = `${trip.id || ''}:${mapScope}:${mapScope === 'day' ? activeDay : 'all'}`;
        lastRouteTotals =
          plannedLegCount > 0
            ? { scopeKey, distanceKm: totalDistanceKm, durationMins: totalDurationMins, legCount: plannedLegCount }
            : null;
        updateHeaderAndSummary();
        refreshTimelineLegs({ cascadeTimeline: Boolean(options?.cascadeTimeline) });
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
  function mapLegModeToEngineMode(legMode) {
    if (legMode === 'walk' || legMode === 'walking') return 'walking';
    if (legMode === 'drive' || legMode === 'driving') return 'driving';
    if (legMode === 'transit') return 'transit';
    return null;
  }

  function resolveEffectiveLegMode(fromSpot, toSpot) {
    const explicit = mapLegModeToEngineMode(fromSpot?.legTransportMode);
    if (explicit) return explicit;
    if (typeof app()?.resolveLegTransportMode === 'function' && hasValidWgs84(fromSpot) && hasValidWgs84(toSpot)) {
      const km = window.TravelGeo
        ? window.TravelGeo.haversineMeters(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon) / 1000
        : 0;
      const appDefault = mapLegModeToEngineMode(app().resolveLegTransportMode(fromSpot, km));
      if (appDefault) return appDefault;
    }
    return getFallbackTravelMode();
  }

  function resolveLegDisplayMeta(route) {
    if (route?.mode === 'transit') {
      if (route.transitSubType === 'subway') return { icon: '🚇', label: '地鐵／軌道' };
      if (route.transitSubType === 'subway_bus') return { icon: '🚇', label: '地鐵＋公車' };
      if (route.transitSubType === 'bus') return { icon: '🚌', label: '公車' };
      if (route.transitSubType === 'walk') return { icon: '🚶', label: '步行' };
      return { icon: '🚇', label: '大眾運輸' };
    }
    return TRAVEL_MODE_META[route?.mode] || TRAVEL_MODE_META.walking;
  }

  function formatLegResultText(route) {
    const modeInfo = resolveLegDisplayMeta(route);
    const km = Math.max(0.1, Math.round((route.distanceMeters / 1000) * 10) / 10).toFixed(1);
    const mins = Math.max(1, Math.round((route.durationSeconds || 60) / 60));
    const noteSuffix = route.note ? ` · ${route.note}` : '';
    return `${modeInfo.icon} ${modeInfo.label}約 ${mins} 分鐘（${km} 公里${noteSuffix}）`;
  }

  async function refreshTimelineLegs(options = {}) {
    if (!app() || !core()) return;
    const legEls = Array.from(document.querySelectorAll('[data-leg-from-id][data-leg-to-id]'));
    if (legEls.length === 0) return;

    const myToken = ++legToken;
    const trip = app().getState();
    const spotsById = new Map((trip.itinerary || []).map((s) => [s.id, s]));
    const resolvedLegs = new Map();
    const allowHeadless = Boolean(options.allowHeadless);

    await Promise.all(
      legEls.map(async (el) => {
        const fromSpot = spotsById.get(el.dataset.legFromId);
        const toSpot = spotsById.get(el.dataset.legToId);
        if (!hasValidWgs84(fromSpot) || !hasValidWgs84(toSpot)) return;
        if (app().shouldSkipIntracityLeg?.(fromSpot, toSpot)) return;

        const legMode = resolveEffectiveLegMode(fromSpot, toSpot);
        const customLeg = legMode === 'transit' ? fromSpot?.transitLeg : null;
        const customRideMins =
          customLeg && Number(customLeg.minutes) > 0 ? Math.round(Number(customLeg.minutes)) : null;
        const customWalkMins =
          (customLeg && Number(customLeg.walkBeforeMinutes) > 0 ? Math.round(Number(customLeg.walkBeforeMinutes)) : 0) +
          (customLeg && Number(customLeg.walkAfterMinutes) > 0 ? Math.round(Number(customLeg.walkAfterMinutes)) : 0);

        if (customRideMins) {
          const totalCustomMins = customRideMins + customWalkMins;
          const textSpan = el.querySelector('[data-leg-text]');
          if (textSpan) {
            const extraBits = [];
            if (customLeg?.memo) extraBits.push(customLeg.memo);
            if (customLeg?.hasElevator) extraBits.push('🛗有電梯');
            if (customLeg?.fare) extraBits.push(`車資 ${Number(customLeg.fare).toLocaleString()}`);
            const suffix = extraBits.length > 0 ? ` ｜ ${extraBits.join(' · ')}` : '';
            textSpan.textContent =
              (customWalkMins > 0
                ? `🚇 地鐵／軌道約 ${totalCustomMins} 分鐘（乘車 ${customRideMins} 分＋步行 ${customWalkMins} 分）`
                : `🚇 地鐵／軌道約 ${totalCustomMins} 分鐘（自訂站點耗時）`) + suffix;
          }
          resolvedLegs.set(`${fromSpot.id}->${toSpot.id}`, {
            durationMins: totalCustomMins,
            distanceKm: 0,
            mode: 'transit',
            source: 'custom-transit',
            estimated: false,
          });
          return;
        }

        const route = await core().planRoute(
          { lat: fromSpot.lat, lon: fromSpot.lon },
          { lat: toSpot.lat, lon: toSpot.lon },
          legMode,
          trip,
          { allowHeadless }
        );
        if (myToken !== legToken) return;
        const textSpan = el.querySelector('[data-leg-text]');
        if (textSpan && route) {
          const baseMins = Math.max(1, Math.round((route.durationSeconds || 60) / 60));
          const totalMins = legMode === 'transit' && customWalkMins > 0 ? baseMins + customWalkMins : baseMins;
          if (legMode === 'transit' && customWalkMins > 0) {
            const modeInfo = resolveLegDisplayMeta(route);
            const km = Math.max(0.1, Math.round((route.distanceMeters / 1000) * 10) / 10).toFixed(1);
            textSpan.textContent = `${modeInfo.icon} ${modeInfo.label}約 ${totalMins} 分鐘（${km} 公里 · 含自訂步行 ${customWalkMins} 分）`;
          } else {
            textSpan.textContent = formatLegResultText(route);
          }
          resolvedLegs.set(`${fromSpot.id}->${toSpot.id}`, {
            durationMins: totalMins,
            distanceKm: Math.round(((route.distanceMeters || 0) / 1000) * 100) / 100,
            mode: legMode,
            source: route.source || 'route',
            estimated: Boolean(route.estimated),
          });
        }
      })
    );

    if (
      options.cascadeTimeline &&
      myToken === legToken &&
      (resolvedLegs.size > 0 || options.cascadeFromSpotId) &&
      typeof app().recalculateActiveDayWithLegs === 'function'
    ) {
      app().recalculateActiveDayWithLegs(resolvedLegs, {
        cascadeFromSpotId: options.cascadeFromSpotId || null,
        changedModeLabel: options.changedModeLabel || '',
      });
    }
    return resolvedLegs;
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

  let isBatchGeocoding = false;

  function sleepMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function nominatimGeocodeWgs84(query) {
    if (typeof core()?.geocodeNominatim === 'function') {
      return core().geocodeNominatim(query, { timeoutMs: 7000, minIntervalMs: 1050 });
    }
    const cleaned = String(query || '').trim();
    if (!cleaned) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=zh-TW,zh,en&q=${encodeURIComponent(cleaned)}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!res.ok) return null;
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) return null;
      const lat = Number(data[0].lat);
      const lon = Number(data[0].lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      return { lat, lon, source: 'osm' };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function cleanSpotNameForGeocode(rawName) {
    return String(rawName || '')
      .replace(
        /\s*(?:辦理入住|办理入住|辦理退房|办理退房|退房[／/]?寄放行李|入住[／/]?寄放行李|寄放行李|領取行李|领取行李|寄存行李|行李寄存|早茶時間|入住|退房|休息|check-?in|check-?out)\s*/gi,
        ' '
      )
      .replace(/\s+/g, ' ')
      .trim();
  }

  function buildSpotGeocodeQueries(spot, tripCity) {
    const city = String(tripCity || '').trim();
    const cleanName = cleanSpotNameForGeocode(spot?.name);
    const loc = String(spot?.location || '').trim();
    const queries = [];
    const pushUnique = (q) => {
      const trimmed = String(q || '').trim();
      if (trimmed && !queries.includes(trimmed)) queries.push(trimmed);
    };

    // 1. 優先「城市＋乾淨名稱＋地址」（去除退房／寄放行李等動作詞避免干擾搜尋）
    if (cleanName && loc) {
      const base = `${cleanName} ${loc}`;
      pushUnique(
        [city && !base.includes(city) ? city : '', cleanName, !cleanName.includes(loc) ? loc : '']
          .filter(Boolean)
          .join(' ')
      );
    }

    // 2. 接著嘗試「城市＋純地址」（避免連鎖酒店分店或相似地標抓錯行政區）
    if (loc) {
      pushUnique([city && !loc.includes(city) ? city : '', loc].filter(Boolean).join(' '));
    }

    // 3. 最後退回「城市＋乾淨名稱」
    if (cleanName) {
      pushUnique([city && !cleanName.includes(city) ? city : '', cleanName].filter(Boolean).join(' '));
    }

    return queries;
  }

  async function regeocodeSingleSpot(spotId) {
    if (!app() || !core() || !spotId) return false;
    const trip = app().getState();
    const spot = trip?.itinerary?.find((s) => s.id === spotId);
    if (!spot) return false;
    if (!navigator.onLine) {
      app().showToast('目前處於離線狀態，連線後可重新定位', 'info');
      return false;
    }

    const canUseAmap =
      core().resolveEngine(trip).isMainlandTrip &&
      core().hasAmapKey() &&
      typeof window.TravelMapAmap?.geocodeSpotToWgs84 === 'function';

    const queries = buildSpotGeocodeQueries(spot, trip.destinationCity);
    let hit = null;

    if (canUseAmap) {
      for (const q of queries) {
        try {
          hit = await window.TravelMapAmap.geocodeSpotToWgs84(
            q,
            trip.destinationCity || '',
            spot.location || ''
          );
        } catch {
          hit = null;
        }
        if (hit) break;
      }
    }

    if (!hit) {
      for (let i = 0; i < queries.length; i++) {
        if (i > 0) await sleepMs(1050);
        hit = await nominatimGeocodeWgs84(queries[i]);
        if (hit) break;
      }
    }

    if (hit && app().getState()?.id === trip.id) {
      spot.lat = hit.lat;
      spot.lon = hit.lon;
      app().saveState();
      app().renderTimeline();
      refresh();
      app().showToast(`已重新定位「${spot.name}」`, 'success');
      return true;
    }

    app().showToast(`暫時無法自動定位「${spot.name}」，可先依地址搜尋導航`, 'info');
    return false;
  }

  /**
   * 批次背景地理編碼補齊缺漏座標（AI 匯入後自動執行，或由「📍 補齊座標」手動觸發）
   * - 中國內地且已設高德 Key：優先高德 PlaceSearch／Geocoder（出口強制轉回 WGS-84）
   * - 無高德 Key 或境外：降級 OSM Nominatim（遵守約 1 秒禮貌節流間隔）
   */
  async function geocodeMissingSpots({ scope = 'all', silentIfNone = false, priorityDays = [] } = {}) {
    if (!app() || !core()) return 0;
    if (isBatchGeocoding) {
      app().showToast('正在背景解析景點座標中，請稍候...', 'info');
      return 0;
    }
    if (!navigator.onLine) {
      if (!silentIfNone) app().showToast('目前處於離線狀態，恢復連線後即可補齊座標', 'info');
      return 0;
    }

    const trip = app().getState();
    const targetTripId = trip.id;
    const pool = scope === 'day' ? app().getSortedDaySpots(app().getActiveDay()) : trip.itinerary || [];
    const missingSpots = pool.filter(
      (s) => !hasValidWgs84(s) && !isExcludedFromMap(s) && String(s?.name || '').trim()
    );

    if (missingSpots.length === 0) {
      if (!silentIfNone) app().showToast('目前範圍內所有景點皆已有座標！', 'info');
      return 0;
    }

    const prioritySet = new Set(
      (Array.isArray(priorityDays) ? priorityDays : [])
        .map((d) => Number(d))
        .filter((d) => Number.isFinite(d) && d >= 1)
    );
    if (prioritySet.size > 0) {
      missingSpots.sort((a, b) => {
        const aP = prioritySet.has(Number(a.day) || 1) ? 0 : 1;
        const bP = prioritySet.has(Number(b.day) || 1) ? 0 : 1;
        if (aP !== bP) return aP - bP;
        return (Number(a.day) || 1) - (Number(b.day) || 1);
      });
    }
    const priorityTotal =
      prioritySet.size > 0 ? missingSpots.filter((s) => prioritySet.has(Number(s.day) || 1)).length : 0;

    isBatchGeocoding = true;
    const geocodeBtn = document.getElementById('btn-geocode-missing-spots');
    if (geocodeBtn) geocodeBtn.disabled = true;

    const resolvedEngine = core().resolveEffectiveEngine(trip);
    const canUseAmap =
      resolvedEngine.isMainlandTrip &&
      core().hasAmapKey() &&
      typeof window.TravelMapAmap?.geocodeSpotToWgs84 === 'function';

    let resolvedCount = 0;
    const failedSpotNames = [];
    let usedNominatimBefore = false;
    const itineraryBanner = document.getElementById('itinerary-geocode-banner');
    const setItineraryGeocodeBanner = (text) => {
      if (!itineraryBanner) return;
      if (!text) {
        itineraryBanner.classList.add('hidden');
        itineraryBanner.textContent = '';
        return;
      }
      itineraryBanner.textContent = text;
      itineraryBanner.classList.remove('hidden');
    };

    try {
      for (let i = 0; i < missingSpots.length; i++) {
        // 若使用者中途切換旅程，立即中止舊批次
        if (app().getState()?.id !== targetTripId) break;

        const spot = missingSpots[i];
        const progressText = `📍 正在背景自動補齊座標 ${i + 1} / ${missingSpots.length}：${spot.name}…`;
        showMapStatusBanner(progressText);
        setItineraryGeocodeBanner(progressText);
        if (geocodeBtn) geocodeBtn.textContent = `補齊中 ${i + 1}/${missingSpots.length}…`;

        const queries = buildSpotGeocodeQueries(spot, trip.destinationCity);
        let hit = null;

        if (canUseAmap) {
          for (const q of queries) {
            try {
              hit = await window.TravelMapAmap.geocodeSpotToWgs84(q, trip.destinationCity || '', spot.location || '');
            } catch {
              hit = null;
            }
            if (hit) break;
          }
        }

        // 無高德 Key、境外行程、或高德查無結果時，平滑降級使用免費 OSM Nominatim（1 秒禮貌間隔）
        if (!hit) {
          for (const q of queries) {
            if (usedNominatimBefore) await sleepMs(1050);
            usedNominatimBefore = true;
            hit = await nominatimGeocodeWgs84(q);
            if (hit) break;
          }
        }

        if (hit && app().getState()?.id === targetTripId) {
          spot.lat = hit.lat;
          spot.lon = hit.lon;
          resolvedCount++;
        } else if (app().getState()?.id === targetTripId) {
          failedSpotNames.push(spot.name);
        }

        // 優先天數剛補齊完畢且後面尚有其他天數時，立即存檔並刷新時間軸與地圖
        if (
          priorityTotal > 0 &&
          i + 1 === priorityTotal &&
          priorityTotal < missingSpots.length &&
          resolvedCount > 0 &&
          app().getState()?.id === targetTripId
        ) {
          app().saveState();
          app().renderItinerary?.();
          updateHeaderAndSummary();
          if (isExplorePanelVisible()) {
            await syncMapView();
          }
        }
      }

      showMapStatusBanner('');
      setItineraryGeocodeBanner('');
      if (resolvedCount > 0 && app().getState()?.id === targetTripId) {
        app().saveState();
        app().renderItinerary?.();
        updateHeaderAndSummary();
        if (isExplorePanelVisible()) {
          await syncMapView();
        }
      }
      const failedPreview =
        failedSpotNames.length > 0
          ? failedSpotNames.length <= 3
            ? failedSpotNames.join('、')
            : `${failedSpotNames.slice(0, 3).join('、')} 等 ${failedSpotNames.length} 站`
          : '';
      const gotoExploreOpts =
        failedSpotNames.length > 0 && typeof app()?.switchMainTab === 'function'
          ? {
              actionLabel: '前往手動定位',
              durationMs: 8000,
              onAction: () => app().switchMainTab('explore'),
            }
          : {};
      if (resolvedCount > 0 && failedSpotNames.length > 0) {
        app().showToast(
          `✓ 已補齊 ${resolvedCount} / ${missingSpots.length} 站座標；未能定位：${failedPreview}`,
          'info',
          gotoExploreOpts
        );
      } else if (resolvedCount > 0) {
        app().showToast(`✓ 已成功補齊全部 ${resolvedCount} 個景點座標`, 'success');
      } else if (failedSpotNames.length > 0) {
        app().showToast(
          `未能自動定位：${failedPreview}，建議補上完整地標名稱或地址`,
          'info',
          gotoExploreOpts
        );
      }
      return resolvedCount;
    } finally {
      isBatchGeocoding = false;
      setItineraryGeocodeBanner('');
      if (geocodeBtn) geocodeBtn.disabled = false;
      updateHeaderAndSummary();
    }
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
    lastRouteTotals = null;
    showMapStatusBanner('');
    updateHeaderAndSummary();
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // One-click Batch Geocode Missing Spots
    document.getElementById('btn-geocode-missing-spots')?.addEventListener('click', () => {
      geocodeMissingSpots({ scope: mapScope, silentIfNone: false });
    });

    // Floating Control: Fit All Spots in Current Scope
    document.getElementById('btn-map-fit-bounds')?.addEventListener('click', () => {
      const inst = core()?.getActiveInstance?.();
      const validCoords = getSpotsForCurrentScope()
        .filter((s) => !isExcludedFromMap(s) && hasValidWgs84(s))
        .map((s) => ({ lat: s.lat, lon: s.lon }));
      if (!inst || validCoords.length === 0) {
        app()?.showToast?.('目前範圍尚無可全覽的含座標景點', 'info');
        return;
      }
      inst.invalidateSize?.();
      inst.fitBounds(validCoords);
    });

    // Floating Control: Locate My Current Position + Distance to Nearest Spot
    document.getElementById('btn-map-locate-me')?.addEventListener('click', () => {
      const btn = document.getElementById('btn-map-locate-me');
      if (!navigator.geolocation) {
        app()?.showToast?.('目前瀏覽器不支援地理定位功能', 'error');
        return;
      }
      if (btn) btn.disabled = true;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (btn) btn.disabled = false;
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          core()?.getActiveInstance?.()?.setUserLocation?.(lat, lon);

          const candidates = getSpotsForCurrentScope().filter((s) => !isExcludedFromMap(s) && hasValidWgs84(s));
          if (candidates.length > 0 && window.TravelGeo?.haversineMeters) {
            let nearest = null;
            let minMeters = Infinity;
            for (const sp of candidates) {
              const dist = window.TravelGeo.haversineMeters(lat, lon, sp.lat, sp.lon);
              if (dist < minMeters) {
                minMeters = dist;
                nearest = sp;
              }
            }
            if (nearest && Number.isFinite(minMeters)) {
              const distText =
                minMeters < 1000
                  ? `${Math.max(10, Math.round(minMeters))} 公尺`
                  : `${(minMeters / 1000).toFixed(1)} 公里`;
              app()?.showToast?.(`📍 已定位目前位置 · 距「${nearest.name}」約 ${distText}`, 'success');
              return;
            }
          }
          app()?.showToast?.('📍 已定位目前位置', 'success');
        },
        (err) => {
          if (btn) btn.disabled = false;
          const msg =
            err?.code === 1
              ? '請於瀏覽器允許位置權限以顯示目前位置'
              : '無法取得目前位置，請確認裝置定位已開啟';
          app()?.showToast?.(msg, 'info');
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
      );
    });

    // Quick Day Switcher inside Map (Two-way synced with Itinerary Active Day)
    document.getElementById('map-day-switcher')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-map-day]');
      if (!btn) return;
      const targetDay = Number(btn.dataset.mapDay);
      if (!Number.isFinite(targetDay) || targetDay < 1) return;
      if (typeof app()?.setActiveDay === 'function') {
        app().setActiveDay(targetDay);
      }
    });

    // Side Panel Ordered Spot List -> Focus Marker on Map OR Edit Missing-Coord Spot
    document.getElementById('map-spot-order-list')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-map-edit-spot]');
      if (editBtn) {
        const spotId = editBtn.dataset.mapEditSpot;
        const trip = app()?.getState?.();
        const spot = (trip?.itinerary || []).find((s) => s.id === spotId);
        if (spot) {
          window.TravelSpotModal?.openSpotModal?.(spot);
        }
        return;
      }

      const btn = e.target.closest('[data-map-list-focus]');
      if (!btn) return;
      const spotId = btn.dataset.mapListFocus;
      activeSpotId = spotId;
      renderMapSpotOrderList();
      core()?.getActiveInstance?.()?.focusSpot?.(spotId);
    });

    // Scope Toggle (Day vs All)
    document.getElementById('map-scope-toggle')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-map-scope]');
      if (!btn) return;
      mapScope = btn.dataset.mapScope === 'all' ? 'all' : 'day';
      updateHeaderAndSummary();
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
      if (e.key !== 'Escape') return;
      const modal = document.getElementById('map-settings-modal');
      if (modal && !modal.classList.contains('hidden')) closeMapSettingsModal();
    });
  }

  window.TravelMapUI = {
    refresh,
    resetForTrip,
    onExploreTabShown,
    focusSpotOnMap,
    refreshTimelineLegs,
    renderMapSpotOrderList,
    geocodeMissingSpots,
    regeocodeSingleSpot,
    cleanSpotNameForGeocode,
    getTravelMode: getFallbackTravelMode,
  };

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    refresh();
  });
})();