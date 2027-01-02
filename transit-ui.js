(() => {
  'use strict';

  /**
   * transit-ui.js — 交通站點與中轉彈窗模組（window.TravelTransit）
   * 負責上下車站／多站中轉編輯彈窗、即時轉乘路線預覽、儲存順推及車資帶入記帳。
   */

  const app = () => window.TravelApp;

  function collectTransitTransfersFromDom() {
    const rows = Array.from(document.querySelectorAll('#transit-transfers-list [data-transfer-row]'));
    return rows.map((row) => ({
      station: row.querySelector('[data-transfer-station]')?.value?.trim() || '',
      line: row.querySelector('[data-transfer-line]')?.value?.trim() || '',
    }));
  }

  function updateTransitLegPreview() {
    const previewEl = document.getElementById('transit-leg-preview');
    if (!previewEl) return;
    const a = app();
    const draft = a.normalizeTransitLeg({
      boardStation: document.getElementById('transit-board-station')?.value || '',
      boardLine: document.getElementById('transit-board-line')?.value || '',
      transfers: collectTransitTransfersFromDom(),
      alightStation: document.getElementById('transit-alight-station')?.value || '',
      minutes: document.getElementById('transit-leg-minutes')?.value || '',
      walkBeforeMinutes: document.getElementById('transit-walk-before')?.value || '',
      walkAfterMinutes: document.getElementById('transit-walk-after')?.value || '',
      memo: document.getElementById('transit-leg-memo')?.value || '',
      hasElevator: Boolean(document.getElementById('transit-leg-has-elevator')?.checked),
      fare: document.getElementById('transit-leg-fare')?.value || '',
    });
    previewEl.textContent = draft
      ? a.formatTransitLegSummary(draft, { compact: false, includeMinutes: true })
      : '🚇 填寫上車站與下車站後，將自動組成轉乘路線條';
  }

  function renderTransitTransferRows(transfers = []) {
    const listEl = document.getElementById('transit-transfers-list');
    if (!listEl) return;
    const a = app();
    if (!Array.isArray(transfers) || transfers.length === 0) {
      listEl.innerHTML =
        '<div class="text-[11px] text-ink-light px-3 py-2 rounded-xl bg-cream-100/70 border border-dashed border-cream-300">目前為「直達」（0 站中轉），如需轉車請點右上角「+ 新增中轉站」</div>';
      updateTransitLegPreview();
      return;
    }
    listEl.innerHTML = transfers
      .map(
        (tr, idx) => `
          <div data-transfer-row class="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
            <span class="text-[11px] text-ink-muted w-5 text-center shrink-0">${idx + 1}.</span>
            <input
              type="text"
              data-transfer-station
              value="${a.escapeHtml(tr.station || '')}"
              placeholder="中轉站（如：表參道）"
              class="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-xl bg-white border border-cream-300 text-xs text-ink placeholder:text-ink-light focus:outline-none focus:border-forest-sage"
            />
            <input
              type="text"
              data-transfer-line
              value="${a.escapeHtml(tr.line || '')}"
              placeholder="換乘路線（選填）"
              class="w-full sm:w-32 px-2.5 py-1.5 rounded-xl bg-white border border-cream-300 text-xs text-ink placeholder:text-ink-light focus:outline-none focus:border-forest-sage"
            />
            <button
              type="button"
              data-remove-transfer-row="${idx}"
              class="w-8 h-8 rounded-lg text-ink-light hover:text-forest-rose-dark hover:bg-forest-rose-soft/70 transition-colors shrink-0"
              title="移除此中轉站"
            >✕</button>
          </div>
        `
      )
      .join('');
    updateTransitLegPreview();
  }

  function openTransitLegModal(spotId) {
    const a = app();
    const trip = a.getState();
    const daySpots = a.getSortedDaySpots(a.getActiveDay(), trip);
    const idx = daySpots.findIndex((s) => s.id === spotId);
    const target = idx >= 0 ? daySpots[idx] : (trip.itinerary || []).find((s) => s.id === spotId);
    if (!target) return;
    const nextSpot = idx >= 0 && idx < daySpots.length - 1 ? daySpots[idx + 1] : null;

    const modal = document.getElementById('transit-leg-modal');
    if (!modal) return;

    document.getElementById('transit-leg-spot-id').value = target.id;
    const subtitleEl = document.getElementById('transit-leg-modal-subtitle');
    if (subtitleEl) {
      subtitleEl.textContent = nextSpot
        ? `${target.name} ➔ ${nextSpot.name}`
        : `${target.name}（出發站點設定）`;
    }

    const existing = a.normalizeTransitLeg(target.transitLeg);
    document.getElementById('transit-board-station').value = existing?.boardStation || '';
    document.getElementById('transit-board-line').value = existing?.boardLine || '';
    document.getElementById('transit-alight-station').value = existing?.alightStation || '';
    document.getElementById('transit-leg-minutes').value = existing?.minutes || '';
    document.getElementById('transit-walk-before').value = existing?.walkBeforeMinutes || '';
    document.getElementById('transit-walk-after').value = existing?.walkAfterMinutes || '';
    const memoEl = document.getElementById('transit-leg-memo');
    const elevEl = document.getElementById('transit-leg-has-elevator');
    const fareEl = document.getElementById('transit-leg-fare');
    if (memoEl) memoEl.value = existing?.memo || '';
    if (elevEl) elevEl.checked = Boolean(existing?.hasElevator);
    if (fareEl) fareEl.value = existing?.fare || '';
    document.getElementById('btn-transit-to-expense')?.classList.toggle('hidden', !(existing?.fare > 0));
    renderTransitTransferRows(existing?.transfers || []);

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.matchMedia?.('(pointer: fine)')?.matches && window.innerWidth >= 768) {
      document.getElementById('transit-board-station')?.focus();
    }
  }

  function closeTransitLegModal() {
    const modal = document.getElementById('transit-leg-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  let eventsBound = false;

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    document.getElementById('btn-close-transit-leg-modal')?.addEventListener('click', closeTransitLegModal);
    document.getElementById('btn-cancel-transit-leg')?.addEventListener('click', closeTransitLegModal);

    document.getElementById('btn-add-transit-transfer')?.addEventListener('click', () => {
      const current = collectTransitTransfersFromDom();
      current.push({ station: '', line: '' });
      renderTransitTransferRows(current);
      const inputs = document.querySelectorAll('#transit-transfers-list [data-transfer-station]');
      inputs[inputs.length - 1]?.focus();
    });

    document.getElementById('transit-transfers-list')?.addEventListener('click', (e) => {
      const rmBtn = e.target.closest('[data-remove-transfer-row]');
      if (!rmBtn) return;
      const rmIdx = Number(rmBtn.dataset.removeTransferRow);
      const current = collectTransitTransfersFromDom();
      if (Number.isFinite(rmIdx) && rmIdx >= 0 && rmIdx < current.length) {
        current.splice(rmIdx, 1);
        renderTransitTransferRows(current);
      }
    });

    document.getElementById('transit-leg-form')?.addEventListener('input', updateTransitLegPreview);

    document.getElementById('btn-clear-transit-leg')?.addEventListener('click', () => {
      const a = app();
      const spotId = document.getElementById('transit-leg-spot-id')?.value;
      const trip = a.getState();
      const target = (trip.itinerary || []).find((s) => s.id === spotId);
      if (target) {
        delete target.transitLeg;
        a.saveState();
        a.renderItinerary();
        window.TravelMapUI?.refreshTimelineLegs?.({ cascadeTimeline: false });
        window.TravelMapUI?.renderMapSpotOrderList?.();
        window.TravelJournal?.render?.();
        a.showToast('已清除此段上下車站與中轉站設定', 'info');
      }
      closeTransitLegModal();
    });

    document.getElementById('transit-leg-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const a = app();
      const spotId = document.getElementById('transit-leg-spot-id')?.value;
      const trip = a.getState();
      const target = (trip.itinerary || []).find((s) => s.id === spotId);
      if (!target) {
        closeTransitLegModal();
        return;
      }

      const normalized = a.normalizeTransitLeg({
        boardStation: document.getElementById('transit-board-station')?.value || '',
        boardLine: document.getElementById('transit-board-line')?.value || '',
        transfers: collectTransitTransfersFromDom(),
        alightStation: document.getElementById('transit-alight-station')?.value || '',
        minutes: document.getElementById('transit-leg-minutes')?.value || '',
        walkBeforeMinutes: document.getElementById('transit-walk-before')?.value || '',
        walkAfterMinutes: document.getElementById('transit-walk-after')?.value || '',
        memo: document.getElementById('transit-leg-memo')?.value || '',
        hasElevator: Boolean(document.getElementById('transit-leg-has-elevator')?.checked),
        fare: document.getElementById('transit-leg-fare')?.value || '',
      });

      if (normalized) {
        target.transitLeg = normalized;
        target.legTransportMode = 'transit';
        if (typeof a.getSortedDaySpots === 'function' && typeof a.buildLegModeLock === 'function') {
          const daySpots = a.getSortedDaySpots(Number(target.day) || 1, trip).filter((s) => !s.isPlanB);
          const idx = daySpots.findIndex((s) => s.id === target.id);
          const nextSpot = idx >= 0 && idx + 1 < daySpots.length ? daySpots[idx + 1] : null;
          if (nextSpot) {
            const lock = a.buildLegModeLock(target, nextSpot, 'transit');
            if (lock) target.legModeLock = lock;
          }
        }
      } else {
        delete target.transitLeg;
      }

      a.saveState();
      closeTransitLegModal();
      a.renderItinerary();

      const resolvedLegs =
        typeof window.TravelMapUI?.refreshTimelineLegs === 'function'
          ? await window.TravelMapUI.refreshTimelineLegs({
              allowHeadless: true,
              cascadeTimeline: false,
            })
          : null;

      const walkTotal = a.getTransitLegWalkMinutes(normalized);
      if (normalized?.minutes) {
        const totalMins = normalized.minutes + walkTotal;
        const modeLabel =
          walkTotal > 0
            ? `🚇 地鐵＋步行（共 ${totalMins} 分鐘）`
            : `🚇 地鐵站點（約 ${totalMins} 分鐘）`;
        a.showToast(`已更新為「${modeLabel}」`, 'success', {
          actionLabel: '順延後續時間',
          durationMs: 7000,
          onAction: () => {
            a.recalculateActiveDayWithLegs(resolvedLegs || null, {
              cascadeFromSpotId: spotId,
              changedModeLabel: modeLabel,
              fromUserCascade: true,
            });
          },
        });
      } else if (walkTotal > 0) {
        const modeLabel = `🚇 公交＋自訂步行 ${walkTotal} 分鐘`;
        a.showToast(`已更新為「${modeLabel}」`, 'success', {
          actionLabel: '順延後續時間',
          durationMs: 7000,
          onAction: () => {
            a.recalculateActiveDayWithLegs(resolvedLegs || null, {
              cascadeFromSpotId: spotId,
              changedModeLabel: modeLabel,
              fromUserCascade: true,
            });
          },
        });
      } else {
        a.showToast(normalized ? '已更新上下車站與中轉站' : '已清除站點設定', 'success');
      }

      window.TravelMapUI?.renderMapSpotOrderList?.();
      window.TravelJournal?.render?.();
    });

    // Transit Fare -> Bring to Expense
    document.getElementById('transit-leg-fare')?.addEventListener('input', (e) => {
      const val = Number(e.target.value) || 0;
      document.getElementById('btn-transit-to-expense')?.classList.toggle('hidden', val <= 0);
    });

    document.getElementById('btn-transit-to-expense')?.addEventListener('click', () => {
      const a = app();
      const fare = Number(document.getElementById('transit-leg-fare')?.value) || 0;
      if (fare <= 0) return;
      const trip = a.getState();
      const travelers = a.normalizeTripTravelers(trip);
      const board = document.getElementById('transit-board-station')?.value.trim();
      const alight = document.getElementById('transit-alight-station')?.value.trim();
      const titleText =
        board && alight
          ? `交通：${board} ➔ ${alight}`
          : document.getElementById('transit-leg-modal-subtitle')?.textContent || '交通車資';
      const totalAmt = Math.round(fare * travelers.total * 100) / 100;
      closeTransitLegModal();
      a.switchMainTab('manager');
      a.switchSubTab('expenses');
      const titleEl = document.getElementById('expense-title');
      const amtEl = document.getElementById('expense-amount');
      const catEl = document.getElementById('expense-category');
      const curEl = document.getElementById('expense-currency');
      if (titleEl) titleEl.value = travelers.total > 1 ? `${titleText} (${travelers.total}人)` : titleText;
      if (amtEl) amtEl.value = String(totalAmt);
      if (catEl) catEl.value = '交通移動';
      if (curEl) curEl.value = a.getLocalCurrency();
      window.TravelExpenses?.updateExpenseFormPreview?.();
      document.getElementById('expense-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      a.showToast(`已帶入車資（${totalAmt.toLocaleString()} ${a.getLocalCurrency()}），可直接確認記帳`, 'success');
    });
  }

  window.TravelTransit = {
    openModal: openTransitLegModal,
    closeModal: closeTransitLegModal,
    updatePreview: updateTransitLegPreview,
    bindEvents,
  };
})();
