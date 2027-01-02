(() => {
  'use strict';

  /**
   * TravelReminders — 出發倒計時與純前端主動提醒引擎
   *
   * 限制與策略說明：
   * - 本應用為純前端離線架構，無後端常駐推播伺服器。
   * - 因此採用「頁面開啟時 setTimeout 精準排程 + 每 60 秒校準輪詢 + visibilitychange 回頁重算 + 錯過補提醒」策略：
   *   若使用者關閉分頁錯過提醒時刻，只要在出發／起飛後 2 小時內再次開啟頁面，系統會自動補發提醒並去重。
   * - 瀏覽器 Notification 權限僅由使用者主動點擊授權按鈕觸發；若未授權、被拒或瀏覽器不支援，
   *   均自動優雅降級為頁面內提醒橫幅（#inapp-reminder-banner），不報錯。
   */

  const CALIBRATION_INTERVAL_MS = 60 * 1000;
  let scheduledTimers = [];
  let calibrationIntervalId = null;
  let activeInAppAlerts = []; // [{ id, icon, title, body, actionLabel, actionTab, tone }]
  let dismissedAlertIds = new Set();

  function app() {
    return window.TravelApp;
  }

  function ensureTripReminders(trip) {
    if (!trip) return { departEveEnabled: true, checkinEnabled: true, advanceBookingEnabled: true, notifiedKeys: [] };
    if (!trip.reminders || typeof trip.reminders !== 'object') {
      trip.reminders = {
        departEveEnabled: true,
        checkinEnabled: true,
        advanceBookingEnabled: true,
        notifiedKeys: [],
      };
    }
    if (typeof trip.reminders.departEveEnabled !== 'boolean') trip.reminders.departEveEnabled = true;
    if (typeof trip.reminders.checkinEnabled !== 'boolean') trip.reminders.checkinEnabled = true;
    if (typeof trip.reminders.advanceBookingEnabled !== 'boolean') trip.reminders.advanceBookingEnabled = true;
    if (!Array.isArray(trip.reminders.notifiedKeys)) trip.reminders.notifiedKeys = [];
    return trip.reminders;
  }

  // ==================== LOCAL DATE & COUNTDOWN COMPUTATION ====================
  function parseLocalMidnight(dateStr) {
    if (!dateStr) return null;
    const parts = String(dateStr).split('-').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function getTodayMidnight() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function computeSpotAdvanceBookingState(trip, spot, todayMidnight = null) {
    const days = parseInt(spot?.advanceBookingDays, 10);
    if (!Number.isInteger(days) || days <= 0) return null;
    if (spot?.bookingStatus === 'booked_paid' || spot?.bookingStatus === 'booked_onsite') return null;
    const start = parseLocalMidnight(trip?.startDate);
    if (!start) return null;
    const today = todayMidnight || getTodayMidnight();
    const dayNum = Math.max(1, parseInt(spot?.day, 10) || 1);
    const visitDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + (dayNum - 1));
    const diffToVisit = Math.round((visitDate.getTime() - today.getTime()) / 86400000);
    if (diffToVisit < 0) return null;
    const openDate = new Date(visitDate.getFullYear(), visitDate.getMonth(), visitDate.getDate() - days);
    const diffToOpen = Math.round((openDate.getTime() - today.getTime()) / 86400000);
    const openTime = typeof spot?.bookingOpenTime === 'string' && /^\d{2}:\d{2}$/.test(spot.bookingOpenTime.trim())
      ? spot.bookingOpenTime.trim()
      : '';
    return {
      spot,
      dayNum,
      advanceBookingDays: days,
      bookingOpenTime: openTime,
      visitDate,
      openDate,
      diffToVisit,
      diffToOpen,
      openLabel: `${openDate.getMonth() + 1}/${openDate.getDate()}`,
      visitLabel: `${visitDate.getMonth() + 1}/${visitDate.getDate()}`,
    };
  }

  function getCountdownState(trip) {
    const start = parseLocalMidnight(trip?.startDate);
    const end = parseLocalMidnight(trip?.endDate) || start;
    if (!start) {
      return {
        phase: 'unknown',
        diffDays: null,
        text: '⏳ 尚未設定出發日期',
        badgeClass: 'bg-cream-200 text-ink-muted',
      };
    }

    const today = getTodayMidnight();
    const diffToStart = Math.round((start.getTime() - today.getTime()) / 86400000);
    const diffToEnd = Math.round((end.getTime() - today.getTime()) / 86400000);

    if (diffToStart > 0) {
      const isTomorrow = diffToStart === 1;
      return {
        phase: 'upcoming',
        diffDays: diffToStart,
        text: isTomorrow ? '⏳ 距出發 1 天（明天出發）' : `⏳ 距出發 ${diffToStart} 天`,
        badgeClass: isTomorrow
          ? 'bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/30'
          : 'bg-forest-sage-soft text-forest-sage-dark',
      };
    }

    if (diffToStart === 0) {
      return {
        phase: 'today',
        diffDays: 0,
        text: '✈️ 今日出發',
        badgeClass: 'bg-forest-sage text-white shadow-xs',
      };
    }

    if (diffToEnd >= 0) {
      const currentDayNum = Math.abs(diffToStart) + 1;
      return {
        phase: 'ongoing',
        diffDays: 0,
        currentDayNum,
        text: `🌿 旅行進行中（第 ${currentDayNum} 天）`,
        badgeClass: 'bg-forest-sage text-white shadow-xs',
      };
    }

    const returnedDays = Math.abs(diffToEnd);
    return {
      phase: 'returned',
      diffDays: -returnedDays,
      returnedDays,
      text: `🏡 已返程 ${returnedDays} 天`,
      badgeClass: 'bg-cream-200 text-ink-muted',
    };
  }

  function renderCountdownBadge() {
    const badgeEl = document.getElementById('trip-countdown-badge');
    if (!badgeEl || !app()) return;
    const trip = app().getState();
    const state = getCountdownState(trip);
    badgeEl.textContent = state.text;
    badgeEl.className = `inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${state.badgeClass}`;
  }

  // ==================== IN-APP REMINDER BANNER ====================
  function renderInAppBanners() {
    const container = document.getElementById('inapp-reminder-banner');
    if (!container) return;

    const visible = activeInAppAlerts.filter((a) => !dismissedAlertIds.has(a.id));
    if (visible.length === 0) {
      container.classList.add('hidden');
      container.innerHTML = '';
      return;
    }

    const isReadOnly = Boolean(window.TravelCloudSync?.isReadOnlyShareMode?.());
    container.classList.remove('hidden');
    container.innerHTML = visible
      .map((alert) => {
        const toneClasses =
          alert.tone === 'urgent'
            ? 'bg-forest-rose-soft/85 border-forest-rose/35 text-ink'
            : alert.tone === 'packing'
            ? 'bg-forest-ochre-soft/85 border-forest-ochre/35 text-ink'
            : 'bg-forest-sage-soft/85 border-forest-sage/35 text-ink';

        const dayAttr = Number.isInteger(alert.actionDay) ? ` data-reminder-day="${alert.actionDay}"` : '';
        const markBookedHtml =
          alert.markBookedSpotId && !isReadOnly
            ? `<button type="button" data-reminder-mark-booked="${app().escapeHtml(alert.markBookedSpotId)}" class="px-2.5 py-1 rounded-xl bg-white/90 hover:bg-white border border-forest-sage/40 text-forest-sage-dark font-medium transition-colors whitespace-nowrap">✓ 標記已預訂</button>`
            : alert.markBookedVoucherId && !isReadOnly
              ? `<button type="button" data-reminder-mark-voucher-booked="${app().escapeHtml(alert.markBookedVoucherId)}" class="px-2.5 py-1 rounded-xl bg-white/90 hover:bg-white border border-forest-sage/40 text-forest-sage-dark font-medium transition-colors whitespace-nowrap">✓ 標記已預訂</button>`
              : '';

        return `
          <div class="rounded-2xl border px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs ${toneClasses}">
            <div class="flex items-start gap-2.5 min-w-0 flex-1">
              <span class="text-base shrink-0 leading-none mt-0.5">${alert.icon || '🔔'}</span>
              <div class="min-w-0 space-y-0.5">
                <div class="font-semibold text-ink break-words">${app().escapeHtml(alert.title)}</div>
                <div class="text-ink-muted leading-relaxed break-words">${app().escapeHtml(alert.body)}</div>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-end gap-1.5 shrink-0 sm:ml-auto">
              ${markBookedHtml}
              ${
                alert.actionLabel && alert.actionTab
                  ? `<button type="button" data-reminder-jump="${app().escapeHtml(alert.actionTab)}"${dayAttr} class="px-3 py-1 rounded-xl bg-forest-sage hover:bg-forest-sage-dark text-white font-medium transition-colors whitespace-nowrap">${app().escapeHtml(alert.actionLabel)}</button>`
                  : ''
              }
              <button
                type="button"
                data-dismiss-reminder="${app().escapeHtml(alert.id)}"
                aria-label="關閉此提醒"
                class="px-2 py-1 rounded-lg text-ink-muted hover:text-ink hover:bg-cream-200/80 transition-colors"
              >
                ✕
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function upsertInAppAlert(alert) {
    const idx = activeInAppAlerts.findIndex((a) => a.id === alert.id);
    if (idx !== -1) {
      activeInAppAlerts[idx] = alert;
    } else {
      activeInAppAlerts.push(alert);
    }
    renderInAppBanners();
  }

  // ==================== REMINDER EVALUATION & SCHEDULING ====================
  function clearScheduledTimers() {
    for (const tid of scheduledTimers) {
      clearTimeout(tid);
    }
    scheduledTimers = [];
  }

  function formatMinutesBeforeLabel(mins) {
    const m = Number(mins) || 180;
    if (m >= 1440) return `${Math.round(m / 1440)} 天`;
    if (m >= 60) return `${Math.round(m / 60)} 小時`;
    return `${m} 分鐘`;
  }

  function markNotified(trip, key) {
    const rem = ensureTripReminders(trip);
    if (!rem.notifiedKeys.includes(key)) {
      rem.notifiedKeys.push(key);
      // 限制去重紀錄上限，避免無限增長
      if (rem.notifiedKeys.length > 60) {
        rem.notifiedKeys = rem.notifiedKeys.slice(-60);
      }
      app().saveState();
    }
  }

  function parseVoucherDepartTimestamp(voucher) {
    if (!voucher?.date) return null;
    const parts = String(voucher.date).split('-').map(Number);
    if (parts.length !== 3) return null;
    const timeParts = String(voucher.startTime || '09:00').split(':').map(Number);
    const hh = Number.isFinite(timeParts[0]) ? timeParts[0] : 9;
    const mm = Number.isFinite(timeParts[1]) ? timeParts[1] : 0;
    return new Date(parts[0], parts[1] - 1, parts[2], hh, mm, 0).getTime();
  }

  function fireCheckinReminder(trip, voucher, isCatchUp = false) {
    const rem = ensureTripReminders(trip);
    const notifyKey = `vch_${voucher.id}_${voucher.date}_${voucher.startTime || '09:00'}_${voucher.reminderMinutesBefore || 180}`;
    const isFlight = voucher.type === 'flight';
    const icon = isFlight ? '✈️' : '🚂';
    const route = [voucher.origin, voucher.destination].filter(Boolean).join(' ➔ ');
    const titleText = `${icon} ${isFlight ? '值機與登機提醒' : '高鐵／火車乘車提醒'}${isCatchUp ? '（補提醒）' : ''}`;
    const codeStr = voucher.codeNumber ? `${voucher.codeNumber} ` : '';
    const refStr = voucher.bookingRef ? `・訂位代號 ${voucher.bookingRef}` : '';
    const bodyText = `${codeStr}${route} 將於 ${voucher.date} ${voucher.startTime || ''} 出發${refStr}，請提前準備證件與電子票券！`;

    upsertInAppAlert({
      id: notifyKey,
      icon,
      title: titleText,
      body: bodyText,
      actionLabel: '查看憑證夾 →',
      actionTab: 'vouchers',
      tone: 'urgent',
    });

    if (!rem.notifiedKeys.includes(notifyKey)) {
      markNotified(trip, notifyKey);
    }
  }

  function evaluateReminders() {
    if (!app()) return;
    clearScheduledTimers();
    activeInAppAlerts = [];

    const trip = app().getState();
    const rem = ensureTripReminders(trip);
    const countdown = getCountdownState(trip);
    const nowMs = Date.now();

    // 1. 行李清單臨行提醒（出發前一天起至出發當日）
    const isPreTripWindow =
      countdown.phase === 'today' || (countdown.phase === 'upcoming' && countdown.diffDays <= 1);
    const uncheckedPacking = (trip.packing || []).filter((item) => !item.checked);

    if (isPreTripWindow && uncheckedPacking.length > 0) {
      const sampleNames = uncheckedPacking
        .slice(0, 3)
        .map((i) => i.name)
        .join('、');
      const moreSuffix = uncheckedPacking.length > 3 ? '…等' : '';
      upsertInAppAlert({
        id: `packing_pretrip_${trip.id}_${trip.startDate}`,
        icon: '🧳',
        title: `臨行行李提醒：還有 ${uncheckedPacking.length} 件行李未準備`,
        body: `尚待打包：${sampleNames}${moreSuffix}。建議於出發前再次核對證件與隨身物品。`,
        actionLabel: '前往檢查行李 →',
        actionTab: 'packing',
        tone: 'packing',
      });
    }

    // 2. 出發前一天（或當日補提醒）主動通知
    if (rem.departEveEnabled && isPreTripWindow) {
      const eveKey = `depart_eve_${trip.id}_${trip.startDate}`;
      const dayLabel = countdown.phase === 'today' ? '今天就要出發囉' : '明天就要出發囉';
      const packingHint =
        uncheckedPacking.length > 0
          ? `提醒您還有 ${uncheckedPacking.length} 件行李尚未勾選完成。`
          : '您的行李已全部準備完成，祝旅途愉快！';
      const titleText = `🎒「${trip.title || '我的旅程'}」${dayLabel}！`;

      if (countdown.phase === 'upcoming' && countdown.diffDays === 1) {
        upsertInAppAlert({
          id: eveKey,
          icon: '🎒',
          title: titleText,
          body: packingHint,
          actionLabel: uncheckedPacking.length > 0 ? '檢查行李 →' : '查看行程 →',
          actionTab: uncheckedPacking.length > 0 ? 'packing' : 'itinerary',
          tone: 'info',
        });
      }

      if (!rem.notifiedKeys.includes(eveKey)) {
        markNotified(trip, eveKey);
      }
    }

    // 3. 憑證夾交通票券「提前值機／乘車提醒」排程與補提醒（支援單程票與來回票去／回程獨立計算）
    if (rem.checkinEnabled && Array.isArray(trip.vouchers)) {
      const scheduleLeg = (legVoucher) => {
        if (!legVoucher?.reminderEnabled) return;
        const departMs = parseVoucherDepartTimestamp(legVoucher);
        if (!departMs) return;

        const minsBefore = Number(legVoucher.reminderMinutesBefore) || 180;
        const triggerMs = departMs - minsBefore * 60 * 1000;
        const catchUpDeadlineMs = departMs + 2 * 3600 * 1000; // 出發後 2 小時內仍可補提醒

        if (nowMs >= triggerMs && nowMs <= catchUpDeadlineMs) {
          const isCatchUp = nowMs - triggerMs > 2 * 60 * 1000;
          fireCheckinReminder(trip, legVoucher, isCatchUp);
        } else if (triggerMs > nowMs && triggerMs - nowMs <= 24 * 3600 * 1000) {
          const delay = Math.max(1000, triggerMs - nowMs);
          const tid = setTimeout(() => {
            fireCheckinReminder(trip, legVoucher, false);
          }, delay);
          scheduledTimers.push(tid);
        }
      };

      // 3b. Pass 周遊券到期前 2 小時提醒（若有尚未兌換項目）
      for (const voucher of trip.vouchers) {
        if (voucher.type !== 'pass' || !voucher.date) continue;
        const startTime = voucher.startTime || '09:00';
        const hours = Math.max(1, Number(voucher.passHours) || 48);
        const startMs = Date.parse(`${voucher.date}T${startTime}:00`);
        if (!Number.isFinite(startMs)) continue;
        const expiryMs = startMs + hours * 3600 * 1000;
        const remainingMs = expiryMs - nowMs;
        const unusedCount = Array.isArray(voucher.passItems) ? voucher.passItems.filter((i) => !i.used).length : 0;
        if (remainingMs > 0 && remainingMs <= 2 * 3600 * 1000 && unusedCount > 0) {
          const minsLeft = Math.max(1, Math.round(remainingMs / 60000));
          upsertInAppAlert({
            id: `pass_exp_${voucher.id}`,
            icon: '🎫',
            title: `「${voucher.passTitle || '周遊券'}」將於 ${minsLeft} 分鐘後到期`,
            body: `尚有 ${unusedCount} 項體驗尚未兌換，記得於期限前完成換票。`,
            actionLabel: '查看憑證 →',
            actionTab: 'vouchers',
            tone: 'urgent',
          });
        }
      }

      for (const voucher of trip.vouchers) {
        if (voucher.type !== 'flight' && voucher.type !== 'train') continue;
        scheduleLeg(voucher);
        if (voucher.tripMode === 'roundtrip' && voucher.returnLeg?.date && voucher.returnLeg?.reminderEnabled) {
          scheduleLeg({
            id: `${voucher.id}_return`,
            type: voucher.type,
            origin: voucher.returnLeg.origin || voucher.destination,
            destination: voucher.returnLeg.destination || voucher.origin,
            codeNumber: voucher.returnLeg.codeNumber || '',
            date: voucher.returnLeg.date,
            startTime: voucher.returnLeg.startTime || '09:00',
            bookingRef: voucher.bookingRef || '',
            reminderEnabled: true,
            reminderMinutesBefore: voucher.returnLeg.reminderMinutesBefore || 180,
          });
        }
      }
    }

    // 4. 景點「提前 X 天預約開搶提醒」（開放前 2 天～已開放但未標記已預訂）
    if (rem.advanceBookingEnabled !== false && Array.isArray(trip.itinerary)) {
      const todayMidnight = getTodayMidnight();
      const dueSpots = [];
      for (const spot of trip.itinerary) {
        const st = computeSpotAdvanceBookingState(trip, spot, todayMidnight);
        if (!st || st.diffToOpen > 2) continue;
        dueSpots.push(st);
      }
      dueSpots.sort((a, b) => a.diffToOpen - b.diffToOpen || a.dayNum - b.dayNum);

      for (const st of dueSpots) {
        const timeText = st.bookingOpenTime ? ` ${st.bookingOpenTime}` : '';
        const isUrgent = st.diffToOpen <= 0;
        const icon = st.diffToOpen === 0 ? '🔥' : st.diffToOpen < 0 ? '⚠️' : '⏰';
        const title =
          st.diffToOpen === 0
            ? `今日開放預約：「${st.spot.name || '景點'}」（Day ${st.dayNum}・${st.visitLabel}）`
            : st.diffToOpen < 0
              ? `已開放預約 ${Math.abs(st.diffToOpen)} 天（待預訂）：「${st.spot.name || '景點'}」（Day ${st.dayNum}）`
              : `${st.diffToOpen === 1 ? '明日' : `${st.diffToOpen} 天後`}開放預約：「${st.spot.name || '景點'}」（Day ${st.dayNum}・${st.visitLabel}）`;
        const body = isUrgent
          ? `開放預約日：${st.openLabel}${timeText}（需提前 ${st.advanceBookingDays} 天）。完成後可點擊「標記已預訂」關閉提醒。`
          : `將於 ${st.openLabel}${timeText} 開放預約（需提前 ${st.advanceBookingDays} 天），建議先備妥預約平台與證件資料。`;

        upsertInAppAlert({
          id: `adv_book_${trip.id}_${st.spot.id}`,
          icon,
          title,
          body,
          actionLabel: `前往 Day ${st.dayNum} →`,
          actionTab: 'itinerary',
          actionDay: st.dayNum,
          markBookedSpotId: isUrgent ? st.spot.id : '',
          tone: isUrgent ? 'urgent' : 'packing',
        });
      }
    }

    // 5. 憑證夾「酒店／租車免費取消截止日」與「門票提前預約」頁內提醒（P3）
    if (Array.isArray(trip.vouchers)) {
      const todayMidnight = getTodayMidnight();
      for (const v of trip.vouchers) {
        if (!v || typeof v !== 'object') continue;
        // 5a. 酒店／租車免費取消截止日（截止前 0–2 天提醒確認）
        if ((v.type === 'hotel' || v.type === 'car') && v.freeCancelDate) {
          const cancelD = parseLocalMidnight(v.freeCancelDate);
          const checkInD = parseLocalMidnight(v.date);
          if (cancelD) {
            const diffToCancel = Math.round((cancelD.getTime() - todayMidnight.getTime()) / 86400000);
            const checkInPassed = checkInD && Math.round((checkInD.getTime() - todayMidnight.getTime()) / 86400000) < 0;
            if (!checkInPassed && diffToCancel >= 0 && diffToCancel <= 2) {
              const label = v.type === 'hotel' ? v.hotelName || '酒店住宿' : [v.carCompany, v.carModel].filter(Boolean).join(' ') || '自駕租車';
              const cancelLabel = `${cancelD.getMonth() + 1}/${cancelD.getDate()}`;
              const isToday = diffToCancel === 0;
              upsertInAppAlert({
                id: `vch_cancel_${trip.id}_${v.id}`,
                icon: isToday ? '🛡️' : '📅',
                title: isToday
                  ? `今日免費取消截止：「${label}」（${cancelLabel}）`
                  : `${diffToCancel === 1 ? '明日' : `${diffToCancel} 天後`}免費取消截止：「${label}」（${cancelLabel}）`,
                body: `請確認是否保留此筆${v.type === 'hotel' ? '訂房' : '租車'}，以免超過免費取消期限產生取消費用。`,
                actionLabel: '查看憑證夾 →',
                actionTab: 'vouchers',
                tone: isToday ? 'urgent' : 'packing',
              });
            }
          }
        }

        // 5b. 門票憑證「提前 X 天預約開搶提醒」
        if (
          rem.advanceBookingEnabled !== false &&
          v.type === 'ticket' &&
          v.bookingStatus !== 'booked_paid' &&
          v.bookingStatus !== 'booked_onsite'
        ) {
          const advDays = parseInt(v.advanceBookingDays, 10);
          const visitD = parseLocalMidnight(v.date);
          if (Number.isInteger(advDays) && advDays > 0 && visitD) {
            const diffToVisit = Math.round((visitD.getTime() - todayMidnight.getTime()) / 86400000);
            if (diffToVisit >= 0) {
              const openD = new Date(visitD.getFullYear(), visitD.getMonth(), visitD.getDate() - advDays);
              const diffToOpen = Math.round((openD.getTime() - todayMidnight.getTime()) / 86400000);
              if (diffToOpen <= 2) {
                const openLabel = `${openD.getMonth() + 1}/${openD.getDate()}`;
                const visitLabel = `${visitD.getMonth() + 1}/${visitD.getDate()}`;
                const openTime = typeof v.bookingOpenTime === 'string' && /^\d{2}:\d{2}$/.test(v.bookingOpenTime.trim()) ? v.bookingOpenTime.trim() : '';
                const timeText = openTime ? ` ${openTime}` : '';
                const isUrgent = diffToOpen <= 0;
                upsertInAppAlert({
                  id: `vch_adv_book_${trip.id}_${v.id}`,
                  icon: diffToOpen === 0 ? '🔥' : diffToOpen < 0 ? '⚠️' : '⏰',
                  title:
                    diffToOpen === 0
                      ? `門票今日開放預約：「${v.ticketTitle || '門票'}」（${visitLabel}）`
                      : diffToOpen < 0
                        ? `門票已開放預約 ${Math.abs(diffToOpen)} 天（待預訂）：「${v.ticketTitle || '門票'}」`
                        : `門票${diffToOpen === 1 ? '明日' : `${diffToOpen} 天後`}開放預約：「${v.ticketTitle || '門票'}」（${visitLabel}）`,
                  body: `開放預約日：${openLabel}${timeText}（提前 ${advDays} 天）。完成後可點擊「標記已預訂」關閉提醒。`,
                  actionLabel: '查看憑證夾 →',
                  actionTab: 'vouchers',
                  markBookedVoucherId: isUrgent ? v.id : '',
                  tone: isUrgent ? 'urgent' : 'packing',
                });
              }
            }
          }
        }
      }
    }

    renderInAppBanners();
  }

  function refresh() {
    renderCountdownBadge();
    evaluateReminders();
  }

  // ==================== REMINDER SETTINGS MODAL ====================
  function openReminderModal() {
    const modal = document.getElementById('reminder-settings-modal');
    if (!modal || !app()) return;

    const trip = app().getState();
    const rem = ensureTripReminders(trip);
    const eveToggle = document.getElementById('toggle-reminder-depart-eve');
    const checkinToggle = document.getElementById('toggle-reminder-checkin');
    const advBookingToggle = document.getElementById('toggle-reminder-advance-booking');

    if (eveToggle) eveToggle.checked = Boolean(rem.departEveEnabled);
    if (checkinToggle) checkinToggle.checked = Boolean(rem.checkinEnabled);
    if (advBookingToggle) advBookingToggle.checked = rem.advanceBookingEnabled !== false;

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeReminderModal() {
    const modal = document.getElementById('reminder-settings-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    document.getElementById('btn-open-reminder-settings')?.addEventListener('click', openReminderModal);
    document.getElementById('btn-close-reminder-modal')?.addEventListener('click', closeReminderModal);
    document.getElementById('btn-done-reminder-modal')?.addEventListener('click', closeReminderModal);

    // Per-trip reminder switches
    document.getElementById('toggle-reminder-depart-eve')?.addEventListener('change', (e) => {
      const trip = app().getState();
      const rem = ensureTripReminders(trip);
      rem.departEveEnabled = Boolean(e.target.checked);
      app().saveState();
      evaluateReminders();
    });

    document.getElementById('toggle-reminder-checkin')?.addEventListener('change', (e) => {
      const trip = app().getState();
      const rem = ensureTripReminders(trip);
      rem.checkinEnabled = Boolean(e.target.checked);
      app().saveState();
      evaluateReminders();
    });

    document.getElementById('toggle-reminder-advance-booking')?.addEventListener('change', (e) => {
      const trip = app().getState();
      const rem = ensureTripReminders(trip);
      rem.advanceBookingEnabled = Boolean(e.target.checked);
      app().saveState();
      app().renderAll();
    });

    // In-app banner actions (mark booked, jump to tab/day, or dismiss)
    document.getElementById('inapp-reminder-banner')?.addEventListener('click', (e) => {
      const markVoucherBtn = e.target.closest('[data-reminder-mark-voucher-booked]');
      if (markVoucherBtn) {
        if (window.TravelCloudSync?.isReadOnlyShareMode?.()) return;
        const vchId = markVoucherBtn.dataset.reminderMarkVoucherBooked;
        const trip = app().getState();
        const target = Array.isArray(trip?.vouchers) ? trip.vouchers.find((v) => v.id === vchId) : null;
        if (target) {
          target.bookingStatus = 'booked_onsite';
          app().saveState();
          app().renderAll();
          app().showToast?.(`已將門票「${target.ticketTitle || '憑證'}」標記為已預訂`, 'success');
        }
        return;
      }

      const markBtn = e.target.closest('[data-reminder-mark-booked]');
      if (markBtn) {
        if (window.TravelCloudSync?.isReadOnlyShareMode?.()) return;
        const spotId = markBtn.dataset.reminderMarkBooked;
        const trip = app().getState();
        const target = Array.isArray(trip?.itinerary) ? trip.itinerary.find((s) => s.id === spotId) : null;
        if (target) {
          target.bookingStatus = 'booked_onsite';
          app().saveState();
          app().renderAll();
          app().showToast?.(`已將「${target.name || '景點'}」標記為已預訂`, 'success');
        }
        return;
      }

      const jumpBtn = e.target.closest('[data-reminder-jump]');
      if (jumpBtn) {
        const targetTab = jumpBtn.dataset.reminderJump;
        const targetDay = parseInt(jumpBtn.dataset.reminderDay || '', 10);
        if (Number.isInteger(targetDay) && targetDay >= 1 && typeof app().setActiveDay === 'function') {
          app().setActiveDay(targetDay);
        }
        if (typeof app().switchSubTab === 'function') {
          app().switchSubTab(targetTab);
        }
        return;
      }

      const dismissBtn = e.target.closest('[data-dismiss-reminder]');
      if (dismissBtn) {
        dismissedAlertIds.add(dismissBtn.dataset.dismissReminder);
        renderInAppBanners();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const modal = document.getElementById('reminder-settings-modal');
      if (modal && !modal.classList.contains('hidden')) closeReminderModal();
    });

    // Re-evaluate countdown & catch-up reminders when returning to tab
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    });
  }

  function resetForTrip() {
    dismissedAlertIds.clear();
  }

  function init() {
    bindEvents();
    refresh();
    if (!calibrationIntervalId) {
      calibrationIntervalId = setInterval(() => {
        if (document.visibilityState === 'visible') {
          evaluateReminders();
        }
      }, CALIBRATION_INTERVAL_MS);
    }
  }

  window.TravelReminders = {
    refresh,
    resetForTrip,
    formatMinutesBeforeLabel,
    getCountdownState,
    computeSpotAdvanceBookingState,
  };

  document.addEventListener('DOMContentLoaded', init);
})();