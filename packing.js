(() => {
  'use strict';

  /**
   * packing.js — 行李清單與智慧打包生成器模組（window.TravelPacking）
   * 負責行李清單渲染、分類篩選、新增／勾選／刪除，以及依天數與天氣生成打包建議。
   */

  const app = () => window.TravelApp;
  const PACKING_CATEGORIES = ['證件與錢包', '衣物穿搭', '電子產品', '日用盥洗', '其他'];

  let packingPendingOnly = false;

  function renderPackingImportBar(trip) {
    const a = app();
    const bar = document.getElementById('packing-import-trip-bar');
    const sel = document.getElementById('packing-import-trip-select');
    if (!a || !bar || !sel) return;
    const allTrips = a.getStore?.()?.trips || [];
    const candidates = allTrips.filter(
      (t) => t.id !== trip.id && Array.isArray(t.packing) && t.packing.length > 0
    );
    if (candidates.length === 0) {
      bar.classList.add('hidden');
      sel.innerHTML = '';
      return;
    }
    const prevVal = sel.value;
    sel.innerHTML = candidates
      .map(
        (t) =>
          `<option value="${a.escapeHtml(t.id)}">${a.escapeHtml(t.name || '未命名旅程')}（${t.packing.length}項）</option>`
      )
      .join('');
    if (prevVal && candidates.some((t) => t.id === prevVal)) {
      sel.value = prevVal;
    }
    bar.classList.remove('hidden');
  }

  function renderPacking() {
    const a = app();
    if (!a) return;
    const trip = a.getState();
    const uiState = a.getUiState();
    updateSmartPackingContextText();
    renderPackingImportBar(trip);

    const total = trip.packing.length;
    const done = trip.packing.filter((i) => i.checked).length;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);

    document.getElementById('packing-progress-text').textContent = `${pct}%`;
    document.getElementById('packing-count-text').textContent = `${done} / ${total} 項已完成`;
    document.getElementById('packing-progress-bar').style.width = `${pct}%`;

    const pendingBtn = document.getElementById('btn-packing-pending-only');
    if (pendingBtn) {
      pendingBtn.setAttribute('aria-pressed', packingPendingOnly ? 'true' : 'false');
      pendingBtn.className = packingPendingOnly
        ? 'px-2.5 py-1 rounded-full bg-forest-sage text-white border border-forest-sage text-[11px] font-medium transition-colors whitespace-nowrap'
        : 'px-2.5 py-1 rounded-full bg-cream-50 text-ink-muted hover:text-forest-sage-dark border border-cream-300 text-[11px] font-medium transition-colors whitespace-nowrap';
    }

    const encouragement = document.getElementById('packing-encouragement');
    if (total === 0) {
      encouragement.textContent = '建立您的專屬行李清單，出發前不再手忙腳亂';
    } else if (pct === 100) {
      encouragement.textContent = '萬事俱備！帶著好心情準備出發吧 ✦';
    } else if (pct >= 60) {
      encouragement.textContent = '進度很棒，再檢查最後幾樣就大功告成囉';
    } else {
      encouragement.textContent = '逐項確認，讓出發更從容優雅';
    }

    // Filter pills
    const filterOptions = ['全部', ...PACKING_CATEGORIES];
    document.getElementById('packing-filter-pills').innerHTML = filterOptions
      .map((cat) => {
        const active = uiState.packingFilter === cat;
        return `
          <button
            type="button"
            data-packing-filter="${cat}"
            class="px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-forest-sage text-white'
                : 'bg-cream-50 text-ink-muted border border-cream-300 hover:bg-cream-200'
            }"
          >
            ${cat}
          </button>
        `;
      })
      .join('');

    // Group items by category
    const container = document.getElementById('packing-list-container');
    let filtered =
      uiState.packingFilter === '全部'
        ? trip.packing
        : trip.packing.filter((i) => i.category === uiState.packingFilter);

    if (packingPendingOnly) {
      filtered = filtered.filter((i) => !i.checked);
    }

    if (filtered.length === 0) {
      container.className = 'grid grid-cols-1';
      container.innerHTML = `
        <div class="bg-cream-50 rounded-3xl border border-dashed border-cream-300 p-10 text-center text-sm text-ink-muted">
          ${
            packingPendingOnly && total > 0
              ? '太棒了！目前分類下的行李項目已全部打包完成 ✨'
              : '目前此分類沒有行李項目，試著在上方新增一項吧！'
          }
        </div>
      `;
      return;
    }

    const categoriesToShow =
      uiState.packingFilter === '全部'
        ? PACKING_CATEGORIES.filter((cat) => filtered.some((i) => i.category === cat))
        : [uiState.packingFilter];

    container.className = 'grid grid-cols-1 md:grid-cols-2 gap-4';
    container.innerHTML = categoriesToShow
      .map((cat) => {
        const catAllItems = trip.packing.filter((i) => i.category === cat);
        const catDone = catAllItems.filter((i) => i.checked).length;
        // Checked items automatically sink to the bottom within each category
        const items = filtered
          .filter((i) => i.category === cat)
          .slice()
          .sort((x, y) => Number(Boolean(x.checked)) - Number(Boolean(y.checked)));

        return `
          <div class="bg-cream-50 rounded-3xl border border-cream-300/90 shadow-card p-4 sm:p-5 flex flex-col">
            <div class="flex items-center justify-between pb-3 mb-3 border-b border-cream-200">
              <h3 class="font-serif text-base font-semibold text-ink">${a.escapeHtml(cat)}</h3>
              <span class="text-xs px-2.5 py-0.5 rounded-full bg-cream-200 text-ink-muted">
                ${catDone} / ${catAllItems.length}
              </span>
            </div>

            <ul class="space-y-2.5 flex-1">
              ${items
                .map((item) => {
                  const qty = Math.max(1, Math.min(99, Number(item.qty) || 1));
                  const safeId = a.escapeHtml(item.id);
                  return `
                  <li class="flex items-center justify-between gap-2 group py-1">
                    <label class="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        data-toggle-pack="${safeId}"
                        class="forest-checkbox"
                        ${item.checked ? 'checked' : ''}
                      />
                      <span class="text-sm truncate transition-colors ${
                        item.checked ? 'line-through text-ink-light' : 'text-ink'
                      }">
                        ${a.escapeHtml(item.name)}
                      </span>
                    </label>
                    <div class="flex items-center gap-1 shrink-0">
                      <div class="inline-flex items-center rounded-lg bg-cream-100 border border-cream-300/80 overflow-hidden">
                        <button
                          type="button"
                          data-pack-qty-dec="${safeId}"
                          title="減少數量"
                          aria-label="減少數量"
                          ${qty <= 1 ? 'disabled' : ''}
                          class="w-6 h-6 inline-flex items-center justify-center text-xs font-semibold text-ink-muted hover:bg-cream-200 hover:text-ink transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >−</button>
                        <span class="num-display min-w-[20px] text-center text-[11px] font-semibold text-ink px-0.5">${qty}</span>
                        <button
                          type="button"
                          data-pack-qty-inc="${safeId}"
                          title="增加數量"
                          aria-label="增加數量"
                          ${qty >= 99 ? 'disabled' : ''}
                          class="w-6 h-6 inline-flex items-center justify-center text-xs font-semibold text-ink-muted hover:bg-forest-sage-soft hover:text-forest-sage-dark transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >＋</button>
                      </div>
                      <button
                        type="button"
                        data-delete-pack="${safeId}"
                        title="刪除項目"
                        class="p-1 rounded-lg text-ink-light hover:text-forest-rose-dark hover:bg-forest-rose-soft sm:opacity-0 sm:group-hover:opacity-100 transition-all"
                      >
                        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>
                  </li>
                `;
                })
                .join('')}
            </ul>
          </div>
        `;
      })
      .join('');
  }

  // -------------------- SMART PACKING LIST GENERATOR --------------------
  function summarizeTripWeatherForPacking(trip) {
    const totalDays = app().getTripDays();
    const tempsMin = [];
    const tempsMax = [];
    let hasRain = false;
    let hasSnow = false;

    for (let d = 1; d <= totalDays; d++) {
      const w = window.TravelWeather?.getWeatherForDay?.(trip, d);
      if (!w) continue;
      if (Number.isFinite(Number(w.tMin))) tempsMin.push(Number(w.tMin));
      if (Number.isFinite(Number(w.tMax))) tempsMax.push(Number(w.tMax));
      const code = Number(w.code);
      if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) hasRain = true;
      if ((code >= 71 && code <= 77) || code === 85 || code === 86) hasSnow = true;
      if (typeof w.precipProb === 'number' && w.precipProb >= 40) hasRain = true;
    }

    const minTemp = tempsMin.length > 0 ? Math.min(...tempsMin) : null;
    const maxTemp = tempsMax.length > 0 ? Math.max(...tempsMax) : null;
    const tempSwing = minTemp !== null && maxTemp !== null ? maxTemp - minTemp : 0;

    return {
      hasData: minTemp !== null && maxTemp !== null,
      minTemp,
      maxTemp,
      isCold: minTemp !== null && minTemp < 15,
      isHot: maxTemp !== null && maxTemp >= 28,
      isRainy: hasRain || hasSnow,
      isSnowy: hasSnow,
      isLargeSwing: tempSwing >= 10,
    };
  }

  function updateSmartPackingContextText() {
    const ctxEl = document.getElementById('packing-smart-context');
    if (!ctxEl) return;
    const a = app();
    const trip = a.getState();
    const days = a.getTripDays();
    const nights = Math.max(days - 1, 0);
    const dest = [trip.destinationCity, trip.country].filter(Boolean).join(' · ') || '目前旅程';
    const w = summarizeTripWeatherForPacking(trip);

    const weatherDesc = w.hasData
      ? `預計 ${w.minTemp}°C～${w.maxTemp}°C${w.isRainy ? '・有降雨機會' : ''}${w.isCold ? '・偏冷' : w.isHot ? '・炎熱' : ''}`
      : '尚未取得天氣預報（將依天數與地點生成基礎建議）';

    ctxEl.textContent = `依據「${dest}・${days} 天 ${nights} 夜・${weatherDesc}」生成參考清單`;
  }

  function buildSmartPackingSuggestions(trip, options = {}) {
    const a = app();
    const days = a.getTripDays();
    const w = summarizeTripWeatherForPacking(trip);
    const destText = `${trip.destinationCity || ''} ${trip.country || ''} ${trip.title || ''}`;
    const isOutbound = Boolean(trip.country && !/澳門|澳门/.test(trip.country));
    const underwearQty = days > 6 ? 6 : Math.min(days + 1, 7);
    const topQty = days <= 3 ? days : Math.min(Math.max(days - 1, 3), 6);

    const items = [];
    const add = (category, name, qty = 1) => {
      if (!items.some((x) => x.name === name)) {
        items.push({ category, name, qty });
      }
    };

    // 1. 證件與錢包
    const tComp = a.normalizeTripTravelers(trip);
    add('證件與錢包', isOutbound ? '護照／通行證及簽證' : '身份證件', 1);
    if (tComp.students > 0 || tComp.children > 0) {
      add('證件與錢包', '學生證／兒童護照正本（青少年交通卡與優惠購票用）', 1);
    }
    add('證件與錢包', '當地現金與信用卡', 1);
    add('證件與錢包', '旅遊保險與憑證備份', 1);

    // 2. 衣物穿搭（依天數與天氣）
    add('衣物穿搭', '替換上衣', topQty);
    add('衣物穿搭', '下著（長褲／裙裝）', Math.min(Math.max(Math.ceil(days / 2), 2), 4));
    add('衣物穿搭', '內衣褲與襪子', underwearQty);
    add('衣物穿搭', '睡衣', 1);
    add('衣物穿搭', '好走的休閒鞋', 1);

    if (w.isCold) {
      add('衣物穿搭', '保暖外套／羽絨衣', 1);
      add('衣物穿搭', '針織／發熱內搭', Math.min(days, 3));
      add('衣物穿搭', '圍巾／手套', 1);
    } else if (w.isHot) {
      add('衣物穿搭', '透氣短袖／輕薄衣物', topQty);
      add('衣物穿搭', '遮陽帽與墨鏡', 1);
    }
    if (w.isLargeSwing || (!w.isCold && !w.isHot)) {
      add('衣物穿搭', '薄外套（防溫差／冷氣）', 1);
    }
    if (w.isRainy) {
      add('衣物穿搭', '防潑水外套／替換鞋襪', 1);
    }
    if (options.beach || /沖繩|冲绳|峇里|三亞|三亚|布吉|普吉|夏威夷|海島|海岛/.test(destText)) {
      add('衣物穿搭', '泳衣與沙灘拖鞋', 1);
    }

    // 3. 電子產品
    add('電子產品', '手機與充電線', 1);
    add('電子產品', '行動電源', 1);
    if (options.adapter || isOutbound) {
      add('電子產品', '萬用轉接插頭', 1);
      add('電子產品', '漫遊／eSIM／當地網卡', 1);
    }

    // 4. 日用盥洗
    add('日用盥洗', '個人盥洗與保養分裝組', 1);
    add('日用盥洗', '面紙與濕紙巾', 1);
    if (w.isCold) {
      add('日用盥洗', '護唇膏與保濕乳液', 1);
    }
    if (w.isHot || options.beach) {
      add('日用盥洗', '防曬乳', 1);
    }

    // 5. 其他
    add('其他', '常備藥品與 OK 繃', 1);
    if (w.isRainy) {
      add('其他', '摺疊傘／輕便雨衣', 1);
    }
    if (days >= 4) {
      add('其他', '衣物收納袋與髒衣袋', 1);
      add('其他', '小包裝洗衣精／洗衣紙', 1);
    }
    if (options.hike || /山|健行|郊外|國家公園|国家公园|富士山|阿爾卑斯/.test(destText)) {
      add('其他', '防蚊液與輕便後背包', 1);
    }
    if (options.beach) {
      add('其他', '防水手機袋', 1);
    }

    return items;
  }

  function applySmartPackingList(mode = 'merge') {
    const a = app();
    const trip = a.getState();
    const options = {
      beach: Boolean(document.getElementById('smart-pack-opt-beach')?.checked),
      hike: Boolean(document.getElementById('smart-pack-opt-hike')?.checked),
      adapter: Boolean(document.getElementById('smart-pack-opt-adapter')?.checked),
    };
    const suggestions = buildSmartPackingSuggestions(trip, options);

    if (mode === 'replace') {
      trip.packing = suggestions.map((s) => ({
        id: a.uid('pack'),
        name: s.name,
        category: s.category,
        qty: s.qty,
        checked: false,
      }));
      a.saveState();
      a.renderTripHeader();
      renderPacking();
      a.showToast(`✨ 已重新生成 ${trip.packing.length} 項行李參考清單`, 'success');
      return;
    }

    // Smart merge: preserve existing items & checked state, only add missing suggestions
    const existingNames = new Set((trip.packing || []).map((i) => String(i.name || '').trim()));
    let added = 0;
    for (const s of suggestions) {
      if (!existingNames.has(s.name)) {
        trip.packing.push({
          id: a.uid('pack'),
          name: s.name,
          category: s.category,
          qty: s.qty,
          checked: false,
        });
        existingNames.add(s.name);
        added++;
      }
    }
    a.saveState();
    a.renderTripHeader();
    renderPacking();
    a.showToast(
      added > 0 ? `✨ 已智慧補齊 ${added} 項行李建議（保留您原本的進度）` : '目前清單已涵蓋所有建議項目！',
      'success'
    );
  }

  let eventsBound = false;

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    // Smart Packing List Generator Toggle & Actions
    document.getElementById('btn-toggle-smart-packing')?.addEventListener('click', () => {
      const panel = document.getElementById('packing-smart-panel');
      const btn = document.getElementById('btn-toggle-smart-packing');
      if (!panel) return;
      const willOpen = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !willOpen);
      if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) updateSmartPackingContextText();
    });

    document.getElementById('btn-smart-packing-merge')?.addEventListener('click', () => {
      applySmartPackingList('merge');
    });

    document.getElementById('btn-smart-packing-replace')?.addEventListener('click', () => {
      applySmartPackingList('replace');
    });

    // Packing List: Add, Toggle, Delete, Filter
    document.getElementById('packing-add-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const a = app();
      const trip = a.getState();
      const nameInput = document.getElementById('packing-item-name');
      const category = document.getElementById('packing-item-category').value;
      const qty = Math.max(1, Number(document.getElementById('packing-item-qty').value) || 1);
      const name = nameInput.value.trim();
      if (!name) return;

      trip.packing.push({
        id: a.uid('pack'),
        name,
        category,
        qty,
        checked: false,
      });

      nameInput.value = '';
      document.getElementById('packing-item-qty').value = '1';
      a.saveState();
      a.renderTripHeader();
      renderPacking();
      a.showToast('已加入行李清單', 'success');
    });

    document.getElementById('packing-filter-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-packing-filter]');
      if (!btn) return;
      app().getUiState().packingFilter = btn.dataset.packingFilter;
      renderPacking();
    });

    document.getElementById('packing-list-container')?.addEventListener('change', (e) => {
      const checkbox = e.target.closest('[data-toggle-pack]');
      if (!checkbox) return;
      const a = app();
      const trip = a.getState();
      const item = trip.packing.find((i) => i.id === checkbox.dataset.togglePack);
      if (item) {
        item.checked = checkbox.checked;
        a.saveState();
        a.renderTripHeader();
        renderPacking();
        window.TravelReminders?.refresh?.();
      }
    });

    document.getElementById('packing-list-container')?.addEventListener('click', (e) => {
      const decBtn = e.target.closest('[data-pack-qty-dec]');
      const incBtn = e.target.closest('[data-pack-qty-inc]');
      if (decBtn || incBtn) {
        const a = app();
        const trip = a.getState();
        const id = decBtn ? decBtn.dataset.packQtyDec : incBtn.dataset.packQtyInc;
        const item = (trip.packing || []).find((i) => i.id === id);
        if (!item) return;
        const curQty = Math.max(1, Math.min(99, Number(item.qty) || 1));
        const nextQty = decBtn ? Math.max(1, curQty - 1) : Math.min(99, curQty + 1);
        if (nextQty === curQty) return;
        item.qty = nextQty;
        a.saveState();
        renderPacking();
        return;
      }

      const delBtn = e.target.closest('[data-delete-pack]');
      if (!delBtn) return;
      const a = app();
      const trip = a.getState();
      const id = delBtn.dataset.deletePack;
      const origIdx = trip.packing.findIndex((i) => i.id === id);
      if (origIdx === -1) return;
      const removedItem = JSON.parse(JSON.stringify(trip.packing[origIdx]));
      const targetTripId = trip.id;
      let undone = false;

      trip.packing.splice(origIdx, 1);
      a.saveState();
      a.renderTripHeader();
      renderPacking();
      a.showToast(`已移除「${removedItem.name || '行李項目'}」`, 'info', {
        actionLabel: '復原',
        durationMs: 5500,
        onAction: () => {
          if (undone) return;
          undone = true;
          const activeTrip = a.getState();
          if (!activeTrip || activeTrip.id !== targetTripId) return;
          if (!Array.isArray(activeTrip.packing)) activeTrip.packing = [];
          if (!activeTrip.packing.some((i) => i.id === removedItem.id)) {
            const insertAt = Math.min(origIdx, activeTrip.packing.length);
            activeTrip.packing.splice(insertAt, 0, removedItem);
          }
          a.saveState();
          a.renderTripHeader();
          renderPacking();
          a.showToast('已復原該行李項目', 'success');
        },
      });
    });

    document.getElementById('btn-packing-pending-only')?.addEventListener('click', () => {
      packingPendingOnly = !packingPendingOnly;
      renderPacking();
    });

    document.getElementById('btn-packing-import-trip')?.addEventListener('click', () => {
      const a = app();
      const trip = a.getState();
      const sel = document.getElementById('packing-import-trip-select');
      const sourceTripId = sel?.value;
      if (!sourceTripId) return;
      const sourceTrip = (a.getStore?.()?.trips || []).find((t) => t.id === sourceTripId);
      if (!sourceTrip || !Array.isArray(sourceTrip.packing) || sourceTrip.packing.length === 0) {
        a.showToast('所選旅程沒有可匯入的行李項目', 'info');
        return;
      }
      const existingNames = new Set(
        (trip.packing || []).map((i) => String(i.name || '').trim().toLowerCase())
      );
      let addedCount = 0;
      for (const src of sourceTrip.packing) {
        const cleanName = String(src.name || '').trim();
        if (!cleanName || existingNames.has(cleanName.toLowerCase())) continue;
        existingNames.add(cleanName.toLowerCase());
        trip.packing.push({
          id: a.uid('pack'),
          name: cleanName,
          category: PACKING_CATEGORIES.includes(src.category) ? src.category : '其他',
          qty: Math.max(1, Math.min(99, Number(src.qty) || 1)),
          checked: false,
        });
        addedCount++;
      }
      if (addedCount === 0) {
        a.showToast(`「${sourceTrip.name || '過往旅程'}」的項目已全數存在於目前清單中`, 'info');
        return;
      }
      a.saveState();
      a.renderTripHeader();
      renderPacking();
      a.showToast(`已從「${sourceTrip.name || '過往旅程'}」匯入 ${addedCount} 項行李（已重設為未勾選）`, 'success');
    });

    document.getElementById('btn-uncheck-all-packing')?.addEventListener('click', () => {
      const a = app();
      const trip = a.getState();
      trip.packing.forEach((i) => (i.checked = false));
      a.saveState();
      a.renderTripHeader();
      renderPacking();
      a.showToast('已重設所有行李勾選狀態', 'info');
    });

    document.getElementById('btn-clear-checked-packing')?.addEventListener('click', () => {
      const a = app();
      const trip = a.getState();
      const beforeSnapshot = JSON.parse(JSON.stringify(trip.packing || []));
      const removedCount = beforeSnapshot.filter((i) => i.checked).length;
      if (removedCount === 0) {
        a.showToast('目前沒有已勾選的項目', 'info');
        return;
      }
      const targetTripId = trip.id;
      let undone = false;
      trip.packing = trip.packing.filter((i) => !i.checked);
      a.saveState();
      a.renderTripHeader();
      renderPacking();
      a.showToast(`已清除 ${removedCount} 項已勾選的行李項目`, 'info', {
        actionLabel: '復原',
        durationMs: 5500,
        onAction: () => {
          if (undone) return;
          undone = true;
          const activeTrip = a.getState();
          if (!activeTrip || activeTrip.id !== targetTripId) return;
          activeTrip.packing = beforeSnapshot;
          a.saveState();
          a.renderTripHeader();
          renderPacking();
          a.showToast('已復原清除的行李項目', 'success');
        },
      });
    });
  }

  window.TravelPacking = {
    PACKING_CATEGORIES,
    render: renderPacking,
    updateSmartPackingContextText,
    applySmartPackingList,
    bindEvents,
  };
})();
