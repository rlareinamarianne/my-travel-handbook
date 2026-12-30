(() => {
  'use strict';

  /**
   * expenses.js — 旅費記帳本、多幣別控制與分齡票價計算機模組（window.TravelExpenses）
   * 負責記帳渲染、預算進度、分類分佈、幣別選擇器、即時換算預覽、分齡票價試算與記帳表單 CRUD。
   */

  const app = () => window.TravelApp;

  const EXPENSE_CATEGORIES = {
    餐飲美食: { color: 'bg-forest-rose', soft: 'bg-forest-rose-soft', text: 'text-forest-rose-dark' },
    交通移動: { color: 'bg-forest-slate', soft: 'bg-forest-slate-soft', text: 'text-forest-slate-dark' },
    住宿飯店: { color: 'bg-forest-lavender', soft: 'bg-forest-lavender-soft', text: 'text-ink-muted' },
    門票體驗: { color: 'bg-forest-sage', soft: 'bg-forest-sage-soft', text: 'text-forest-sage-dark' },
    伴手禮購物: { color: 'bg-forest-ochre', soft: 'bg-forest-ochre-soft', text: 'text-forest-ochre-dark' },
    其他: { color: 'bg-cream-300', soft: 'bg-cream-200', text: 'text-ink-muted' },
  };

  let expenseFareCalcMode = 'same';
  let expenseFareCalcRule = 'general';

  function updateQuickConvertDisplay() {
    const a = app();
    if (!a) return;
    const input = document.getElementById('quick-convert-input');
    const output = document.getElementById('quick-convert-output');
    if (!input || !output) return;
    const val = Number(input.value) || 0;
    const converted = val * a.getExchangeRate();
    output.textContent = a.formatMoney(converted, a.getHomeCurrency());
  }

  function updateExpenseFormPreview() {
    const a = app();
    if (!a) return;
    const CURRENCIES = a.CURRENCIES;
    const previewEl = document.getElementById('expense-conversion-preview');
    const amtInput = document.getElementById('expense-amount');
    const curSelect = document.getElementById('expense-currency');
    const curBadge = document.getElementById('expense-amount-currency-badge');
    if (!amtInput || !curSelect) return;

    const cur = CURRENCIES[curSelect.value] ? curSelect.value : a.getLocalCurrency();
    if (curBadge && CURRENCIES[cur]) {
      curBadge.textContent = cur;
    }

    if (!previewEl) return;
    const amt = Number(amtInput.value) || 0;

    const home = a.getHomeCurrency();
    if (amt > 0 && cur !== home) {
      const convertedHome = amt * a.getRateToHome(cur);
      previewEl.textContent = `約 ${a.formatCurrency(convertedHome)}`;
      previewEl.classList.remove('hidden');
    } else {
      previewEl.classList.add('hidden');
    }
  }

  function renderCurrencyControls() {
    const a = app();
    if (!a) return;
    const CURRENCIES = a.CURRENCIES;
    const trip = a.getState();
    const uiState = a.getUiState();
    const home = a.getHomeCurrency();
    const local = a.getLocalCurrency();
    const rate = a.getExchangeRate();

    const homeSel = document.getElementById('trip-home-currency');
    const localSel = document.getElementById('trip-local-currency');
    const rateInput = document.getElementById('trip-exchange-rate');
    const pairLabel = document.getElementById('rate-label-pair');
    const summaryText = document.getElementById('rate-summary-text');
    const budgetLabel = document.getElementById('trip-budget-label');
    const statusEl = document.getElementById('rate-sync-status');
    const resetRateBtn = document.getElementById('btn-reset-rate');
    const toggleCurrencyBody = document.getElementById('currency-bar-body');
    const toggleCurrencyLabel = document.getElementById('btn-toggle-currency-bar-label');
    const isSameCurrency = home === local;

    if (homeSel) homeSel.value = home;
    if (localSel) localSel.value = local;
    if (rateInput && document.activeElement !== rateInput) {
      rateInput.value = rate;
    }
    if (pairLabel) pairLabel.textContent = `1 ${local} = ? ${home}`;
    if (summaryText) {
      summaryText.textContent = isSameCurrency
        ? `幣別：${home} ${CURRENCIES[home]?.name || ''}`
        : `1 ${local} ≈ ${rate} ${home}`;
    }
    if (budgetLabel) budgetLabel.textContent = '旅費預算';
    if (resetRateBtn) {
      resetRateBtn.classList.toggle('hidden', isSameCurrency);
    }
    if (toggleCurrencyLabel && toggleCurrencyBody?.classList.contains('hidden')) {
      toggleCurrencyLabel.textContent = isSameCurrency ? '切換外幣／匯率 ▾' : '調整與試算 ▾';
    }

    if (statusEl) {
      if (isSameCurrency) {
        statusEl.textContent = '';
        statusEl.classList.add('hidden');
      } else {
        statusEl.classList.remove('hidden');
        if (trip.rateSource === 'live' && trip.rateUpdatedAt) {
          statusEl.textContent = `✓ 已同步即時匯率（${trip.rateUpdatedAt}）`;
          statusEl.className = 'text-[11px] font-medium text-forest-sage-dark';
        } else if (trip.rateSource === 'cache' && trip.rateUpdatedAt) {
          statusEl.textContent = `📦 快取匯率（${trip.rateUpdatedAt}）`;
          statusEl.className = 'text-[11px] font-medium text-forest-slate-dark';
        } else if (trip.rateSource === 'manual') {
          statusEl.textContent = '✎ 已手動微調匯率';
          statusEl.className = 'text-[11px] font-medium text-forest-ochre-dark';
        } else {
          statusEl.textContent = '點擊更新同步即時匯率';
          statusEl.className = 'text-[11px] font-medium text-ink-light';
        }
      }
    }

    // Sync expense form currency selector: auto-default to active trip's defaultCurrency on trip/currency change,
    // while keeping all currencies available for single-expense manual override without touching historical records
    const expCurSel = document.getElementById('expense-currency');
    if (expCurSel) {
      const prevVal = expCurSel.value;
      const tripChanged = uiState.lastExpenseCurrencyTripId !== trip.id;
      const defaultCurChanged = uiState.lastExpenseDefaultCurrency !== local;

      const options = [];
      const addedCodes = new Set();
      const pushOpt = (code, suffix = '') => {
        if (!CURRENCIES[code] || addedCodes.has(code)) return;
        addedCodes.add(code);
        options.push({
          code,
          label: `${code} ${CURRENCIES[code].name}${suffix}`,
        });
      };

      if (local !== home) {
        pushOpt(local, ' · 當地');
      }
      pushOpt(home, '');
      Object.keys(CURRENCIES).forEach((code) => pushOpt(code, ''));

      expCurSel.innerHTML = options
        .map((opt) => `<option value="${opt.code}">${opt.label}</option>`)
        .join('');

      const preferredDefault = local !== home ? local : home;
      if (tripChanged || defaultCurChanged || !prevVal || !addedCodes.has(prevVal)) {
        expCurSel.value = preferredDefault;
        uiState.lastExpenseCurrencyTripId = trip.id;
        uiState.lastExpenseDefaultCurrency = local;
      } else {
        expCurSel.value = prevVal;
      }
    }

    updateQuickConvertDisplay();
    updateExpenseFormPreview();
  }

  function renderExpenses() {
    const a = app();
    if (!a) return;
    renderCurrencyControls();

    const CURRENCIES = a.CURRENCIES;
    const trip = a.getState();
    const uiState = a.getUiState();
    const home = a.getHomeCurrency();
    const homeName = CURRENCIES[home]?.name || home;
    const local = a.getLocalCurrency();
    const totalHome = trip.expenses.reduce((sum, e) => sum + a.getExpenseInHomeCurrency(e), 0);
    const budget = Number(trip.budget) || 0;

    // Group expenses strictly by their recorded currency (never mix MOP/HKD raw numbers into local currency!)
    const byCurrency = new Map();
    for (const item of trip.expenses) {
      const code = CURRENCIES[item.currency] ? item.currency : local;
      const amt = Number(item.amount) || 0;
      const prev = byCurrency.get(code) || { raw: 0, homeVal: 0 };
      prev.raw += amt;
      prev.homeVal += a.getExpenseInHomeCurrency(item);
      byCurrency.set(code, prev);
    }

    const localEntry = byCurrency.get(local) || { raw: 0, homeVal: 0 };
    const primaryLabelEl = document.getElementById('expense-local-primary-label');
    const primaryTotalEl = document.getElementById('expense-local-primary-total');
    const localMopSubEl = document.getElementById('expense-local-mop-sub');
    const otherBoxEl = document.getElementById('expense-other-currencies-box');
    const subtotalsEl = document.getElementById('expense-currency-subtotals');
    const finalTotalBoxEl = document.getElementById('expense-final-total-box');
    const finalTotalLabelEl = document.getElementById('expense-final-total-label');

    // Section 2: Other currencies / pre-trip bookings (home currency, MOP, HKD, etc., kept separate from local currency sum)
    const otherCodes = Array.from(byCurrency.keys())
      .filter((c) => c !== local)
      .sort((aCode, bCode) => {
        if (aCode === home) return -1;
        if (bCode === home) return 1;
        if (aCode === 'MOP') return -1;
        if (bCode === 'MOP') return 1;
        if (aCode === 'HKD') return -1;
        if (bCode === 'HKD') return 1;
        return aCode.localeCompare(bCode);
      });

    // 同幣別且無混用其他外幣時，隱藏重複的綠色折合方塊，只保留單一清晰的總支出顯示
    const isSameCurrencySingle = local === home && otherCodes.length === 0;

    if (primaryLabelEl) {
      primaryLabelEl.textContent = isSameCurrencySingle
        ? '旅程總支出'
        : `當地貨幣支出小計（${CURRENCIES[local]?.name || local}）`;
    }
    if (primaryTotalEl) {
      primaryTotalEl.textContent =
        local === 'MOP' ? a.formatMopShort(localEntry.raw) : a.formatMoney(localEntry.raw, local);
    }
    if (localMopSubEl) {
      if (isSameCurrencySingle) {
        localMopSubEl.classList.add('hidden');
      } else {
        localMopSubEl.classList.remove('hidden');
        localMopSubEl.textContent =
          local === home ? `${homeName}原幣小計` : `折合約 ${a.formatShortAmount(localEntry.homeVal, home)}`;
      }
    }
    if (finalTotalBoxEl) {
      finalTotalBoxEl.classList.toggle('hidden', isSameCurrencySingle);
    }
    if (finalTotalLabelEl) {
      finalTotalLabelEl.textContent = `旅程總支出（折合${homeName}）`;
    }

    if (otherBoxEl && subtotalsEl) {
      if (otherCodes.length > 0) {
        subtotalsEl.innerHTML = otherCodes
          .map((code) => {
            const entry = byCurrency.get(code);
            const curName = CURRENCIES[code]?.name || code;
            if (code === home) {
              return `
                <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 min-w-0">
                  <span class="text-ink-muted min-w-0">${a.escapeHtml(code)} ${a.escapeHtml(curName)}（原幣）</span>
                  <span class="num-display font-semibold text-ink whitespace-nowrap">${a.escapeHtml(a.formatShortAmount(entry.raw, home))}</span>
                </div>
              `;
            }
            return `
              <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 min-w-0">
                <span class="text-ink-muted min-w-0">${a.escapeHtml(code)} ${a.escapeHtml(curName)}</span>
                <span class="num-display text-ink text-right min-w-0">
                  <span class="font-semibold whitespace-nowrap">${a.escapeHtml(a.formatMoney(entry.raw, code))}</span>
                  <span class="text-[11px] text-ink-muted ml-1 inline-block">（折合約 ${a.escapeHtml(a.formatShortAmount(entry.homeVal, home))}）</span>
                </span>
              </div>
            `;
          })
          .join('');
        otherBoxEl.classList.remove('hidden');
      } else {
        otherBoxEl.classList.add('hidden');
        subtotalsEl.innerHTML = '';
      }
    }

    // Section 3: Final Trip Total in Home Currency
    document.getElementById('expense-total-display').textContent = a.formatShortAmount(totalHome, home);
    document.getElementById('expense-count-badge').textContent = `共 ${trip.expenses.length} 筆紀錄`;

    const travelers = a.normalizeTripTravelers(trip);
    const perPersonEl = document.getElementById('expense-per-person-badge');
    if (perPersonEl) {
      if (travelers.total > 1 && totalHome > 0) {
        perPersonEl.textContent = `· 人均約 ${a.formatShortAmount(totalHome / travelers.total, home)} / 人`;
        perPersonEl.classList.remove('hidden');
      } else {
        perPersonEl.classList.add('hidden');
      }
    }
    const calcWrap = document.getElementById('expense-traveler-calc-wrap');
    if (calcWrap) {
      calcWrap.classList.toggle('hidden', travelers.total <= 1);
      if (travelers.total > 1) {
        const stuTags = (travelers.studentAges || []).map(a.formatTravelerAgeTag).filter(Boolean);
        const chiTags = (travelers.childAges || []).map(a.formatTravelerAgeTag).filter(Boolean);
        const allAgeTags = [...stuTags, ...chiTags];
        const sumEl = document.getElementById('expense-fare-calc-summary');
        if (sumEl) {
          sumEl.textContent = allAgeTags.length
            ? `(${a.formatTravelersSummary(travelers)} · ${allAgeTags.join(', ')})`
            : `(${a.formatTravelersSummary(travelers)})`;
        }
        updateExpenseFareCalcPreview();
      }
    }

    const localEqEl = document.getElementById('expense-local-equivalent');
    if (localEqEl) {
      if (local !== home) {
        localEqEl.textContent = `匯率 1 ${local} = ${a.getExchangeRate()} ${home}`;
      } else {
        localEqEl.textContent = '包含所有外幣折算合計';
      }
    }

    const budgetInput = document.getElementById('trip-budget-input');
    if (document.activeElement !== budgetInput) {
      budgetInput.value = budget > 0 ? budget : '';
    }

    const bar = document.getElementById('budget-progress-bar');
    const remainingText = document.getElementById('budget-remaining-text');
    const statusLabel = document.getElementById('budget-status-label');

    if (budget > 0) {
      const ratio = Math.min(Math.round((totalHome / budget) * 100), 100);
      const diff = budget - totalHome;
      bar.style.width = `${ratio}%`;
      if (diff >= 0) {
        bar.className = 'h-full rounded-full bg-forest-sage transition-all duration-500';
        statusLabel.textContent = `已使用預算 ${Math.round((totalHome / budget) * 100)}%`;
        remainingText.textContent = `尚餘 ${a.formatShortAmount(diff, home)}`;
        remainingText.className = 'num-display font-medium text-forest-sage-dark whitespace-nowrap';
      } else {
        bar.className = 'h-full rounded-full bg-forest-rose transition-all duration-500';
        statusLabel.textContent = '已超出預算';
        remainingText.textContent = `超支 ${a.formatShortAmount(Math.abs(diff), home)}`;
        remainingText.className = 'num-display font-medium text-forest-rose-dark whitespace-nowrap';
      }
    } else {
      bar.style.width = '0%';
      statusLabel.textContent = '尚未設定預算';
      remainingText.textContent = '可於右上方設定預算上限';
      remainingText.className = 'text-ink-light';
    }

    // Category Breakdown: Default to Local Currency (never mixing other currencies' raw numbers),
    // with 1-click toggle to All-in-Home view
    const modeToggle = document.getElementById('expense-breakdown-mode-toggle');
    const btnLocal = document.getElementById('btn-breakdown-local');
    const btnMop = document.getElementById('btn-breakdown-mop');
    const hintEl = document.getElementById('expense-breakdown-hint');
    const unitBadgeEl = document.getElementById('expense-breakdown-unit-badge');
    const effectiveMode = local === home ? 'mop' : uiState.expenseBreakdownMode;
    const displayUnitCode = effectiveMode === 'local' ? local : home;

    if (unitBadgeEl) {
      unitBadgeEl.textContent = `單位：${displayUnitCode}`;
    }
    if (modeToggle) {
      modeToggle.classList.toggle('hidden', local === home);
    }
    if (btnLocal && btnMop) {
      btnLocal.textContent = `當地 (${local})`;
      btnMop.textContent = `全幣別折合 ${home}`;
      const isLocalMode = effectiveMode === 'local';
      btnLocal.className = isLocalMode
        ? 'px-2.5 py-1 rounded-lg font-medium transition-colors bg-cream-50 text-ink shadow-xs'
        : 'px-2.5 py-1 rounded-lg font-medium transition-colors text-ink-muted hover:text-ink';
      btnMop.className = !isLocalMode
        ? 'px-2.5 py-1 rounded-lg font-medium transition-colors bg-cream-50 text-ink shadow-xs'
        : 'px-2.5 py-1 rounded-lg font-medium transition-colors text-ink-muted hover:text-ink';
    }
    if (hintEl) {
      if (local === home && otherCodes.length === 0) {
        hintEl.classList.add('hidden');
      } else if (effectiveMode === 'local' && otherCodes.length > 0) {
        hintEl.textContent = `不含 ${otherCodes.join(' / ')} 原幣，可切換「全幣別折合 ${home}」檢視全額`;
        hintEl.classList.remove('hidden');
      } else if (effectiveMode === 'mop' && (local !== home || otherCodes.length > 0)) {
        hintEl.textContent = `已將所有幣別依匯率折算為${homeName}統計`;
        hintEl.classList.remove('hidden');
      } else {
        hintEl.classList.add('hidden');
      }
    }

    const breakdownEl = document.getElementById('expense-category-breakdown');
    const categories = Object.keys(EXPENSE_CATEGORIES);
    breakdownEl.innerHTML = categories
      .map((cat) => {
        const meta = EXPENSE_CATEGORIES[cat];
        let amountDisplay = '';
        let pct = 0;

        if (effectiveMode === 'local') {
          const sumLocal = trip.expenses
            .filter((e) => e.category === cat && (CURRENCIES[e.currency] ? e.currency : local) === local)
            .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
          pct = localEntry.raw > 0 ? Math.round((sumLocal / localEntry.raw) * 100) : 0;
          amountDisplay = a.formatShortAmount(sumLocal, local);
        } else {
          const sumHome = trip.expenses
            .filter((e) => e.category === cat)
            .reduce((acc, e) => acc + a.getExpenseInHomeCurrency(e), 0);
          pct = totalHome > 0 ? Math.round((sumHome / totalHome) * 100) : 0;
          amountDisplay = a.formatShortAmount(sumHome, home);
        }

        return `
          <div class="rounded-2xl p-3 bg-cream-100/80 border border-cream-200 flex flex-col justify-between">
            <div class="flex items-center justify-between gap-1">
              <span class="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <span class="w-2 h-2 rounded-full ${meta.color}"></span>
                ${cat}
              </span>
              <span class="text-[11px] text-ink-light">${pct}%</span>
            </div>
            <div class="font-serif text-sm sm:text-base font-semibold text-ink mt-1.5">
              ${a.escapeHtml(amountDisplay)}
            </div>
          </div>
        `;
      })
      .join('');

    // Filter Pills
    const filterOptions = ['全部', ...categories];
    document.getElementById('expense-filter-pills').innerHTML = filterOptions
      .map((cat) => {
        const active = uiState.expenseFilter === cat;
        return `
          <button
            type="button"
            data-expense-filter="${cat}"
            class="px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-forest-sage text-white'
                : 'bg-cream-100 text-ink-muted border border-cream-300 hover:bg-cream-200'
            }"
          >
            ${cat}
          </button>
        `;
      })
      .join('');

    // Expense List
    const listEl = document.getElementById('expense-list-container');
    const filtered = (
      uiState.expenseFilter === '全部'
        ? trip.expenses
        : trip.expenses.filter((e) => e.category === uiState.expenseFilter)
    )
      .slice()
      .sort((aItem, bItem) => (bItem.date || '').localeCompare(aItem.date || ''));

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="py-10 text-center text-sm text-ink-muted">
          尚無旅費紀錄，開始記下旅途中的每一筆小確幸吧！
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const meta = EXPENSE_CATEGORIES[item.category] || EXPENSE_CATEGORIES['其他'];
        const itemCur = CURRENCIES[item.currency] ? item.currency : local;
        const convertedHome = a.getExpenseInHomeCurrency(item);
        const isNotHome = itemCur !== home;

        return `
          <div class="py-3.5 flex items-center justify-between gap-3 group">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-2.5 h-2.5 rounded-full ${meta.color} shrink-0"></span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-medium text-ink truncate">${a.escapeHtml(item.title)}</span>
                  <span class="text-[11px] px-2 py-0.5 rounded-full ${meta.soft} ${meta.text}">
                    ${a.escapeHtml(item.category)}
                  </span>
                </div>
                <div class="text-xs text-ink-light mt-0.5 flex items-center gap-2">
                  <span>${a.escapeHtml(item.date || '')}</span>
                  <span>·</span>
                  <span>${a.escapeHtml(item.method || '現金')}</span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0 max-w-full min-w-0">
              <div class="text-right min-w-0">
                <div class="num-display text-base sm:text-lg font-bold text-ink leading-tight whitespace-nowrap">
                  ${a.escapeHtml(itemCur === 'MOP' ? a.formatMopShort(item.amount) : a.formatMoney(item.amount, itemCur))}
                  ${
                    isNotHome
                      ? `<span class="text-[10px] font-medium text-ink-light ml-0.5">${a.escapeHtml(itemCur)}</span>`
                      : ''
                  }
                </div>
                ${
                  isNotHome
                    ? `<div class="num-display text-[11px] text-ink-muted mt-0.5 break-words">折合約 ${a.escapeHtml(a.formatShortAmount(convertedHome, home))}</div>`
                    : `<div class="text-[10px] text-ink-light mt-0.5">${a.escapeHtml(homeName)}結算</div>`
                }
              </div>
              <div class="flex items-center gap-0.5 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  data-edit-expense="${a.escapeHtml(item.id)}"
                  title="編輯紀錄"
                  class="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-cream-200 transition-colors"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                <button
                  type="button"
                  data-delete-expense="${a.escapeHtml(item.id)}"
                  title="刪除紀錄"
                  class="p-1.5 rounded-lg text-ink-muted hover:text-forest-rose-dark hover:bg-forest-rose-soft transition-colors"
                >
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function resetExpenseForm() {
    const a = app();
    if (!a) return;
    const trip = a.getState();
    const editIdEl = document.getElementById('expense-edit-id');
    if (editIdEl) editIdEl.value = '';
    const dateEl = document.getElementById('expense-date');
    if (dateEl) dateEl.value = trip.startDate || a.formatDateInput(new Date());
    const titleEl = document.getElementById('expense-title');
    if (titleEl) titleEl.value = '';
    const amtEl = document.getElementById('expense-amount');
    if (amtEl) amtEl.value = '';
    const formTitleEl = document.getElementById('expense-form-title');
    if (formTitleEl) formTitleEl.textContent = '新增一筆旅費';
    const submitBtn = document.getElementById('btn-submit-expense');
    if (submitBtn) submitBtn.textContent = '＋ 記帳';
    document.getElementById('btn-cancel-expense-edit')?.classList.add('hidden');
    updateExpenseFormPreview();
  }

  function prefillExpenseForm({ title = '', date = '', category = '', amount = '' } = {}) {
    const a = app();
    if (!a) return;
    a.switchMainTab('manager');
    a.switchSubTab('expenses');
    resetExpenseForm();

    const titleEl = document.getElementById('expense-title');
    const dateEl = document.getElementById('expense-date');
    const catEl = document.getElementById('expense-category');
    const curEl = document.getElementById('expense-currency');
    const amtEl = document.getElementById('expense-amount');

    if (titleEl && title) titleEl.value = String(title).trim();
    if (dateEl && /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) {
      dateEl.value = date;
    }
    if (catEl && category && Array.from(catEl.options).some((o) => o.value === category)) {
      catEl.value = category;
    }
    if (curEl) {
      const localCur = a.getLocalCurrency();
      if (Array.from(curEl.options).some((o) => o.value === localCur)) {
        curEl.value = localCur;
      }
    }
    const parsedAmt = Number(amount);
    if (amtEl) amtEl.value = Number.isFinite(parsedAmt) && parsedAmt > 0 ? String(parsedAmt) : '';
    updateExpenseFormPreview();

    requestAnimationFrame(() => {
      document.getElementById('expense-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      amtEl?.focus();
    });
  }

  function computeExpenseFareBuckets(trip, t, rule) {
    const a = app();
    const country = trip?.country || '';
    const stuAges = t.studentAges || [];
    const chiAges = t.childAges || [];
    const stuTags = stuAges.map(a.formatTravelerAgeTag).filter(Boolean);
    const chiTags = chiAges.map(a.formatTravelerAgeTag).filter(Boolean);

    if (rule === 'general') {
      const hasAnyAge = stuTags.length > 0 || chiTags.length > 0;
      const hint = hasAnyAge
        ? `💡 目前依旅程分組計算（${[...stuTags, ...chiTags].join('、')}）。若購買機票或高鐵，可切換上方「計費規則」自動重分。`
        : '';
      return {
        adultCount: t.adults,
        adultAges: [],
        midLabel: '學生單價',
        midCount: t.students,
        midAges: stuTags,
        midFactor: 0.8,
        midPlaceholder: '預設8折 · 免費填0',
        lowLabel: '兒童單價',
        lowCount: t.children,
        lowAges: chiTags,
        lowFactor: 0.5,
        lowPlaceholder: '預設5折 · 免費填0',
        freeLabel: '免票',
        freeCount: 0,
        freeAges: [],
        freeFactor: 0,
        freePlaceholder: '預設0',
        hint,
      };
    }

    const adultAges = [];
    const midAges = [];
    const lowAges = [];
    const freeAges = [];
    let adultCount = t.adults;
    let midCount = 0;
    let lowCount = 0;
    let freeCount = 0;
    let hasUnfilled = false;

    const classify = (rawAge, fallbackBucket) => {
      if (rawAge === '' || rawAge === null || rawAge === undefined) {
        hasUnfilled = true;
        if (fallbackBucket === 'mid') midCount += 1;
        else lowCount += 1;
        return;
      }
      if (rawAge === '18+') {
        adultCount += 1;
        adultAges.push('18+在學');
        return;
      }
      const age = Number(rawAge);
      if (rule === 'flight') {
        if (age >= 12) {
          adultCount += 1;
          adultAges.push(`${age}歲`);
        } else if (age >= 2) {
          lowCount += 1;
          lowAges.push(`${age}歲`);
        } else {
          freeCount += 1;
          freeAges.push(a.formatTravelerAgeTag(rawAge));
        }
      } else {
        // rail rule
        if (country === '中國內地') {
          if (age >= 14) {
            adultCount += 1;
            adultAges.push(`${age}歲`);
          } else if (age >= 6) {
            lowCount += 1;
            lowAges.push(`${age}歲`);
          } else {
            freeCount += 1;
            freeAges.push(a.formatTravelerAgeTag(rawAge));
          }
        } else if (country === '日本') {
          if (age >= 12) {
            adultCount += 1;
            adultAges.push(`${age}歲`);
          } else if (age >= 6) {
            lowCount += 1;
            lowAges.push(`${age}歲`);
          } else {
            freeCount += 1;
            freeAges.push(a.formatTravelerAgeTag(rawAge));
          }
        } else {
          if (age >= 19) {
            adultCount += 1;
            adultAges.push(`${age}歲`);
          } else if (age >= 13) {
            midCount += 1;
            midAges.push(`${age}歲`);
          } else if (age >= 6) {
            lowCount += 1;
            lowAges.push(`${age}歲`);
          } else {
            freeCount += 1;
            freeAges.push(a.formatTravelerAgeTag(rawAge));
          }
        }
      }
    };

    for (let i = 0; i < t.students; i++) classify(stuAges[i], 'mid');
    for (let i = 0; i < t.children; i++) classify(chiAges[i], 'low');

    let hint = '';
    if (rule === 'flight') {
      hint = '✈️ 機票規則：12 歲以上計入成人票、2–11 歲計為兒童票（預設75折）、0–1 歲計為嬰兒票（預設1折）。';
    } else if (country === '中國內地') {
      hint = '🚄 內地高鐵規則：14 歲以上成人票、6–13 歲兒童票（5折）、未滿 6 歲免票（不佔座預設 0）。';
    } else if (country === '日本') {
      hint = '🚄 日本鐵道規則：12 歲以上大人運賃、6–11 歲兒童半價、未滿 6 歲免票（預設 0）。';
    } else {
      hint = '🚄 鐵道通用規則：依各年齡層分組試算，免票兒童可直接填 0。';
    }
    if (hasUnfilled) hint += '（未填歲數的成員暫依原分組計算）';

    return {
      adultCount,
      adultAges,
      midLabel: rule === 'flight' ? '青年／未指定' : '青少年票',
      midCount,
      midAges,
      midFactor: rule === 'flight' ? 1 : 0.8,
      midPlaceholder: rule === 'flight' ? '未填歲數' : '預設8折',
      lowLabel: rule === 'flight' ? '兒童機票' : '兒童票',
      lowCount,
      lowAges,
      lowFactor: rule === 'flight' ? 0.75 : 0.5,
      lowPlaceholder: rule === 'flight' ? '預設75折 · 可自訂' : '預設5折 · 免費填0',
      freeLabel: rule === 'flight' ? '嬰兒票' : '免票兒童',
      freeCount,
      freeAges,
      freeFactor: rule === 'flight' ? 0.1 : 0,
      freePlaceholder: rule === 'flight' ? '預設1折 · 可填0' : '預設0',
      hint,
    };
  }

  function updateExpenseFareCalcPreview() {
    const a = app();
    if (!a) return 0;
    const trip = a.getState();
    const t = a.normalizeTripTravelers(trip);
    const adultPrice = Math.max(0, Number(document.getElementById('fare-calc-adult')?.value) || 0);
    const stuInput = document.getElementById('fare-calc-student');
    const chiInput = document.getElementById('fare-calc-child');
    const freeInput = document.getElementById('fare-calc-free');
    const ruleRow = document.getElementById('fare-calc-rule-row');
    const hintEl = document.getElementById('fare-calc-age-hint');

    const activeRule = expenseFareCalcMode === 'tiered' ? expenseFareCalcRule : 'general';
    const b = computeExpenseFareBuckets(trip, t, activeRule);

    if (ruleRow) {
      ruleRow.classList.toggle('hidden', expenseFareCalcMode !== 'tiered' || (t.students + t.children <= 0));
    }

    const setElText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setElText('fare-calc-adult-count', String(expenseFareCalcMode === 'same' ? t.total : b.adultCount));
    setElText('fare-calc-adult-ages', expenseFareCalcMode === 'tiered' && b.adultAges.length ? ` · 含${b.adultAges.join(', ')}` : '');

    setElText('fare-calc-student-label', b.midLabel);
    setElText('fare-calc-student-count', String(b.midCount));
    setElText('fare-calc-student-ages', b.midAges.length ? ` · ${b.midAges.join(', ')}` : '');
    if (stuInput) stuInput.placeholder = b.midPlaceholder;

    setElText('fare-calc-child-label', b.lowLabel);
    setElText('fare-calc-child-count', String(b.lowCount));
    setElText('fare-calc-child-ages', b.lowAges.length ? ` · ${b.lowAges.join(', ')}` : '');
    if (chiInput) chiInput.placeholder = b.lowPlaceholder;

    setElText('fare-calc-free-label', b.freeLabel);
    setElText('fare-calc-free-count', String(b.freeCount));
    setElText('fare-calc-free-ages', b.freeAges.length ? ` · ${b.freeAges.join(', ')}` : '');
    if (freeInput) freeInput.placeholder = b.freePlaceholder;

    document.getElementById('fare-calc-student-wrap')?.classList.toggle('hidden', expenseFareCalcMode !== 'tiered' || b.midCount <= 0);
    document.getElementById('fare-calc-child-wrap')?.classList.toggle('hidden', expenseFareCalcMode !== 'tiered' || b.lowCount <= 0);
    document.getElementById('fare-calc-free-wrap')?.classList.toggle('hidden', expenseFareCalcMode !== 'tiered' || b.freeCount <= 0);

    if (hintEl) {
      if (expenseFareCalcMode === 'tiered' && b.hint) {
        hintEl.textContent = b.hint;
        hintEl.classList.remove('hidden');
      } else {
        hintEl.textContent = '';
        hintEl.classList.add('hidden');
      }
    }

    const activeExpCur = document.getElementById('expense-currency')?.value || a.getLocalCurrency();
    const isZeroDecimalCur = ['JPY', 'KRW', 'VND', 'TWD'].includes(activeExpCur);
    const roundUnitPrice = (val) => (isZeroDecimalCur ? Math.round(val) : Math.round(val * 100) / 100);

    let total = 0;
    if (expenseFareCalcMode === 'same') {
      total = adultPrice * t.total;
      if (stuInput) stuInput.disabled = true;
      if (chiInput) chiInput.disabled = true;
      if (freeInput) freeInput.disabled = true;
    } else {
      if (stuInput) stuInput.disabled = false;
      if (chiInput) chiInput.disabled = false;
      if (freeInput) freeInput.disabled = false;
      const midPrice =
        stuInput && stuInput.value !== '' ? Math.max(0, Number(stuInput.value) || 0) : roundUnitPrice(adultPrice * b.midFactor);
      const lowPrice =
        chiInput && chiInput.value !== '' ? Math.max(0, Number(chiInput.value) || 0) : roundUnitPrice(adultPrice * b.lowFactor);
      const freePrice =
        freeInput && freeInput.value !== '' ? Math.max(0, Number(freeInput.value) || 0) : roundUnitPrice(adultPrice * b.freeFactor);
      total = adultPrice * b.adultCount + midPrice * b.midCount + lowPrice * b.lowCount + freePrice * b.freeCount;
    }
    const previewEl = document.getElementById('fare-calc-total-preview');
    const rounded = Math.round(total * 100) / 100;
    if (previewEl) previewEl.textContent = `合計：${rounded.toLocaleString()}`;
    return rounded;
  }

  let eventsBound = false;

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    // Currency & Exchange Rate Settings
    document.getElementById('trip-home-currency')?.addEventListener('change', (e) => {
      const a = app();
      const trip = a.getState();
      trip.homeCurrency = e.target.value;
      const cached = a.getCachedPairRate(trip.homeCurrency, a.getLocalCurrency());
      if (cached) {
        trip.exchangeRate = cached.rate;
        trip.rateUpdatedAt = cached.updatedAt;
        trip.rateSource = 'cache';
      } else {
        trip.exchangeRate = a.getReferenceRate(a.getLocalCurrency(), trip.homeCurrency);
        trip.rateSource = '';
      }
      a.saveState();
      a.renderAll();
      a.syncLiveExchangeRate({ allowCacheFallback: true });
    });

    document.getElementById('trip-local-currency')?.addEventListener('change', (e) => {
      const a = app();
      const trip = a.getState();
      trip.localCurrency = e.target.value;
      trip.defaultCurrency = e.target.value;
      const cached = a.getCachedPairRate(a.getHomeCurrency(), trip.localCurrency);
      if (cached) {
        trip.exchangeRate = cached.rate;
        trip.rateUpdatedAt = cached.updatedAt;
        trip.rateSource = 'cache';
      } else {
        trip.exchangeRate = a.getReferenceRate(trip.localCurrency, a.getHomeCurrency());
        trip.rateSource = '';
      }
      a.saveState();
      a.renderAll();
      a.syncLiveExchangeRate({ allowCacheFallback: true });
    });

    let rateInputTimer = null;
    document.getElementById('trip-exchange-rate')?.addEventListener('input', (e) => {
      const a = app();
      const val = Number(e.target.value);
      if (val > 0) {
        const trip = a.getState();
        trip.exchangeRate = val;
        trip.rateSource = 'manual';
        clearTimeout(rateInputTimer);
        rateInputTimer = setTimeout(() => {
          a.saveState();
          a.renderTripHeader();
          renderExpenses();
        }, 300);
      }
    });

    document.getElementById('btn-reset-rate')?.addEventListener('click', () => {
      app().syncLiveExchangeRate({ allowCacheFallback: false });
    });

    document.getElementById('quick-convert-input')?.addEventListener('input', updateQuickConvertDisplay);
    document.getElementById('expense-amount')?.addEventListener('input', updateExpenseFormPreview);
    document.getElementById('expense-currency')?.addEventListener('change', updateExpenseFormPreview);

    // Expenses: Budget, Add/Edit, Delete, Filter
    let budgetInputTimer = null;
    document.getElementById('trip-budget-input')?.addEventListener('input', (e) => {
      const a = app();
      const trip = a.getState();
      trip.budget = Math.max(0, Number(e.target.value) || 0);
      clearTimeout(budgetInputTimer);
      budgetInputTimer = setTimeout(() => {
        a.saveState();
        renderExpenses();
      }, 300);
    });

    document.getElementById('expense-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const a = app();
      const trip = a.getState();
      const editId = document.getElementById('expense-edit-id').value;
      const currency = document.getElementById('expense-currency')?.value || a.getHomeCurrency();
      const rateToHome = a.getRateToHome(currency);

      const parsedAmt = Number(document.getElementById('expense-amount').value);
      const expenseData = {
        date: document.getElementById('expense-date').value,
        category: document.getElementById('expense-category').value,
        title: document.getElementById('expense-title').value.trim(),
        amount: Number.isFinite(parsedAmt) && parsedAmt > 0 ? Math.round(parsedAmt * 100) / 100 : 0,
        currency,
        rateToHome,
        method: document.getElementById('expense-method').value,
      };

      if (!expenseData.title) return;
      if (!expenseData.amount) {
        a.showToast('請輸入大於 0 的有效金額', 'error');
        return;
      }

      if (editId) {
        const idx = trip.expenses.findIndex((item) => item.id === editId);
        if (idx !== -1) {
          trip.expenses[idx] = { ...trip.expenses[idx], ...expenseData };
          a.showToast('已更新旅費紀錄', 'success');
        }
        resetExpenseForm();
      } else {
        trip.expenses.push({ id: a.uid('exp'), ...expenseData });
        document.getElementById('expense-title').value = '';
        document.getElementById('expense-amount').value = '';
        updateExpenseFormPreview();
        a.showToast('已新增一筆旅費', 'success');
      }

      a.saveState();
      a.renderTripHeader();
      renderExpenses();
    });

    document.getElementById('btn-cancel-expense-edit')?.addEventListener('click', resetExpenseForm);

    document.getElementById('expense-breakdown-mode-toggle')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-breakdown-mode]');
      if (!btn) return;
      app().getUiState().expenseBreakdownMode = btn.dataset.breakdownMode === 'mop' ? 'mop' : 'local';
      renderExpenses();
    });

    document.getElementById('expense-filter-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-expense-filter]');
      if (!btn) return;
      app().getUiState().expenseFilter = btn.dataset.expenseFilter;
      renderExpenses();
    });

    document.getElementById('expense-list-container')?.addEventListener('click', (e) => {
      const a = app();
      const CURRENCIES = a.CURRENCIES;
      const trip = a.getState();
      const editBtn = e.target.closest('[data-edit-expense]');
      if (editBtn) {
        const item = trip.expenses.find((x) => x.id === editBtn.dataset.editExpense);
        if (!item) return;
        document.getElementById('expense-edit-id').value = item.id;
        document.getElementById('expense-date').value = item.date || trip.startDate;
        document.getElementById('expense-category').value = item.category || '餐飲美食';
        document.getElementById('expense-title').value = item.title || '';
        document.getElementById('expense-amount').value = item.amount || '';
        const curSel = document.getElementById('expense-currency');
        if (curSel && item.currency) {
          if (!Array.from(curSel.options).some((o) => o.value === item.currency) && CURRENCIES[item.currency]) {
            const opt = document.createElement('option');
            opt.value = item.currency;
            opt.textContent = `${item.currency} ${CURRENCIES[item.currency].name}`;
            curSel.appendChild(opt);
          }
          curSel.value = item.currency;
        }
        document.getElementById('expense-method').value = item.method || '現金';
        document.getElementById('expense-form-title').textContent = '編輯旅費紀錄';
        document.getElementById('btn-submit-expense').textContent = '更新';
        document.getElementById('btn-cancel-expense-edit').classList.remove('hidden');
        updateExpenseFormPreview();
        document.getElementById('expense-title').focus();
        return;
      }

      const delBtn = e.target.closest('[data-delete-expense]');
      if (delBtn) {
        const id = delBtn.dataset.deleteExpense;
        const origIdx = trip.expenses.findIndex((x) => x.id === id);
        if (origIdx === -1) return;
        const removedItem = JSON.parse(JSON.stringify(trip.expenses[origIdx]));
        const targetTripId = trip.id;
        let undone = false;

        trip.expenses.splice(origIdx, 1);
        if (document.getElementById('expense-edit-id').value === id) {
          resetExpenseForm();
        }
        a.saveState();
        a.renderTripHeader();
        renderExpenses();
        a.showToast(`已刪除「${removedItem.title || '旅費紀錄'}」`, 'info', {
          actionLabel: '復原',
          durationMs: 5500,
          onAction: () => {
            if (undone) return;
            undone = true;
            const activeTrip = a.getState();
            if (!activeTrip || activeTrip.id !== targetTripId) return;
            if (!Array.isArray(activeTrip.expenses)) activeTrip.expenses = [];
            if (!activeTrip.expenses.some((x) => x.id === removedItem.id)) {
              const insertAt = Math.min(origIdx, activeTrip.expenses.length);
              activeTrip.expenses.splice(insertAt, 0, removedItem);
            }
            a.saveState();
            a.renderTripHeader();
            renderExpenses();
            a.showToast('已復原該筆旅費紀錄', 'success');
          },
        });
      }
    });

    // Multi-Traveler Fare Calculator
    document.getElementById('btn-toggle-expense-fare-calc')?.addEventListener('click', () => {
      const panel = document.getElementById('expense-fare-calc-panel');
      const btn = document.getElementById('btn-toggle-expense-fare-calc');
      if (!panel || !btn) return;
      const willOpen = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !willOpen);
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) updateExpenseFareCalcPreview();
    });

    document.getElementById('expense-fare-calc-panel')?.addEventListener('click', (e) => {
      const modeBtn = e.target.closest('[data-fare-mode]');
      if (modeBtn) {
        expenseFareCalcMode = modeBtn.dataset.fareMode === 'tiered' ? 'tiered' : 'same';
        document.querySelectorAll('#expense-fare-calc-panel [data-fare-mode]').forEach((b) => {
          const act = b.dataset.fareMode === expenseFareCalcMode;
          b.classList.toggle('bg-forest-sage', act);
          b.classList.toggle('text-white', act);
          b.classList.toggle('text-ink-muted', !act);
        });
        updateExpenseFareCalcPreview();
        return;
      }
      const ruleBtn = e.target.closest('[data-fare-rule]');
      if (ruleBtn) {
        const nextRule = ruleBtn.dataset.fareRule;
        expenseFareCalcRule = nextRule === 'flight' || nextRule === 'rail' ? nextRule : 'general';
        ['fare-calc-student', 'fare-calc-child', 'fare-calc-free'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        document.querySelectorAll('#expense-fare-calc-panel [data-fare-rule]').forEach((b) => {
          const act = b.dataset.fareRule === expenseFareCalcRule;
          b.classList.toggle('bg-forest-sage', act);
          b.classList.toggle('text-white', act);
          b.classList.toggle('bg-cream-50', !act);
          b.classList.toggle('border', !act);
          b.classList.toggle('border-cream-300', !act);
          b.classList.toggle('text-ink-muted', !act);
        });
        updateExpenseFareCalcPreview();
      }
    });

    document.getElementById('expense-fare-calc-panel')?.addEventListener('input', updateExpenseFareCalcPreview);

    document.getElementById('btn-apply-fare-calc')?.addEventListener('click', () => {
      const total = updateExpenseFareCalcPreview();
      const amtInput = document.getElementById('expense-amount');
      if (amtInput && total > 0) {
        amtInput.value = String(total);
        updateExpenseFormPreview();
        amtInput.focus();
        app().showToast(`已代入全團試算金額：${total.toLocaleString()}`, 'success');
      }
    });
  }

  window.TravelExpenses = {
    EXPENSE_CATEGORIES,
    render: renderExpenses,
    renderCurrencyControls,
    updateQuickConvertDisplay,
    updateExpenseFormPreview,
    resetExpenseForm,
    prefillExpenseForm,
    computeExpenseFareBuckets,
    updateExpenseFareCalcPreview,
    bindEvents,
  };
})();
