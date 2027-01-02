(() => {
  'use strict';

  const MAX_VOUCHER_IMAGES = 2;

  const FILTER_TABS = [
    { key: 'all', label: '全部憑證' },
    { key: 'transport', label: '✈️ 機票／🚂 高鐵／🚗 租車' },
    { key: 'hotel', label: '🏨 酒店住宿' },
    { key: 'ticket', label: '🎟️ 門票／其他憑證' },
  ];

  let activeFilter = 'all';
  // draftImages: Array<{ id, imageRef?, dataUrl?, blob?, previewUrl?, isNew? }>
  let draftImages = [];
  let removedImageRefs = [];
  let draftReturnImages = [];
  let removedReturnImageRefs = [];
  let voucherRenderVersion = 0;

  function getEntryImageRef(entry) {
    return typeof entry === 'object' && entry?.imageRef ? entry.imageRef : '';
  }

  function getEntryFallbackUrl(entry) {
    if (typeof entry === 'string') return entry;
    return typeof entry === 'object' && entry?.dataUrl ? entry.dataUrl : '';
  }

  function cleanupDraftPreviewUrls() {
    for (const item of [...draftImages, ...draftReturnImages]) {
      if (item?.isNew && item?.previewUrl) {
        try {
          URL.revokeObjectURL(item.previewUrl);
        } catch {}
      }
    }
  }

  async function hydrateVoucherImages(container, expectedVersion = null) {
    if (!container) return;
    const imgs = Array.from(container.querySelectorAll('img[data-idb-vch-ref]'));
    if (imgs.length === 0) return;

    await Promise.all(
      imgs.map(async (img) => {
        const ref = img.dataset.idbVchRef || '';
        const fallback = img.dataset.fallbackSrc || '';
        let url = fallback;
        if (ref && window.TravelStorage) {
          url = await window.TravelStorage.getImageUrl(ref, fallback);
        }
        if (expectedVersion !== null && expectedVersion !== voucherRenderVersion) return;
        if (url) {
          img.src = url;
          img.classList.remove('opacity-0', 'hidden');
          img.parentElement?.classList.remove('animate-pulse');
          const oldMissing = img.parentElement?.querySelector('[data-vch-img-missing]');
          if (oldMissing) oldMissing.remove();
        } else {
          img.parentElement?.classList.remove('animate-pulse');
          img.classList.remove('opacity-0');
          img.classList.add('hidden');
          if (img.parentElement && !img.parentElement.querySelector('[data-vch-img-missing]')) {
            const placeholder = document.createElement('div');
            placeholder.dataset.vchImgMissing = '1';
            placeholder.className =
              'w-full h-full flex flex-col items-center justify-center bg-cream-100 text-ink-light text-[10px] leading-tight px-1 text-center';
            placeholder.title = '此圖片僅存於原上傳裝置的本機儲存空間';
            placeholder.innerHTML = '<span class="text-sm">🖼️</span><span>僅存原機</span>';
            img.parentElement.appendChild(placeholder);
            const zoomBadge = img.parentElement.querySelector('span');
            if (zoomBadge) zoomBadge.classList.add('hidden');
          }
        }
      })
    );
  }

  function app() {
    return window.TravelApp;
  }

  function ensureVouchersArray() {
    const trip = app().getState();
    if (!Array.isArray(trip.vouchers)) {
      trip.vouchers = [];
    }
    return trip.vouchers;
  }

  // ==================== DATE & UTILITY HELPERS ====================
  function parseYmd(dateStr) {
    if (!dateStr) return null;
    const parts = String(dateStr).split('-').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function calculateNights(startStr, endStr) {
    const s = parseYmd(startStr);
    const e = parseYmd(endStr);
    if (!s || !e || e <= s) return 0;
    return Math.round((e.getTime() - s.getTime()) / 86400000);
  }

  function getDayNumberForDate(dateStr) {
    const trip = app().getState();
    const start = parseYmd(trip.startDate);
    const target = parseYmd(dateStr);
    const totalDays = app().getTripDays();
    if (!start || !target) return 1;
    const diff = Math.round((target.getTime() - start.getTime()) / 86400000) + 1;
    return Math.min(Math.max(diff, 1), totalDays);
  }

  function normalizeDateMatch(y, m, d) {
    const yy = String(y).padStart(4, '0');
    const mm = String(Number(m)).padStart(2, '0');
    const dd = String(Number(d)).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }

  async function copyToClipboard(text) {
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

  // ==================== METHOD B: IMAGE COMPRESSION VIA TravelStorage ====================
  async function compressVoucherImageToBlob(file) {
    return window.TravelStorage.compressImageToBlob(file, {
      maxEdge: 1600,
      targetBytes: 300 * 1024,
    });
  }

  // ==================== METHOD A: SMART PASTE REGEX PARSER ====================
  const KNOWN_AIRPORT_MAP = {
    // 港澳台
    MFM: '澳門國際機場',
    HKG: '香港國際機場',
    TPE: '台北桃園國際機場',
    TSA: '台北松山機場',
    KHH: '高雄國際機場',
    RMQ: '台中清泉崗機場',
    // 日本
    NRT: '東京成田國際機場',
    HND: '東京羽田國際機場',
    KIX: '大阪關西國際機場',
    ITM: '大阪伊丹機場',
    FUK: '福岡機場',
    CTS: '札幌新千歲機場',
    OKA: '沖繩那霸機場',
    NGO: '名古屋中部國際機場',
    SDJ: '仙台機場',
    // 韓國
    ICN: '首爾仁川國際機場',
    GMP: '首爾金浦國際機場',
    PUS: '釜山金海國際機場',
    CJU: '濟州國際機場',
    // 東南亞
    BKK: '曼谷素萬那普機場',
    DMK: '曼谷廊曼國際機場',
    CNX: '清邁國際機場',
    HKT: '布吉國際機場',
    SIN: '新加坡樟宜機場',
    KUL: '吉隆坡國際機場',
    SGN: '胡志明市新山一機場',
    HAN: '河內內排國際機場',
    DAD: '峴港國際機場',
    MNL: '馬尼拉國際機場',
    CGK: '雅加達蘇加諾-哈達機場',
    DPS: '峇里島伍拉·賴機場',
    // 中國內地
    PEK: '北京首都國際機場',
    PKX: '北京大興國際機場',
    PVG: '上海浦東國際機場',
    SHA: '上海虹橋國際機場',
    CAN: '廣州白雲國際機場',
    SZX: '深圳寶安國際機場',
    ZUH: '珠海金灣機場',
    CTU: '成都雙流國際機場',
    TFU: '成都天府國際機場',
    CKG: '重慶江北國際機場',
    XIY: '西安咸陽國際機場',
    HGH: '杭州蕭山國際機場',
    NKG: '南京祿口國際機場',
    XMN: '廈門高崎國際機場',
    WUH: '武漢天河國際機場',
    CSX: '長沙黃花國際機場',
    KMG: '昆明長水國際機場',
    // 歐洲與中東
    LHR: '倫敦希斯洛機場',
    LGW: '倫敦蓋威克機場',
    CDG: '巴黎戴高樂機場',
    FRA: '法蘭克福機場',
    AMS: '阿姆斯特丹史基浦機場',
    ZRH: '蘇黎世機場',
    FCO: '羅馬菲烏米奇諾機場',
    MXP: '米蘭馬爾彭薩機場',
    MAD: '馬德里巴拉哈斯機場',
    BCN: '巴塞隆納機場',
    IST: '伊斯坦堡機場',
    DXB: '杜拜國際機場',
    DOH: '杜哈哈馬德國際機場',
    // 北美與紐澳
    LAX: '洛杉磯國際機場',
    SFO: '舊金山國際機場',
    JFK: '紐約甘迺迪機場',
    EWR: '紐約紐華克機場',
    SEA: '西雅圖國際機場',
    ORD: '芝加哥歐海爾機場',
    YVR: '溫哥華國際機場',
    YYZ: '多倫多皮爾遜機場',
    SYD: '雪梨機場',
    MEL: '墨爾本機場',
    AKL: '奧克蘭機場',
  };

  const KNOWN_IATA_CODES = new Set(Object.keys(KNOWN_AIRPORT_MAP));

  function formatAirportFromIata(rawVal) {
    const cleaned = String(rawVal || '').trim();
    if (!cleaned) return '';
    const upper = cleaned.toUpperCase();
    if (/^[A-Z]{3}$/.test(upper) && KNOWN_AIRPORT_MAP[upper]) {
      return `${upper} ${KNOWN_AIRPORT_MAP[upper]}`;
    }
    return cleaned;
  }

  function ensureAirportDatalist() {
    let dl = document.getElementById('voucher-airport-datalist');
    if (dl) return dl;
    dl = document.createElement('datalist');
    dl.id = 'voucher-airport-datalist';
    dl.innerHTML = Object.entries(KNOWN_AIRPORT_MAP)
      .map(([code, name]) => `<option value="${code} ${name}"></option>`)
      .join('');
    document.body.appendChild(dl);
    return dl;
  }

  function updateAirportDatalistBinding(isFlight) {
    ensureAirportDatalist();
    const fieldIds = [
      'voucher-origin',
      'voucher-destination',
      'voucher-return-origin',
      'voucher-return-destination',
    ];
    fieldIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (isFlight) {
        el.setAttribute('list', 'voucher-airport-datalist');
      } else {
        el.removeAttribute('list');
      }
    });
  }

  const TYPE_DISPLAY_NAMES = {
    flight: '機票',
    train: '高鐵/火車',
    car: '自駕租車',
    hotel: '酒店住宿',
    ticket: '門票/體驗',
  };

  function toHalfWidth(str) {
    return String(str || '')
      .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .replace(/：/g, ':')
      .replace(/　/g, ' ');
  }

  function preprocessConfirmationText(rawText) {
    const normalized = toHalfWidth(rawText)
      .replace(/\r\n?/g, '\n')
      .replace(/https?:\/\/\S+/gi, ' ')
      // 移除常見客服電話與免責／提示尾句，避免誤抓為訂單號或路線
      .replace(/(?:客服(?:電話|熱線|热线)|服務熱線|服务热线|聯繫電話|联系电话)\s*[:：]?\s*[+\d\s-]{7,18}/gi, ' ')
      .replace(/(?:溫馨提示|温馨提示|退改規則|退改规则|注意事項|注意事项|祝您旅途愉快|下載\s*App|下载\s*App)[^\n]*/gi, ' ');

    return normalized
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  }

  function isValidYmd(y, m, d) {
    const yi = Number(y);
    const mi = Number(m);
    const di = Number(d);
    if (!Number.isInteger(yi) || !Number.isInteger(mi) || !Number.isInteger(di)) return false;
    if (yi < 2000 || yi > 2099 || mi < 1 || mi > 12 || di < 1 || di > 31) return false;
    const dt = new Date(yi, mi - 1, di);
    return dt.getFullYear() === yi && dt.getMonth() === mi - 1 && dt.getDate() === di;
  }

  function extractSemanticDates(text, fallbackYear) {
    // 收集所有合法日期與其在原文中的位置，同時支援 YYYY-MM-DD / YYYY/MM/DD / YYYY年M月D日 與 M月D日
    const found = [];
    const occupied = [];
    const isOccupied = (start, end) => occupied.some(([s, e]) => start < e && end > s);

    const fullDateRe = /(20\d{2})\s*[-/年.]\s*(\d{1,2})\s*[-/月.]\s*(\d{1,2})\s*日?/g;
    let m;
    while ((m = fullDateRe.exec(text)) !== null) {
      if (!isValidYmd(m[1], m[2], m[3])) continue;
      const iso = normalizeDateMatch(m[1], m[2], m[3]);
      occupied.push([m.index, m.index + m[0].length]);
      found.push({ iso, index: m.index, end: m.index + m[0].length });
    }

    // 使用相容舊版 iOS Safari 的前導邊界比對（避免 lookbehind 語法錯誤）
    const mdDateRe = /(?:^|[^\d])(\d{1,2})\s*月\s*(\d{1,2})\s*日/g;
    while ((m = mdDateRe.exec(text)) !== null) {
      const leadOffset = /^\d/.test(m[0]) ? 0 : 1;
      const startIdx = m.index + leadOffset;
      const endIdx = m.index + m[0].length;
      if (isOccupied(startIdx, endIdx)) continue;
      if (!isValidYmd(fallbackYear, m[1], m[2])) continue;
      const iso = normalizeDateMatch(fallbackYear, m[1], m[2]);
      occupied.push([startIdx, endIdx]);
      found.push({ iso, index: startIdx, end: endIdx });
    }

    found.sort((a, b) => a.index - b.index);

    // 過濾「下單日期／預訂日期」這類非行程日期（若還有其他日期時）
    const nonBookingDates = found.filter((item) => {
      const before = text.slice(Math.max(0, item.index - 14), item.index);
      return !/(?:下單|下单|預訂時間|预订时间|出票|開票|开票|訂單創建|订单创建)/.test(before);
    });
    const candidates = nonBookingDates.length > 0 ? nonBookingDates : found;

    let startDate = '';
    let endDate = '';

    // 優先偵測明確日期區間（如 2026-04-10 至 2026-04-13 或 4月10日-4月13日）
    for (let i = 0; i < candidates.length - 1; i++) {
      const between = text.slice(candidates[i].end, candidates[i + 1].index);
      if (/^\s*(?:-|–|—|~|～|➔|->|→|至|到)\s*$/.test(between)) {
        startDate = candidates[i].iso;
        endDate = candidates[i + 1].iso;
        break;
      }
    }

    // 依鄰近語意關鍵字定位開始／結束日期
    const startKwRe = /(?:出發|出发|起飛|起飞|發車|发车|乘車|乘车|入住|check[\s-]*in|使用日期|入場|入场|去程)\s*(?:日期)?\s*[:：]?\s*$/i;
    const endKwRe = /(?:退房|離店|离店|check[\s-]*out|抵達日期|抵达日期|回程|結束|结束)\s*(?:日期)?\s*[:：]?\s*$/i;

    for (const item of candidates) {
      const ctx = text.slice(Math.max(0, item.index - 18), item.index);
      if (!startDate && startKwRe.test(ctx)) {
        startDate = item.iso;
      } else if (!endDate && endKwRe.test(ctx)) {
        endDate = item.iso;
      }
    }

    const uniqueIsos = [];
    for (const item of candidates) {
      if (!uniqueIsos.includes(item.iso)) uniqueIsos.push(item.iso);
    }

    if (!startDate && uniqueIsos.length >= 1) {
      startDate = uniqueIsos[0];
    }
    if (!endDate && uniqueIsos.length >= 2) {
      const later = uniqueIsos.find((d) => d !== startDate && d >= startDate);
      if (later) endDate = later;
    }

    return { startDate, endDate };
  }

  function extractSemanticTimes(text, voucherType) {
    let startTime = '';
    let endTime = '';

    // 1. 優先偵測明確時間區間（如 09:15-11:30、09:15 ➔ 11:30、15:00 至 18:00）
    const rangeRe = /\b([01]?\d|2[0-3]):([0-5]\d)\s*(?:-|–|—|~|～|➔|->|→|至)\s*([01]?\d|2[0-3]):([0-5]\d)\b/;
    const rangeMatch = text.match(rangeRe);
    if (rangeMatch) {
      startTime = `${String(rangeMatch[1]).padStart(2, '0')}:${rangeMatch[2]}`;
      endTime = `${String(rangeMatch[3]).padStart(2, '0')}:${rangeMatch[4]}`;
      return { startTime, endTime };
    }

    // 2. 收集全部 HH:MM（相容舊版 Safari，同時抓取時間前後文以支援「09:15開／10:03到」「15:00入住」）
    const found = [];
    const timeRe = /(?:^|[^\d])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g;
    let m;
    while ((m = timeRe.exec(text)) !== null) {
      const leadOffset = /^\d/.test(m[0]) ? 0 : 1;
      const startIdx = m.index + leadOffset;
      const endIdx = m.index + m[0].length;
      const before = text.slice(Math.max(0, startIdx - 18), startIdx);
      const after = text.slice(endIdx, Math.min(text.length, endIdx + 12));
      if (/(?:下單|下单|出票|開票|开票|預訂時間|预订时间|列印|打印)/.test(before)) continue;
      const formatted = `${String(m[1]).padStart(2, '0')}:${m[2]}`;
      found.push({ time: formatted, index: startIdx, before, after });
    }

    const startBeforeRe = /(?:出發|出发|起飛|起飞|發車|发车|入住|check[\s-]*in|入場|入场|開始|开始)\s*(?:時間|时间)?\s*[:：]?\s*$/i;
    const endBeforeRe = /(?:抵達|抵达|到達|到达|降落|終到|终到|退房|check[\s-]*out|結束|结束)\s*(?:時間|时间)?\s*[:：]?\s*$/i;
    const startAfterRe = /^\s*(?:開|开|出發|出发|起飛|起飞|發車|发车|入住|入場|入场|起)/;
    const endAfterRe = /^\s*(?:到|抵達|抵达|到達|到达|降落|退房|離店|离店|前)/;

    for (const item of found) {
      if (!startTime && (startBeforeRe.test(item.before) || startAfterRe.test(item.after))) {
        startTime = item.time;
      } else if (!endTime && (endBeforeRe.test(item.before) || endAfterRe.test(item.after))) {
        endTime = item.time;
      }
    }

    const uniqueTimes = [];
    for (const item of found) {
      if (!uniqueTimes.includes(item.time)) uniqueTimes.push(item.time);
    }

    if (!startTime && uniqueTimes.length >= 1) {
      startTime = uniqueTimes[0];
    }
    if (!endTime && voucherType !== 'ticket' && uniqueTimes.length >= 2) {
      const next = uniqueTimes.find((t) => t !== startTime);
      if (next) endTime = next;
    }

    return { startTime, endTime };
  }

  function cleanRoutePlace(raw) {
    return String(raw || '')
      .replace(/^(?:出發地?|出发地?|起點|起点|抵達地?|抵达地?|目的地|終點|终点|從|从)\s*[:：]?\s*/i, '')
      .replace(/\s*(?:出發|出发|起飛|起飞|發車|发车|抵達|抵达|到達|到达)$/i, '')
      .trim();
  }

  function parseConfirmationText(rawText) {
    const text = preprocessConfirmationText(rawText);
    if (!text) return null;

    const trip = app()?.getState?.();
    const fallbackYear =
      (trip?.startDate && /^\d{4}/.test(trip.startDate) ? Number(trip.startDate.slice(0, 4)) : null) ||
      new Date().getFullYear();

    const result = {
      type: 'flight',
      origin: '',
      destination: '',
      codeNumber: '',
      hotelName: '',
      roomType: '',
      address: '',
      ticketTitle: '',
      venue: '',
      date: '',
      endDate: '',
      startTime: '',
      endTime: '',
      seat: '',
      terminal: '',
      bookingRef: '',
      amount: '',
      matchedCount: 0,
      matchedFields: [],
    };

    const recordField = (label, value) => {
      if (!value) return;
      result.matchedCount++;
      result.matchedFields.push(`${label}：${value}`);
    };

    // 1. 憑證類型加權評分（避免單一詞彙誤判，如「酒店機場接駁」被誤判為機票）
    const cnRailMatch = text.match(/\b([GDCZTK]\d{1,4})\b/i);
    const twJpRailMatch = text.match(
      /(?:高鐵|高铁|台鐵|台铁|自強|莒光|太魯閣|普悠瑪)\s*(\d{2,4})|\b((?:NOZOMI|HIKARI|KODAMA|HAYABUSA|HARUKA|SKYLINER|N'EX)\s*\d{0,3})\b/i
    );
    const flightMatch = text.match(
      /\b((?:CX|NX|BR|CI|JX|JL|NH|SQ|KE|OZ|UO|HX|MU|CA|CZ|HU|FM|TR|MM|GK|IT|AK|FD|TG|VN|MH|PR|QF|UA|AA|DL|BA|LH|AF|KL|EK|QR|3U|ZH|MF|9C|HO|HB|TW|LJ|ZE|7C)\s?\d{2,4})\b/
    );
    const iataInText = Array.from(
      new Set(
        (text.match(/\b[A-Z]{3}\b/g) || []).filter((code) => KNOWN_IATA_CODES.has(code))
      )
    );

    const scores = { flight: 0, train: 0, hotel: 0, ticket: 0 };

    if (flightMatch) scores.flight += 5;
    if (iataInText.length >= 2) scores.flight += 4;
    if (/登機證|登机牌|航班號|航班号|起飛|起飞|航廈|航站樓|值機|值机|boarding\s*pass|pnr/i.test(text)) scores.flight += 4;
    if (/航班|機場|机场|flight|airline|airways/i.test(text)) scores.flight += 2;

    if (cnRailMatch) scores.train += 5;
    if (twJpRailMatch) scores.train += 4;
    if (/12306|檢票口|检票口|二等座|一等座|商務座|商务座|硬臥|軟臥|\d{1,2}\s*車\s*\d{1,2}[A-F]?/i.test(text)) scores.train += 4;
    if (/高鐵|高铁|動車|动车|火車|火车|車次|车次|發車|发车|月台|站台|列車|列车|新幹線|shinkansen/i.test(text)) scores.train += 2;

    if (/入住|退房|離店|离店|check[\s-]*in|check[\s-]*out|房型|間夜|间夜|agoda|booking\.com|airbnb|hotels\.com/i.test(text)) scores.hotel += 5;
    if (/酒店|飯店|饭店|旅宿|民宿|賓館|宾馆|度假村|hotel|resort|hostel|ryokan/i.test(text)) scores.hotel += 3;

    if (/門票|门票|入場券|入场券|展覽|展览|樂園|乐园|演出|演唱會|演唱会|美術館|美术馆|博物館|博物馆|快速通關|快速通关|klook|kkday|teamlab|環球影城|环球影城|迪士尼|disneyland|usj/i.test(text)) scores.ticket += 5;
    if (/入場|入场|體驗|体验|場館|场馆|admission|exhibition|museum|park/i.test(text)) scores.ticket += 2;

    const rankedTypes = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    if (rankedTypes[0][1] > 0) {
      result.type = rankedTypes[0][0];
    }

    // 2. 擷取航班號／車次
    if (result.type === 'train') {
      if (cnRailMatch) {
        result.codeNumber = cnRailMatch[1].toUpperCase();
      } else if (twJpRailMatch) {
        result.codeNumber = (twJpRailMatch[0] || '').replace(/\s+/g, ' ').trim().toUpperCase();
      }
      if (result.codeNumber) recordField('車次', result.codeNumber);
    } else if (result.type === 'flight' && flightMatch) {
      result.codeNumber = flightMatch[1].replace(/\s+/g, '').toUpperCase();
      recordField('航班', result.codeNumber);
    }

    // 3. 語意化日期解析（支援缺年份的 M月D日 與關鍵字定位）
    const { startDate, endDate } = extractSemanticDates(text, fallbackYear);
    if (startDate) {
      result.date = startDate;
      recordField(result.type === 'hotel' ? '入住日' : '日期', startDate);
    }
    if (endDate && result.type === 'hotel') {
      result.endDate = endDate;
      recordField('退房日', endDate);
    }

    // 4. 語意化時間解析（優先支援時間區間拆分與鄰近關鍵字）
    const { startTime, endTime } = extractSemanticTimes(text, result.type);
    if (startTime) result.startTime = startTime;
    if (endTime && result.type !== 'ticket') result.endTime = endTime;
    if (result.startTime && result.endTime) {
      recordField('時間', `${result.startTime}–${result.endTime}`);
    } else if (result.startTime) {
      recordField('時間', result.startTime);
    }

    // 5. 精準擷取訂位代號／訂單號／PNR（排除純日期與電話誤抓）
    const refMatch = text.match(
      /(?:訂單編號|订单编号|訂單號|订单号|預訂編號|预订编号|確認編號|确认编号|確認號|确认号|訂位代號|订位代号|取票號|取票号|憑證編號|凭证编号|PNR|Booking\s*(?:ID|No\.?|Ref)|Confirmation\s*(?:No\.?|Code|Number)?|Reference|Order\s*(?:ID|No\.?))\s*[:：#]?\s*([A-Z0-9][A-Z0-9-]{4,21})\b/i
    );
    if (refMatch) {
      const candidateRef = refMatch[1].trim().toUpperCase();
      const isDateLike = /^20\d{2}-\d{2}-\d{2}$/.test(candidateRef);
      const isPhoneLike = /^1[3-9]\d{9}$/.test(candidateRef);
      if (!isDateLike && !isPhoneLike) {
        result.bookingRef = candidateRef;
        recordField('編號', candidateRef);
      }
    }

    // 6. 交通憑證：起訖路線、座位、航廈／檢票口
    if (result.type === 'flight' || result.type === 'train') {
      const originLabel = text.match(/(?:出發地?|出发地?|起點|起点|出發站|出发站|出發機場|出发机场)\s*[:：]\s*([^\n\r,，;；]{2,22})/i);
      const destLabel = text.match(/(?:目的地|終點|终点|到達站|到达站|抵達站|抵达站|抵達機場|抵达机场)\s*[:：]\s*([^\n\r,，;；]{2,22})/i);
      if (originLabel && destLabel) {
        result.origin = cleanRoutePlace(originLabel[1]);
        result.destination = cleanRoutePlace(destLabel[1]);
      } else {
        const arrowRoute = text.match(
          /([\u4e00-\u9fa5A-Za-z]{2,12}(?:國際機場|国际机场|機場|机场|高鐵站|高铁站|火車站|火车站|西九龍|站)?)\s*(?:➔|->|→|—|–|飛往|飞往|開往|开往|至|到|\s+-\s+)\s*([\u4e00-\u9fa5A-Za-z]{2,12}(?:國際機場|国际机场|機場|机场|高鐵站|高铁站|火車站|火车站|西九龍|站)?)/
        );
        if (arrowRoute && !/^\d/.test(arrowRoute[1]) && !/^\d/.test(arrowRoute[2])) {
          result.origin = cleanRoutePlace(arrowRoute[1]);
          result.destination = cleanRoutePlace(arrowRoute[2]);
        } else if (iataInText.length >= 2) {
          result.origin = iataInText[0];
          result.destination = iataInText[1];
        } else if (result.type === 'train') {
          const stations = Array.from(new Set(text.match(/[\u4e00-\u9fa5]{2,6}站/g) || []));
          if (stations.length >= 2) {
            result.origin = stations[0];
            result.destination = stations[1];
          }
        }
      }
      if (result.origin && result.destination) {
        recordField('路線', `${result.origin} → ${result.destination}`);
      }

      // Seat
      const railSeat = text.match(/(\d{1,2}\s*車\s*\d{1,2}[A-F]?(?:號|座)?)/i);
      const airSeat = text.match(/(?:座位號?|座位|Seat)\s*[:：]?\s*(\d{1,2}[A-K])\b/i);
      if (railSeat) {
        result.seat = railSeat[1].replace(/\s+/g, '');
        recordField('座位', result.seat);
      } else if (airSeat) {
        result.seat = airSeat[1].toUpperCase();
        recordField('座位', result.seat);
      }

      // Terminal / Gate / Platform
      const termMatch = text.match(/(?:航廈|航站樓|航站楼|Terminal|登機門|登机口|Gate|檢票口|检票口|月台|站台)\s*[:：]?\s*([A-Z0-9\u4e00-\u9fa5-]{1,12})/i);
      if (termMatch) {
        result.terminal = termMatch[0].replace(/\s+/g, ' ').trim();
        recordField('登機/檢票', result.terminal);
      }
    }

    // 7. 酒店憑證：酒店名稱、房型、地址
    if (result.type === 'hotel') {
      const hotelLabel = text.match(/(?:酒店名稱|酒店名称|飯店名稱|饭店名称|酒店|飯店|饭店|住宿|旅宿|Hotel)\s*[:：]\s*([^\n\r]{2,42})/i);
      if (hotelLabel) {
        result.hotelName = hotelLabel[1].trim();
      } else {
        const hotelLine = text
          .split('\n')
          .find((line) => /(?:酒店|飯店|饭店|旅宿|民宿|賓館|宾馆|Hotel|Resort|Ryokan|Inn)\b/i.test(line) && line.length <= 48);
        if (hotelLine) result.hotelName = hotelLine.trim();
      }
      if (result.hotelName) recordField('酒店', result.hotelName);

      const roomLabel = text.match(/(?:房型|房間類型|房间类型|房間|Room(?:\s*Type)?)\s*[:：]\s*([^\n\r]{2,38})/i);
      if (roomLabel) {
        result.roomType = roomLabel[1].trim();
        recordField('房型', result.roomType);
      }
      const addrLabel = text.match(/(?:酒店地址|飯店地址|地址|位置|Address)\s*[:：]\s*([^\n\r]{4,85})/i);
      if (addrLabel) {
        result.address = addrLabel[1].trim();
        recordField('地址', '已填入');
      }
    }

    // 8. 門票／體驗憑證：名稱與場館
    if (result.type === 'ticket') {
      const titleLabel = text.match(/(?:門票名稱|门票名称|活動名稱|活动名称|項目名稱|项目名称|展覽|展览|門票|门票|票種|票种|Ticket|Event)\s*[:：]\s*([^\n\r]{2,45})/i);
      if (titleLabel) {
        result.ticketTitle = titleLabel[1].trim();
      } else {
        const firstMeaningful = text.split('\n').find((line) => line.length >= 4 && line.length <= 42 && !/^(?:訂單|订单|日期|時間|时间)/.test(line));
        if (firstMeaningful) result.ticketTitle = firstMeaningful.trim();
      }
      if (result.ticketTitle) recordField('門票', result.ticketTitle);

      const venueLabel = text.match(/(?:場館|场馆|地點|地点|地址|Venue|Location)\s*[:：]\s*([^\n\r]{2,60})/i);
      if (venueLabel) {
        result.venue = venueLabel[1].trim();
        recordField('地點', result.venue);
      }
    }

    // 9. 金額參考（可選，併入備註）
    const amtMatch = text.match(
      /(?:MOP\$?|HK\$?|HKD|NT\$?|TWD|CNY|RMB|JPY|USD|US\$|EUR|€|¥|￥)\s*[\d,]+(?:\.\d{1,2})?/i
    );
    if (amtMatch) {
      result.amount = amtMatch[0].trim();
      recordField('金額', result.amount);
    }

    return result;
  }

  // ==================== RENDERING ====================
  function renderFilterPills() {
    const container = document.getElementById('voucher-filter-pills');
    if (!container) return;
    const vouchers = ensureVouchersArray();

    container.innerHTML = FILTER_TABS.map((tab) => {
      const count = vouchers.filter((v) => matchesFilter(v, tab.key)).length;
      const isActive = activeFilter === tab.key;
      return `
        <button
          type="button"
          data-voucher-filter="${tab.key}"
          class="px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
            isActive
              ? 'bg-forest-sage text-white shadow-xs'
              : 'bg-cream-100 text-ink-muted border border-cream-300 hover:bg-cream-200 hover:text-ink'
          }"
        >
          <span>${tab.label}</span>
          <span class="text-[10px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/25 text-white' : 'bg-cream-200 text-ink-muted'}">${count}</span>
        </button>
      `;
    }).join('');
  }

  function matchesFilter(voucher, filterKey) {
    if (filterKey === 'all') return true;
    if (filterKey === 'transport') return voucher.type === 'flight' || voucher.type === 'train' || voucher.type === 'car';
    if (filterKey === 'hotel') return voucher.type === 'hotel';
    if (filterKey === 'ticket') return voucher.type === 'ticket';
    return true;
  }

  function buildImagesStripHtml(voucher, customImages = null, leg = 'outbound') {
    const imgs = Array.isArray(customImages) ? customImages : Array.isArray(voucher.images) ? voucher.images : [];
    if (imgs.length === 0) return '';

    return `
      <div class="pt-2.5 flex flex-wrap items-center gap-2.5">
        ${imgs
          .map((entry, idx) => {
            const ref = getEntryImageRef(entry);
            const fallback = getEntryFallbackUrl(entry);
            const needsAsync = Boolean(ref && !fallback);
            return `
            <button
              type="button"
              data-open-lightbox="${voucher.id}"
              data-img-index="${idx}"
              data-img-leg="${leg}"
              title="點擊全螢幕放大檢視（適合現場掃碼）"
              class="group relative w-20 h-16 sm:w-24 sm:h-16 rounded-xl overflow-hidden border border-cream-300 bg-cream-200 shadow-xs hover:border-forest-sage transition-all ${needsAsync ? 'animate-pulse' : ''}"
            >
              <img
                ${ref ? `data-idb-vch-ref="${app().escapeHtml(ref)}"` : ''}
                ${fallback ? `data-fallback-src="${fallback}" src="${fallback}"` : ''}
                alt="憑證截圖 ${idx + 1}"
                class="w-full h-full object-cover group-hover:scale-105 transition-all duration-200 ${needsAsync ? 'opacity-0' : ''}"
              />
              <span class="absolute inset-x-0 bottom-0 bg-ink/70 text-[9px] text-white py-0.5 text-center">🔍 放大掃碼</span>
            </button>
          `;
          })
          .join('')}
      </div>
    `;
  }

  function buildCardFooterHtml(voucher) {
    const statusMap = {
      confirmed: { text: '✓ 已確認', cls: 'bg-forest-sage-soft text-forest-sage-dark border-forest-sage/25' },
      pending: { text: '⏳ 待確認', cls: 'bg-forest-ochre-soft text-forest-ochre-dark border-forest-ochre/25' },
      cancelled: { text: '✕ 已取消', cls: 'bg-forest-rose-soft text-forest-rose-dark border-forest-rose/25' },
    };
    const statusMeta = voucher.bookingStatus ? statusMap[voucher.bookingStatus] : null;
    const metaBadgesHtml =
      statusMeta || voucher.costSplitNote
        ? `<div class="flex flex-wrap items-center gap-1.5 pt-2">
            ${statusMeta ? `<span class="inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-medium ${statusMeta.cls}">${statusMeta.text}</span>` : ''}
            ${voucher.costSplitNote ? `<span class="inline-flex items-center px-2 py-0.5 rounded-lg bg-cream-100 border border-cream-300 text-[11px] text-ink-muted">💳 ${app().escapeHtml(voucher.costSplitNote)}</span>` : ''}
          </div>`
        : '';

    return `
      ${metaBadgesHtml}
      <div class="pt-3 mt-3 border-t border-cream-200 flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-sync-voucher="${voucher.id}"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-forest-sage-soft hover:bg-forest-sage text-forest-sage-dark hover:text-white transition-colors"
          >
            <span>📅 同步至行程</span>
          </button>
          <button
            type="button"
            data-prefill-expense="${voucher.id}"
            title="帶入旅費記帳本快速記帳"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-forest-ochre-soft/85 hover:bg-forest-ochre text-forest-ochre-dark hover:text-white transition-colors"
          >
            <span>💰 記帳</span>
          </button>
        </div>

        <div class="flex items-center gap-1">
          <button
            type="button"
            data-edit-voucher="${voucher.id}"
            title="編輯憑證"
            class="px-2.5 py-1.5 rounded-xl text-xs text-ink-muted hover:text-ink hover:bg-cream-200 transition-colors"
          >
            編輯
          </button>
          <button
            type="button"
            data-delete-voucher="${voucher.id}"
            title="刪除憑證"
            class="px-2.5 py-1.5 rounded-xl text-xs text-ink-muted hover:text-forest-rose-dark hover:bg-forest-rose-soft transition-colors"
          >
            刪除
          </button>
        </div>
      </div>
    `;
  }

  function buildTransportCardHtml(v) {
    const isFlight = v.type === 'flight';
    const isRoundTrip = v.tripMode === 'roundtrip' && v.returnLeg;
    const typeBadge = isFlight ? '✈️ 航班登機證' : '🚂 高鐵／火車票';
    const accentBg = isFlight ? 'bg-forest-sage' : 'bg-forest-slate';
    const formatLegTimeRange = (startT, endT) => {
      const s = String(startT || '').trim();
      const e = String(endT || '').trim();
      if (!s && !e) return '--:--';
      if (s && !e) return s;
      if (!s && e) return `--:-- ➔ ${e}`;
      const overnightSuffix = e < s ? ' (+1)' : '';
      return `${s} ➔ ${e}${overnightSuffix}`;
    };
    const timeRange = formatLegTimeRange(v.startTime, v.endTime);
    const fmtRem = (mins) =>
      window.TravelReminders?.formatMinutesBeforeLabel
        ? window.TravelReminders.formatMinutesBeforeLabel(mins)
        : `${Math.round((Number(mins) || 180) / 60)} 小時`;

    const ret = isRoundTrip ? v.returnLeg : null;
    const retOrigin = ret?.origin || v.destination || '未填寫';
    const retDest = ret?.destination || v.origin || '未填寫';
    const retTimeRange = ret ? formatLegTimeRange(ret.startTime, ret.endTime) : '';

    return `
      <article class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card overflow-hidden flex flex-col justify-between min-w-0">
        <!-- Top Boarding Pass Strip -->
        <div class="${accentBg} px-4 py-2 flex items-center justify-between gap-2 text-white">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-xs font-medium tracking-wide truncate">${typeBadge}</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded-md bg-white/20 font-medium shrink-0">${isRoundTrip ? '⇄ 來回票' : '單程票'}</span>
          </div>
          <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-lg bg-white/20 shrink-0">
            ${app().escapeHtml(v.codeNumber || (isFlight ? 'FLIGHT' : 'TRAIN'))}${isRoundTrip && ret?.codeNumber ? ` / ${app().escapeHtml(ret.codeNumber)}` : ''}
          </span>
        </div>

        <div class="p-4 flex-1 flex flex-col justify-between">
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-[10px] uppercase tracking-wider text-ink-light">FROM</div>
                <div class="font-serif text-base sm:text-lg font-bold text-ink truncate">${app().escapeHtml(v.origin || '未填寫')}</div>
              </div>
              <div class="shrink-0 flex flex-col items-center px-2">
                <span class="text-forest-sage text-sm">${isFlight ? '✈️' : '🚂'}</span>
                <span class="text-[11px] text-ink-light">${isRoundTrip ? '⇄' : '➔'}</span>
              </div>
              <div class="min-w-0 text-right">
                <div class="text-[10px] uppercase tracking-wider text-ink-light">TO</div>
                <div class="font-serif text-base sm:text-lg font-bold text-ink truncate">${app().escapeHtml(v.destination || '未填寫')}</div>
              </div>
            </div>

            <!-- Outbound Leg Stub -->
            <div class="ticket-perforation pt-2.5 space-y-2">
              ${isRoundTrip ? `<div class="flex items-center justify-between text-[11px] font-semibold text-forest-sage-dark"><span>🛫 去程${v.codeNumber ? ` · ${app().escapeHtml(v.codeNumber)}` : ''}</span>${v.terminal ? `<span class="font-normal text-ink-muted">📍 ${app().escapeHtml(v.terminal)}</span>` : ''}</div>` : ''}
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div class="min-w-0">
                  <div class="text-[10px] text-ink-light">日期</div>
                  <div class="font-mono font-medium text-ink mt-0.5 break-words">${app().escapeHtml(v.date || '--')}</div>
                </div>
                <div class="min-w-0">
                  <div class="text-[10px] text-ink-light">時間</div>
                  <div class="font-mono font-medium text-ink mt-0.5 break-words">${app().escapeHtml(timeRange)}</div>
                </div>
                <div class="min-w-0 sm:text-right col-span-2 sm:col-span-1">
                  <div class="text-[10px] text-ink-light">座位</div>
                  <div class="font-mono font-semibold text-forest-sage-dark mt-0.5 break-words">${app().escapeHtml(v.seat || '--')}</div>
                </div>
              </div>
              ${buildImagesStripHtml(v, v.images, 'outbound')}
            </div>

            <!-- Return Leg Stub (Round-Trip Only) -->
            ${
              isRoundTrip
                ? `<div class="rounded-2xl bg-forest-sage-soft/45 border border-forest-sage/25 p-3 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold text-forest-sage-dark">
                      <span>↩️ 回程${ret.codeNumber ? ` · ${app().escapeHtml(ret.codeNumber)}` : ''}（${app().escapeHtml(retOrigin)} ➔ ${app().escapeHtml(retDest)}）</span>
                      ${ret.terminal ? `<span class="font-normal text-ink-muted">📍 ${app().escapeHtml(ret.terminal)}</span>` : ''}
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div class="min-w-0">
                        <div class="text-[10px] text-ink-light">回程日期</div>
                        <div class="font-mono font-medium text-ink mt-0.5 break-words">${app().escapeHtml(ret.date || '--')}</div>
                      </div>
                      <div class="min-w-0">
                        <div class="text-[10px] text-ink-light">回程時間</div>
                        <div class="font-mono font-medium text-ink mt-0.5 break-words">${app().escapeHtml(retTimeRange)}</div>
                      </div>
                      <div class="min-w-0 sm:text-right col-span-2 sm:col-span-1">
                        <div class="text-[10px] text-ink-light">回程座位</div>
                        <div class="font-mono font-semibold text-forest-sage-dark mt-0.5 break-words">${app().escapeHtml(ret.seat || '--')}</div>
                      </div>
                    </div>
                    ${
                      ret.reminderEnabled
                        ? `<div class="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-cream-50 text-forest-sage-dark font-medium border border-forest-sage/25">🔔 回程提前 ${app().escapeHtml(fmtRem(ret.reminderMinutesBefore))}提醒</div>`
                        : ''
                    }
                    ${buildImagesStripHtml(v, ret.images, 'return')}
                  </div>`
                : ''
            }

            <!-- PNR, Terminal & Outbound Reminder -->
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              ${
                v.bookingRef
                  ? `<div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cream-100 border border-cream-300 text-xs">
                      <span class="text-ink-light text-[10px]">訂位代號</span>
                      <span class="font-mono font-semibold text-ink select-all">${app().escapeHtml(v.bookingRef)}</span>
                      <button type="button" data-copy-ref="${app().escapeHtml(v.bookingRef)}" class="ml-1 text-[11px] px-1.5 py-0.5 rounded-md bg-forest-sage-soft hover:bg-forest-sage text-forest-sage-dark hover:text-white transition-colors">複製</button>
                    </div>`
                  : ''
              }
              ${
                !isRoundTrip && v.terminal
                  ? `<span class="text-[11px] text-ink-muted">📍 ${app().escapeHtml(v.terminal)}</span>`
                  : ''
              }
              ${
                v.reminderEnabled
                  ? `<span class="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark font-medium">🔔 ${isRoundTrip ? '去程' : ''}提前 ${app().escapeHtml(fmtRem(v.reminderMinutesBefore))}提醒</span>`
                  : ''
              }
            </div>

            ${
              v.notes
                ? `<p class="text-xs text-ink-muted bg-cream-100/80 rounded-xl px-3 py-2 border border-cream-200 leading-relaxed">${app().escapeHtml(v.notes)}</p>`
                : ''
            }
          </div>

          ${buildCardFooterHtml(v)}
        </div>
      </article>
    `;
  }

  function buildCarCardHtml(v) {
    const pickupLoc = v.pickupLocation || v.carPickup || '';
    const refuelRequired =
      v.refuelBeforeReturn !== undefined ? Boolean(v.refuelBeforeReturn) : Boolean(v.carFuelFull);
    const returnText = v.endDate
      ? `${v.endDate}${v.endTime ? ` ${v.endTime}` : ''}`
      : '--';
    const mapQuery = [v.carCompany || v.carModel, pickupLoc || v.address].filter(Boolean).join(' ');
    const dualMapHtml = mapQuery
      ? app().buildDualMapButtonsHtml(mapQuery, { name: v.carModel || v.carCompany, location: pickupLoc || v.address })
      : '';

    return `
      <article class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card overflow-hidden flex flex-col justify-between min-w-0">
        <div class="bg-forest-slate-dark px-4 py-2 flex items-center justify-between gap-2 text-white">
          <span class="text-xs font-medium tracking-wide">🚗 自駕租車憑證</span>
          <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-lg bg-white/20">
            ${app().escapeHtml(v.carCompany || 'CAR RENTAL')}
          </span>
        </div>

        <div class="p-4 flex-1 flex flex-col justify-between">
          <div class="space-y-2.5">
            <div>
              <h3 class="font-serif text-base sm:text-lg font-bold text-ink leading-snug">
                ${app().escapeHtml(v.carModel || v.carCompany || '租車預約')}
              </h3>
              ${
                v.carCompany && v.carModel
                  ? `<div class="text-xs text-forest-slate-dark font-medium mt-0.5">🏢 ${app().escapeHtml(v.carCompany)}</div>`
                  : ''
              }
            </div>

            <div class="grid grid-cols-2 gap-2 rounded-2xl bg-cream-100/90 border border-cream-200 p-2.5 text-xs">
              <div>
                <div class="text-[10px] text-ink-light">取車 Pickup</div>
                <div class="font-mono font-semibold text-ink mt-0.5">${app().escapeHtml(v.date || '--')}</div>
                ${v.startTime ? `<div class="text-[11px] text-forest-sage-dark">${app().escapeHtml(v.startTime)}</div>` : ''}
              </div>
              <div class="border-l border-cream-300 pl-3">
                <div class="text-[10px] text-ink-light">還車 Return</div>
                <div class="font-mono font-semibold text-ink mt-0.5">${app().escapeHtml(returnText)}</div>
                ${refuelRequired ? `<div class="text-[10px] text-forest-ochre-dark font-medium mt-0.5">⛽ 還車前需加滿油</div>` : ''}
              </div>
            </div>

            <div class="space-y-2">
              <div class="flex flex-wrap items-center gap-1.5">
                ${
                  v.bookingRef
                    ? `<div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cream-100 border border-cream-300 text-xs">
                        <span class="text-ink-light text-[10px]">訂單編號</span>
                        <span class="font-mono font-semibold text-ink select-all">${app().escapeHtml(v.bookingRef)}</span>
                        <button type="button" data-copy-ref="${app().escapeHtml(v.bookingRef)}" class="ml-1 text-[11px] px-1.5 py-0.5 rounded-md bg-forest-sage-soft hover:bg-forest-sage text-forest-sage-dark hover:text-white transition-colors">複製</button>
                      </div>`
                    : ''
                }
                ${
                  v.carNavCode
                    ? `<span class="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-cream-100 border border-cream-300 text-[11px] font-mono text-ink">🧭 ${app().escapeHtml(v.carNavCode)}</span>`
                    : ''
                }
                ${
                  v.carEtc
                    ? `<span class="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-forest-sage-soft/75 text-[11px] font-medium text-forest-sage-dark">💳 含 ETC</span>`
                    : ''
                }
              </div>
              ${
                pickupLoc
                  ? `<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <span class="truncate">📍 取車：${app().escapeHtml(pickupLoc)}</span>
                      ${dualMapHtml}
                    </div>`
                  : dualMapHtml
                  ? `<div class="flex items-center">${dualMapHtml}</div>`
                  : ''
              }
              ${
                v.carReturn && v.carReturn !== pickupLoc
                  ? `<div class="text-xs text-ink-muted truncate">🏁 還車：${app().escapeHtml(v.carReturn)}</div>`
                  : ''
              }
            </div>

            ${
              v.notes
                ? `<p class="text-xs text-ink-muted bg-cream-100/80 rounded-xl px-3 py-2 border border-cream-200 leading-relaxed">${app().escapeHtml(v.notes)}</p>`
                : ''
            }
            ${buildImagesStripHtml(v)}
          </div>

          ${buildCardFooterHtml(v)}
        </div>
      </article>
    `;
  }

  function buildHotelCardHtml(v) {
    const nights = calculateNights(v.date, v.endDate);
    const nightsBadge = `${nights > 0 ? `共 ${nights} 晚` : '住宿確認'}${v.includesBreakfast ? ' · 🍳 含早' : ''}`;
    const mapQuery = [v.hotelName, v.address].filter(Boolean).join(' ');
    const dualMapHtml = mapQuery
      ? app().buildDualMapButtonsHtml(mapQuery, { name: v.hotelName, location: v.address })
      : '';

    return `
      <article class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card overflow-hidden flex flex-col justify-between">
        <div class="bg-forest-ochre px-4 py-2 flex items-center justify-between text-white">
          <span class="text-xs font-medium tracking-wide">🏨 酒店住宿確認單</span>
          <span class="text-xs font-semibold px-2 py-0.5 rounded-lg bg-white/20">${nightsBadge}</span>
        </div>

        <div class="p-4 flex-1 flex flex-col justify-between">
          <div class="space-y-2.5">
            <div>
              <h3 class="font-serif text-base sm:text-lg font-bold text-ink leading-snug">
                ${app().escapeHtml(v.hotelName || '未命名酒店')}
              </h3>
              ${
                v.roomType
                  ? `<div class="text-xs text-forest-ochre-dark font-medium mt-0.5">🛏️ ${app().escapeHtml(v.roomType)}</div>`
                  : ''
              }
            </div>

            <!-- Check-in / Check-out Grid -->
            <div class="grid grid-cols-2 gap-2 rounded-2xl bg-cream-100/90 border border-cream-200 p-2.5 text-xs">
              <div>
                <div class="text-[10px] text-ink-light">入住 Check-in</div>
                <div class="font-mono font-semibold text-ink mt-0.5">${app().escapeHtml(v.date || '--')}</div>
                ${v.startTime ? `<div class="text-[11px] text-forest-sage-dark">${app().escapeHtml(v.startTime)} 起</div>` : ''}
              </div>
              <div class="border-l border-cream-300 pl-3">
                <div class="text-[10px] text-ink-light">退房 Check-out</div>
                <div class="font-mono font-semibold text-ink mt-0.5">${app().escapeHtml(v.endDate || '--')}</div>
                ${v.endTime ? `<div class="text-[11px] text-ink-muted">${app().escapeHtml(v.endTime)} 前</div>` : ''}
              </div>
            </div>

            <!-- Booking Ref + Dual Map Navigation (Google Maps + Amap) -->
            <div class="space-y-2">
              ${
                v.bookingRef
                  ? `<div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cream-100 border border-cream-300 text-xs">
                      <span class="text-ink-light text-[10px]">訂房編號</span>
                      <span class="font-mono font-semibold text-ink select-all">${app().escapeHtml(v.bookingRef)}</span>
                      <button type="button" data-copy-ref="${app().escapeHtml(v.bookingRef)}" class="ml-1 text-[11px] px-1.5 py-0.5 rounded-md bg-forest-sage-soft hover:bg-forest-sage text-forest-sage-dark hover:text-white transition-colors">複製</button>
                    </div>`
                  : ''
              }
              ${
                v.address
                  ? `<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <span class="truncate">📍 ${app().escapeHtml(v.address)}</span>
                      ${dualMapHtml}
                    </div>`
                  : dualMapHtml
                  ? `<div class="flex items-center">${dualMapHtml}</div>`
                  : ''
              }
            </div>

            ${
              v.notes
                ? `<p class="text-xs text-ink-muted bg-cream-100/80 rounded-xl px-3 py-2 border border-cream-200 leading-relaxed">${app().escapeHtml(v.notes)}</p>`
                : ''
            }
            ${buildImagesStripHtml(v)}
          </div>

          ${buildCardFooterHtml(v)}
        </div>
      </article>
    `;
  }

  function computePassExpiryText(v) {
    if (!v.date) return '--';
    const startTime = v.startTime || '09:00';
    const hours = Math.max(1, Number(v.passHours) || 48);
    const startMs = Date.parse(`${v.date}T${startTime}:00`);
    if (!Number.isFinite(startMs)) return '--';
    const exp = new Date(startMs + hours * 3600 * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${exp.getFullYear()}-${pad(exp.getMonth() + 1)}-${pad(exp.getDate())} ${pad(exp.getHours())}:${pad(exp.getMinutes())}`;
  }

  function buildPassCardHtml(v) {
    const items = Array.isArray(v.passItems) ? v.passItems : [];
    const doneCount = items.filter((it) => it.used).length;
    const expiryText = computePassExpiryText(v);
    const itemsHtml =
      items.length > 0
        ? `<div class="space-y-1.5 pt-1">
            <div class="flex items-center justify-between text-[11px] text-ink-muted">
              <span>兌換項目清單</span>
              <span class="num-display font-semibold text-forest-sage-dark">${doneCount} / ${items.length} 已用</span>
            </div>
            <div class="space-y-1">
              ${items
                .map(
                  (it, idx) => `
                  <label class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-cream-100/80 border border-cream-200 text-xs cursor-pointer hover:border-forest-sage/40 transition-colors">
                    <input type="checkbox" data-toggle-pass-item="${v.id}:${idx}" ${it.used ? 'checked' : ''} class="forest-checkbox shrink-0" />
                    <span class="${it.used ? 'line-through text-ink-muted' : 'text-ink'}">${app().escapeHtml(it.label || '')}</span>
                  </label>`
                )
                .join('')}
            </div>
          </div>`
        : '';

    return `
      <article class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card overflow-hidden flex flex-col justify-between min-w-0">
        <div class="bg-forest-ochre px-4 py-2 flex items-center justify-between gap-2 text-white">
          <span class="text-xs font-medium tracking-wide">🎫 周遊券／Pass</span>
          <span class="num-display text-xs font-semibold px-2 py-0.5 rounded-lg bg-white/20">${Number(v.passHours) || 48} 小時制</span>
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between">
          <div class="space-y-2.5">
            <h3 class="font-serif text-base sm:text-lg font-bold text-ink leading-snug">${app().escapeHtml(v.passTitle || v.ticketTitle || '旅遊周遊券')}</h3>
            <div class="grid grid-cols-2 gap-2 rounded-2xl bg-cream-100/90 border border-cream-200 p-2.5 text-xs">
              <div>
                <div class="text-[10px] text-ink-light">啟用時間</div>
                <div class="font-mono font-semibold text-ink mt-0.5">${app().escapeHtml(v.date || '--')} ${app().escapeHtml(v.startTime || '09:00')}</div>
              </div>
              <div class="border-l border-cream-300 pl-3">
                <div class="text-[10px] text-ink-light">有效期限至</div>
                <div class="font-mono font-semibold text-forest-rose-dark mt-0.5">${app().escapeHtml(expiryText)}</div>
              </div>
            </div>
            ${itemsHtml}
            ${v.notes ? `<p class="text-xs text-ink-muted bg-cream-100/80 rounded-xl px-3 py-2 border border-cream-200 leading-relaxed">${app().escapeHtml(v.notes)}</p>` : ''}
            ${buildImagesStripHtml(v)}
          </div>
          ${buildCardFooterHtml(v)}
        </div>
      </article>
    `;
  }

  function buildTicketCardHtml(v) {
    const mapQuery = [v.ticketTitle, v.venue].filter(Boolean).join(' ');
    const dualMapHtml = v.venue
      ? app().buildDualMapButtonsHtml(mapQuery, { name: v.ticketTitle, location: v.venue })
      : '';

    return `
      <article class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card overflow-hidden flex flex-col justify-between">
        <div class="bg-forest-rose px-4 py-2 flex items-center justify-between text-white">
          <span class="text-xs font-medium tracking-wide">🎟️ 門票／體驗憑證</span>
          <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-lg bg-white/20">${app().escapeHtml(v.date || '--')}</span>
        </div>

        <div class="p-4 flex-1 flex flex-col justify-between">
          <div class="space-y-2.5">
            <div>
              <h3 class="font-serif text-base sm:text-lg font-bold text-ink">${app().escapeHtml(v.ticketTitle || '未命名憑證')}</h3>
              <div class="text-xs text-ink-muted mt-1 flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2 min-w-0">
                  ${v.startTime ? `<span class="font-mono text-forest-sage-dark font-medium">🕒 ${app().escapeHtml(v.startTime)}</span>` : ''}
                  ${v.venue ? `<span class="truncate">📍 ${app().escapeHtml(v.venue)}</span>` : ''}
                </div>
                ${dualMapHtml}
              </div>
            </div>

            ${
              v.bookingRef
                ? `<div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cream-100 border border-cream-300 text-xs">
                    <span class="text-ink-light text-[10px]">憑證編號</span>
                    <span class="font-mono font-semibold text-ink select-all">${app().escapeHtml(v.bookingRef)}</span>
                    <button type="button" data-copy-ref="${app().escapeHtml(v.bookingRef)}" class="ml-1 text-[11px] px-1.5 py-0.5 rounded-md bg-forest-sage-soft hover:bg-forest-sage text-forest-sage-dark hover:text-white transition-colors">複製</button>
                  </div>`
                : ''
            }

            ${
              v.notes
                ? `<p class="text-xs text-ink-muted bg-cream-100/80 rounded-xl px-3 py-2 border border-cream-200 leading-relaxed">${app().escapeHtml(v.notes)}</p>`
                : ''
            }
            ${buildImagesStripHtml(v)}
          </div>

          ${buildCardFooterHtml(v)}
        </div>
      </article>
    `;
  }

  function getLocalIsoOffset(offsetDays = 0) {
    const dt = new Date();
    dt.setDate(dt.getDate() + offsetDays);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function getVoucherUrgencyRank(v, todayIso, tomorrowIso) {
    if (!v) return 2;
    const dates = [v.date, v.departDate, v.returnDate, v.checkInDate, v.checkOutDate]
      .map((s) => String(s || '').trim().slice(0, 10))
      .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));

    // Hotel stay spanning today counts as today's voucher
    if (v.type === 'hotel') {
      const start = String(v.date || v.checkInDate || '').trim().slice(0, 10);
      const end = String(v.returnDate || v.checkOutDate || '').trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end)) {
        if (todayIso >= start && todayIso <= end) return 0;
        if (tomorrowIso >= start && tomorrowIso <= end) return 1;
      }
    }

    if (dates.includes(todayIso)) return 0;
    if (dates.includes(tomorrowIso)) return 1;
    return 2;
  }

  function render() {
    if (!app()) return;
    renderFilterPills();

    const container = document.getElementById('voucher-list-container');
    if (!container) return;

    const todayIso = getLocalIsoOffset(0);
    const tomorrowIso = getLocalIsoOffset(1);
    const vouchers = ensureVouchersArray();
    const filtered = vouchers
      .filter((v) => matchesFilter(v, activeFilter))
      .slice()
      .sort((a, b) => {
        const rankA = getVoucherUrgencyRank(a, todayIso, tomorrowIso);
        const rankB = getVoucherUrgencyRank(b, todayIso, tomorrowIso);
        if (rankA !== rankB) return rankA - rankB;
        const keyA = `${a.date || '9999-99-99'} ${a.startTime || '00:00'}`;
        const keyB = `${b.date || '9999-99-99'} ${b.startTime || '00:00'}`;
        return keyA.localeCompare(keyB);
      });

    if (filtered.length === 0) {
      container.className = 'grid grid-cols-1';
      container.innerHTML = `
        <div class="bg-cream-50 rounded-3xl border border-dashed border-cream-300 p-10 text-center space-y-2">
          <div class="text-2xl">🎫</div>
          <p class="font-serif text-base text-ink font-medium">目前此分類尚無交通或住宿憑證</p>
          <p class="text-xs text-ink-muted">點擊右上角「＋ 新增憑證」，可手動填寫或展開智慧貼上，把機票、高鐵與酒店訂單集中收納！</p>
        </div>
      `;
      return;
    }

    voucherRenderVersion++;
    const currentVersion = voucherRenderVersion;
    container.className = 'grid grid-cols-1 md:grid-cols-2 gap-4';
    container.innerHTML = filtered
      .map((v) => {
        const rank = getVoucherUrgencyRank(v, todayIso, tomorrowIso);
        let cardHtml = '';
        if (v.type === 'car') cardHtml = buildCarCardHtml(v);
        else if (v.type === 'hotel') cardHtml = buildHotelCardHtml(v);
        else if (v.type === 'ticket') cardHtml = buildTicketCardHtml(v);
        else if (v.type === 'pass') cardHtml = buildPassCardHtml(v);
        else cardHtml = buildTransportCardHtml(v);

        if (rank === 0 || rank === 1) {
          const isToday = rank === 0;
          const badgeHtml = isToday
            ? '<div class="flex items-center gap-1.5 mb-1.5"><span data-voucher-pinned="today" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-forest-sage text-white shadow-xs">📌 今日使用・已置頂</span></div>'
            : '<div class="flex items-center gap-1.5 mb-1.5"><span data-voucher-pinned="tomorrow" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/30">📌 明日使用・已置頂</span></div>';
          return `<div class="min-w-0 flex flex-col">${badgeHtml}${cardHtml}</div>`;
        }
        return cardHtml;
      })
      .join('');

    hydrateVoucherImages(container, currentVersion);
  }

  // ==================== MODAL & FORM STATE ====================
  function setSmartPasteExpanded(expanded) {
    const body = document.getElementById('voucher-smart-paste-body');
    const btn = document.getElementById('btn-toggle-voucher-smart-paste');
    const label = document.getElementById('voucher-smart-paste-toggle-label');
    if (body) body.classList.toggle('hidden', !expanded);
    if (btn) btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    if (label) label.textContent = expanded ? '收合 ▴' : '展開 ▾';
  }

  let activeVoucherSplitMode = '';
  let syncAfterVoucherSave = false;

  const VOUCHER_SPLIT_MODE_LABELS = {
    aa: '全員 AA',
    age: '按分齡計',
    pool: '公費／統一付',
    self: '各自自費',
  };

  function setDetailsExpanded(expanded) {
    const detailsEl = document.getElementById('drawer-voucher-details');
    if (detailsEl) {
      detailsEl.open = Boolean(expanded);
      return;
    }
    const body = document.getElementById('voucher-details-body');
    const btn = document.getElementById('btn-toggle-voucher-details');
    const label = document.getElementById('voucher-details-toggle-label');
    if (body) body.classList.toggle('hidden', !expanded);
    if (btn) btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    if (label) label.textContent = expanded ? '收合 ▴' : '展開 ▾';
  }

  function parseVoucherLocalMidnight(dateStr) {
    const parts = String(dateStr || '').trim().split('-').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function updateVoucherDateSpanBadge() {
    const type = document.getElementById('voucher-type-input')?.value || 'flight';
    const isHotel = type === 'hotel';
    const isCar = type === 'car';
    const headerEl = document.getElementById('voucher-datetime-header');
    const sectionLabel = document.getElementById('voucher-datetime-section-label');
    const badgeEl = document.getElementById('voucher-date-span-badge');
    if (!headerEl || !badgeEl) return;

    if (!isHotel && !isCar) {
      headerEl.classList.add('hidden');
      badgeEl.classList.add('hidden');
      return;
    }

    headerEl.classList.remove('hidden');
    if (sectionLabel) sectionLabel.textContent = isHotel ? '入住與退房時間' : '取車與還車時間';

    const startD = parseVoucherLocalMidnight(document.getElementById('voucher-date')?.value);
    const endD = parseVoucherLocalMidnight(document.getElementById('voucher-end-date')?.value);
    if (!startD || !endD) {
      badgeEl.classList.add('hidden');
      return;
    }
    const diffDays = Math.round((endD.getTime() - startD.getTime()) / 86400000);
    badgeEl.classList.remove('hidden');
    if (diffDays < 0) {
      badgeEl.textContent = isHotel ? '⚠️ 退房日期早於入住日期' : '⚠️ 還車日期早於取車日期';
      badgeEl.className =
        'text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/35';
    } else if (isHotel) {
      badgeEl.textContent = diffDays === 0 ? '🌙 當日入住／退房' : `🌙 共 ${diffDays} 晚`;
      badgeEl.className =
        'text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/25';
    } else {
      const rentalDays = Math.max(1, diffDays);
      badgeEl.textContent = `🚗 共 ${rentalDays} 天`;
      badgeEl.className =
        'text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/25';
    }
  }

  function updateVoucherTicketAdvanceHint() {
    const type = document.getElementById('voucher-type-input')?.value || 'flight';
    const wrap = document.getElementById('voucher-ticket-advance-wrap');
    const daysEl = document.getElementById('voucher-advance-booking-days');
    const openTimeEl = document.getElementById('voucher-booking-open-time');
    const statusEl = document.getElementById('voucher-booking-status');
    const hintEl = document.getElementById('voucher-advance-booking-date-hint');
    if (!wrap || !daysEl) return;

    const isTicket = type === 'ticket';
    wrap.classList.toggle('hidden', !isTicket);
    if (!isTicket) return;

    const rawDays = parseInt(String(daysEl.value || '').trim(), 10);
    const hasDays = Number.isInteger(rawDays) && rawDays >= 1 && rawDays <= 365;
    const isProminent = statusEl?.value === 'to_book' || hasDays;

    wrap.classList.toggle('border-forest-ochre/45', isProminent);
    wrap.classList.toggle('bg-forest-ochre-soft/35', isProminent);
    wrap.classList.toggle('border-cream-300/90', !isProminent);
    wrap.classList.toggle('bg-white/90', !isProminent);

    if (hintEl) {
      const visitD = parseVoucherLocalMidnight(document.getElementById('voucher-date')?.value);
      if (hasDays && visitD) {
        const openD = new Date(visitD.getFullYear(), visitD.getMonth(), visitD.getDate() - rawDays);
        const tStr = String(openTimeEl?.value || '').trim();
        hintEl.textContent = `將於 ${openD.getMonth() + 1}/${openD.getDate()}${tStr ? ` ${tStr}` : ''} 開放預約`;
        hintEl.classList.remove('hidden');
      } else {
        hintEl.classList.add('hidden');
      }
    }
  }

  function updateVoucherDrawerBadges() {
    const costBadge = document.getElementById('voucher-cost-split-badge');
    if (costBadge) {
      const total = Number(document.getElementById('voucher-split-est-total')?.value) || 0;
      const note = document.getElementById('voucher-cost-split')?.value?.trim() || '';
      const bits = [];
      if (activeVoucherSplitMode && VOUCHER_SPLIT_MODE_LABELS[activeVoucherSplitMode]) {
        bits.push(VOUCHER_SPLIT_MODE_LABELS[activeVoucherSplitMode]);
      }
      if (total > 0) bits.push(`${total.toLocaleString()}`);
      else if (note) bits.push('已填備註');
      costBadge.textContent = bits.length ? bits.join(' · ') : '選填';
      costBadge.className = bits.length
        ? 'text-[10px] px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark font-medium'
        : 'text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted font-normal';
    }

    const detailsBadge = document.getElementById('voucher-details-badge');
    if (detailsBadge) {
      const type = document.getElementById('voucher-type-input')?.value || 'flight';
      const room = type === 'hotel' ? document.getElementById('voucher-room-type')?.value?.trim() : '';
      const freeCancel =
        type === 'hotel' || type === 'car' ? document.getElementById('voucher-free-cancel-date')?.value?.trim() : '';
      const notes = document.getElementById('voucher-notes')?.value?.trim() || '';
      const bits = [];
      if (room) bits.push('房型');
      if (freeCancel) bits.push('免費取消');
      if (notes) bits.push('備註');
      detailsBadge.textContent = bits.length ? `已填 ${bits.join('／')}` : '選填';
      detailsBadge.className = bits.length
        ? 'text-[10px] px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark font-medium'
        : 'text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted font-normal';
    }
  }

  function updateVoucherCostSplitPreview() {
    const a = app();
    if (!a) return;
    const total = Math.max(0, Number(document.getElementById('voucher-split-est-total')?.value) || 0);
    const people = Math.max(1, Math.min(20, parseInt(document.getElementById('voucher-split-people-count')?.value, 10) || 1));
    const chip = document.getElementById('voucher-split-per-person-chip');

    document.querySelectorAll('#voucher-split-mode-chips [data-voucher-split-mode]').forEach((btn) => {
      const isAct = btn.dataset.voucherSplitMode === activeVoucherSplitMode;
      btn.classList.toggle('bg-forest-sage', isAct);
      btn.classList.toggle('text-white', isAct);
      btn.classList.toggle('border-forest-sage', isAct);
      btn.classList.toggle('bg-cream-100', !isAct);
      btn.classList.toggle('text-ink-muted', !isAct);
      btn.classList.toggle('border-cream-300', !isAct);
    });

    if (chip) {
      if (total > 0 && people > 1 && (activeVoucherSplitMode === 'aa' || activeVoucherSplitMode === 'age' || !activeVoucherSplitMode)) {
        const per = Math.round((total / people) * 100) / 100;
        chip.textContent = `約 ${per.toLocaleString()} / 人（${people} 人）`;
        chip.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark';
      } else if (total > 0) {
        chip.textContent = `總額 ${total.toLocaleString()}`;
        chip.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark';
      } else if (activeVoucherSplitMode && VOUCHER_SPLIT_MODE_LABELS[activeVoucherSplitMode]) {
        chip.textContent = VOUCHER_SPLIT_MODE_LABELS[activeVoucherSplitMode];
        chip.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark';
      } else {
        chip.textContent = '選填';
        chip.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted';
      }
    }
    updateVoucherDrawerBadges();
  }

  function initVoucherCostSplitUi(voucher = null) {
    const a = app();
    const trip = a?.getState?.();
    const travelers = a?.normalizeTripTravelers ? a.normalizeTripTravelers(trip) : { total: 1 };
    const defaultPeople = Math.max(1, travelers.total || 1);

    activeVoucherSplitMode = ['aa', 'age', 'pool', 'self'].includes(voucher?.costSplitMode)
      ? voucher.costSplitMode
      : '';

    const totalEl = document.getElementById('voucher-split-est-total');
    const peopleEl = document.getElementById('voucher-split-people-count');
    const noteEl = document.getElementById('voucher-cost-split');
    const hintEl = document.getElementById('voucher-split-traveler-hint');

    if (totalEl) totalEl.value = Number(voucher?.estimatedCost) > 0 ? String(voucher.estimatedCost) : '';
    if (peopleEl) peopleEl.value = String(Number(voucher?.splitPeopleCount) > 0 ? voucher.splitPeopleCount : defaultPeople);
    if (noteEl) noteEl.value = voucher?.costSplitNote || '';
    if (hintEl) {
      hintEl.textContent = defaultPeople > 1 && a?.formatTravelersSummary ? `（${a.formatTravelersSummary(travelers)}）` : '';
    }

    const drawer = document.getElementById('drawer-voucher-cost-split');
    if (drawer) {
      drawer.open = Boolean(
        voucher && (Number(voucher.estimatedCost) > 0 || voucher.costSplitMode || voucher.costSplitNote)
      );
    }
    updateVoucherCostSplitPreview();
  }

  function readVoucherCostSplitPayload() {
    const rawTotal = Number(document.getElementById('voucher-split-est-total')?.value);
    const estimatedCost = Number.isFinite(rawTotal) && rawTotal > 0 ? Math.round(rawTotal * 100) / 100 : null;
    const rawPeople = parseInt(document.getElementById('voucher-split-people-count')?.value, 10);
    const splitPeopleCount = Number.isInteger(rawPeople) && rawPeople >= 1 && rawPeople <= 20 ? rawPeople : null;
    const costSplitMode = ['aa', 'age', 'pool', 'self'].includes(activeVoucherSplitMode) ? activeVoucherSplitMode : '';
    const costSplitNote = document.getElementById('voucher-cost-split')?.value?.trim() || '';
    return {
      estimatedCost,
      splitPeopleCount: estimatedCost || costSplitMode ? splitPeopleCount : null,
      costSplitMode,
      costSplitNote,
    };
  }

  function setModalTripMode(mode) {
    const valid = mode === 'roundtrip' ? 'roundtrip' : 'oneway';
    const type = document.getElementById('voucher-type-input')?.value || 'flight';
    const isTransport = type === 'flight' || type === 'train';
    const effective = isTransport ? valid : 'oneway';

    const inputEl = document.getElementById('voucher-trip-mode-input');
    if (inputEl) inputEl.value = effective;

    document.querySelectorAll('#voucher-trip-mode-selector [data-voucher-trip-mode]').forEach((btn) => {
      const isAct = btn.dataset.voucherTripMode === effective;
      btn.className = isAct
        ? 'px-3 py-1.5 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors'
        : 'px-3 py-1.5 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors';
    });

    const retSection = document.getElementById('voucher-return-section');
    const retDateInput = document.getElementById('voucher-return-date');
    if (retSection) retSection.classList.toggle('hidden', effective !== 'roundtrip');
    if (retDateInput) retDateInput.required = effective === 'roundtrip';

    // Update return leg labels for flight vs train
    const isTrain = type === 'train';
    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setTxt('voucher-return-code-label', isTrain ? '回程車次' : '回程航班號');
    setTxt('voucher-return-start-time-label', isTrain ? '回程發車時間' : '回程起飛時間');
    setTxt('voucher-return-seat-label', isTrain ? '回程車廂與座位' : '回程座位號');
    setTxt('voucher-return-terminal-label', isTrain ? '回程檢票口／月台' : '回程航廈／登機門');
    setTxt('voucher-return-reminder-label', isTrain ? '🔔 啟用回程乘車提前提醒' : '🔔 啟用回程值機提前提醒');

    if (effective === 'roundtrip') {
      const outOrigin = document.getElementById('voucher-origin')?.value.trim() || '';
      const outDest = document.getElementById('voucher-destination')?.value.trim() || '';
      const retOriginEl = document.getElementById('voucher-return-origin');
      const retDestEl = document.getElementById('voucher-return-destination');
      if (retOriginEl && !retOriginEl.value.trim() && outDest) retOriginEl.value = outDest;
      if (retDestEl && !retDestEl.value.trim() && outOrigin) retDestEl.value = outOrigin;
      if (retDateInput && !retDateInput.value) {
        retDateInput.value = app()?.getState?.()?.endDate || document.getElementById('voucher-date')?.value || '';
      }
    }
  }

  function renderDraftReturnImagePreviews() {
    const countEl = document.getElementById('voucher-return-image-count');
    const uploadLabel = document.getElementById('voucher-return-image-upload-label');
    const listEl = document.getElementById('voucher-return-image-preview-list');

    if (countEl) countEl.textContent = `${draftReturnImages.length} / ${MAX_VOUCHER_IMAGES}`;
    if (uploadLabel) {
      uploadLabel.classList.toggle('opacity-50', draftReturnImages.length >= MAX_VOUCHER_IMAGES);
      uploadLabel.classList.toggle('pointer-events-none', draftReturnImages.length >= MAX_VOUCHER_IMAGES);
    }
    if (!listEl) return;

    listEl.innerHTML = draftReturnImages
      .map((item, idx) => {
        const directSrc = item.previewUrl || item.dataUrl || '';
        const ref = item.imageRef || '';
        const needsAsync = Boolean(ref && !directSrc);
        return `
        <div class="relative w-24 h-20 rounded-xl overflow-hidden border border-cream-300 bg-cream-200 ${needsAsync ? 'animate-pulse' : ''}">
          <img
            ${ref ? `data-idb-vch-ref="${app().escapeHtml(ref)}"` : ''}
            ${directSrc ? `data-fallback-src="${directSrc}" src="${directSrc}"` : ''}
            alt="回程截圖 ${idx + 1}"
            class="w-full h-full object-cover transition-opacity duration-200 ${needsAsync ? 'opacity-0' : ''}"
          />
          <button
            type="button"
            data-remove-draft-return-img="${idx}"
            title="移除此圖片"
            class="absolute top-1 right-1 w-5 h-5 rounded-full bg-ink/80 text-white text-[10px] flex items-center justify-center hover:bg-forest-rose-dark"
          >
            ✕
          </button>
        </div>
      `;
      })
      .join('');

    hydrateVoucherImages(listEl);
  }

  function setModalVoucherType(type) {
    const valid = ['flight', 'train', 'car', 'hotel', 'ticket', 'pass'].includes(type) ? type : 'flight';
    document.getElementById('voucher-type-input').value = valid;

    document.querySelectorAll('#voucher-type-selector [data-voucher-type]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.voucherType === valid);
    });

    const isFlight = valid === 'flight';
    const isTrain = valid === 'train';
    const isCar = valid === 'car';
    updateAirportDatalistBinding(isFlight);
    const isAirOrRail = isFlight || isTrain;
    const isHotel = valid === 'hotel';
    const isTicket = valid === 'ticket';
    const isPass = valid === 'pass';

    document.getElementById('voucher-trip-mode-wrap')?.classList.toggle('hidden', !isAirOrRail);
    document.getElementById('voucher-fields-transport')?.classList.toggle('hidden', !isAirOrRail);
    if (!isAirOrRail) {
      setModalTripMode('oneway');
    } else {
      setModalTripMode(document.getElementById('voucher-trip-mode-input')?.value || 'oneway');
    }
    document.getElementById('voucher-fields-car')?.classList.toggle('hidden', !isCar);
    document.getElementById('voucher-fields-hotel')?.classList.toggle('hidden', !isHotel);
    document.getElementById('voucher-fields-ticket')?.classList.toggle('hidden', !isTicket);
    document.getElementById('voucher-fields-pass')?.classList.toggle('hidden', !isPass);
    document.getElementById('voucher-details-transport')?.classList.toggle('hidden', !isAirOrRail);
    document.getElementById('voucher-details-car')?.classList.toggle('hidden', !isCar);
    document.getElementById('voucher-details-hotel')?.classList.toggle('hidden', !isHotel);
    document.getElementById('voucher-free-cancel-wrap')?.classList.toggle('hidden', !(isHotel || isCar));
    document.getElementById('voucher-end-date-wrap')?.classList.toggle('hidden', !(isHotel || isCar));
    document.getElementById('voucher-end-time-wrap')?.classList.toggle('hidden', isTicket || isPass);
    document.getElementById('btn-submit-voucher-and-sync')?.classList.toggle('hidden', isTicket || isPass);

    // Symmetrical date/time col-spans:
    // - Hotel/Car: Row 1 [date (2), endDate (2)], Row 2 [startTime (2), endTime (2)]
    // - Flight/Train: Row 1 [date (2), startTime (1), endTime (1)]
    // - Ticket/Pass: Row 1 [date (2), startTime (2)]
    const startTimeWrap = document.getElementById('voucher-start-time-wrap');
    const endTimeWrap = document.getElementById('voucher-end-time-wrap');
    if (startTimeWrap) {
      startTimeWrap.classList.toggle('sm:col-span-2', isHotel || isCar || isTicket || isPass);
      startTimeWrap.classList.toggle('sm:col-span-1', isAirOrRail);
      startTimeWrap.classList.toggle('col-span-2', isTicket || isPass);
      startTimeWrap.classList.toggle('col-span-1', !(isTicket || isPass));
    }
    if (endTimeWrap) {
      endTimeWrap.classList.toggle('sm:col-span-2', isHotel || isCar);
      endTimeWrap.classList.toggle('sm:col-span-1', isAirOrRail);
    }

    const dateLabel = document.getElementById('voucher-date-label');
    const startTimeLabel = document.getElementById('voucher-start-time-label');
    const endTimeLabel = document.getElementById('voucher-end-time-label');
    const codeLabel = document.getElementById('voucher-code-number-label');
    const codeInput = document.getElementById('voucher-code-number');
    const seatLabel = document.getElementById('voucher-seat-label');
    const seatInput = document.getElementById('voucher-seat');
    const termLabel = document.getElementById('voucher-terminal-label');
    const termInput = document.getElementById('voucher-terminal');
    const reminderLabel = document.getElementById('voucher-reminder-label');
    const refLabel = document.getElementById('voucher-booking-ref-label');
    const refInput = document.getElementById('voucher-booking-ref');
    const notesLabel = document.getElementById('voucher-notes-label');
    const notesInput = document.getElementById('voucher-notes');

    if (isCar) {
      if (dateLabel) dateLabel.textContent = '取車日期 *';
      if (startTimeLabel) startTimeLabel.textContent = '取車時間';
      if (endTimeLabel) endTimeLabel.textContent = '還車時間';
      const endDateLabel = document.querySelector('label[for="voucher-end-date"]');
      if (endDateLabel) endDateLabel.textContent = '還車日期';
      if (refLabel) refLabel.textContent = '租車訂單編號';
      if (refInput) refInput.placeholder = '例如：MEJ647735';
      if (notesLabel) notesLabel.textContent = '備註（保險／ETC／停車場／金額）';
      if (notesInput) notesInput.placeholder = '例如：含雪胎＋全保＋ETC，還車前需加滿油';
    } else if (isHotel) {
      if (dateLabel) dateLabel.textContent = '入住日期 *';
      if (startTimeLabel) startTimeLabel.textContent = 'Check-in 時間';
      if (endTimeLabel) endTimeLabel.textContent = 'Check-out 時間';
      const endDateLabel = document.querySelector('label[for="voucher-end-date"]');
      if (endDateLabel) endDateLabel.textContent = '退房日期';
      if (refLabel) refLabel.textContent = '訂房確認編號';
      if (refInput) refInput.placeholder = '例如：BK-98765432';
      if (notesLabel) notesLabel.textContent = '備註（早餐／寄放行李／金額）';
      if (notesInput) notesInput.placeholder = '例如：15:00 後入住、含雙早';
    } else if (isTicket) {
      if (dateLabel) dateLabel.textContent = '使用日期 *';
      if (startTimeLabel) startTimeLabel.textContent = '入場時間';
      if (refLabel) refLabel.textContent = '憑證／訂單編號';
      if (refInput) refInput.placeholder = '例如：TK-20260401';
      if (notesLabel) notesLabel.textContent = '備註（入場須知／人數／金額）';
      if (notesInput) notesInput.placeholder = '例如：2 位成人，現場掃 QR Code 入場';
    } else if (isTrain) {
      if (dateLabel) dateLabel.textContent = '出發日期 *';
      if (startTimeLabel) startTimeLabel.textContent = '發車時間';
      if (endTimeLabel) endTimeLabel.textContent = '抵達時間';
      if (codeLabel) codeLabel.textContent = '車次';
      if (codeInput) codeInput.placeholder = '例如：G6501／高鐵 0812';
      if (seatLabel) seatLabel.textContent = '車廂與座位';
      if (seatInput) seatInput.placeholder = '例如：05車08F';
      if (termLabel) termLabel.textContent = '檢票口／月台';
      if (termInput) termInput.placeholder = '例如：B6 檢票口';
      if (reminderLabel) reminderLabel.textContent = '🔔 啟用乘車提前提醒';
      if (refLabel) refLabel.textContent = '取票號／訂單編號';
      if (refInput) refInput.placeholder = '例如：E123456789';
      if (notesLabel) notesLabel.textContent = '備註（車廂等級／攜帶提醒）';
      if (notesInput) notesInput.placeholder = '例如：二等座、提前 20 分鐘進站';
    } else {
      if (dateLabel) dateLabel.textContent = '出發日期 *';
      if (startTimeLabel) startTimeLabel.textContent = '起飛時間';
      if (endTimeLabel) endTimeLabel.textContent = '抵達時間';
      if (codeLabel) codeLabel.textContent = '航班號';
      if (codeInput) codeInput.placeholder = '例如：NX862';
      if (seatLabel) seatLabel.textContent = '座位號';
      if (seatInput) seatInput.placeholder = '例如：12A';
      if (termLabel) termLabel.textContent = '航廈／登機門';
      if (termInput) termInput.placeholder = '例如：T1／Gate 12';
      if (reminderLabel) reminderLabel.textContent = '🔔 啟用值機提前提醒';
      if (refLabel) refLabel.textContent = '訂位代號／PNR';
      if (refInput) refInput.placeholder = '例如：AB12CD';
      if (notesLabel) notesLabel.textContent = '備註（行李額度／餐點等）';
      if (notesInput) notesInput.placeholder = '例如：含 23kg 託運行李';
    }

    updateVoucherDateSpanBadge();
    updateVoucherTicketAdvanceHint();
    updateVoucherDrawerBadges();
  }

  function renderDraftImagePreviews() {
    const countEl = document.getElementById('voucher-image-count');
    const uploadLabel = document.getElementById('voucher-image-upload-label');
    const listEl = document.getElementById('voucher-image-preview-list');

    if (countEl) countEl.textContent = `${draftImages.length} / ${MAX_VOUCHER_IMAGES}`;
    if (uploadLabel) {
      uploadLabel.classList.toggle('opacity-50', draftImages.length >= MAX_VOUCHER_IMAGES);
      uploadLabel.classList.toggle('pointer-events-none', draftImages.length >= MAX_VOUCHER_IMAGES);
    }
    if (!listEl) return;

    listEl.innerHTML = draftImages
      .map((item, idx) => {
        const directSrc = item.previewUrl || item.dataUrl || '';
        const ref = item.imageRef || '';
        const needsAsync = Boolean(ref && !directSrc);
        return `
        <div class="relative w-24 h-20 rounded-xl overflow-hidden border border-cream-300 bg-cream-200 ${needsAsync ? 'animate-pulse' : ''}">
          <img
            ${ref ? `data-idb-vch-ref="${app().escapeHtml(ref)}"` : ''}
            ${directSrc ? `data-fallback-src="${directSrc}" src="${directSrc}"` : ''}
            alt="待儲存截圖 ${idx + 1}"
            class="w-full h-full object-cover transition-opacity duration-200 ${needsAsync ? 'opacity-0' : ''}"
          />
          <button
            type="button"
            data-remove-draft-img="${idx}"
            title="移除此圖片"
            class="absolute top-1 right-1 w-5 h-5 rounded-full bg-ink/80 text-white text-[10px] flex items-center justify-center hover:bg-forest-rose-dark"
          >
            ✕
          </button>
        </div>
      `;
      })
      .join('');

    hydrateVoucherImages(listEl);
  }

  function ensureVoucherHotelBreakfastCheckbox() {
    const addrInput = document.getElementById('voucher-address');
    if (!addrInput || document.getElementById('voucher-hotel-breakfast-wrap')) return;
    const container = document.getElementById('voucher-fields-hotel') || addrInput.closest('div')?.parentElement;
    if (!container) return;
    const wrap = document.createElement('div');
    wrap.id = 'voucher-hotel-breakfast-wrap';
    wrap.className = 'pt-1';
    wrap.innerHTML = `
      <label class="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-ink bg-cream-100/90 px-3 py-2 rounded-xl border border-cream-300/80">
        <input type="checkbox" id="voucher-hotel-breakfast" class="forest-checkbox" />
        <span>🍳 住宿含早餐（同步行程時自動於早晨標註酒店早餐，未勾選則留空）</span>
      </label>
    `;
    container.appendChild(wrap);
  }

  function openVoucherModal(voucher = null, focusSmartPaste = false) {
    ensureVoucherHotelBreakfastCheckbox();
    const modal = document.getElementById('voucher-modal');
    if (!modal) return;
    const trip = app().getState();

    document.getElementById('voucher-smart-paste-input').value = '';
    document.getElementById('voucher-smart-paste-status').textContent = '';

    if (voucher) {
      document.getElementById('voucher-modal-title').innerHTML = '<span>🎫</span><span>編輯憑證</span>';
      document.getElementById('voucher-edit-id').value = voucher.id;
      setModalVoucherType(voucher.type || 'flight');

      document.getElementById('voucher-origin').value = voucher.origin || '';
      document.getElementById('voucher-destination').value = voucher.destination || '';
      document.getElementById('voucher-code-number').value = voucher.codeNumber || '';
      document.getElementById('voucher-seat').value = voucher.seat || '';
      document.getElementById('voucher-terminal').value = voucher.terminal || '';
      const remCheck = document.getElementById('voucher-reminder-enabled');
      const remMins = document.getElementById('voucher-reminder-minutes');
      if (remCheck) remCheck.checked = Boolean(voucher.reminderEnabled);
      if (remMins) remMins.value = String(Number(voucher.reminderMinutesBefore) || 180);

      const carCompEl = document.getElementById('voucher-car-company');
      const carModelEl = document.getElementById('voucher-car-model');
      const carPickupEl = document.getElementById('voucher-car-pickup');
      const carReturnEl = document.getElementById('voucher-car-return');
      const carNavEl = document.getElementById('voucher-car-nav-code');
      const refuelEl = document.getElementById('voucher-car-fuel-full');
      const carEtcEl = document.getElementById('voucher-car-etc');
      if (carCompEl) carCompEl.value = voucher.carCompany || '';
      if (carModelEl) carModelEl.value = voucher.carModel || '';
      if (carPickupEl) carPickupEl.value = voucher.pickupLocation || voucher.carPickup || '';
      if (carReturnEl) carReturnEl.value = voucher.carReturn || '';
      if (carNavEl) carNavEl.value = voucher.carNavCode || '';
      if (refuelEl) refuelEl.checked = voucher.refuelBeforeReturn !== undefined ? Boolean(voucher.refuelBeforeReturn) : Boolean(voucher.carFuelFull ?? true);
      if (carEtcEl) carEtcEl.checked = Boolean(voucher.carEtc);
      const statusEl = document.getElementById('voucher-booking-status');
      const splitEl = document.getElementById('voucher-cost-split');
      if (statusEl) statusEl.value = voucher.bookingStatus || '';
      if (splitEl) splitEl.value = voucher.costSplitNote || '';
      document.getElementById('voucher-hotel-name').value = voucher.hotelName || '';
      document.getElementById('voucher-room-type').value = voucher.roomType || '';
      document.getElementById('voucher-address').value = voucher.address || '';
      const vchBfEl = document.getElementById('voucher-hotel-breakfast');
      if (vchBfEl) vchBfEl.checked = Boolean(voucher.includesBreakfast);

      document.getElementById('voucher-ticket-title').value = voucher.ticketTitle || '';
      const passTitleEl = document.getElementById('voucher-pass-title');
      const passHoursEl = document.getElementById('voucher-pass-hours');
      const passItemsEl = document.getElementById('voucher-pass-items-text');
      if (passTitleEl) passTitleEl.value = voucher.passTitle || '';
      if (passHoursEl) passHoursEl.value = String(Number(voucher.passHours) || 48);
      if (passItemsEl) {
        passItemsEl.value = Array.isArray(voucher.passItems)
          ? voucher.passItems.map((it) => it.label || '').filter(Boolean).join('\n')
          : '';
      }
      document.getElementById('voucher-venue').value = voucher.venue || '';

      document.getElementById('voucher-date').value = voucher.date || trip.startDate || '';
      document.getElementById('voucher-end-date').value = voucher.endDate || trip.endDate || '';
      document.getElementById('voucher-start-time').value = voucher.startTime || '';
      document.getElementById('voucher-end-time').value = voucher.endTime || '';
      document.getElementById('voucher-booking-ref').value = voucher.bookingRef || '';
      document.getElementById('voucher-notes').value = voucher.notes || '';
      const freeCancelEl = document.getElementById('voucher-free-cancel-date');
      if (freeCancelEl) freeCancelEl.value = voucher.freeCancelDate || '';
      const advDaysEl = document.getElementById('voucher-advance-booking-days');
      if (advDaysEl) {
        const dVal = parseInt(voucher.advanceBookingDays, 10);
        advDaysEl.value = Number.isInteger(dVal) && dVal > 0 ? String(dVal) : '';
      }
      const openTimeEl = document.getElementById('voucher-booking-open-time');
      if (openTimeEl) openTimeEl.value = voucher.bookingOpenTime || '';
      initVoucherCostSplitUi(voucher);
      const isRT = (voucher.type === 'flight' || voucher.type === 'train') && voucher.tripMode === 'roundtrip' && voucher.returnLeg;
      const rl = isRT ? voucher.returnLeg : {};
      document.getElementById('voucher-return-origin').value = rl.origin || '';
      document.getElementById('voucher-return-destination').value = rl.destination || '';
      document.getElementById('voucher-return-code-number').value = rl.codeNumber || '';
      document.getElementById('voucher-return-date').value = rl.date || '';
      document.getElementById('voucher-return-start-time').value = rl.startTime || '';
      document.getElementById('voucher-return-end-time').value = rl.endTime || '';
      document.getElementById('voucher-return-seat').value = rl.seat || '';
      document.getElementById('voucher-return-terminal').value = rl.terminal || '';
      const retRemCheck = document.getElementById('voucher-return-reminder-enabled');
      const retRemMins = document.getElementById('voucher-return-reminder-minutes');
      if (retRemCheck) retRemCheck.checked = Boolean(rl.reminderEnabled);
      if (retRemMins) retRemMins.value = String(Number(rl.reminderMinutesBefore) || 180);
      setModalTripMode(isRT ? 'roundtrip' : 'oneway');

      cleanupDraftPreviewUrls();
      removedImageRefs = [];
      removedReturnImageRefs = [];
      draftReturnImages = Array.isArray(rl.images)
        ? rl.images.map((entry, idx) =>
            typeof entry === 'string'
              ? { id: `legacy_ret_${idx}`, dataUrl: entry, isNew: false }
              : { id: entry.id || `vchretimg_${idx}`, imageRef: entry.imageRef || '', dataUrl: entry.dataUrl || '', isNew: false }
          )
        : [];
      draftImages = Array.isArray(voucher.images)
        ? voucher.images.map((entry, idx) =>
            typeof entry === 'string'
              ? { id: `legacy_${idx}`, dataUrl: entry, isNew: false }
              : {
                  id: entry.id || `vchimg_${idx}`,
                  imageRef: entry.imageRef || '',
                  dataUrl: entry.dataUrl || '',
                  isNew: false,
                }
          )
        : [];
    } else {
      document.getElementById('voucher-modal-title').innerHTML = '<span>🎫</span><span>新增交通或住宿憑證</span>';
      document.getElementById('voucher-edit-id').value = '';
      setModalVoucherType('flight');

      [
        'voucher-origin',
        'voucher-destination',
        'voucher-code-number',
        'voucher-seat',
        'voucher-terminal',
        'voucher-car-company',
        'voucher-car-pickup',
        'voucher-car-return',
        'voucher-car-nav-code',
        'voucher-hotel-name',
        'voucher-room-type',
        'voucher-address',
        'voucher-ticket-title',
        'voucher-pass-title',
        'voucher-pass-items-text',
        'voucher-venue',
        'voucher-start-time',
        'voucher-end-time',
        'voucher-booking-ref',
        'voucher-booking-status',
        'voucher-cost-split',
        'voucher-notes',
        'voucher-free-cancel-date',
        'voucher-advance-booking-days',
        'voucher-booking-open-time',
      ].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      initVoucherCostSplitUi(null);

      const passHoursInitEl = document.getElementById('voucher-pass-hours');
      if (passHoursInitEl) passHoursInitEl.value = '48';
      const refuelInitEl = document.getElementById('voucher-car-fuel-full');
      if (refuelInitEl) refuelInitEl.checked = true;
      const etcInitEl = document.getElementById('voucher-car-etc');
      if (etcInitEl) etcInitEl.checked = false;
      const vchBfNewEl = document.getElementById('voucher-hotel-breakfast');
      if (vchBfNewEl) vchBfNewEl.checked = false;
      document.getElementById('voucher-date').value = trip.startDate || '';
      document.getElementById('voucher-end-date').value = trip.endDate || '';
      const remCheck = document.getElementById('voucher-reminder-enabled');
      const remMins = document.getElementById('voucher-reminder-minutes');
      if (remCheck) remCheck.checked = false;
      if (remMins) remMins.value = '180';
      [
        'voucher-return-origin',
        'voucher-return-destination',
        'voucher-return-code-number',
        'voucher-return-date',
        'voucher-return-start-time',
        'voucher-return-end-time',
        'voucher-return-seat',
        'voucher-return-terminal',
      ].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const retRemCheck = document.getElementById('voucher-return-reminder-enabled');
      const retRemMins = document.getElementById('voucher-return-reminder-minutes');
      if (retRemCheck) retRemCheck.checked = false;
      if (retRemMins) retRemMins.value = '180';
      setModalTripMode('oneway');
      cleanupDraftPreviewUrls();
      removedImageRefs = [];
      removedReturnImageRefs = [];
      draftImages = [];
      draftReturnImages = [];
    }

    // 智慧貼上區：預設收合為一行切換鈕，使用者可在新增／編輯流程中按需展開
    setSmartPasteExpanded(Boolean(focusSmartPaste));

    // 更多細節與備註：編輯既有憑證且含房型／免費取消／備註時自動展開，否則預設收合
    const hasSecondaryDetails = Boolean(
      voucher && (voucher.roomType || voucher.freeCancelDate || voucher.notes)
    );
    syncAfterVoucherSave = false;
    setDetailsExpanded(hasSecondaryDetails);
    updateVoucherDateSpanBadge();
    updateVoucherTicketAdvanceHint();
    updateVoucherDrawerBadges();

    renderDraftImagePreviews();
    renderDraftReturnImagePreviews();
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    if (focusSmartPaste && window.matchMedia?.('(pointer: fine)')?.matches && window.innerWidth >= 768) {
      setTimeout(() => document.getElementById('voucher-smart-paste-input')?.focus(), 60);
    }
  }

  function closeVoucherModal() {
    cleanupDraftPreviewUrls();
    draftImages = [];
    removedImageRefs = [];
    draftReturnImages = [];
    removedReturnImageRefs = [];
    const modal = document.getElementById('voucher-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // ==================== LIGHTBOX (FULL-SCREEN QR SCANNER VIEW) ====================
  function openLightbox(imgSrc, caption) {
    const box = document.getElementById('voucher-lightbox');
    const imgEl = document.getElementById('voucher-lightbox-img');
    const capEl = document.getElementById('voucher-lightbox-caption');
    if (!box || !imgEl) return;

    imgEl.src = imgSrc;
    if (capEl) capEl.textContent = caption || '電子票券／QR Code 放大檢視';
    box.classList.remove('hidden');
    box.classList.add('flex');
  }

  function closeLightbox() {
    const box = document.getElementById('voucher-lightbox');
    if (!box) return;
    box.classList.add('hidden');
    box.classList.remove('flex');
  }

  // ==================== SYNC VOUCHER TO DAILY ITINERARY ====================
  function syncVoucherToItinerary(voucher) {
    const targetDay = getDayNumberForDate(voucher.date);
    let spotData;

    if (voucher.type === 'flight' || voucher.type === 'train') {
      const icon = voucher.type === 'flight' ? '✈️' : '🚂';
      const route = `${voucher.origin || '出發地'} ➔ ${voucher.destination || '目的地'}`;
      const code = voucher.codeNumber ? `${voucher.codeNumber} ` : '';
      const noteParts = [];
      if (voucher.endTime) noteParts.push(`預計抵達：${voucher.endTime}`);
      if (voucher.seat) noteParts.push(`座位：${voucher.seat}`);
      if (voucher.bookingRef) noteParts.push(`訂位代號：${voucher.bookingRef}`);
      if (voucher.notes) noteParts.push(voucher.notes);

      spotData = {
        day: targetDay,
        time: voucher.startTime || '09:00',
        name: `${icon} ${code}${route}`,
        category: '通關／交通樞紐',
        location: voucher.terminal || route,
        notes: noteParts.join(' · '),
        voucherId: voucher.id,
        voucherLeg: 'outbound',
      };
    } else if (voucher.type === 'car') {
      const carTitle = [voucher.carCompany, voucher.carModel].filter(Boolean).join(' ') || '自駕取車';
      const noteParts = [];
      if (voucher.endDate) noteParts.push(`還車：${voucher.endDate}${voucher.endTime ? ` ${voucher.endTime}` : ''}`);
      const refuelRequired =
        voucher.refuelBeforeReturn !== undefined ? Boolean(voucher.refuelBeforeReturn) : Boolean(voucher.carFuelFull);
      if (refuelRequired) noteParts.push('還車前需加滿油');
      if (voucher.bookingRef) noteParts.push(`訂單：${voucher.bookingRef}`);
      if (voucher.notes) noteParts.push(voucher.notes);
      spotData = {
        day: targetDay,
        time: voucher.startTime || '10:00',
        name: `🚗 取車：${carTitle}`,
        category: '通關／交通樞紐',
        location: voucher.pickupLocation || voucher.carPickup || carTitle,
        notes: noteParts.join(' · '),
        voucherId: voucher.id,
        voucherLeg: 'outbound',
      };
    } else if (voucher.type === 'hotel') {
      const nights = calculateNights(voucher.date, voucher.endDate);
      const noteParts = [];
      if (nights > 0) noteParts.push(`入住 ${nights} 晚（退房 ${voucher.endDate}）`);
      if (voucher.includesBreakfast) noteParts.push('🍳 住宿含早餐');
      if (voucher.roomType) noteParts.push(`房型：${voucher.roomType}`);
      if (voucher.bookingRef) noteParts.push(`訂房編號：${voucher.bookingRef}`);
      if (voucher.notes) noteParts.push(voucher.notes);

      spotData = {
        day: targetDay,
        time: voucher.startTime || '15:00',
        name: `🏨 入住：${voucher.hotelName || '酒店'}`,
        category: '住宿入住',
        location: voucher.address || voucher.hotelName || '',
        notes: noteParts.join(' · '),
        voucherId: voucher.id,
        voucherLeg: 'outbound',
        hotelRole: 'checkin',
        hotelName: voucher.hotelName || '酒店',
        nights,
        includesBreakfast: Boolean(voucher.includesBreakfast),
      };
    } else {
      const noteParts = [];
      if (voucher.bookingRef) noteParts.push(`憑證編號：${voucher.bookingRef}`);
      if (voucher.notes) noteParts.push(voucher.notes);

      spotData = {
        day: targetDay,
        time: voucher.startTime || '10:00',
        name: `🎟️ ${voucher.ticketTitle || '門票憑證'}`,
        category: '景點體驗',
        location: voucher.venue || '',
        notes: noteParts.join(' · '),
        voucherId: voucher.id,
        voucherLeg: 'outbound',
      };
    }

    const syncedSpot = app().addSpotToItinerary(spotData);

    if ((voucher.type === 'flight' || voucher.type === 'train') && voucher.tripMode === 'roundtrip' && voucher.returnLeg?.date) {
      const ret = voucher.returnLeg;
      const retDay = getDayNumberForDate(ret.date);
      const icon = voucher.type === 'flight' ? '✈️' : '🚂';
      const retOrigin = ret.origin || voucher.destination || '出發地';
      const retDest = ret.destination || voucher.origin || '目的地';
      const route = `${retOrigin} ➔ ${retDest}`;
      const code = ret.codeNumber ? `${ret.codeNumber} ` : '';
      const retNotes = [];
      if (ret.endTime) retNotes.push(`預計抵達：${ret.endTime}`);
      if (ret.seat) retNotes.push(`座位：${ret.seat}`);
      if (voucher.bookingRef) retNotes.push(`訂位代號：${voucher.bookingRef}`);
      if (voucher.notes) retNotes.push(voucher.notes);

      app().addSpotToItinerary({
        day: retDay,
        time: ret.startTime || '14:00',
        name: `${icon} ${code}${route}（回程）`,
        category: '通關／交通樞紐',
        location: ret.terminal || route,
        notes: retNotes.join(' · '),
        voucherId: voucher.id,
        voucherLeg: 'return',
      });
      app().showToast(`已同步去程（Day ${targetDay}）與回程（Day ${retDay}）至行程時間軸！`, 'success');
      return;
    }

    const actionWord = syncedSpot?._merged ? '已合併更新' : '已同步';
    const timeHint = voucher.type === 'hotel' && syncedSpot?.time ? `（${syncedSpot.time}）` : '';
    app().showToast(`${actionWord}「${spotData.name}」${timeHint}至 Day ${targetDay} 行程時間軸！`, 'success');
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Open Modal Buttons
    document.getElementById('btn-open-voucher-modal')?.addEventListener('click', () => openVoucherModal(null, false));

    // Close Modal Buttons
    document.getElementById('btn-close-voucher-modal')?.addEventListener('click', closeVoucherModal);
    document.getElementById('btn-cancel-voucher-modal')?.addEventListener('click', closeVoucherModal);

    // Lightbox Close
    document.getElementById('btn-close-voucher-lightbox')?.addEventListener('click', closeLightbox);

    // Filter Pills
    document.getElementById('voucher-filter-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-voucher-filter]');
      if (!btn) return;
      activeFilter = btn.dataset.voucherFilter;
      render();
    });

    // Type Selector in Modal
    document.getElementById('voucher-type-selector')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-voucher-type]');
      if (!btn) return;
      setModalVoucherType(btn.dataset.voucherType);
    });

    // Airport IATA Code Auto-Expand (e.g. MFM -> MFM 澳門國際機場) when type is flight
    const airportFieldIds = [
      'voucher-origin',
      'voucher-destination',
      'voucher-return-origin',
      'voucher-return-destination',
    ];
    airportFieldIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const expandIfFlight = () => {
        const currentType = document.getElementById('voucher-type-input')?.value || 'flight';
        if (currentType !== 'flight') return;
        const expanded = formatAirportFromIata(el.value);
        if (expanded && expanded !== el.value) {
          el.value = expanded;
        }
        // 來回票模式下，若回程起訖尚未填寫，同步帶入對調後的完整機場名稱
        if (document.getElementById('voucher-trip-mode-input')?.value === 'roundtrip') {
          if (id === 'voucher-origin') {
            const retDest = document.getElementById('voucher-return-destination');
            if (retDest && !retDest.value.trim()) retDest.value = el.value;
          } else if (id === 'voucher-destination') {
            const retOrigin = document.getElementById('voucher-return-origin');
            if (retOrigin && !retOrigin.value.trim()) retOrigin.value = el.value;
          }
        }
      };
      el.addEventListener('blur', expandIfFlight);
      el.addEventListener('change', expandIfFlight);
    });

    // Trip Mode Selector (One-Way vs Round-Trip)
    document.getElementById('voucher-trip-mode-selector')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-voucher-trip-mode]');
      if (!btn) return;
      setModalTripMode(btn.dataset.voucherTripMode);
    });

    // Collapsible Smart Paste & Secondary Details Toggles inside Voucher Modal
    document.getElementById('btn-toggle-voucher-smart-paste')?.addEventListener('click', () => {
      const body = document.getElementById('voucher-smart-paste-body');
      const willOpen = body?.classList.contains('hidden');
      setSmartPasteExpanded(Boolean(willOpen));
      if (willOpen && window.matchMedia?.('(pointer: fine)')?.matches && window.innerWidth >= 768) {
        setTimeout(() => document.getElementById('voucher-smart-paste-input')?.focus(), 40);
      }
    });

    document.getElementById('btn-toggle-voucher-details')?.addEventListener('click', () => {
      const body = document.getElementById('voucher-details-body');
      const willOpen = body?.classList.contains('hidden');
      setDetailsExpanded(Boolean(willOpen));
    });

    // Method A: Run Smart Paste Parser (only writes non-empty parsed fields; preserves manual inputs)
    document.getElementById('btn-run-smart-paste')?.addEventListener('click', () => {
      const raw = document.getElementById('voucher-smart-paste-input')?.value || '';
      const statusEl = document.getElementById('voucher-smart-paste-status');
      const parsed = parseConfirmationText(raw);

      if (!parsed || parsed.matchedCount === 0) {
        if (statusEl) statusEl.textContent = '未能辨識出明顯欄位，您仍可直接於下方手動填寫。';
        return;
      }

      setModalVoucherType(parsed.type);
      const fillIfPresent = (id, val) => {
        if (!val) return;
        const el = document.getElementById(id);
        if (el) el.value = val;
      };

      fillIfPresent('voucher-origin', parsed.origin);
      fillIfPresent('voucher-destination', parsed.destination);
      fillIfPresent('voucher-code-number', parsed.codeNumber);
      fillIfPresent('voucher-seat', parsed.seat);
      fillIfPresent('voucher-terminal', parsed.terminal);
      fillIfPresent('voucher-hotel-name', parsed.hotelName);
      fillIfPresent('voucher-room-type', parsed.roomType);
      fillIfPresent('voucher-address', parsed.address);
      fillIfPresent('voucher-ticket-title', parsed.ticketTitle);
      fillIfPresent('voucher-venue', parsed.venue);
      fillIfPresent('voucher-date', parsed.date);
      fillIfPresent('voucher-end-date', parsed.endDate);
      fillIfPresent('voucher-start-time', parsed.startTime);
      fillIfPresent('voucher-end-time', parsed.endTime);
      fillIfPresent('voucher-booking-ref', parsed.bookingRef);

      if (parsed.amount) {
        const notesEl = document.getElementById('voucher-notes');
        if (notesEl && !notesEl.value.includes(parsed.amount)) {
          notesEl.value = notesEl.value ? `${notesEl.value} · 金額 ${parsed.amount}` : `金額參考：${parsed.amount}`;
        }
      }

      // 若智慧辨識填入了次要細節欄位，自動展開「更多細節與提醒」供用戶核對
      if (parsed.seat || parsed.terminal || parsed.roomType || parsed.address || parsed.venue || parsed.amount) {
        setDetailsExpanded(true);
      }

      const typeLabel = TYPE_DISPLAY_NAMES[parsed.type] || parsed.type;
      const summaryItems = [`類型：${typeLabel}`, ...(parsed.matchedFields || [])];
      if (statusEl) {
        statusEl.textContent = `✨ 已辨識（${summaryItems.join(' · ')}），未抓到的欄位可直接微調，已填內容不會被清空。`;
      }
      app().showToast(`智慧辨識完成，已填入 ${parsed.matchedCount} 項欄位`, 'success');
    });

    // Method B: Image Upload (max 2 compressed Blobs -> IndexedDB on save)
    document.getElementById('voucher-image-input')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length === 0) return;

      const remaining = MAX_VOUCHER_IMAGES - draftImages.length;
      if (remaining <= 0) {
        app().showToast(`每張憑證最多上傳 ${MAX_VOUCHER_IMAGES} 張截圖`, 'error');
        return;
      }

      for (const file of files.slice(0, remaining)) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const blob = await compressVoucherImageToBlob(file);
          const previewUrl = URL.createObjectURL(blob);
          draftImages.push({
            id: app().uid('vchimg'),
            blob,
            previewUrl,
            isNew: true,
          });
        } catch {
          app().showToast('圖片處理失敗，請換一張圖片試試', 'error');
        }
      }
      renderDraftImagePreviews();
    });

    document.getElementById('voucher-image-preview-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-draft-img]');
      if (!btn) return;
      const idx = Number(btn.dataset.removeDraftImg);
      const removed = draftImages[idx];
      if (removed?.isNew && removed?.previewUrl) {
        try {
          URL.revokeObjectURL(removed.previewUrl);
        } catch {}
      } else if (removed?.imageRef) {
        removedImageRefs.push(removed.imageRef);
      }
      draftImages.splice(idx, 1);
      renderDraftImagePreviews();
    });

    // Return Leg Image Upload & Remove
    document.getElementById('voucher-return-image-input')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length === 0) return;

      const remaining = MAX_VOUCHER_IMAGES - draftReturnImages.length;
      if (remaining <= 0) {
        app().showToast(`回程最多上傳 ${MAX_VOUCHER_IMAGES} 張截圖`, 'error');
        return;
      }

      for (const file of files.slice(0, remaining)) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const blob = await compressVoucherImageToBlob(file);
          const previewUrl = URL.createObjectURL(blob);
          draftReturnImages.push({
            id: app().uid('vchretimg'),
            blob,
            previewUrl,
            isNew: true,
          });
        } catch {
          app().showToast('圖片處理失敗，請換一張圖片試試', 'error');
        }
      }
      renderDraftReturnImagePreviews();
    });

    document.getElementById('voucher-return-image-preview-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-draft-return-img]');
      if (!btn) return;
      const idx = Number(btn.dataset.removeDraftReturnImg);
      const removed = draftReturnImages[idx];
      if (removed?.isNew && removed?.previewUrl) {
        try {
          URL.revokeObjectURL(removed.previewUrl);
        } catch {}
      } else if (removed?.imageRef) {
        removedReturnImageRefs.push(removed.imageRef);
      }
      draftReturnImages.splice(idx, 1);
      renderDraftReturnImagePreviews();
    });

    // Submit Voucher Form (async IndexedDB persistence)
    document.getElementById('voucher-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const trip = app().getState();
      const vouchers = ensureVouchersArray();
      const editId = document.getElementById('voucher-edit-id').value;
      const type = document.getElementById('voucher-type-input').value || 'flight';

      const payload = {
        type,
        origin: document.getElementById('voucher-origin').value.trim(),
        destination: document.getElementById('voucher-destination').value.trim(),
        codeNumber: document.getElementById('voucher-code-number').value.trim(),
        seat: document.getElementById('voucher-seat').value.trim(),
        terminal: document.getElementById('voucher-terminal').value.trim(),
        carCompany: document.getElementById('voucher-car-company')?.value.trim() || '',
        carModel: document.getElementById('voucher-car-model')?.value.trim() || '',
        pickupLocation: document.getElementById('voucher-car-pickup')?.value.trim() || '',
        carReturn: document.getElementById('voucher-car-return')?.value.trim() || '',
        carNavCode: document.getElementById('voucher-car-nav-code')?.value.trim() || '',
        refuelBeforeReturn: Boolean(document.getElementById('voucher-car-fuel-full')?.checked ?? true),
        carEtc: Boolean(document.getElementById('voucher-car-etc')?.checked),
        bookingStatus: document.getElementById('voucher-booking-status')?.value || '',
        ...readVoucherCostSplitPayload(),
        freeCancelDate:
          type === 'hotel' || type === 'car'
            ? String(document.getElementById('voucher-free-cancel-date')?.value || '').trim()
            : '',
        advanceBookingDays: (() => {
          if (type !== 'ticket') return null;
          const parsed = parseInt(String(document.getElementById('voucher-advance-booking-days')?.value || '').trim(), 10);
          return Number.isInteger(parsed) && parsed >= 1 && parsed <= 365 ? parsed : null;
        })(),
        bookingOpenTime: (() => {
          if (type !== 'ticket') return '';
          const t = String(document.getElementById('voucher-booking-open-time')?.value || '').trim();
          return /^\d{2}:\d{2}$/.test(t) ? t : '';
        })(),
        hotelName: document.getElementById('voucher-hotel-name').value.trim(),
        roomType: document.getElementById('voucher-room-type').value.trim(),
        address: document.getElementById('voucher-address').value.trim(),
        includesBreakfast: type === 'hotel' && Boolean(document.getElementById('voucher-hotel-breakfast')?.checked),
        ticketTitle: document.getElementById('voucher-ticket-title').value.trim(),
        passTitle: document.getElementById('voucher-pass-title')?.value.trim() || '',
        passHours: Math.max(1, Number(document.getElementById('voucher-pass-hours')?.value) || 48),
        passItems: (() => {
          const lines = (document.getElementById('voucher-pass-items-text')?.value || '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
          const prevItems = editId ? (vouchers.find((x) => x.id === editId)?.passItems || []) : [];
          return lines.map((label) => {
            const old = prevItems.find((p) => p.label === label);
            return { label, used: Boolean(old?.used) };
          });
        })(),
        venue: document.getElementById('voucher-venue').value.trim(),
        date: document.getElementById('voucher-date').value,
        endDate: document.getElementById('voucher-end-date').value,
        startTime: document.getElementById('voucher-start-time').value,
        endTime: document.getElementById('voucher-end-time').value,
        bookingRef: document.getElementById('voucher-booking-ref').value.trim(),
        notes: document.getElementById('voucher-notes').value.trim(),
        reminderEnabled:
          (type === 'flight' || type === 'train') &&
          Boolean(document.getElementById('voucher-reminder-enabled')?.checked),
        reminderMinutesBefore: Number(document.getElementById('voucher-reminder-minutes')?.value) || 180,
        tripMode:
          (type === 'flight' || type === 'train') &&
          document.getElementById('voucher-trip-mode-input')?.value === 'roundtrip'
            ? 'roundtrip'
            : 'oneway',
        returnLeg: null,
        images: [],
      };

      // Basic validation per type
      if ((type === 'flight' || type === 'train') && (!payload.origin || !payload.destination)) {
        app().showToast('請填寫出發地與目的地', 'error');
        return;
      }
      if (type === 'car' && !payload.carModel && !payload.carCompany) {
        app().showToast('請填寫車型或租車公司名稱', 'error');
        return;
      }
      if (type === 'hotel' && !payload.hotelName) {
        app().showToast('請填寫酒店或旅宿名稱', 'error');
        return;
      }
      if (type === 'ticket' && !payload.ticketTitle) {
        app().showToast('請填寫門票或憑證名稱', 'error');
        return;
      }
      if (type === 'pass' && !payload.passTitle) {
        app().showToast('請填寫周遊券或 Pass 名稱', 'error');
        return;
      }

      // Persist newly uploaded images to IndexedDB as Blobs
      const persistedImages = [];
      for (const item of draftImages) {
        if (item.isNew && item.blob) {
          const saved = await window.TravelStorage.saveImage(trip.id, item.id, item.blob, 'voucher_image');
          const imgObj = { id: item.id, imageRef: saved.key };
          if (!saved.storedInIdb && saved.fallbackDataUrl) {
            imgObj.dataUrl = saved.fallbackDataUrl;
          }
          persistedImages.push(imgObj);
        } else {
          const imgObj = { id: item.id, imageRef: item.imageRef || '' };
          if (!imgObj.imageRef && item.dataUrl) imgObj.dataUrl = item.dataUrl;
          persistedImages.push(imgObj);
        }
      }
      payload.images = persistedImages;

      if (payload.tripMode === 'roundtrip') {
        const retDate = document.getElementById('voucher-return-date')?.value || '';
        if (!retDate) {
          app().showToast('來回票請填寫回程日期', 'error');
          return;
        }
        const persistedReturnImages = [];
        for (const item of draftReturnImages) {
          if (item.isNew && item.blob) {
            const saved = await window.TravelStorage.saveImage(trip.id, item.id, item.blob, 'voucher_image');
            const imgObj = { id: item.id, imageRef: saved.key };
            if (!saved.storedInIdb && saved.fallbackDataUrl) imgObj.dataUrl = saved.fallbackDataUrl;
            persistedReturnImages.push(imgObj);
          } else {
            const imgObj = { id: item.id, imageRef: item.imageRef || '' };
            if (!imgObj.imageRef && item.dataUrl) imgObj.dataUrl = item.dataUrl;
            persistedReturnImages.push(imgObj);
          }
        }
        payload.returnLeg = {
          origin: document.getElementById('voucher-return-origin')?.value.trim() || payload.destination,
          destination: document.getElementById('voucher-return-destination')?.value.trim() || payload.origin,
          codeNumber: document.getElementById('voucher-return-code-number')?.value.trim() || '',
          date: retDate,
          startTime: document.getElementById('voucher-return-start-time')?.value || '',
          endTime: document.getElementById('voucher-return-end-time')?.value || '',
          seat: document.getElementById('voucher-return-seat')?.value.trim() || '',
          terminal: document.getElementById('voucher-return-terminal')?.value.trim() || '',
          reminderEnabled: Boolean(document.getElementById('voucher-return-reminder-enabled')?.checked),
          reminderMinutesBefore: Number(document.getElementById('voucher-return-reminder-minutes')?.value) || 180,
          images: persistedReturnImages,
        };
      }

      // Clean up images removed during editing
      for (const oldRef of [...removedImageRefs, ...removedReturnImageRefs]) {
        await window.TravelStorage?.deleteImage(oldRef);
      }

      const shouldSyncAfterSave = syncAfterVoucherSave;
      syncAfterVoucherSave = false;

      let savedVoucher = null;
      if (editId) {
        const idx = vouchers.findIndex((v) => v.id === editId);
        if (idx !== -1) {
          vouchers[idx] = { ...vouchers[idx], ...payload };
          savedVoucher = vouchers[idx];
          if (!shouldSyncAfterSave) app().showToast('已更新憑證資料', 'success');
        }
      } else {
        savedVoucher = { id: app().uid('vch'), ...payload };
        vouchers.push(savedVoucher);
        if (!shouldSyncAfterSave) app().showToast('已新增憑證至本趟旅程憑證夾！', 'success');
      }

      app().saveState();
      render();
      closeVoucherModal();
      if (shouldSyncAfterSave && savedVoucher && ['flight', 'train', 'hotel', 'car'].includes(savedVoucher.type)) {
        syncVoucherToItinerary(savedVoucher);
      }
      app().refreshStorageWarning?.();
      window.TravelReminders?.refresh?.();
    });

    // P0/P1/P2/P3 Modal Live Listeners & Save-and-Sync Button
    document.getElementById('btn-submit-voucher-and-sync')?.addEventListener('click', () => {
      syncAfterVoucherSave = true;
      const form = document.getElementById('voucher-form');
      if (form) {
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    });

    document.getElementById('voucher-form')?.addEventListener(
      'invalid',
      () => {
        syncAfterVoucherSave = false;
      },
      true
    );

    document.getElementById('voucher-split-mode-chips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-voucher-split-mode]');
      if (!btn) return;
      const mode = btn.dataset.voucherSplitMode;
      activeVoucherSplitMode = activeVoucherSplitMode === mode ? '' : mode;
      updateVoucherCostSplitPreview();
    });

    ['voucher-split-est-total', 'voucher-split-people-count', 'voucher-cost-split'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateVoucherCostSplitPreview);
      document.getElementById(id)?.addEventListener('change', updateVoucherCostSplitPreview);
    });

    ['voucher-date', 'voucher-end-date'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => {
        updateVoucherDateSpanBadge();
        updateVoucherTicketAdvanceHint();
      });
      document.getElementById(id)?.addEventListener('change', () => {
        updateVoucherDateSpanBadge();
        updateVoucherTicketAdvanceHint();
      });
    });

    ['voucher-advance-booking-days', 'voucher-booking-open-time', 'voucher-booking-status'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateVoucherTicketAdvanceHint);
      document.getElementById(id)?.addEventListener('change', updateVoucherTicketAdvanceHint);
    });

    ['voucher-room-type', 'voucher-free-cancel-date', 'voucher-notes'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateVoucherDrawerBadges);
      document.getElementById(id)?.addEventListener('change', updateVoucherDrawerBadges);
    });

    // Card Actions Delegation (Copy PNR, Lightbox, Sync to Itinerary, Edit, Delete)
    document.getElementById('voucher-list-container')?.addEventListener('click', async (e) => {
      const copyBtn = e.target.closest('[data-copy-ref]');
      if (copyBtn) {
        try {
          await copyToClipboard(copyBtn.dataset.copyRef);
          app().showToast(`已複製編號：${copyBtn.dataset.copyRef}`, 'success');
        } catch {
          app().showToast('複製失敗，請手動選取複製', 'error');
        }
        return;
      }

      const lbBtn = e.target.closest('[data-open-lightbox]');
      if (lbBtn) {
        await openVoucherLightbox(lbBtn.dataset.openLightbox, Number(lbBtn.dataset.imgIndex) || 0, lbBtn.dataset.imgLeg || 'outbound');
        return;
      }

      const prefillBtn = e.target.closest('[data-prefill-expense]');
      if (prefillBtn) {
        const vouchers = ensureVouchersArray();
        const v = vouchers.find((x) => x.id === prefillBtn.dataset.prefillExpense);
        if (v && typeof app().prefillExpenseForm === 'function') {
          let title = '';
          let category = '交通移動';
          if (v.type === 'car') {
            title = [v.carCompany, v.carModel].filter(Boolean).join(' ') || '自駕租車';
            category = '交通移動';
          } else if (v.type === 'hotel') {
            title = v.hotelName || '酒店住宿';
            category = '住宿飯店';
          } else if (v.type === 'ticket') {
            title = v.ticketTitle || '門票體驗';
            category = '門票體驗';
          } else if (v.type === 'pass') {
            title = v.passTitle || '周遊券';
            category = '門票體驗';
          } else {
            const route = v.origin && v.destination ? `${v.origin}→${v.destination}` : v.origin || v.destination || '';
            title = [v.codeNumber, route].filter(Boolean).join(' ') || (v.type === 'train' ? '高鐵／火車票' : '機票');
            category = '交通移動';
          }
          const prefillAmount = Number(v.estimatedCost) > 0 ? Number(v.estimatedCost) : '';
          const activeTrip = app().getState?.();
          const isPreTripNow = Boolean(window.TravelExpenses?.isBeforeTripStart?.(activeTrip));
          app().prefillExpenseForm({
            title,
            date: v.date || '',
            category,
            amount: prefillAmount,
            spotSplitMode: v.costSplitMode || '',
            splitPeopleCount: Number(v.splitPeopleCount) || 0,
            costSplitNote: v.costSplitNote || '',
            phase: isPreTripNow ? 'pre_trip' : '',
          });
          app().showToast(
            prefillAmount
              ? '已自動帶入憑證項目、金額與分攤設定，確認後即可記帳'
              : '已帶入憑證項目與日期，請直接輸入金額記帳',
            'info'
          );
        }
        return;
      }

      const syncBtn = e.target.closest('[data-sync-voucher]');
      if (syncBtn) {
        const vouchers = ensureVouchersArray();
        const v = vouchers.find((x) => x.id === syncBtn.dataset.syncVoucher);
        if (v) syncVoucherToItinerary(v);
        return;
      }

      const editBtn = e.target.closest('[data-edit-voucher]');
      if (editBtn) {
        const vouchers = ensureVouchersArray();
        const v = vouchers.find((x) => x.id === editBtn.dataset.editVoucher);
        if (v) openVoucherModal(v, false);
        return;
      }

      const delBtn = e.target.closest('[data-delete-voucher]');
      if (delBtn) {
        const trip = app().getState();
        const id = delBtn.dataset.deleteVoucher;
        const target = ensureVouchersArray().find((x) => x.id === id);
        if (target && window.TravelStorage) {
          const allImgs = [
            ...(Array.isArray(target.images) ? target.images : []),
            ...(Array.isArray(target.returnLeg?.images) ? target.returnLeg.images : []),
          ];
          for (const entry of allImgs) {
            const ref = getEntryImageRef(entry);
            if (ref) await window.TravelStorage.deleteImage(ref);
          }
        }
        trip.vouchers = ensureVouchersArray().filter((x) => x.id !== id);
        app().saveState();
        render();
        app().refreshStorageWarning?.();
        window.TravelReminders?.refresh?.();
        app().showToast('已刪除該張憑證', 'info');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const lightbox = document.getElementById('voucher-lightbox');
      if (lightbox && !lightbox.classList.contains('hidden')) {
        closeLightbox();
        return;
      }
      const modal = document.getElementById('voucher-modal');
      if (modal && !modal.classList.contains('hidden')) {
        closeVoucherModal();
      }
    });
  }

  async function openVoucherLightbox(voucherId, imgIdx = 0, leg = 'outbound') {
    const vouchers = ensureVouchersArray();
    const v = vouchers.find((x) => x.id === voucherId);
    if (!v) return;
    const imgList = leg === 'return' ? v.returnLeg?.images : v.images;
    const entry = Array.isArray(imgList) ? imgList[imgIdx] || imgList[0] : null;
    if (!entry) {
      app().showToast('此憑證尚未上傳電子票券或 QR Code 截圖', 'info');
      return;
    }
    const ref = getEntryImageRef(entry);
    const fallback = getEntryFallbackUrl(entry);
    const src = ref && window.TravelStorage
      ? await window.TravelStorage.getImageUrl(ref, fallback)
      : fallback;
    if (src) {
      const title =
        v.type === 'hotel'
          ? v.hotelName
          : v.type === 'ticket'
          ? v.ticketTitle
          : leg === 'return'
          ? `${v.returnLeg?.codeNumber || ''} ${v.returnLeg?.origin || v.destination || ''} ➔ ${v.returnLeg?.destination || v.origin || ''}（回程）`
          : `${v.codeNumber || ''} ${v.origin || ''} ➔ ${v.destination || ''}`;
      openLightbox(src, title.trim());
    } else {
      app().showToast('圖片載入失敗，請確認瀏覽器儲存資料是否完整', 'error');
    }
  }

  function resetForTrip() {
    activeFilter = 'all';
    draftImages = [];
    draftReturnImages = [];
  }

  // ==================== INIT ====================
  document.getElementById('voucher-list')?.addEventListener('change', (e) => {
    const chk = e.target.closest('[data-toggle-pass-item]');
    if (!chk) return;
    const [vId, idxStr] = String(chk.dataset.togglePassItem || '').split(':');
    const idx = Number(idxStr);
    const vouchers = ensureVouchersArray();
    const target = vouchers.find((v) => v.id === vId);
    if (target && Array.isArray(target.passItems) && target.passItems[idx]) {
      target.passItems[idx].used = Boolean(chk.checked);
      app().saveState();
      render();
    }
  });

  window.TravelVouchers = { render, resetForTrip, openVoucherLightbox };

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    render();
  });
})();