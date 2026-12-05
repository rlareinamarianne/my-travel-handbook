(() => {
  'use strict';

  const MAX_VOUCHER_IMAGES = 2;

  const FILTER_TABS = [
    { key: 'all', label: '全部憑證' },
    { key: 'transport', label: '✈️ 機票 / 🚂 高鐵火車' },
    { key: 'hotel', label: '🏨 酒店住宿' },
    { key: 'ticket', label: '🎟️ 門票 / 其他憑證' },
  ];

  let activeFilter = 'all';
  let draftImages = [];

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
    const diff = Math.floor((target.getTime() - start.getTime()) / 86400000) + 1;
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

  // ==================== METHOD B: IMAGE COMPRESSION (CRISP QR CODES) ====================
  function compressVoucherImage(file, maxSize = 1080, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('讀取圖片失敗'));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error('不支援的圖片格式'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxSize || height > maxSize) {
            if (width >= height) {
              height = Math.round((height * maxSize) / width);
              width = maxSize;
            } else {
              width = Math.round((width * maxSize) / height);
              height = maxSize;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ==================== METHOD A: SMART PASTE REGEX PARSER ====================
  function parseConfirmationText(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return null;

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
    };

    // 1. Detect voucher type
    const trainMatch = text.match(/\b([GDCZTK]\d{1,4})\b/i);
    const flightMatch = text.match(
      /\b((?:CX|NX|BR|CI|JX|JL|NH|SQ|KE|OZ|UO|HX|MU|CA|CZ|HU|FM|TR|MM|GK|IT|AK|FD|TG|VN|MH|PR|QF|UA|AA|DL|BA|LH|AF|KL|EK|QR)\s?\d{2,4})\b/
    );
    const isRailText = Boolean(trainMatch) || /12306|高鐵|高铁|動車|动车|火車|車次|车次|檢票口|检票口|二等座|一等座/.test(text);
    const isHotelText = /入住|退房|check[\s-]*in|check[\s-]*out|酒店|飯店|饭店|旅宿|民宿|agoda|booking\.com|房型|晚\b/i.test(text);
    const isFlightText = Boolean(flightMatch) || /航班|登機|登机|航廈|航站樓|機場|机场|flight|boarding|pnr/i.test(text);

    if (isHotelText && !isFlightText && !isRailText) {
      result.type = 'hotel';
    } else if (isRailText) {
      result.type = 'train';
    } else if (isFlightText) {
      result.type = 'flight';
    } else if (/門票|门票|入場|入场|樂園|乐园|展覽|展览|ticket|voucher|pass/i.test(text)) {
      result.type = 'ticket';
    }

    // 2. Extract Flight / Train Number
    if (result.type === 'train' && trainMatch) {
      result.codeNumber = trainMatch[1].toUpperCase();
      result.matchedCount++;
    } else if (result.type === 'flight' && flightMatch) {
      result.codeNumber = flightMatch[1].replace(/\s+/g, '').toUpperCase();
      result.matchedCount++;
    }

    // 3. Extract Dates (YYYY-MM-DD / YYYY/MM/DD / YYYY年M月D日)
    const dates = [];
    const dateRegex = /(20\d{2})\s*[-/年.]\s*(\d{1,2})\s*[-/月.]\s*(\d{1,2})\s*日?/g;
    let dm;
    while ((dm = dateRegex.exec(text)) !== null) {
      const formatted = normalizeDateMatch(dm[1], dm[2], dm[3]);
      if (!dates.includes(formatted)) dates.push(formatted);
    }
    if (dates.length >= 1) {
      result.date = dates[0];
      result.matchedCount++;
    }
    if (dates.length >= 2 && result.type === 'hotel') {
      result.endDate = dates[1];
      result.matchedCount++;
    }

    // 4. Extract Times (HH:MM)
    const times = [];
    const timeRegex = /\b([01]?\d|2[0-3]):([0-5]\d)\b/g;
    let tm;
    while ((tm = timeRegex.exec(text)) !== null) {
      const formatted = `${String(tm[1]).padStart(2, '0')}:${tm[2]}`;
      if (!times.includes(formatted)) times.push(formatted);
    }
    if (times.length >= 1) {
      result.startTime = times[0];
      result.matchedCount++;
    }
    if (times.length >= 2) {
      result.endTime = times[1];
      result.matchedCount++;
    }

    // 5. Extract Booking Ref / PNR / Order Number
    const refMatch = text.match(
      /(?:訂單編號|订单编号|訂單號|订单号|預訂編號|预订编号|確認編號|确认编号|訂位代號|订位代号|取票號|取票号|PNR|Booking\s*(?:ID|No\.?|Ref)|Confirmation\s*(?:No\.?|Code|Number)?|Reference)\s*[:：#]?\s*([A-Z0-9-]{5,20})/i
    );
    if (refMatch) {
      result.bookingRef = refMatch[1].trim();
      result.matchedCount++;
    }

    // 6. Extract Route (Origin -> Destination) for Flight / Train
    if (result.type === 'flight' || result.type === 'train') {
      const arrowRoute = text.match(
        /([\u4e00-\u9fa5A-Za-z]{2,10}(?:站|機場)?)\s*(?:➔|->|→|—|–|飛往|飞往|至)\s*([\u4e00-\u9fa5A-Za-z]{2,10}(?:站|機場)?)/
      );
      if (arrowRoute) {
        result.origin = arrowRoute[1].trim();
        result.destination = arrowRoute[2].trim();
        result.matchedCount++;
      } else {
        const iataMatches = text.match(/\b(MFM|HKG|TPE|TSA|KHH|NRT|HND|KIX|FUK|CTS|OKA|ICN|GMP|PUS|BKK|DMK|SIN|KUL|PEK|PKX|PVG|SHA|CAN|SZX|LHR|CDG|LAX|SFO|JFK|SYD|MEL)\b/g);
        if (iataMatches && iataMatches.length >= 2) {
          result.origin = iataMatches[0];
          result.destination = iataMatches[1];
          result.matchedCount++;
        }
      }

      // Seat
      const railSeat = text.match(/(\d{1,2}\s*車\s*\d{1,2}[A-F]?(?:號|座)?)/i);
      const airSeat = text.match(/(?:座位|Seat)\s*[:：]?\s*(\d{1,2}[A-K])/i);
      if (railSeat) {
        result.seat = railSeat[1].replace(/\s+/g, '');
        result.matchedCount++;
      } else if (airSeat) {
        result.seat = airSeat[1].toUpperCase();
        result.matchedCount++;
      }

      // Terminal / Gate / Platform
      const termMatch = text.match(/(?:航廈|航站樓|Terminal|檢票口|检票口|月台)\s*[:：]?\s*([A-Z0-9\u4e00-\u9fa5-]{1,12})/i);
      if (termMatch) {
        result.terminal = termMatch[0].trim();
        result.matchedCount++;
      }
    }

    // 7. Extract Hotel Fields
    if (result.type === 'hotel') {
      const hotelLabel = text.match(/(?:酒店名稱|酒店|飯店|饭店|住宿|旅宿|Hotel)\s*[:：]\s*([^\n\r]{2,40})/i);
      if (hotelLabel) {
        result.hotelName = hotelLabel[1].trim();
        result.matchedCount++;
      }
      const roomLabel = text.match(/(?:房型|房間|Room)\s*[:：]\s*([^\n\r]{2,36})/i);
      if (roomLabel) {
        result.roomType = roomLabel[1].trim();
        result.matchedCount++;
      }
      const addrLabel = text.match(/(?:地址|位置|Address)\s*[:：]\s*([^\n\r]{4,80})/i);
      if (addrLabel) {
        result.address = addrLabel[1].trim();
        result.matchedCount++;
      }
    }

    // 8. Extract Amount (optional, appended to notes)
    const amtMatch = text.match(
      /(?:MOP\$?|HK\$?|HKD|NT\$?|TWD|CNY|RMB|JPY|USD|US\$|EUR|€|¥|￥)\s*[\d,]+(?:\.\d{1,2})?/i
    );
    if (amtMatch) {
      result.amount = amtMatch[0].trim();
      result.matchedCount++;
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
    if (filterKey === 'transport') return voucher.type === 'flight' || voucher.type === 'train';
    if (filterKey === 'hotel') return voucher.type === 'hotel';
    if (filterKey === 'ticket') return voucher.type === 'ticket';
    return true;
  }

  function buildImagesStripHtml(voucher) {
    const imgs = Array.isArray(voucher.images) ? voucher.images : [];
    if (imgs.length === 0) return '';

    return `
      <div class="pt-3 flex flex-wrap items-center gap-2.5">
        ${imgs
          .map(
            (imgUrl, idx) => `
            <button
              type="button"
              data-open-lightbox="${voucher.id}"
              data-img-index="${idx}"
              title="點擊全螢幕放大檢視（適合現場掃碼）"
              class="group relative w-20 h-16 sm:w-24 sm:h-16 rounded-xl overflow-hidden border border-cream-300 bg-white shadow-xs hover:border-forest-sage transition-all"
            >
              <img src="${imgUrl}" alt="憑證截圖 ${idx + 1}" class="w-full h-full object-cover group-hover:scale-105 transition-transform" />
              <span class="absolute inset-x-0 bottom-0 bg-ink/70 text-[9px] text-white py-0.5 text-center">🔍 放大掃碼</span>
            </button>
          `
          )
          .join('')}
      </div>
    `;
  }

  function buildCardFooterHtml(voucher) {
    return `
      <div class="pt-3 mt-3 border-t border-cream-200 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-sync-voucher="${voucher.id}"
          class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-forest-sage-soft hover:bg-forest-sage text-forest-sage-dark hover:text-white transition-colors"
        >
          <span>📅 同步至行程表</span>
        </button>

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
    const typeBadge = isFlight ? '✈️ 航班登機證' : '🚂 高鐵 / 火車票';
    const accentBg = isFlight ? 'bg-forest-sage' : 'bg-forest-slate';
    const timeRange = [v.startTime, v.endTime].filter(Boolean).join(' ➔ ') || '--:--';

    return `
      <article class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card overflow-hidden flex flex-col justify-between">
        <!-- Top Boarding Pass Strip -->
        <div class="${accentBg} px-5 py-2.5 flex items-center justify-between text-white">
          <span class="text-xs font-medium tracking-wide">${typeBadge}</span>
          <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-lg bg-white/20">
            ${app().escapeHtml(v.codeNumber || (isFlight ? 'FLIGHT' : 'TRAIN'))}
          </span>
        </div>

        <div class="p-5 flex-1 flex flex-col justify-between">
          <!-- Route & Times -->
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-[10px] uppercase tracking-wider text-ink-light">FROM 出發</div>
                <div class="font-serif text-lg sm:text-xl font-bold text-ink truncate">${app().escapeHtml(v.origin || '未填寫')}</div>
              </div>
              <div class="shrink-0 flex flex-col items-center px-2">
                <span class="text-forest-sage text-base">${isFlight ? '✈️' : '🚂'}</span>
                <span class="text-xs text-ink-light">➔</span>
              </div>
              <div class="min-w-0 text-right">
                <div class="text-[10px] uppercase tracking-wider text-ink-light">TO 抵達</div>
                <div class="font-serif text-lg sm:text-xl font-bold text-ink truncate">${app().escapeHtml(v.destination || '未填寫')}</div>
              </div>
            </div>

            <!-- Perforated Ticket Stub Divider -->
            <div class="ticket-perforation pt-3 grid grid-cols-3 gap-2 text-xs">
              <div>
                <div class="text-[10px] text-ink-light">日期</div>
                <div class="font-mono font-medium text-ink mt-0.5">${app().escapeHtml(v.date || '--')}</div>
              </div>
              <div>
                <div class="text-[10px] text-ink-light">時間</div>
                <div class="font-mono font-medium text-ink mt-0.5">${app().escapeHtml(timeRange)}</div>
              </div>
              <div class="text-right">
                <div class="text-[10px] text-ink-light">座位</div>
                <div class="font-mono font-semibold text-forest-sage-dark mt-0.5">${app().escapeHtml(v.seat || '--')}</div>
              </div>
            </div>

            <!-- PNR & Terminal -->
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
                v.terminal
                  ? `<span class="text-[11px] text-ink-muted">📍 ${app().escapeHtml(v.terminal)}</span>`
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
    const nightsBadge = nights > 0 ? `共 ${nights} 晚` : '住宿確認';
    const mapQuery = [v.address, v.hotelName].filter(Boolean).join(' ');
    const dualMapHtml = mapQuery ? app().buildDualMapButtonsHtml(mapQuery) : '';

    return `
      <article class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card overflow-hidden flex flex-col justify-between">
        <div class="bg-forest-ochre px-5 py-2.5 flex items-center justify-between text-white">
          <span class="text-xs font-medium tracking-wide">🏨 酒店住宿確認單</span>
          <span class="text-xs font-semibold px-2 py-0.5 rounded-lg bg-white/20">${nightsBadge}</span>
        </div>

        <div class="p-5 flex-1 flex flex-col justify-between">
          <div class="space-y-3">
            <div>
              <h3 class="font-serif text-lg sm:text-xl font-bold text-ink leading-snug">
                ${app().escapeHtml(v.hotelName || '未命名酒店')}
              </h3>
              ${
                v.roomType
                  ? `<div class="text-xs text-forest-ochre-dark font-medium mt-0.5">🛏️ ${app().escapeHtml(v.roomType)}</div>`
                  : ''
              }
            </div>

            <!-- Check-in / Check-out Grid -->
            <div class="grid grid-cols-2 gap-2.5 rounded-2xl bg-cream-100/90 border border-cream-200 p-3 text-xs">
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

  function buildTicketCardHtml(v) {
    const mapQuery = [v.venue, v.ticketTitle].filter(Boolean).join(' ');
    const dualMapHtml = v.venue ? app().buildDualMapButtonsHtml(mapQuery) : '';

    return `
      <article class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card overflow-hidden flex flex-col justify-between">
        <div class="bg-forest-rose px-5 py-2.5 flex items-center justify-between text-white">
          <span class="text-xs font-medium tracking-wide">🎟️ 門票 / 體驗憑證</span>
          <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-lg bg-white/20">${app().escapeHtml(v.date || '--')}</span>
        </div>

        <div class="p-5 flex-1 flex flex-col justify-between">
          <div class="space-y-3">
            <div>
              <h3 class="font-serif text-lg font-bold text-ink">${app().escapeHtml(v.ticketTitle || '未命名憑證')}</h3>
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

  function render() {
    if (!app()) return;
    renderFilterPills();

    const container = document.getElementById('voucher-list-container');
    if (!container) return;

    const vouchers = ensureVouchersArray();
    const filtered = vouchers
      .filter((v) => matchesFilter(v, activeFilter))
      .slice()
      .sort((a, b) => {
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
          <p class="text-xs text-ink-muted">點擊右上角「📋 智慧貼上匯入」或「新增憑證」，把機票、高鐵與酒店訂單集中收納！</p>
        </div>
      `;
      return;
    }

    container.className = 'grid grid-cols-1 lg:grid-cols-2 gap-4';
    container.innerHTML = filtered
      .map((v) => {
        if (v.type === 'hotel') return buildHotelCardHtml(v);
        if (v.type === 'ticket') return buildTicketCardHtml(v);
        return buildTransportCardHtml(v);
      })
      .join('');
  }

  // ==================== MODAL & FORM STATE ====================
  function setModalVoucherType(type) {
    const valid = ['flight', 'train', 'hotel', 'ticket'].includes(type) ? type : 'flight';
    document.getElementById('voucher-type-input').value = valid;

    document.querySelectorAll('#voucher-type-selector [data-voucher-type]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.voucherType === valid);
    });

    const isTransport = valid === 'flight' || valid === 'train';
    const isHotel = valid === 'hotel';
    const isTicket = valid === 'ticket';

    document.getElementById('voucher-fields-transport')?.classList.toggle('hidden', !isTransport);
    document.getElementById('voucher-fields-hotel')?.classList.toggle('hidden', !isHotel);
    document.getElementById('voucher-fields-ticket')?.classList.toggle('hidden', !isTicket);
    document.getElementById('voucher-end-date-wrap')?.classList.toggle('hidden', !isHotel);

    const dateLabel = document.getElementById('voucher-date-label');
    const startTimeLabel = document.getElementById('voucher-start-time-label');
    const endTimeLabel = document.getElementById('voucher-end-time-label');

    if (isHotel) {
      if (dateLabel) dateLabel.textContent = '入住日期 *';
      if (startTimeLabel) startTimeLabel.textContent = 'Check-in 時間';
      if (endTimeLabel) endTimeLabel.textContent = 'Check-out 時間';
    } else if (isTicket) {
      if (dateLabel) dateLabel.textContent = '使用日期 *';
      if (startTimeLabel) startTimeLabel.textContent = '入場時間';
      if (endTimeLabel) endTimeLabel.textContent = '結束時間（選填）';
    } else {
      if (dateLabel) dateLabel.textContent = '出發日期 *';
      if (startTimeLabel) startTimeLabel.textContent = '出發時間';
      if (endTimeLabel) endTimeLabel.textContent = '抵達時間';
    }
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
      .map(
        (url, idx) => `
        <div class="relative w-24 h-20 rounded-xl overflow-hidden border border-cream-300 bg-white">
          <img src="${url}" alt="待儲存截圖 ${idx + 1}" class="w-full h-full object-cover" />
          <button
            type="button"
            data-remove-draft-img="${idx}"
            title="移除此圖片"
            class="absolute top-1 right-1 w-5 h-5 rounded-full bg-ink/80 text-white text-[10px] flex items-center justify-center hover:bg-forest-rose-dark"
          >
            ✕
          </button>
        </div>
      `
      )
      .join('');
  }

  function openVoucherModal(voucher = null, focusSmartPaste = false) {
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

      document.getElementById('voucher-hotel-name').value = voucher.hotelName || '';
      document.getElementById('voucher-room-type').value = voucher.roomType || '';
      document.getElementById('voucher-address').value = voucher.address || '';

      document.getElementById('voucher-ticket-title').value = voucher.ticketTitle || '';
      document.getElementById('voucher-venue').value = voucher.venue || '';

      document.getElementById('voucher-date').value = voucher.date || trip.startDate || '';
      document.getElementById('voucher-end-date').value = voucher.endDate || trip.endDate || '';
      document.getElementById('voucher-start-time').value = voucher.startTime || '';
      document.getElementById('voucher-end-time').value = voucher.endTime || '';
      document.getElementById('voucher-booking-ref').value = voucher.bookingRef || '';
      document.getElementById('voucher-notes').value = voucher.notes || '';
      draftImages = Array.isArray(voucher.images) ? [...voucher.images] : [];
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
        'voucher-hotel-name',
        'voucher-room-type',
        'voucher-address',
        'voucher-ticket-title',
        'voucher-venue',
        'voucher-start-time',
        'voucher-end-time',
        'voucher-booking-ref',
        'voucher-notes',
      ].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });

      document.getElementById('voucher-date').value = trip.startDate || '';
      document.getElementById('voucher-end-date').value = trip.endDate || '';
      draftImages = [];
    }

    renderDraftImagePreviews();
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    if (focusSmartPaste) {
      setTimeout(() => document.getElementById('voucher-smart-paste-input')?.focus(), 60);
    }
  }

  function closeVoucherModal() {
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
    if (capEl) capEl.textContent = caption || '電子票券 / QR Code 放大檢視';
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
        category: '交通',
        location: voucher.terminal || route,
        notes: noteParts.join(' · '),
      };
    } else if (voucher.type === 'hotel') {
      const nights = calculateNights(voucher.date, voucher.endDate);
      const noteParts = [];
      if (nights > 0) noteParts.push(`入住 ${nights} 晚（退房 ${voucher.endDate}）`);
      if (voucher.roomType) noteParts.push(`房型：${voucher.roomType}`);
      if (voucher.bookingRef) noteParts.push(`訂房編號：${voucher.bookingRef}`);
      if (voucher.notes) noteParts.push(voucher.notes);

      spotData = {
        day: targetDay,
        time: voucher.startTime || '15:00',
        name: `🏨 入住：${voucher.hotelName || '酒店'}`,
        category: '住宿',
        location: voucher.address || voucher.hotelName || '',
        notes: noteParts.join(' · '),
      };
    } else {
      const noteParts = [];
      if (voucher.bookingRef) noteParts.push(`憑證編號：${voucher.bookingRef}`);
      if (voucher.notes) noteParts.push(voucher.notes);

      spotData = {
        day: targetDay,
        time: voucher.startTime || '10:00',
        name: `🎟️ ${voucher.ticketTitle || '門票憑證'}`,
        category: '體驗',
        location: voucher.venue || '',
        notes: noteParts.join(' · '),
      };
    }

    app().addSpotToItinerary(spotData);
    app().showToast(`已同步「${spotData.name}」至 Day ${targetDay} 行程時間軸與手帳！`, 'success');
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Open Modal Buttons
    document.getElementById('btn-open-voucher-modal')?.addEventListener('click', () => openVoucherModal(null, false));
    document.getElementById('btn-open-voucher-smart-paste')?.addEventListener('click', () => openVoucherModal(null, true));

    // Close Modal Buttons
    document.getElementById('btn-close-voucher-modal')?.addEventListener('click', closeVoucherModal);
    document.getElementById('btn-cancel-voucher-modal')?.addEventListener('click', closeVoucherModal);
    document.getElementById('voucher-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'voucher-modal') closeVoucherModal();
    });

    // Lightbox Close
    document.getElementById('btn-close-voucher-lightbox')?.addEventListener('click', closeLightbox);
    document.getElementById('voucher-lightbox')?.addEventListener('click', (e) => {
      if (e.target.id === 'voucher-lightbox') closeLightbox();
    });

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

    // Method A: Run Smart Paste Parser
    document.getElementById('btn-run-smart-paste')?.addEventListener('click', () => {
      const raw = document.getElementById('voucher-smart-paste-input')?.value || '';
      const statusEl = document.getElementById('voucher-smart-paste-status');
      const parsed = parseConfirmationText(raw);

      if (!parsed || parsed.matchedCount === 0) {
        if (statusEl) statusEl.textContent = '未能辨識出明顯欄位，您仍可直接於下方手動填寫。';
        return;
      }

      setModalVoucherType(parsed.type);
      if (parsed.origin) document.getElementById('voucher-origin').value = parsed.origin;
      if (parsed.destination) document.getElementById('voucher-destination').value = parsed.destination;
      if (parsed.codeNumber) document.getElementById('voucher-code-number').value = parsed.codeNumber;
      if (parsed.seat) document.getElementById('voucher-seat').value = parsed.seat;
      if (parsed.terminal) document.getElementById('voucher-terminal').value = parsed.terminal;
      if (parsed.hotelName) document.getElementById('voucher-hotel-name').value = parsed.hotelName;
      if (parsed.roomType) document.getElementById('voucher-room-type').value = parsed.roomType;
      if (parsed.address) document.getElementById('voucher-address').value = parsed.address;
      if (parsed.date) document.getElementById('voucher-date').value = parsed.date;
      if (parsed.endDate) document.getElementById('voucher-end-date').value = parsed.endDate;
      if (parsed.startTime) document.getElementById('voucher-start-time').value = parsed.startTime;
      if (parsed.endTime) document.getElementById('voucher-end-time').value = parsed.endTime;
      if (parsed.bookingRef) document.getElementById('voucher-booking-ref').value = parsed.bookingRef;
      if (parsed.amount) {
        const notesEl = document.getElementById('voucher-notes');
        notesEl.value = notesEl.value ? `${notesEl.value} · 金額 ${parsed.amount}` : `金額參考：${parsed.amount}`;
      }

      if (statusEl) {
        statusEl.textContent = `✨ 已自動辨識並填入 ${parsed.matchedCount} 項資訊，請確認或微調後儲存！`;
      }
      app().showToast(`智慧辨識完成，已自動填入 ${parsed.matchedCount} 個欄位！`, 'success');
    });

    // Method B: Image Upload (max 2 compressed images)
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
          const dataUrl = await compressVoucherImage(file);
          draftImages.push(dataUrl);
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
      draftImages.splice(idx, 1);
      renderDraftImagePreviews();
    });

    // Submit Voucher Form
    document.getElementById('voucher-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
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
        hotelName: document.getElementById('voucher-hotel-name').value.trim(),
        roomType: document.getElementById('voucher-room-type').value.trim(),
        address: document.getElementById('voucher-address').value.trim(),
        ticketTitle: document.getElementById('voucher-ticket-title').value.trim(),
        venue: document.getElementById('voucher-venue').value.trim(),
        date: document.getElementById('voucher-date').value,
        endDate: document.getElementById('voucher-end-date').value,
        startTime: document.getElementById('voucher-start-time').value,
        endTime: document.getElementById('voucher-end-time').value,
        bookingRef: document.getElementById('voucher-booking-ref').value.trim(),
        notes: document.getElementById('voucher-notes').value.trim(),
        images: [...draftImages],
      };

      // Basic validation per type
      if ((type === 'flight' || type === 'train') && (!payload.origin || !payload.destination)) {
        app().showToast('請填寫出發地與目的地', 'error');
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

      if (editId) {
        const idx = vouchers.findIndex((v) => v.id === editId);
        if (idx !== -1) {
          vouchers[idx] = { ...vouchers[idx], ...payload };
          app().showToast('已更新憑證資料', 'success');
        }
      } else {
        vouchers.push({ id: app().uid('vch'), ...payload });
        app().showToast('已新增憑證至本趟旅程憑證夾！', 'success');
      }

      app().saveState();
      render();
      closeVoucherModal();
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
        const vouchers = ensureVouchersArray();
        const v = vouchers.find((x) => x.id === lbBtn.dataset.openLightbox);
        const imgIdx = Number(lbBtn.dataset.imgIndex) || 0;
        const src = v?.images?.[imgIdx];
        if (src) {
          const title =
            v.type === 'hotel'
              ? v.hotelName
              : v.type === 'ticket'
              ? v.ticketTitle
              : `${v.codeNumber || ''} ${v.origin || ''} ➔ ${v.destination || ''}`;
          openLightbox(src, title.trim());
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
        trip.vouchers = ensureVouchersArray().filter((x) => x.id !== id);
        app().saveState();
        render();
        app().showToast('已刪除該張憑證', 'info');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeVoucherModal();
        closeLightbox();
      }
    });
  }

  function resetForTrip() {
    activeFilter = 'all';
    draftImages = [];
  }

  // ==================== INIT ====================
  window.TravelVouchers = { render, resetForTrip };

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    render();
  });
})();
