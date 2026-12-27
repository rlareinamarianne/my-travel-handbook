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
          const nodeMins = arrMins !== null ? arrMins : depMins !== null ? roundToNearest5(depMins + 120) : 14 * 60;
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
            const leaveMins = depMins !== null ? roundToNearest5(Math.max(30, depMins - 150)) : 8 * 60;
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
          const leaveMins = depMins !== null ? roundToNearest5(Math.max(30, depMins - 165)) : 12 * 60;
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
    const text = `${spot.name || ''} ${spot.notes || ''}`;
    if (
      hasExplicitTime &&
      /(?:預約|预约|訂位|订位|起飛|起飞|發車|发车|開演|开演|場次|场次|Check-in|Check-out)/i.test(text)
    ) {
      return true;
    }
    return false;
  }

  function isPlanBSpot(spot) {
    return Boolean(spot?.isPlanB === true);
  }

  function isRouteAnchorSpot(spot) {
    const deps = getDeps();
    if (!spot) return false;
    if (deps && !deps.spotNeedsLocation(spot)) return true;
    return isFixedTimeAnchor(spot) || isFlightOrIntercitySpot(spot) || isAirportTransferSpot(spot) || Boolean(deps?.isHubOrTransitCategory(spot.category));
  }

  function roundToNearest5(mins) {
    const clamped = Math.min(Math.max(Number(mins) || 0, 0), 23 * 60 + 55);
    return Math.round(clamped / 5) * 5;
  }

  function formatMinutesToTime(totalMins) {
    const safe = roundToNearest5(totalMins);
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
    const explicitDur = normalizeDurationMins(spot?.durationMins);
    if (explicitDur) return explicitDur;
    if (spot?.hotelRole === 'depart' || spot?.hotelRole === 'return') return 0;
    if (spot?.hotelRole === 'checkin' || spot?.hotelRole === 'checkout') {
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

  function collectTimelineDiagnostics(daySpots, trip = null, squeezedSpots = []) {
    const deps = getDeps();
    const prefs = getEffectiveSchedulePrefs(trip);
    const paceMeta = getPacePresetMeta(prefs.pace);
    const hoursConflicts = [];
    let firstStartM = null;
    let lastEndM = null;

    for (const s of daySpots || []) {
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

    const totalSpanMins = firstStartM !== null && lastEndM !== null ? Math.max(0, lastEndM - firstStartM) : 0;
    const overtimeMins = Math.max(0, totalSpanMins - paceMeta.maxHours * 60);
    const allWarnings = [...hoursConflicts, ...squeezedSpots];
    if (overtimeMins > 0) {
      const spanHrs = (totalSpanMins / 60).toFixed(1);
      allWarnings.push(`當日總跨距約 ${spanHrs} 小時，超過目前「${paceMeta.label}」上限（${paceMeta.maxHours} 小時）`);
    }

    return {
      squeezedSpots,
      hoursConflicts,
      overtimeMins,
      totalSpanMins,
      paceMeta,
      allWarnings,
    };
  }

  /**
   * 2-opt 局部路徑交換優化：固定起點 ordered[0]，並將下一錨點 nextAnchor 納入尾端距離考量，
   * 消除貪婪演算法造成的頭尾折返與路徑交叉。
   */
  function optimizeSegment2Opt(ordered, nextAnchor, distFn) {
    const n = ordered.length;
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
        const suggestedLeave = roundToNearest5(Math.max(30, flightMins - bufferMins - travelMins));
        plannedMins[i] = Math.min(suggestedLeave, roundToNearest5(Math.max(0, flightMins - 30)));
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
            ? roundToNearest5(prevFlightArrival)
            : roundToNearest5(prevFlightArrival + 60 + estimateIntracityTravelMinutes(prevSpot, s, resolvedLegs, trip));
        } else {
          const prevMins =
            plannedMins[i - 1] !== null ? plannedMins[i - 1] : deps.parseTimeToMinutes(prevSpot.time) ?? 9 * 60;
          const stayMins = parseStayMinutes(prevSpot, trip);
          const travelMins = estimateIntracityTravelMinutes(prevSpot, s, resolvedLegs, trip);
          const interSpotBuffer =
            stayMins > 0 && s.hotelRole !== 'return' && !isArrivalAirportSpot(s) ? paceMeta.bufferMins : 0;
          targetMins = roundToNearest5(prevMins + stayMins + travelMins + interSpotBuffer);
        }
      }

      // 步驟 3.2：若景點設有開門時間（非跨夜營業）且預計過早抵達，自動對齊開門時間（不越過後方固定錨點）
      const openM = deps.parseTimeToMinutes(s.openTime);
      const closeM = deps.parseTimeToMinutes(s.closeTime);
      const isOvernightVenue = openM !== null && closeM !== null && closeM <= openM;
      if (openM !== null && !isOvernightVenue && targetMins < openM) {
        if (nextBoundMins === null || openM < nextBoundMins) {
          targetMins = roundToNearest5(openM);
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
          targetMins = roundToNearest5(Math.min(safeCeiling, Math.max(minFloor, nextBoundMins - 30)));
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
    if (mainSpots.length < 2) {
      return {
        status: 'empty',
        spotCount: mainSpots.length,
        totalSpanMins: 0,
        spanHoursText: '0.0',
        paceMeta,
        isOvertime: false,
        missingCoordsCount: 0,
        warnings: [],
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
              ? roundToNearest5(prevFlightArrival)
              : roundToNearest5(prevFlightArrival + 60 + estimateIntracityTravelMinutes(prev, cur, resolvedLegs, trip));
          } else {
            const prevMins = deps.parseTimeToMinutes(prev.time) ?? 9 * 60;
            const stayMins = parseStayMinutes(prev, trip);
            const travelMins = estimateIntracityTravelMinutes(prev, cur, resolvedLegs, trip);
            const interSpotBuffer =
              stayMins > 0 && cur.hotelRole !== 'return' && !isArrivalAirportSpot(cur) ? paceMeta.bufferMins : 0;
            nextMins = roundToNearest5(prevMins + stayMins + travelMins + interSpotBuffer);
          }

          const openM = deps.parseTimeToMinutes(cur.openTime);
          const closeM = deps.parseTimeToMinutes(cur.closeTime);
          const isOvernightVenue = openM !== null && closeM !== null && closeM <= openM;
          if (openM !== null && !isOvernightVenue && nextMins < openM) {
            nextMins = roundToNearest5(openM);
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

    if (options?.changedModeLabel) {
      if (shiftedCount > 0) {
        deps.showToast(`已切換為「${options.changedModeLabel}」，並自動順延後續 ${shiftedCount} 個行程時間`);
      } else {
        deps.showToast(`已切換為「${options.changedModeLabel}」`);
      }
    }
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

  // ==================== UNIFIED ROUTE OPTIMIZER (SINGLE SOURCE FOR PREVIEW & APPLY) ====================
  function planOptimizedDayRoute(daySpots, options = {}) {
    const deps = getDeps();
    const trip = options?.trip || deps?.getActiveTrip?.() || null;
    const startMode = options?.startMode || 'auto';
    const customStartId = options?.customStartId || '';

    const safeInput = Array.isArray(daySpots) ? daySpots.filter((s) => !isPlanBSpot(s)) : [];
    const beforeById = new Map();
    safeInput.forEach((s, idx) => {
      beforeById.set(s.id, { idx, time: s.time || '' });
    });

    const clonedSpots = safeInput.map((s) => ({ ...s }));
    const segments = [];
    let currentFlex = [];
    for (const spot of clonedSpots) {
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

    const distFn = (a, b) => deps.haversineKm(a.lat, a.lon, b.lat, b.lon);
    const finalOrder = [];
    let totalKm = 0;
    let anchorCount = 0;
    let optimizedBlocks = 0;

    for (let segIdx = 0; segIdx < segments.length; segIdx++) {
      const seg = segments[segIdx];
      if (seg.type === 'anchor') {
        anchorCount++;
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

      // 往前探查下一個具座標的錨點（例如返酒店／預約餐廳／前往機場），供 2-opt 優化尾段銜接
      let nextAnchor = null;
      for (let k = segIdx + 1; k < segments.length; k++) {
        if (segments[k].type === 'anchor' && deps?.hasValidCoords(segments[k].item)) {
          nextAnchor = segments[k].item;
          break;
        }
      }

      let startSpot = deps?.hasValidCoords(block[0]) ? block[0] : withCoords[0];

      if (startMode === 'custom' && customStartId) {
        const customHit = withCoords.find((s) => s.id === customStartId);
        if (customHit) startSpot = customHit;
      } else if (startMode === 'hotel') {
        const hotelHit = withCoords.find((s) => s.hotelRole || deps?.isHotelCategory(s.category));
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
        } else {
          const hotelHit = withCoords.find((s) => s.hotelRole || deps?.isHotelCategory(s.category));
          if (hotelHit) startSpot = hotelHit;
        }
      }

      // 1. 初始路徑：Nearest Neighbor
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

      // 2. 2-opt 局部交換優化（固定起點，納入尾端錨點距離）
      const optimizedOrder = optimizeSegment2Opt(greedyOrder, nextAnchor, distFn);
      for (let i = 0; i < optimizedOrder.length - 1; i++) {
        totalKm += distFn(optimizedOrder[i], optimizedOrder[i + 1]);
      }

      [...optimizedOrder, ...withoutCoords].forEach((s) => finalOrder.push(s));
    }

    const diag = recalculateDayTimeline(finalOrder, trip);

    const missingCoordsCount = finalOrder.filter(
      (s) => deps?.spotNeedsLocation(s) && !deps?.hasValidCoords(s) && !isFlightOrIntercitySpot(s)
    ).length;

    const orderChanged = finalOrder.some((s, idx) => beforeById.get(s.id)?.idx !== idx);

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
      // 若啟用線上路線，先針對缺座標景點嘗試補齊（最多 6 站）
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

      // 呼叫與預覽完全一致的單一核心演算法
      const plan = planOptimizedDayRoute(daySpots, {
        startMode: options?.startMode || 'auto',
        customStartId: options?.customStartId || '',
        trip,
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
        deps.showToast(
          `已完成 Day ${deps.uiState.activeDay} 順路排序與時間重算（市內段約 ${plan.totalKm.toFixed(1)} 公里）`,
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

      const nextTimeStr = formatExactMinutesToTime(expectedCurStart);
      if (nextTimeStr !== (cur.time || '')) {
        cur.time = nextTimeStr;
        shiftedCount++;
      }
    }

    return { shiftedCount, conflict, snapshot };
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
    formatMinutesToTime,
    formatExactMinutesToTime,
    getDefaultStayMinutes,
    parseStayMinutes,
    estimateIntracityTravelMinutes,
    extractAirportBufferMinutes,
    extractFlightArrivalMinutes,
    shouldSkipIntracityLeg,
    recalculateDayTimeline,
    evaluateDayScheduleHealth,
    recalculateActiveDayWithLegs,
    calibrateAllTripDaysTimes,
    planOptimizedDayRoute,
    optimizeActiveDayRoute,
    getConfiguredTravelMinutesBetween,
    autoCascadeAfterSpotSave,
  };

  if (window.TravelApp?._routingDeps) {
    attach(window.TravelApp._routingDeps);
  }
})();
