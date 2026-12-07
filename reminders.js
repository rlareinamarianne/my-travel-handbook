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
    if (!trip) return { departEveEnabled: true, checkinEnabled: true, notifiedKeys: [] };
    if (!trip.reminders || typeof trip.reminders !== 'object') {
      trip.reminders = {
        departEveEnabled: true,
        checkinEnabled: true,
        notifiedKeys: [],
      };
    }
    if (typeof trip.reminders.departEveEnabled !== 'boolean') trip.reminders.departEveEnabled = true;
    if (typeof trip.reminders.checkinEnabled !== 'boolean') trip.reminders.checkinEnabled = true;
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

  // ==================== NOTIFICATION PERMISSION HELPERS ====================
  function getNotificationPermission() {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission || 'default';
  }

  function renderPermissionUi() {
    const badgeEl = document.getElementById('reminder-perm-badge');
    const descEl = document.getElementById('reminder-perm-desc');
    const reqBtn = document.getElementById('btn-request-notification-perm');
    const perm = getNotificationPermission();

    if (perm === 'granted') {
      if (badgeEl) {
        badgeEl.textContent = '✓ 已授權系統通知';
        badgeEl.className = 'text-[11px] px-2.5 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark font-medium';
      }
      if (descEl) {
        descEl.textContent = '已啟用瀏覽器系統通知，到達提醒時間點時將同步彈出系統通知與頁面內提醒橫幅。';
      }
      if (reqBtn) reqBtn.classList.add('hidden');
    } else if (perm === 'denied') {
      if (badgeEl) {
        badgeEl.textContent = '已封鎖（降級頁內提醒）';
        badgeEl.className = 'text-[11px] px-2.5 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark font-medium';
      }
      if (descEl) {
        descEl.textContent = '瀏覽器已封鎖系統通知權限，提醒已自動降級為頁面內橫幅提示（如需改為系統通知，請於瀏覽器網址列左側權限設定手動開啟）。';
      }
      if (reqBtn) reqBtn.classList.add('hidden');
    } else if (perm === 'unsupported') {
      if (badgeEl) {
        badgeEl.textContent = '不支援（降級頁內提醒）';
        badgeEl.className = 'text-[11px] px-2.5 py-0.5 rounded-full bg-cream-200 text-ink-muted font-medium';
      }
      if (descEl) {
        descEl.textContent = '目前瀏覽器環境不支援 Notification API，所有出發與值機提醒將自動改以頁面內橫幅顯示。';
      }
      if (reqBtn) reqBtn.classList.add('hidden');
    } else {
      if (badgeEl) {
        badgeEl.textContent = '尚未授權';
        badgeEl.className = 'text-[11px] px-2.5 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark font-medium';
      }
      if (descEl) {
        descEl.textContent = '點擊下方按鈕授權系統通知；若選擇暫不授權，系統仍會在頁面內以橫幅溫馨提醒。';
      }
      if (reqBtn) reqBtn.classList.remove('hidden');
    }
  }

  async function requestNotificationPermission() {
    if (typeof Notification === 'undefined') {
      app().showToast('目前瀏覽器不支援系統通知，將自動使用頁面內提醒橫幅', 'info');
      renderPermissionUi();
      return 'unsupported';
    }

    try {
      const result = await Notification.requestPermission();
      renderPermissionUi();
      if (result === 'granted') {
        app().showToast('已開啟瀏覽器系統通知！', 'success');
      } else {
        app().showToast('未授權系統通知，將優雅降級為頁面內提醒橫幅', 'info');
      }
      return result;
    } catch (err) {
      console.warn('[TravelReminders] 請求通知權限失敗：', err);
      renderPermissionUi();
      app().showToast('無法請求系統通知權限，將自動改用頁面內提醒', 'info');
      return 'denied';
    }
  }

  function sendSystemNotification(title, body, tag) {
    if (getNotificationPermission() !== 'granted') return false;
    try {
      new Notification(title, {
        body,
        tag: tag || undefined,
      });
      return true;
    } catch (err) {
      console.warn('[TravelReminders] 發送系統通知失敗，已降級頁內顯示：', err);
      return false;
    }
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

    container.classList.remove('hidden');
    container.innerHTML = visible
      .map((alert) => {
        const toneClasses =
          alert.tone === 'urgent'
            ? 'bg-forest-rose-soft/85 border-forest-rose/35 text-ink'
            : alert.tone === 'packing'
            ? 'bg-forest-ochre-soft/85 border-forest-ochre/35 text-ink'
            : 'bg-forest-sage-soft/85 border-forest-sage/35 text-ink';

        return `
          <div class="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs ${toneClasses}">
            <div class="flex items-start gap-2.5 min-w-0 flex-1">
              <span class="text-base shrink-0 leading-none mt-0.5">${alert.icon || '🔔'}</span>
              <div class="min-w-0 space-y-0.5">
                <div class="font-semibold text-ink">${app().escapeHtml(alert.title)}</div>
                <div class="text-ink-muted leading-relaxed">${app().escapeHtml(alert.body)}</div>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0 ml-auto">
              ${
                alert.actionLabel && alert.actionTab
                  ? `<button type="button" data-reminder-jump="${app().escapeHtml(alert.actionTab)}" class="px-3 py-1 rounded-xl bg-forest-sage hover:bg-forest-sage-dark text-white font-medium transition-colors">${app().escapeHtml(alert.actionLabel)}</button>`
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
      sendSystemNotification(titleText, bodyText, notifyKey);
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
        sendSystemNotification(titleText, packingHint, eveKey);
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

    if (eveToggle) eveToggle.checked = Boolean(rem.departEveEnabled);
    if (checkinToggle) checkinToggle.checked = Boolean(rem.checkinEnabled);

    renderPermissionUi();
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
    document.getElementById('reminder-settings-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'reminder-settings-modal') closeReminderModal();
    });

    // User-initiated Notification permission request (never silent)
    document.getElementById('btn-request-notification-perm')?.addEventListener('click', requestNotificationPermission);

    // Send Test Reminder (verifies Notification or graceful in-app fallback)
    document.getElementById('btn-test-reminder-notify')?.addEventListener('click', () => {
      const trip = app().getState();
      const title = `🔔 旅途拾光測試提醒（${trip.title || '我的旅程'}）`;
      const body = '提醒功能運作正常！出發前一天與設定的航班／高鐵值機時間皆會準時通知您。';
      const sentNative = sendSystemNotification(title, body, 'test_reminder');
      const testAlertId = `test_alert_${Date.now()}`;
      upsertInAppAlert({
        id: testAlertId,
        icon: '🔔',
        title,
        body: sentNative ? `${body}（已同時發送瀏覽器系統通知）` : `${body}（目前以頁面內提醒橫幅顯示）`,
        tone: 'info',
      });
      app().showToast(
        sentNative ? '已發送系統通知與頁面內提醒！' : '未授權系統通知，已於頁面內顯示測試提醒橫幅',
        'success'
      );
    });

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

    // In-app banner actions (jump to packing / vouchers or dismiss)
    document.getElementById('inapp-reminder-banner')?.addEventListener('click', (e) => {
      const jumpBtn = e.target.closest('[data-reminder-jump]');
      if (jumpBtn) {
        const targetTab = jumpBtn.dataset.reminderJump;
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
      if (e.key === 'Escape') closeReminderModal();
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
  };

  document.addEventListener('DOMContentLoaded', init);
})();
