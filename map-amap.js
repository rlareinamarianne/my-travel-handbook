(() => {
  'use strict';

  /**
   * map-amap.js — 中國大陸高德引擎（階段 5）
   *
   * 嚴格合規與安全規範：
   * 1. 僅使用高德官方 JS API v2.0，絕不直接抓取瓦片。
   * 2. BYO Key（使用者自備），注入高德 script 前必先設定 window._AMapSecurityConfig = { securityJsCode }。
   * 3. 單例載入 SDK，切換旅程或切換引擎不重複注入；切換時銷毀實例防 WebGL／DOM 洩漏。
   * 4. 座標鐵律：輸入高德前由 WGS-84 轉 GCJ-02；高德回傳的 polyline（含公交／地鐵）與 geocode 結果
   *    一律在適配器出口轉回 WGS-84，對業務層永遠只輸出 WGS-84。
   * 5. 支援步行／騎行／駕車／公交（含地鐵），所有呼叫皆計入當日（UTC+8 計費日）用量統計。
   */

  const AMAP_SCRIPT_ID = 'amap-js-sdk-v2';

  async function ensureAmapSdkLoaded() {
    const cfg = window.TravelMapCore.getAmapConfig();
    if (!cfg.key) {
      throw new Error('尚未設定高德 API Key');
    }

    // (1) 注入高德 v2.0 腳本前，必須先設定安全密鑰配置
    if (cfg.securityJsCode) {
      window._AMapSecurityConfig = { securityJsCode: cfg.securityJsCode };
    }

    if (typeof window.AMap !== 'undefined' && typeof window.AMap.Map === 'function') {
      return window.AMap;
    }

    const plugins = 'AMap.Driving,AMap.Walking,AMap.Transfer,AMap.Geocoder,AMap.PlaceSearch';
    const src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(cfg.key)}&plugin=${plugins}`;
    await window.TravelMapCore.loadScriptOnce(AMAP_SCRIPT_ID, src, 10000);

    if (typeof window.AMap === 'undefined' || typeof window.AMap.Map !== 'function') {
      throw new Error('高德 JS API v2.0 初始化失敗，請檢查 Key 與網域白名單');
    }
    return window.AMap;
  }

  function toGcjLngLat(lat, lon) {
    const pt = window.TravelGeo ? window.TravelGeo.wgs84ToGcj02(lat, lon) : { lat, lon };
    return [pt.lon, pt.lat];
  }

  function fromGcjPointToWgs84(pt) {
    const gcjLng = typeof pt?.getLng === 'function' ? pt.getLng() : Number(pt?.lng ?? pt?.[0]);
    const gcjLat = typeof pt?.getLat === 'function' ? pt.getLat() : Number(pt?.lat ?? pt?.[1]);
    if (!Number.isFinite(gcjLat) || !Number.isFinite(gcjLng)) return null;
    const wgs = window.TravelGeo ? window.TravelGeo.gcj02ToWgs84(gcjLat, gcjLng) : { lat: gcjLat, lon: gcjLng };
    return { lat: wgs.lat, lon: wgs.lon };
  }

  function downsampleRawPoints(rawPts, maxPoints = 90) {
    if (!Array.isArray(rawPts) || rawPts.length <= maxPoints) return rawPts || [];
    const step = (rawPts.length - 1) / (maxPoints - 1);
    const sampled = [];
    for (let i = 0; i < maxPoints - 1; i++) {
      sampled.push(rawPts[Math.round(i * step)]);
    }
    sampled.push(rawPts[rawPts.length - 1]);
    return sampled;
  }

  function createAmapEngine() {
    let map = null;
    let markers = [];
    let polylines = [];
    let debugOverlays = [];
    let infoWindow = null;
    const markersBySpotId = new Map();

    async function init(containerEl, options = {}) {
      const AMap = await ensureAmapSdkLoaded();
      const centerWgs = options.centerWgs84 || { lat: 31.2304, lon: 121.4737 };
      const centerGcj = toGcjLngLat(centerWgs.lat, centerWgs.lon);

      map = new AMap.Map(containerEl, {
        viewMode: '2D',
        zoom: options.zoom || 13,
        center: centerGcj,
        resizeEnable: true,
      });

      infoWindow = new AMap.InfoWindow({ offset: new AMap.Pixel(0, -24) });
      window.TravelMapCore.recordAmapUsage('map');
    }

    function clearMarkers() {
      if (map && markers.length > 0) map.remove(markers);
      if (map && debugOverlays.length > 0) map.remove(debugOverlays);
      markers = [];
      debugOverlays = [];
      markersBySpotId.clear();
    }

    function clearRoutes() {
      if (map && polylines.length > 0) map.remove(polylines);
      polylines = [];
    }

    function destroy() {
      clearMarkers();
      clearRoutes();
      infoWindow?.close?.();
      infoWindow = null;
      if (map) {
        try {
          map.destroy();
        } catch {}
      }
      map = null;
    }

    function setMarkers(spots, options = {}) {
      if (!map || typeof window.AMap === 'undefined') return;
      const AMap = window.AMap;
      clearMarkers();

      const { onMarkerClick, activeSpotId, debugGeo } = options;

      spots.forEach((spot, idx) => {
        if (typeof spot.lat !== 'number' || typeof spot.lon !== 'number') return;
        const isActive = spot.id === activeSpotId;
        const badgeLabel = spot._mapBadge || String(idx + 1);
        const bg = isActive ? '#D98A6C' : '#6B8E78';
        const gcjPos = toGcjLngLat(spot.lat, spot.lon);

        const marker = new AMap.Marker({
          position: gcjPos,
          offset: new AMap.Pixel(-14, -14),
          content: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;box-shadow:0 2px 6px rgba(44,62,53,0.28);">${badgeLabel}</div>`,
        });

        marker.on('click', () => {
          const safeName = window.TravelApp?.escapeHtml ? window.TravelApp.escapeHtml(spot.name) : spot.name;
          const safeTime = window.TravelApp?.escapeHtml ? window.TravelApp.escapeHtml(spot.time || '') : spot.time || '';
          infoWindow?.setContent(
            `<div style="font-size:12px;line-height:1.45;color:#2C3E35;padding:2px 4px;"><strong>${safeName}</strong>${
              safeTime ? `<div style="color:#6B8E78;font-family:monospace;">${safeTime}</div>` : ''
            }</div>`
          );
          infoWindow?.open(map, gcjPos);
          if (typeof onMarkerClick === 'function') onMarkerClick(spot.id);
        });

        markers.push(marker);
        markersBySpotId.set(spot.id, { marker, gcjPos, spot });

        // 除錯開關：同時畫出未轉換的原始 WGS-84 灰點與轉換後 GCJ-02 綠點，驗證高德打點無偏移
        if (debugGeo && window.TravelGeo) {
          const pair = window.TravelGeo.getDebugPair(spot.lat, spot.lon);
          if (pair.inMainland) {
            const rawDot = new AMap.CircleMarker({
              center: [pair.wgs84.lon, pair.wgs84.lat],
              radius: 5,
              strokeColor: '#64756C',
              fillColor: '#889990',
              fillOpacity: 0.8,
            });
            const diffLine = new AMap.Polyline({
              path: [[pair.wgs84.lon, pair.wgs84.lat], gcjPos],
              strokeColor: '#D98A6C',
              strokeWeight: 1.5,
              strokeStyle: 'dashed',
            });
            debugOverlays.push(rawDot, diffLine);
          }
        }
      });

      if (markers.length > 0) map.add(markers);
      if (debugOverlays.length > 0) map.add(debugOverlays);
    }

    function drawRoute(polylineWgs84, style = {}) {
      if (!map || typeof window.AMap === 'undefined') return;
      if (!Array.isArray(polylineWgs84) || polylineWgs84.length < 2) return;

      const gcjPath = polylineWgs84.map((pt) => toGcjLngLat(pt.lat, pt.lon));
      const line = new window.AMap.Polyline({
        path: gcjPath,
        strokeColor: style.color || '#6B8E78',
        strokeWeight: style.weight || 4,
        strokeOpacity: style.opacity ?? 0.85,
        strokeStyle: style.dashed ? 'dashed' : 'solid',
      });
      polylines.push(line);
      map.add(line);
    }

    function fitBounds(coordsWgs84) {
      if (!map) return;
      if (!Array.isArray(coordsWgs84) || coordsWgs84.length === 0) return;
      if (coordsWgs84.length === 1) {
        map.setZoomAndCenter(15, toGcjLngLat(coordsWgs84[0].lat, coordsWgs84[0].lon));
        return;
      }
      const gcjPts = coordsWgs84.map((c) => toGcjLngLat(c.lat, c.lon));
      if (typeof window.AMap !== 'undefined' && typeof window.AMap.Bounds === 'function') {
        let minLon = Infinity;
        let maxLon = -Infinity;
        let minLat = Infinity;
        let maxLat = -Infinity;
        for (const [lon, lat] of gcjPts) {
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
        const bounds = new window.AMap.Bounds([minLon, minLat], [maxLon, maxLat]);
        map.setBounds(bounds, false, [40, 40, 40, 40]);
        return;
      }
      if (markers.length > 0) {
        map.setFitView(markers, false, [40, 40, 40, 40], 16);
      }
    }

    function focusSpot(spotId) {
      if (!map) return;
      const entry = markersBySpotId.get(spotId);
      if (!entry) return;
      map.setCenter(entry.gcjPos);
      const safeName = window.TravelApp?.escapeHtml ? window.TravelApp.escapeHtml(entry.spot.name) : entry.spot.name;
      infoWindow?.setContent(`<div style="font-size:12px;color:#2C3E35;"><strong>${safeName}</strong></div>`);
      infoWindow?.open(map, entry.gcjPos);
    }

    let userLocationMarker = null;

    function setUserLocation(lat, lon) {
      if (!map || typeof window.AMap === 'undefined') return;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      if (userLocationMarker) {
        map.remove(userLocationMarker);
        userLocationMarker = null;
      }
      const gcjPos = toGcjLngLat(lat, lon);
      userLocationMarker = new window.AMap.CircleMarker({
        center: gcjPos,
        radius: 8,
        strokeColor: '#FFFFFF',
        strokeWeight: 3,
        fillColor: '#2563EB',
        fillOpacity: 1,
        zIndex: 180,
      });
      map.add(userLocationMarker);
      map.setCenter(gcjPos);
    }

    function invalidateSize() {
      if (map && typeof map.resize === 'function') {
        map.resize();
      }
    }

    function extractStepsPolylineToWgs84(steps, fallbackFrom, fallbackTo) {
      const rawPts = [];
      if (Array.isArray(steps)) {
        for (const step of steps) {
          const path = step?.path || step?.tmcs?.flatMap?.((t) => t.polyline || []) || [];
          for (const p of path) rawPts.push(p);
        }
      }
      // 先抽稀至 <=90 點再做固定點反算，兼顧折線流暢度、渲染效能與 localStorage 快取體積
      const pts = downsampleRawPoints(rawPts, 90)
        .map(fromGcjPointToWgs84)
        .filter(Boolean);
      return pts.length >= 2 ? pts : [fallbackFrom, fallbackTo];
    }

    const reverseCityCache = new Map();

    const TRAD_TO_SIMP_CITY_MAP = {
      廣州: '广州',
      蘇州: '苏州',
      重慶: '重庆',
      廈門: '厦门',
      武漢: '武汉',
      長沙: '长沙',
      青島: '青岛',
      麗江: '丽江',
      三亞: '三亚',
      哈爾濱: '哈尔滨',
      鄭州: '郑州',
      濟南: '济南',
      貴陽: '贵阳',
      蘭州: '兰州',
      無錫: '无锡',
      寧波: '宁波',
      溫州: '温州',
      東莞: '东莞',
      瀋陽: '沈阳',
      大連: '大连',
      福州: '福州',
      南京: '南京',
      黃山: '黄山',
      紹興: '绍兴',
      揚州: '扬州',
      張家界: '张家界',
      九寨溝: '九寨沟',
      敦煌: '敦煌',
      吐魯番: '吐鲁番',
      長春: '长春',
      煙台: '烟台',
      威海: '威海',
      連雲港: '连云港',
      常州: '常州',
      徐州: '徐州',
      台州: '台州',
      金華: '金华',
      義烏: '义乌',
      泉州: '泉州',
      漳州: '漳州',
      南寧: '南宁',
      遵義: '遵义',
      香格里拉: '香格里拉',
      西雙版納: '西双版纳',
      拉薩: '拉萨',
      銀川: '银川',
      西寧: '西宁',
      烏魯木齊: '乌鲁木齐',
      呼和浩特: '呼和浩特',
      景德鎮: '景德镇',
      婺源: '婺源',
      廬山: '庐山',
      大同: '大同',
      平遙: '平遥',
      洛陽: '洛阳',
      開封: '開封',
      武夷山: '武夷山',
      珠海: '珠海',
      佛山: '佛山',
      汕頭: '汕头',
      潮州: '潮州',
      橫琴: '横琴',
      澳門: '澳门',
      香港: '香港',
    };

    function normalizeAmapCityName(raw) {
      let s = String(raw || '').trim();
      if (!s) return '';
      for (const [trad, simp] of Object.entries(TRAD_TO_SIMP_CITY_MAP)) {
        if (s.includes(trad)) s = s.replaceAll(trad, simp);
      }
      return s;
    }

    async function resolveTransferCity(AMap, trip, originGcj) {
      const configuredCity = normalizeAmapCityName(
        trip?.destinationCity || window.TravelApp?.getState?.()?.destinationCity || ''
      );
      if (configuredCity) return configuredCity;

      const cacheKey = `${Number(originGcj[0]).toFixed(2)},${Number(originGcj[1]).toFixed(2)}`;
      if (reverseCityCache.has(cacheKey)) return reverseCityCache.get(cacheKey);

      if (typeof AMap.Geocoder !== 'function') return '';
      const city = await new Promise((resolve) => {
        const timer = setTimeout(() => resolve(''), 5000);
        try {
          const geocoder = new AMap.Geocoder({});
          geocoder.getAddress(originGcj, (status, result) => {
            clearTimeout(timer);
            const comp = result?.regeocode?.addressComponent;
            const resolved =
              (typeof comp?.city === 'string' && comp.city.trim()) ||
              (Array.isArray(comp?.city) && comp.city[0]) ||
              (typeof comp?.province === 'string' && comp.province.trim()) ||
              '';
            resolve(String(resolved || '').trim());
          });
        } catch {
          clearTimeout(timer);
          resolve('');
        }
      });

      if (city) reverseCityCache.set(cacheKey, city);
      return city;
    }

    function extractTransferSegmentsToWgs84(plan, fallbackFrom, fallbackTo) {
      const segmentsWgs84 = [];
      const combinedRaw = [];
      const segments = Array.isArray(plan?.segments) ? plan.segments : [];

      for (const seg of segments) {
        const modeStr = String(seg?.transit_mode || '').toUpperCase();
        // 步行段可能位於 seg.walking.path、seg.walking.steps[].path 或 mode=WALK 的 seg.transit.path
        const walkRaw = [
          ...(Array.isArray(seg?.walking?.path) ? seg.walking.path : []),
          ...(Array.isArray(seg?.walking?.steps)
            ? seg.walking.steps.flatMap((s) => (Array.isArray(s?.path) ? s.path : []))
            : []),
          ...(modeStr === 'WALK' && Array.isArray(seg?.transit?.path) ? seg.transit.path : []),
        ];
        if (walkRaw.length >= 2) {
          const walkWgs = downsampleRawPoints(walkRaw, 40)
            .map(fromGcjPointToWgs84)
            .filter(Boolean);
          if (walkWgs.length >= 2) {
            segmentsWgs84.push({ kind: 'walk', points: walkWgs });
          }
          for (const p of walkRaw) combinedRaw.push(p);
        }

        // 公交／地鐵／鐵路段可能位於 seg.transit.path 或 seg.transit.lines[0].path
        if (modeStr !== 'WALK') {
          const transitRaw = [
            ...(Array.isArray(seg?.transit?.path) ? seg.transit.path : []),
            ...(Array.isArray(seg?.transit?.lines?.[0]?.path) ? seg.transit.lines[0].path : []),
          ];
          if (transitRaw.length >= 2) {
            const transitWgs = downsampleRawPoints(transitRaw, 50)
              .map(fromGcjPointToWgs84)
              .filter(Boolean);
            if (transitWgs.length >= 2) {
              segmentsWgs84.push({ kind: 'transit', points: transitWgs });
            }
            for (const p of transitRaw) combinedRaw.push(p);
          }
        }
      }

      const polylineWgs84 = downsampleRawPoints(combinedRaw, 90)
        .map(fromGcjPointToWgs84)
        .filter(Boolean);
      return {
        polylineWgs84: polylineWgs84.length >= 2 ? polylineWgs84 : [fallbackFrom, fallbackTo],
        segmentsWgs84,
      };
    }

    function runAmapWalking(AMap, originGcj, destGcj, fromWgs84, toWgs84, note = '') {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('高德步行規劃逾時')), 8000);
        try {
          const walking = new AMap.Walking({});
          walking.search(originGcj, destGcj, (status, result) => {
            clearTimeout(timer);
            const route = result?.routes?.[0];
            if (status === 'complete' && route) {
              window.TravelMapCore.recordAmapUsage('route');
              resolve({
                distanceMeters: Math.round(route.distance || 0),
                durationSeconds: Math.max(60, Math.round(route.time || 0)),
                polylineWgs84: extractStepsPolylineToWgs84(route.steps, fromWgs84, toWgs84),
                mode: note ? 'transit' : 'walking',
                transitSubType: note ? 'walk' : undefined,
                estimated: false,
                source: 'amap',
                note,
              });
            } else {
              reject(new Error(`高德步行規劃失敗（${status}）`));
            }
          });
        } catch (err) {
          clearTimeout(timer);
          reject(err);
        }
      });
    }

    const SUBWAY_MODE_RE = /^(SUBWAY|METRO|RAILWAY|LIGHTRAIL|MAGLEV|SUBWAY_LOOP)$/i;
    const SUBWAY_TEXT_RE = /地铁|地鐵|轨道|軌道|轻轨|輕軌|磁浮|机场线|機場線|S\d+号线|S\d+號線/i;
    const NUMBERED_RAIL_RE = /(?:地铁|地鐵|轨道|軌道|轻轨|輕軌)\s*\d+号?线/i;
    const BUS_TEXT_RE = /公交|巴士|大巴|专线|專線|BRT|路\b/i;

    function selectOptimalTransferPlan(rawPlans) {
      const plans = Array.isArray(rawPlans) ? rawPlans.filter(Boolean) : [];
      if (plans.length === 0) return null;

      const evaluated = plans
        .map((plan) => {
          const segs = Array.isArray(plan.segments) ? plan.segments : [];
          const totalDist =
            Number(plan.distance) ||
            segs.reduce((acc, s) => acc + (Number(s?.distance) || 0), 0);
          const totalTime =
            Number(plan.time) ||
            segs.reduce((acc, s) => acc + (Number(s?.time) || 0), 0);

          let hasSubway = false;
          let hasBus = false;
          let walkDist = Number(plan.walking_distance) || 0;
          let walkTime = 0;

          for (const seg of segs) {
            const modeStr = String(seg?.transit_mode || '').trim().toUpperCase();
            if (modeStr === 'WALK') {
              walkTime += Number(seg?.time) || 0;
              if (!plan.walking_distance) walkDist += Number(seg?.distance) || 0;
              continue;
            }
            if (SUBWAY_MODE_RE.test(modeStr)) hasSubway = true;
            if (modeStr === 'BUS') hasBus = true;

            const lines = Array.isArray(seg?.transit?.lines) ? seg.transit.lines : [];
            for (const line of lines) {
              const lineType = String(line?.type || '');
              const lineName = String(line?.name || '');
              const isExplicitBus = BUS_TEXT_RE.test(lineType) || /巴士|公交|大巴|专线|專線/i.test(lineName);
              if (!isExplicitBus && (SUBWAY_TEXT_RE.test(lineType) || SUBWAY_TEXT_RE.test(lineName) || NUMBERED_RAIL_RE.test(lineName))) {
                hasSubway = true;
              } else if (isExplicitBus) {
                hasBus = true;
              }
            }

            if (!hasSubway && !hasBus) {
              const instr = String(seg?.instruction || '');
              const isBusInstr = /巴士|公交|大巴/i.test(instr);
              if (!isBusInstr && (SUBWAY_TEXT_RE.test(instr) || NUMBERED_RAIL_RE.test(instr))) {
                hasSubway = true;
              } else if (isBusInstr) {
                hasBus = true;
              }
            }
          }

          const transitSubType =
            hasSubway && hasBus ? 'subway_bus' : hasSubway ? 'subway' : hasBus ? 'bus' : 'transit';
          return {
            plan,
            totalDist: Math.max(0, Math.round(totalDist)),
            totalTime: Math.max(0, Math.round(totalTime)),
            walkDist: Math.max(0, Math.round(walkDist)),
            walkTime: Math.max(0, Math.round(walkTime)),
            hasSubway,
            hasBus,
            transitSubType,
          };
        })
        .filter((c) => c.totalTime > 0);

      if (evaluated.length === 0) {
        return {
          plan: plans[0],
          totalDist: Math.round(Number(plans[0].distance) || 0),
          totalTime: Math.max(60, Math.round(Number(plans[0].time) || 60)),
          walkDist: 0,
          walkTime: 0,
          hasSubway: false,
          hasBus: false,
          transitSubType: 'transit',
        };
      }

      const sortByFastest = (a, b) => a.totalTime - b.totalTime || a.walkDist - b.walkDist || a.totalDist - b.totalDist;
      // 優先序：1. 純地鐵／軌道最速方案 -> 2. 含地鐵／軌道最速方案 -> 3. 全部候選最速方案
      const pureSubwayPlans = evaluated.filter((c) => c.hasSubway && !c.hasBus).sort(sortByFastest);
      if (pureSubwayPlans.length > 0) return pureSubwayPlans[0];
      const subwayPlans = evaluated.filter((c) => c.hasSubway).sort(sortByFastest);
      if (subwayPlans.length > 0) return subwayPlans[0];
      return evaluated.sort(sortByFastest)[0];
    }

    function queryAmapTransferOnce(AMap, city, originGcj, destGcj, policy) {
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve([]), 8000);
        try {
          const transfer = new AMap.Transfer({
            city: city || '全国',
            cityd: city || '全国',
            policy,
            nightflag: false,
            extensions: 'all',
          });
          transfer.search(originGcj, destGcj, (status, result) => {
            clearTimeout(timer);
            if (status === 'complete') {
              const list = Array.isArray(result?.plans)
                ? result.plans
                : Array.isArray(result?.transits)
                ? result.transits
                : [];
              resolve(list);
            } else {
              resolve([]);
            }
          });
        } catch {
          clearTimeout(timer);
          resolve([]);
        }
      });
    }

    async function planRoute(fromWgs84, toWgs84, mode = 'walking', trip = null) {
      const AMap = await ensureAmapSdkLoaded();
      await ensureAmapPlugins(AMap, ['AMap.Driving', 'AMap.Walking', 'AMap.Transfer', 'AMap.Geocoder']);
      const originGcj = toGcjLngLat(fromWgs84.lat, fromWgs84.lon);
      const destGcj = toGcjLngLat(toWgs84.lat, toWgs84.lon);

      if (mode === 'transit') {
        // 必帶 city / cityd 參數（優先取旅程目的地城市並正規化簡體，未填則反查起點座標城市）
        const city = await resolveTransferCity(AMap, trip, originGcj);
        const primaryPlans = await queryAmapTransferOnce(
          AMap,
          city,
          originGcj,
          destGcj,
          AMap.TransferPolicy?.LEAST_TIME ?? 0
        );
        let allCandidatePlans = [...primaryPlans];
        let best = selectOptimalTransferPlan(allCandidatePlans);

        // 在有地鐵的城市確保「地鐵為主、公車為補充」：
        // 1. 若市內移動（>=1.5km）首輪 LEAST_TIME 未命中地鐵方案，補查 LEAST_TRANSFER / LEAST_WALK 尋找地鐵路線
        // 2. 若長距離（>=10km）且未命中高速純地鐵方案（或平均時速 < 28 km/h），同樣補查擇優
        const bestSpeedKmh =
          best && best.totalTime > 0 ? (best.totalDist / 1000) / (best.totalTime / 3600) : 0;
        const shouldSearchMoreSubway =
          !best ||
          (!best.hasSubway && best.totalDist >= 1500) ||
          (best.totalDist >= 10000 && (best.hasBus || bestSpeedKmh < 28));
        if (shouldSearchMoreSubway) {
          const [leastTransferPlans, leastWalkPlans] = await Promise.all([
            queryAmapTransferOnce(AMap, city, originGcj, destGcj, AMap.TransferPolicy?.LEAST_TRANSFER ?? 2),
            queryAmapTransferOnce(AMap, city, originGcj, destGcj, AMap.TransferPolicy?.LEAST_WALK ?? 3),
          ]);
          allCandidatePlans = [...allCandidatePlans, ...leastTransferPlans, ...leastWalkPlans];
          best = selectOptimalTransferPlan(allCandidatePlans);
        }

        if (best) {
          console.info('[TravelMapAmap] Transfer 擇優結果：', {
            city,
            originGcj,
            destGcj,
            candidates: allCandidatePlans.length,
            chosenSubType: best.transitSubType,
            rawMins: Math.round(best.totalTime / 60),
            walkMins: Math.round(best.walkTime / 60),
            distKm: (best.totalDist / 1000).toFixed(1),
          });
          const { polylineWgs84, segmentsWgs84 } = extractTransferSegmentsToWgs84(
            best.plan,
            fromWgs84,
            toWgs84
          );
          let effectiveTimeSec = best.totalTime;
          let usedRailEstimate = false;

          // 扣除因大型場區／機場起訖點無步行道造成的超長步行繞行
          if (best.hasSubway && best.walkDist > 2000 && best.walkTime > 1200) {
            effectiveTimeSec = Math.max(900, best.totalTime - (best.walkTime - 600));
          }
          // 若長距離地鐵方案（>=15km）因夜間查詢或異常轉乘導致時速仍低於 28 km/h，改採 42 km/h 軌道基準並明確標註（估算）
          if (
            best.hasSubway &&
            best.totalDist >= 15000 &&
            (best.totalDist / 1000) / (effectiveTimeSec / 3600) < 28
          ) {
            effectiveTimeSec = Math.round(((best.totalDist / 1000) / 42) * 3600);
            usedRailEstimate = true;
          }

          const noteText = usedRailEstimate
            ? '高德地鐵路線（估算）'
            : best.transitSubType === 'subway'
            ? '高德地鐵優先'
            : best.transitSubType === 'subway_bus'
            ? '地鐵為主・公車接駁'
            : best.transitSubType === 'bus'
            ? '高德公車補充'
            : '高德大眾運輸';
          window.TravelMapCore.recordAmapUsage('route');
          return {
            distanceMeters: best.totalDist,
            durationSeconds: Math.max(60, Math.round(effectiveTimeSec)),
            polylineWgs84,
            segmentsWgs84,
            mode: 'transit',
            transitSubType: best.transitSubType,
            estimated: usedRailEstimate,
            source: 'amap',
            note: noteText,
          };
        }

        // 兩點距離過近或無公交方案時，自動改以 AMap.Walking 畫出步行路線並標註「建議步行」
        return runAmapWalking(AMap, originGcj, destGcj, fromWgs84, toWgs84, '建議步行');
      }

      if (mode === 'driving' && AMap.Driving) {
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('高德駕車規劃逾時')), 8000);
          try {
            const planner = new AMap.Driving({ policy: AMap.DrivingPolicy?.LEAST_TIME || 0 });
            planner.search(originGcj, destGcj, (status, result) => {
              clearTimeout(timer);
              const route = result?.routes?.[0];
              if (status === 'complete' && route) {
                window.TravelMapCore.recordAmapUsage('route');
                resolve({
                  distanceMeters: Math.round(route.distance || 0),
                  durationSeconds: Math.max(60, Math.round(route.time || 0)),
                  polylineWgs84: extractStepsPolylineToWgs84(route.steps, fromWgs84, toWgs84),
                  mode: 'driving',
                  estimated: false,
                  source: 'amap',
                  note: '',
                });
              } else {
                reject(new Error(`高德駕車規劃失敗（${status}）`));
              }
            });
          } catch (err) {
            clearTimeout(timer);
            reject(err);
          }
        });
      }

      return runAmapWalking(AMap, originGcj, destGcj, fromWgs84, toWgs84, '');
    }

    async function geocode(query) {
      const AMap = await ensureAmapSdkLoaded();
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('高德地理編碼逾時')), 8000);
        try {
          const geocoder = new AMap.Geocoder({});
          geocoder.getLocation(query, (status, result) => {
            clearTimeout(timer);
            const loc = result?.geocodes?.[0]?.location;
            if (status === 'complete' && loc) {
              // 僅於查詢成功時計入用量，與 planRoute 口徑一致
              window.TravelMapCore.recordAmapUsage('geocode');
              // (2) 適配器出口轉回 WGS-84，對業務層只準輸出 WGS-84
              const wgs = fromGcjPointToWgs84(loc);
              if (wgs) {
                resolve({
                  lat: wgs.lat,
                  lon: wgs.lon,
                  name: query,
                  address: result.geocodes[0].formattedAddress || '',
                });
                return;
              }
            }
            resolve(null);
          });
        } catch (err) {
          clearTimeout(timer);
          reject(err);
        }
      });
    }

    return {
      name: 'amap',
      label: '高德地圖',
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

  // ==================== AMAP NEARBY POI EXPLORATION (WGS-84 OUTPUT ONLY) ====================
  function ensureAmapPlugins(AMap, pluginNames) {
    return new Promise((resolve) => {
      if (typeof AMap?.plugin === 'function') {
        AMap.plugin(pluginNames, () => resolve());
      } else {
        resolve();
      }
    });
  }

  function haversineKmLocal(lat1, lon1, lat2, lon2) {
    if (window.TravelGeo?.haversineMeters) {
      return window.TravelGeo.haversineMeters(lat1, lon1, lat2, lon2) / 1000;
    }
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function runPlaceSearchQuery(AMap, keyword, city = '') {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve([]), 7000);
      try {
        const ps = new AMap.PlaceSearch({
          city: city || '全国',
          citylimit: false,
          pageSize: 5,
          pageIndex: 1,
        });
        ps.search(keyword, (status, result) => {
          clearTimeout(timer);
          if (status === 'complete' && Array.isArray(result?.poiList?.pois)) {
            resolve(result.poiList.pois);
          } else {
            resolve([]);
          }
        });
      } catch {
        clearTimeout(timer);
        resolve([]);
      }
    });
  }

  function runPlaceSearchNearBy(AMap, typeName, centerGcjLngLat, radiusMeters = 3000) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve([]), 7000);
      try {
        const ps = new AMap.PlaceSearch({
          type: typeName,
          pageSize: 8,
          pageIndex: 1,
        });
        ps.searchNearBy('', centerGcjLngLat, radiusMeters, (status, result) => {
          clearTimeout(timer);
          if (status === 'complete' && Array.isArray(result?.poiList?.pois)) {
            resolve(result.poiList.pois);
          } else {
            resolve([]);
          }
        });
      } catch {
        clearTimeout(timer);
        resolve([]);
      }
    });
  }

  async function searchNearbyPois(query, options = {}) {
    const AMap = await ensureAmapSdkLoaded();
    await ensureAmapPlugins(AMap, ['AMap.PlaceSearch', 'AMap.Geocoder']);

    const radiusMeters = Number(options.radiusMeters) || 3000;
    const cityHint = String(options.city || '').trim();
    const cleanedQuery = String(query || '').trim();
    if (!cleanedQuery) return null;

    // 1. 定位搜尋中心（GCJ-02），先以 PlaceSearch 精準找地標，失敗再以 Geocoder 補位
    const anchorPois = await runPlaceSearchQuery(AMap, cleanedQuery, cityHint);
    let anchorGcj = null;
    let anchorName = cleanedQuery;
    let anchorAddress = '';

    if (anchorPois.length > 0 && anchorPois[0].location) {
      const p0 = anchorPois[0];
      const lng = typeof p0.location.getLng === 'function' ? p0.location.getLng() : Number(p0.location.lng);
      const lat = typeof p0.location.getLat === 'function' ? p0.location.getLat() : Number(p0.location.lat);
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        anchorGcj = [lng, lat];
        anchorName = p0.name || cleanedQuery;
        anchorAddress = p0.address || p0.cityname || '';
      }
    }

    if (!anchorGcj && typeof AMap.Geocoder === 'function') {
      const geoLoc = await new Promise((resolve) => {
        const timer = setTimeout(() => resolve(null), 6000);
        try {
          const geocoder = new AMap.Geocoder({ city: cityHint || '全国' });
          geocoder.getLocation(cleanedQuery, (status, res) => {
            clearTimeout(timer);
            const loc = res?.geocodes?.[0]?.location;
            if (status === 'complete' && loc) {
              const lng = typeof loc.getLng === 'function' ? loc.getLng() : Number(loc.lng);
              const lat = typeof loc.getLat === 'function' ? loc.getLat() : Number(loc.lat);
              resolve(Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : null);
            } else {
              resolve(null);
            }
          });
        } catch {
          clearTimeout(timer);
          resolve(null);
        }
      });
      if (geoLoc) anchorGcj = geoLoc;
    }

    if (!anchorGcj) return null;

    // 轉回 WGS-84 並檢核是否確實為中國大陸境內（境外／港澳台改回 OSM）
    const anchorWgs = fromGcjPointToWgs84(anchorGcj);
    if (!anchorWgs) return null;
    if (window.TravelGeo && !window.TravelGeo.isInChinaMainland(anchorWgs.lat, anchorWgs.lon)) {
      return null;
    }

    window.TravelMapCore.recordAmapUsage('geocode');

    // 2. 並行查詢周邊 3 km 三大類（景點地標 / 美食咖啡 / 公園休閒）
    const [landmarkPois, foodPois, parkPois] = await Promise.all([
      runPlaceSearchNearBy(AMap, '风景名胜', anchorGcj, radiusMeters),
      runPlaceSearchNearBy(AMap, '餐饮服务', anchorGcj, radiusMeters),
      runPlaceSearchNearBy(AMap, '公园广场', anchorGcj, radiusMeters),
    ]);

    const seenNames = new Set();
    const items = [];

    const pushPoi = (poi, group, defaultSpotCat) => {
      const name = String(poi?.name || '').trim();
      if (!name || seenNames.has(name)) return;
      const wgs = fromGcjPointToWgs84(poi.location);
      if (!wgs) return;
      seenNames.add(name);

      const typeStr = String(poi.type || '');
      const spotCategory =
        group === 'food'
          ? /咖啡|茶|甜品|烘焙/.test(`${name} ${typeStr}`)
            ? '咖啡'
            : '美食'
          : defaultSpotCat;

      const distKm = haversineKmLocal(anchorWgs.lat, anchorWgs.lon, wgs.lat, wgs.lon);
      const addrParts = [poi.cityname, poi.adname, poi.address].filter(
        (v) => typeof v === 'string' && v.trim()
      );
      const locationStr = addrParts.join(' ') || anchorAddress || anchorName;
      const typeLabel = typeStr.split(';').slice(-1)[0] || '';
      const descParts = [];
      if (typeLabel) descParts.push(`類別：${typeLabel}`);
      if (poi.address && typeof poi.address === 'string') descParts.push(`地址：${poi.address}`);
      if (poi.tel && typeof poi.tel === 'string') descParts.push(`電話：${poi.tel.split(';')[0]}`);

      items.push({
        name,
        location: locationStr,
        lat: wgs.lat,
        lon: wgs.lon,
        group,
        spotCategory,
        distanceKm: distKm,
        description:
          descParts.join(' · ') ||
          (group === 'food'
            ? '高德精準定位周邊人氣餐飲與咖啡店。'
            : group === 'park'
            ? '高德精準定位周邊公園廣場與休閒步道。'
            : '高德精準定位周邊熱門景點地標。'),
        thumbnail: '',
        sourceUrl: '',
        source: 'amap',
      });
    };

    // 若搜尋目標本身是明確地標（如金陵飯店、某座教堂），也放進首位供直接加入行程
    if (anchorPois[0]?.location) {
      const p0Type = String(anchorPois[0].type || '');
      const p0Group = /餐饮|咖啡|美食/.test(p0Type) ? 'food' : /公园|广场/.test(p0Type) ? 'park' : 'landmark';
      pushPoi(anchorPois[0], p0Group, '景點');
    }

    landmarkPois.forEach((p) => pushPoi(p, 'landmark', '景點'));
    foodPois.forEach((p) => pushPoi(p, 'food', '美食'));
    parkPois.forEach((p) => pushPoi(p, 'park', '景點'));

    if (items.length === 0) return null;
    items.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));

    return {
      areaLabel: anchorName,
      centerWgs84: anchorWgs,
      items: items.slice(0, 18),
      source: 'amap',
    };
  }

  /**
   * 單點 POI／地址高德定位（專供批次補座標使用）：
   * 先以 AMap.PlaceSearch 精準搜地標，失敗再以 AMap.Geocoder 補位；
   * 出口強制透過 fromGcjPointToWgs84 轉回 WGS-84，確保與全站座標系完全一致不偏移。
   */
  function extractExpectedAddressTokens(address) {
    const raw = String(address || '').trim();
    if (!raw) return { districts: [], roads: [], numbers: [], raw: '' };
    const districts = (raw.match(/[\u4e00-\u9fa5]{2,5}(?:区|區|县|縣|市)/g) || [])
      .filter((t) => !/^[中国中國]/.test(t));
    const streets = (raw.match(/[\u4e00-\u9fa5]{2,6}(?:街道|镇|鎮)/g) || []);
    const roads = (raw.match(/[\u4e00-\u9fa5]{2,8}(?:大道|公路|路|街|巷|弄)/g) || []);
    const numbers = (raw.match(/\d{1,5}(?:号|號)/g) || []);
    return {
      districts: [...new Set(districts)],
      streets: [...new Set(streets)],
      roads: [...new Set(roads)],
      numbers: [...new Set(numbers)],
      raw,
    };
  }

  function normalizeCnMatchText(s) {
    return String(s || '')
      .replace(/區/g, '区')
      .replace(/縣/g, '县')
      .replace(/鎮/g, '镇')
      .replace(/號/g, '号')
      .replace(/湯/g, '汤')
      .replace(/寧/g, '宁')
      .replace(/東/g, '东')
      .replace(/門/g, '门')
      .replace(/國/g, '国')
      .replace(/隱/g, '隐')
      .replace(/鐵/g, '铁')
      .replace(/廣/g, '广')
      .replace(/場/g, '场')
      .replace(/館/g, '馆')
      .replace(/灣/g, '湾')
      .replace(/長/g, '长')
      .replace(/開/g, '开')
      .replace(/華/g, '华')
      .replace(/興/g, '兴')
      .replace(/隆/g, '隆')
      .replace(/陽/g, '阳')
      .replace(/雲/g, '云')
      .replace(/蘇/g, '苏')
      .replace(/漢/g, '汉')
      .replace(/慶/g, '庆')
      .replace(/麗/g, '丽')
      .replace(/寶/g, '宝')
      .replace(/鳳/g, '凤')
      .replace(/龍/g, '龙')
      .replace(/園/g, '园')
      .replace(/橋/g, '桥')
      .replace(/驛/g, '驿')
      .replace(/棧/g, '栈')
      .replace(/賓/g, '宾')
      .replace(/莊/g, '庄')
      .toLowerCase();
  }

  function pickBestMatchingPoi(pois, expectedAddress) {
    if (!Array.isArray(pois) || pois.length === 0) return null;
    const tokens = extractExpectedAddressTokens(expectedAddress);
    const hasConstraints =
      tokens.districts.length > 0 || tokens.streets.length > 0 || tokens.roads.length > 0;
    if (!hasConstraints) return pois[0]?.location ? pois[0] : null;

    let bestPoi = null;
    let bestScore = -1;
    let districtMatchedAny = false;

    for (const poi of pois) {
      if (!poi?.location) continue;
      const hay = normalizeCnMatchText(
        [poi.adname, poi.address, poi.name, poi.cityname].filter(Boolean).join(' ')
      );
      const poiDistrict = normalizeCnMatchText(poi.adname || '');
      let score = 0;
      let matchedDistrict = false;
      let matchedRoadOrStreet = false;

      for (const d of tokens.districts) {
        const nd = normalizeCnMatchText(d);
        if (hay.includes(nd) || (poiDistrict && nd.includes(poiDistrict))) {
          score += 5;
          matchedDistrict = true;
          districtMatchedAny = true;
        }
      }
      for (const st of tokens.streets) {
        const nst = normalizeCnMatchText(st);
        const stStem = nst.replace(/(?:街道|镇)$/, '');
        if (hay.includes(nst) || (stStem.length >= 2 && hay.includes(stStem))) {
          score += 4;
          matchedRoadOrStreet = true;
        }
      }
      for (const r of tokens.roads) {
        const nr = normalizeCnMatchText(r);
        if (hay.includes(nr)) {
          score += 4;
          matchedRoadOrStreet = true;
        }
      }
      for (const num of tokens.numbers) {
        if (hay.includes(normalizeCnMatchText(num))) {
          score += 3;
        }
      }

      if ((matchedDistrict || matchedRoadOrStreet) && score > bestScore) {
        bestScore = score;
        bestPoi = poi;
      }
    }

    // 若預期地址明確指定行政區或路段，但所有候選 POI 都完全對不上，回傳 null 讓 Geocoder 接手
    if (bestPoi && bestScore >= 4) {
      if (tokens.districts.length > 0 && !districtMatchedAny && bestScore < 7) {
        return null;
      }
      return bestPoi;
    }
    return null;
  }

  async function geocodeSpotToWgs84(query, cityHint = '', expectedAddress = '') {
    const cleaned = String(query || '').trim();
    const expected = String(expectedAddress || '').trim();
    if (!cleaned && !expected) return null;

    const AMap = await ensureAmapSdkLoaded();
    await ensureAmapPlugins(AMap, ['AMap.PlaceSearch', 'AMap.Geocoder']);

    if (cleaned) {
      const pois = await runPlaceSearchQuery(AMap, cleaned, cityHint);
      const picked = pickBestMatchingPoi(pois, expected);
      if (picked?.location) {
        const wgs = fromGcjPointToWgs84(picked.location);
        if (wgs) {
          window.TravelMapCore.recordAmapUsage('geocode');
          return { lat: wgs.lat, lon: wgs.lon, source: 'amap' };
        }
      }
    }

    if (typeof AMap.Geocoder === 'function') {
      const geoCandidates = [];
      if (expected) {
        const addrQuery =
          cityHint && !expected.includes(cityHint) ? `${cityHint}${expected}` : expected;
        geoCandidates.push(addrQuery);
      }
      if (cleaned && !geoCandidates.includes(cleaned)) {
        geoCandidates.push(cleaned);
      }

      for (const addr of geoCandidates) {
        const wgs = await new Promise((resolve) => {
          const timer = setTimeout(() => resolve(null), 6500);
          try {
            const geocoder = new AMap.Geocoder({ city: cityHint || '全国' });
            geocoder.getLocation(addr, (status, res) => {
              clearTimeout(timer);
              const loc = res?.geocodes?.[0]?.location;
              if (status === 'complete' && loc) {
                const converted = fromGcjPointToWgs84(loc);
                if (converted) {
                  window.TravelMapCore.recordAmapUsage('geocode');
                  resolve({ lat: converted.lat, lon: converted.lon, source: 'amap' });
                  return;
                }
              }
              resolve(null);
            });
          } catch {
            clearTimeout(timer);
            resolve(null);
          }
        });
        if (wgs) return wgs;
      }
    }

    return null;
  }

  window.TravelMapCore?.registerEngine('amap', createAmapEngine);
  window.TravelMapAmap = {
    searchNearbyPois,
    geocodeSpotToWgs84,
  };
})();