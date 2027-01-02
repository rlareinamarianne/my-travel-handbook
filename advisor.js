(() => {
  'use strict';

  function app() {
    return window.TravelApp;
  }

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
  window.TravelAdvisor = { refreshDayOptions: () => {}, refreshTripAnchors: () => {} };

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
  });
})();
