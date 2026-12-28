/**
 * spot-modal.js — 景點新增／編輯 Modal、自設類別管理、參考圖預覽與燈箱、付款拆帳與動態情境表單
 * Extracted from app.js in Phase 3 modular refactoring.
 */
(function () {
  'use strict';

  let d = null;
  let bound = false;

  let editingCustomCategoryName = null;
  let lastValidSpotCategory = '景點體驗';
  let activeSpotSplitMode = '';

  const draftSpotRefImage = {
    blob: null,
    previewUrl: '',
    removeExisting: false,
  };

  function getDeps() {
    if (!d && window.TravelApp?._spotModalDeps) {
      d = window.TravelApp._spotModalDeps;
    }
    return d;
  }

  function getLastValidSpotCategory() {
    return lastValidSpotCategory;
  }

  function setLastValidSpotCategory(val) {
    lastValidSpotCategory = val || '景點體驗';
  }

  function setEditingCustomCategoryName(val) {
    editingCustomCategoryName = val || null;
  }

  function getDraftSpotRefImage() {
    return draftSpotRefImage;
  }

  // ==================== GLOBAL CUSTOM CATEGORIES ====================
  function populateSpotCategorySelect(selectedValue = '景點體驗') {
    const deps = getDeps();
    if (!deps) return;
    const selectEl = document.getElementById('spot-category');
    if (!selectEl) return;

    const customList = deps.loadCustomSpotCategories();
    const allKnown = [...deps.DEFAULT_SPOT_CATEGORY_NAMES, ...customList];
    const targetVal =
      selectedValue && selectedValue !== deps.ADD_CUSTOM_CATEGORY_SENTINEL ? String(selectedValue).trim() : '景點體驗';

    let html = deps.DEFAULT_SPOT_CATEGORY_NAMES.map(
      (cat) => `<option value="${deps.escapeHtml(cat)}">${deps.escapeHtml(cat)}</option>`
    ).join('');

    if (customList.length > 0) {
      html += `<optgroup label="自設類別（跨旅程共用）">${customList
        .map((cat) => `<option value="${deps.escapeHtml(cat)}">${deps.escapeHtml(cat)}</option>`)
        .join('')}</optgroup>`;
    }

    if (targetVal && !allKnown.includes(targetVal)) {
      html += `<option value="${deps.escapeHtml(targetVal)}">${deps.escapeHtml(targetVal)}</option>`;
    }

    html += `<option value="${deps.ADD_CUSTOM_CATEGORY_SENTINEL}">＋ 自設類別...</option>`;
    selectEl.innerHTML = html;
    selectEl.value = targetVal || '景點體驗';
    lastValidSpotCategory = selectEl.value;
    updateSpotLocationFieldState(selectEl.value);
  }

  function updateSpotLocationFieldState(categoryName) {
    const deps = getDeps();
    if (!deps) return;
    const needsLoc = deps.categoryNeedsLocation(categoryName);
    const hintEl = document.getElementById('spot-location-mode-hint');
    const wrapEl = document.getElementById('spot-location-field-wrap');
    const locInput = document.getElementById('spot-location');

    if (hintEl) {
      hintEl.textContent = needsLoc
        ? '📍 此類別會納入地圖標記與順路排序'
        : '🚫 免定位類別：僅顯示於時間軸與手帳，不計入地圖';
      hintEl.className = needsLoc
        ? 'mt-1 text-[11px] text-forest-sage-dark leading-snug'
        : 'mt-1 text-[11px] text-ink-muted leading-snug';
    }
    if (wrapEl) {
      wrapEl.classList.toggle('opacity-60', !needsLoc);
    }
    if (locInput) {
      locInput.placeholder = needsLoc
        ? '輸入地點名稱或詳細地址（選填）'
        : '此類型無需地圖定位（可留空）';
    }
  }

  function setCustomCategoryManagerOpen(open) {
    const panel = document.getElementById('spot-category-manager-panel');
    if (!panel) return;
    panel.classList.toggle('hidden', !open);
    if (open) {
      renderCustomCategoryManagerList();
    } else {
      editingCustomCategoryName = null;
    }
  }

  function renderCustomCategoryManagerList() {
    const deps = getDeps();
    if (!deps) return;
    const listEl = document.getElementById('custom-category-list');
    if (!listEl) return;

    const customList = deps.loadCustomSpotCategoryObjects();
    if (customList.length === 0) {
      listEl.innerHTML =
        '<div class="text-[11px] text-ink-light py-1">尚未建立自設類別，輸入上方名稱並勾選是否需定位後點「＋ 新增」即可跨所有旅程共用。</div>';
      return;
    }

    listEl.innerHTML = customList
      .map((catObj) => {
        const cat = catObj.name;
        const needsLoc = catObj.needsLocation !== false;
        if (editingCustomCategoryName === cat) {
          return `
            <div class="flex items-center gap-1.5 bg-white rounded-xl border border-forest-sage/50 px-2.5 py-1.5">
              <input
                type="text"
                maxlength="12"
                data-rename-input="${deps.escapeHtml(cat)}"
                value="${deps.escapeHtml(cat)}"
                aria-label="重新命名類別"
                class="safari-field flex-1 min-w-0 min-h-[36px] px-2 py-1 rounded-lg bg-cream-100 border border-cream-300 text-xs sm:text-sm text-ink focus:outline-none focus:border-forest-sage"
              />
              <button
                type="button"
                data-confirm-rename-cat="${deps.escapeHtml(cat)}"
                class="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium bg-forest-sage hover:bg-forest-sage-dark text-white transition-colors shrink-0"
              >
                儲存
              </button>
              <button
                type="button"
                data-cancel-rename-cat
                class="min-h-[36px] px-2 py-1 rounded-lg text-xs text-ink-muted hover:bg-cream-200 transition-colors shrink-0"
              >
                取消
              </button>
            </div>
          `;
        }
        return `
          <div class="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-cream-300/80 px-3 py-1.5">
            <span class="text-xs sm:text-sm font-medium text-ink truncate">${deps.escapeHtml(cat)}</span>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-toggle-cat-loc="${deps.escapeHtml(cat)}"
                title="切換此類別是否需要地圖定位"
                class="min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  needsLoc
                    ? 'bg-forest-sage-soft text-forest-sage-dark border-forest-sage/30 hover:bg-forest-sage hover:text-white'
                    : 'bg-cream-100 text-ink-muted border-cream-300 hover:bg-cream-200'
                }"
              >
                ${needsLoc ? '📍 需定位' : '🚫 免定位'}
              </button>
              <button
                type="button"
                data-start-rename-cat="${deps.escapeHtml(cat)}"
                class="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium bg-cream-100 hover:bg-forest-sage-soft text-ink-muted hover:text-forest-sage-dark border border-cream-300/80 transition-colors"
              >
                重新命名
              </button>
              <button
                type="button"
                data-delete-custom-cat="${deps.escapeHtml(cat)}"
                class="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium bg-cream-100 hover:bg-forest-rose-soft text-ink-muted hover:text-forest-rose-dark border border-cream-300/80 transition-colors"
              >
                刪除
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function toggleCustomCategoryNeedsLocation(targetName) {
    const deps = getDeps();
    if (!deps) return;
    const list = deps.loadCustomSpotCategoryObjects();
    const item = list.find((c) => c.name === targetName);
    if (!item) return;
    item.needsLocation = !item.needsLocation;
    deps.saveCustomSpotCategoryObjects(list);

    const selectEl = document.getElementById('spot-category');
    if (selectEl && selectEl.value === targetName) {
      updateSpotLocationFieldState(targetName);
    }
    renderCustomCategoryManagerList();
    deps.renderItinerary();
    window.TravelMapUI?.refresh?.();
    deps.showToast(`「${targetName}」已設為${item.needsLocation ? '需要地圖定位' : '免定位（純時間軸）'}`, 'info');
  }

  function addCustomSpotCategory(rawName, needsLocation = true) {
    const deps = getDeps();
    if (!deps) return false;
    const name = String(rawName || '').trim().slice(0, 12);
    if (!name) {
      deps.showToast('請輸入自設類別名稱', 'info');
      return false;
    }
    if (deps.getAllSpotCategoryNames().includes(name)) {
      populateSpotCategorySelect(name);
      deps.showToast(`「${name}」類別已存在，已為您選取`, 'info');
      return true;
    }
    const next = [...deps.loadCustomSpotCategoryObjects(), { name, needsLocation: needsLocation !== false }];
    deps.saveCustomSpotCategoryObjects(next);
    populateSpotCategorySelect(name);
    renderCustomCategoryManagerList();
    deps.showToast(`已新增自設類別「${name}」（${needsLocation !== false ? '需定位' : '免定位'}・全旅程共用）`, 'success');
    return true;
  }

  function renameCustomSpotCategory(oldName, rawNewName) {
    const deps = getDeps();
    if (!deps) return false;
    const newName = String(rawNewName || '').trim().slice(0, 12);
    if (!newName) {
      deps.showToast('類別名稱不能為空', 'info');
      return false;
    }
    if (newName === oldName) {
      editingCustomCategoryName = null;
      renderCustomCategoryManagerList();
      return true;
    }
    if (deps.getAllSpotCategoryNames().includes(newName)) {
      deps.showToast(`「${newName}」已存在，請使用其他名稱`, 'info');
      return false;
    }

    const updatedList = deps.loadCustomSpotCategoryObjects().map((c) =>
      c.name === oldName ? { ...c, name: newName } : c
    );
    deps.saveCustomSpotCategoryObjects(updatedList);

    // Sync all spots across ALL trips that used the old category name
    const store = deps.getStore();
    let updatedSpots = 0;
    for (const trip of store.trips || []) {
      for (const spot of trip.itinerary || []) {
        if (spot.category === oldName) {
          spot.category = newName;
          updatedSpots++;
        }
      }
    }

    editingCustomCategoryName = null;
    const selectEl = document.getElementById('spot-category');
    const nextSelected = selectEl?.value === oldName ? newName : selectEl?.value || newName;
    populateSpotCategorySelect(nextSelected);
    renderCustomCategoryManagerList();
    if (updatedSpots > 0) {
      deps.saveState();
      deps.renderAll();
    }
    deps.showToast(
      updatedSpots > 0
        ? `已將「${oldName}」重新命名為「${newName}」，並同步更新 ${updatedSpots} 個行程標籤`
        : `已將「${oldName}」重新命名為「${newName}」`,
      'success'
    );
    return true;
  }

  function deleteCustomSpotCategory(targetName) {
    const deps = getDeps();
    if (!deps) return;
    const nextList = deps.loadCustomSpotCategoryObjects().filter((c) => c.name !== targetName);
    deps.saveCustomSpotCategoryObjects(nextList);

    // Safe fallback for any existing spots across ALL trips using the deleted category
    const store = deps.getStore();
    let affectedSpots = 0;
    for (const trip of store.trips || []) {
      for (const spot of trip.itinerary || []) {
        if (spot.category === targetName) {
          spot.category = '景點體驗';
          affectedSpots++;
        }
      }
    }

    if (editingCustomCategoryName === targetName) editingCustomCategoryName = null;
    const selectEl = document.getElementById('spot-category');
    const nextSelected = selectEl?.value === targetName ? '景點體驗' : selectEl?.value || '景點體驗';
    populateSpotCategorySelect(nextSelected);
    renderCustomCategoryManagerList();
    if (affectedSpots > 0) {
      deps.saveState();
      deps.renderAll();
    }
    deps.showToast(
      affectedSpots > 0
        ? `已刪除「${targetName}」，${affectedSpots} 個原使用此類別的行程已安全回退為「景點體驗」`
        : `已刪除自設類別「${targetName}」`,
      'info'
    );
  }

  // ==================== DURATION PRESETS & MODAL OPEN / CLOSE ====================
  function syncDurationPresetPills(rawVal) {
    const deps = getDeps();
    if (!deps) return;
    const num = deps.normalizeDurationMins(rawVal);
    document.querySelectorAll('#spot-duration-presets [data-duration-preset]').forEach((btn) => {
      const preset = btn.dataset.durationPreset;
      if (preset === 'clear') return;
      const isActive = num !== null && Number(preset) === num;
      btn.classList.toggle('bg-forest-sage', isActive);
      btn.classList.toggle('text-white', isActive);
      btn.classList.toggle('border-forest-sage', isActive);
      btn.classList.toggle('bg-cream-100', !isActive);
      btn.classList.toggle('text-ink-muted', !isActive);
      btn.classList.toggle('border-cream-300', !isActive);
    });
  }

  function openSpotModal(spot = null) {
    const deps = getDeps();
    if (!deps) return;
    const modal = document.getElementById('spot-modal');
    const totalDays = deps.getTripDays();
    const daySelect = document.getElementById('spot-day');

    let optionsHtml = '';
    for (let dIdx = 1; dIdx <= totalDays; dIdx++) {
      const dateStr = deps.getDateForDay(dIdx);
      optionsHtml += `<option value="${dIdx}">Day ${dIdx}${dateStr ? ` (${dateStr})` : ''}</option>`;
    }
    daySelect.innerHTML = optionsHtml;
    setCustomCategoryManagerOpen(false);

    const durationEl = document.getElementById('spot-duration-mins');
    const isFixedEl = document.getElementById('spot-is-fixed');
    const openTimeEl = document.getElementById('spot-open-time');
    const closeTimeEl = document.getElementById('spot-close-time');
    const constraintsDetailsEl = document.getElementById('spot-constraints-details');
    const planBEl = document.getElementById('spot-plan-b');
    const closingEl = document.getElementById('spot-cutoff-alert');
    const statusEl = document.getElementById('spot-booking-status');
    const parkingEl = document.getElementById('spot-parking-info');
    const tollEl = document.getElementById('spot-toll-info');
    const mealTypeEl = document.getElementById('spot-meal-type');
    const actualMealEl = document.getElementById('spot-actual-meal');
    if (spot) {
      document.getElementById('spot-modal-title').textContent = '編輯行程景點';
      document.getElementById('spot-edit-id').value = spot.id;
      daySelect.value = Math.min(Number(spot.day) || 1, totalDays);
      document.getElementById('spot-time').value = spot.time || '09:30';
      const durVal = deps.normalizeDurationMins(spot.durationMins);
      if (durationEl) durationEl.value = durVal ? String(durVal) : '';
      if (isFixedEl) isFixedEl.checked = Boolean(spot.isFixed);
      if (openTimeEl) openTimeEl.value = spot.openTime || '';
      if (closeTimeEl) closeTimeEl.value = spot.closeTime || '';
      if (constraintsDetailsEl) {
        constraintsDetailsEl.open = Boolean(spot.isFixed || spot.openTime || spot.closeTime);
      }
      syncDurationPresetPills(durVal);
      document.getElementById('spot-name').value = spot.name || '';
      populateSpotCategorySelect(deps.normalizeSpotCategory(spot.category || '景點體驗'));
      document.getElementById('spot-location').value = spot.location || '';
      if (planBEl) planBEl.value = spot.planB || '';
      const alertNoteEl = document.getElementById('spot-alert-note');
      const isPlanBEl = document.getElementById('spot-is-plan-b');
      if (alertNoteEl) alertNoteEl.value = spot.alertNote || '';
      if (isPlanBEl) isPlanBEl.checked = Boolean(spot.isPlanB);
      setSpotClosedDaysUi(spot.closedDays);
      loadSpotRefImagePreview(spot);
      if (closingEl) closingEl.value = spot.cutoffAlert || spot.closingNote || '';
      if (statusEl) statusEl.value = spot.bookingStatus || '';
      if (parkingEl) parkingEl.value = spot.parkingInfo || '';
      if (tollEl) tollEl.value = spot.tollInfo || '';
      if (constraintsDetailsEl) {
        constraintsDetailsEl.open = Boolean(spot.isFixed || spot.openTime || spot.closeTime || spot.parkingInfo || spot.tollInfo);
      }
      if (mealTypeEl) mealTypeEl.value = spot.mealType || '';
      if (actualMealEl) actualMealEl.value = spot.actualMeal || '';
      document.getElementById('spot-notes').value = spot.notes || '';
      initSpotCostSplitUi(spot);
      applySpotModalContextMode(deps.normalizeSpotCategory(spot.category || '景點體驗'), {
        isEdit: true,
        spot,
      });
    } else {
      document.getElementById('spot-modal-title').textContent = '新增行程景點';
      document.getElementById('spot-edit-id').value = '';
      daySelect.value = deps.uiState.activeDay;
      document.getElementById('spot-time').value = '10:00';
      if (durationEl) durationEl.value = '';
      if (isFixedEl) isFixedEl.checked = false;
      if (openTimeEl) openTimeEl.value = '';
      if (closeTimeEl) closeTimeEl.value = '';
      if (constraintsDetailsEl) constraintsDetailsEl.open = false;
      const alertNoteElNew = document.getElementById('spot-alert-note');
      const isPlanBElNew = document.getElementById('spot-is-plan-b');
      if (alertNoteElNew) alertNoteElNew.value = '';
      if (isPlanBElNew) isPlanBElNew.checked = false;
      setSpotClosedDaysUi([]);
      resetSpotRefImageDraft();
      syncDurationPresetPills(null);
      document.getElementById('spot-name').value = '';
      populateSpotCategorySelect('景點體驗');
      document.getElementById('spot-location').value = '';
      if (planBEl) planBEl.value = '';
      if (closingEl) closingEl.value = '';
      if (statusEl) statusEl.value = '';
      if (parkingEl) parkingEl.value = '';
      if (tollEl) tollEl.value = '';
      if (mealTypeEl) mealTypeEl.value = '';
      if (actualMealEl) actualMealEl.value = '';
      const alsoChkNew = document.getElementById('spot-also-dining');
      if (alsoChkNew) alsoChkNew.checked = false;
      document.getElementById('spot-notes').value = '';
      initSpotCostSplitUi(null);
      applySpotModalContextMode('景點體驗', { isEdit: false });
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => document.getElementById('spot-name').focus(), 50);
  }

  function closeSpotModal() {
    const modal = document.getElementById('spot-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    resetSpotRefImageDraft();
  }

  // ==================== SPOT REFERENCE IMAGE & LIGHTBOX ====================
  function setSpotRefPreviewUi(srcUrl, includeInJournal = false) {
    const wrap = document.getElementById('spot-ref-image-preview-wrap');
    const img = document.getElementById('spot-ref-image-preview');
    const chk = document.getElementById('spot-include-ref-in-journal');
    if (img) img.src = srcUrl || '';
    if (wrap) wrap.classList.toggle('hidden', !srcUrl);
    if (chk) chk.checked = Boolean(includeInJournal);
  }

  function resetSpotRefImageDraft() {
    if (draftSpotRefImage.previewUrl && draftSpotRefImage.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(draftSpotRefImage.previewUrl);
    }
    draftSpotRefImage.blob = null;
    draftSpotRefImage.previewUrl = '';
    draftSpotRefImage.removeExisting = false;
    const fileInput = document.getElementById('spot-ref-image-input');
    if (fileInput) fileInput.value = '';
    setSpotRefPreviewUi('', false);
  }

  async function loadSpotRefImagePreview(spot) {
    resetSpotRefImageDraft();
    if (!spot?.refImageRef) return;
    const url = window.TravelStorage?.getImageUrl
      ? await window.TravelStorage.getImageUrl(spot.refImageRef, spot.refImageFallback || '')
      : spot.refImageFallback || '';
    setSpotRefPreviewUi(url || '', Boolean(spot.includeRefInJournal));
  }

  async function openSpotRefLightbox(spot) {
    const deps = getDeps();
    const box = document.getElementById('voucher-lightbox');
    const imgEl = document.getElementById('voucher-lightbox-img');
    const capEl = document.getElementById('voucher-lightbox-caption');
    if (!box || !imgEl) return;
    const url = window.TravelStorage?.getImageUrl
      ? await window.TravelStorage.getImageUrl(spot.refImageRef, spot.refImageFallback || '')
      : spot.refImageFallback || '';
    if (!url) {
      deps?.showToast('此參考圖僅存於原上傳裝置的本機儲存空間', 'info');
      return;
    }
    imgEl.src = url;
    if (capEl) capEl.textContent = `${spot.name || '景點'} · 參考截圖`;
    box.classList.remove('hidden');
    box.classList.add('flex');
  }

  // ==================== SPOT COST SPLIT UI ====================
  function getSpotSplitModeDefaultCount() {
    const deps = getDeps();
    if (!deps) return 1;
    const t = deps.normalizeTripTravelers(deps.getActiveTrip());
    return t.total || 1;
  }

  function renderSpotSplitChips(mode) {
    document.querySelectorAll('#spot-split-mode-chips [data-spot-split-mode]').forEach((btn) => {
      const act = Boolean(mode) && btn.dataset.spotSplitMode === mode;
      btn.className = act
        ? 'spot-split-chip px-2 py-1 rounded-lg text-[11px] font-medium bg-forest-sage text-white transition-colors'
        : 'spot-split-chip px-2 py-1 rounded-lg text-[11px] font-medium bg-cream-100 text-ink-muted hover:text-ink border border-cream-300 transition-colors';
    });
  }

  function normalizeSpotSplitPeopleCount(rawVal, fallback = 1) {
    const parsed = Number(rawVal);
    const base = Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
    return Math.max(1, Math.min(20, Math.round(Number(base) || 1)));
  }

  function updateSpotCostSplitPreview() {
    const deps = getDeps();
    if (!deps) return '';
    const trip = deps.getActiveTrip();
    const t = deps.normalizeTripTravelers(trip);
    const estEl = document.getElementById('spot-split-est-total');
    const peopleEl = document.getElementById('spot-split-people-count');
    const extraEl = document.getElementById('spot-cost-split');
    const chipEl = document.getElementById('spot-split-per-person-chip');
    const previewEl = document.getElementById('spot-split-summary-preview');

    const total = Math.max(0, Number(estEl?.value) || 0);
    const count = normalizeSpotSplitPeopleCount(peopleEl?.value, t.total || 1);
    const extra = (extraEl?.value || '').trim();

    if (!activeSpotSplitMode && total <= 0 && !extra) {
      if (chipEl) {
        chipEl.textContent = '選填';
        chipEl.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted';
      }
      if (previewEl) previewEl.textContent = '未設定';
      syncSpotModalDrawerBadges();
      return '';
    }

    // 僅填寫補充備註、未選擇拆帳模式亦未填預估總額時，直接顯示備註，不強制加上 AA 前綴
    if (!activeSpotSplitMode && total <= 0 && extra) {
      if (chipEl) {
        chipEl.textContent = '已備註';
        chipEl.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark';
      }
      if (previewEl) previewEl.textContent = extra;
      syncSpotModalDrawerBadges();
      return extra;
    }

    const mode = activeSpotSplitMode || 'aa';
    const modeNames = {
      aa: `${count}人 AA 分攤`,
      age: `${deps.formatTravelersSummary(t)}分齡計`,
      pool: '公費／統一付款',
      self: '各自自費',
    };
    const base = modeNames[mode] || `${count}人 AA 分攤`;
    let perText = '';
    if (total > 0 && mode === 'aa') {
      const per = Math.round((total / count) * 100) / 100;
      perText = `約 ${per.toLocaleString()}/人`;
    } else if (total > 0 && mode === 'age') {
      const b = deps.computeExpenseFareBuckets(trip, t, 'general');
      const weight =
        b.adultCount + b.midCount * b.midFactor + b.lowCount * b.lowFactor + b.freeCount * b.freeFactor || 1;
      const perAdult = Math.round((total / weight) * 100) / 100;
      perText = `成人約 ${perAdult.toLocaleString()}/人`;
    } else if (total > 0) {
      perText = `預估 ${total.toLocaleString()}`;
    }

    const chipText = perText ? `${base.split(' ')[0]} · ${perText}` : base;
    if (chipEl) {
      chipEl.textContent = chipText;
      chipEl.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark';
    }
    const parts = [base];
    if (total > 0) {
      parts.push(
        `預估 ${total.toLocaleString()}${perText && mode !== 'pool' && mode !== 'self' ? `（${perText}）` : ''}`
      );
    }
    if (extra) parts.push(extra);
    const full = parts.join(' · ');
    if (previewEl) previewEl.textContent = full;
    syncSpotModalDrawerBadges();
    return full;
  }

  function initSpotCostSplitUi(spot) {
    const deps = getDeps();
    if (!deps) return;
    const trip = deps.getActiveTrip();
    const t = deps.normalizeTripTravelers(trip);
    const hintEl = document.getElementById('spot-split-traveler-hint');
    if (hintEl) {
      hintEl.textContent = t.total > 1 ? `（旅程：${deps.formatTravelersSummary(t)}，共${t.total}人）` : '（單人）';
    }
    const estEl = document.getElementById('spot-split-est-total');
    const peopleEl = document.getElementById('spot-split-people-count');
    const extraEl = document.getElementById('spot-cost-split');

    activeSpotSplitMode = spot?.splitMode || '';
    if (estEl) estEl.value = Number(spot?.estimatedCost) > 0 ? String(spot.estimatedCost) : '';
    if (peopleEl) peopleEl.value = String(normalizeSpotSplitPeopleCount(spot?.splitPeopleCount, t.total || 1));
    if (extraEl) {
      const hasStructuredSplit = Boolean(spot?.splitMode || Number(spot?.estimatedCost) > 0);
      extraEl.value = spot?.costSplitExtra ?? (hasStructuredSplit ? '' : spot?.costSplitNote ?? '');
    }
    renderSpotSplitChips(activeSpotSplitMode);
    updateSpotCostSplitPreview();
  }

  function readSpotCostSplitPayload() {
    const deps = getDeps();
    if (!deps) {
      return { splitMode: '', estimatedCost: null, splitPeopleCount: 1, costSplitExtra: '', costSplitNote: '' };
    }
    const t = deps.normalizeTripTravelers(deps.getActiveTrip());
    const estVal = Number(document.getElementById('spot-split-est-total')?.value) || 0;
    const peopleVal = normalizeSpotSplitPeopleCount(document.getElementById('spot-split-people-count')?.value, t.total || 1);
    const extraVal = document.getElementById('spot-cost-split')?.value.trim() || '';
    const summary = updateSpotCostSplitPreview();
    return {
      splitMode: activeSpotSplitMode || '',
      estimatedCost: estVal > 0 ? Math.round(estVal * 100) / 100 : null,
      splitPeopleCount: peopleVal,
      costSplitExtra: extraVal,
      costSplitNote: summary || extraVal,
    };
  }

  // ==================== DYNAMIC CONTEXT FORM (MEALS & DRAWER BADGES) ====================
  function isDiningCategoryName(cat) {
    const deps = getDeps();
    const c = deps ? deps.normalizeSpotCategory(cat) : String(cat || '');
    return c === '美食餐飲' || /餐|食|茶|啡/.test(c);
  }

  function shouldSaveSpotMealFields() {
    const cat = document.getElementById('spot-category')?.value || '';
    if (isDiningCategoryName(cat)) return true;
    const wrap = document.getElementById('spot-also-dining-wrap');
    const chk = document.getElementById('spot-also-dining');
    if (wrap && !wrap.classList.contains('hidden')) {
      return Boolean(chk?.checked);
    }
    return false;
  }

  function syncSpotMealFieldsVisibility(openDrawerIfChecked = false) {
    const showMeal = shouldSaveSpotMealFields();
    document.getElementById('spot-meal-type-wrap')?.classList.toggle('hidden', !showMeal);
    document.getElementById('spot-actual-meal-wrap')?.classList.toggle('hidden', !showMeal);
    const iconEl = document.getElementById('spot-booking-drawer-icon');
    const titleEl = document.getElementById('spot-booking-drawer-title');
    if (iconEl) iconEl.textContent = showMeal ? '🍽️' : '💳';
    if (titleEl) titleEl.textContent = showMeal ? '餐飲記錄與預訂拆帳' : '預訂付款與費用拆帳';
    const drawer = document.getElementById('drawer-spot-dining-booking');
    if (openDrawerIfChecked && showMeal && drawer) {
      drawer.open = true;
    }
    syncSpotModalDrawerBadges();
  }

  const CLOSED_DAY_LABELS = { 0: '日', 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六' };
  const CLOSED_DAY_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

  function normalizeClosedDays(rawDays) {
    if (!Array.isArray(rawDays)) return [];
    const seen = new Set();
    for (const v of rawDays) {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 0 && n <= 6) seen.add(n);
    }
    return CLOSED_DAY_DISPLAY_ORDER.filter((d) => seen.has(d));
  }

  function renderSpotClosedDaysSummary(days) {
    const summaryEl = document.getElementById('spot-closed-days-summary');
    if (!summaryEl) return;
    if (!days.length) {
      summaryEl.textContent = '未設定';
      summaryEl.className = 'text-[10px] text-ink-light';
      return;
    }
    summaryEl.textContent = `週${days.map((d) => CLOSED_DAY_LABELS[d]).join('、')}休`;
    summaryEl.className = 'text-[10px] font-medium text-forest-rose-dark';
  }

  function setSpotClosedDaysUi(rawDays) {
    const days = normalizeClosedDays(rawDays);
    const selectedSet = new Set(days);
    document.querySelectorAll('#spot-closed-days-picker [data-spot-closed-day]').forEach((btn) => {
      const dayVal = Number(btn.dataset.spotClosedDay);
      const active = selectedSet.has(dayVal);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.className = active
        ? 'min-h-[32px] rounded-lg border border-forest-rose bg-forest-rose text-[11px] font-semibold text-white shadow-xs transition-colors'
        : 'min-h-[32px] rounded-lg border border-cream-300 bg-white text-[11px] font-medium text-ink-muted hover:border-forest-rose/50 hover:text-ink transition-colors';
    });
    renderSpotClosedDaysSummary(days);
  }

  function getSpotClosedDaysFromUi() {
    const selected = [];
    document.querySelectorAll('#spot-closed-days-picker [data-spot-closed-day]').forEach((btn) => {
      if (btn.getAttribute('aria-pressed') === 'true') {
        const dayVal = Number(btn.dataset.spotClosedDay);
        if (Number.isInteger(dayVal) && dayVal >= 0 && dayVal <= 6) selected.push(dayVal);
      }
    });
    return normalizeClosedDays(selected);
  }

  function syncSpotModalDrawerBadges() {
    const cutoff = document.getElementById('spot-cutoff-alert')?.value.trim();
    const closedDays = getSpotClosedDaysFromUi();
    const alertNote = document.getElementById('spot-alert-note')?.value.trim();
    const isPlanB = Boolean(document.getElementById('spot-is-plan-b')?.checked);
    const planBNote = document.getElementById('spot-plan-b')?.value.trim();
    const alertsBadge = document.getElementById('spot-alerts-badge');
    if (alertsBadge) {
      const bits = [];
      if (cutoff) bits.push('⏰');
      if (closedDays.length) bits.push(`週${closedDays.map((d) => CLOSED_DAY_LABELS[d]).join('')}休`);
      if (alertNote) bits.push('※');
      if (isPlanB || planBNote) bits.push('Plan B');
      alertsBadge.textContent = bits.length ? bits.join(' · ') : '選填';
      alertsBadge.className = bits.length
        ? 'text-[10px] px-2 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark font-medium'
        : 'text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted font-normal';
    }

    const diningBadge = document.getElementById('spot-dining-badge');
    if (diningBadge) {
      const mealVal = shouldSaveSpotMealFields() ? document.getElementById('spot-meal-type')?.value : '';
      const statusVal = document.getElementById('spot-booking-status')?.value;
      const statusMap = { booked_paid: '已付款', booked_onsite: '已訂位', to_book: '待預訂', onsite_pay: '現場付' };
      const bits = [mealVal, statusMap[statusVal] || ''].filter(Boolean);
      if (
        activeSpotSplitMode ||
        Number(document.getElementById('spot-split-est-total')?.value) > 0 ||
        document.getElementById('spot-cost-split')?.value?.trim()
      ) {
        bits.push('已設拆帳');
      }
      diningBadge.textContent = bits.length ? bits.join(' · ') : '選填';
      diningBadge.className = bits.length
        ? 'text-[10px] px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark font-medium'
        : 'text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted font-normal';
    }

    const advBadge = document.getElementById('spot-adv-badge');
    if (advBadge) {
      const isFixed = Boolean(document.getElementById('spot-is-fixed')?.checked);
      const hasDrive = Boolean(
        document.getElementById('spot-parking-info')?.value.trim() ||
          document.getElementById('spot-toll-info')?.value.trim()
      );
      const bits = [];
      if (isFixed) bits.push('🔒 固定');
      if (hasDrive) bits.push('🚗 自駕');
      advBadge.textContent = bits.length ? bits.join(' · ') : '選填';
      advBadge.className = bits.length
        ? 'text-[10px] px-2 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark font-medium'
        : 'text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted font-normal';
    }
  }

  function applySpotModalContextMode(rawCat, options = {}) {
    const deps = getDeps();
    if (!deps) return;
    const cat = deps.normalizeSpotCategory(rawCat);
    const spot = options.spot || null;
    const isEdit = Boolean(options.isEdit);

    const isDining = isDiningCategoryName(cat);
    const isTransit = deps.isFlightOrTransitMoveCategory(cat);
    const isHub = deps.isHubOrTransitCategory(cat) || cat === '寄放行李';
    const isHotel = deps.isHotelCategory(cat);
    const allowAlsoDining = !isDining && (cat === '購物逛街' || cat === '景點體驗' || isHotel);

    const alsoWrap = document.getElementById('spot-also-dining-wrap');
    const alsoChk = document.getElementById('spot-also-dining');
    if (alsoWrap) alsoWrap.classList.toggle('hidden', !allowAlsoDining);
    if (alsoChk && isEdit) {
      alsoChk.checked = Boolean(spot?.mealType || spot?.actualMeal);
    } else if (alsoChk && !isEdit && !allowAlsoDining) {
      alsoChk.checked = false;
    } else if (alsoChk && !isEdit && allowAlsoDining) {
      const hasMealValues = Boolean(
        document.getElementById('spot-meal-type')?.value ||
          document.getElementById('spot-actual-meal')?.value?.trim()
      );
      if (hasMealValues) alsoChk.checked = true;
    }

    const nameLbl = document.getElementById('label-spot-name');
    const durLbl = document.getElementById('label-spot-duration-mins');
    const durQuickLbl = document.getElementById('label-spot-duration-quick');
    const locLbl = document.getElementById('spot-location-label');
    const cutoffLbl = document.getElementById('label-spot-cutoff-alert');
    const refLbl = document.getElementById('label-spot-ref-image');
    const notesEl = document.getElementById('spot-notes');

    if (isTransit) {
      if (nameLbl) nameLbl.textContent = '班次／跨城移動名稱 *';
      if (durLbl) durLbl.textContent = '航程／車程（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 航程快選：';
      if (locLbl) locLbl.textContent = '起訖站點或補充說明（免進地圖）';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 關櫃／登機／末班車截止';
      if (refLbl) refLbl.textContent = '電子登機證／月台指引截圖';
      if (notesEl) notesEl.placeholder = '記錄航廈、座位、行李額度或接駁備忘...';
    } else if (isHub) {
      if (nameLbl) nameLbl.textContent = '樞紐／手續／寄放點名稱 *';
      if (durLbl) durLbl.textContent = '緩衝／辦理（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 緩衝快選：';
      if (locLbl) locLbl.textContent = '機場／車站／寄放地址';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 末班車／櫃台關閉／最晚取件';
      if (refLbl) refLbl.textContent = '航廈路線／置物櫃位置截圖';
      if (notesEl) notesEl.placeholder = '記錄領行李、買交通卡、置物櫃樓層與尺寸...';
    } else if (isHotel) {
      if (nameLbl) nameLbl.textContent = '酒店／住宿名稱 *';
      if (durLbl) durLbl.textContent = '辦理／休息（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 停留快選：';
      if (locLbl) locLbl.textContent = '酒店地址';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 入住／退房截止時間';
      if (refLbl) refLbl.textContent = '酒店外觀／大門入口截圖';
      if (notesEl) notesEl.placeholder = '記錄房號、Wi-Fi、寄放行李規定或早餐時間...';
    } else if (isDining) {
      if (nameLbl) nameLbl.textContent = '餐廳／咖啡廳名稱 *';
      if (durLbl) durLbl.textContent = '用餐（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 用餐快選：';
      if (locLbl) locLbl.textContent = '地點／地址';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 最後點餐／營業提醒';
      if (refLbl) refLbl.textContent = '菜單／排隊取號截圖';
      if (notesEl) notesEl.placeholder = '記錄必點菜色、排隊領號或低消規定...';
    } else {
      if (nameLbl) nameLbl.textContent = '景點／活動名稱 *';
      if (durLbl) durLbl.textContent = '預計停留（分鐘）';
      if (durQuickLbl) durQuickLbl.textContent = '⏱️ 停留快選：';
      if (locLbl) locLbl.textContent = '地點／地址';
      if (cutoffLbl) cutoffLbl.textContent = '⏰ 截止／最後入場／營業提醒';
      if (refLbl) refLbl.textContent = '景點參考圖／乘車截圖';
      if (notesEl) notesEl.placeholder = '記下想拍的畫面、必吃餐點、交通提醒或旅行當下的心情...';
    }

    const alertsDrawer = document.getElementById('drawer-spot-alerts');
    const bookingDrawer = document.getElementById('drawer-spot-dining-booking');
    const hasAlertData = Boolean(
      spot?.cutoffAlert || spot?.closingNote || spot?.alertNote || spot?.isPlanB || spot?.planB
    );
    const hasBookingData = Boolean(
      spot?.mealType || spot?.actualMeal || spot?.bookingStatus || spot?.costSplitNote || spot?.estimatedCost
    );
    if (alertsDrawer) {
      alertsDrawer.open = isEdit ? hasAlertData : (isTransit || isHub);
    }
    if (bookingDrawer) {
      bookingDrawer.open = isEdit ? (hasBookingData || isDining) : (isDining || isHotel);
    }

    const refCard = document.getElementById('spot-ref-image-card');
    if (refCard) {
      refCard.classList.toggle('border-forest-sage/50', isTransit || isHub);
      refCard.classList.toggle('bg-forest-sage-soft/35', isTransit || isHub);
    }

    syncSpotMealFieldsVisibility(false);
  }

  function bindSpotModalEvents() {
    if (bound) return;
    bound = true;

    document.getElementById('spot-ref-image-input')?.addEventListener('change', async (e) => {
      const deps = getDeps();
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const blob = window.TravelStorage?.compressImageToBlob
          ? await window.TravelStorage.compressImageToBlob(file, { maxEdge: 1200, targetBytes: 250 * 1024 })
          : file;
        if (draftSpotRefImage.previewUrl && draftSpotRefImage.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(draftSpotRefImage.previewUrl);
        }
        draftSpotRefImage.blob = blob;
        draftSpotRefImage.previewUrl = URL.createObjectURL(blob);
        draftSpotRefImage.removeExisting = false;
        const keepChecked = Boolean(document.getElementById('spot-include-ref-in-journal')?.checked);
        setSpotRefPreviewUi(draftSpotRefImage.previewUrl, keepChecked);
      } catch {
        deps?.showToast('參考圖讀取失敗，請換一張圖片再試', 'error');
      }
    });

    document.getElementById('btn-remove-spot-ref-image')?.addEventListener('click', () => {
      if (draftSpotRefImage.previewUrl && draftSpotRefImage.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(draftSpotRefImage.previewUrl);
      }
      draftSpotRefImage.blob = null;
      draftSpotRefImage.previewUrl = '';
      draftSpotRefImage.removeExisting = true;
      const fileInput = document.getElementById('spot-ref-image-input');
      if (fileInput) fileInput.value = '';
      setSpotRefPreviewUi('', false);
    });

    document.getElementById('spot-also-dining')?.addEventListener('change', (e) => {
      const mealEl = document.getElementById('spot-meal-type');
      if (e.target.checked && mealEl && !mealEl.value) {
        mealEl.value = '晚餐';
      }
      syncSpotMealFieldsVisibility(e.target.checked);
    });

    document.getElementById('spot-split-mode-chips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-spot-split-mode]');
      if (!btn) return;
      const nextMode = btn.dataset.spotSplitMode || '';
      activeSpotSplitMode = activeSpotSplitMode === nextMode ? '' : nextMode;
      renderSpotSplitChips(activeSpotSplitMode);
      updateSpotCostSplitPreview();
    });

    ['spot-split-est-total', 'spot-split-people-count', 'spot-cost-split'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateSpotCostSplitPreview);
    });

    document.getElementById('spot-closed-days-picker')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-spot-closed-day]');
      if (!btn) return;
      const dayVal = Number(btn.dataset.spotClosedDay);
      const current = new Set(getSpotClosedDaysFromUi());
      if (current.has(dayVal)) current.delete(dayVal);
      else current.add(dayVal);
      setSpotClosedDaysUi(Array.from(current));
      syncSpotModalDrawerBadges();
    });

    [
      'spot-cutoff-alert',
      'spot-alert-note',
      'spot-plan-b',
      'spot-is-plan-b',
      'spot-meal-type',
      'spot-booking-status',
      'spot-is-fixed',
      'spot-parking-info',
      'spot-toll-info',
    ].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', syncSpotModalDrawerBadges);
      document.getElementById(id)?.addEventListener('change', syncSpotModalDrawerBadges);
    });
  }

  function attach(deps) {
    d = deps;
    bindSpotModalEvents();
  }

  window.TravelSpotModal = {
    attach,
    getLastValidSpotCategory,
    setLastValidSpotCategory,
    setEditingCustomCategoryName,
    getDraftSpotRefImage,
    populateSpotCategorySelect,
    updateSpotLocationFieldState,
    setCustomCategoryManagerOpen,
    renderCustomCategoryManagerList,
    toggleCustomCategoryNeedsLocation,
    addCustomSpotCategory,
    renameCustomSpotCategory,
    deleteCustomSpotCategory,
    syncDurationPresetPills,
    openSpotModal,
    closeSpotModal,
    setSpotRefPreviewUi,
    resetSpotRefImageDraft,
    loadSpotRefImagePreview,
    openSpotRefLightbox,
    getSpotSplitModeDefaultCount,
    renderSpotSplitChips,
    normalizeSpotSplitPeopleCount,
    updateSpotCostSplitPreview,
    initSpotCostSplitUi,
    readSpotCostSplitPayload,
    isDiningCategoryName,
    shouldSaveSpotMealFields,
    syncSpotMealFieldsVisibility,
    syncSpotModalDrawerBadges,
    applySpotModalContextMode,
    setSpotClosedDaysUi,
    getSpotClosedDaysFromUi,
  };

  if (window.TravelApp?._spotModalDeps) {
    attach(window.TravelApp._spotModalDeps);
  }
})();
