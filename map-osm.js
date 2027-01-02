(() => {
  'use strict';

  /**
   * map-osm.js — 境外 OSM 引擎（階段 4）
   *
   * 特性：
   * - 僅透過 window.TravelMapCore.registerEngine('osm', ...) 註冊，業務層不直接接觸 L。
   * - Leaflet 1.9.4 JS/CSS 延遲載入（展開地圖時才載入，零首屏負擔，且單例防重複注入）。
   * - 路徑規劃使用 OSRM（步行／騎行／駕車），附 6 秒逾時；大眾運輸不虛構站點，明確標示「僅供參考」。
   * - 離線／逾時自動降級為 Haversine 直線估算。
   */

  const LEAFLET_CSS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
  const LEAFLET_CSS_SRI = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
  const LEAFLET_JS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
  const LEAFLET_JS_SRI = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
  const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1';

  // 公共 router.project-osrm.org 僅支援 driving；walking / cycling / transit 採直線距離誠實估算
  const OSRM_DRIVING_PROFILE = 'driving';

  async function ensureLeafletLoaded() {
    if (typeof window.L !== 'undefined' && typeof window.L.map === 'function') {
      return window.L;
    }
    await window.TravelMapCore.loadStylesheetOnce('leaflet-css-v194', LEAFLET_CSS_URL, {
      integrity: LEAFLET_CSS_SRI,
      crossOrigin: 'anonymous',
    });
    await window.TravelMapCore.loadScriptOnce('leaflet-js-v194', LEAFLET_JS_URL, 10000, {
      integrity: LEAFLET_JS_SRI,
      crossOrigin: 'anonymous',
    });
    if (typeof window.L === 'undefined' || typeof window.L.map !== 'function') {
      throw new Error('Leaflet 地圖庫載入未完成');
    }
    return window.L;
  }

  function createOsmEngine() {
    let map = null;
    let markerLayer = null;
    let routeLayer = null;
    let debugLayer = null;
    const markersBySpotId = new Map();

    async function init(containerEl, options = {}) {
      const L = await ensureLeafletLoaded();
      const center = options.centerWgs84 || { lat: 35.0116, lon: 135.7681 };
      const zoom = options.zoom || 13;

      map = L.map(containerEl, {
        zoomControl: true,
        attributionControl: true,
      }).setView([center.lat, center.lon], zoom);

      L.tileLayer(OSM_TILE_URL, {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      markerLayer = L.layerGroup().addTo(map);
      routeLayer = L.layerGroup().addTo(map);
      debugLayer = L.layerGroup().addTo(map);

      // 確保剛展開的容器尺寸正確計算
      setTimeout(() => map?.invalidateSize?.(), 80);
    }

    function destroy() {
      markersBySpotId.clear();
      if (map) {
        try {
          map.remove();
        } catch {}
      }
      map = null;
      markerLayer = null;
      routeLayer = null;
      debugLayer = null;
    }

    function buildNumberedIcon(L, label, isActive) {
      const bg = isActive ? '#D98A6C' : '#6B8E78';
      const ring = isActive ? '0 0 0 4px rgba(217,138,108,0.28)' : '0 2px 6px rgba(44,62,53,0.28)';
      return L.divIcon({
        className: 'voyage-map-pin-wrapper',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;box-shadow:${ring};">${label}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      });
    }

    function setMarkers(spots, options = {}) {
      if (!map || !markerLayer || typeof window.L === 'undefined') return;
      const L = window.L;
      markerLayer.clearLayers();
      debugLayer.clearLayers();
      markersBySpotId.clear();

      const { onMarkerClick, activeSpotId, debugGeo } = options;

      spots.forEach((spot, idx) => {
        if (typeof spot.lat !== 'number' || typeof spot.lon !== 'number') return;
        const isActive = spot.id === activeSpotId;
        const badgeLabel = spot._mapBadge || String(idx + 1);
        const marker = L.marker([spot.lat, spot.lon], {
          icon: buildNumberedIcon(L, badgeLabel, isActive),
        });

        const safeName = window.TravelApp?.escapeHtml ? window.TravelApp.escapeHtml(spot.name) : spot.name;
        const safeTime = window.TravelApp?.escapeHtml ? window.TravelApp.escapeHtml(spot.time || '') : spot.time || '';
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.45;color:#2C3E35;"><strong>${safeName}</strong>${
            safeTime ? `<div style="color:#6B8E78;font-family:monospace;">${safeTime}</div>` : ''
          }</div>`
        );

        marker.on('click', () => {
          if (typeof onMarkerClick === 'function') onMarkerClick(spot.id);
        });

        marker.addTo(markerLayer);
        markersBySpotId.set(spot.id, marker);

        // 座標轉換除錯模式：顯示 WGS-84 原始點與 GCJ-02 轉換點對照
        if (debugGeo && window.TravelGeo) {
          const pair = window.TravelGeo.getDebugPair(spot.lat, spot.lon);
          if (pair.inMainland) {
            L.circleMarker([pair.gcj02.lat, pair.gcj02.lon], {
              radius: 5,
              color: '#D98A6C',
              fillColor: '#D98A6C',
              fillOpacity: 0.75,
            })
              .bindTooltip(`GCJ-02（偏移約 ${pair.offsetMeters}m）`, { direction: 'top' })
              .addTo(debugLayer);
            L.polyline(
              [
                [pair.wgs84.lat, pair.wgs84.lon],
                [pair.gcj02.lat, pair.gcj02.lon],
              ],
              { color: '#D98A6C', weight: 1.5, dashArray: '3 4' }
            ).addTo(debugLayer);
          }
        }
      });
    }

    function clearRoutes() {
      routeLayer?.clearLayers();
    }

    function drawRoute(polylineWgs84, style = {}) {
      if (!map || !routeLayer || typeof window.L === 'undefined') return;
      if (!Array.isArray(polylineWgs84) || polylineWgs84.length < 2) return;
      const latlngs = polylineWgs84.map((pt) => [pt.lat, pt.lon]);
      window.L.polyline(latlngs, {
        color: style.color || '#6B8E78',
        weight: style.weight || 4,
        opacity: style.opacity ?? 0.85,
        dashArray: style.dashed ? '6 8' : null,
      }).addTo(routeLayer);
    }

    function fitBounds(coordsWgs84) {
      if (!map || typeof window.L === 'undefined') return;
      if (!Array.isArray(coordsWgs84) || coordsWgs84.length === 0) return;
      if (coordsWgs84.length === 1) {
        map.setView([coordsWgs84[0].lat, coordsWgs84[0].lon], 15);
        return;
      }
      const bounds = window.L.latLngBounds(coordsWgs84.map((c) => [c.lat, c.lon]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
    }

    function focusSpot(spotId) {
      if (!map) return;
      const marker = markersBySpotId.get(spotId);
      if (!marker) return;
      map.panTo(marker.getLatLng(), { animate: true });
      marker.openPopup();
    }

    let userLocationMarker = null;

    function setUserLocation(lat, lon) {
      if (!map || typeof window.L === 'undefined') return;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      if (userLocationMarker) {
        map.removeLayer(userLocationMarker);
        userLocationMarker = null;
      }
      userLocationMarker = window.L.circleMarker([lat, lon], {
        radius: 8,
        color: '#FFFFFF',
        weight: 3,
        fillColor: '#2563EB',
        fillOpacity: 1,
      })
        .bindPopup('<div style="font-size:12px;color:#2C3E35;"><strong>📍 目前位置</strong></div>')
        .addTo(map);
      map.panTo([lat, lon], { animate: true });
    }

    function invalidateSize() {
      if (map && typeof map.invalidateSize === 'function') {
        map.invalidateSize(true);
      }
    }

    async function planRoute(fromWgs84, toWgs84, mode = 'walking') {
      // 大眾運輸不虛構站點，依直線距離估算並明確標示「僅供參考」
      if (mode === 'transit') {
        return window.TravelMapCore.estimateHaversineRoute(
          fromWgs84,
          toWgs84,
          'transit',
          '大眾運輸距離估算（僅供參考）'
        );
      }

      // 公共免費 OSRM 僅支援駕車，步行明確走直線估算避免 400 誤報網路異常
      if (mode === 'walking') {
        return window.TravelMapCore.estimateHaversineRoute(
          fromWgs84,
          toWgs84,
          mode,
          'OSM 免費路徑僅支援駕車，步行以直線距離估算（僅供參考）'
        );
      }

      if (window.TravelMapCore?.isRoutingCircuitOpen?.()) {
        return window.TravelMapCore.estimateHaversineRoute(
          fromWgs84,
          toWgs84,
          mode,
          'OSRM 暫時冷卻中，改以直線距離估算（僅供參考）'
        );
      }

      const url = `${OSRM_BASE_URL}/${OSRM_DRIVING_PROFILE}/${fromWgs84.lon},${fromWgs84.lat};${toWgs84.lon},${toWgs84.lat}?overview=full&geometries=geojson`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          window.TravelMapCore?.recordRoutingFailure?.();
          throw new Error(`OSRM HTTP ${res.status}`);
        }
        const data = await res.json();
        const route = data?.routes?.[0];
        if (!route) {
          window.TravelMapCore?.recordRoutingFailure?.();
          throw new Error('OSRM 無可用路線');
        }
        window.TravelMapCore?.recordRoutingSuccess?.();

        const rawCoords = Array.isArray(route.geometry?.coordinates)
          ? route.geometry.coordinates.map(([lon, lat]) => ({ lat, lon }))
          : [fromWgs84, toWgs84];

        // 抽稀至 <= 90 點（與高德引擎口徑一致），避免長距離駕車折線膨脹 localStorage 路線快取
        let coords = rawCoords;
        if (rawCoords.length > 90) {
          const sampled = [];
          const step = (rawCoords.length - 1) / 89;
          for (let i = 0; i < 89; i++) {
            sampled.push(rawCoords[Math.round(i * step)]);
          }
          sampled.push(rawCoords[rawCoords.length - 1]);
          coords = sampled;
        }

        return {
          distanceMeters: Math.round(route.distance || 0),
          durationSeconds: Math.max(60, Math.round(route.duration || 0)),
          polylineWgs84: coords,
          mode,
          estimated: false,
          source: 'osrm',
          note: '',
        };
      } catch (err) {
        window.TravelMapCore?.recordRoutingFailure?.();
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }

    async function geocode(query) {
      if (typeof window.TravelMapCore?.geocodeNominatim === 'function') {
        const hit = await window.TravelMapCore.geocodeNominatim(query, { timeoutMs: 6000 });
        if (!hit) return null;
        return {
          lat: hit.lat,
          lon: hit.lon,
          name: query,
          address: hit.displayName || '',
        };
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=zh-TW,zh,en&q=${encodeURIComponent(query)}`;
        const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
        if (!res.ok) return null;
        const data = await res.json();
        if (!Array.isArray(data) || data.length === 0) return null;
        return {
          lat: Number(data[0].lat),
          lon: Number(data[0].lon),
          name: query,
          address: data[0].display_name || '',
        };
      } finally {
        clearTimeout(timer);
      }
    }

    return {
      name: 'osm',
      label: 'OSM 免費地圖',
      init,
      destroy,
      setMarkers,
      drawRoute,
      clearRoutes,
      fitBounds,
      focusSpot,
      setUserLocation,
      invalidateSize,
      planRoute,
      geocode,
    };
  }

  window.TravelMapCore?.registerEngine('osm', createOsmEngine);
})();