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
  function buildExternalAiPrompt(destination, days) {
    const dest = destination || '京都慢旅';
    const dCount = Math.min(Math.max(Number(days) || 3, 1), 30);
    return `請幫我規劃一趟「${dest}」的 ${dCount} 天旅遊行程，行程動線要順路、包含必去景點、在地美食或特色咖啡廳。

請【嚴格只輸出標準 JSON 陣列】，不要加上其他多餘說明文字，每個行程物件格式如下：
[
  {
    "day": 1,
    "time": "09:30",
    "name": "官方正式完整地標名稱（例如：南京博物院、清水寺）",
    "category": "景點體驗",
    "address": "完整城市＋區＋街道門牌地址（例如：南京市玄武區中山東路321號）",
    "lat": 32.0405,
    "lng": 118.8249,
    "notes": "建議停留時間、交通方式或必吃美食備註"
  }
]

規則提醒：
1. day 為數字 1 到 ${dCount}，time 為 24 小時制 HH:MM（例如 09:30、12:30、15:00）。
2. name 必須填寫官方正式完整地標或餐廳名稱，避免籠統描述（如「市區逛街」、「附近午餐」），以便地圖精準定位。
3. address 請盡量提供完整「城市＋行政區＋街道門牌地址」。
4. lat 與 lng 請填寫標準 WGS-84 經緯度數字（選填；若不確定準確座標請直接省略或填 null，系統會自動查詢補齊）。
5. category 只能是以下之一：景點體驗、美食餐飲、購物逛街、住宿入住、航班／班次、通關／交通樞紐、寄放行李、自由／備忘；每天安排 3 到 5 個順路行程即可。`;
  }

  function parseExternalAiJson(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) throw new Error('請先貼上 AI 產出的 JSON 內容。');

    const withoutFences = trimmed
      .replace(/```(?:json)?/gi, '')
      .replace(/```/g, '')
      .trim();

    const candidates = [withoutFences];
    const firstBracket = withoutFences.indexOf('[');
    const lastBracket = withoutFences.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      candidates.push(withoutFences.slice(firstBracket, lastBracket + 1));
    }
    const firstBrace = withoutFences.indexOf('{');
    const lastBrace = withoutFences.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      candidates.push(withoutFences.slice(firstBrace, lastBrace + 1));
    }

    for (const candidate of candidates) {
      try {
        const parsed = JSON.parse(candidate);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && typeof parsed === 'object') {
          const nested = parsed.itinerary || parsed.schedule || parsed.days || parsed.items || parsed.spots;
          if (Array.isArray(nested)) return nested;
        }
      } catch {
        // try next
      }
    }

    throw new Error('無法解析為有效的 JSON 行程陣列，請確認已完整複製 AI 回覆的 [ ... ] 內容。');
  }

  function openAiImportModal() {
    const modal = document.getElementById('ai-import-modal');
    if (!modal) return;

    const trip = app().getState();
    const destInput = document.getElementById('ai-import-destination');
    const daysInput = document.getElementById('ai-import-days');
    const jsonInput = document.getElementById('ai-import-json-input');

    if (destInput && !destInput.value.trim()) {
      destInput.value = trip?.title || '';
    }
    if (daysInput) {
      daysInput.value = String(app().getTripDays() || 3);
    }
    if (jsonInput) jsonInput.value = '';
    document.getElementById('ai-prompt-copied-hint')?.classList.add('hidden');
    document.getElementById('ai-import-error-box')?.classList.add('hidden');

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

    // Step 1: Copy AI Prompt
    document.getElementById('btn-copy-ai-prompt')?.addEventListener('click', async () => {
      const dest = document.getElementById('ai-import-destination')?.value.trim() || '京都慢旅';
      const days = document.getElementById('ai-import-days')?.value || 3;
      const prompt = buildExternalAiPrompt(dest, days);

      try {
        await copyTextToClipboard(prompt);
        document.getElementById('ai-prompt-copied-hint')?.classList.remove('hidden');
        app().showToast('已複製 AI 提問指令，可直接貼到任何免費 AI！', 'success');
      } catch {
        app().showToast('無法自動複製，請確認瀏覽器剪貼簿權限', 'error');
      }
    });

    // Step 2: Parse & Import AI Itinerary JSON
    document.getElementById('btn-parse-ai-import')?.addEventListener('click', () => {
      const raw = document.getElementById('ai-import-json-input')?.value || '';
      const replaceExisting = Boolean(document.getElementById('ai-import-replace-checkbox')?.checked);
      const errBox = document.getElementById('ai-import-error-box');
      if (errBox) errBox.classList.add('hidden');

      try {
        const items =
          typeof app()?.sanitizeAiJsonInput === 'function'
            ? app().sanitizeAiJsonInput(raw)
            : parseExternalAiJson(raw);
        const count = app().importSpotsBatch(items, { replaceExisting });
        if (count === 0) {
          throw new Error('JSON 中未找到包含有效 name 的行程項目。');
        }
        closeAiImportModal();
        app().showToast(`✨ 已匯入 ${count} 個行程，正在背景自動補齊缺漏座標...`, 'success');
        // 匯入完成後立即於背景針對缺漏座標的景點進行批次地理編碼（高德優先轉 WGS-84／OSM 禮貌節流降級）
        window.TravelMapUI?.geocodeMissingSpots?.({ scope: 'all', silentIfNone: true });
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message || 'JSON 格式解析失敗';
          errBox.classList.remove('hidden');
        }
      }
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