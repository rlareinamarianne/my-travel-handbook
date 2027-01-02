/**
 * routing.js — 地理編碼、跨城航班／機場地面節點辨識、停留與市內車程估算、單日與全旅程時間軸校準、順路排序及自動順推
 * Extracted from app.js in Phase 4 modular refactoring.
 */
(function () {
  'use strict';

  let d = null;

  function getDeps() {
    if (!d && window.TravelApp?._routingDeps) {
      d = window.TravelApp._routingDeps;
    }
    return d;
  }

  // ==================== GEOCODING ====================
  async function geocodeSpotQuick(query) {
    if (typeof window.TravelMapCore?.geocodeNominatim === 'function') {
      const hit = await window.TravelMapCore.geocodeNominatim(query, { timeoutMs: 7000, minIntervalMs: 1050 });
      return hit ? { lat: hit.lat, lon: hit.lon } : null;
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
      const lat = Number(data[0].lat);
      const lon = Number(data[0].lon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon };
      return null;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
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
    if (isArrivalAirportSpot(spot)) return false;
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
    const deps = getDeps();
    if (!deps || !trip || !Array.isArray(trip.itinerary)) return { added: 0, geocoded: 0 };
    const daySpots = deps.getSortedDaySpots(dayNum, trip);
    if (daySpots.length === 0) return { added: 0, geocoded: 0 };

    let added = 0;
    let geocoded = 0;

    // 1. 先補齊既有地面機場節點的 WGS-84 座標
    for (const s of daySpots) {
      if (isAirportTransferSpot(s) && !deps.hasValidCoords(s)) {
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
    const totalDays = deps.getTripDays();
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
          const depMins = deps.parseTimeToMinutes(s.time);
          const nodeMins = arrMins !== null ? arrMins : depMins !== null ? ceilTo5(depMins + 120) : 14 * 60;
          const arrSpot = {
            id: deps.uid('spot'),
            day: dayNum,
            time: formatMinutesToTime(nodeMins),
            name: `🛬 抵達：${airportName}`,
            category: '通關／交通樞紐',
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
            const depMins = deps.parseTimeToMinutes(s.time);
            const leaveMins = depMins !== null ? ceilTo5(Math.max(30, depMins - 150)) : 8 * 60;
            const depSpot = {
              id: deps.uid('spot'),
              day: dayNum,
              time: formatMinutesToTime(leaveMins),
              name: `🛫 前往：${originAirportName}`,
              category: '通關／交通樞紐',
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
          const depMins = deps.parseTimeToMinutes(s.time);
          const leaveMins = depMins !== null ? ceilTo5(Math.max(30, depMins - 165)) : 12 * 60;
          const depSpot = {
            id: deps.uid('spot'),
            day: dayNum,
            time: formatMinutesToTime(leaveMins),
            name: `🛫 前往：${airportName}`,
            category: '通關／交通樞紐',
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
      const reordered = deps.getSortedDaySpots(dayNum, trip);
      reordered.forEach((sp, idx) => {
        sp.order = idx;
      });
    }

    return { added, geocoded };
  }

  // ==================== DURATION, ANCHOR & TIME HELPERS ====================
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

  function normalizeDurationMins(raw) {
    if (raw === '' || raw === null || raw === undefined) return null;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.min(720, Math.round(n));
  }

  function formatDurationBadgeText(mins) {
    const safe = normalizeDurationMins(mins);
    if (!safe) return '';
    if (safe >= 60 && safe % 30 === 0) {
      const hrs = safe / 60;
      return `停留 ${Number.isInteger(hrs) ? hrs : hrs.toFixed(1)} 小時`;
    }
    return `停留 ${safe} 分`;
  }

  function isFixedTimeAnchor(spot) {
    const deps = getDeps();
    if (!spot) return false;
    if (spot.isFixed === true) return true;
    // 「前往機場／送機」、自動生成的酒店排程節點、以及住宿入住卡片需配合航班抵達與時間軸推算，不鎖死為固定錨點
    if (isAirportTransferSpot(spot) || spot.hotelRole || deps?.isHotelCategory(spot.category)) return false;
    const hasExplicitTime = (deps ? deps.parseTimeToMinutes(spot.time) : null) !== null;
    if (spot.voucherId && hasExplicitTime) return true;
    if (isFlightOrIntercitySpot(spot) && hasExplicitTime) return true;
    return false;
  }

  function isPlanBSpot(spot) {
    return Boolean(spot?.isPlanB === true);
  }

  function resolveHotelBoundaryRole(spot) {
    if (!spot) return '';
    const role = String(spot.hotelRole || '').trim();
    if (role === 'breakfast' || role === 'checkout' || role === 'depart' || role === 'return') {
      return role;
    }
    const deps = getDeps();
    const isHotel =
      Boolean(deps?.isHotelCategory?.(spot.category)) || String(spot.category || '').trim() === '住宿入住';
    if (!isHotel) return '';
    const name = String(spot.name || '').trim();
    if (/酒店早餐|含早餐/.test(name)) return 'breakfast';
    if (/退房|check[\s-]*out/i.test(name)) return 'checkout';
    if (/^(?:🏨\s*)?(?:從.+出發|从.+出发|出發酒店|出发酒店)/.test(name)) return 'depart';
    if (/^(?:🏨\s*)?(?:返回|回酒店|回飯店|回民宿|回住宿)/.test(name)) return 'return';
    return '';
  }

  function isHotelBoundaryNode(spot) {
    const role = resolveHotelBoundaryRole(spot);
    return role === 'depart' || role === 'return' || role === 'breakfast' || role === 'checkout';
  }

  function isRouteAnchorSpot(spot) {
    const deps = getDeps();
    if (!spot) return false;
    if (deps && !deps.spotNeedsLocation(spot)) return true;
    return (
      isFixedTimeAnchor(spot) ||
      isHotelBoundaryNode(spot) ||
      isFlightOrIntercitySpot(spot) ||
      isAirportTransferSpot(spot) ||
      Boolean(deps?.isHubOrTransitCategory(spot.category))
    );
  }

  function roundToNearest5(mins) {
    const clamped = Math.min(Math.max(Number(mins) || 0, 0), 23 * 60 + 55);
    return Math.round(clamped / 5) * 5;
  }

  function ceilTo5(mins) {
    const clamped = Math.min(Math.max(Number(mins) || 0, 0), 23 * 60 + 55);
    return Math.ceil(clamped / 5) * 5;
  }

  function formatMinutesToTime(totalMins) {
    const safe = ceilTo5(totalMins);
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function formatExactMinutesToTime(totalMins, allowOvernight = false) {
    const raw = Math.max(Math.round(Number(totalMins) || 0), 0);
    if (allowOvernight && raw >= 1440) {
      const dayOffset = Math.floor(raw / 1440);
      const rem = raw % 1440;
      const h = Math.floor(rem / 60);
      const m = rem % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} (+${dayOffset})`;
    }
    const safe = Math.min(raw, 23 * 60 + 59);
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function getDefaultStayMinutes(spot) {
    const deps = getDeps();
    const rawCat = String(spot?.category || '').trim();
    if (rawCat === '咖啡') return 45;
    const cat = deps ? deps.normalizeSpotCategory(rawCat || '景點體驗') : rawCat || '景點體驗';
    const metaDur = deps?.SPOT_CATEGORIES?.[cat]?.defaultDurationMins;
    if (typeof metaDur === 'number' && metaDur > 0) return metaDur;
    if (cat === '美食餐飲' || cat === '購物逛街') return 60;
    if (cat === '寄放行李') return 15;
    if (cat === '住宿入住' || cat === '通關／交通樞紐' || cat === '航班／班次') return 30;
    if (cat === '自由／備忘') return 30;
    return 90; // 景點體驗
  }

  function getEffectiveSchedulePrefs(trip = null) {
    const deps = getDeps();
    if (deps?.getSchedulePrefs) return deps.getSchedulePrefs(trip);
    return {
      pace: 'balanced',
      checkinBufferMins: 25,
      travelMode: 'transit',
      fallbackTravelMins: 25,
      onlineRouting: true,
      fallbackHotelName: '',
    };
  }

  function getPacePresetMeta(pace) {
    const deps = getDeps();
    const presets = deps?.SCHEDULE_PACE_PRESETS || {
      relaxed: { maxHours: 9, bufferMins: 15, label: '悠閒慢旅' },
      balanced: { maxHours: 11, bufferMins: 10, label: '標準平衡' },
      intensive: { maxHours: 13.5, bufferMins: 5, label: '特種兵打卡' },
    };
    return presets[pace] || presets.balanced;
  }

  /**
   * 精準解析卡片備註中的停留時長（支援單數與區間，區間取上限確保行程從容不趕路）：
   * - 「建議停留 1.5—2 小時」→ 120 分鐘
   * - 「40—50 分鐘」→ 50 分鐘
   * - 「半小時」→ 30 分鐘
   * 自動排除交通耗時／提前值機等非停留描述（如「乘地鐵約1小時到市區」、「提前2小時抵達」）。
   */
  function parseStayMinutes(spot, trip = null) {
    const boundaryRole = resolveHotelBoundaryRole(spot);
    if (boundaryRole === 'depart' || boundaryRole === 'return') return 0;
    const explicitDur = normalizeDurationMins(spot?.durationMins);
    if (explicitDur) return explicitDur;
    if (spot?.hotelRole === 'checkin' || boundaryRole === 'checkout') {
      return getEffectiveSchedulePrefs(trip).checkinBufferMins;
    }
    if (isArrivalAirportSpot(spot)) {
      const m = String(spot?.notes || '').match(/(?:通關|出站|緩衝|缓冲)[^\d]{0,6}(\d{2,3})\s*(?:分鐘|分钟|分|min)/i);
      if (m && Number(m[1]) >= 15 && Number(m[1]) <= 180) return Number(m[1]);
      return 60;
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

  // ==================== TRAVEL ESTIMATION & TIMELINE CALIBRATION ====================
  function estimateIntracityTravelMinutes(fromSpot, toSpot, resolvedLegs = null, trip = null) {
    const deps = getDeps();
    if (!deps) return 20;
    const prefs = getEffectiveSchedulePrefs(trip);
    const customTransit = deps.normalizeTransitLeg(fromSpot?.transitLeg);
    const isTransitContext = !fromSpot?.legTransportMode || fromSpot.legTransportMode === 'transit';
    const customWalkTotal = isTransitContext ? deps.getTransitLegWalkMinutes(customTransit) : 0;
    if (isTransitContext && customTransit?.minutes) {
      return customTransit.minutes + customWalkTotal;
    }

    const legKey = fromSpot?.id && toSpot?.id ? `${fromSpot.id}->${toSpot.id}` : '';
    if (legKey && resolvedLegs instanceof Map && resolvedLegs.has(legKey)) {
      const exactMins = Number(resolvedLegs.get(legKey)?.durationMins);
      if (Number.isFinite(exactMins) && exactMins > 0) return exactMins;
    }

    if (deps.hasValidCoords(fromSpot) && deps.hasValidCoords(toSpot) && !shouldSkipIntracityLeg(fromSpot, toSpot)) {
      const km = deps.haversineKm(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon);
      const legMode = deps.resolveLegTransportMode(fromSpot, km, trip);
      const engineMode = deps.legModeToEngineMode(legMode);
      if (prefs.onlineRouting !== false) {
        const cached = window.TravelMapCore?.getCachedRoute?.(
          { lat: fromSpot.lat, lon: fromSpot.lon },
          { lat: toSpot.lat, lon: toSpot.lon },
          engineMode,
          trip || deps.getActiveTrip()
        );
        if (cached && Number.isFinite(cached.durationSeconds) && cached.durationSeconds > 0) {
          const baseMins = Math.max(1, Math.round(cached.durationSeconds / 60));
          return legMode === 'transit' ? baseMins + customWalkTotal : baseMins;
        }
      }

      if (legMode === 'walk') {
        return Math.max(2, Math.round((km / 4.5) * 60));
      }
      if (legMode === 'drive') {
        const speedKmh = km > 20 ? 38 : 26;
        return Math.max(3, Math.round((km / speedKmh) * 60) + 4);
      }
      if (isAirportTransferSpot(toSpot) && km <= 120) {
        return Math.max(35, Math.min(85, Math.round((km / 42) * 60))) + customWalkTotal;
      }
      const transitEst =
        km >= 10
          ? Math.max(15, Math.round((km / 42) * 60))
          : Math.max(8, Math.round((km / 26) * 60) + 6);
      return transitEst + customWalkTotal;
    }

    if (isAirportTransferSpot(toSpot)) {
      return 60 + customWalkTotal; // 市區前往機場預設車程 60 分鐘
    }
    return prefs.fallbackTravelMins + customWalkTotal;
  }

  function extractAirportBufferMinutes(spot) {
    const notes = `${spot?.name || ''} ${spot?.notes || ''}`;
    const hrMatch = notes.match(/提前\s*(\d+(?:\.\d+)?)\s*(?:小時|小时|hr|h)/i);
    if (hrMatch) return Math.max(60, Math.min(240, Math.round(Number(hrMatch[1]) * 60)));
    const minMatch = notes.match(/提前\s*(\d{2,3})\s*(?:分鐘|分钟|min)/i);
    if (minMatch) return Math.max(60, Math.min(240, Number(minMatch[1])));
    return 120; // 預設登機緩衝 120 分鐘
  }

  function extractFlightArrivalMinutes(spot) {
    const deps = getDeps();
    if (!deps || !spot || !isFlightOrIntercitySpot(spot)) return null;
    const text = `${spot.notes || ''} ${spot.name || ''}`;
    const m = text.match(/(?:預計抵達|预计抵达|預計到達|预计到达|抵達時間|抵达时间|到達時間|到达时间|抵達|抵达)\s*[:：]?\s*(\d{1,2}:\d{2})/i);
    if (!m) return null;
    return deps.parseTimeToMinutes(m[1]);
  }

  /**
   * 精準區分「航班本身前後銜接」與「同城機場往返市區交通」：
   * - 只要起點或終點本身是跨城航班／高鐵（如 NX128、NX127），該航班「之前」與「之後」緊鄰路段
   *   一律跳過市內大眾運輸／步行／駕車估算，避免出現不合理的市內分鐘數。
   * - 「抵達機場（如南京祿口國際機場T2）→ 市區景點／酒店」與「市區景點 → 前往機場」皆不屬航班本身，
   *   在同城 120 km 範圍內正常計算市內交通。
   */
  function shouldSkipIntracityLeg(fromSpot, toSpot) {
    const deps = getDeps();
    if (!fromSpot || !toSpot) return true;
    if (isFlightOrIntercitySpot(fromSpot) || isFlightOrIntercitySpot(toSpot)) return true;
    if (deps && deps.hasValidCoords(fromSpot) && deps.hasValidCoords(toSpot)) {
      if (deps.haversineKm(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon) > 120) return true;
    }
    return false;
  }

  const CLOSED_WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

  function normalizeClosedDaysArray(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    for (const v of raw) {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 0 && n <= 6) seen.add(n);
    }
    return Array.from(seen);
  }

  function getWeekdayForTripDay(dayNum, trip) {
    const startStr = String(trip?.startDate || '').trim();
    const m = startStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const dNum = Math.max(1, Number(dayNum) || 1);
    const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + (dNum - 1)));
    if (Number.isNaN(dt.getTime())) return null;
    return dt.getUTCDay();
  }

  function isSpotClosedOnDay(spot, dayNum, trip) {
    const closed = normalizeClosedDaysArray(spot?.closedDays);
    if (closed.length === 0) return false;
    const wd = getWeekdayForTripDay(dayNum, trip);
    if (wd === null) return false;
    return closed.includes(wd);
  }

  function findOpenAlternativeDay(spot, currentDay, trip) {
    const deps = getDeps();
    if (!deps || !trip || !spot) return null;
    const totalDays = Math.max(1, Number(deps.getTripDays?.(trip)) || 1);
    const curDay = Math.max(1, Number(currentDay) || 1);
    const openDays = [];
    for (let d = 1; d <= totalDays; d++) {
      if (d === curDay) continue;
      if (!isSpotClosedOnDay(spot, d, trip)) openDays.push(d);
    }
    if (openDays.length === 0) return null;

    let best = null;
    const hasCoords = deps.hasValidCoords(spot);
    for (const d of openDays) {
      let detourKm = 0;
      let insertIndex = null;
      if (hasCoords) {
        const evalRes = evaluateDayInsertionForSpot(spot, d, trip);
        detourKm = Number.isFinite(evalRes?.detourKm) ? evalRes.detourKm : 999;
        insertIndex = evalRes?.insertIndex ?? null;
      }
      const spotCount = deps.getSortedDaySpots(d, trip).filter((s) => !isPlanBSpot(s)).length;
      // 權重：有座標時以順路繞路距離為主，搭配當日景點數與日期鄰近度作微調
      const score = hasCoords
        ? detourKm * 10 + spotCount * 0.8 + Math.abs(d - curDay) * 0.2
        : spotCount * 2 + Math.abs(d - curDay) * 0.5;
      if (!best || score < best.score) {
        const wd = getWeekdayForTripDay(d, trip);
        best = {
          day: d,
          weekday: wd,
          weekdayLabel: wd !== null ? `週${CLOSED_WEEKDAY_LABELS[wd]}` : '',
          detourKm: hasCoords ? detourKm : null,
          insertIndex,
          score,
        };
      }
    }
    return best;
  }

  function collectTimelineDiagnostics(daySpots, trip = null, squeezedSpots = []) {
    const deps = getDeps();
    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);
    const hoursConflicts = [];
    const closedDayConflicts = [];
    let firstStartM = null;
    let lastEndM = null;

    for (const s of daySpots || []) {
      const spotDay = Number(s.day) || Number(deps?.uiState?.activeDay) || 1;
      if (trip && isSpotClosedOnDay(s, spotDay, trip)) {
        const wd = getWeekdayForTripDay(spotDay, trip);
        const wdLabel = wd !== null ? `週${CLOSED_WEEKDAY_LABELS[wd]}` : '';
        const alt = findOpenAlternativeDay(s, spotDay, trip);
        closedDayConflicts.push({
          spotId: s.id,
          spotName: s.name || '未命名景點',
          day: spotDay,
          weekday: wd,
          weekdayLabel: wdLabel,
          altDay: alt ? alt.day : null,
          altWeekdayLabel: alt ? alt.weekdayLabel : '',
        });
      }

      const startM = deps?.parseTimeToMinutes(s.time) ?? null;
      if (startM === null) continue;
      const stayM = parseStayMinutes(s, trip);
      if (firstStartM === null || startM < firstStartM) firstStartM = startM;
      if (lastEndM === null || startM + stayM > lastEndM) lastEndM = startM + stayM;

      const openM = deps?.parseTimeToMinutes(s.openTime) ?? null;
      const closeM = deps?.parseTimeToMinutes(s.closeTime) ?? null;
      const isOvernightVenue = openM !== null && closeM !== null && closeM <= openM;
      const effectiveCloseM = isOvernightVenue ? closeM + 1440 : closeM;
      const effectiveStartM = isOvernightVenue && startM < closeM ? startM + 1440 : startM;
      if (openM !== null && effectiveStartM < openM) {
        hoursConflicts.push(`「${s.name}」預計 ${s.time} 抵達，早於開始營業時間 ${s.openTime}`);
      }
      if (effectiveCloseM !== null && effectiveStartM + stayM > effectiveCloseM) {
        hoursConflicts.push(`「${s.name}」預計停留至 ${formatExactMinutesToTime(effectiveStartM + stayM, true)}，晚於打烊時間 ${s.closeTime}`);
      }
    }

    const closedWarnings = closedDayConflicts.map((c) =>
      c.altDay
        ? `「${c.spotName}」逢${c.weekdayLabel}公休（建議移至 Day ${c.altDay}${c.altWeekdayLabel ? `・${c.altWeekdayLabel}` : ''}）`
        : `「${c.spotName}」逢${c.weekdayLabel}公休`
    );

    const totalSpanMins = firstStartM !== null && lastEndM !== null ? Math.max(0, lastEndM - firstStartM) : 0;
    const overtimeMins = Math.max(0, totalSpanMins - paceMeta.maxHours * 60);
    const allWarnings = [...closedWarnings, ...hoursConflicts, ...squeezedSpots];
    if (overtimeMins > 0) {
      const spanHrs = (totalSpanMins / 60).toFixed(1);
      allWarnings.push(`當日總跨距約 ${spanHrs} 小時，超過目前「${paceMeta.label}」上限（${paceMeta.maxHours} 小時）`);
    }

    return {
      squeezedSpots,
      hoursConflicts,
      closedDayConflicts,
      overtimeMins,
      totalSpanMins,
      paceMeta,
      allWarnings,
    };
  }

  function getMealIdealWindowMinutes(spot) {
    const mealType = String(spot?.mealType || '').trim();
    const name = String(spot?.name || '');
    if (mealType === '早餐' || /早餐|早茶|早午餐|豆漿|油條|早餐店|breakfast|brunch/i.test(name)) {
      return { start: 7 * 60, end: 10 * 60 + 30 };
    }
    if (mealType === '午餐' || /午餐|午飯|lunch/i.test(name)) return { start: 11 * 60 + 30, end: 14 * 60 + 30 };
    if (mealType === '下午茶' || /下午茶|甜點|甜品|咖啡|cafe|coffee|tea/i.test(name)) {
      return { start: 14 * 60, end: 17 * 60 + 30 };
    }
    if (mealType === '晚餐' || /晚餐|晚飯|dinner|居酒屋|燒肉|焼肉/i.test(name)) {
      return { start: 17 * 60 + 30, end: 21 * 60 };
    }
    if (mealType === '宵夜' || /宵夜|夜宵|夜市/i.test(name)) return { start: 21 * 60, end: 24 * 60 };

    // 若未填 mealType 且名稱不含餐期關鍵字，但分類屬美食餐飲：
    // 09:30 前才視為早餐，09:30–14:30 或未填時間預設為正餐午餐時段（避免被誤鎖於 10:00 朝早）
    const cat = String(spot?.category || '').trim();
    if (/美食|餐飲|餐饮|餐廳|餐厅|小吃/.test(cat)) {
      const deps = getDeps();
      const origM = deps?.parseTimeToMinutes(spot?.time) ?? null;
      if (origM !== null) {
        if (origM >= 6 * 60 && origM < 9 * 60 + 30) return { start: 7 * 60, end: 10 * 60 + 30 };
        if (origM >= 9 * 60 + 30 && origM < 14 * 60 + 30) return { start: 11 * 60 + 30, end: 14 * 60 };
        if (origM >= 14 * 60 + 30 && origM < 16 * 60 + 30) return { start: 14 * 60, end: 17 * 60 + 30 };
        if (origM >= 16 * 60 + 30 && origM < 21 * 60) return { start: 17 * 60 + 30, end: 20 * 60 + 30 };
        if (origM >= 21 * 60) return { start: 21 * 60, end: 24 * 60 };
      }
      return { start: 11 * 60 + 30, end: 14 * 60 };
    }
    return null;
  }

  function spotHasTimeObjective(spot) {
    if (!spot) return false;
    const deps = getDeps();
    const hasOpen = deps?.parseTimeToMinutes(spot.openTime) !== null;
    const hasClose = deps?.parseTimeToMinutes(spot.closeTime) !== null;
    return hasOpen || hasClose || Boolean(getMealIdealWindowMinutes(spot));
  }

  /**
   * 評估單段彈性站點排序的雙目標總代價（等價公里數）：
   * - 路徑成本：各相鄰站（含承接前錨點 prevSpot 與銜接下一錨點 nextAnchor）之路網／直線距離總和
   * - 時間窗軟硬懲罰：早到等待、晚於打烊（強懲罰）、早午晚餐理想時段偏移（柔和懲罰）
   */
  function evaluateSegmentObjective(route, nextAnchor, distFn, timeCtx) {
    const deps = getDeps();
    let travelKm = 0;
    if (timeCtx?.prevSpot && deps?.hasValidCoords(timeCtx.prevSpot) && route.length > 0) {
      travelKm += distFn(timeCtx.prevSpot, route[0]);
    }
    for (let i = 0; i < route.length - 1; i++) {
      travelKm += distFn(route[i], route[i + 1]);
    }
    if (nextAnchor && route.length > 0) {
      travelKm += distFn(route[route.length - 1], nextAnchor);
    }
    if (!timeCtx) return travelKm;

    const { trip, paceMeta, resolvedLegs, prevSpot, initialStartMins } = timeCtx;
    let timePenaltyKm = 0;
    let curMins = Number.isFinite(initialStartMins) ? initialStartMins : 9 * 60;

    for (let i = 0; i < route.length; i++) {
      const spot = route[i];
      if (i === 0) {
        if (prevSpot) {
          const prevStart = deps?.parseTimeToMinutes(prevSpot.time);
          const basePrev = prevStart !== null ? prevStart : curMins;
          const prevStay = parseStayMinutes(prevSpot, trip);
          const travel = estimateIntracityTravelMinutes(prevSpot, spot, resolvedLegs, trip);
          const buf = prevStay > 0 && !isArrivalAirportSpot(spot) ? paceMeta.bufferMins : 0;
          curMins = ceilTo5(basePrev + prevStay + travel + buf);
        }
      } else {
        const prev = route[i - 1];
        const prevStay = parseStayMinutes(prev, trip);
        const travel = estimateIntracityTravelMinutes(prev, spot, resolvedLegs, trip);
        const buf = prevStay > 0 ? paceMeta.bufferMins : 0;
        curMins = ceilTo5(curMins + prevStay + travel + buf);
      }

      const openM = deps?.parseTimeToMinutes(spot.openTime) ?? null;
      const closeM = deps?.parseTimeToMinutes(spot.closeTime) ?? null;
      const isOvernight = openM !== null && closeM !== null && closeM <= openM;
      let effectiveStart = curMins;

      if (openM !== null && !isOvernight && effectiveStart < openM) {
        const waitMins = openM - effectiveStart;
        if (waitMins > 15) {
          timePenaltyKm += Math.min(12, (waitMins - 15) * 0.12);
        }
        effectiveStart = openM;
        curMins = openM;
      }

      const stayM = parseStayMinutes(spot, trip);
      if (closeM !== null && !isOvernight && effectiveStart + stayM > closeM) {
        const lateMins = effectiveStart + stayM - closeM;
        // 晚於打烊屬嚴重異常，給予高懲罰促使演算法將早打烊景點往前排
        timePenaltyKm += 12 + lateMins * 0.35;
      }

      const mealWin = getMealIdealWindowMinutes(spot);
      if (mealWin) {
        if (effectiveStart < mealWin.start) {
          timePenaltyKm += Math.min(18, (mealWin.start - effectiveStart) * 0.14);
        } else if (effectiveStart > mealWin.end) {
          timePenaltyKm += Math.min(18, (effectiveStart - mealWin.end) * 0.14);
        }
      }
    }

    return travelKm + timePenaltyKm;
  }

  /**
   * 雙目標 2-opt（＋時間窗存在時啟用單站 Or-opt 搬移）：
   * - 無時間／餐期約束時走 O(1) 邊長差快速 2-opt；
   * - 任一站點具營業時間或餐期時，以「車程距離 × 時間窗懲罰」聯合優化，
   *   自動把早打烊景點與午晚餐排入順路且合理的時段。
   */
  function optimizeSegment2Opt(ordered, nextAnchor, distFn, timeCtx = null) {
    const n = ordered.length;
    if (n < 2) return ordered;
    const useTimeObjective = Boolean(timeCtx && ordered.some((s) => spotHasTimeObjective(s)));
    const fixStart = Boolean(timeCtx?.fixStart !== false);
    const startIdx = fixStart ? 1 : 0;

    if (!useTimeObjective) {
      if (n < 3) return ordered;
      const route = [...ordered];
      let improved = true;
      let passes = 0;

      while (improved && passes < 50) {
        improved = false;
        passes++;
        for (let i = 1; i < n - 1; i++) {
          for (let j = i + 1; j < n; j++) {
            const prevNode = route[i - 1];
            const nodeI = route[i];
            const nodeJ = route[j];
            const afterNode = j < n - 1 ? route[j + 1] : nextAnchor;

            const currentCost =
              distFn(prevNode, nodeI) + (afterNode ? distFn(nodeJ, afterNode) : 0);
            const swappedCost =
              distFn(prevNode, nodeJ) + (afterNode ? distFn(nodeI, afterNode) : 0);

            if (swappedCost + 1e-6 < currentCost) {
              let l = i;
              let r = j;
              while (l < r) {
                const tmp = route[l];
                route[l] = route[r];
                route[r] = tmp;
                l++;
                r--;
              }
              improved = true;
            }
          }
        }
      }
      return route;
    }

    let bestRoute = [...ordered];
    let bestScore = evaluateSegmentObjective(bestRoute, nextAnchor, distFn, timeCtx);
    let improved = true;
    let passes = 0;

    while (improved && passes < 30) {
      improved = false;
      passes++;

      // A. 2-opt 區段反轉
      for (let i = startIdx; i < n - 1; i++) {
        for (let j = i + 1; j < n; j++) {
          const candidate = [...bestRoute];
          let l = i;
          let r = j;
          while (l < r) {
            const tmp = candidate[l];
            candidate[l] = candidate[r];
            candidate[r] = tmp;
            l++;
            r--;
          }
          const score = evaluateSegmentObjective(candidate, nextAnchor, distFn, timeCtx);
          if (score + 1e-4 < bestScore) {
            bestRoute = candidate;
            bestScore = score;
            improved = true;
          }
        }
      }

      // B. 單站 Or-opt 搬移（讓早打烊／午晚餐站點能精準滑入最佳時段）
      if (n <= 18) {
        for (let from = startIdx; from < n; from++) {
          for (let to = startIdx; to < n; to++) {
            if (from === to) continue;
            const candidate = [...bestRoute];
            const [moved] = candidate.splice(from, 1);
            candidate.splice(to, 0, moved);
            const score = evaluateSegmentObjective(candidate, nextAnchor, distFn, timeCtx);
            if (score + 1e-4 < bestScore) {
              bestRoute = candidate;
              bestScore = score;
              improved = true;
            }
          }
        }
      }
    }

    return bestRoute;
  }

  /**
   * 全行程共用的單日時間推算核心（供自動排順路、AI 匯入與一鍵校準全旅程共用）：
   * 1. 固定時間錨點（航班、高鐵、憑證同步項目、明確預約時刻）絕不覆蓋原時間。
   * 2. 「前往機場／送機」依後方航班起飛時間減去「120 分鐘值機緩衝＋往機場車程」回推出發時間。
   * 3. 抵達航班（備註含「預計抵達：HH:MM」）以其抵達時間＋60 分鐘出關取行李作為下一站最早起算點。
   * 4. 一般市內景點依「上一站時間＋parseStayMinutes(上一站)＋兩站交通時間＋節奏緩衝」依序順推（整 5 分鐘），
   *    自動對齊開門時間（openTime），並偵測錨點擠壓、營業時間衝突與當日超時，回傳結構化診斷報告。
   */
  function recalculateDayTimeline(daySpots, trip = null, resolvedLegs = null) {
    const deps = getDeps();
    if (!deps || !Array.isArray(daySpots) || daySpots.length === 0) {
      return collectTimelineDiagnostics([], trip, []);
    }

    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);
    const plannedMins = new Array(daySpots.length).fill(null);
    const lockedFlags = new Array(daySpots.length).fill(false);
    const squeezedSpots = [];

    // 步驟 1：標記固定時間錨點（原時間不可改動）
    for (let i = 0; i < daySpots.length; i++) {
      const s = daySpots[i];
      const mins = deps.parseTimeToMinutes(s.time);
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
        if (isFlightOrIntercitySpot(daySpots[j]) && deps.parseTimeToMinutes(daySpots[j].time) !== null) {
          flightIdx = j;
          break;
        }
      }
      if (flightIdx !== -1) {
        const flightMins = deps.parseTimeToMinutes(daySpots[flightIdx].time);
        const bufferMins = extractAirportBufferMinutes(s);
        const prevSpot = i > 0 ? daySpots[i - 1] : null;
        const travelMins = prevSpot ? estimateIntracityTravelMinutes(prevSpot, s, resolvedLegs, trip) : 60;
        const suggestedLeave = ceilTo5(Math.max(30, flightMins - bufferMins - travelMins));
        plannedMins[i] = Math.min(suggestedLeave, ceilTo5(Math.max(0, flightMins - 30)));
        lockedFlags[i] = true;
      }
    }

    // 步驟 3：由前至後順推非錨點彈性景點時間（以第一站原時間或 09:00 起算）
    for (let i = 0; i < daySpots.length; i++) {
      if (lockedFlags[i]) continue;

      const s = daySpots[i];
      const existingMins = deps.parseTimeToMinutes(s.time);

      // 往後找最近一個已鎖定錨點，作為本彈性景點的時間上限
      let nextBoundMins = null;
      let nextBoundSpot = null;
      for (let j = i + 1; j < daySpots.length; j++) {
        if (lockedFlags[j] && plannedMins[j] !== null) {
          nextBoundMins = plannedMins[j];
          nextBoundSpot = daySpots[j];
          break;
        }
      }

      let targetMins;
      if (i === 0) {
        targetMins = existingMins !== null ? existingMins : 9 * 60;
      } else {
        const prevSpot = daySpots[i - 1];
        const prevFlightArrival = extractFlightArrivalMinutes(prevSpot);
        if (prevFlightArrival !== null) {
          // 跨城抵達航班：若下一站是「抵達機場」地面節點則緊接落地時間；若是市區景點或酒店則加 60 分鐘通關領行李緩衝＋車程
          targetMins = isArrivalAirportSpot(s)
            ? ceilTo5(prevFlightArrival)
            : ceilTo5(prevFlightArrival + 60 + estimateIntracityTravelMinutes(prevSpot, s, resolvedLegs, trip));
        } else {
          const prevMins =
            plannedMins[i - 1] !== null ? plannedMins[i - 1] : deps.parseTimeToMinutes(prevSpot.time) ?? 9 * 60;
          const stayMins = parseStayMinutes(prevSpot, trip);
          const travelMins = estimateIntracityTravelMinutes(prevSpot, s, resolvedLegs, trip);
          const interSpotBuffer =
            stayMins > 0 && s.hotelRole !== 'return' && !isArrivalAirportSpot(s) ? paceMeta.bufferMins : 0;
          targetMins = ceilTo5(prevMins + stayMins + travelMins + interSpotBuffer);
        }
      }

      // 步驟 3.2：若景點設有開門時間（非跨夜營業）且預計過早抵達，自動對齊開門時間（不越過後方固定錨點）
      const openM = deps.parseTimeToMinutes(s.openTime);
      const closeM = deps.parseTimeToMinutes(s.closeTime);
      const isOvernightVenue = openM !== null && closeM !== null && closeM <= openM;
      if (openM !== null && !isOvernightVenue && targetMins < openM) {
        if (nextBoundMins === null || openM < nextBoundMins) {
          targetMins = ceilTo5(openM);
        }
      }

      // 步驟 3.5：檢查是否受後方固定錨點壓縮
      if (nextBoundMins !== null) {
        const ownStay = parseStayMinutes(s, trip);
        if (targetMins >= nextBoundMins) {
          squeezedSpots.push(
            `「${s.name}」預計 ${formatMinutesToTime(targetMins)} 抵達，與後方固定行程「${nextBoundSpot?.name || '固定錨點'}（${formatMinutesToTime(nextBoundMins)}）」重疊而被壓縮`
          );
          const minFloor = i > 0 && plannedMins[i - 1] !== null ? plannedMins[i - 1] + 15 : 0;
          const safeCeiling = Math.max(0, nextBoundMins - 15);
          targetMins = ceilTo5(Math.min(safeCeiling, Math.max(minFloor, nextBoundMins - 30)));
        } else if (ownStay > 0 && targetMins + ownStay > nextBoundMins) {
          squeezedSpots.push(
            `「${s.name}」停留至 ${formatMinutesToTime(targetMins + ownStay)}，將壓縮後方固定行程「${nextBoundSpot?.name || '固定錨點'}（${formatMinutesToTime(nextBoundMins)}）」`
          );
        }
      }

      plannedMins[i] = targetMins;
    }

    // 步驟 4：寫回時間（僅更新非固定錨點項目，固定錨點保留原字串）
    for (let i = 0; i < daySpots.length; i++) {
      if (plannedMins[i] !== null && !isFixedTimeAnchor(daySpots[i])) {
        daySpots[i].time = formatMinutesToTime(plannedMins[i]);
      }
    }

    return collectTimelineDiagnostics(daySpots, trip, squeezedSpots);
  }

  function evaluateDayScheduleHealth(daySpots, trip = null) {
    const deps = getDeps();
    const mainSpots = (Array.isArray(daySpots) ? daySpots : []).filter((s) => !isPlanBSpot(s));
    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);
    if (mainSpots.length === 0) {
      return {
        status: 'empty',
        spotCount: 0,
        totalSpanMins: 0,
        spanHoursText: '0.0',
        paceMeta,
        isOvertime: false,
        overtimeMins: 0,
        overlapCount: 0,
        hasOverlapOrOvertime: false,
        closedDayConflicts: [],
        missingCoordsCount: 0,
        warnings: [],
      };
    }

    if (mainSpots.length < 2) {
      const singleDiag = collectTimelineDiagnostics(mainSpots, trip, []);
      if (singleDiag.closedDayConflicts.length === 0 && singleDiag.hoursConflicts.length === 0) {
        return {
          status: 'empty',
          spotCount: mainSpots.length,
          totalSpanMins: singleDiag.totalSpanMins,
          spanHoursText: (singleDiag.totalSpanMins / 60).toFixed(1),
          paceMeta,
          isOvertime: false,
          overtimeMins: 0,
          overlapCount: 0,
          hasOverlapOrOvertime: false,
          closedDayConflicts: [],
          missingCoordsCount: 0,
          warnings: [],
        };
      }
      return {
        status: 'warn',
        spotCount: mainSpots.length,
        totalSpanMins: singleDiag.totalSpanMins,
        spanHoursText: (singleDiag.totalSpanMins / 60).toFixed(1),
        paceMeta: singleDiag.paceMeta,
        isOvertime: false,
        overtimeMins: 0,
        overlapCount: 0,
        hasOverlapOrOvertime: false,
        closedDayConflicts: singleDiag.closedDayConflicts,
        missingCoordsCount: 0,
        warnings: singleDiag.allWarnings,
      };
    }

    const overlapWarnings = [];
    for (let i = 1; i < mainSpots.length; i++) {
      const prev = mainSpots[i - 1];
      const cur = mainSpots[i];
      if (shouldSkipIntracityLeg(prev, cur)) continue;
      const prevM = deps?.parseTimeToMinutes(prev.time) ?? null;
      const curM = deps?.parseTimeToMinutes(cur.time) ?? null;
      if (prevM === null || curM === null) continue;
      const prevStay = parseStayMinutes(prev, trip);
      if (prevStay > 0 && prevM + prevStay > curM) {
        overlapWarnings.push(
          `「${prev.name}」預計停留至 ${formatExactMinutesToTime(prevM + prevStay, true)}，與下一站「${cur.name}（${cur.time}）」重疊`
        );
      } else if (deps?.hasValidCoords?.(prev) && deps?.hasValidCoords?.(cur)) {
        const legMins =
          getConfiguredTravelMinutesBetween(prev, cur, trip) || estimateIntracityTravelMinutes(prev, cur, trip);
        const arrivalM = prevM + prevStay + legMins;
        if (legMins > 0 && arrivalM - curM > 5) {
          overlapWarnings.push(
            `「${prev.name}」加上車程約 ${legMins} 分鐘後預計 ${formatExactMinutesToTime(arrivalM, true)} 抵達，將趕不上「${cur.name}（${cur.time}）」`
          );
        }
      }
    }

    const diag = collectTimelineDiagnostics(mainSpots, trip, overlapWarnings);
    const missingCoordsCount = mainSpots.filter(
      (s) => deps?.spotNeedsLocation(s) && !deps?.hasValidCoords(s) && !isFlightOrIntercitySpot(s)
    ).length;

    return {
      status: diag.allWarnings.length > 0 ? 'warn' : 'ok',
      spotCount: mainSpots.length,
      totalSpanMins: diag.totalSpanMins,
      spanHoursText: (diag.totalSpanMins / 60).toFixed(1),
      paceMeta: diag.paceMeta,
      isOvertime: diag.overtimeMins > 0,
      overtimeMins: diag.overtimeMins,
      overlapCount: overlapWarnings.length,
      hasOverlapOrOvertime: overlapWarnings.length > 0 || diag.overtimeMins > 0,
      closedDayConflicts: diag.closedDayConflicts || [],
      missingCoordsCount,
      warnings: diag.allWarnings,
    };
  }

  function recalculateActiveDayWithLegs(resolvedLegs, options = {}) {
    const deps = getDeps();
    if (!deps) return;
    const trip = deps.getActiveTrip();
    const daySpots = deps.getSortedDaySpots(deps.uiState.activeDay, trip).filter((s) => !isPlanBSpot(s));
    if (daySpots.length < 2) return;

    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);
    const beforeTimes = daySpots.map((s) => s.time || '');
    const prevSnapshot = options?.fromUserCascade ? deps.captureItinerarySnapshot?.(trip) || null : null;
    const cascadeFromSpotId = options?.cascadeFromSpotId || null;

    if (cascadeFromSpotId) {
      const startIdx = daySpots.findIndex((s) => s.id === cascadeFromSpotId);
      if (startIdx >= 0 && startIdx < daySpots.length - 1) {
        for (let i = startIdx + 1; i < daySpots.length; i++) {
          const cur = daySpots[i];
          if (isFixedTimeAnchor(cur)) continue;

          const prev = daySpots[i - 1];
          const prevFlightArrival = extractFlightArrivalMinutes(prev);
          let nextMins;
          if (prevFlightArrival !== null) {
            nextMins = isArrivalAirportSpot(cur)
              ? ceilTo5(prevFlightArrival)
              : ceilTo5(prevFlightArrival + 60 + estimateIntracityTravelMinutes(prev, cur, resolvedLegs, trip));
          } else {
            const prevMins = deps.parseTimeToMinutes(prev.time) ?? 9 * 60;
            const stayMins = parseStayMinutes(prev, trip);
            const travelMins = estimateIntracityTravelMinutes(prev, cur, resolvedLegs, trip);
            const interSpotBuffer =
              stayMins > 0 && cur.hotelRole !== 'return' && !isArrivalAirportSpot(cur) ? paceMeta.bufferMins : 0;
            nextMins = ceilTo5(prevMins + stayMins + travelMins + interSpotBuffer);
          }

          const openM = deps.parseTimeToMinutes(cur.openTime);
          const closeM = deps.parseTimeToMinutes(cur.closeTime);
          const isOvernightVenue = openM !== null && closeM !== null && closeM <= openM;
          if (openM !== null && !isOvernightVenue && nextMins < openM) {
            nextMins = ceilTo5(openM);
          }
          cur.time = formatMinutesToTime(nextMins);
        }
      }
    } else {
      recalculateDayTimeline(daySpots, trip, resolvedLegs);
    }

    let shiftedCount = 0;
    for (let i = 0; i < daySpots.length; i++) {
      if ((daySpots[i].time || '') !== beforeTimes[i]) shiftedCount++;
    }

    if (shiftedCount > 0) {
      deps.saveState();
      deps.renderItinerary();
      window.TravelMapUI?.refreshTimelineLegs?.({ cascadeTimeline: false });
    }

    if (options?.fromUserCascade) {
      if (shiftedCount > 0) {
        deps.showToast(`已順延後續 ${shiftedCount} 個行程時間`, 'success', prevSnapshot
          ? {
              actionLabel: '復原',
              durationMs: 6500,
              onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, '已復原順延前的行程時間'),
            }
          : undefined);
      } else {
        deps.showToast('後續行程時間無需變動', 'info');
      }
      return;
    }

    if (options?.changedModeLabel) {
      if (shiftedCount > 0) {
        deps.showToast(`已切換為「${options.changedModeLabel}」，並自動順延後續 ${shiftedCount} 個行程時間`);
      } else {
        deps.showToast(`已切換為「${options.changedModeLabel}」`);
      }
    }
  }

  function calibrateDayTimesOnly(tripInput = null, dayNum = null) {
    const deps = getDeps();
    if (!deps) return { calibrated: false, changedCount: 0 };
    const trip = tripInput || deps.getActiveTrip();
    if (!trip) return { calibrated: false, changedCount: 0 };
    const activeDay = Math.max(1, Number(dayNum) || Number(deps.uiState?.activeDay) || 1);
    const allDaySpots = deps.getSortedDaySpots(activeDay, trip);
    const mainSpots = allDaySpots.filter((s) => !isPlanBSpot(s));
    const planBSpots = allDaySpots.filter((s) => isPlanBSpot(s));
    if (mainSpots.length < 2) {
      deps.showToast?.(`Day ${activeDay} 至少需要 2 個景點才能校準時間`, 'info');
      return { calibrated: false, changedCount: 0 };
    }

    const prevSnapshot = deps.captureItinerarySnapshot?.(trip) || null;
    const beforeTimes = new Map(mainSpots.map((s) => [s.id, String(s.time || '')]));
    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);

    const diag = recalculateDayTimeline(mainSpots, trip);
    mainSpots.forEach((spot, idx) => {
      spot.order = idx;
    });
    planBSpots.forEach((spot, offset) => {
      spot.order = mainSpots.length + offset;
    });

    let changedCount = 0;
    mainSpots.forEach((spot) => {
      if ((beforeTimes.get(spot.id) || '') !== String(spot.time || '')) {
        changedCount++;
      }
    });

    if (changedCount === 0) {
      deps.showToast?.(`⏱️ Day ${activeDay} 各站時間已符合「${paceMeta.label}」節奏，無需更動`, 'info');
      return { calibrated: true, changedCount: 0 };
    }

    deps.saveState?.();
    deps.renderAll?.();
    window.TravelMapUI?.refresh?.();

    const undoOpts = prevSnapshot
      ? {
          actionLabel: '復原',
          durationMs: 8000,
          onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, `已復原 Day ${activeDay} 順推前的時間`),
        }
      : {};
    deps.showToast?.(
      `⏱️ 已保留順序並順推 Day ${activeDay} 共 ${changedCount} 站時間（${paceMeta.label}・${paceMeta.bufferMins} 分緩衝）`,
      'success',
      undoOpts
    );

    if (diag?.allWarnings?.length) {
      const sample = diag.allWarnings[0];
      const extra = diag.allWarnings.length > 1 ? `（另有 ${diag.allWarnings.length - 1} 項）` : '';
      deps.showToast?.(`⚠️ 偵測到 ${diag.allWarnings.length} 項提醒：${sample}${extra}`, 'warning', {
        durationMs: 7000,
      });
    }
    return { calibrated: true, changedCount };
  }

  function calibrateAllTripDaysTimes() {
    const deps = getDeps();
    if (!deps) return;
    const trip = deps.getActiveTrip();
    const totalDays = deps.getTripDays();
    const prevSnapshot = deps.captureItinerarySnapshot?.(trip);
    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);
    let calibratedDays = 0;
    const allTripWarnings = [];

    for (let dayIdx = 1; dayIdx <= totalDays; dayIdx++) {
      const allDaySpots = deps.getSortedDaySpots(dayIdx, trip);
      const mainSpots = allDaySpots.filter((s) => !isPlanBSpot(s));
      const planBSpots = allDaySpots.filter((s) => isPlanBSpot(s));
      if (mainSpots.length < 2) continue;
      const diag = recalculateDayTimeline(mainSpots, trip);
      mainSpots.forEach((spot, idx) => {
        spot.order = idx;
      });
      planBSpots.forEach((spot, offset) => {
        spot.order = mainSpots.length + offset;
      });
      if (diag?.allWarnings?.length) {
        diag.allWarnings.forEach((w) => allTripWarnings.push(`Day ${dayIdx}：${w}`));
      }
      calibratedDays++;
    }

    if (calibratedDays === 0) {
      deps.showToast('目前旅程各天尚無需校準的多站行程', 'info');
      return;
    }

    deps.saveState();
    deps.renderAll();
    window.TravelMapUI?.refresh?.();
    deps.showToast(
      `⏱️ 已完成全旅程共 ${calibratedDays} 天的時間校準（${paceMeta.label}・${paceMeta.bufferMins} 分緩衝）`,
      'success',
      prevSnapshot
        ? {
            actionLabel: '復原',
            durationMs: 8000,
            onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, '已復原校準前的全旅程時間'),
          }
        : {}
    );

    if (allTripWarnings.length > 0) {
      const sample = allTripWarnings[0];
      const extra = allTripWarnings.length > 1 ? `（另有 ${allTripWarnings.length - 1} 項）` : '';
      deps.showToast(`⚠️ 校準偵測到 ${allTripWarnings.length} 項提醒：${sample}${extra}`, 'warning', {
        durationMs: 7000,
      });
    }
  }

  function resolveMatrixModeForTrip(trip) {
    const prefs = getEffectiveSchedulePrefs(trip);
    if (prefs.travelMode === 'drive') return 'driving';
    if (prefs.travelMode === 'walk') return 'walking';
    return 'transit';
  }

  function makeMatrixDistanceFn(travelMatrix, deps) {
    return (a, b) => {
      if (!a || !b) return 0;
      if (travelMatrix instanceof Map && a.id && b.id) {
        const entry = travelMatrix.get(`${a.id}->${b.id}`);
        if (entry && Number.isFinite(entry.distanceKm) && entry.distanceKm >= 0) {
          return entry.distanceKm;
        }
      }
      return deps.haversineKm(a.lat, a.lon, b.lat, b.lon);
    };
  }

  // ==================== UNIFIED ROUTE OPTIMIZER (SINGLE SOURCE FOR PREVIEW & APPLY) ====================
  function planOptimizedDayRoute(daySpots, options = {}) {
    const deps = getDeps();
    const trip = options?.trip || deps?.getActiveTrip?.() || null;
    const startMode = options?.startMode || 'auto';
    const customStartId = options?.customStartId || '';
    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);

    const safeInput = Array.isArray(daySpots) ? daySpots.filter((s) => !isPlanBSpot(s)) : [];
    const beforeById = new Map();
    safeInput.forEach((s, idx) => {
      beforeById.set(s.id, { idx, time: s.time || '' });
    });

    // 若呼叫端未傳入 travelMatrix，主動檢查 L1 本機 7 天路網快取（同步零延遲）
    let travelMatrix = options?.travelMatrix instanceof Map ? options.travelMatrix : null;
    if (!travelMatrix && prefs.onlineRouting !== false && window.TravelMapCore?.getCachedTravelMatrixSync) {
      const geoCandidates = safeInput.filter((s) => deps?.hasValidCoords(s) && !isFlightOrIntercitySpot(s));
      if (geoCandidates.length >= 2) {
        const cachedSync = window.TravelMapCore.getCachedTravelMatrixSync(
          geoCandidates,
          resolveMatrixModeForTrip(trip),
          { fullMatrix: true }
        );
        if (cachedSync?.pairs?.size > 0) {
          travelMatrix = cachedSync.pairs;
        }
      }
    }

    const clonedSpots = safeInput.map((s) => ({ ...s }));

    // 強制還原當日酒店頭尾語意邊界（自動修正曾被舊版排錯在半途的「返回酒店」或掉到中後段的「從酒店出發」；
    // 若使用者明確勾選 isFixed === true，例如午後回酒店午休，則尊重其手動鎖定位置）
    const startBoundaryItems = [];
    const endBoundaryItems = [];
    const middleItems = [];
    const startPriority = { breakfast: 0, checkout: 1, depart: 2 };
    for (const spot of clonedSpots) {
      const bRole = resolveHotelBoundaryRole(spot);
      if (!spot.isFixed && (bRole === 'breakfast' || bRole === 'checkout' || bRole === 'depart')) {
        startBoundaryItems.push(spot);
      } else if (!spot.isFixed && bRole === 'return') {
        endBoundaryItems.push(spot);
      } else {
        middleItems.push(spot);
      }
    }
    startBoundaryItems.sort(
      (a, b) => (startPriority[resolveHotelBoundaryRole(a)] ?? 9) - (startPriority[resolveHotelBoundaryRole(b)] ?? 9)
    );

    let tailFlightSplitIdx = middleItems.length;
    while (
      tailFlightSplitIdx > 0 &&
      (isFlightOrIntercitySpot(middleItems[tailFlightSplitIdx - 1]) ||
        isAirportTransferSpot(middleItems[tailFlightSplitIdx - 1]))
    ) {
      tailFlightSplitIdx--;
    }
    let headFlightSplitIdx = 0;
    while (
      headFlightSplitIdx < tailFlightSplitIdx &&
      (isFlightOrIntercitySpot(middleItems[headFlightSplitIdx]) ||
        isArrivalAirportSpot(middleItems[headFlightSplitIdx]))
    ) {
      headFlightSplitIdx++;
    }

    const canonicalSpots = [
      ...middleItems.slice(0, headFlightSplitIdx),
      ...startBoundaryItems,
      ...middleItems.slice(headFlightSplitIdx, tailFlightSplitIdx),
      ...endBoundaryItems,
      ...middleItems.slice(tailFlightSplitIdx),
    ];

    const segments = [];
    let currentFlex = [];
    for (const spot of canonicalSpots) {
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

    const distFn = makeMatrixDistanceFn(travelMatrix, deps);
    const finalOrder = [];
    let totalKm = 0;
    let anchorCount = 0;
    let optimizedBlocks = 0;
    let matrixLegHits = 0;
    let totalMeasuredLegs = 0;
    const timeWindowSpotCount = safeInput.filter((s) => spotHasTimeObjective(s)).length;

    const firstStartMins =
      deps?.parseTimeToMinutes(safeInput[0]?.time) ??
      9 * 60;

    for (let segIdx = 0; segIdx < segments.length; segIdx++) {
      const seg = segments[segIdx];
      if (seg.type === 'anchor') {
        if (!isHotelBoundaryNode(seg.item)) anchorCount++;
        finalOrder.push(seg.item);
        continue;
      }

      const block = seg.items;
      const withCoords = block.filter((s) => deps?.hasValidCoords(s));
      const withoutCoords = block.filter((s) => !deps?.hasValidCoords(s));
      if (withCoords.length < 2) {
        block.forEach((s) => finalOrder.push(s));
        continue;
      }

      optimizedBlocks++;
      const prevPlaced = [...finalOrder].reverse().find((s) => deps?.hasValidCoords(s));
      const prevImmediate = finalOrder.length > 0 ? finalOrder[finalOrder.length - 1] : null;

      // 往前探查下一個具座標的錨點（例如返酒店／預約餐廳／前往機場），供 2-opt 優化尾段銜接
      let nextAnchor = null;
      for (let k = segIdx + 1; k < segments.length; k++) {
        if (segments[k].type === 'anchor' && deps?.hasValidCoords(segments[k].item)) {
          nextAnchor = segments[k].item;
          break;
        }
      }

      let startSpot = deps?.hasValidCoords(block[0]) ? block[0] : withCoords[0];
      let fixStart = true;

      if (startMode === 'custom' && customStartId) {
        const customHit = withCoords.find((s) => s.id === customStartId);
        if (customHit) startSpot = customHit;
      } else if (startMode === 'hotel') {
        const hotelHit =
          withCoords.find((s) => s.hotelRole === 'depart') ||
          withCoords.find((s) => (s.hotelRole && s.hotelRole !== 'return') || (deps?.isHotelCategory(s.category) && s.hotelRole !== 'return'));
        if (hotelHit) startSpot = hotelHit;
      } else if (startMode === 'first') {
        startSpot = deps?.hasValidCoords(block[0]) ? block[0] : withCoords[0];
      } else if (startMode === 'auto') {
        if (prevPlaced) {
          let bestDist = Infinity;
          for (const cand of withCoords) {
            const dist = distFn(prevPlaced, cand);
            if (dist < bestDist) {
              bestDist = dist;
              startSpot = cand;
            }
          }
          // auto 模式且前方已有固定起點時，允許時間窗演算法微調本段第一站順序
          fixStart = false;
        } else {
          const hotelHit =
            withCoords.find((s) => s.hotelRole === 'depart') ||
            withCoords.find((s) => (s.hotelRole && s.hotelRole !== 'return') || (deps?.isHotelCategory(s.category) && s.hotelRole !== 'return'));
          if (hotelHit) {
            startSpot = hotelHit;
          } else {
            fixStart = false;
          }
        }
      }

      // 1. 初始路徑：Nearest Neighbor（優先採用路網矩陣距離）
      const remaining = withCoords.filter((s) => s.id !== startSpot.id);
      const greedyOrder = [startSpot];
      while (remaining.length > 0) {
        const current = greedyOrder[greedyOrder.length - 1];
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < remaining.length; i++) {
          const dist = distFn(current, remaining[i]);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        greedyOrder.push(remaining.splice(bestIdx, 1)[0]);
      }

      // 2. 雙目標 2-opt（＋Or-opt）：同時考量實際路網／距離與營業／餐期時間窗
      const blockStartMins =
        deps?.parseTimeToMinutes(block[0]?.time) ??
        firstStartMins;
      const optimizedOrder = optimizeSegment2Opt(greedyOrder, nextAnchor, distFn, {
        trip,
        paceMeta,
        resolvedLegs: travelMatrix,
        prevSpot: prevImmediate,
        initialStartMins: blockStartMins,
        fixStart,
      });

      for (let i = 0; i < optimizedOrder.length - 1; i++) {
        const a = optimizedOrder[i];
        const b = optimizedOrder[i + 1];
        totalKm += distFn(a, b);
        totalMeasuredLegs++;
        const mEntry = travelMatrix instanceof Map ? travelMatrix.get(`${a.id}->${b.id}`) : null;
        if (mEntry && (mEntry.source === 'osrm' || mEntry.source === 'cache')) {
          matrixLegHits++;
        }
      }

      [...optimizedOrder, ...withoutCoords].forEach((s) => finalOrder.push(s));
    }

    const diag = recalculateDayTimeline(finalOrder, trip, travelMatrix);

    const missingCoordsCount = finalOrder.filter(
      (s) => deps?.spotNeedsLocation(s) && !deps?.hasValidCoords(s) && !isFlightOrIntercitySpot(s)
    ).length;

    const orderChanged = finalOrder.some((s, idx) => beforeById.get(s.id)?.idx !== idx);
    const matrixUsed = totalMeasuredLegs > 0 && matrixLegHits > 0;

    return {
      finalOrder,
      totalKm,
      anchorCount,
      optimizedBlocks,
      conflicts: diag.allWarnings,
      diagnostics: diag,
      missingCoordsCount,
      orderChanged,
      totalSpanMins: diag.totalSpanMins,
      paceMeta: diag.paceMeta,
      beforeById,
      matrixUsed,
      matrixLegHits,
      totalMeasuredLegs,
      timeWindowSpotCount,
    };
  }

  async function optimizeActiveDayRoute(options = {}) {
    const deps = getDeps();
    if (!deps) return;
    const trip = deps.getActiveTrip();
    const prefs = getEffectiveSchedulePrefs(trip);
    const btn = document.getElementById('btn-optimize-route');
    const menuTrigger = document.getElementById('btn-smart-schedule-menu');

    // 與預覽視窗完全一致：以 getSortedDaySpots 為基準，分離 Plan B 備案
    const allSorted = deps.getSortedDaySpots(deps.uiState.activeDay, trip);
    const planBSpots = allSorted.filter((s) => isPlanBSpot(s));
    const daySpots = allSorted.filter((s) => !isPlanBSpot(s));

    if (daySpots.length < 2) {
      deps.showToast(`Day ${deps.uiState.activeDay} 至少需要 2 個景點才能進行順路排序`, 'info');
      return;
    }

    const prevSnapshot = deps.captureItinerarySnapshot?.(trip);
    const originalTriggerHtml = menuTrigger ? menuTrigger.innerHTML : '';
    if (btn) btn.disabled = true;
    if (menuTrigger) {
      menuTrigger.disabled = true;
      menuTrigger.innerHTML = '<span>⏳ 計算順路中...</span>';
    }

    try {
      // 1. 若啟用線上路線，先針對缺座標景點嘗試補齊（最多 6 站）
      if (prefs.onlineRouting !== false) {
        const missing = daySpots.filter((s) => deps.spotNeedsLocation(s) && !deps.hasValidCoords(s) && !isFlightOrIntercitySpot(s));
        for (const spot of missing.slice(0, 6)) {
          const q = [trip.destinationCity, spot.name, spot.location].filter(Boolean).join(' ');
          const coords = await geocodeSpotQuick(q);
          if (coords) {
            spot.lat = coords.lat;
            spot.lon = coords.lon;
          }
        }
      }

      // 2. 優先透過 getTravelMatrix（單次批量＋7 天快取）取得完整 N×N 實際路網矩陣
      let travelMatrix = null;
      if (prefs.onlineRouting !== false && window.TravelMapCore?.getTravelMatrix) {
        const geoSpots = daySpots.filter((s) => deps.hasValidCoords(s) && !isFlightOrIntercitySpot(s));
        if (geoSpots.length >= 2) {
          try {
            const matRes = await window.TravelMapCore.getTravelMatrix(
              geoSpots,
              resolveMatrixModeForTrip(trip),
              { fullMatrix: true }
            );
            if (matRes?.pairs instanceof Map && matRes.pairs.size > 0) {
              travelMatrix = matRes.pairs;
            }
          } catch (matErr) {
            console.warn('[TravelRouting] 取得實際路網矩陣失敗，無縫退回直線距離：', matErr);
          }
        }
      }

      // 3. 呼叫與預覽完全一致的單一核心演算法
      const plan = planOptimizedDayRoute(daySpots, {
        startMode: options?.startMode || 'auto',
        customStartId: options?.customStartId || '',
        trip,
        travelMatrix,
      });

      const realById = new Map(daySpots.map((s) => [s.id, s]));
      plan.finalOrder.forEach((plannedSpot, idx) => {
        const realSpot = realById.get(plannedSpot.id);
        if (!realSpot) return;
        realSpot.time = plannedSpot.time;
        realSpot.order = idx;
      });
      planBSpots.forEach((spot, offset) => {
        spot.order = plan.finalOrder.length + offset;
      });

      deps.clearDayManuallyOrdered(trip, deps.uiState.activeDay);
      deps.saveState();
      deps.renderAll();
      window.TravelMapUI?.refresh?.();

      const undoOpts = prevSnapshot
        ? {
            actionLabel: '復原',
            durationMs: 8000,
            onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, `已復原 Day ${deps.uiState.activeDay} 順路排序前的行程`),
          }
        : {};

      if (plan.optimizedBlocks > 0) {
        const sourceTag = plan.matrixUsed ? '實際路網' : '直線參考';
        const twTag = plan.timeWindowSpotCount > 0 ? '・已兼顧營業／餐期' : '';
        deps.showToast(
          `已完成 Day ${deps.uiState.activeDay} 順路排序與時間重算（${sourceTag}約 ${plan.totalKm.toFixed(1)} 公里${twTag}）`,
          'success',
          undoOpts
        );
      } else {
        deps.showToast(
          `Day ${deps.uiState.activeDay} 已依時間錨點整理順序並更新建議出發時間`,
          'info',
          undoOpts
        );
      }
    } finally {
      if (btn) btn.disabled = false;
      if (menuTrigger) {
        menuTrigger.disabled = false;
        menuTrigger.innerHTML = originalTriggerHtml;
      }
    }
  }

  // ==================== SMART SLOT FINDER (BEST INSERTION POSITION) ====================
  function evaluateDayInsertionForSpot(candidate, dayNum, trip) {
    const deps = getDeps();
    if (!deps || !candidate || !deps.hasValidCoords(candidate)) return null;

    const allDay = deps.getSortedDaySpots(dayNum, trip);
    const mainSpots = allDay.filter((s) => !isPlanBSpot(s) && s.id !== candidate.id);
    const geoCount = mainSpots.filter((s) => deps.hasValidCoords(s) && !isFlightOrIntercitySpot(s)).length;

    if (mainSpots.length === 0 || geoCount === 0) {
      return {
        day: dayNum,
        insertIndex: mainSpots.length,
        detourKm: 0,
        appendDetourKm: 0,
        savedKm: 0,
        hasCoordsContext: false,
        reason: mainSpots.length === 0 ? `排為 Day ${dayNum} 首站` : `接在 Day ${dayNum} 最後`,
        beforeSpot: mainSpots[mainSpots.length - 1] || null,
        afterSpot: null,
      };
    }

    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);
    const distFn = (a, b) => deps.haversineKm(a.lat, a.lon, b.lat, b.lon);

    // 決定合法插入範圍：預設不排在「返回酒店」或「離境航班／送機」之後，亦不排在「抵達航班／出發酒店」之前
    let minPos = 0;
    while (
      minPos < mainSpots.length &&
      (mainSpots[minPos].hotelRole === 'depart' ||
        mainSpots[minPos].hotelRole === 'breakfast' ||
        extractFlightArrivalMinutes(mainSpots[minPos]) !== null ||
        isArrivalAirportSpot(mainSpots[minPos]))
    ) {
      minPos++;
    }

    let maxPos = mainSpots.length;
    while (
      maxPos > minPos &&
      (mainSpots[maxPos - 1].hotelRole === 'return' ||
        isDepartureAirportSpot(mainSpots[maxPos - 1]) ||
        (isFlightOrIntercitySpot(mainSpots[maxPos - 1]) && extractFlightArrivalMinutes(mainSpots[maxPos - 1]) === null))
    ) {
      maxPos--;
    }

    const mealWin = getMealIdealWindowMinutes(candidate);
    const openM = deps.parseTimeToMinutes(candidate.openTime);
    const closeM = deps.parseTimeToMinutes(candidate.closeTime);
    const isOvernight = openM !== null && closeM !== null && closeM <= openM;

    const findNearestGeoBefore = (idx) => {
      for (let i = idx - 1; i >= 0; i--) {
        if (deps.hasValidCoords(mainSpots[i]) && !isFlightOrIntercitySpot(mainSpots[i])) return mainSpots[i];
      }
      return null;
    };
    const findNearestGeoAfter = (idx) => {
      for (let i = idx; i < mainSpots.length; i++) {
        if (deps.hasValidCoords(mainSpots[i]) && !isFlightOrIntercitySpot(mainSpots[i])) return mainSpots[i];
      }
      return null;
    };

    const scoreSlot = (pos) => {
      const prevGeo = findNearestGeoBefore(pos);
      const nextGeo = findNearestGeoAfter(pos);
      let detourKm = 0;
      if (prevGeo && nextGeo) {
        detourKm = Math.max(0, distFn(prevGeo, candidate) + distFn(candidate, nextGeo) - distFn(prevGeo, nextGeo));
      } else if (prevGeo) {
        detourKm = distFn(prevGeo, candidate);
      } else if (nextGeo) {
        detourKm = distFn(candidate, nextGeo);
      }

      // 估算插入該位置後的抵達時間，加入輕量營業／餐期相容性評分
      let timePenaltyKm = 0;
      const prevSpot = pos > 0 ? mainSpots[pos - 1] : null;
      let estMins = 9 * 60;
      if (prevSpot) {
        const pm = deps.parseTimeToMinutes(prevSpot.time);
        if (pm !== null) {
          estMins = pm + parseStayMinutes(prevSpot, trip) + estimateIntracityTravelMinutes(prevSpot, candidate, null, trip) + paceMeta.bufferMins;
        }
      } else if (mainSpots[0]) {
        const fm = deps.parseTimeToMinutes(mainSpots[0].time);
        if (fm !== null) estMins = Math.max(7 * 60, fm - parseStayMinutes(candidate, trip) - 20);
      }

      if (closeM !== null && !isOvernight && estMins + parseStayMinutes(candidate, trip) > closeM) {
        timePenaltyKm += 10 + (estMins + parseStayMinutes(candidate, trip) - closeM) * 0.25;
      }
      if (openM !== null && !isOvernight && estMins < openM - 20) {
        timePenaltyKm += Math.min(8, (openM - estMins - 20) * 0.08);
      }
      if (mealWin) {
        if (estMins < mealWin.start) timePenaltyKm += Math.min(6, (mealWin.start - estMins) * 0.05);
        else if (estMins > mealWin.end) timePenaltyKm += Math.min(6, (estMins - mealWin.end) * 0.05);
      }

      return { pos, detourKm, totalScore: detourKm + timePenaltyKm, prevGeo, nextGeo };
    };

    let best = null;
    for (let pos = minPos; pos <= maxPos; pos++) {
      const evaluated = scoreSlot(pos);
      if (!best || evaluated.totalScore < best.totalScore - 1e-4) {
        best = evaluated;
      }
    }

    const appendEval = scoreSlot(mainSpots.length);
    const savedKm = Math.max(0, Math.round((appendEval.detourKm - best.detourKm) * 10) / 10);
    const detourRounded = Math.round(best.detourKm * 10) / 10;

    const beforeSpot = best.pos > 0 ? mainSpots[best.pos - 1] : null;
    const afterSpot = best.pos < mainSpots.length ? mainSpots[best.pos] : null;
    const shortName = (s) => {
      const clean = String(s?.name || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
      return clean.length > 10 ? `${clean.slice(0, 10)}…` : clean || '上一站';
    };

    let reason = '';
    if (beforeSpot && afterSpot) {
      reason = `插在「${shortName(beforeSpot)}」與「${shortName(afterSpot)}」之間（順路 +${detourRounded} km）`;
    } else if (beforeSpot) {
      reason = `接在「${shortName(beforeSpot)}」之後（+${detourRounded} km）`;
    } else if (afterSpot) {
      reason = `排在「${shortName(afterSpot)}」之前（+${detourRounded} km）`;
    } else {
      reason = `排入 Day ${dayNum}`;
    }

    return {
      day: dayNum,
      insertIndex: best.pos,
      detourKm: detourRounded,
      appendDetourKm: Math.round(appendEval.detourKm * 10) / 10,
      savedKm,
      hasCoordsContext: true,
      avoidsAfterReturn: best.pos < mainSpots.length && mainSpots[mainSpots.length - 1]?.hotelRole === 'return',
      reason,
      beforeSpot,
      afterSpot,
    };
  }

  /**
   * Smart Slot Finder：計算新景點插入目標日的最順路位置，同時偵測是否有其他天明顯更順路。
   */
  function findBestInsertionSlot(candidateSpot, targetDay, trip = null) {
    const deps = getDeps();
    if (!deps || !candidateSpot) return null;
    const activeTrip = trip || deps.getActiveTrip();
    const totalDays = deps.getTripDays();
    const safeDay = Math.min(Math.max(Number(targetDay) || 1, 1), totalDays);

    const primary = evaluateDayInsertionForSpot(candidateSpot, safeDay, activeTrip);
    if (!primary) return null;

    let betterDayHint = null;
    if (totalDays > 1 && deps.hasValidCoords(candidateSpot)) {
      let bestAlt = null;
      for (let dIdx = 1; dIdx <= totalDays; dIdx++) {
        if (dIdx === safeDay) continue;
        const alt = evaluateDayInsertionForSpot(candidateSpot, dIdx, activeTrip);
        if (!alt || !alt.hasCoordsContext) continue;
        if (!bestAlt || alt.detourKm < bestAlt.detourKm) {
          bestAlt = alt;
        }
      }
      if (
        bestAlt &&
        primary.hasCoordsContext &&
        primary.detourKm - bestAlt.detourKm >= 1.5 &&
        bestAlt.detourKm <= primary.detourKm * 0.55
      ) {
        betterDayHint = {
          day: bestAlt.day,
          detourKm: bestAlt.detourKm,
          savedVsTargetKm: Math.round((primary.detourKm - bestAlt.detourKm) * 10) / 10,
          insertIndex: bestAlt.insertIndex,
          reason: bestAlt.reason,
        };
      }
    }

    return {
      ...primary,
      betterDayHint,
    };
  }

  /**
   * 取得兩站之間「已設定」的移動／交通分鐘數（供景點儲存後自動順推使用）：
   * 1. 若有自訂站點乘車／步行時間，優先採用；
   * 2. 若地圖路線已有快取實測耗時，採用快取耗時；
   * 3. 若無任何已設定交通分鐘數，回傳 0（直接接續上一站離開時間，不額外添加隱形緩衝空檔）。
   */
  function getConfiguredTravelMinutesBetween(fromSpot, toSpot, trip = null) {
    const deps = getDeps();
    if (!deps || !fromSpot || !toSpot || shouldSkipIntracityLeg(fromSpot, toSpot)) return 0;

    const prefs = getEffectiveSchedulePrefs(trip);
    const customTransit = deps.normalizeTransitLeg(fromSpot.transitLeg);
    const isTransitContext = !fromSpot.legTransportMode || fromSpot.legTransportMode === 'transit';
    const customWalkTotal = isTransitContext ? deps.getTransitLegWalkMinutes(customTransit) : 0;
    if (isTransitContext && customTransit?.minutes) {
      return customTransit.minutes + customWalkTotal;
    }

    if (deps.hasValidCoords(fromSpot) && deps.hasValidCoords(toSpot)) {
      const km = deps.haversineKm(fromSpot.lat, fromSpot.lon, toSpot.lat, toSpot.lon);
      const legMode = deps.resolveLegTransportMode(fromSpot, km, trip);
      const engineMode = deps.legModeToEngineMode(legMode);
      if (prefs.onlineRouting !== false) {
        const cached = window.TravelMapCore?.getCachedRoute?.(
          { lat: fromSpot.lat, lon: fromSpot.lon },
          { lat: toSpot.lat, lon: toSpot.lon },
          engineMode,
          trip || deps.getActiveTrip()
        );
        if (cached && Number.isFinite(cached.durationSeconds) && cached.durationSeconds > 0) {
          const baseMins = Math.max(1, Math.round(cached.durationSeconds / 60));
          return legMode === 'transit' ? baseMins + customWalkTotal : baseMins;
        }
      }
    }

    return customWalkTotal;
  }

  /**
   * 儲存景點後自動順推當日（同一天）後續行程：
   * - 僅順推排在 anchorSpotId 之後的同日景點，跨日完全隔離。
   * - 遇到 isFixed === true 的固定時間錨點即刻停止，不修改其時間；若重疊則回傳衝突資訊。
   * - 回傳當日順推前的時間快照供 Toast「復原」按鈕一鍵還原。
   */
  function autoCascadeAfterSpotSave(trip, dayNum, anchorSpotId) {
    const deps = getDeps();
    if (!deps) return { shiftedCount: 0, conflict: null, snapshot: null };
    const daySpots = deps.getSortedDaySpots(dayNum, trip).filter((s) => !isPlanBSpot(s));
    const startIdx = daySpots.findIndex((s) => s.id === anchorSpotId);
    if (startIdx < 0 || startIdx >= daySpots.length - 1) {
      return { shiftedCount: 0, conflict: null, snapshot: null };
    }

    const snapshot = daySpots.map((s) => ({ id: s.id, time: s.time || '' }));
    let shiftedCount = 0;
    let conflict = null;

    for (let i = startIdx + 1; i < daySpots.length; i++) {
      const prev = daySpots[i - 1];
      const cur = daySpots[i];
      const prevStart = deps.parseTimeToMinutes(prev.time);
      if (prevStart === null) break;

      const prevStay = normalizeDurationMins(prev.durationMins) || 0;
      const prevLeave = prevStart + prevStay;
      const travelMins = getConfiguredTravelMinutesBetween(prev, cur, trip);
      const expectedCurStart = prevLeave + travelMins;

      if (cur.isFixed === true) {
        const fixedStart = deps.parseTimeToMinutes(cur.time);
        if (fixedStart !== null && expectedCurStart > fixedStart) {
          conflict = {
            spotId: cur.id,
            spotName: cur.name || '固定行程',
            fixedTime: cur.time || '',
            arriveTime: formatExactMinutesToTime(expectedCurStart),
            overMins: expectedCurStart - fixedStart,
          };
        }
        break;
      }

      const nextTimeStr = formatMinutesToTime(ceilTo5(expectedCurStart));
      if (nextTimeStr !== (cur.time || '')) {
        cur.time = nextTimeStr;
        shiftedCount++;
      }
    }

    return { shiftedCount, conflict, snapshot };
  }

  // ==================== PHASE 2: CLOSED-DAY MOVE, AUTO-FIX & MULTI-DAY CLUSTERING ====================

  function insertSpotIntoDayByBestSlot(spot, targetDay, trip) {
    const deps = getDeps();
    if (!deps || !trip || !spot) return;
    const prevDay = Number(spot.day) || 1;
    const targetMain = deps.getSortedDaySpots(targetDay, trip).filter((s) => !isPlanBSpot(s) && s.id !== spot.id);
    const targetPlanB = deps.getSortedDaySpots(targetDay, trip).filter((s) => isPlanBSpot(s) && s.id !== spot.id);

    let insertIdx = targetMain.length;
    if (deps.hasValidCoords(spot) && targetMain.length > 0) {
      const evalRes = evaluateDayInsertionForSpot(spot, targetDay, trip);
      if (evalRes && Number.isInteger(evalRes.insertIndex)) {
        insertIdx = Math.max(0, Math.min(targetMain.length, evalRes.insertIndex));
      }
    }

    spot.day = targetDay;
    const nextMain = [...targetMain.slice(0, insertIdx), spot, ...targetMain.slice(insertIdx)];
    nextMain.forEach((s, idx) => {
      s.order = idx;
    });
    targetPlanB.forEach((s, idx) => {
      s.order = nextMain.length + idx;
    });

    if (nextMain.length >= 2) {
      recalculateDayTimeline(nextMain, trip);
    }
    deps.clearDayManuallyOrdered?.(trip, targetDay);

    if (prevDay !== targetDay) {
      const origMain = deps.getSortedDaySpots(prevDay, trip).filter((s) => !isPlanBSpot(s));
      origMain.forEach((s, idx) => {
        s.order = idx;
      });
      if (origMain.length >= 2) {
        recalculateDayTimeline(origMain, trip);
      }
      deps.clearDayManuallyOrdered?.(trip, prevDay);
    }
  }

  function moveClosedSpotToDay(trip, spotId, targetDay) {
    const deps = getDeps();
    if (!deps || !trip || !spotId) return false;
    const spot = (trip.itinerary || []).find((s) => s.id === spotId);
    if (!spot) return false;
    const destDay = Number(targetDay);
    const totalDays = Math.max(1, Number(deps.getTripDays?.(trip)) || 1);
    if (!Number.isInteger(destDay) || destDay < 1 || destDay > totalDays || destDay === Number(spot.day)) {
      return false;
    }

    const prevSnapshot = deps.captureItinerarySnapshot?.(trip) || null;
    const origDay = Number(spot.day) || 1;
    insertSpotIntoDayByBestSlot(spot, destDay, trip);
    deps.saveState?.();
    deps.renderAll?.();
    window.TravelMapUI?.refresh?.();

    const wd = getWeekdayForTripDay(destDay, trip);
    const wdTag = wd !== null ? `（週${CLOSED_WEEKDAY_LABELS[wd]}）` : '';
    const undoOpts = prevSnapshot
      ? {
          actionLabel: '復原',
          durationMs: 8000,
          onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, `已復原「${spot.name}」回 Day ${origDay}`),
        }
      : {};
    deps.showToast?.(`已將「${spot.name}」移至 Day ${destDay}${wdTag}並自動找順路插位`, 'success', undoOpts);
    return true;
  }

  function fixClosedDayConflictsForDay(trip, dayNum) {
    const deps = getDeps();
    if (!deps || !trip) return { movedCount: 0 };
    const activeDay = Math.max(1, Number(dayNum) || Number(deps.uiState?.activeDay) || 1);
    const daySpots = deps.getSortedDaySpots(activeDay, trip).filter((s) => !isPlanBSpot(s));
    const health = evaluateDayScheduleHealth(daySpots, trip);
    const movable = (health.closedDayConflicts || []).filter((c) => Number.isInteger(c.altDay));
    if (movable.length === 0) {
      deps.showToast?.('目前沒有可自動移至其他營業日的公休衝突站點', 'info');
      return { movedCount: 0 };
    }

    const prevSnapshot = deps.captureItinerarySnapshot?.(trip) || null;
    const movedSummary = [];
    for (const conflict of movable) {
      const spot = (trip.itinerary || []).find((s) => s.id === conflict.spotId);
      if (!spot) continue;
      // 每次移動前重新找最適合的開放日，確保多站移動時仍維持平衡與順路
      const alt = findOpenAlternativeDay(spot, activeDay, trip);
      const targetDay = alt?.day || conflict.altDay;
      if (!targetDay || targetDay === activeDay) continue;
      insertSpotIntoDayByBestSlot(spot, targetDay, trip);
      movedSummary.push(`${spot.name} → Day ${targetDay}`);
    }

    if (movedSummary.length === 0) {
      deps.showToast?.('找不到合適的營業日可移動', 'info');
      return { movedCount: 0 };
    }

    deps.saveState?.();
    deps.renderAll?.();
    window.TravelMapUI?.refresh?.();

    const undoOpts = prevSnapshot
      ? {
          actionLabel: '復原',
          durationMs: 8000,
          onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, `已復原 Day ${activeDay} 公休移日前的行程`),
        }
      : {};
    deps.showToast?.(
      `已避開公休並移動 ${movedSummary.length} 站（${movedSummary.slice(0, 2).join('、')}${movedSummary.length > 2 ? ' 等' : ''}）`,
      'success',
      undoOpts
    );
    return { movedCount: movedSummary.length, movedSummary };
  }

  function isFlexibleSpotForAutoTrim(spot) {
    const deps = getDeps();
    if (!spot) return false;
    if (isFixedTimeAnchor(spot) || isPlanBSpot(spot)) return false;
    if (isFlightOrIntercitySpot(spot) || isAirportTransferSpot(spot)) return false;
    const normCat = deps?.normalizeSpotCategory?.(spot.category) || String(spot.category || '');
    if (deps?.isHotelCategory?.(spot.category) || normCat === '住宿入住' || normCat === '住宿' || Boolean(spot.hotelRole)) {
      return false;
    }
    return true;
  }

  function getMinAutoTrimMinutes(spot) {
    const deps = getDeps();
    const normCat = deps?.normalizeSpotCategory?.(spot?.category) || String(spot?.category || '');
    if (normCat === '購物逛街' || normCat === '自由／備忘' || normCat === '購物血拼' || normCat === '其他') {
      return 20;
    }
    return 30;
  }

  function autoFixDayScheduleOverlapAndOvertime(trip, dayNum) {
    const deps = getDeps();
    if (!deps || !trip) return { fixed: false, trimmedSpots: 0, totalSavedMins: 0 };
    const activeDay = Math.max(1, Number(dayNum) || Number(deps.uiState?.activeDay) || 1);
    const mainSpots = deps.getSortedDaySpots(activeDay, trip).filter((s) => !isPlanBSpot(s));
    if (mainSpots.length < 2) {
      return { fixed: false, trimmedSpots: 0, totalSavedMins: 0 };
    }

    const beforeHealth = evaluateDayScheduleHealth(mainSpots, trip);
    if (!beforeHealth.hasOverlapOrOvertime) {
      deps.showToast?.(`Day ${activeDay} 目前沒有時間重疊或超時需要微調`, 'info');
      return { fixed: false, trimmedSpots: 0, totalSavedMins: 0 };
    }

    const prevSnapshot = deps.captureItinerarySnapshot?.(trip) || null;
    const origStayById = new Map(mainSpots.map((s) => [s.id, parseStayMinutes(s, trip)]));
    const spotById = new Map(mainSpots.map((s) => [s.id, s]));
    const trimmedById = new Map();
    let totalSavedMins = 0;

    for (let iter = 0; iter < 40; iter++) {
      recalculateDayTimeline(mainSpots, trip);
      const curHealth = evaluateDayScheduleHealth(mainSpots, trip);
      if (!curHealth.hasOverlapOrOvertime) break;

      // 找出第一個發生重疊或趕不上車程的區段索引，優先壓縮該點之前的彈性站點
      let firstOverlapIdx = -1;
      if (curHealth.overlapCount > 0) {
        for (let i = 1; i < mainSpots.length; i++) {
          const prev = mainSpots[i - 1];
          const cur = mainSpots[i];
          if (shouldSkipIntracityLeg(prev, cur)) continue;
          const prevM = deps.parseTimeToMinutes(prev.time);
          const curM = deps.parseTimeToMinutes(cur.time);
          if (prevM === null || curM === null) continue;
          const prevStay = parseStayMinutes(prev, trip);
          const hasBothCoords = deps.hasValidCoords?.(prev) && deps.hasValidCoords?.(cur);
          const legMins = hasBothCoords
            ? getConfiguredTravelMinutesBetween(prev, cur, trip) || estimateIntracityTravelMinutes(prev, cur, trip)
            : 0;
          if (prevM + prevStay > curM || (legMins > 0 && prevM + prevStay + legMins - curM > 5)) {
            firstOverlapIdx = i;
            break;
          }
        }
      }

      const pickCandidate = (limitIdx) => {
        let bestSpot = null;
        let bestSlack = 0;
        const end = limitIdx > 0 ? limitIdx : mainSpots.length;
        for (let i = 0; i < end; i++) {
          const s = mainSpots[i];
          if (!isFlexibleSpotForAutoTrim(s)) continue;
          const curStay = parseStayMinutes(s, trip);
          const minFloor = getMinAutoTrimMinutes(s);
          const slack = curStay - minFloor;
          if (slack >= 10 && slack > bestSlack) {
            bestSlack = slack;
            bestSpot = s;
          }
        }
        return bestSpot ? { spot: bestSpot, slack: bestSlack } : null;
      };

      const chosen = (firstOverlapIdx > 0 ? pickCandidate(firstOverlapIdx) : null) || pickCandidate(mainSpots.length);
      if (!chosen) break;

      const curStay = parseStayMinutes(chosen.spot, trip);
      const step = chosen.slack >= 15 ? 15 : chosen.slack;
      chosen.spot.durationMins = curStay - step;
      trimmedById.set(chosen.spot.id, (trimmedById.get(chosen.spot.id) || 0) + step);
      totalSavedMins += step;
    }

    // 最後同步一次時間軸
    recalculateDayTimeline(mainSpots, trip);
    const afterHealth = evaluateDayScheduleHealth(mainSpots, trip);

    if (totalSavedMins === 0) {
      if (prevSnapshot) deps.restoreItinerarySnapshot?.(prevSnapshot, '');
      const decomp = findCrossDayDecompressionSuggestion(trip, activeDay);
      if (decomp) {
        deps.showToast?.(
          `停留時間已達下限；建議將「${decomp.spot.name}」移至較寬鬆的 Day ${decomp.toDay}（減壓約 ${decomp.savedMins} 分鐘）`,
          'info',
          {
            actionLabel: `移至 Day ${decomp.toDay}`,
            durationMs: 8000,
            onAction: () => applyCrossDayDecompression(trip, activeDay, decomp),
          }
        );
      } else {
        deps.showToast?.('目前衝突多來自固定時間錨點或停留時間已達下限，建議手動微調或將部分景點移至其他天', 'info');
      }
      return { fixed: false, trimmedSpots: 0, totalSavedMins: 0 };
    }

    deps.saveState?.();
    deps.renderAll?.();
    window.TravelMapUI?.refresh?.();

    const detailItems = [];
    trimmedById.forEach((_saved, id) => {
      const s = spotById.get(id);
      if (!s) return;
      const beforeM = origStayById.get(id) ?? parseStayMinutes(s, trip);
      const afterM = parseStayMinutes(s, trip);
      detailItems.push(`${s.name} ${beforeM}→${afterM}分`);
    });
    const detailPreview =
      detailItems.length <= 3
        ? detailItems.join('、')
        : `${detailItems.slice(0, 3).join('、')} 等 ${detailItems.length} 站`;
    const detailSuffix = detailPreview ? `（${detailPreview}）` : '';

    const undoOpts = prevSnapshot
      ? {
          actionLabel: '復原',
          durationMs: 8000,
          onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, `已復原 Day ${activeDay} 自動微調前的停留時間`),
        }
      : {};
    const resolvedAll = !afterHealth.hasOverlapOrOvertime;
    deps.showToast?.(
      resolvedAll
        ? `已微調 ${trimmedById.size} 站${detailSuffix}，共精簡 ${totalSavedMins} 分鐘並消除衝突`
        : `已微調 ${trimmedById.size} 站${detailSuffix}，共精簡 ${totalSavedMins} 分鐘`,
      'success',
      undoOpts
    );
    return {
      fixed: true,
      resolvedAll,
      trimmedSpots: trimmedById.size,
      totalSavedMins,
      afterHealth,
    };
  }

  // ==================== #2 ON-THE-GO LIVE DELAY / ADVANCE CASCADE ====================
  function shiftFromSpotInDay(trip, dayNum, spotId, deltaOrMode) {
    const deps = getDeps();
    if (!deps || !trip || !spotId) return { shifted: false, shiftedCount: 0 };
    const activeDay = Math.max(1, Number(dayNum) || Number(deps.uiState?.activeDay) || 1);
    const mainSpots = deps.getSortedDaySpots(activeDay, trip).filter((s) => !isPlanBSpot(s));
    const startIdx = mainSpots.findIndex((s) => s.id === spotId);
    if (startIdx === -1) return { shifted: false, shiftedCount: 0 };

    const anchorSpot = mainSpots[startIdx];
    const origAnchorM = deps.parseTimeToMinutes(anchorSpot.time);
    if (origAnchorM === null) {
      deps.showToast?.('此景點尚未設定時間，無法順推', 'info');
      return { shifted: false, shiftedCount: 0 };
    }

    let deltaMins = 0;
    if (deltaOrMode === 'now') {
      const now = new Date();
      const nowM = ceilTo5(now.getHours() * 60 + now.getMinutes());
      deltaMins = nowM - origAnchorM;
      if (Math.abs(deltaMins) < 5) {
        deps.showToast?.(`「${anchorSpot.name}」目前時間已接近現在時刻，無需調整`, 'info');
        return { shifted: false, shiftedCount: 0 };
      }
    } else {
      deltaMins = Number(deltaOrMode) || 0;
      if (deltaMins === 0) return { shifted: false, shiftedCount: 0 };
    }

    const prevSnapshot = deps.captureItinerarySnapshot?.(trip) || null;
    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);
    let shiftedCount = 0;
    const warnings = [];

    // Shift starting spot if unlocked (if locked, keep its time and cascade from next spot)
    let cursorEndM = origAnchorM + parseStayMinutes(anchorSpot, trip);
    if (!isFixedTimeAnchor(anchorSpot)) {
      const nextStartM = Math.max(0, Math.min(23 * 60 + 55, origAnchorM + deltaMins));
      anchorSpot.time = formatMinutesToTime(nextStartM);
      cursorEndM = nextStartM + parseStayMinutes(anchorSpot, trip);
      shiftedCount++;
    } else {
      cursorEndM = Math.max(0, Math.min(23 * 60 + 55, origAnchorM + parseStayMinutes(anchorSpot, trip) + deltaMins));
    }

    for (let i = startIdx + 1; i < mainSpots.length; i++) {
      const prev = mainSpots[i - 1];
      const cur = mainSpots[i];
      const curOrigM = deps.parseTimeToMinutes(cur.time);
      const legMins = shouldSkipIntracityLeg(prev, cur) ? 0 : getConfiguredTravelMinutesBetween(prev, cur, trip);
      const bufferMins = shouldSkipIntracityLeg(prev, cur) ? 0 : paceMeta.bufferMins;
      const earliestStart = ceilTo5(cursorEndM + legMins + bufferMins);

      if (isFixedTimeAnchor(cur)) {
        if (curOrigM !== null && cursorEndM + legMins > curOrigM + 5) {
          warnings.push(`可能趕不上固定行程「${cur.name}（${cur.time}）」`);
        }
        if (curOrigM !== null) {
          cursorEndM = curOrigM + parseStayMinutes(cur, trip);
        }
        continue;
      }

      const nextStart =
        deltaMins > 0
          ? Math.min(23 * 60 + 55, Math.max(curOrigM ?? earliestStart, earliestStart))
          : Math.max(0, Math.min(23 * 60 + 55, curOrigM !== null ? Math.min(curOrigM + deltaMins, earliestStart) : earliestStart));
      const formatted = formatMinutesToTime(nextStart);
      if (formatted !== cur.time) {
        cur.time = formatted;
        shiftedCount++;
      }

      const closeM = deps.parseTimeToMinutes(cur.closeTime);
      if (closeM !== null && nextStart + 20 > closeM) {
        warnings.push(`「${cur.name}」預計 ${formatted} 抵達，恐趕不上打烊（${cur.closeTime}）`);
      } else if (cur.cutoffAlert && deltaMins > 0) {
        warnings.push(`「${cur.name}」有截止提醒（${cur.cutoffAlert}），請留意 ${formatted}`);
      }
      cursorEndM = nextStart + parseStayMinutes(cur, trip);
    }

    if (shiftedCount === 0) {
      deps.showToast?.('後續行程皆為固定時間錨點，無可順推站點', 'info');
      return { shifted: false, shiftedCount: 0 };
    }

    deps.saveState?.();
    deps.renderAll?.();
    window.TravelMapUI?.refresh?.();

    const dirLabel =
      deltaOrMode === 'now'
        ? '已依現在時間重算'
        : deltaMins > 0
          ? `已順延 +${deltaMins} 分鐘`
          : `已提前 ${Math.abs(deltaMins)} 分鐘`;
    const undoOpts = prevSnapshot
      ? {
          actionLabel: '復原',
          durationMs: 8000,
          onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, `已復原 Day ${activeDay} 現場調整前的時間`),
        }
      : {};
    deps.showToast?.(`⏱️ ${dirLabel}（共更新 ${shiftedCount} 站）`, 'success', undoOpts);

    if (warnings.length > 0) {
      deps.showToast?.(`⚠️ 現場提醒：${warnings[0]}${warnings.length > 1 ? `（另有 ${warnings.length - 1} 項）` : ''}`, 'warning', {
        durationMs: 8000,
      });
    }
    return { shifted: true, shiftedCount, warnings };
  }

  // ==================== #1 WEATHER × PLAN B ONE-CLICK SWAP ====================
  const INDOOR_KEYWORDS_RE =
    /博物館|博物馆|美術館|美术馆|商場|商场|百貨|百货|室內|室内|水族館|水族馆|電影|电影|劇院|剧院|書店|书店|咖啡|餐廳|餐厅|酒店|飯店|饭店|車站|车站|機場|机场|溫泉|温泉|地下街|mall|museum|gallery|cafe|indoor/i;
  const OUTDOOR_KEYWORDS_RE =
    /公園|公园|寺|神社|湖|海|山|步道|老街|古街|花園|花园|動物園|动物园|遊樂園|游乐园|碼頭|码头|廣場|广场|塔|城|橋|桥|溪|島|岛|展望|觀景|观景|植物園|植物园|夜市|park|garden|shrine|temple|beach|mountain/i;

  function isLikelyOutdoorSpot(spot) {
    const deps = getDeps();
    if (!spot || isFixedTimeAnchor(spot) || isPlanBSpot(spot)) return false;
    if (isFlightOrIntercitySpot(spot) || isAirportTransferSpot(spot)) return false;
    const normCat = deps?.normalizeSpotCategory?.(spot.category) || String(spot.category || '');
    if (deps?.isHotelCategory?.(spot.category) || normCat === '住宿入住' || normCat === '美食餐飲' || normCat === '寄放行李' || normCat === '自由／備忘') {
      return false;
    }
    const text = `${spot.name || ''} ${spot.notes || ''}`;
    if (INDOOR_KEYWORDS_RE.test(text)) return false;
    if (OUTDOOR_KEYWORDS_RE.test(text)) return true;
    return normCat === '景點體驗';
  }

  function getRainPlanBSuggestion(trip, dayNum) {
    const deps = getDeps();
    if (!deps || !trip) return null;
    const activeDay = Math.max(1, Number(dayNum) || Number(deps.uiState?.activeDay) || 1);
    const weather = window.TravelWeather?.getWeatherForDay?.(trip, activeDay);
    // 僅對 16 天內真實預報觸發，絕不對「去年同期歷史參考」誤報
    if (!weather || weather.source !== 'forecast') return null;
    const highRainProb = typeof weather.precipProb === 'number' && weather.precipProb >= 60;
    const rainyCode = weather.meta?.journalKey === 'rainy';
    if (!highRainProb && !rainyCode) return null;

    const allDaySpots = deps.getSortedDaySpots(activeDay, trip);
    const outdoorSpot = allDaySpots.find((s) => !isPlanBSpot(s) && isLikelyOutdoorSpot(s));
    const planBSpot = allDaySpots.find((s) => isPlanBSpot(s));
    if (!outdoorSpot || !planBSpot) return null;

    return {
      day: activeDay,
      outdoorSpot,
      planBSpot,
      precipProb: weather.precipProb,
      weatherIcon: weather.meta?.icon || '🌧️',
      weatherLabel: weather.meta?.label || '有雨',
    };
  }

  function swapOutdoorWithPlanBForDay(trip, dayNum) {
    const deps = getDeps();
    if (!deps || !trip) return false;
    const suggestion = getRainPlanBSuggestion(trip, dayNum);
    if (!suggestion) {
      deps.showToast?.('目前當日無可互換的雨天戶外點與 Plan B 備案', 'info');
      return false;
    }

    const { day, outdoorSpot, planBSpot } = suggestion;
    const prevSnapshot = deps.captureItinerarySnapshot?.(trip) || null;

    const origTime = outdoorSpot.time || planBSpot.time || '10:00';
    const origOrder = outdoorSpot.order;

    planBSpot.isPlanB = false;
    planBSpot.time = origTime;
    if (typeof origOrder === 'number') planBSpot.order = origOrder;
    outdoorSpot.isPlanB = true;

    const mainSpots = deps.getSortedDaySpots(day, trip).filter((s) => !isPlanBSpot(s));
    if (mainSpots.length >= 2) {
      recalculateDayTimeline(mainSpots, trip);
      mainSpots.forEach((s, idx) => {
        s.order = idx;
      });
    }
    const planBSpots = deps.getSortedDaySpots(day, trip).filter((s) => isPlanBSpot(s));
    planBSpots.forEach((s, offset) => {
      s.order = mainSpots.length + offset;
    });

    deps.saveState?.();
    deps.renderAll?.();
    window.TravelMapUI?.refresh?.();

    const undoOpts = prevSnapshot
      ? {
          actionLabel: '復原',
          durationMs: 8000,
          onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, `已復原 Day ${day} 雨天備案互換前的行程`),
        }
      : {};
    deps.showToast?.(
      `🌧️ 已將「${outdoorSpot.name}」與備案「${planBSpot.name}」互換並重算時間軸`,
      'success',
      undoOpts
    );
    return true;
  }

  // ==================== #3 CROSS-DAY DECOMPRESSION SUGGESTION ====================
  function findCrossDayDecompressionSuggestion(trip, dayNum) {
    const deps = getDeps();
    if (!deps || !trip) return null;
    const totalDays = Math.max(1, Number(deps.getTripDays?.(trip)) || 1);
    if (totalDays < 2) return null;
    const fromDay = Math.max(1, Number(dayNum) || Number(deps.uiState?.activeDay) || 1);
    const fromSpots = deps.getSortedDaySpots(fromDay, trip).filter((s) => !isPlanBSpot(s));
    const fromHealth = evaluateDayScheduleHealth(fromSpots, trip);
    if (!fromHealth.isOvertime) return null;

    const flexCandidates = fromSpots.filter((s) => isFlexibleSpotForAutoTrim(s));
    if (flexCandidates.length === 0) return null;

    const maxAllowedMins = fromHealth.paceMeta.maxHours * 60;
    const targetDayMeta = [];
    for (let d = 1; d <= totalDays; d++) {
      if (d === fromDay) continue;
      const dSpots = deps.getSortedDaySpots(d, trip).filter((s) => !isPlanBSpot(s));
      const dHealth = evaluateDayScheduleHealth(dSpots, trip);
      const headroom = maxAllowedMins - (dHealth.totalSpanMins || 0);
      if (headroom < 90) continue;
      const geoSpots = dSpots.filter((s) => deps.hasValidCoords?.(s) && !isFlightOrIntercitySpot(s));
      const centroid =
        geoSpots.length > 0
          ? {
              lat: geoSpots.reduce((acc, s) => acc + Number(s.lat), 0) / geoSpots.length,
              lon: geoSpots.reduce((acc, s) => acc + Number(s.lon), 0) / geoSpots.length,
            }
          : null;
      targetDayMeta.push({ day: d, headroom, spotCount: dSpots.length, centroid });
    }
    if (targetDayMeta.length === 0) return null;

    let best = null;
    let bestScore = Infinity;
    for (const spot of flexCandidates) {
      const stay = parseStayMinutes(spot, trip);
      for (const td of targetDayMeta) {
        if (isSpotClosedOnDay(spot, td.day, trip)) continue;
        const distKm =
          deps.hasValidCoords?.(spot) && td.centroid
            ? deps.haversineKm(Number(spot.lat), Number(spot.lon), td.centroid.lat, td.centroid.lon)
            : 5;
        // Prefer geographically close & relaxed target days, and spots with meaningful stay duration
        const score = distKm * 2 - td.headroom / 60 - stay / 60;
        if (score < bestScore) {
          bestScore = score;
          best = {
            spot,
            fromDay,
            toDay: td.day,
            savedMins: stay + 15,
          };
        }
      }
    }
    return best;
  }

  function applyCrossDayDecompression(trip, dayNum, suggestionOverride = null) {
    const deps = getDeps();
    if (!deps || !trip) return false;
    const suggestion = suggestionOverride || findCrossDayDecompressionSuggestion(trip, dayNum);
    if (!suggestion) {
      deps.showToast?.('目前其他天數亦較滿，建議手動調整部分景點停留時間', 'info');
      return false;
    }

    const { spot, fromDay, toDay, savedMins } = suggestion;
    const prevSnapshot = deps.captureItinerarySnapshot?.(trip) || null;
    spot.day = toDay;
    spot.order = 9999;

    for (const d of [fromDay, toDay]) {
      const dSpots = deps.getSortedDaySpots(d, trip).filter((s) => !isPlanBSpot(s));
      if (dSpots.length >= 2) {
        recalculateDayTimeline(dSpots, trip);
        dSpots.forEach((s, idx) => {
          s.order = idx;
        });
      }
    }

    deps.saveState?.();
    deps.renderAll?.();
    window.TravelMapUI?.refresh?.();

    const undoOpts = prevSnapshot
      ? {
          actionLabel: '復原',
          durationMs: 8000,
          onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, `已將「${spot.name}」復原回 Day ${fromDay}`),
        }
      : {};
    deps.showToast?.(
      `🧳 已將「${spot.name}」移至較寬鬆的 Day ${toDay}（為 Day ${fromDay} 減壓約 ${savedMins} 分鐘）`,
      'success',
      undoOpts
    );
    return true;
  }

  function isPinnedForMultiDayCluster(spot, deps) {
    if (!spot) return true;
    if (isPlanBSpot(spot)) return true;
    if (isFixedTimeAnchor(spot)) return true;
    if (isFlightOrIntercitySpot(spot) || isAirportTransferSpot(spot)) return true;
    const normCat = deps?.normalizeSpotCategory?.(spot.category) || String(spot.category || '');
    if (deps?.isHotelCategory?.(spot.category) || normCat === '住宿入住' || normCat === '住宿' || Boolean(spot.hotelRole)) {
      return true;
    }
    if (!deps?.hasValidCoords(spot)) return true;
    return false;
  }

  function planMultiDayClusterSchedule(trip, options = {}) {
    const deps = getDeps();
    if (!deps || !trip) return { ok: false, reason: '找不到目前旅程資料' };
    const totalDays = Math.max(1, Number(deps.getTripDays?.(trip)) || 1);
    if (totalDays < 2) {
      return { ok: false, reason: '旅程天數至少需要 2 天才能進行跨日地理分區排程' };
    }

    const rawSelected =
      Array.isArray(options?.selectedDays) && options.selectedDays.length > 0
        ? options.selectedDays.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 1 && d <= totalDays)
        : Array.from({ length: totalDays }, (_, i) => i + 1);
    const activeDays = Array.from(new Set(rawSelected)).sort((a, b) => a - b);
    if (activeDays.length < 2) {
      return { ok: false, reason: '請至少勾選 2 天參與跨日地理分區排程', totalDays, activeDays };
    }
    const activeDaySet = new Set(activeDays);

    const pinnedByDay = new Map();
    for (const d of activeDays) pinnedByDay.set(d, []);
    const flexSpots = [];
    let skippedNoCoords = 0;

    for (const s of trip.itinerary || []) {
      const d = Math.max(1, Math.min(totalDays, Number(s.day) || 1));
      if (!activeDaySet.has(d)) continue;
      if (isPinnedForMultiDayCluster(s, deps)) {
        pinnedByDay.get(d).push(s);
        const normCat = deps.normalizeSpotCategory?.(s.category) || String(s.category || '');
        if (
          !isPlanBSpot(s) &&
          !isFixedTimeAnchor(s) &&
          !isFlightOrIntercitySpot(s) &&
          !isAirportTransferSpot(s) &&
          !deps.isHotelCategory?.(s.category) &&
          normCat !== '住宿入住' &&
          normCat !== '住宿' &&
          !s.hotelRole &&
          !deps.hasValidCoords(s)
        ) {
          skippedNoCoords++;
        }
      } else {
        flexSpots.push(s);
      }
    }

    if (flexSpots.length < 2) {
      return {
        ok: false,
        reason: '所選天數內至少需要 2 個以上「已定位且非固定錨點」的彈性景點才能跨日地理分區',
        totalDays,
        activeDays,
      };
    }

    // 1. 建立各參與日初始質心：優先採用該日固定錨點／酒店／機場平均座標
    const anchorCentroids = new Map();
    const centroids = new Map();
    for (const d of activeDays) {
      const pinned = pinnedByDay.get(d) || [];
      const geoAnchors = pinned.filter((s) => !isPlanBSpot(s) && deps.hasValidCoords(s) && !isFlightOrIntercitySpot(s));
      const fallbackAnchors = geoAnchors.length > 0 ? geoAnchors : pinned.filter((s) => !isPlanBSpot(s) && deps.hasValidCoords(s));
      if (fallbackAnchors.length > 0) {
        const lat = fallbackAnchors.reduce((acc, s) => acc + Number(s.lat), 0) / fallbackAnchors.length;
        const lon = fallbackAnchors.reduce((acc, s) => acc + Number(s.lon), 0) / fallbackAnchors.length;
        anchorCentroids.set(d, { lat, lon });
        centroids.set(d, { lat, lon });
      }
    }

    // 2. K-Means++ 遠距播種（確定性排序，避免每次預覽跳動）
    const sortedFlex = [...flexSpots].sort((a, b) => {
      const dayDiff = (Number(a.day) || 1) - (Number(b.day) || 1);
      if (dayDiff !== 0) return dayDiff;
      if (Number(a.lat) !== Number(b.lat)) return Number(a.lat) - Number(b.lat);
      if (Number(a.lon) !== Number(b.lon)) return Number(a.lon) - Number(b.lon);
      return String(a.id || '').localeCompare(String(b.id || ''));
    });

    const usedSeedIds = new Set();
    for (const d of activeDays) {
      if (centroids.has(d)) continue;
      const existingCentroids = Array.from(centroids.values());
      let chosen = null;
      if (existingCentroids.length === 0) {
        chosen = sortedFlex.find((s) => !isSpotClosedOnDay(s, d, trip)) || sortedFlex[0];
      } else {
        let bestScore = -1;
        for (const s of sortedFlex) {
          if (usedSeedIds.has(s.id)) continue;
          let minDist = Infinity;
          for (const c of existingCentroids) {
            const dist = deps.haversineKm(Number(s.lat), Number(s.lon), c.lat, c.lon);
            if (dist < minDist) minDist = dist;
          }
          const openBonus = isSpotClosedOnDay(s, d, trip) ? 0.1 : 1;
          const score = minDist * openBonus;
          if (score > bestScore) {
            bestScore = score;
            chosen = s;
          }
        }
        if (!chosen) chosen = sortedFlex[0];
      }
      if (chosen) {
        usedSeedIds.add(chosen.id);
        centroids.set(d, { lat: Number(chosen.lat), lon: Number(chosen.lon) });
      }
    }

    // 3. 平衡型 K-Means 迭代（僅在參與天數之間分配）
    const softCap = Math.max(3, Math.ceil(flexSpots.length / activeDays.length) + 1);
    const assignment = new Map(); // spotId -> day

    for (let iter = 0; iter < 15; iter++) {
      const nextAssignment = new Map();
      const dayCounts = new Map();
      for (const d of activeDays) dayCounts.set(d, 0);

      const rankedFlex = sortedFlex.map((s) => {
        const costs = [];
        for (const d of activeDays) {
          const c = centroids.get(d);
          const dist = c ? deps.haversineKm(Number(s.lat), Number(s.lon), c.lat, c.lon) : 0;
          const closedPenalty = isSpotClosedOnDay(s, d, trip) ? 500 : 0;
          costs.push({ day: d, cost: dist + closedPenalty });
        }
        costs.sort((a, b) => a.cost - b.cost);
        const regret = costs.length >= 2 ? costs[1].cost - costs[0].cost : 0;
        return { spot: s, regret };
      });
      rankedFlex.sort((a, b) => b.regret - a.regret);

      for (const { spot } of rankedFlex) {
        let bestDay = activeDaySet.has(Number(spot.day)) ? Number(spot.day) : activeDays[0];
        let bestScore = Infinity;
        for (const d of activeDays) {
          const c = centroids.get(d);
          const dist = c ? deps.haversineKm(Number(spot.lat), Number(spot.lon), c.lat, c.lon) : 0;
          const closedPenalty = isSpotClosedOnDay(spot, d, trip) ? 500 : 0;
          const count = dayCounts.get(d) || 0;
          const capPenalty = count >= softCap ? 8 + (count - softCap) * 4 : 0;
          const stayBias = d === Number(spot.day) ? -0.15 : 0;
          const totalScore = dist + closedPenalty + capPenalty + stayBias;
          if (totalScore < bestScore) {
            bestScore = totalScore;
            bestDay = d;
          }
        }
        nextAssignment.set(spot.id, bestDay);
        dayCounts.set(bestDay, (dayCounts.get(bestDay) || 0) + 1);
      }

      let changed = false;
      for (const s of sortedFlex) {
        if (assignment.get(s.id) !== nextAssignment.get(s.id)) {
          changed = true;
          break;
        }
      }
      assignment.clear();
      nextAssignment.forEach((d, id) => assignment.set(id, d));

      for (const d of activeDays) {
        const assignedSpots = sortedFlex.filter((s) => assignment.get(s.id) === d);
        if (assignedSpots.length === 0) continue;
        const meanLat = assignedSpots.reduce((acc, s) => acc + Number(s.lat), 0) / assignedSpots.length;
        const meanLon = assignedSpots.reduce((acc, s) => acc + Number(s.lon), 0) / assignedSpots.length;
        const anchor = anchorCentroids.get(d);
        if (anchor) {
          centroids.set(d, {
            lat: anchor.lat * 0.45 + meanLat * 0.55,
            lon: anchor.lon * 0.45 + meanLon * 0.55,
          });
        } else {
          centroids.set(d, { lat: meanLat, lon: meanLon });
        }
      }

      if (!changed) break;
    }

    // 4. 逐參與日以 dry-run 呼叫既有單日 2-opt 排程並彙整預覽結果
    const days = [];
    const movedSpots = [];
    for (const d of activeDays) {
      const pinned = pinnedByDay.get(d) || [];
      const pinnedMain = pinned.filter((s) => !isPlanBSpot(s));
      const pinnedPlanB = pinned.filter((s) => isPlanBSpot(s));
      const assignedFlex = sortedFlex.filter((s) => assignment.get(s.id) === d);

      for (const s of assignedFlex) {
        const origDay = Number(s.day) || 1;
        if (origDay !== d) {
          movedSpots.push({
            spotId: s.id,
            spotName: s.name || '未命名景點',
            fromDay: origDay,
            toDay: d,
          });
        }
      }

      const dayClones = [...pinnedMain, ...assignedFlex].map((s) => ({ ...s, day: d }));
      let finalSpots = dayClones;
      let totalKm = 0;
      if (dayClones.length >= 2) {
        const dayPlan = planOptimizedDayRoute(dayClones, { startMode: 'auto', trip });
        finalSpots = dayPlan.finalOrder || dayClones;
        totalKm = Number(dayPlan.totalKm) || 0;
      }

      const wd = getWeekdayForTripDay(d, trip);
      days.push({
        day: d,
        weekdayLabel: wd !== null ? `週${CLOSED_WEEKDAY_LABELS[wd]}` : '',
        spots: finalSpots.map((s) => ({
          id: s.id,
          name: s.name || '未命名景點',
          time: s.time || '',
          category: s.category || '景點體驗',
          origDay: Number((trip.itinerary || []).find((orig) => orig.id === s.id)?.day) || d,
          isPinned: isPinnedForMultiDayCluster((trip.itinerary || []).find((orig) => orig.id === s.id), deps),
        })),
        planBCount: pinnedPlanB.length,
        totalKm,
        movedInCount: assignedFlex.filter((s) => (Number(s.day) || 1) !== d).length,
      });
    }

    return {
      ok: true,
      totalDays: activeDays.length,
      tripTotalDays: totalDays,
      activeDays,
      days,
      movedSpots,
      totalMoved: movedSpots.length,
      totalFlex: flexSpots.length,
      skippedNoCoords,
    };
  }

  function applyMultiDayClusterSchedule(trip, plan) {
    const deps = getDeps();
    if (!deps || !trip || !plan?.ok || !Array.isArray(plan.days)) return false;

    const prevSnapshot = deps.captureItinerarySnapshot?.(trip) || null;
    const realById = new Map((trip.itinerary || []).map((s) => [s.id, s]));

    for (const dayEntry of plan.days) {
      const d = dayEntry.day;
      dayEntry.spots.forEach((plannedSpot, idx) => {
        const real = realById.get(plannedSpot.id);
        if (!real) return;
        real.day = d;
        if (!isFixedTimeAnchor(real) && plannedSpot.time) {
          real.time = plannedSpot.time;
        }
        real.order = idx;
      });
      const planBOnDay = (trip.itinerary || []).filter((s) => Number(s.day) === d && isPlanBSpot(s));
      planBOnDay.forEach((s, offset) => {
        s.order = dayEntry.spots.length + offset;
      });
      deps.clearDayManuallyOrdered?.(trip, d);
    }

    deps.saveState?.();
    deps.renderAll?.();
    window.TravelMapUI?.refresh?.();

    const undoOpts = prevSnapshot
      ? {
          actionLabel: '復原',
          durationMs: 9000,
          onAction: () => deps.restoreItinerarySnapshot?.(prevSnapshot, '已復原跨日地理分區排程前的行程'),
        }
      : {};
    deps.showToast?.(
      plan.totalMoved > 0
        ? `已完成跨日地理分區排程（調整 ${plan.totalMoved} 站日次並重算順路時間軸）`
        : '各日景點地理分區已屬順路，已同步重算各日順路時間軸',
      'success',
      undoOpts
    );
    return true;
  }

  function attach(deps) {
    d = deps;
  }

  window.TravelRouting = {
    attach,
    geocodeSpotQuick,
    lookupKnownAirport,
    parseFlightEndpoints,
    isArrivalAirportSpot,
    isDepartureAirportSpot,
    isAirportTransferSpot,
    isFlightOrIntercitySpot,
    syncAirportGroundNodesForDay,
    isLocationRedundantWithTitle,
    normalizeDurationMins,
    formatDurationBadgeText,
    isFixedTimeAnchor,
    isPlanBSpot,
    isRouteAnchorSpot,
    roundToNearest5,
    ceilTo5,
    formatMinutesToTime,
    formatExactMinutesToTime,
    getDefaultStayMinutes,
    parseStayMinutes,
    estimateIntracityTravelMinutes,
    extractAirportBufferMinutes,
    extractFlightArrivalMinutes,
    shouldSkipIntracityLeg,
    getWeekdayForTripDay,
    isSpotClosedOnDay,
    findOpenAlternativeDay,
    moveClosedSpotToDay,
    fixClosedDayConflictsForDay,
    autoFixDayScheduleOverlapAndOvertime,
    shiftFromSpotInDay,
    getRainPlanBSuggestion,
    swapOutdoorWithPlanBForDay,
    findCrossDayDecompressionSuggestion,
    applyCrossDayDecompression,
    planMultiDayClusterSchedule,
    applyMultiDayClusterSchedule,
    recalculateDayTimeline,
    evaluateDayScheduleHealth,
    recalculateActiveDayWithLegs,
    calibrateDayTimesOnly,
    calibrateAllTripDaysTimes,
    planOptimizedDayRoute,
    optimizeActiveDayRoute,
    findBestInsertionSlot,
    resolveMatrixModeForTrip,
    getConfiguredTravelMinutesBetween,
    autoCascadeAfterSpotSave,
  };

  if (window.TravelApp?._routingDeps) {
    attach(window.TravelApp._routingDeps);
  }
})();