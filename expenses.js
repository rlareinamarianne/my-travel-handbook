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

  const LAST_EXPENSE_PREFS_KEY = 'travel_handbook_last_expense_prefs_v1';
  const POOL_PAYER_ID = '__POOL__';

  let expenseFareCalcMode = 'same';
  let expenseFareCalcRule = 'general';
  let hasUserPickedExpenseCategory = false;
  let hasUserPickedExpensePhase = false;
  let expenseScopeFilter = 'all'; // 'all' | 'shared' | 'personal'
  let expensePhaseFilter = 'all'; // 'all' | 'on_trip' | 'pre_trip'
  let expenseSearchQuery = '';
  let expenseCustomParticipants = new Set();

  function loadLastExpensePrefs(tripId) {
    if (!tripId) return null;
    try {
      const raw = localStorage.getItem(LAST_EXPENSE_PREFS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed[tripId] || null : null;
    } catch {
      return null;
    }
  }

  function saveLastExpensePrefs(tripId, { method = '', currency = '', payer = '' } = {}) {
    if (!tripId) return;
    try {
      const raw = localStorage.getItem(LAST_EXPENSE_PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const storeObj = parsed && typeof parsed === 'object' ? parsed : {};
      const prev = storeObj[tripId] || {};
      storeObj[tripId] = {
        method: String(method || prev.method || '').trim(),
        currency: String(currency || prev.currency || '').trim(),
        payer: String(payer || prev.payer || '').trim(),
      };
      localStorage.setItem(LAST_EXPENSE_PREFS_KEY, JSON.stringify(storeObj));
    } catch {
      // Ignore storage quota/private mode errors
    }
  }

  function getTripMemberNames(trip) {
    const a = app();
    const travelers = a ? a.normalizeTripTravelers(trip) : { total: 1 };
    const total = Math.max(1, Math.min(20, Number(travelers.total) || 1));
    const saved = Array.isArray(trip?.travelerNames) ? trip.travelerNames : [];
    const result = [];
    const used = new Set();
    for (let i = 0; i < total; i++) {
      let name = String(saved[i] || '').trim();
      if (!name) name = i === 0 ? '我' : `旅伴 ${i + 1}`;
      let unique = name;
      let suffix = 2;
      while (used.has(unique)) {
        unique = `${name}${suffix++}`;
      }
      used.add(unique);
      result.push(unique);
    }
    return result;
  }

  function normalizeExpenseSplit(item, members) {
    const list = Array.isArray(members) && members.length > 0 ? members : ['我'];
    const rawPayer = String(item?.payer || '').trim();
    const payer =
      rawPayer === POOL_PAYER_ID
        ? POOL_PAYER_ID
        : list.includes(rawPayer)
          ? rawPayer
          : list[0];

    const rawMode = String(item?.splitMode || '').trim();
    const splitMode = rawMode === 'personal' || rawMode === 'custom' ? rawMode : 'equal';

    let splitAmong = list.slice();
    if (splitMode === 'personal') {
      splitAmong = [payer === POOL_PAYER_ID ? list[0] : payer];
    } else if (splitMode === 'custom') {
      const valid = Array.isArray(item?.splitAmong)
        ? item.splitAmong.filter((m) => list.includes(m))
        : [];
      splitAmong = valid.length > 0 ? Array.from(new Set(valid)) : list.slice();
    }
    return { payer, splitMode, splitAmong };
  }

  function computeTripSettlement(trip) {
    const a = app();
    const members = getTripMemberNames(trip);
    const home = a ? a.getHomeCurrency() : 'MOP';
    const isZeroDecimal = ['JPY', 'KRW', 'VND', 'TWD'].includes(home);
    const roundVal = (n) => (isZeroDecimal ? Math.round(n) : Math.round(n * 100) / 100);
    const eps = isZeroDecimal ? 1 : 0.05;

    const paidMap = new Map(members.map((m) => [m, 0]));
    const owedMap = new Map(members.map((m) => [m, 0]));
    const personalMap = new Map(members.map((m) => [m, 0]));
    let sharedTotalHome = 0;
    let personalTotalHome = 0;
    let poolPaidHome = 0;

    for (const item of Array.isArray(trip?.expenses) ? trip.expenses : []) {
      const homeVal = a ? a.getExpenseInHomeCurrency(item) : Number(item?.amount) || 0;
      if (!(homeVal > 0)) continue;
      const { payer, splitMode, splitAmong } = normalizeExpenseSplit(item, members);

      if (splitMode === 'personal') {
        personalTotalHome += homeVal;
        const owner = payer === POOL_PAYER_ID ? members[0] : payer;
        personalMap.set(owner, (personalMap.get(owner) || 0) + homeVal);
        continue;
      }

      sharedTotalHome += homeVal;
      if (payer === POOL_PAYER_ID) {
        poolPaidHome += homeVal;
        continue;
      }

      paidMap.set(payer, (paidMap.get(payer) || 0) + homeVal);
      const participants = splitAmong.length > 0 ? splitAmong : members;
      const perShare = homeVal / participants.length;
      for (const m of participants) {
        owedMap.set(m, (owedMap.get(m) || 0) + perShare);
      }
    }

    const balances = members.map((name) => {
      const paid = paidMap.get(name) || 0;
      const owed = owedMap.get(name) || 0;
      const personal = personalMap.get(name) || 0;
      return {
        name,
        paidHome: roundVal(paid),
        owedHome: roundVal(owed),
        personalHome: roundVal(personal),
        netHome: roundVal(paid - owed),
      };
    });

    // Minimum-transfer greedy settlement (debtors pay creditors)
    const creditors = balances
      .filter((b) => b.netHome > eps)
      .map((b) => ({ name: b.name, remain: b.netHome }))
      .sort((x, y) => y.remain - x.remain);
    const debtors = balances
      .filter((b) => b.netHome < -eps)
      .map((b) => ({ name: b.name, remain: -b.netHome }))
      .sort((x, y) => y.remain - x.remain);

    const transfers = [];
    let ci = 0;
    let di = 0;
    while (ci < creditors.length && di < debtors.length) {
      const cred = creditors[ci];
      const debt = debtors[di];
      const amt = roundVal(Math.min(cred.remain, debt.remain));
      if (amt >= eps) {
        transfers.push({ from: debt.name, to: cred.name, amount: amt });
      }
      cred.remain = roundVal(cred.remain - amt);
      debt.remain = roundVal(debt.remain - amt);
      if (cred.remain < eps) ci++;
      if (debt.remain < eps) di++;
    }

    return {
      members,
      balances,
      transfers,
      sharedTotalHome: roundVal(sharedTotalHome),
      personalTotalHome: roundVal(personalTotalHome),
      poolPaidHome: roundVal(poolPaidHome),
    };
  }

  function renameTripMembers(trip, rawNames) {
    if (!trip || !Array.isArray(rawNames)) return false;
    const oldNames = getTripMemberNames(trip);
    const nextNames = [];
    const used = new Set();
    for (let i = 0; i < oldNames.length; i++) {
      let clean = String(rawNames[i] || '').trim().slice(0, 16);
      if (!clean) clean = i === 0 ? '我' : `旅伴 ${i + 1}`;
      let unique = clean;
      let suffix = 2;
      while (used.has(unique)) {
        unique = `${clean}${suffix++}`;
      }
      used.add(unique);
      nextNames.push(unique);
    }

    const renameMap = new Map();
    oldNames.forEach((oldN, idx) => {
      if (oldN !== nextNames[idx]) renameMap.set(oldN, nextNames[idx]);
    });

    trip.travelerNames = nextNames;
    if (renameMap.size > 0 && Array.isArray(trip.expenses)) {
      for (const exp of trip.expenses) {
        if (exp.payer && renameMap.has(exp.payer)) {
          exp.payer = renameMap.get(exp.payer);
        }
        if (Array.isArray(exp.splitAmong)) {
          exp.splitAmong = exp.splitAmong.map((m) => renameMap.get(m) || m);
        }
      }
    }
    return true;
  }

  function isValidIsoDate(val) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(val || '').trim());
  }

  function isBeforeTripStart(trip, isoDate = null) {
    const a = app();
    const targetIso = isValidIsoDate(isoDate) ? String(isoDate).trim() : a ? a.formatDateInput(new Date()) : '';
    const startIso = String(trip?.startDate || '').trim();
    return Boolean(isValidIsoDate(targetIso) && isValidIsoDate(startIso) && targetIso < startIso);
  }

  function resolveExpensePhase(item, trip = null) {
    const explicit = String(item?.phase || '').trim();
    if (explicit === 'pre_trip' || explicit === 'on_trip') return explicit;
    const activeTrip = trip || app()?.getState?.();
    if (isValidIsoDate(item?.date) && isBeforeTripStart(activeTrip, item.date)) {
      return 'pre_trip';
    }
    return 'on_trip';
  }

  function getDefaultExpensePhase(trip) {
    return isBeforeTripStart(trip) ? 'pre_trip' : 'on_trip';
  }

  function setExpenseFormPhase(phase, { manual = false } = {}) {
    const normalized = phase === 'pre_trip' ? 'pre_trip' : 'on_trip';
    const hiddenEl = document.getElementById('expense-phase');
    if (hiddenEl) hiddenEl.value = normalized;
    const selector = document.getElementById('expense-phase-selector');
    if (selector) {
      selector.querySelectorAll('[data-expense-phase]').forEach((btn) => {
        const active = btn.dataset.expensePhase === normalized;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.className = active
          ? 'px-2.5 py-1 rounded-lg font-medium transition-colors bg-cream-50 text-ink shadow-xs whitespace-nowrap'
          : 'px-2.5 py-1 rounded-lg font-medium transition-colors text-ink-muted hover:text-ink whitespace-nowrap';
      });
    }
    if (manual) {
      hasUserPickedExpensePhase = true;
    }
  }

  function getDefaultExpenseDate(trip) {
    const a = app();
    const todayIso = a ? a.formatDateInput(new Date()) : '';
    const startIso = String(trip?.startDate || '').trim();
    const endIso = String(trip?.endDate || startIso).trim();
    if (todayIso && startIso && todayIso < startIso) {
      return todayIso;
    }
    if (todayIso && startIso && endIso && todayIso >= startIso && todayIso <= endIso) {
      return todayIso;
    }
    const activeDay = a?.getActiveDay?.() || 1;
    const activeDayIso = a?.getIsoDateForDay?.(activeDay, trip);
    if (activeDayIso) return activeDayIso;
    return startIso || todayIso;
  }

  function getDayNumberForIsoDate(trip, isoDate) {
    const startIso = String(trip?.startDate || '').trim();
    if (!startIso || !/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ''))) return null;
    const s = new Date(`${startIso}T12:00:00`);
    const t = new Date(`${isoDate}T12:00:00`);
    if (Number.isNaN(s.getTime()) || Number.isNaN(t.getTime())) return null;
    const diff = Math.round((t.getTime() - s.getTime()) / 86400000) + 1;
    const totalDays = app()?.getTripDays?.() || 1;
    return diff >= 1 && diff <= totalDays ? diff : null;
  }

  function normalizeArithmeticInput(rawExpr) {
    return String(rawExpr ?? '')
      .trim()
      .replace(/[＋]/g, '+')
      .replace(/[－—–]/g, '-')
      .replace(/[×✕＊]/g, '*')
      .replace(/[÷／]/g, '/')
      .replace(/[（]/g, '(')
      .replace(/[）]/g, ')')
      .replace(/[,，\s]/g, '');
  }

  function hasArithmeticOperator(rawExpr) {
    const s = normalizeArithmeticInput(rawExpr);
    if (!s) return false;
    return /[+*/()]/.test(s) || /.+-/.test(s);
  }

  /**
   * Pure recursive-descent arithmetic evaluator (no eval / no Function).
   * Supports +, -, *, /, parentheses, unary +/-, and decimals.
   * Returns a positive number rounded to 2 decimal places, or null if invalid.
   */
  function evaluateSafeArithmetic(rawExpr) {
    const s = normalizeArithmeticInput(rawExpr);
    if (!s || s.length > 80) return null;
    if (!/^[0-9.+\-*/()]+$/.test(s)) return null;

    let pos = 0;

    function parseExpression() {
      let left = parseTerm();
      if (left === null) return null;
      while (pos < s.length && (s[pos] === '+' || s[pos] === '-')) {
        const op = s[pos++];
        const right = parseTerm();
        if (right === null) return null;
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseFactor();
      if (left === null) return null;
      while (pos < s.length && (s[pos] === '*' || s[pos] === '/')) {
        const op = s[pos++];
        const right = parseFactor();
        if (right === null) return null;
        if (op === '/') {
          if (right === 0) return null;
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parseFactor() {
      if (pos >= s.length) return null;
      if (s[pos] === '+') {
        pos++;
        return parseFactor();
      }
      if (s[pos] === '-') {
        pos++;
        const val = parseFactor();
        return val === null ? null : -val;
      }
      if (s[pos] === '(') {
        pos++;
        const val = parseExpression();
        if (val === null || s[pos] !== ')') return null;
        pos++;
        return val;
      }
      const start = pos;
      let dotCount = 0;
      while (pos < s.length && (/[0-9]/.test(s[pos]) || s[pos] === '.')) {
        if (s[pos] === '.') dotCount++;
        pos++;
      }
      if (pos === start || dotCount > 1) return null;
      const numStr = s.slice(start, pos);
      if (numStr === '.') return null;
      const num = Number(numStr);
      return Number.isFinite(num) ? num : null;
    }

    const result = parseExpression();
    if (result === null || pos !== s.length || !Number.isFinite(result) || result <= 0) {
      return null;
    }
    return Math.round(result * 100) / 100;
  }

  function inferExpenseCategoryFromTitle(rawTitle) {
    const t = String(rawTitle || '').trim();
    if (!t) return null;
    if (/酒店|飯店|饭店|民宿|旅館|旅馆|住宿|房費|房费|青旅|溫泉旅館|hotel|hostel|airbnb/i.test(t)) {
      return '住宿飯店';
    }
    if (/地鐵|地铁|捷運|捷运|高鐵|高铁|火車|火车|巴士|公車|公车|的士|計程車|计程车|打車|打车|機票|机票|機場|机场|交通卡|西瓜卡|suica|icoca|八達通|船票|停車|停车|過路費|过路费|油費|油费|租車|租车|uber|taxi|metro|train|bus|車資|车资/i.test(t)) {
      return '交通移動';
    }
    if (/門票|门票|入場|入场|展覽|展览|博物館|博物馆|樂園|乐园|景點|景点|體驗|体验|和服|纜車|缆车|展望台|觀光|观光|ticket|museum|pass|周遊券/i.test(t)) {
      return '門票體驗';
    }
    if (/伴手禮|伴手礼|手信|藥妝|药妆|百貨|百货|購物|购物|衣服|鞋|袋|包|免稅|免税|超市|唐吉訶德|紀念品|纪念品|outlet|shopping|買|买/i.test(t)) {
      return '伴手禮購物';
    }
    if (/拉麵|拉面|咖啡|cafe|coffee|餐廳|餐厅|居酒屋|燒肉|烧肉|壽司|寿司|火鍋|火锅|麵|面|茶|甜點|甜品|麵包|面包|便利店|早餐|午餐|晚餐|宵夜|飲料|饮料|奶茶|雪糕|冰|食|吃|餐|ramen|meal|food|lunch|dinner|breakfast/i.test(t)) {
      return '餐飲美食';
    }
    return null;
  }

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
    const rawVal = amtInput.value;
    const isExpr = hasArithmeticOperator(rawVal);
    const amt = evaluateSafeArithmetic(rawVal) || 0;
    const home = a.getHomeCurrency();

    if (amt > 0) {
      const bits = [];
      if (isExpr) {
        bits.push(`= ${a.formatMoney(amt, cur)}`);
      }
      if (cur !== home) {
        const convertedHome = amt * a.getRateToHome(cur);
        bits.push(`約 ${a.formatCurrency(convertedHome)}`);
      }
      if (bits.length > 0) {
        previewEl.textContent = bits.join(' · ');
        previewEl.classList.remove('hidden');
        return;
      }
    }
    previewEl.classList.add('hidden');
  }

  function renderQuickCurrencyPills() {
    const a = app();
    if (!a) return;
    const container = document.getElementById('expense-quick-currency-pills');
    const expCurSel = document.getElementById('expense-currency');
    if (!container || !expCurSel) return;
    const CURRENCIES = a.CURRENCIES || {};
    const home = a.getHomeCurrency();
    const local = a.getLocalCurrency();
    const activeCur = expCurSel.value || local;

    const candidates = [local, home];
    if (home === 'MOP' && local !== 'HKD') candidates.push('HKD');
    else if (home === 'HKD' && local !== 'MOP') candidates.push('MOP');
    const unique = Array.from(new Set(candidates.filter((c) => CURRENCIES[c])));
    if (unique.length < 2) {
      container.innerHTML = '';
      container.classList.add('hidden');
      return;
    }
    container.classList.remove('hidden');
    container.innerHTML = unique
      .map((code) => {
        const isActive = code === activeCur;
        return `
          <button
            type="button"
            data-quick-currency="${a.escapeHtml(code)}"
            class="px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              isActive
                ? 'bg-forest-sage text-white shadow-xs'
                : 'bg-cream-100 text-ink-muted border border-cream-300/85 hover:bg-cream-200 hover:text-ink'
            }"
          >
            ${a.escapeHtml(code)}
          </button>
        `;
      })
      .join('');
  }

  function renderSplitFormControls(trip, { forceReset = false, presetPayer = '', presetMode = '', presetParticipants = null } = {}) {
    const a = app();
    if (!a) return;
    const travelers = a.normalizeTripTravelers(trip);
    const splitRow = document.getElementById('expense-split-row');
    if (!splitRow) return;
    if (travelers.total <= 1) {
      splitRow.classList.add('hidden');
      return;
    }
    splitRow.classList.remove('hidden');

    const members = getTripMemberNames(trip);
    const payerSel = document.getElementById('expense-payer');
    const modeSel = document.getElementById('expense-split-mode');
    const partWrap = document.getElementById('expense-split-participants-wrap');
    const partList = document.getElementById('expense-split-participants');

    if (payerSel) {
      const prevPayer = payerSel.value;
      const savedPrefs = loadLastExpensePrefs(trip.id);
      const opts = members.map((m) => `<option value="${a.escapeHtml(m)}">${a.escapeHtml(m)}</option>`);
      opts.push(`<option value="${POOL_PAYER_ID}">公費池</option>`);
      payerSel.innerHTML = opts.join('');

      const targetPayer =
        presetPayer ||
        (!forceReset && prevPayer && (prevPayer === POOL_PAYER_ID || members.includes(prevPayer))
          ? prevPayer
          : savedPrefs?.payer && (savedPrefs.payer === POOL_PAYER_ID || members.includes(savedPrefs.payer))
            ? savedPrefs.payer
            : members[0]);
      payerSel.value = targetPayer;
    }

    if (modeSel && (forceReset || presetMode)) {
      modeSel.value = presetMode === 'personal' || presetMode === 'custom' ? presetMode : 'equal';
    }

    if (Array.isArray(presetParticipants) && presetParticipants.length > 0) {
      expenseCustomParticipants = new Set(presetParticipants.filter((m) => members.includes(m)));
    } else if (forceReset || expenseCustomParticipants.size === 0) {
      expenseCustomParticipants = new Set(members);
    } else {
      const valid = Array.from(expenseCustomParticipants).filter((m) => members.includes(m));
      expenseCustomParticipants = new Set(valid.length > 0 ? valid : members);
    }

    const activeMode = modeSel?.value || 'equal';
    if (partWrap) {
      partWrap.classList.toggle('hidden', activeMode !== 'custom');
    }
    if (partList) {
      partList.innerHTML = members
        .map((m) => {
          const checked = expenseCustomParticipants.has(m);
          return `
            <button
              type="button"
              data-split-member="${a.escapeHtml(m)}"
              aria-pressed="${checked ? 'true' : 'false'}"
              class="px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                checked
                  ? 'bg-forest-sage text-white border-forest-sage shadow-xs'
                  : 'bg-cream-50 text-ink-muted border-cream-300 hover:border-forest-sage/50 hover:text-ink'
              }"
            >
              ${checked ? '✓ ' : ''}${a.escapeHtml(m)}
            </button>
          `;
        })
        .join('');
    }
  }

  function renderSettlementCard(trip) {
    const a = app();
    if (!a) return;
    const card = document.getElementById('expense-settlement-card');
    if (!card) return;
    const travelers = a.normalizeTripTravelers(trip);
    if (travelers.total <= 1) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');

    const home = a.getHomeCurrency();
    const settlement = computeTripSettlement(trip);
    const overviewEl = document.getElementById('expense-settlement-overview');
    const balancesEl = document.getElementById('expense-member-balances');
    const transfersEl = document.getElementById('expense-settlement-transfers');

    if (overviewEl) {
      const bits = [];
      bits.push(`合攤 ${a.formatShortAmount(settlement.sharedTotalHome, home)}`);
      if (settlement.personalTotalHome > 0) {
        bits.push(`個人不計攤 ${a.formatShortAmount(settlement.personalTotalHome, home)}`);
      }
      if (settlement.poolPaidHome > 0) {
        bits.push(`公費池直付 ${a.formatShortAmount(settlement.poolPaidHome, home)}`);
      }
      overviewEl.textContent = bits.join(' · ');
    }

    if (balancesEl) {
      balancesEl.innerHTML = settlement.balances
        .map((b) => {
          const isPositive = b.netHome > 0.04;
          const isNegative = b.netHome < -0.04;
          const netLabel = isPositive
            ? `應收 +${a.formatShortAmount(b.netHome, home)}`
            : isNegative
              ? `應付 ${a.formatShortAmount(Math.abs(b.netHome), home)}`
              : '已結平';
          const netClass = isPositive
            ? 'text-forest-sage-dark'
            : isNegative
              ? 'text-forest-rose-dark'
              : 'text-ink-muted';
          return `
            <div class="rounded-2xl bg-cream-100/85 border border-cream-200 px-3 py-2.5 space-y-1 min-w-0">
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-semibold text-ink truncate">${a.escapeHtml(b.name)}</span>
                <span class="num-display text-[11px] font-semibold ${netClass} whitespace-nowrap">${a.escapeHtml(netLabel)}</span>
              </div>
              <div class="num-display text-[10px] text-ink-muted leading-snug">
                墊付 ${a.escapeHtml(a.formatShortAmount(b.paidHome, home))} · 應攤 ${a.escapeHtml(a.formatShortAmount(b.owedHome, home))}${
                  b.personalHome > 0 ? ` · 個人 ${a.escapeHtml(a.formatShortAmount(b.personalHome, home))}` : ''
                }
              </div>
            </div>
          `;
        })
        .join('');
    }

    if (transfersEl) {
      if (settlement.transfers.length === 0) {
        transfersEl.innerHTML =
          '<div class="font-medium text-forest-sage-dark">✓ 目前合攤帳目已結清，無需額外轉帳。</div>';
      } else {
        const rows = settlement.transfers
          .map(
            (t) => `
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="font-medium text-ink">${a.escapeHtml(t.from)} <span class="text-forest-sage-dark font-bold">→</span> ${a.escapeHtml(t.to)}</span>
                <span class="num-display font-bold text-forest-sage-dark whitespace-nowrap">${a.escapeHtml(a.formatShortAmount(t.amount, home))}</span>
              </div>
            `
          )
          .join('');
        transfersEl.innerHTML = `
          <div class="text-[11px] font-semibold text-forest-sage-dark mb-1">💡 最少轉帳結算建議（共 ${settlement.transfers.length} 筆）</div>
          <div class="space-y-1">${rows}</div>
        `;
      }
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
    if (budgetLabel) budgetLabel.textContent = `旅費預算 (${home})`;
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

      const savedPrefs = loadLastExpensePrefs(trip.id);
      const savedCur = savedPrefs?.currency && addedCodes.has(savedPrefs.currency) ? savedPrefs.currency : '';
      const preferredDefault = savedCur || (local !== home ? local : home);
      if (tripChanged || defaultCurChanged || !prevVal || !addedCodes.has(prevVal)) {
        expCurSel.value = defaultCurChanged && !tripChanged ? (local !== home ? local : home) : preferredDefault;
        uiState.lastExpenseCurrencyTripId = trip.id;
        uiState.lastExpenseDefaultCurrency = local;
      } else {
        expCurSel.value = prevVal;
      }

      if (tripChanged && savedPrefs?.method) {
        const methodSel = document.getElementById('expense-method');
        if (methodSel && Array.from(methodSel.options).some((o) => o.value === savedPrefs.method)) {
          methodSel.value = savedPrefs.method;
        }
      }
    }

    renderQuickCurrencyPills();
    renderSplitFormControls(trip);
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
    const travelers = a.normalizeTripTravelers(trip);
    const members = getTripMemberNames(trip);
    const isMultiTraveler = travelers.total > 1;
    const settlement = isMultiTraveler ? computeTripSettlement(trip) : null;

    // Separate expenses into On-Trip vs Pre-Trip phases, and aggregate by currency & payment method
    const byCurrency = new Map();
    const onTripByCurrency = new Map();
    const preTripByCurrency = new Map();
    const byMethod = new Map();
    const onTripItems = [];
    const preTripItems = [];
    let onTripTotalHome = 0;
    let preTripTotalHome = 0;

    for (const item of trip.expenses) {
      const code = CURRENCIES[item.currency] ? item.currency : local;
      const amt = Number(item.amount) || 0;
      const homeVal = a.getExpenseInHomeCurrency(item);
      const phase = resolveExpensePhase(item, trip);

      const prevAll = byCurrency.get(code) || { raw: 0, homeVal: 0 };
      prevAll.raw += amt;
      prevAll.homeVal += homeVal;
      byCurrency.set(code, prevAll);

      if (phase === 'pre_trip') {
        preTripItems.push(item);
        preTripTotalHome += homeVal;
        const prevPre = preTripByCurrency.get(code) || { raw: 0, homeVal: 0 };
        prevPre.raw += amt;
        prevPre.homeVal += homeVal;
        preTripByCurrency.set(code, prevPre);
      } else {
        onTripItems.push(item);
        onTripTotalHome += homeVal;
        const prevOn = onTripByCurrency.get(code) || { raw: 0, homeVal: 0 };
        prevOn.raw += amt;
        prevOn.homeVal += homeVal;
        onTripByCurrency.set(code, prevOn);
      }

      const methodKey = String(item.method || '現金').trim() || '現金';
      const prevMethod = byMethod.get(methodKey) || { homeVal: 0, localRaw: 0, onTripLocalRaw: 0, count: 0 };
      prevMethod.homeVal += homeVal;
      if (code === local) {
        prevMethod.localRaw += amt;
        if (phase === 'on_trip') prevMethod.onTripLocalRaw += amt;
      }
      prevMethod.count += 1;
      byMethod.set(methodKey, prevMethod);
    }

    const sortCurrencyCodes = (codes) =>
      codes.sort((aCode, bCode) => {
        if (aCode === home) return -1;
        if (bCode === home) return 1;
        if (aCode === 'MOP') return -1;
        if (bCode === 'MOP') return 1;
        if (aCode === 'HKD') return -1;
        if (bCode === 'HKD') return 1;
        return aCode.localeCompare(bCode);
      });

    const localEntry = byCurrency.get(local) || { raw: 0, homeVal: 0 };
    const otherCodes = sortCurrencyCodes(Array.from(byCurrency.keys()).filter((c) => c !== local));

    const onTripLocalEntry = onTripByCurrency.get(local) || { raw: 0, homeVal: 0 };
    const onTripOtherCodes = sortCurrencyCodes(Array.from(onTripByCurrency.keys()).filter((c) => c !== local));
    const preTripForeignCodes = sortCurrencyCodes(Array.from(preTripByCurrency.keys()).filter((c) => c !== home));

    const primaryLabelEl = document.getElementById('expense-local-primary-label');
    const primaryTotalEl = document.getElementById('expense-local-primary-total');
    const localMopSubEl = document.getElementById('expense-local-mop-sub');
    const otherBoxEl = document.getElementById('expense-other-currencies-box');
    const subtotalsEl = document.getElementById('expense-currency-subtotals');
    const preTripTotalEl = document.getElementById('expense-pretrip-total');
    const preTripSubEl = document.getElementById('expense-pretrip-sub');
    const finalTotalBoxEl = document.getElementById('expense-final-total-box');
    const finalTotalLabelEl = document.getElementById('expense-final-total-label');

    // On-Trip Local Consumption Subtotal
    if (primaryLabelEl) {
      primaryLabelEl.textContent =
        local === home
          ? '📍 當地消費小計'
          : `📍 當地消費小計（${CURRENCIES[local]?.name || local}）`;
    }
    if (primaryTotalEl) {
      primaryTotalEl.textContent =
        local === 'MOP' ? a.formatMopShort(onTripLocalEntry.raw) : a.formatMoney(onTripLocalEntry.raw, local);
    }
    if (localMopSubEl) {
      localMopSubEl.classList.remove('hidden');
      if (onTripItems.length === 0) {
        localMopSubEl.textContent = '尚未記錄當地消費';
      } else if (local === home) {
        localMopSubEl.textContent = `共 ${onTripItems.length} 筆當地消費`;
      } else {
        localMopSubEl.textContent = `折合約 ${a.formatShortAmount(onTripLocalEntry.homeVal, home)} · 共 ${onTripItems.length} 筆`;
      }
    }

    if (otherBoxEl && subtotalsEl) {
      if (onTripOtherCodes.length > 0) {
        subtotalsEl.innerHTML = onTripOtherCodes
          .map((code) => {
            const entry = onTripByCurrency.get(code);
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
                  <span class="text-[10px] text-ink-muted ml-1 inline-block">（約 ${a.escapeHtml(a.formatShortAmount(entry.homeVal, home))}）</span>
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

    // Pre-Trip Prepaid Subtotal
    if (preTripTotalEl) {
      preTripTotalEl.textContent = a.formatShortAmount(preTripTotalHome, home);
    }
    if (preTripSubEl) {
      if (preTripItems.length === 0) {
        preTripSubEl.textContent = '尚未記錄行前預付';
      } else if (preTripForeignCodes.length > 0) {
        const foreignParts = preTripForeignCodes.map((code) => {
          const entry = preTripByCurrency.get(code);
          return code === 'MOP' ? a.formatMopShort(entry.raw) : a.formatMoney(entry.raw, code);
        });
        preTripSubEl.textContent = `共 ${preTripItems.length} 筆（含 ${foreignParts.join(' · ')}）`;
      } else {
        preTripSubEl.textContent = `共 ${preTripItems.length} 筆（${homeName}原幣）`;
      }
    }

    // Trip Total (Pre-Trip + On-Trip in Home Currency)
    if (finalTotalBoxEl) {
      finalTotalBoxEl.classList.remove('hidden');
    }
    if (finalTotalLabelEl) {
      finalTotalLabelEl.textContent =
        local === home && otherCodes.length === 0 ? '旅程總支出' : `旅程總支出（折合${homeName}）`;
    }

    document.getElementById('expense-total-display').textContent = a.formatShortAmount(totalHome, home);
    document.getElementById('expense-count-badge').textContent = `共 ${trip.expenses.length} 筆紀錄`;

    const perPersonEl = document.getElementById('expense-per-person-badge');
    if (perPersonEl) {
      if (isMultiTraveler && settlement && settlement.sharedTotalHome > 0) {
        perPersonEl.textContent = `· 合攤人均 ${a.formatShortAmount(settlement.sharedTotalHome / travelers.total, home)} / 人`;
        perPersonEl.classList.remove('hidden');
      } else if (isMultiTraveler && totalHome > 0) {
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
        localEqEl.textContent = `行前＋當地合計 · 匯率 1 ${local} = ${a.getExchangeRate()} ${home}`;
      } else {
        localEqEl.textContent = '包含行前預付與當地消費合計';
      }
    }

    const budgetInput = document.getElementById('trip-budget-input');
    if (document.activeElement !== budgetInput) {
      budgetInput.value = budget > 0 ? budget : '';
    }

    const bar = document.getElementById('budget-progress-bar');
    const remainingText = document.getElementById('budget-remaining-text');
    const statusLabel = document.getElementById('budget-status-label');
    const paceHintEl = document.getElementById('budget-pace-hint');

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

      if (paceHintEl) {
        const totalDays = Math.max(1, a.getTripDays());
        const todayIso = a.formatDateInput(new Date());
        const startIso = String(trip.startDate || '');
        const endIso = String(trip.endDate || startIso);
        let remainingDays = totalDays;
        const onTripDayCount = new Set(onTripItems.map((e) => e.date).filter(Boolean)).size;
        let elapsedDays = Math.max(1, onTripDayCount);
        if (startIso && endIso && todayIso >= startIso && todayIso <= endIso) {
          const dayToday = getDayNumberForIsoDate(trip, todayIso) || 1;
          elapsedDays = dayToday;
          remainingDays = Math.max(1, totalDays - dayToday + 1);
        }
        const paceBits = [];
        if (onTripTotalHome > 0) {
          paceBits.push(`當地日均已花 ${a.formatShortAmount(onTripTotalHome / elapsedDays, home)}`);
        }
        if (diff > 0) {
          paceBits.push(`餘下 ${remainingDays} 天建議日花 ${a.formatShortAmount(diff / remainingDays, home)}`);
        }
        if (isMultiTraveler) {
          paceBits.push(`人均預算 ${a.formatShortAmount(budget / travelers.total, home)}`);
        }
        if (paceBits.length > 0) {
          paceHintEl.textContent = paceBits.join(' · ');
          paceHintEl.classList.remove('hidden');
        } else {
          paceHintEl.classList.add('hidden');
        }
      }
    } else {
      bar.style.width = '0%';
      statusLabel.textContent = '尚未設定預算';
      remainingText.textContent = '可於右上方設定預算上限';
      remainingText.className = 'text-ink-light';
      if (paceHintEl) paceHintEl.classList.add('hidden');
    }

    // Payment Method Subtotals Strip
    const methodSubtotalsEl = document.getElementById('expense-method-subtotals');
    const effectiveMode = local === home ? 'mop' : uiState.expenseBreakdownMode;
    if (methodSubtotalsEl) {
      const standardOrder = ['現金', '信用卡', 'MPay / 行動支付', '交通卡'];
      const methodIcons = {
        現金: '💵',
        信用卡: '💳',
        'MPay / 行動支付': '📱',
        交通卡: '🚇',
      };
      const orderedMethods = [
        ...standardOrder.filter((m) => byMethod.has(m)),
        ...Array.from(byMethod.keys()).filter((m) => !standardOrder.includes(m)),
      ];
      if (orderedMethods.length === 0) {
        methodSubtotalsEl.innerHTML =
          '<span class="text-[11px] text-ink-light">記帳後自動統計各付款方式小計</span>';
      } else {
        methodSubtotalsEl.innerHTML = orderedMethods
          .map((m) => {
            const entry = byMethod.get(m);
            const icon = methodIcons[m] || '💳';
            const displayVal =
              effectiveMode === 'local' && local !== home && entry.onTripLocalRaw > 0
                ? `${a.formatShortAmount(entry.onTripLocalRaw, local)}（總 ${a.formatShortAmount(entry.homeVal, home)}）`
                : local !== home && entry.localRaw > 0
                  ? `${a.formatShortAmount(entry.homeVal, home)}（含 ${a.formatShortAmount(entry.localRaw, local)}）`
                  : a.formatShortAmount(entry.homeVal, home);
            return `
              <span class="num-display inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] bg-cream-100 border border-cream-200 text-ink">
                <span>${icon}</span>
                <span class="text-ink-muted">${a.escapeHtml(m)}</span>
                <span class="font-semibold text-ink whitespace-nowrap">${a.escapeHtml(displayVal)}</span>
              </span>
            `;
          })
          .join('');
      }
    }

    // Multi-Traveler Settlement Card
    renderSettlementCard(trip);

    // Category Breakdown
    const modeToggle = document.getElementById('expense-breakdown-mode-toggle');
    const btnLocal = document.getElementById('btn-breakdown-local');
    const btnMop = document.getElementById('btn-breakdown-mop');
    const hintEl = document.getElementById('expense-breakdown-hint');
    const unitBadgeEl = document.getElementById('expense-breakdown-unit-badge');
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
                ${cat === '住宿飯店' ? '酒店住宿' : cat}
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

    // Phase Filter Pills
    const phaseFilterBar = document.getElementById('expense-phase-filter-pills');
    if (phaseFilterBar) {
      phaseFilterBar.querySelectorAll('[data-expense-phase-filter]').forEach((btn) => {
        const active = btn.dataset.expensePhaseFilter === expensePhaseFilter;
        btn.className = active
          ? 'px-2.5 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors whitespace-nowrap'
          : 'px-2.5 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap';
      });
    }

    // Search Clear Button visibility
    const clearSearchBtn = document.getElementById('btn-clear-expense-search');
    if (clearSearchBtn) {
      clearSearchBtn.classList.toggle('hidden', !expenseSearchQuery);
    }

    // Scope Filter Pills (Multi-Traveler Only)
    const scopeBar = document.getElementById('expense-scope-filter-pills');
    if (scopeBar) {
      scopeBar.classList.toggle('hidden', !isMultiTraveler);
      if (!isMultiTraveler) expenseScopeFilter = 'all';
      scopeBar.querySelectorAll('[data-expense-scope]').forEach((btn) => {
        const active = btn.dataset.expenseScope === expenseScopeFilter;
        btn.className = active
          ? 'px-2.5 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors'
          : 'px-2.5 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors';
      });
    }

    // Category Filter Pills
    const filterOptions = ['全部', ...categories];
    document.getElementById('expense-filter-pills').innerHTML = filterOptions
      .map((cat) => {
        const active = uiState.expenseFilter === cat;
        const label = cat === '住宿飯店' ? '酒店住宿' : cat;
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
            ${label}
          </button>
        `;
      })
      .join('');

    // Expense List (Dedicated Pre-Trip Section + Date-Grouped On-Trip Sections)
    const listEl = document.getElementById('expense-list-container');
    const q = expenseSearchQuery.trim().toLowerCase();
    const filtered = trip.expenses
      .filter((e) => {
        const phase = resolveExpensePhase(e, trip);
        if (expensePhaseFilter !== 'all' && phase !== expensePhaseFilter) return false;
        if (uiState.expenseFilter !== '全部' && e.category !== uiState.expenseFilter) return false;
        if (isMultiTraveler && expenseScopeFilter !== 'all') {
          const { splitMode } = normalizeExpenseSplit(e, members);
          if (expenseScopeFilter === 'personal' && splitMode !== 'personal') return false;
          if (expenseScopeFilter === 'shared' && splitMode === 'personal') return false;
        }
        if (q) {
          const catAlias = e.category === '住宿飯店' ? '酒店住宿' : '';
          const phaseLabel = phase === 'pre_trip' ? '行前預付' : '當地消費';
          const haystack = [
            e.title,
            e.category,
            catAlias,
            e.method,
            e.currency,
            e.date,
            e.payer,
            phaseLabel,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .slice()
      .sort((aItem, bItem) => (bItem.date || '').localeCompare(aItem.date || ''));

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="py-10 text-center text-sm text-ink-muted">
          ${trip.expenses.length === 0 ? '尚無旅費紀錄，開始記下旅途中的每一筆小確幸吧！' : '目前篩選條件下沒有符合的旅費紀錄'}
        </div>
      `;
      return;
    }

    const renderExpenseRowHtml = (item, { isPreTripSection = false } = {}) => {
      const meta = EXPENSE_CATEGORIES[item.category] || EXPENSE_CATEGORIES['其他'];
      const catLabel = item.category === '住宿飯店' ? '酒店住宿' : item.category;
      const itemCur = CURRENCIES[item.currency] ? item.currency : local;
      const convertedHome = a.getExpenseInHomeCurrency(item);
      const isNotHome = itemCur !== home;
      const phase = resolveExpensePhase(item, trip);

      const phaseBadgeHtml =
        phase === 'pre_trip'
          ? '<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark font-medium">行前預付</span>'
          : '';

      let splitBadgeHtml = '';
      if (isMultiTraveler) {
        const { payer, splitMode, splitAmong } = normalizeExpenseSplit(item, members);
        const payerText = payer === POOL_PAYER_ID ? '公費池' : `${payer}付`;
        if (splitMode === 'personal') {
          splitBadgeHtml = `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-cream-200 text-ink-muted">${a.escapeHtml(payer === POOL_PAYER_ID ? '個人' : `${payer} · 個人`)}</span>`;
        } else if (splitMode === 'custom') {
          splitBadgeHtml = `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-forest-sage-soft text-forest-sage-dark">${a.escapeHtml(`${payerText} · ${splitAmong.length}人分`)}</span>`;
        } else {
          splitBadgeHtml = `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-forest-sage-soft/75 text-forest-sage-dark">${a.escapeHtml(`${payerText} · 均分`)}</span>`;
        }
      }

      const metaSubBits = [item.method || '現金'];
      if (isPreTripSection && item.date) {
        const dayNum = getDayNumberForIsoDate(trip, item.date);
        metaSubBits.unshift(dayNum !== null ? `${item.date} · Day ${dayNum}` : item.date);
      }

      return `
        <div class="py-3 flex items-center justify-between gap-3 group">
          <div class="flex items-center gap-3 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full ${meta.color} shrink-0"></span>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-sm font-medium text-ink truncate">${a.escapeHtml(item.title)}</span>
                <span class="text-[11px] px-2 py-0.5 rounded-full ${meta.soft} ${meta.text}">
                  ${a.escapeHtml(catLabel)}
                </span>
                ${phaseBadgeHtml}
                ${splitBadgeHtml}
              </div>
              <div class="text-xs text-ink-light mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>${a.escapeHtml(metaSubBits.join(' · '))}</span>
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
    };

    const preTripFiltered = filtered.filter((it) => resolveExpensePhase(it, trip) === 'pre_trip');
    const onTripFiltered = filtered.filter((it) => resolveExpensePhase(it, trip) !== 'pre_trip');

    const sectionsHtml = [];

    if (preTripFiltered.length > 0) {
      const preSumHome = preTripFiltered.reduce((acc, it) => acc + a.getExpenseInHomeCurrency(it), 0);
      sectionsHtml.push(`
        <div class="rounded-2xl border border-forest-ochre/30 bg-forest-ochre-soft/35 overflow-hidden">
          <div class="px-3.5 py-2 bg-forest-ochre-soft/75 border-b border-forest-ochre/20 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="font-semibold text-forest-ochre-dark">📦 行前預付 <span class="text-[11px] font-normal text-ink-muted">(共 ${preTripFiltered.length} 筆)</span></span>
            <span class="num-display font-semibold text-forest-ochre-dark whitespace-nowrap">小計 ${a.escapeHtml(a.formatShortAmount(preSumHome, home))}</span>
          </div>
          <div class="px-3.5 divide-y divide-cream-200/80">
            ${preTripFiltered.map((it) => renderExpenseRowHtml(it, { isPreTripSection: true })).join('')}
          </div>
        </div>
      `);
    }

    const onTripGroups = new Map();
    for (const item of onTripFiltered) {
      const dateKey = item.date || '未指定日期';
      if (!onTripGroups.has(dateKey)) onTripGroups.set(dateKey, []);
      onTripGroups.get(dateKey).push(item);
    }

    for (const [dateKey, items] of onTripGroups.entries()) {
      const dayNum = getDayNumberForIsoDate(trip, dateKey);
      const daySumHome = items.reduce((acc, it) => acc + a.getExpenseInHomeCurrency(it), 0);
      const dayTitle = dayNum !== null ? `${dateKey} · Day ${dayNum}` : dateKey;
      sectionsHtml.push(`
        <div class="rounded-2xl border border-cream-200/90 bg-cream-100/35 overflow-hidden">
          <div class="px-3.5 py-2 bg-cream-100/90 border-b border-cream-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="font-semibold text-ink">${a.escapeHtml(dayTitle)} <span class="text-[11px] font-normal text-ink-muted">(${items.length} 筆)</span></span>
            <span class="num-display font-semibold text-forest-sage-dark whitespace-nowrap">當日小計 ${a.escapeHtml(a.formatShortAmount(daySumHome, home))}</span>
          </div>
          <div class="px-3.5 divide-y divide-cream-200/80">
            ${items.map((it) => renderExpenseRowHtml(it, { isPreTripSection: false })).join('')}
          </div>
        </div>
      `);
    }

    listEl.innerHTML = sectionsHtml.join('');
  }

  function resetExpenseForm() {
    const a = app();
    if (!a) return;
    const trip = a.getState();
    hasUserPickedExpenseCategory = false;
    hasUserPickedExpensePhase = false;
    const editIdEl = document.getElementById('expense-edit-id');
    if (editIdEl) editIdEl.value = '';
    const dateEl = document.getElementById('expense-date');
    if (dateEl) dateEl.value = getDefaultExpenseDate(trip);
    setExpenseFormPhase(getDefaultExpensePhase(trip));
    const titleEl = document.getElementById('expense-title');
    if (titleEl) titleEl.value = '';
    const amtEl = document.getElementById('expense-amount');
    if (amtEl) amtEl.value = '';
    const savedPrefs = loadLastExpensePrefs(trip.id);
    if (savedPrefs?.currency) {
      const curSel = document.getElementById('expense-currency');
      if (curSel && Array.from(curSel.options).some((o) => o.value === savedPrefs.currency)) {
        curSel.value = savedPrefs.currency;
      }
    }
    if (savedPrefs?.method) {
      const methodSel = document.getElementById('expense-method');
      if (methodSel && Array.from(methodSel.options).some((o) => o.value === savedPrefs.method)) {
        methodSel.value = savedPrefs.method;
      }
    }
    renderSplitFormControls(trip, { forceReset: true });
    renderQuickCurrencyPills();
    const formTitleEl = document.getElementById('expense-form-title');
    if (formTitleEl) formTitleEl.textContent = '新增一筆旅費';
    const submitBtn = document.getElementById('btn-submit-expense');
    if (submitBtn) submitBtn.textContent = '＋ 記帳';
    document.getElementById('btn-cancel-expense-edit')?.classList.add('hidden');
    updateExpenseFormPreview();
  }

  function buildExpenseSettlementText(trip = null) {
    const a = app();
    if (!a) return '';
    const activeTrip = trip || a.getState();
    const list = Array.isArray(activeTrip?.expenses) ? activeTrip.expenses : [];
    if (list.length === 0) return '';

    const CURRENCIES = a.CURRENCIES || {};
    const home = a.getHomeCurrency();
    const homeName = CURRENCIES[home]?.name || home;
    const local = a.getLocalCurrency();
    const travelers = a.normalizeTripTravelers(activeTrip);

    const byCurrency = new Map();
    const byCategoryHome = new Map();
    let totalHome = 0;
    let preTripHome = 0;
    let onTripHome = 0;
    let preTripCount = 0;
    let onTripCount = 0;

    for (const item of list) {
      const code = CURRENCIES[item.currency] ? item.currency : local;
      const amt = Number(item.amount) || 0;
      const homeVal = a.getExpenseInHomeCurrency(item);
      totalHome += homeVal;
      if (resolveExpensePhase(item, activeTrip) === 'pre_trip') {
        preTripHome += homeVal;
        preTripCount += 1;
      } else {
        onTripHome += homeVal;
        onTripCount += 1;
      }
      const prevCur = byCurrency.get(code) || { raw: 0, homeVal: 0 };
      prevCur.raw += amt;
      prevCur.homeVal += homeVal;
      byCurrency.set(code, prevCur);

      const cat = item.category || '其他';
      byCategoryHome.set(cat, (byCategoryHome.get(cat) || 0) + homeVal);
    }

    const lines = [];
    const tripName = activeTrip.title || activeTrip.name || '旅程';
    const dateSpan =
      activeTrip.startDate && activeTrip.endDate
        ? `（${activeTrip.startDate} ～ ${activeTrip.endDate}）`
        : '';
    lines.push(`💰 ${tripName}｜旅費結算摘要${dateSpan}`);
    lines.push(`共 ${list.length} 筆支出`);

    lines.push('');
    lines.push('【消費階段小計】');
    lines.push(`· 🗓️ 行前預付：${a.formatMoney(preTripHome, home)}（${preTripCount} 筆）`);
    lines.push(`· 📍 當地消費：${a.formatMoney(onTripHome, home)}（${onTripCount} 筆）`);

    const orderedCodes = Array.from(byCurrency.keys()).sort((c1, c2) => {
      if (c1 === local) return -1;
      if (c2 === local) return 1;
      if (c1 === home) return -1;
      if (c2 === home) return 1;
      return c1.localeCompare(c2);
    });

    if (orderedCodes.length > 0) {
      lines.push('');
      lines.push('【各幣別小計】');
      for (const code of orderedCodes) {
        const entry = byCurrency.get(code);
        const rawStr = a.formatMoney(entry.raw, code);
        if (code !== home) {
          lines.push(`· ${code}：${rawStr}（約 ${a.formatMoney(entry.homeVal, home)}）`);
        } else {
          lines.push(`· ${code}：${rawStr}`);
        }
      }
    }

    lines.push('');
    lines.push(`【總計（折合${homeName}）】${a.formatMoney(totalHome, home)}`);
    if (travelers.total > 1) {
      const settlement = computeTripSettlement(activeTrip);
      if (settlement.personalTotalHome > 0) {
        lines.push(
          `· 合攤公費：${a.formatMoney(settlement.sharedTotalHome, home)} ｜ 個人消費（不計攤）：${a.formatMoney(settlement.personalTotalHome, home)}`
        );
      }
      if (settlement.sharedTotalHome > 0) {
        const perPerson = settlement.sharedTotalHome / travelers.total;
        lines.push(`👥 全團 ${travelers.total} 人 · 合攤人均約 ${a.formatMoney(perPerson, home)}`);
      }
      lines.push('');
      lines.push('【成員墊付與應分攤】');
      for (const b of settlement.balances) {
        const netText =
          b.netHome > 0.04
            ? `應收 +${a.formatMoney(b.netHome, home)}`
            : b.netHome < -0.04
              ? `應付 ${a.formatMoney(Math.abs(b.netHome), home)}`
              : '已結平';
        lines.push(
          `· ${b.name}：墊付 ${a.formatMoney(b.paidHome, home)} / 應攤 ${a.formatMoney(b.owedHome, home)}（${netText}）`
        );
      }
      lines.push('');
      lines.push('【建議轉帳結算】');
      if (settlement.transfers.length === 0) {
        lines.push('· 目前帳目已結清，無需轉帳');
      } else {
        for (const t of settlement.transfers) {
          lines.push(`· ${t.from} → ${t.to}：${a.formatMoney(t.amount, home)}`);
        }
      }
    }

    const catEntries = Array.from(byCategoryHome.entries())
      .filter(([, v]) => v > 0)
      .sort((x, y) => y[1] - x[1]);
    if (catEntries.length > 0) {
      lines.push('');
      lines.push('【分類支出】');
      for (const [cat, val] of catEntries) {
        const label = cat === '住宿飯店' ? '酒店住宿' : cat;
        lines.push(`· ${label}：${a.formatMoney(val, home)}`);
      }
    }

    return lines.join('\n');
  }

  function escapeCsvCell(val) {
    let s = String(val ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function buildExpensesCsv(trip = null) {
    const a = app();
    if (!a) return '';
    const activeTrip = trip || a.getState();
    const list = Array.isArray(activeTrip?.expenses) ? activeTrip.expenses : [];
    if (list.length === 0) return '';
    const home = a.getHomeCurrency();
    const local = a.getLocalCurrency();
    const CURRENCIES = a.CURRENCIES || {};
    const members = getTripMemberNames(activeTrip);
    const isMulti = members.length > 1;

    const header = isMulti
      ? ['日期', '消費階段', '項目說明', '分類', '金額', '幣別', `折合${home}`, '付款方式', '付款人', '分攤方式', '分攤成員']
      : ['日期', '消費階段', '項目說明', '分類', '金額', '幣別', `折合${home}`, '付款方式'];

    const sorted = list.slice().sort((x, y) => (x.date || '').localeCompare(y.date || ''));
    const rows = [header.map(escapeCsvCell).join(',')];
    for (const item of sorted) {
      const code = CURRENCIES[item.currency] ? item.currency : local;
      const homeVal = Math.round(a.getExpenseInHomeCurrency(item) * 100) / 100;
      const catLabel = item.category === '住宿飯店' ? '酒店住宿' : item.category || '其他';
      const phaseLabel = resolveExpensePhase(item, activeTrip) === 'pre_trip' ? '行前預付' : '當地消費';
      const base = [
        item.date || '',
        phaseLabel,
        item.title || '',
        catLabel,
        Number(item.amount) || 0,
        code,
        homeVal,
        item.method || '現金',
      ];
      if (isMulti) {
        const { payer, splitMode, splitAmong } = normalizeExpenseSplit(item, members);
        const payerLabel = payer === POOL_PAYER_ID ? '公費池' : payer;
        const modeLabel = splitMode === 'personal' ? '個人消費' : splitMode === 'custom' ? '自選參與人' : '全員均分';
        base.push(payerLabel, modeLabel, splitAmong.join('、'));
      }
      rows.push(base.map(escapeCsvCell).join(','));
    }
    return `\uFEFF${rows.join('\r\n')}`;
  }

  function exportExpensesCsv() {
    const a = app();
    if (!a) return;
    const trip = a.getState();
    const csv = buildExpensesCsv(trip);
    if (!csv) {
      a.showToast('目前尚未記錄任何旅費，無法匯出 CSV', 'info');
      return;
    }
    try {
      const safeTitle = String(trip.title || trip.name || '旅程')
        .replace(/[\\/:*?"<>|]/g, '_')
        .trim()
        .slice(0, 40);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeTitle || '旅程'}_旅費明細.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      a.showToast(`已匯出 ${trip.expenses.length} 筆旅費明細 CSV 📊`, 'success');
    } catch {
      a.showToast('匯出 CSV 失敗，請稍後再試', 'error');
    }
  }

  async function copyExpenseSettlementSummary() {
    const a = app();
    if (!a) return;
    const summary = buildExpenseSettlementText();
    if (!summary) {
      a.showToast('目前尚未記錄任何旅費，無法複製結算摘要', 'info');
      return;
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(summary);
      } else {
        const ta = document.createElement('textarea');
        ta.value = summary;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      a.showToast('已複製旅費結算摘要，可直接貼上分享 📋', 'success');
    } catch {
      a.showToast('複製失敗，請確認瀏覽器剪貼簿權限', 'error');
    }
  }

  function prefillExpenseForm({
    title = '',
    date = '',
    category = '',
    amount = '',
    spotSplitMode = '',
    splitPeopleCount = 0,
    phase = '',
  } = {}) {
    const a = app();
    if (!a) return;
    a.switchMainTab('manager');
    a.switchSubTab('expenses');
    resetExpenseForm();

    const trip = a.getState();
    const titleEl = document.getElementById('expense-title');
    const dateEl = document.getElementById('expense-date');
    const catEl = document.getElementById('expense-category');
    const curEl = document.getElementById('expense-currency');
    const amtEl = document.getElementById('expense-amount');

    if (titleEl && title) titleEl.value = String(title).trim();
    if (dateEl && /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) {
      dateEl.value = date;
    }
    if (phase === 'pre_trip' || phase === 'on_trip') {
      setExpenseFormPhase(phase, { manual: true });
    } else if (dateEl && isValidIsoDate(dateEl.value)) {
      setExpenseFormPhase(isBeforeTripStart(trip, dateEl.value) ? 'pre_trip' : 'on_trip');
    }
    if (catEl && category && Array.from(catEl.options).some((o) => o.value === category)) {
      catEl.value = category;
      hasUserPickedExpenseCategory = true;
    }
    if (curEl) {
      const localCur = a.getLocalCurrency();
      if (Array.from(curEl.options).some((o) => o.value === localCur)) {
        curEl.value = localCur;
      }
    }
    const parsedAmt = Number(amount);
    if (amtEl) amtEl.value = Number.isFinite(parsedAmt) && parsedAmt > 0 ? String(parsedAmt) : '';

    // Carry over spot cost-split setting into expense split controls
    const members = getTripMemberNames(trip);
    if (members.length > 1 && spotSplitMode) {
      if (spotSplitMode === 'self') {
        renderSplitFormControls(trip, { presetMode: 'personal' });
      } else if (spotSplitMode === 'pool') {
        renderSplitFormControls(trip, { presetPayer: POOL_PAYER_ID, presetMode: 'equal' });
      } else if (splitPeopleCount > 0 && splitPeopleCount < members.length) {
        renderSplitFormControls(trip, {
          presetMode: 'custom',
          presetParticipants: members.slice(0, splitPeopleCount),
        });
      } else {
        renderSplitFormControls(trip, { presetMode: 'equal' });
      }
    }

    renderQuickCurrencyPills();
    updateExpenseFormPreview();

    requestAnimationFrame(() => {
      document.getElementById('expense-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (window.matchMedia?.('(pointer: fine)')?.matches && window.innerWidth >= 768) {
        amtEl?.focus();
      }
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
    document.getElementById('expense-amount')?.addEventListener('blur', (e) => {
      const raw = e.target.value;
      if (hasArithmeticOperator(raw)) {
        const val = evaluateSafeArithmetic(raw);
        if (val !== null) {
          e.target.value = String(val);
          updateExpenseFormPreview();
        }
      }
    });
    document.getElementById('expense-currency')?.addEventListener('change', () => {
      updateExpenseFormPreview();
      renderQuickCurrencyPills();
    });
    document.getElementById('expense-quick-currency-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-currency]');
      if (!btn) return;
      const code = btn.dataset.quickCurrency;
      const sel = document.getElementById('expense-currency');
      if (!sel || !code) return;
      const a = app();
      const CURRENCIES = a?.CURRENCIES || {};
      if (!Array.from(sel.options).some((o) => o.value === code) && CURRENCIES[code]) {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = `${code} ${CURRENCIES[code].name}`;
        sel.appendChild(opt);
      }
      sel.value = code;
      renderQuickCurrencyPills();
      updateExpenseFormPreview();
    });
    document.getElementById('expense-category')?.addEventListener('change', () => {
      hasUserPickedExpenseCategory = true;
    });
    document.getElementById('expense-title')?.addEventListener('input', (e) => {
      const isEdit = Boolean(document.getElementById('expense-edit-id')?.value);
      if (isEdit || hasUserPickedExpenseCategory) return;
      const inferred = inferExpenseCategoryFromTitle(e.target.value);
      const catEl = document.getElementById('expense-category');
      if (inferred && catEl && Array.from(catEl.options).some((o) => o.value === inferred)) {
        catEl.value = inferred;
      }
    });
    document.getElementById('btn-copy-expense-summary')?.addEventListener('click', copyExpenseSettlementSummary);
    document.getElementById('btn-export-expenses-csv')?.addEventListener('click', exportExpensesCsv);

    // Multi-Traveler Split Controls & Inline Member Name Editor
    document.getElementById('expense-split-mode')?.addEventListener('change', () => {
      const a = app();
      if (!a) return;
      renderSplitFormControls(a.getState());
    });

    document.getElementById('expense-split-participants')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-split-member]');
      if (!btn) return;
      const a = app();
      if (!a) return;
      const member = btn.dataset.splitMember;
      if (!member) return;
      if (expenseCustomParticipants.has(member)) {
        if (expenseCustomParticipants.size <= 1) {
          a.showToast('至少需要選擇 1 位分攤成員', 'info');
          return;
        }
        expenseCustomParticipants.delete(member);
      } else {
        expenseCustomParticipants.add(member);
      }
      renderSplitFormControls(a.getState());
    });

    document.getElementById('btn-toggle-member-editor')?.addEventListener('click', () => {
      const a = app();
      if (!a) return;
      const editor = document.getElementById('expense-member-editor');
      const inputsWrap = document.getElementById('expense-member-inputs');
      const toggleBtn = document.getElementById('btn-toggle-member-editor');
      if (!editor || !inputsWrap || !toggleBtn) return;
      const willOpen = editor.classList.contains('hidden');
      editor.classList.toggle('hidden', !willOpen);
      toggleBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) {
        const members = getTripMemberNames(a.getState());
        inputsWrap.innerHTML = members
          .map(
            (name, idx) => `
              <label class="block space-y-1">
                <span class="text-[10px] text-ink-muted">成員 ${idx + 1}</span>
                <input
                  type="text"
                  maxlength="16"
                  data-member-idx="${idx}"
                  value="${a.escapeHtml(name)}"
                  placeholder="${idx === 0 ? '我' : `旅伴 ${idx + 1}`}"
                  class="w-full px-2.5 py-1.5 rounded-xl bg-white border border-cream-300 text-xs text-ink focus:outline-none focus:border-forest-sage"
                />
              </label>
            `
          )
          .join('');
      }
    });

    document.getElementById('btn-cancel-member-names')?.addEventListener('click', () => {
      const editor = document.getElementById('expense-member-editor');
      const toggleBtn = document.getElementById('btn-toggle-member-editor');
      if (editor) editor.classList.add('hidden');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    });

    document.getElementById('expense-member-inputs')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('btn-save-member-names')?.click();
      }
    });

    document.getElementById('btn-save-member-names')?.addEventListener('click', () => {
      const a = app();
      if (!a) return;
      const trip = a.getState();
      const inputs = Array.from(document.querySelectorAll('#expense-member-inputs [data-member-idx]'));
      if (inputs.length === 0) return;
      const rawNames = inputs.map((inp) => inp.value);
      renameTripMembers(trip, rawNames);
      const editor = document.getElementById('expense-member-editor');
      const toggleBtn = document.getElementById('btn-toggle-member-editor');
      if (editor) editor.classList.add('hidden');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
      renderSplitFormControls(trip, { forceReset: true });
      a.saveState();
      renderExpenses();
      a.showToast('已更新成員名稱並同步至既有紀錄', 'success');
    });

    document.getElementById('expense-scope-filter-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-expense-scope]');
      if (!btn) return;
      const scope = btn.dataset.expenseScope;
      expenseScopeFilter = scope === 'shared' || scope === 'personal' ? scope : 'all';
      renderExpenses();
    });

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

    // Phase selector toggle in form
    document.getElementById('expense-phase-selector')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-expense-phase]');
      if (!btn) return;
      setExpenseFormPhase(btn.dataset.expensePhase, { manual: true });
    });

    // Auto-link phase when user changes date (unless user explicitly clicked phase pill)
    document.getElementById('expense-date')?.addEventListener('change', (e) => {
      if (hasUserPickedExpensePhase) return;
      const trip = app()?.getState?.();
      const val = String(e.target.value || '').trim();
      if (!isValidIsoDate(val)) return;
      setExpenseFormPhase(isBeforeTripStart(trip, val) ? 'pre_trip' : 'on_trip');
    });

    document.getElementById('expense-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const a = app();
      const trip = a.getState();
      const editId = document.getElementById('expense-edit-id').value;
      const home = a.getHomeCurrency();
      const currency = document.getElementById('expense-currency')?.value || home;

      // Preserve historical FX rate when editing an existing expense with the same currency & home currency
      const existing = editId ? (trip.expenses || []).find((item) => item.id === editId) : null;
      const canPreserveRate =
        existing &&
        existing.currency === currency &&
        Number(existing.rateToHome) > 0 &&
        (existing.rateHomeCurrency ? existing.rateHomeCurrency === home : home === 'MOP');
      const rateToHome = canPreserveRate ? Number(existing.rateToHome) : a.getRateToHome(currency);

      const rawAmountInput = document.getElementById('expense-amount').value;
      const evaluatedAmt = evaluateSafeArithmetic(rawAmountInput);
      const rawPhase = document.getElementById('expense-phase')?.value;
      const dateVal = document.getElementById('expense-date').value;
      const phase =
        rawPhase === 'pre_trip' || rawPhase === 'on_trip'
          ? rawPhase
          : isBeforeTripStart(trip, dateVal)
            ? 'pre_trip'
            : 'on_trip';
      const expenseData = {
        date: dateVal,
        phase,
        category: document.getElementById('expense-category').value,
        title: document.getElementById('expense-title').value.trim(),
        amount: evaluatedAmt !== null ? evaluatedAmt : 0,
        currency,
        rateToHome,
        rateHomeCurrency: home,
        method: document.getElementById('expense-method').value,
      };

      if (!expenseData.title) return;
      if (!expenseData.amount) {
        a.showToast('請輸入大於 0 的有效金額或算式（例如 1280+350）', 'error');
        return;
      }

      const travelers = a.normalizeTripTravelers(trip);
      let chosenPayer = '';
      if (travelers.total > 1) {
        const members = getTripMemberNames(trip);
        const rawPayer = document.getElementById('expense-payer')?.value || members[0];
        const payer = rawPayer === POOL_PAYER_ID || members.includes(rawPayer) ? rawPayer : members[0];
        const rawMode = document.getElementById('expense-split-mode')?.value || 'equal';
        const splitMode = rawMode === 'personal' || rawMode === 'custom' ? rawMode : 'equal';
        let splitAmong = members.slice();
        if (splitMode === 'personal') {
          splitAmong = [payer === POOL_PAYER_ID ? members[0] : payer];
        } else if (splitMode === 'custom') {
          const valid = Array.from(expenseCustomParticipants).filter((m) => members.includes(m));
          splitAmong = valid.length > 0 ? valid : members.slice();
        }
        expenseData.payer = payer;
        expenseData.splitMode = splitMode;
        expenseData.splitAmong = splitAmong;
        chosenPayer = payer;
      }

      saveLastExpensePrefs(trip.id, {
        method: expenseData.method,
        currency: expenseData.currency,
        payer: chosenPayer,
      });

      if (editId) {
        const idx = trip.expenses.findIndex((item) => item.id === editId);
        if (idx !== -1) {
          trip.expenses[idx] = { ...trip.expenses[idx], ...expenseData };
          a.showToast('已更新旅費紀錄', 'success');
        }
        resetExpenseForm();
      } else {
        trip.expenses.push({ id: a.uid('exp'), ...expenseData });
        hasUserPickedExpenseCategory = false;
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

    document.getElementById('expense-phase-filter-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-expense-phase-filter]');
      if (!btn) return;
      const val = btn.dataset.expensePhaseFilter;
      expensePhaseFilter = val === 'on_trip' || val === 'pre_trip' ? val : 'all';
      renderExpenses();
    });

    document.getElementById('expense-search-input')?.addEventListener('input', (e) => {
      expenseSearchQuery = String(e.target.value || '');
      renderExpenses();
    });

    document.getElementById('btn-clear-expense-search')?.addEventListener('click', () => {
      expenseSearchQuery = '';
      const input = document.getElementById('expense-search-input');
      if (input) {
        input.value = '';
        input.focus();
      }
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
        hasUserPickedExpenseCategory = true;
        document.getElementById('expense-edit-id').value = item.id;
        document.getElementById('expense-date').value = item.date || trip.startDate;
        setExpenseFormPhase(resolveExpensePhase(item, trip), { manual: true });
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

        const travelers = a.normalizeTripTravelers(trip);
        if (travelers.total > 1) {
          const split = normalizeExpenseSplit(item, getTripMemberNames(trip));
          renderSplitFormControls(trip, {
            presetPayer: split.payer,
            presetMode: split.splitMode,
            presetParticipants: split.splitAmong,
          });
        }

        document.getElementById('expense-form-title').textContent = '編輯旅費紀錄';
        document.getElementById('btn-submit-expense').textContent = '更新';
        document.getElementById('btn-cancel-expense-edit').classList.remove('hidden');
        renderQuickCurrencyPills();
        updateExpenseFormPreview();
        document.getElementById('expense-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (window.matchMedia?.('(pointer: fine)')?.matches && window.innerWidth >= 768) {
          document.getElementById('expense-title').focus();
        }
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
    evaluateSafeArithmetic,
    inferExpenseCategoryFromTitle,
    resolveExpensePhase,
    isBeforeTripStart,
    getTripMemberNames,
    renameTripMembers,
    computeTripSettlement,
    buildExpenseSettlementText,
    copyExpenseSettlementSummary,
    buildExpensesCsv,
    exportExpensesCsv,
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
