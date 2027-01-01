(() => {
  'use strict';

  let searchRadiusMeters = 3000;
  const searchCache = new Map();

  const FILTER_GROUPS = [
    { key: 'all', label: '全部' },
    { key: 'food', label: '🍜 美食餐廳' },
    { key: 'landmark', label: '🏛️ 景點古蹟' },
    { key: 'cafe', label: '☕ 咖啡甜點' },
    { key: 'shopping', label: '🛍️ 購物商圈' },
    { key: 'convenience', label: '🏪 便利商店／藥妝' },
    { key: 'park', label: '🌳 公園休閒' },
  ];

  const GROUP_BADGE_STYLES = {
    landmark: { label: '🏛️ 景點古蹟', bg: 'bg-forest-sage-soft', text: 'text-forest-sage-dark' },
    food: { label: '🍜 美食餐廳', bg: 'bg-forest-rose-soft', text: 'text-forest-rose-dark' },
    cafe: { label: '☕ 咖啡甜點', bg: 'bg-forest-ochre-soft', text: 'text-forest-ochre-dark' },
    shopping: { label: '🛍️ 購物商圈', bg: 'bg-cream-200', text: 'text-ink' },
    convenience: { label: '🏪 便利商店／藥妝', bg: 'bg-forest-slate-soft', text: 'text-forest-slate-dark' },
    park: { label: '🌳 公園休閒', bg: 'bg-forest-slate-soft', text: 'text-forest-slate-dark' },
  };

  const TIME_SLOTS = ['09:30', '11:30', '13:30', '15:30', '17:30', '19:30'];

  let allRecommendations = [];
  let activeFilterGroup = 'all';
  let lastQuery = '';
  let lastAreaLabel = '';
  let lastDataSource = 'osm';
  let lastCenterCoord = null;

  // 中國內地關鍵字判定（明確排除港澳台與常見海外城市，避免誤走高德）
  const NON_MAINLAND_QUERY_RE =
    /香港|澳門|澳门|台灣|台湾|台北|臺北|台中|臺中|台南|臺南|高雄|花蓮|花莲|墾丁|垦丁|東京|东京|京都|大阪|北海道|沖繩|冲绳|福岡|福冈|首爾|首尔|釜山|濟州|济州|曼谷|清邁|清迈|新加坡|吉隆坡|倫敦|伦敦|巴黎|紐約|纽约|雪梨|悉尼|墨爾本|墨尔本/i;
  const MAINLAND_QUERY_RE =
    /中國內地|中国内地|中國大陸|中国大陆|大陸|大陆|北京|上海|廣州|广州|深圳|南京|杭州|蘇州|苏州|成都|重慶|重庆|西安|廈門|厦门|武漢|武汉|長沙|长沙|青島|青岛|珠海|東莞|东莞|桂林|麗江|丽江|三亞|三亚|哈爾濱|哈尔滨|橫琴|横琴|天津|鄭州|郑州|濟南|济南|合肥|福州|昆明|貴陽|贵阳|蘭州|兰州|無錫|无锡|寧波|宁波|溫州|温州|佛山|中山|惠州|江蘇|江苏|浙江|廣東|广东|四川|福建|湖南|湖北|陝西|陕西|山東|山东|雲南|云南/i;

  function shouldUseAmapForSearch(query) {
    if (!window.TravelMapCore?.hasAmapKey?.()) return false;
    if (typeof window.TravelMapAmap?.searchNearbyPois !== 'function') return false;

    const q = String(query || '').trim();
    if (!q) return false;
    if (NON_MAINLAND_QUERY_RE.test(q)) return false;
    if (MAINLAND_QUERY_RE.test(q)) return true;

    const trip = app()?.getState?.();
    if (!trip) return false;
    const country = String(trip.country || '');
    const city = String(trip.destinationCity || '');
    if (NON_MAINLAND_QUERY_RE.test(country) || NON_MAINLAND_QUERY_RE.test(city)) return false;

    const rec = window.TravelMapCore?.detectRecommendedEngine?.(trip);
    return Boolean(rec?.isMainlandTrip);
  }

  function app() {
    return window.TravelApp;
  }

  // ==================== GEO & TEXT HELPERS ====================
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

  function cleanExtract(text, maxLen = 100) {
    const cleaned = String(text || '')
      .replace(/\s+/g, ' ')
      .replace(/（[^）]{40,}）/g, '')
      .trim();
    if (!cleaned) return '';
    return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen).trim()}…` : cleaned;
  }

  function pickOsmName(tags) {
    if (!tags) return '';
    return (
      tags['name:zh-Hant'] ||
      tags['name:zh-TW'] ||
      tags['name:zh'] ||
      tags.name ||
      tags['name:en'] ||
      ''
    ).trim();
  }

  function classifyOsmElement(tags) {
    const amenity = tags.amenity || '';
    const leisure = tags.leisure || '';
    const tourism = tags.tourism || '';
    const historic = tags.historic || '';
    const shop = tags.shop || '';

    if (/^(cafe|bakery|ice_cream)$/.test(amenity) || /^(bakery|pastry|coffee|tea)$/.test(shop)) {
      return { group: 'cafe', spotCategory: '咖啡' };
    }
    if (/^(restaurant|fast_food|food_court)$/.test(amenity)) {
      return { group: 'food', spotCategory: '美食' };
    }
    if (/^(convenience|chemist|pharmacy)$/.test(shop) || amenity === 'pharmacy') {
      return { group: 'convenience', spotCategory: '購物' };
    }
    if (/^(mall|department_store|supermarket|gift|souvenir|clothes)$/.test(shop)) {
      return { group: 'shopping', spotCategory: '購物' };
    }
    if (/^(park|garden|nature_reserve|marina)$/.test(leisure)) {
      return { group: 'park', spotCategory: '景點' };
    }
    if (tourism || historic) {
      return { group: 'landmark', spotCategory: '景點' };
    }
    return { group: 'landmark', spotCategory: '景點' };
  }

  function buildOsmFallbackDescription(tags, group) {
    const parts = [];
    if (tags.cuisine) {
      parts.push(`料理特色：${String(tags.cuisine).replace(/;/g, '、')}`);
    }
    if (tags.opening_hours) {
      parts.push(`營業時間：${tags.opening_hours}`);
    }
    if (tags['addr:street'] || tags['addr:full']) {
      parts.push(`地址參考：${tags['addr:full'] || tags['addr:street']}`);
    }
    if (parts.length > 0) return parts.join(' · ');

    if (group === 'food') return '周邊在地餐飲與咖啡好去處，適合安排用餐或午後歇腳。';
    if (group === 'park') return '周邊綠意公園與休閒步道，適合悠閒散步與感受當地生活氣息。';
    return '周邊真實地標與人氣景點，適合納入行程探索與拍照留念。';
  }

  function inferWikiGroup(title, text) {
    const combined = `${title} ${text}`.toLowerCase();
    if (/公園|庭園|花園|植物園|森林|親水|河濱|綠地|park|garden/.test(combined)) {
      return { group: 'park', spotCategory: '景點' };
    }
    if (/咖啡|餐廳|市場|夜市|美食|茶屋|料理|小吃|cafe|restaurant|market/.test(combined)) {
      return {
        group: 'food',
        spotCategory: /咖啡|茶屋|cafe/.test(combined) ? '咖啡' : '美食',
      };
    }
    return { group: 'landmark', spotCategory: '景點' };
  }

  // ==================== KEYLESS APIs: NOMINATIM + OVERPASS + WIKIPEDIA ====================
  async function geocodeWithNominatim(query) {
    if (typeof window.TravelMapCore?.geocodeNominatim === 'function') {
      return window.TravelMapCore.geocodeNominatim(query, { timeoutMs: 7000 });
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
      const hit = data[0];
      return {
        lat: Number(hit.lat),
        lon: Number(hit.lon),
        displayName: hit.display_name || query,
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchOverpassPois(lat, lon, radius = searchRadiusMeters) {
    const query = `[out:json][timeout:12];
(
  nwr["tourism"~"^(attraction|museum|viewpoint|gallery|theme_park)$"]["name"](around:${radius},${lat},${lon});
  nwr["historic"~"^(monument|memorial|castle|temple|shrine|ruins)$"]["name"](around:${radius},${lat},${lon});
  nwr["amenity"~"^(restaurant|cafe|bakery|ice_cream)$"]["name"](around:${radius},${lat},${lon});
  nwr["shop"~"^(mall|department_store|convenience|chemist|pharmacy|gift)$"]["name"](around:${radius},${lat},${lon});
  nwr["leisure"~"^(park|garden|nature_reserve)$"]["name"](around:${radius},${lat},${lon});
);
out center 60;`;

    const endpoints = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
    ];

    for (const endpoint of endpoints) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!res.ok) continue;
        const json = await res.json();
        if (Array.isArray(json?.elements)) return json.elements;
      } catch {
        clearTimeout(timer);
      }
    }
    return [];
  }

  async function fetchWikiGeoWithImages(lat, lon, radius = searchRadiusMeters) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
    try {
      const url =
        `https://zh.wikipedia.org/w/api.php?action=query&generator=geosearch` +
        `&ggscoord=${lat}|${lon}&ggsradius=${radius}&ggslimit=16` +
        `&prop=extracts|pageimages|coordinates|info&inprop=url&pithumbsize=320` +
        `&exintro=1&explaintext=1&exsentences=2&format=json&origin=*`;
      const res = await fetch(url, { signal: controller ? controller.signal : undefined });
      if (!res.ok) return [];
      const data = await res.json();
      const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
      return pages.filter((p) => p && p.title && !p.title.includes('消歧義'));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchWikiTextSearch(query) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
    try {
      const url =
        `https://zh.wikipedia.org/w/api.php?action=query&generator=search` +
        `&gsrsearch=${encodeURIComponent(query + ' 景點')}&gsrlimit=8` +
        `&prop=extracts|pageimages|coordinates|info&inprop=url&pithumbsize=320` +
        `&exintro=1&explaintext=1&exsentences=2&format=json&origin=*`;
      const res = await fetch(url, { signal: controller ? controller.signal : undefined });
      if (!res.ok) return [];
      const data = await res.json();
      const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
      return pages.filter((p) => p && p.title && !p.title.includes('消歧義'));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function searchNearby3Km(query, presetCoord = null) {
    const geo =
      presetCoord && Number.isFinite(presetCoord.lat) && Number.isFinite(presetCoord.lon)
        ? { lat: presetCoord.lat, lon: presetCoord.lon, displayName: query }
        : await geocodeWithNominatim(query).catch(() => null);
    if (!geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lon)) {
      // Fallback to Wikipedia text search when Nominatim cannot geocode
      const fallbackPages = await fetchWikiTextSearch(query).catch(() => []);
      const items = fallbackPages.slice(0, 8).map((p, idx) => {
        const coord = Array.isArray(p.coordinates) ? p.coordinates[0] : null;
        const { group, spotCategory } = inferWikiGroup(p.title, p.extract || '');
        return {
          name: p.title,
          group,
          spotCategory,
          lat: coord ? Number(coord.lat) : null,
          lon: coord ? Number(coord.lon) : null,
          distanceKm: null,
          location: query,
          suggestedTime: TIME_SLOTS[idx % TIME_SLOTS.length],
          description: cleanExtract(p.extract) || '當地知名旅遊地標。',
          thumbnail: p.thumbnail?.source || '',
          sourceUrl: p.fullurl || '',
        };
      });
      return { areaLabel: query, items };
    }

    const shortArea = geo.displayName.split(',').slice(0, 2).join('・').trim() || query;

    const [overpassElements, wikiPages] = await Promise.all([
      fetchOverpassPois(geo.lat, geo.lon, searchRadiusMeters).catch(() => []),
      fetchWikiGeoWithImages(geo.lat, geo.lon, searchRadiusMeters).catch(() => []),
    ]);

    // Index Wikipedia pages for matching thumbnails & Chinese descriptions
    const wikiRecords = wikiPages.map((p) => {
      const coord = Array.isArray(p.coordinates) ? p.coordinates[0] : null;
      return {
        title: p.title.trim(),
        titleLower: p.title.trim().toLowerCase(),
        lat: coord ? Number(coord.lat) : null,
        lon: coord ? Number(coord.lon) : null,
        extract: cleanExtract(p.extract),
        thumbnail: p.thumbnail?.source || '',
        url: p.fullurl || '',
      };
    });

    function findMatchingWiki(name, lat, lon, wikiTag) {
      const tagTitle = wikiTag ? String(wikiTag).replace(/^[a-z-]+:/i, '').trim().toLowerCase() : '';
      const nameLower = name.toLowerCase();
      return wikiRecords.find((w) => {
        if (tagTitle && w.titleLower === tagTitle) return true;
        if (w.titleLower === nameLower || w.titleLower.includes(nameLower) || nameLower.includes(w.titleLower)) {
          return true;
        }
        if (w.lat !== null && w.lon !== null && haversineKm(lat, lon, w.lat, w.lon) <= 0.12) {
          return true;
        }
        return false;
      });
    }

    const seenNames = new Set();
    const grouped = { landmark: [], food: [], cafe: [], shopping: [], convenience: [], park: [] };
    const maxDistKm = searchRadiusMeters / 1000 + 0.15;

    // 1. Add Wikipedia GeoSearch entries first (rich Chinese intros & thumbnails)
    for (const w of wikiRecords) {
      if (seenNames.has(w.titleLower)) continue;
      if (w.lat === null || w.lon === null) continue;
      const distKm = haversineKm(geo.lat, geo.lon, w.lat, w.lon);
      if (distKm > maxDistKm) continue;

      seenNames.add(w.titleLower);
      const { group, spotCategory } = inferWikiGroup(w.title, w.extract);
      grouped[group].push({
        name: w.title,
        group,
        spotCategory,
        lat: w.lat,
        lon: w.lon,
        distanceKm: distKm,
        location: shortArea,
        description: w.extract || '當地知名旅遊地標，適合納入行程探索與拍照留念。',
        thumbnail: w.thumbnail,
        sourceUrl: w.url,
      });
    }

    // 2. Add OpenStreetMap Overpass POIs (tourism, restaurant/cafe, park)
    for (const el of overpassElements) {
      const tags = el.tags || {};
      const name = pickOsmName(tags);
      if (!name || name.length < 2) continue;

      const nameKey = name.toLowerCase();
      if (seenNames.has(nameKey)) continue;

      const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
      const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon;
      if (typeof lat !== 'number' || typeof lon !== 'number') continue;

      const distKm = haversineKm(geo.lat, geo.lon, lat, lon);
      if (distKm > maxDistKm) continue;

      seenNames.add(nameKey);
      const { group, spotCategory } = classifyOsmElement(tags);
      const matchedWiki = findMatchingWiki(name, lat, lon, tags.wikipedia);

      grouped[group].push({
        name,
        group,
        spotCategory,
        lat,
        lon,
        distanceKm: distKm,
        location: tags['addr:street'] ? `${shortArea}・${tags['addr:street']}` : shortArea,
        description: matchedWiki?.extract || buildOsmFallbackDescription(tags, group),
        thumbnail: matchedWiki?.thumbnail || '',
        sourceUrl: matchedWiki?.url || '',
      });
    }

    // Sort each bucket by distance & keep up to 5 per category
    const balanced = [];
    for (const key of ['landmark', 'food', 'cafe', 'shopping', 'convenience', 'park']) {
      grouped[key].sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
      balanced.push(...grouped[key].slice(0, 5));
    }

    balanced.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));

    return {
      areaLabel: shortArea,
      items: balanced.map((item, idx) => ({
        ...item,
        suggestedTime: TIME_SLOTS[idx % TIME_SLOTS.length],
      })),
    };
  }

  // ==================== RENDERING RESULTS & CATEGORY FILTERS ====================
  function findExistingSpotDay(placeName) {
    const trip = app()?.getState?.();
    if (!trip || !Array.isArray(trip.itinerary) || !placeName) return null;
    const norm = String(placeName).trim().toLowerCase();
    const hit = trip.itinerary.find((s) => {
      const sn = String(s.name || '').trim().toLowerCase();
      return sn === norm || (norm.length >= 3 && sn.includes(norm));
    });
    return hit ? Number(hit.day) || 1 : null;
  }

  function formatDistanceLabel(km) {
    if (typeof km !== 'number' || !Number.isFinite(km)) return '已定位';
    if (km < 1) {
      const m = Math.max(50, Math.round((km * 1000) / 10) * 10);
      const walkMin = Math.max(1, Math.round(m / 75));
      return `距中心 ${m}m · 步行約 ${walkMin} 分鐘`;
    }
    return `距中心 ${(Math.round(km * 10) / 10).toFixed(1)} km`;
  }

  function refreshTripAnchors() {
    const container = document.getElementById('advisor-trip-anchors');
    if (!container || !app()) return;
    const trip = app().getState();
    if (!trip) return;

    const anchors = [];
    const seen = new Set();
    const pushAnchor = (label, query, lat, lon, icon) => {
      const clean = String(label || '').trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      anchors.push({ label: clean, query: query || clean, lat, lon, icon });
    };

    // 1. Hotels from vouchers
    for (const v of trip.vouchers || []) {
      if (v.type === 'hotel' && v.hotelName) {
        pushAnchor(v.hotelName, [trip.destinationCity, v.hotelName].filter(Boolean).join(' '), null, null, '🏨');
      }
    }

    // 2. Active day geocoded spots (up to 4)
    const activeDay = app().getActiveDay ? app().getActiveDay() : 1;
    const daySpots = app().getSortedDaySpots ? app().getSortedDaySpots(activeDay) : [];
    for (const s of daySpots) {
      if (anchors.length >= 6) break;
      if (app().spotNeedsLocation && !app().spotNeedsLocation(s)) continue;
      if (app().isFlightOrIntercitySpot && app().isFlightOrIntercitySpot(s)) continue;
      const hasCoord = typeof s.lat === 'number' && typeof s.lon === 'number' && Number.isFinite(s.lat) && Number.isFinite(s.lon);
      pushAnchor(s.name, [trip.destinationCity, s.name].filter(Boolean).join(' '), hasCoord ? s.lat : null, hasCoord ? s.lon : null, '📍');
    }

    if (anchors.length === 0) {
      container.classList.add('hidden');
      container.classList.remove('flex');
      container.innerHTML = '';
      return;
    }

    container.classList.remove('hidden');
    container.classList.add('flex');
    container.innerHTML =
      '<span class="text-ink-light mr-0.5 shrink-0">行程周邊：</span>' +
      anchors
        .map(
          (a) => `<button type="button" data-advisor-anchor="${app().escapeHtml(a.query)}" data-anchor-label="${app().escapeHtml(a.label)}" ${a.lat !== null ? `data-anchor-lat="${a.lat}" data-anchor-lon="${a.lon}"` : ''} class="min-h-[32px] px-2.5 py-1 rounded-full bg-forest-sage-soft/75 hover:bg-forest-sage text-forest-sage-dark hover:text-white border border-forest-sage/25 transition-colors max-w-[160px] truncate">${a.icon} ${app().escapeHtml(a.label)}</button>`
        )
        .join('');
  }

  function buildDayOptionsHtml() {
    const totalDays = app().getTripDays();
    const activeDay = app().getActiveDay ? app().getActiveDay() : 1;
    let html = '';
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = app().getDateForDay(d);
      html += `<option value="${d}" ${d === activeDay ? 'selected' : ''}>Day ${d}${dateStr ? ` (${app().escapeHtml(dateStr)})` : ''}</option>`;
    }
    return html;
  }

  function refreshDayOptions() {
    const optionsHtml = buildDayOptionsHtml();
    document.querySelectorAll('[data-advisor-day-select]').forEach((sel) => {
      const prev = Number(sel.value);
      sel.innerHTML = optionsHtml;
      if (prev >= 1 && prev <= app().getTripDays()) {
        sel.value = String(prev);
      }
      const idx = sel.dataset.advisorDaySelect;
      const addBtn = document.querySelector(`[data-advisor-add="${idx}"]`);
      if (addBtn && !addBtn.dataset.added) {
        addBtn.textContent = `＋ 加入 Day ${sel.value}`;
      }
    });
  }

  function renderCategoryFilters() {
    const container = document.getElementById('advisor-category-filters');
    if (!container) return;

    container.innerHTML = FILTER_GROUPS.map((fg) => {
      const count =
        fg.key === 'all'
          ? allRecommendations.length
          : allRecommendations.filter((item) => item.group === fg.key).length;
      const isActive = activeFilterGroup === fg.key;
      return `
        <button
          type="button"
          data-advisor-filter="${fg.key}"
          class="px-3 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 ${
            isActive
              ? 'bg-forest-sage text-white shadow-xs'
              : 'bg-cream-100 text-ink-muted border border-cream-300 hover:bg-cream-200 hover:text-ink'
          }"
        >
          <span>${fg.label}</span>
          <span class="text-[10px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/25 text-white' : 'bg-cream-200 text-ink-muted'}">${count}</span>
        </button>
      `;
    }).join('');
  }

  function renderLoadingState(query) {
    const section = document.getElementById('advisor-results-section');
    const meta = document.getElementById('advisor-results-meta');
    const filters = document.getElementById('advisor-category-filters');
    const grid = document.getElementById('advisor-results-grid');
    if (!section || !meta || !grid) return;

    section.classList.remove('hidden');
    if (filters) filters.innerHTML = '';
    const radiusKmLabel = Math.max(1, Math.round(searchRadiusMeters / 1000));
    meta.textContent = `🗺️ 正在搜尋「${query}」周邊 ${radiusKmLabel} 公里內的景點、美食咖啡與公園地標...`;

    grid.innerHTML = Array.from({ length: 4 })
      .map(
        () => `
        <div class="rounded-2xl bg-cream-100/80 border border-cream-200 p-4 space-y-2.5 animate-pulse">
          <div class="flex items-center justify-between gap-2">
            <div class="h-4 w-36 rounded bg-cream-300/80"></div>
            <div class="h-4 w-16 rounded-full bg-cream-200"></div>
          </div>
          <div class="h-3 w-44 rounded bg-cream-200"></div>
          <div class="h-3 w-full rounded bg-cream-200"></div>
        </div>
      `
      )
      .join('');
  }

  function renderFilteredCards() {
    const meta = document.getElementById('advisor-results-meta');
    const grid = document.getElementById('advisor-results-grid');
    if (!meta || !grid) return;

    renderCategoryFilters();

    const visible = allRecommendations
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => activeFilterGroup === 'all' || item.group === activeFilterGroup);

    if (allRecommendations.length === 0) {
      const emptyRadiusKm = Math.max(1, Math.round(searchRadiusMeters / 1000));
      meta.textContent = `查無「${lastQuery}」周邊 ${emptyRadiusKm} 公里內的景點資料`;
      grid.innerHTML = `
        <div class="md:col-span-2 rounded-2xl bg-cream-100 border border-dashed border-cream-300 p-6 text-center text-xs text-ink-muted">
          找不到相關周邊地點，建議改輸入知名城市或地標名稱（例如：京都清水寺、首爾弘大、台北大稻埕、澳門大三巴）。
        </div>
      `;
      return;
    }

    const sourceLabel =
      lastDataSource === 'amap'
        ? '🧭 高德地圖實時資料'
        : lastDataSource === 'osm-fallback'
        ? '🗺️ OSM + Wikipedia 免 Key 資料（高德降級）'
        : '🗺️ OSM + Wikipedia 免 Key 資料';
    const radiusKmLabel = (searchRadiusMeters / 1000).toFixed(0);
    meta.textContent = `${sourceLabel} · 「${lastAreaLabel}」周邊 ${radiusKmLabel} km 共找到 ${allRecommendations.length} 個真實地點`;

    if (visible.length === 0) {
      grid.innerHTML = `
        <div class="md:col-span-2 rounded-2xl bg-cream-100 border border-dashed border-cream-300 p-6 text-center text-xs text-ink-muted">
          此分類目前沒有搜尋結果，請點選「全部」或其他分類瀏覽。
        </div>
      `;
      return;
    }

    const dayOptionsHtml = buildDayOptionsHtml();
    const defaultDay = app().getActiveDay ? app().getActiveDay() : 1;

    grid.innerHTML = visible
      .map(({ item, origIdx }) => {
        const badge = GROUP_BADGE_STYLES[item.group] || GROUP_BADGE_STYLES.landmark;
        const distText = formatDistanceLabel(item.distanceKm);
        const existingDay = findExistingSpotDay(item.name);

        const smartSlot =
          !existingDay && window.TravelRouting?.findBestInsertionSlot
            ? window.TravelRouting.findBestInsertionSlot(
                { name: item.name, category: item.spotCategory || '景點體驗', lat: item.lat, lon: item.lon },
                defaultDay
              )
            : null;
        const slotHintText = smartSlot?.hasCoordsContext
          ? smartSlot.betterDayHint
            ? `🧭 順路插位：${smartSlot.reason}（💡 放 Day ${smartSlot.betterDayHint.day} 更順路）`
            : `🧭 順路插位：${smartSlot.reason}`
          : '';

        return `
          <article class="rounded-2xl bg-cream-100/75 hover:bg-cream-100 border border-cream-300/85 p-4 flex flex-col justify-between gap-3 transition-colors">
            <div class="flex items-start gap-3">
              ${
                item.thumbnail
                  ? `<img
                      src="${app().escapeHtml(item.thumbnail)}"
                      alt="${app().escapeHtml(item.name)}"
                      loading="lazy"
                      class="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 border border-cream-300 bg-cream-200"
                    />`
                  : ''
              }
              <div class="flex-1 min-w-0 space-y-1.5">
                <div class="flex items-start justify-between gap-2">
                  <h3 class="font-serif text-sm sm:text-base font-semibold text-ink leading-snug">
                    ${app().escapeHtml(item.name)}
                  </h3>
                  <span class="text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${badge.bg} ${badge.text}">
                    ${badge.label}
                  </span>
                </div>

                <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-forest-sage-dark font-medium">
                  <span>📍 ${app().escapeHtml(distText)}</span>
                  ${
                    item.sourceUrl && /^https?:\/\//i.test(String(item.sourceUrl).trim())
                      ? `<a href="${app().escapeHtml(String(item.sourceUrl).trim())}" target="_blank" rel="noopener noreferrer" class="text-ink-light hover:text-forest-sage-dark underline underline-offset-2 font-normal">維基百科 ↗</a>`
                      : ''
                  }
                </div>

                <p class="text-xs text-ink/85 leading-relaxed line-clamp-3">
                  ${app().escapeHtml(item.description)}
                </p>
                <div
                  data-advisor-slot-hint="${origIdx}"
                  class="${slotHintText ? '' : 'hidden '}text-[11px] text-forest-sage-dark bg-forest-sage-soft/55 border border-forest-sage/20 rounded-xl px-2.5 py-1 leading-snug"
                >
                  ${app().escapeHtml(slotHintText)}
                </div>
              </div>
            </div>

            <!-- Action Footer: Day Selector + One-Click Add -->
            <div class="pt-2.5 border-t border-cream-200 flex flex-wrap items-center justify-between gap-2">
              <select
                data-advisor-day-select="${origIdx}"
                aria-label="選擇加入天數"
                class="px-2.5 py-1.5 rounded-xl bg-cream-50 border border-cream-300 text-xs text-ink focus:outline-none focus:border-forest-sage cursor-pointer"
              >
                ${dayOptionsHtml}
              </select>

              <button
                type="button"
                data-advisor-add="${origIdx}"
                ${existingDay ? 'data-added="1"' : ''}
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium ${existingDay ? 'bg-forest-slate-dark text-white' : 'bg-forest-sage hover:bg-forest-sage-dark text-white'} transition-colors shrink-0"
              >
                ${existingDay ? `✓ 已排入 Day ${existingDay}` : `＋ 順路加入 Day ${defaultDay}`}
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  async function executeSearch(query, presetCoord = null) {
    const cleaned = String(query || '').trim();
    if (!cleaned) return;
    lastQuery = cleaned;
    lastCenterCoord = presetCoord;
    activeFilterGroup = 'all';

    const preferAmap = shouldUseAmapForSearch(cleaned);
    const cacheKey = `${cleaned}|${presetCoord ? `${presetCoord.lat.toFixed(4)},${presetCoord.lon.toFixed(4)}` : ''}|${searchRadiusMeters}|${preferAmap ? 'amap' : 'osm'}`;
    if (searchCache.has(cacheKey)) {
      const cached = searchCache.get(cacheKey);
      lastAreaLabel = cached.areaLabel;
      lastDataSource = cached.source;
      allRecommendations = cached.items;
      document.getElementById('advisor-results-section')?.classList.remove('hidden');
      renderFilteredCards();
      return;
    }

    const searchBtn = document.getElementById('btn-advisor-search');
    if (searchBtn) searchBtn.disabled = true;
    renderLoadingState(cleaned);

    try {
      let result = null;

      if (preferAmap) {
        try {
          const trip = app()?.getState?.();
          const amapRes = await window.TravelMapAmap.searchNearbyPois(cleaned, {
            city: trip?.destinationCity || '',
            radiusMeters: searchRadiusMeters,
          });
          if (amapRes && Array.isArray(amapRes.items) && amapRes.items.length > 0) {
            result = amapRes;
            lastDataSource = 'amap';
          }
        } catch (amapErr) {
          console.warn('[Advisor] 高德周邊搜尋失敗，將自動降級至 OSM + Wikipedia：', amapErr);
        }
      }

      if (!result) {
        result = await searchNearby3Km(cleaned, presetCoord);
        lastDataSource = preferAmap ? 'osm-fallback' : 'osm';
      }

      lastAreaLabel = result.areaLabel || cleaned;
      allRecommendations = result.items || [];
      searchCache.set(cacheKey, { areaLabel: lastAreaLabel, source: lastDataSource, items: allRecommendations });
      renderFilteredCards();
    } catch (err) {
      console.error('免金鑰地點搜尋失敗：', err);
      const grid = document.getElementById('advisor-results-grid');
      const meta = document.getElementById('advisor-results-meta');
      if (meta) meta.textContent = '搜尋暫時無法連線';
      if (grid) {
        grid.innerHTML = `
          <div class="md:col-span-2 rounded-2xl bg-forest-rose-soft/60 border border-forest-rose/30 p-4 text-xs text-forest-rose-dark">
            目前無法連線至 OpenStreetMap / Wikipedia 服務，請確認網路連線後再試一次。
          </div>
        `;
      }
    } finally {
      if (searchBtn) searchBtn.disabled = false;
    }
  }

  // ==================== KEYLESS EXTERNAL AI IMPORT HELPER ====================
  const AI_WEEKDAY_LABELS = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  let aiPromptMode = 'plan'; // 'plan' | 'convert'
  let aiScopeMode = 'all'; // 'single' | 'range' | 'all'
  let pendingAiImportItems = [];
  let selectedAiImportSet = new Set();
  let aiDayMapping = new Map(); // origAiDay -> targetMyDay
  let aiAutoOffsetApplied = false;
  let aiAutoOffsetFrom = 1;
  let aiAutoOffsetTo = 1;

  function getSelectedAiDayRange() {
    const totalDays = Math.max(1, Number(app()?.getTripDays?.()) || 3);
    const activeDay = Math.min(Math.max(Number(app()?.getActiveDay?.()) || 1, 1), totalDays);
    if (aiScopeMode === 'single') {
      return { startDay: activeDay, endDay: activeDay, totalDays };
    }
    if (aiScopeMode === 'range') {
      const startEl = document.getElementById('ai-import-start-day');
      const endEl = document.getElementById('ai-import-end-day');
      let startDay = Math.min(Math.max(Number(startEl?.value) || activeDay, 1), 30);
      let endDay = Math.min(Math.max(Number(endEl?.value) || startDay, startDay), 30);
      if (endEl && Number(endEl.value) < startDay) {
        endEl.value = String(startDay);
        endDay = startDay;
      }
      return { startDay, endDay, totalDays };
    }
    const daysInput = document.getElementById('ai-import-days');
    const allDays = Math.min(Math.max(Number(daysInput?.value) || totalDays, 1), 30);
    return { startDay: 1, endDay: allDays, totalDays };
  }

  function populateAiRangeSelectors() {
    const startEl = document.getElementById('ai-import-start-day');
    const endEl = document.getElementById('ai-import-end-day');
    if (!startEl || !endEl) return;
    const totalDays = Math.max(1, Number(app()?.getTripDays?.()) || 3);
    const activeDay = Math.min(Math.max(Number(app()?.getActiveDay?.()) || 1, 1), totalDays);
    const esc = app()?.escapeHtml || ((s) => String(s || ''));
    const maxOpt = Math.max(totalDays, 1);
    const prevStart = Number(startEl.value);
    const prevEnd = Number(endEl.value);

    let html = '';
    for (let d = 1; d <= maxOpt; d++) {
      const dateStr = app()?.getDateForDay ? app().getDateForDay(d) : '';
      html += `<option value="${d}">Day ${d}${dateStr ? ` (${esc(dateStr)})` : ''}</option>`;
    }
    startEl.innerHTML = html;
    endEl.innerHTML = html;

    const nextStart = prevStart >= 1 && prevStart <= maxOpt ? prevStart : activeDay;
    const nextEnd =
      prevEnd >= nextStart && prevEnd <= maxOpt ? prevEnd : Math.min(maxOpt, nextStart + 1);
    startEl.value = String(nextStart);
    endEl.value = String(nextEnd);
  }

  function syncAiImportModeRestrictions() {
    const replaceAllLabel = document.getElementById('ai-import-mode-replace-all-label');
    const modeGrid = document.getElementById('ai-import-mode-grid');
    const isFullTrip = aiScopeMode === 'all';
    if (replaceAllLabel) {
      replaceAllLabel.classList.toggle('hidden', !isFullTrip);
    }
    if (modeGrid) {
      modeGrid.classList.toggle('sm:grid-cols-3', isFullTrip);
      modeGrid.classList.toggle('sm:grid-cols-2', !isFullTrip);
    }
    const checked = document.querySelector('input[name="ai-import-mode"]:checked');
    if (!isFullTrip && checked?.value === 'replace_all') {
      const appendRadio = document.querySelector('input[name="ai-import-mode"][value="append"]');
      if (appendRadio) appendRadio.checked = true;
    }
    const activeVal = document.querySelector('input[name="ai-import-mode"]:checked')?.value || 'append';
    document.getElementById('ai-import-replace-warning')?.classList.toggle('hidden', activeVal !== 'replace_all');
    document.getElementById('ai-import-replace-days-note')?.classList.toggle('hidden', activeVal !== 'replace_days');
  }

  function syncAiScopeModeUi() {
    const group = document.getElementById('ai-scope-mode-group');
    const rangeWrap = document.getElementById('ai-scope-range-wrap');
    const daysWrap = document.getElementById('ai-import-days-wrap');
    const destWrap = document.getElementById('ai-import-dest-wrap');
    if (group) {
      group.querySelectorAll('[data-ai-scope-mode]').forEach((btn) => {
        const isActive = btn.dataset.aiScopeMode === aiScopeMode;
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        btn.className = isActive
          ? 'min-h-[34px] px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-all bg-forest-sage text-white shadow-sm truncate'
          : 'min-h-[34px] px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-medium transition-all text-ink-muted hover:text-ink hover:bg-cream-100 truncate';
      });
    }
    if (rangeWrap) {
      rangeWrap.classList.toggle('hidden', aiScopeMode !== 'range');
    }
    const showDaysInput = aiScopeMode === 'all';
    if (daysWrap) {
      daysWrap.classList.toggle('hidden', !showDaysInput);
    }
    if (destWrap) {
      destWrap.classList.toggle('sm:col-span-6', showDaysInput);
      destWrap.classList.toggle('sm:col-span-8', !showDaysInput);
    }
    syncAiImportModeRestrictions();
    refreshAiPromptContextSummary();
  }

  function collectTripPromptContext(rangeOverride = null) {
    const trip = app()?.getState?.();
    const { startDay, endDay } = rangeOverride || getSelectedAiDayRange();
    const spanDays = Math.max(1, endDay - startDay + 1);
    const dayCalendarLines = [];
    const startDate = trip?.startDate || '';
    if (startDate && typeof app()?.getIsoDateForDay === 'function') {
      for (let d = startDay; d <= endDay; d++) {
        const iso = app().getIsoDateForDay(d, trip);
        if (!iso) continue;
        const dt = new Date(`${iso}T12:00:00`);
        const wd = Number.isNaN(dt.getTime()) ? '' : AI_WEEKDAY_LABELS[dt.getDay()];
        dayCalendarLines.push(`Day ${d}：${iso}${wd ? `（${wd}）` : ''}`);
      }
    }

    const vouchers = Array.isArray(trip?.vouchers) ? trip.vouchers : [];
    const flightLines = [];
    const hotelLines = [];
    for (const v of vouchers) {
      if (!v) continue;
      if (v.type === 'flight' || v.type === 'train') {
        const parts = [
          v.title || v.flightNo || v.trainNo || (v.type === 'flight' ? '航班' : '鐵路'),
          v.departDate || v.date || '',
          v.departTime && v.arriveTime ? `${v.departTime}→${v.arriveTime}` : v.departTime || '',
          v.departAirport || v.fromStation || '',
          v.arriveAirport || v.toStation ? `→ ${v.arriveAirport || v.toStation}` : '',
        ].filter(Boolean);
        if (parts.length > 0) flightLines.push(parts.join(' '));
      } else if (v.type === 'hotel' && (v.hotelName || v.title)) {
        const dateRange = v.checkIn && v.checkOut ? `（${v.checkIn} ～ ${v.checkOut}）` : '';
        const addr = v.address ? `，地址：${v.address}` : '';
        hotelLines.push(`${v.hotelName || v.title}${dateRange}${addr}`);
      }
    }

    // Read existing fixed anchors within target days + already-planned spot names on OTHER days
    const itinerary = Array.isArray(trip?.itinerary) ? trip.itinerary : [];
    const existingAnchorsInScope = [];
    const otherDaySpotNames = [];
    const seenOtherNames = new Set();
    for (const s of itinerary) {
      if (!s || !s.name) continue;
      const d = Number(s.day) || 1;
      const isAnchor =
        app()?.isFixedTimeAnchor?.(s) ||
        app()?.isFlightOrIntercitySpot?.(s) ||
        app()?.isHotelCategory?.(s.category) ||
        Boolean(s.hotelRole);
      if (d >= startDay && d <= endDay) {
        if (isAnchor) {
          existingAnchorsInScope.push(`Day ${d} ${s.time || '--:--'} ${s.name}（${s.category || '固定'}）`);
        }
      } else if (aiScopeMode !== 'all') {
        const isSkipDup =
          app()?.isHotelCategory?.(s.category) ||
          app()?.isFlightOrIntercitySpot?.(s) ||
          s.category === '通關／交通樞紐' ||
          s.category === '寄放行李' ||
          s.category === '自由／備忘';
        const cleanName = String(s.name).trim();
        if (!isSkipDup && cleanName && !seenOtherNames.has(cleanName) && otherDaySpotNames.length < 25) {
          seenOtherNames.add(cleanName);
          otherDaySpotNames.push(cleanName);
        }
      }
    }

    const prefs = typeof app()?.getSchedulePrefs === 'function' ? app().getSchedulePrefs(trip) : null;
    const paceLabel = app()?.SCHEDULE_PACE_PRESETS?.[prefs?.pace]?.label || '標準平衡';
    const travelModeMap = { driving: '打車／自駕', transit: '大眾運輸', walking: '步行' };
    const travelModeLabel = travelModeMap[prefs?.travelMode] || '大眾運輸';

    return {
      startDay,
      endDay,
      spanDays,
      dayCalendarLines,
      flightLines,
      hotelLines,
      existingAnchorsInScope,
      otherDaySpotNames,
      paceLabel,
      travelModeLabel,
    };
  }

  function refreshAiPromptContextSummary() {
    const el = document.getElementById('ai-prompt-context-summary');
    if (!el) return;
    const ctx = collectTripPromptContext();
    const scopeText =
      ctx.startDay === ctx.endDay ? `Day ${ctx.startDay}` : `Day ${ctx.startDay}–${ctx.endDay}（${ctx.spanDays} 天）`;
    const pills = [`🎯 範圍：${scopeText}`];
    if (ctx.dayCalendarLines.length > 0) pills.push('📅 含日期星期');
    if (ctx.existingAnchorsInScope.length > 0) pills.push(`🔒 ${ctx.existingAnchorsInScope.length} 個既有錨點`);
    if (ctx.otherDaySpotNames.length > 0) pills.push(`🚫 避開其他天 ${ctx.otherDaySpotNames.length} 站重複`);
    if (ctx.flightLines.length > 0) pills.push(`✈️ ${ctx.flightLines.length} 筆航班`);
    if (ctx.hotelLines.length > 0) pills.push(`🏨 ${ctx.hotelLines.length} 間酒店`);
    pills.push(`⚖️ ${ctx.paceLabel}`);
    el.textContent = pills.join(' · ');
  }

  function syncAiPromptModeUi() {
    const group = document.getElementById('ai-prompt-mode-group');
    const sourceWrap = document.getElementById('ai-import-source-text-wrap');
    if (group) {
      group.querySelectorAll('[data-ai-prompt-mode]').forEach((btn) => {
        const isActive = btn.dataset.aiPromptMode === aiPromptMode;
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        btn.className = isActive
          ? 'min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all bg-forest-sage text-white shadow-sm'
          : 'min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all text-ink-muted hover:text-ink hover:bg-cream-100';
      });
    }
    if (sourceWrap) {
      sourceWrap.classList.toggle('hidden', aiPromptMode !== 'convert');
    }
  }

  function buildExternalAiPrompt(destination, rangeOverride = null, mode = aiPromptMode, sourceText = '') {
    const dest = destination || '京都慢旅';
    const ctx = collectTripPromptContext(rangeOverride);
    const { startDay, endDay, spanDays } = ctx;
    const scopeLabel =
      startDay === endDay
        ? `第 ${startDay} 天（僅 Day ${startDay}）`
        : `第 ${startDay} 天至第 ${endDay} 天（Day ${startDay}–${endDay}，共 ${spanDays} 天）`;
    const dayRuleText =
      startDay === endDay
        ? `day 請固定填數字 ${startDay}`
        : `day 為數字 ${startDay} 到 ${endDay}`;

    const contextLines = [];
    if (ctx.dayCalendarLines.length > 0) {
      contextLines.push(`- 目標日期與星期：${ctx.dayCalendarLines.join('、')}`);
    }
    if (ctx.flightLines.length > 0) {
      contextLines.push(`- 已登記航班／班次：${ctx.flightLines.join('；')}`);
    }
    if (ctx.hotelLines.length > 0) {
      contextLines.push(`- 已登記住宿酒店：${ctx.hotelLines.join('；')}`);
    }
    if (ctx.existingAnchorsInScope.length > 0) {
      contextLines.push(
        `- 目標天數已存在的固定行程（請保留這些時間段，圍繞它們補齊空缺）：${ctx.existingAnchorsInScope.join('；')}`
      );
    }
    if (ctx.otherDaySpotNames.length > 0) {
      contextLines.push(`- 以下景點已安排於其他天，請勿重複推薦：${ctx.otherDaySpotNames.join('、')}`);
    }
    contextLines.push(`- 旅行節奏與市區通勤：${ctx.paceLabel}／以「${ctx.travelModeLabel}」為主`);

    const schemaBlock = `[
  {
    "day": ${startDay},
    "time": "09:30",
    "name": "官方正式完整地標名稱（例如：清水寺、南京博物院）",
    "category": "景點體驗",
    "address": "完整城市＋行政區＋街道門牌地址",
    "durationMins": 90,
    "openTime": "09:00",
    "closeTime": "17:00",
    "closedDays": [1],
    "bookingStatus": "none",
    "isFixed": false,
    "cutoffAlert": "",
    "planB": "",
    "notes": "必看亮點、交通轉乘或必點菜色簡註"
  }
]`;

    const rulesBlock = `格式規則：
1. 請【嚴格只輸出標準 JSON 陣列】，不要加前後解說文字。
2. ${dayRuleText}，time 為 24 小時制 HH:MM；durationMins 為建議停留分鐘數（如 60、90、120）。
3. name 請寫官方正式完整地標或餐廳名稱，address 請盡量提供「城市＋區＋街道地址」。**不需要輸出 lat 或 lng**（手冊會自動依名稱與地址精準定位，避免座標偏差）。
4. category 只能是以下 8 種之一：景點體驗、美食餐飲、購物逛街、住宿入住、航班／班次、通關／交通樞紐、寄放行李、自由／備忘。
5. openTime／closeTime（HH:MM）、closedDays（數字陣列：0=週日, 1=週一…6=週六）、bookingStatus（none/booked/pending/walkin）、isFixed（航班或預約鎖定時段填 true）、cutoffAlert（如「最後入場 16:30」）、planB（雨天備案）皆為選填，不確定可省略或留空。`;

    if (mode === 'convert') {
      const cleanedSrc = String(sourceText || '').trim();
      const bodySection = cleanedSrc
        ? `以下是我想轉換的原始攻略／行程文字：\n"""\n${cleanedSrc}\n"""`
        : `以下是我準備貼上的原始攻略／行程文字（請我貼上後再轉換）：\n"""\n[請在此貼上你的網誌／社團／朋友行程文字]\n"""`;
      return `請幫我把這段「${dest}」${scopeLabel}的旅遊文字行程，整理並轉換成旅行手冊可直接匯入的標準 JSON 陣列，保留原本想去的景點、餐廳與備註，並補齊官方地標名稱、地址、合理時間與建議停留分鐘數。

目前旅程背景：
${contextLines.join('\n')}

${bodySection}

請依以下 JSON 格式輸出：
${schemaBlock}

${rulesBlock}`;
    }

    return `請幫我規劃「${dest}」${scopeLabel}的旅遊行程，動線需地理順路、兼顧必去景點與在地美食／咖啡，並避開景點公休日（請對照下方日期星期）以及配合已登記的航班、酒店與既有固定行程安排時段。

目前旅程背景：
${contextLines.join('\n')}

請依以下 JSON 格式輸出（每天安排 3 到 5 個順路主線行程即可）：
${schemaBlock}

${rulesBlock}`;
  }

  function parseExternalAiJson(rawText) {
    if (typeof app()?.sanitizeAiJsonInput === 'function') {
      return app().sanitizeAiJsonInput(rawText);
    }
    const trimmed = String(rawText || '').trim();
    if (!trimmed) throw new Error('請先貼上 AI 產出的 JSON 內容。');
    const parsed = JSON.parse(trimmed.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim());
    if (Array.isArray(parsed)) return parsed;
    throw new Error('無法解析為有效的 JSON 行程陣列，請確認已完整複製 AI 回覆的 [ ... ] 內容。');
  }

  function resetAiPreviewState() {
    pendingAiImportItems = [];
    selectedAiImportSet = new Set();
    aiDayMapping = new Map();
    aiAutoOffsetApplied = false;
    document.getElementById('ai-import-preview-panel')?.classList.add('hidden');
    document.getElementById('ai-import-offset-banner')?.classList.add('hidden');
    document.getElementById('btn-parse-ai-import')?.classList.add('hidden');
    const previewBtn = document.getElementById('btn-preview-ai-import');
    if (previewBtn) {
      previewBtn.textContent = '🔍 解析並預覽';
      previewBtn.className =
        'min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-forest-sage hover:bg-forest-sage-dark text-white transition-colors';
    }
  }

  function updateAiOffsetBanner() {
    const banner = document.getElementById('ai-import-offset-banner');
    const textEl = document.getElementById('ai-import-offset-text');
    if (!banner || !textEl) return;
    if (!aiAutoOffsetApplied) {
      banner.classList.add('hidden');
      return;
    }
    textEl.textContent = `🧭 已自動將 AI 的 Day ${aiAutoOffsetFrom} 對應至您的 Day ${aiAutoOffsetTo}（可於下方各天標題調整）`;
    banner.classList.remove('hidden');
  }

  function updateAiImportConfirmButton() {
    const confirmBtn = document.getElementById('btn-parse-ai-import');
    const summaryEl = document.getElementById('ai-import-preview-summary');
    const toggleAllBtn = document.getElementById('btn-toggle-ai-select-all');
    const total = pendingAiImportItems.length;
    const selectedCount = selectedAiImportSet.size;
    const targetDaysSet = new Set();
    pendingAiImportItems.forEach((it, idx) => {
      if (selectedAiImportSet.has(idx)) {
        targetDaysSet.add(aiDayMapping.get(it.day) || it.day || 1);
      }
    });
    const sortedDays = Array.from(targetDaysSet).sort((a, b) => a - b);
    const dayRangeText =
      sortedDays.length === 1
        ? `匯入至 Day ${sortedDays[0]}`
        : sortedDays.length > 1
          ? `匯入至 Day ${sortedDays[0]}–${sortedDays[sortedDays.length - 1]}`
          : '未選擇天數';
    const truncNote = pendingAiImportItems._recoveredTruncated
      ? ' · ⚠️ 偵測到尾端截斷，已自動搶救完整項目'
      : '';

    if (summaryEl) {
      summaryEl.textContent = `✓ 解析成功：共 ${total} 站，已勾選 ${selectedCount} 站（${dayRangeText}）${truncNote}`;
    }
    if (toggleAllBtn) {
      toggleAllBtn.textContent = selectedCount === total && total > 0 ? '取消全選' : '全選全部';
    }
    if (confirmBtn) {
      confirmBtn.classList.remove('hidden');
      confirmBtn.disabled = selectedCount === 0;
      confirmBtn.textContent = selectedCount > 0 ? `✨ 確認匯入（${selectedCount} 站）` : '請至少勾選 1 站';
    }
  }

  function renderAiImportPreviewList() {
    const panel = document.getElementById('ai-import-preview-panel');
    const listEl = document.getElementById('ai-import-preview-list');
    const previewBtn = document.getElementById('btn-preview-ai-import');
    if (!panel || !listEl) return;

    const byDay = new Map();
    pendingAiImportItems.forEach((item, idx) => {
      const d = item.day || 1;
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push({ item, idx });
    });

    const sortedAiDays = Array.from(byDay.keys()).sort((a, b) => a - b);
    const tripDays = Math.max(1, Number(app()?.getTripDays?.()) || 3);
    const maxMappedDay = Math.max(tripDays, ...Array.from(aiDayMapping.values()), 7);
    const esc = app()?.escapeHtml || ((s) => String(s || ''));

    listEl.innerHTML = sortedAiDays
      .map((origDay) => {
        const rows = byDay.get(origDay) || [];
        const mappedDay = aiDayMapping.get(origDay) || origDay;
        const allCheckedInDay = rows.every(({ idx }) => selectedAiImportSet.has(idx));
        const someCheckedInDay = rows.some(({ idx }) => selectedAiImportSet.has(idx));

        let targetOptionsHtml = '';
        for (let td = 1; td <= maxMappedDay; td++) {
          const dStr = app()?.getDateForDay ? app().getDateForDay(td) : '';
          targetOptionsHtml += `<option value="${td}" ${td === mappedDay ? 'selected' : ''}>Day ${td}${dStr ? ` (${esc(dStr)})` : ''}</option>`;
        }

        const rowsHtml = rows
          .map(({ item, idx }) => {
            const checked = selectedAiImportSet.has(idx);
            const dupDay = findExistingSpotDay(item.name);
            const metaTags = [];
            if (item.durationMins) metaTags.push(`${item.durationMins}分`);
            if (item.openTime || item.closeTime) metaTags.push(`${item.openTime || '?'}–${item.closeTime || '?'}`);
            if (Array.isArray(item.closedDays) && item.closedDays.length > 0) {
              metaTags.push(`${item.closedDays.map((w) => AI_WEEKDAY_LABELS[w] || w).join('/')}休`);
            }
            if (item.isFixed) metaTags.push('🔒固定');
            if (item.planB) metaTags.push('備案');
            const metaHtml =
              metaTags.length > 0
                ? `<div class="text-[10px] text-ink-muted truncate mt-0.5">${esc(metaTags.join(' · '))}</div>`
                : '';
            const dupHtml =
              dupDay !== null
                ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/30 shrink-0">⚠️ Day ${dupDay} 已有同名</span>`
                : '';
            return `
              <label class="flex items-start gap-2 px-3 py-2 cursor-pointer hover:bg-cream-100/70 transition-colors">
                <input
                  type="checkbox"
                  data-ai-preview-idx="${idx}"
                  ${checked ? 'checked' : ''}
                  class="forest-checkbox mt-0.5 shrink-0"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-mono text-[11px] font-semibold text-forest-sage-dark shrink-0">${esc(item.time)}</span>
                    <span class="text-xs font-medium text-ink truncate">${esc(item.name)}</span>
                    <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-cream-200/90 text-ink-muted shrink-0">${esc(item.category)}</span>
                    ${dupHtml}
                  </div>
                  ${metaHtml}
                </div>
              </label>
            `;
          })
          .join('');

        return `
          <div class="rounded-2xl border border-cream-300/80 bg-cream-50 overflow-hidden">
            <div class="px-3 py-1.5 bg-cream-100 border-b border-cream-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <label class="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-ink">
                <input
                  type="checkbox"
                  data-ai-day-toggle="${origDay}"
                  ${allCheckedInDay ? 'checked' : ''}
                  ${!allCheckedInDay && someCheckedInDay ? 'data-indeterminate="1"' : ''}
                  class="forest-checkbox"
                />
                <span>AI Day ${origDay}（${rows.length} 站）</span>
              </label>
              <div class="inline-flex items-center gap-1.5">
                <span class="text-[10px] text-ink-muted">匯入至</span>
                <select
                  data-ai-day-target="${origDay}"
                  aria-label="選擇 AI Day ${origDay} 要匯入的目標天數"
                  class="safari-field min-h-[26px] px-2 py-0.5 rounded-lg bg-cream-50 border border-cream-300 text-[11px] font-semibold text-forest-sage-dark focus:outline-none focus:border-forest-sage"
                >
                  ${targetOptionsHtml}
                </select>
              </div>
            </div>
            <div class="divide-y divide-cream-200/70">${rowsHtml}</div>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-indeterminate="1"]').forEach((cb) => {
      cb.indeterminate = true;
    });

    panel.classList.remove('hidden');
    if (previewBtn) {
      previewBtn.textContent = '🔄 重新解析';
      previewBtn.className =
        'min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-cream-100 hover:bg-cream-200 border border-cream-300 text-ink transition-colors';
    }
    updateAiOffsetBanner();
    syncAiImportModeRestrictions();
    updateAiImportConfirmButton();
  }

  function runAiJsonPreview() {
    const raw = document.getElementById('ai-import-json-input')?.value || '';
    const errBox = document.getElementById('ai-import-error-box');
    if (errBox) errBox.classList.add('hidden');
    try {
      const items = parseExternalAiJson(raw);
      pendingAiImportItems = items;
      selectedAiImportSet = new Set(items.map((_, idx) => idx));

      // Compute smart day-offset alignment (guard against double-offset if AI already used target day numbers)
      const uniqueAiDays = Array.from(new Set(items.map((it) => it.day || 1))).sort((a, b) => a - b);
      const minAiDay = uniqueAiDays[0] || 1;
      const maxAiDay = uniqueAiDays[uniqueAiDays.length - 1] || 1;
      const { startDay: targetStartDay } = getSelectedAiDayRange();

      aiDayMapping = new Map();
      if (aiScopeMode !== 'all' && targetStartDay > 1 && minAiDay === 1 && maxAiDay < targetStartDay) {
        uniqueAiDays.forEach((d) => {
          aiDayMapping.set(d, targetStartDay + (d - minAiDay));
        });
        aiAutoOffsetApplied = true;
        aiAutoOffsetFrom = minAiDay;
        aiAutoOffsetTo = targetStartDay;
      } else {
        uniqueAiDays.forEach((d) => {
          aiDayMapping.set(d, d);
        });
        aiAutoOffsetApplied = false;
      }

      renderAiImportPreviewList();
      return true;
    } catch (err) {
      resetAiPreviewState();
      if (errBox) {
        errBox.textContent = err.message || 'JSON 格式解析失敗';
        errBox.classList.remove('hidden');
      }
      return false;
    }
  }

  function openAiImportModal() {
    const modal = document.getElementById('ai-import-modal');
    if (!modal) return;

    const trip = app().getState();
    const totalDays = Math.max(1, Number(app().getTripDays()) || 3);
    const activeDay = Math.min(Math.max(Number(app().getActiveDay?.()) || 1, 1), totalDays);
    const activeDaySpots = app().getSortedDaySpots ? app().getSortedDaySpots(activeDay) : [];
    const totalExistingSpots = Array.isArray(trip?.itinerary) ? trip.itinerary.length : 0;

    const destInput = document.getElementById('ai-import-destination');
    const daysInput = document.getElementById('ai-import-days');
    const singleLabel = document.getElementById('ai-scope-single-label');
    const allLabel = document.getElementById('ai-scope-all-label');

    if (destInput && !destInput.value.trim()) {
      destInput.value = trip?.title || '';
    }
    if (daysInput) {
      daysInput.value = String(totalDays);
    }
    if (singleLabel) {
      singleLabel.textContent = `📍 Day ${activeDay}`;
    }
    if (allLabel) {
      allLabel.textContent = `🗺️ 整趟 ${totalDays}天`;
    }

    populateAiRangeSelectors();

    // Smart default scope: when viewing Day > 1 or an empty day in an already-started trip, default to current day
    if (totalDays === 1 || activeDay > 1 || (activeDaySpots.length === 0 && totalExistingSpots > 0)) {
      aiScopeMode = 'single';
    } else {
      aiScopeMode = 'all';
    }

    // 保留未匯入的草稿內容（誤觸關閉不會遺失），僅隱藏舊提示
    document.getElementById('ai-prompt-copied-hint')?.classList.add('hidden');
    document.getElementById('ai-import-error-box')?.classList.add('hidden');
    syncAiPromptModeUi();
    syncAiScopeModeUi();

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeAiImportModal() {
    const modal = document.getElementById('ai-import-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Search Form
    document.getElementById('advisor-search-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('advisor-query-input');
      if (input) executeSearch(input.value);
    });

    // Radius Selector (1 km / 3 km / 5 km)
    document.getElementById('advisor-radius-selector')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-advisor-radius]');
      if (!btn) return;
      const nextRadius = Number(btn.dataset.advisorRadius) || 3000;
      if (nextRadius === searchRadiusMeters) return;
      searchRadiusMeters = nextRadius;
      document.querySelectorAll('#advisor-radius-selector [data-advisor-radius]').forEach((b) => {
        const isAct = Number(b.dataset.advisorRadius) === searchRadiusMeters;
        b.className = isAct
          ? 'px-2 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors'
          : 'px-2 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors';
      });
      const lbl = document.getElementById('btn-advisor-search-label');
      if (lbl) lbl.textContent = `探索 ${Math.round(searchRadiusMeters / 1000)} km`;
      if (lastQuery) executeSearch(lastQuery, lastCenterCoord);
    });

    // Trip Anchor Chips (Hotel & Active Day Spots)
    document.getElementById('advisor-trip-anchors')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-advisor-anchor]');
      if (!btn) return;
      const q = btn.dataset.advisorAnchor;
      const label = btn.dataset.anchorLabel || q;
      const lat = btn.dataset.anchorLat ? Number(btn.dataset.anchorLat) : NaN;
      const lon = btn.dataset.anchorLon ? Number(btn.dataset.anchorLon) : NaN;
      const input = document.getElementById('advisor-query-input');
      if (input) input.value = label;
      const coord = Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
      executeSearch(q, coord);
    });

    // Quick Chips
    document.querySelectorAll('[data-advisor-quick]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const q = chip.dataset.advisorQuick;
        const input = document.getElementById('advisor-query-input');
        if (input) input.value = q;
        executeSearch(q);
      });
    });

    // Collapse results
    document.getElementById('btn-close-advisor-results')?.addEventListener('click', () => {
      document.getElementById('advisor-results-section')?.classList.add('hidden');
    });

    // Category Filter Pills
    document.getElementById('advisor-category-filters')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-advisor-filter]');
      if (!btn) return;
      activeFilterGroup = btn.dataset.advisorFilter;
      renderFilteredCards();
    });

    // Update "+ 順路加入 Day X" button label & Smart Slot hint when Day dropdown changes
    document.getElementById('advisor-results-grid')?.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-advisor-day-select]');
      if (!sel) return;
      const idx = sel.dataset.advisorDaySelect;
      const targetDay = Number(sel.value) || 1;
      const addBtn = document.querySelector(`[data-advisor-add="${idx}"]`);
      if (addBtn) {
        delete addBtn.dataset.added;
        addBtn.textContent = `＋ 順路加入 Day ${targetDay}`;
        addBtn.classList.remove('bg-forest-slate-dark');
        addBtn.classList.add('bg-forest-sage', 'hover:bg-forest-sage-dark');
      }
      const item = allRecommendations[Number(idx)];
      const hintEl = document.querySelector(`[data-advisor-slot-hint="${idx}"]`);
      if (item && hintEl && window.TravelRouting?.findBestInsertionSlot) {
        const slot = window.TravelRouting.findBestInsertionSlot(
          { name: item.name, category: item.spotCategory || '景點體驗', lat: item.lat, lon: item.lon },
          targetDay
        );
        if (slot?.hasCoordsContext) {
          hintEl.textContent = slot.betterDayHint
            ? `🧭 順路插位：${slot.reason}（💡 放 Day ${slot.betterDayHint.day} 更順路）`
            : `🧭 順路插位：${slot.reason}`;
          hintEl.classList.remove('hidden');
        } else {
          hintEl.textContent = '';
          hintEl.classList.add('hidden');
        }
      }
    });

    // One-Click Smart Slot Add to Itinerary (with real lat/lon coordinates)
    document.getElementById('advisor-results-grid')?.addEventListener('click', (e) => {
      const addBtn = e.target.closest('[data-advisor-add]');
      if (!addBtn) return;

      const idx = Number(addBtn.dataset.advisorAdd);
      const item = allRecommendations[idx];
      if (!item) return;

      const daySelect = document.querySelector(`[data-advisor-day-select="${idx}"]`);
      const targetDay = Number(daySelect?.value) || 1;

      const added = app().addSpotToItinerary({
        day: targetDay,
        time: item.suggestedTime || '10:00',
        name: item.name,
        category: item.spotCategory || '景點',
        location: item.location || '',
        lat: item.lat,
        lon: item.lon,
        notes: item.description || '',
        smartInsert: true,
      });

      if (added) {
        addBtn.dataset.added = '1';
        addBtn.textContent = `✓ 已加入 Day ${targetDay}`;
        addBtn.classList.remove('bg-forest-sage', 'hover:bg-forest-sage-dark');
        addBtn.classList.add('bg-forest-slate-dark');

        const slot = added._smartSlot;
        delete added._smartSlot;
        if (slot?.hasCoordsContext && slot.betterDayHint) {
          const alt = slot.betterDayHint;
          app().showToast(`已將「${item.name}」${slot.reason}（改放 Day ${alt.day} 可少繞 ${alt.savedVsTargetKm} km）`, 'success', {
            actionLabel: `改放 Day ${alt.day}`,
            durationMs: 8000,
            onAction: () => {
              app().moveSpotToSmartSlot?.(added.id, alt.day);
              addBtn.textContent = `✓ 已加入 Day ${alt.day}`;
              if (daySelect) daySelect.value = String(alt.day);
            },
          });
        } else if (slot?.hasCoordsContext) {
          app().showToast(`已將「${item.name}」排入 Day ${targetDay}：${slot.reason}`, 'success');
        } else {
          app().showToast(`已將「${item.name}」排入 Day ${targetDay}（已儲存經緯度座標）`, 'success');
        }
      }
    });

    // External AI Import Helper Modal
    document.getElementById('btn-open-ai-import-modal')?.addEventListener('click', openAiImportModal);
    document.getElementById('btn-close-ai-import-modal')?.addEventListener('click', closeAiImportModal);
    document.getElementById('btn-cancel-ai-import-modal')?.addEventListener('click', closeAiImportModal);

    // Prompt Mode Toggle (Plan vs Convert)
    document.getElementById('ai-prompt-mode-group')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ai-prompt-mode]');
      if (!btn) return;
      aiPromptMode = btn.dataset.aiPromptMode === 'convert' ? 'convert' : 'plan';
      syncAiPromptModeUi();
    });

    // 3-Way Scope Mode Toggle (Current Day / Range / Full Trip)
    document.getElementById('ai-scope-mode-group')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ai-scope-mode]');
      if (!btn) return;
      const next = btn.dataset.aiScopeMode;
      aiScopeMode = next === 'single' || next === 'range' ? next : 'all';
      syncAiScopeModeUi();
    });

    document.getElementById('ai-import-start-day')?.addEventListener('change', () => {
      getSelectedAiDayRange();
      refreshAiPromptContextSummary();
    });
    document.getElementById('ai-import-end-day')?.addEventListener('change', () => {
      getSelectedAiDayRange();
      refreshAiPromptContextSummary();
    });
    document.getElementById('ai-import-days')?.addEventListener('change', refreshAiPromptContextSummary);

    // Step 1: Copy AI Prompt
    document.getElementById('btn-copy-ai-prompt')?.addEventListener('click', async () => {
      const dest = document.getElementById('ai-import-destination')?.value.trim() || '京都慢旅';
      const range = getSelectedAiDayRange();
      const sourceText = document.getElementById('ai-import-source-text')?.value || '';
      const prompt = buildExternalAiPrompt(dest, range, aiPromptMode, sourceText);

      try {
        await copyTextToClipboard(prompt);
        document.getElementById('ai-prompt-copied-hint')?.classList.remove('hidden');
        const rangeLabel =
          range.startDay === range.endDay ? `Day ${range.startDay}` : `Day ${range.startDay}–${range.endDay}`;
        app().showToast(
          aiPromptMode === 'convert'
            ? `已複製「${rangeLabel} 攻略文字轉 JSON」指令！`
            : `已複製「${rangeLabel}」脈絡規劃指令，可直接貼給任何免費 AI！`,
          'success'
        );
      } catch {
        app().showToast('無法自動複製，請確認瀏覽器剪貼簿權限', 'error');
      }
    });

    // Step 2: Mobile-friendly Paste & Clear buttons
    document.getElementById('btn-paste-ai-json')?.addEventListener('click', async () => {
      const ta = document.getElementById('ai-import-json-input');
      if (!ta) return;
      try {
        if (!navigator.clipboard || !navigator.clipboard.readText) {
          throw new Error('no-clipboard');
        }
        const clip = await navigator.clipboard.readText();
        if (!clip || !clip.trim()) {
          app().showToast('剪貼簿目前為空', 'info');
          return;
        }
        ta.value = clip;
        runAiJsonPreview();
      } catch {
        ta.focus();
        app().showToast('瀏覽器未開放自動讀取剪貼簿，請於輸入框長按貼上', 'info');
      }
    });

    document.getElementById('btn-clear-ai-json')?.addEventListener('click', () => {
      const ta = document.getElementById('ai-import-json-input');
      if (ta) ta.value = '';
      document.getElementById('ai-import-error-box')?.classList.add('hidden');
      resetAiPreviewState();
    });

    document.getElementById('ai-import-json-input')?.addEventListener('input', () => {
      if (pendingAiImportItems.length > 0) {
        resetAiPreviewState();
      }
    });

    // Step 2A: Parse & Preview
    document.getElementById('btn-preview-ai-import')?.addEventListener('click', () => {
      runAiJsonPreview();
    });

    // Reset auto day-offset back to original AI day numbers
    document.getElementById('btn-reset-ai-day-offset')?.addEventListener('click', () => {
      aiDayMapping.forEach((_val, origDay) => {
        aiDayMapping.set(origDay, origDay);
      });
      aiAutoOffsetApplied = false;
      renderAiImportPreviewList();
    });

    // Preview per-day toggle, target-day dropdown & individual checkboxes
    document.getElementById('ai-import-preview-list')?.addEventListener('change', (e) => {
      const dayToggle = e.target.closest('[data-ai-day-toggle]');
      if (dayToggle) {
        const origDay = Number(dayToggle.dataset.aiDayToggle);
        const shouldCheck = dayToggle.checked;
        pendingAiImportItems.forEach((it, idx) => {
          if ((it.day || 1) === origDay) {
            if (shouldCheck) selectedAiImportSet.add(idx);
            else selectedAiImportSet.delete(idx);
          }
        });
        renderAiImportPreviewList();
        return;
      }

      const dayTargetSel = e.target.closest('[data-ai-day-target]');
      if (dayTargetSel) {
        const origDay = Number(dayTargetSel.dataset.aiDayTarget);
        const nextTarget = Math.min(Math.max(Number(dayTargetSel.value) || origDay, 1), 60);
        aiDayMapping.set(origDay, nextTarget);
        aiAutoOffsetApplied = false;
        updateAiOffsetBanner();
        updateAiImportConfirmButton();
        return;
      }

      const cb = e.target.closest('[data-ai-preview-idx]');
      if (!cb) return;
      const idx = Number(cb.dataset.aiPreviewIdx);
      if (cb.checked) selectedAiImportSet.add(idx);
      else selectedAiImportSet.delete(idx);
      renderAiImportPreviewList();
    });

    document.getElementById('btn-toggle-ai-select-all')?.addEventListener('click', () => {
      const total = pendingAiImportItems.length;
      if (selectedAiImportSet.size === total) {
        selectedAiImportSet.clear();
      } else {
        selectedAiImportSet = new Set(pendingAiImportItems.map((_, idx) => idx));
      }
      renderAiImportPreviewList();
    });

    // 3-Way Import Mode Warning & Anchor Note Toggle
    document.querySelectorAll('input[name="ai-import-mode"]').forEach((radio) => {
      radio.addEventListener('change', syncAiImportModeRestrictions);
    });

    // Step 2B: Confirm Import with mapped target days, anchor protection, priority geocoding & 8s Undo Toast
    document.getElementById('btn-parse-ai-import')?.addEventListener('click', () => {
      if (pendingAiImportItems.length === 0) {
        if (!runAiJsonPreview()) return;
      }
      const chosenItems = [];
      pendingAiImportItems.forEach((item, idx) => {
        if (!selectedAiImportSet.has(idx)) return;
        const mappedDay = aiDayMapping.get(item.day || 1) || item.day || 1;
        chosenItems.push({ ...item, day: mappedDay });
      });
      if (chosenItems.length === 0) {
        app().showToast('請至少勾選 1 個要匯入的景點', 'info');
        return;
      }
      const rawMode = document.querySelector('input[name="ai-import-mode"]:checked')?.value || 'append';
      const importMode = rawMode === 'replace_all' && aiScopeMode !== 'all' ? 'replace_days' : rawMode;
      const result = app().importSpotsBatch(chosenItems, { importMode, preserveAnchors: true });
      const count = typeof result === 'number' ? result : Number(result?.count || 0);
      if (count === 0) {
        app().showToast('未找到可匯入的新景點（或皆與已保留之固定行程重複）', 'info');
        return;
      }

      // Clear draft only after successful import
      const ta = document.getElementById('ai-import-json-input');
      if (ta) ta.value = '';
      resetAiPreviewState();
      closeAiImportModal();

      const affectedDays = Array.isArray(result?.affectedDays) ? result.affectedDays : [];
      const dayLabel =
        affectedDays.length === 1
          ? `Day ${affectedDays[0]}`
          : affectedDays.length > 1
            ? `Day ${affectedDays[0]}–${affectedDays[affectedDays.length - 1]}`
            : '';
      const preservedNote =
        result?.preservedAnchorCount > 0 ? `，已保留 ${result.preservedAnchorCount} 個固定／酒店錨點` : '';
      const modeDesc =
        importMode === 'replace_all'
          ? '（已取代舊行程）'
          : importMode === 'replace_days'
            ? `（已覆蓋 ${dayLabel} 彈性景點${preservedNote}）`
            : dayLabel
              ? `（已排入 ${dayLabel}）`
              : '';
      const undoOpts =
        result?.prevSnapshot && typeof app()?.restoreItinerarySnapshot === 'function'
          ? {
              actionLabel: '復原',
              durationMs: 8000,
              onAction: () => app().restoreItinerarySnapshot(result.prevSnapshot, '已復原 AI 匯入前的行程'),
            }
          : {};
      app().showToast(`✨ 已匯入 ${count} 個行程${modeDesc}，正優先補齊座標...`, 'success', undoOpts);
      window.TravelMapUI?.geocodeMissingSpots?.({
        scope: 'all',
        silentIfNone: true,
        priorityDays: affectedDays,
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const modal = document.getElementById('ai-import-modal');
      if (modal && !modal.classList.contains('hidden')) closeAiImportModal();
    });
  }

  // ==================== INIT ====================
  window.TravelAdvisor = { refreshDayOptions, refreshTripAnchors };

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    refreshTripAnchors();
  });
})();