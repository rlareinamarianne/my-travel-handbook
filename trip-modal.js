/**
 * trip-modal.js — 旅程新增／編輯／刪除 Modal、城市自動完成、同行人數與可選年齡層設定
 * Extracted from app.js in Phase 3 modular refactoring.
 */
(function () {
  'use strict';

  let d = null;
  let bound = false;

  function getDeps() {
    if (!d && window.TravelApp?._tripModalDeps) {
      d = window.TravelApp._tripModalDeps;
    }
    return d;
  }

  // ==================== TRIP MODAL SELECTS & CITY AUTOCOMPLETE ====================
  function populateTripModalSelects() {
    const deps = getDeps();
    if (!deps) return;
    const countrySel = document.getElementById('trip-modal-country');
    const currencySel = document.getElementById('trip-modal-currency');

    if (countrySel && countrySel.options.length === 0) {
      const countries = window.TravelCities?.COUNTRY_OPTIONS || ['日本', '韓國', '中國內地', '澳門', '香港', '台灣', '其他地區'];
      countrySel.innerHTML =
        `<option value="">未指定國家／地區</option>` +
        countries.map((c) => `<option value="${deps.escapeHtml(c)}">${deps.escapeHtml(c)}</option>`).join('');
    }

    if (currencySel && currencySel.options.length === 0) {
      currencySel.innerHTML = Object.entries(deps.CURRENCIES)
        .map(([code, meta]) => `<option value="${code}">${code} ${meta.name} (${meta.symbol})</option>`)
        .join('');
    }
  }

  function hideCitySuggestions() {
    const box = document.getElementById('trip-city-suggestions');
    if (box) box.classList.add('hidden');
  }

  function applyCitySelection(cityObj) {
    const deps = getDeps();
    if (!deps || !cityObj) return;
    const cityInput = document.getElementById('trip-modal-city');
    const countrySel = document.getElementById('trip-modal-country');
    const currencySel = document.getElementById('trip-modal-currency');

    if (cityInput) cityInput.value = cityObj.city;
    if (countrySel && cityObj.country) {
      if (!Array.from(countrySel.options).some((o) => o.value === cityObj.country)) {
        const opt = document.createElement('option');
        opt.value = cityObj.country;
        opt.textContent = cityObj.country;
        countrySel.appendChild(opt);
      }
      countrySel.value = cityObj.country;
    }
    if (currencySel && cityObj.currency && deps.CURRENCIES[cityObj.currency]) {
      currencySel.value = cityObj.currency;
    }
    const curTrav = readTripModalTravelers();
    updateTripTravelerAgeHint(curTrav.studentAges, curTrav.childAges);
    hideCitySuggestions();
  }

  function renderCitySuggestions(query) {
    const deps = getDeps();
    const box = document.getElementById('trip-city-suggestions');
    if (!deps || !box || !window.TravelCities) return;

    const matches = window.TravelCities.searchCities(query, 8);
    if (matches.length === 0) {
      const cleanQ = String(query || '').trim();
      if (!cleanQ) {
        hideCitySuggestions();
        return;
      }
      box.innerHTML = `
        <div class="px-3.5 py-2.5 text-xs text-ink-muted">
          找不到「${deps.escapeHtml(cleanQ)}」，您可直接手動選擇下方國家與幣別，儲存後將自動記憶此城市 ✨
        </div>
      `;
      box.classList.remove('hidden');
      return;
    }

    box.innerHTML = matches
      .map((item) => {
        const curMeta = deps.CURRENCIES[item.currency];
        const sym = item.symbol || curMeta?.symbol || item.currency;
        return `
          <button
            type="button"
            role="option"
            data-city-pick="${deps.escapeHtml(item.city)}"
            class="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm hover:bg-forest-sage-soft/80 transition-colors flex items-center justify-between gap-2"
          >
            <span class="text-ink font-medium truncate">
              ${deps.escapeHtml(item.city)} <span class="text-ink-muted font-normal">· ${deps.escapeHtml(item.country)}（${deps.escapeHtml(item.currency)} ${deps.escapeHtml(sym)}）</span>
            </span>
            ${
              item.isCustom
                ? '<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark shrink-0">已記憶</span>'
                : ''
            }
          </button>
        `;
      })
      .join('');
    box.classList.remove('hidden');
  }

  function setTripModalColor(colorKey) {
    const deps = getDeps();
    const validColor = deps?.TRIP_COVER_COLORS?.[colorKey] ? colorKey : 'sage';
    const hiddenInput = document.getElementById('trip-modal-color');
    if (hiddenInput) hiddenInput.value = validColor;
    document.querySelectorAll('#trip-color-picker [data-trip-color]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.tripColor === validColor);
    });
  }

  function updateTripModalRateHint() {
    const deps = getDeps();
    if (!deps) return;
    const hintEl = document.getElementById('trip-modal-rate-hint');
    const currencySel = document.getElementById('trip-modal-currency');
    if (!hintEl || !currencySel) return;

    const mode = document.getElementById('trip-modal-mode')?.value || 'create';
    const selectedCur = deps.CURRENCIES[currencySel.value] ? currencySel.value : 'MOP';
    const trip = deps.getActiveTrip();
    const homeCur = mode === 'edit' ? deps.getHomeCurrency() : 'MOP';

    if (mode === 'edit' && selectedCur === (trip.defaultCurrency || trip.localCurrency) && trip.rateSource === 'manual') {
      hintEl.textContent = `保留已自訂匯率：1 ${selectedCur} = ${trip.exchangeRate} ${homeCur}`;
      return;
    }
    if (selectedCur === homeCur) {
      hintEl.textContent = `同幣別 1 : 1 結算（${homeCur}）`;
      return;
    }
    const cached = deps.getCachedPairRate(homeCur, selectedCur);
    const rate = cached ? cached.rate : deps.getReferenceRate(selectedCur, homeCur);
    hintEl.textContent = `自動帶入參考匯率：1 ${selectedCur} ≈ ${rate} ${homeCur}`;
  }

  function openTripModal(mode = 'create') {
    const deps = getDeps();
    if (!deps) return;
    const modal = document.getElementById('trip-modal');
    if (!modal) return;
    populateTripModalSelects();
    hideCitySuggestions();

    const isEdit = mode === 'edit';
    document.getElementById('trip-modal-mode').value = isEdit ? 'edit' : 'create';
    document.getElementById('trip-modal-title').textContent = isEdit ? '編輯旅程資訊' : '新增旅程';
    document.getElementById('btn-submit-trip-modal').textContent = isEdit ? '儲存變更' : '建立旅程';
    const deleteTripBtn = document.getElementById('btn-delete-trip');
    if (deleteTripBtn) {
      deleteTripBtn.classList.toggle('hidden', !isEdit);
      deleteTripBtn.classList.toggle('inline-flex', isEdit);
    }
    const duplicateTripBtn = document.getElementById('btn-duplicate-trip');
    if (duplicateTripBtn) {
      duplicateTripBtn.classList.toggle('hidden', !isEdit);
      duplicateTripBtn.classList.toggle('inline-flex', isEdit);
    }

    const countrySel = document.getElementById('trip-modal-country');
    const currencySel = document.getElementById('trip-modal-currency');

    if (isEdit) {
      const trip = deps.getActiveTrip();
      document.getElementById('trip-modal-name').value = trip.title || '';
      document.getElementById('trip-modal-city').value = trip.destinationCity || '';
      if (countrySel) {
        if (trip.country && !Array.from(countrySel.options).some((o) => o.value === trip.country)) {
          const opt = document.createElement('option');
          opt.value = trip.country;
          opt.textContent = trip.country;
          countrySel.appendChild(opt);
        }
        countrySel.value = trip.country || '';
      }
      if (currencySel) {
        currencySel.value = trip.defaultCurrency || trip.localCurrency || 'JPY';
      }
      document.getElementById('trip-modal-start').value = trip.startDate || deps.formatDateInput(new Date());
      document.getElementById('trip-modal-end').value = trip.endDate || trip.startDate || deps.formatDateInput(new Date());
      document.getElementById('trip-modal-tag').value = trip.tag || '';
      setTripModalTravelers(deps.normalizeTripTravelers(trip));
      setTripModalColor(trip.coverColor || 'sage');
    } else {
      const today = new Date();
      const endObj = new Date(today);
      endObj.setDate(endObj.getDate() + 2);
      document.getElementById('trip-modal-name').value = '新旅程';
      document.getElementById('trip-modal-city').value = '';
      if (countrySel) countrySel.value = '';
      if (currencySel) currencySel.value = 'JPY';
      document.getElementById('trip-modal-start').value = deps.formatDateInput(today);
      document.getElementById('trip-modal-end').value = deps.formatDateInput(endObj);
      document.getElementById('trip-modal-tag').value = '自由行';
      setTripModalTravelers({ adults: 1, students: 0, children: 0 });
      setTripModalColor('sage');
    }

    updateTripModalRateHint();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.matchMedia?.('(pointer: fine)')?.matches && window.innerWidth >= 768) {
      setTimeout(() => {
        const nameInput = document.getElementById('trip-modal-name');
        if (nameInput) {
          nameInput.focus();
          if (!isEdit) nameInput.select();
        }
      }, 50);
    }
  }

  function closeTripModal() {
    hideCitySuggestions();
    const modal = document.getElementById('trip-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function openDeleteTripModal() {
    const deps = getDeps();
    if (!deps) return;
    const modal = document.getElementById('delete-trip-modal');
    if (!modal) return;
    const trip = deps.getActiveTrip();
    const store = deps.getStore();
    const titleEl = document.getElementById('delete-trip-modal-title');
    const descEl = document.getElementById('delete-trip-modal-desc');

    if (titleEl) {
      titleEl.textContent = `確定要刪除「${trip.title || '未命名旅程'}」嗎？`;
    }
    if (descEl) {
      const stats = `包含 ${trip.itinerary.length} 個行程景點、${trip.packing.length} 項行李與 ${trip.expenses.length} 筆旅費紀錄。`;
      const lastHint =
        store.trips.length <= 1
          ? '這是目前唯一的一趟旅程，刪除後系統將自動建立一趟空白新旅程。'
          : '此動作無法復原，建議先點擊右上角「匯出」備份。';
      descEl.textContent = `${stats}${lastHint}`;
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeDeleteTripModal() {
    const modal = document.getElementById('delete-trip-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // ==================== TRAVELER COUNTS & OPTIONAL AGES ====================
  function buildAgeOptionsHtml(selectedVal, allowAdultStudent) {
    let opts = `<option value="">未指定</option>`;
    if (allowAdultStudent) {
      opts += `<option value="18+"${selectedVal === '18+' ? ' selected' : ''}>18+ 在學</option>`;
    }
    for (let age = 0; age <= 17; age++) {
      const valStr = String(age);
      const label = age === 0 ? '0 歲（嬰兒）' : `${age} 歲`;
      opts += `<option value="${valStr}"${selectedVal === valStr ? ' selected' : ''}>${label}</option>`;
    }
    return opts;
  }

  function updateTripTravelerAgeHint(studentAges, childAges) {
    const hintEl = document.getElementById('trip-traveler-age-hint');
    if (!hintEl) return;
    const country = document.getElementById('trip-modal-country')?.value || '';
    const filledNums = [...studentAges, ...childAges]
      .filter((v) => v !== '' && v !== '18+' && Number.isFinite(Number(v)))
      .map(Number);
    const has18Plus = studentAges.includes('18+');

    if (filledNums.length === 0 && !has18Plus) {
      hintEl.textContent = '💡 依主要購票身分分組即可；選填歲數可自動提示當地交通與門票分界。';
      return;
    }

    const notes = [];
    if (country === '中國內地') {
      if (filledNums.some((a) => a < 2)) notes.push('未滿 2 歲屬嬰兒機票');
      if (filledNums.some((a) => a >= 2 && a < 12)) notes.push('2–11 歲多為機票兒童票');
      if (filledNums.some((a) => a >= 6 && a < 14)) notes.push('6–13 歲可買內地高鐵兒童票');
      if (filledNums.some((a) => a >= 12 && a < 18)) notes.push('12+ 機票／14+ 高鐵多算成人票，景區仍享未成年半價');
      if (has18Plus) notes.push('18+ 在學建議帶學生證備查');
    } else if (country === '日本') {
      if (filledNums.some((a) => a < 6)) notes.push('未滿 6 歲多數鐵道免票（不佔座）');
      if (filledNums.some((a) => a >= 6 && a < 12)) notes.push('6–11 歲（小學生）多為兒童半價');
      if (filledNums.some((a) => a >= 12 && a < 18)) notes.push('12 歲以上中學生起鐵道多算大人運賃，部分景點有中／高生票');
      if (has18Plus) notes.push('大學生部分美術館／設施需出示學生證');
    } else if (country === '韓國') {
      if (filledNums.some((a) => a < 6)) notes.push('未滿 6 歲多數大眾交通免費');
      if (filledNums.some((a) => a >= 6 && a < 13)) notes.push('6–12 歲多適用兒童票價');
      if (filledNums.some((a) => a >= 13 && a < 19)) notes.push('13–18 歲青少年交通卡／景區可享青少年優惠');
      if (has18Plus) notes.push('18+ 在學依各景點規定出示學生證');
    } else {
      if (filledNums.some((a) => a < 2)) notes.push('未滿 2 歲屬嬰兒機票');
      if (filledNums.some((a) => a >= 2 && a < 12)) notes.push('2–11 歲多適用航空與景區兒童票');
      if (filledNums.some((a) => a >= 12 && a < 18)) notes.push('12–17 歲多數機票算成人，景區可留意青少年／學生優惠');
      if (has18Plus) notes.push('18+ 在學建議隨身攜帶學生證');
    }

    hintEl.textContent = notes.length > 0
      ? `💡 ${country ? `${country}參考：` : '參考：'}${notes.join('；')}。`
      : '💡 各地區交通與景區年齡認定不同，建議行前再核對官網規定。';
  }

  function renderTripModalTravelerAges(students, children, studentAges = [], childAges = []) {
    const deps = getDeps();
    if (!deps) return;
    const wrapEl = document.getElementById('trip-traveler-ages-wrap');
    const listEl = document.getElementById('trip-traveler-ages-list');
    if (!wrapEl || !listEl) return;

    const totalMinorOrStudent = students + children;
    if (totalMinorOrStudent <= 0) {
      wrapEl.classList.add('hidden');
      listEl.innerHTML = '';
      return;
    }

    wrapEl.classList.remove('hidden');
    const normStu = deps.normalizeAgeList(studentAges, students, true);
    const normChi = deps.normalizeAgeList(childAges, children, false);
    const chips = [];

    for (let i = 0; i < students; i++) {
      chips.push(`
        <label class="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-cream-50 border border-cream-300 text-[11px] text-ink">
          <span class="text-ink-muted font-medium">青${i + 1}</span>
          <select data-traveler-age-role="student" data-traveler-age-idx="${i}" class="bg-transparent text-[11px] font-medium text-ink focus:outline-none cursor-pointer">
            ${buildAgeOptionsHtml(normStu[i], true)}
          </select>
        </label>
      `);
    }
    for (let i = 0; i < children; i++) {
      chips.push(`
        <label class="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-cream-50 border border-cream-300 text-[11px] text-ink">
          <span class="text-ink-muted font-medium">童${i + 1}</span>
          <select data-traveler-age-role="child" data-traveler-age-idx="${i}" class="bg-transparent text-[11px] font-medium text-ink focus:outline-none cursor-pointer">
            ${buildAgeOptionsHtml(normChi[i], false)}
          </select>
        </label>
      `);
    }
    listEl.innerHTML = chips.join('');
    updateTripTravelerAgeHint(normStu, normChi);
  }

  function readTripModalTravelerAges(students, children) {
    const studentAges = Array(students).fill('');
    const childAges = Array(children).fill('');
    document.querySelectorAll('#trip-traveler-ages-list [data-traveler-age-role]').forEach((sel) => {
      const role = sel.dataset.travelerAgeRole;
      const idx = Number(sel.dataset.travelerAgeIdx);
      if (role === 'student' && idx >= 0 && idx < students) {
        studentAges[idx] = sel.value || '';
      } else if (role === 'child' && idx >= 0 && idx < children) {
        childAges[idx] = sel.value || '';
      }
    });
    return { studentAges, childAges };
  }

  function setTripModalTravelers(t) {
    const safe = {
      adults: Math.max(1, Math.min(20, Number(t?.adults ?? 1) || 1)),
      students: Math.max(0, Math.min(20, Number(t?.students ?? 0) || 0)),
      children: Math.max(0, Math.min(20, Number(t?.children ?? 0) || 0)),
    };
    ['adults', 'students', 'children'].forEach((k) => {
      const inp = document.getElementById(`trip-traveler-${k}`);
      const valEl = document.getElementById(`trip-traveler-${k}-val`);
      if (inp) inp.value = String(safe[k]);
      if (valEl) valEl.textContent = String(safe[k]);
    });
    renderTripModalTravelerAges(
      safe.students,
      safe.children,
      t?.studentAges || [],
      t?.childAges || []
    );
  }

  function readTripModalTravelers() {
    const adults = Math.max(1, Number(document.getElementById('trip-traveler-adults')?.value) || 1);
    const students = Math.max(0, Number(document.getElementById('trip-traveler-students')?.value) || 0);
    const children = Math.max(0, Number(document.getElementById('trip-traveler-children')?.value) || 0);
    const { studentAges, childAges } = readTripModalTravelerAges(students, children);
    return { adults, students, children, studentAges, childAges };
  }

  function bindTripModalEvents() {
    if (bound) return;
    bound = true;

    document.getElementById('trip-modal')?.addEventListener('change', (e) => {
      if (e.target.matches('[data-traveler-age-role]') || e.target.id === 'trip-modal-country') {
        const cur = readTripModalTravelers();
        updateTripTravelerAgeHint(cur.studentAges, cur.childAges);
      }
    });

    document.getElementById('trip-modal')?.addEventListener('click', (e) => {
      const presetBtn = e.target.closest('[data-traveler-preset]');
      if (presetBtn) {
        const [a, s, c] = String(presetBtn.dataset.travelerPreset || '1,0,0').split(',').map(Number);
        const prev = readTripModalTravelers();
        setTripModalTravelers({
          adults: a,
          students: s,
          children: c,
          studentAges: prev.studentAges,
          childAges: prev.childAges,
        });
        return;
      }
      const stepBtn = e.target.closest('[data-traveler-step]');
      if (stepBtn) {
        const [key, deltaStr] = String(stepBtn.dataset.travelerStep || '').split(':');
        const delta = Number(deltaStr) || 0;
        const cur = readTripModalTravelers();
        if (key in cur) {
          cur[key] = Math.max(key === 'adults' ? 1 : 0, Math.min(20, cur[key] + delta));
          setTripModalTravelers(cur);
        }
      }
    });
  }

  function attach(deps) {
    d = deps;
    bindTripModalEvents();
  }

  window.TravelTripModal = {
    attach,
    populateTripModalSelects,
    hideCitySuggestions,
    applyCitySelection,
    renderCitySuggestions,
    setTripModalColor,
    updateTripModalRateHint,
    openTripModal,
    closeTripModal,
    openDeleteTripModal,
    closeDeleteTripModal,
    buildAgeOptionsHtml,
    updateTripTravelerAgeHint,
    renderTripModalTravelerAges,
    readTripModalTravelerAges,
    setTripModalTravelers,
    readTripModalTravelers,
  };

  if (window.TravelApp?._tripModalDeps) {
    attach(window.TravelApp._tripModalDeps);
  }
})();
