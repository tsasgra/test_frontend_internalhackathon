/* ==========================================================
   data.js – danh mục, quy tắc ngân sách, store (localStorage), dữ liệu mẫu
   ========================================================== */
const GROUPS = {
  fixed:     { name: 'Cố định',   color: '#8b5cf6', desc: 'Tiền trọ, hóa đơn, trả góp' },
  essential: { name: 'Thiết yếu', color: '#0ea5e9', desc: 'Ăn uống, đi lại, sức khỏe' },
  education: { name: 'Học tập',   color: '#10b981', desc: 'Sách vở, khóa học, học phí' },
  leisure:   { name: 'Hưởng thụ', color: '#f43f5e', desc: 'Mua sắm, giải trí, xã giao' },
};

const CATEGORIES = {
  food:          { name: 'Ăn uống',            icon: 'food',          group: 'essential', color: '#ea580c' },
  daily:         { name: 'Chi tiêu hàng ngày', icon: 'daily',         group: 'essential', color: '#22c55e' },
  clothes:       { name: 'Quần áo',            icon: 'clothes',       group: 'leisure',   color: '#6366f1' },
  cosmetics:     { name: 'Mỹ phẩm',            icon: 'cosmetics',     group: 'leisure',   color: '#ec4899' },
  social:        { name: 'Phí giao lưu',       icon: 'social',        group: 'leisure',   color: '#eab308' },
  health:        { name: 'Y tế',               icon: 'health',        group: 'essential', color: '#34d399' },
  education:     { name: 'Giáo dục',           icon: 'education',     group: 'education', color: '#f87171' },
  bills:         { name: 'Tiền điện',          icon: 'bills',         group: 'fixed',     color: '#38bdf8' },
  transport:     { name: 'Đi lại',             icon: 'transport',     group: 'essential', color: '#c27850' },
  phone:         { name: 'Phí liên lạc',       icon: 'phone',         group: 'fixed',     color: '#94a3b8' },
  housing:       { name: 'Tiền nhà',           icon: 'housing',       group: 'fixed',     color: '#f59e0b' },
  club:          { name: 'Quỹ clb, lớp,...',   icon: 'club',          group: 'education', color: '#ef4444' },
  shopping:      { name: 'Mua sắm',            icon: 'shopping',      group: 'leisure',   color: '#facc15' },
  cafe:          { name: 'Cafe',               icon: 'cafe',          group: 'leisure',   color: '#d97706' },
  parking:       { name: 'Gửi xe',             icon: 'parking',       group: 'essential', color: '#db2777' },
  debt:          { name: 'Trả góp / BNPL',     icon: 'debt',          group: 'fixed',     color: '#a78bfa' },
  entertainment: { name: 'Giải trí',           icon: 'entertainment', group: 'leisure',   color: '#f43f5e' },
  other:         { name: 'Khác',               icon: 'other',         group: 'essential', color: '#94a3b8' },
};

const INCOME_CATEGORIES = {
  allowance:    { name: 'Trợ cấp gia đình', icon: 'allowance',    color: '#3b82f6' },
  salary:       { name: 'Lương làm thêm',   icon: 'salary',       color: '#22c55e' },
  scholarship:  { name: 'Học bổng',         icon: 'scholarship',  color: '#06b6d4' },
  other_income: { name: 'Thu nhập khác',    icon: 'other_income', color: '#a855f7' },
};

function getCustomCategories() {
  return Store.state?.settings?.customCategories || {};
}
function getHiddenCategories() {
  return Store.state?.settings?.hiddenCategories || [];
}
function allCategories(type = 'expense') {
  const base = type === 'income' ? INCOME_CATEGORIES : CATEGORIES;
  const custom = getCustomCategories();
  const hidden = new Set(getHiddenCategories());
  const out = {};
  Object.entries(base).forEach(([k, v]) => {
    if (!hidden.has(k)) out[k] = { ...v, ...(custom[k] || {}) };
  });
  Object.entries(custom).forEach(([k, v]) => {
    if (!base[k] && (v.type || 'expense') === type && !hidden.has(k)) out[k] = v;
  });
  return out;
}
const catInfo = (id) => {
  const custom = getCustomCategories()[id];
  if (custom) return { ...(CATEGORIES[id] || INCOME_CATEGORIES[id] || { icon: 'other', color: '#94a3b8', group: 'essential' }), ...custom };
  return CATEGORIES[id] || INCOME_CATEGORIES[id] || (id === 'saving' ? { name: 'Tiết kiệm', icon: 'saving', color: '#a855f7' } : CATEGORIES.other);
};
const catSvg = (id, size = 22) => {
  const c = catInfo(id);
  return window.Icons ? Icons.svg(c.icon || 'other', c.color || '#94a3b8', size) : '';
};

/* Quy tắc ngân sách: mỗi "bucket" gom nhiều nhóm danh mục */
const BUDGET_RULES = {
  '503020': {
    name: 'Quy tắc 50/30/20',
    desc: '50% nhu cầu thiết yếu • 30% mong muốn • 20% tiết kiệm',
    buckets: [
      { id: 'needs',   name: 'Nhu cầu (50%)',    pct: 0.5, groups: ['fixed', 'essential', 'education'], icon: '🧺', color: '#0ea5e9' },
      { id: 'wants',   name: 'Mong muốn (30%)',  pct: 0.3, groups: ['leisure'], icon: '🎉', color: '#f43f5e' },
      { id: 'savings', name: 'Tiết kiệm (20%)',  pct: 0.2, groups: [], saving: true, icon: '🐷', color: '#a855f7' },
    ],
  },
  '6jars': {
    name: 'Phương pháp 6 chiếc lọ',
    desc: 'Thiết yếu 55% • Giáo dục 10% • Hưởng thụ 10% • Tiết kiệm dài hạn 10% • Tự do tài chính 10% • Cho đi 5%',
    buckets: [
      { id: 'nec',  name: 'Thiết yếu (55%)',        pct: 0.55, groups: ['fixed', 'essential'], icon: '🏺', color: '#0ea5e9' },
      { id: 'edu',  name: 'Giáo dục (10%)',         pct: 0.10, groups: ['education'], icon: '📘', color: '#10b981' },
      { id: 'play', name: 'Hưởng thụ (10%)',        pct: 0.10, cats: ['shopping', 'entertainment'], icon: '🎈', color: '#f43f5e' },
      { id: 'give', name: 'Cho đi (5%)',            pct: 0.05, cats: ['social'], icon: '💝', color: '#eab308' },
      { id: 'ltss', name: 'Tiết kiệm dài hạn (10%)', pct: 0.10, groups: [], saving: true, icon: '🐷', color: '#a855f7' },
      { id: 'ffa',  name: 'Tự do tài chính (10%)',  pct: 0.10, groups: [], saving: true, icon: '🌱', color: '#22c55e' },
    ],
  },
};

const bucketHasCat = (b, cat) => (b.cats ? b.cats.includes(cat) : (b.groups || []).includes(CATEGORIES[cat]?.group));

const DEBT_TYPES = {
  rent:         { name: 'Tiền trọ',        icon: '🏠', cat: 'housing' },
  tuition:      { name: 'Học phí',         icon: '🎓', cat: 'education' },
  friend:       { name: 'Nợ bạn bè',       icon: '🤝', cat: 'debt' },
  bnpl:         { name: 'Trả góp BNPL',    icon: '🛒', cat: 'debt' },
  credit:       { name: 'Thẻ tín dụng',    icon: '💳', cat: 'debt' },
  bill:         { name: 'Hóa đơn',         icon: '💡', cat: 'bills' },
  subscription: { name: 'Gói đăng ký',     icon: '📺', cat: 'bills' },
};

/* ---------------- Store ---------------- */
const STORE_KEY = 'smartwallet_v2';

const Store = {
  state: null,
  listeners: [],
  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      this.state = raw ? JSON.parse(raw) : null;
    } catch (e) { this.state = null; }
    if (!this.state || this.state.version !== 2) this.state = Seed.empty();
    return this.state;
  },
  async loadAsync() {
    if (window.API) {
      const ok = await API.init();
      if (ok) {
        try {
          const remote = await API.getState();
          if (remote && remote.version) {
            this.state = remote;
            localStorage.setItem(STORE_KEY, JSON.stringify(this.state));
            return this.state;
          }
        } catch (e) {
          console.warn('Fallback to localStorage:', e);
        }
      }
    }
    return this.load();
  },
  save(skipRemote = false) {
    localStorage.setItem(STORE_KEY, JSON.stringify(this.state));
    if (!skipRemote && window.API && API.isOnline()) API.scheduleSave(this.state);
    this.listeners.forEach((f) => f());
  },
  async reset(empty = true) {
    if (window.API && API.isOnline()) {
      try {
        this.state = await API.resetState(empty);
        this.save(true);
        return;
      } catch (e) { console.warn('Remote reset failed:', e); }
    }
    this.state = empty ? Seed.empty() : Seed.create();
    this.save();
  },
  onChange(f) { this.listeners.push(f); },

  addTx(tx) {
    const t = { id: U.uid(), date: U.todayISO(), source: 'manual', ...tx, amount: Math.round(Math.abs(tx.amount)) };
    this.state.transactions.push(t);
    // Nếu người dùng mới chưa có kế hoạch ngân sách mà vừa ghi nhận khoản thu đầu tiên -> tự động lập kế hoạch ngân sách
    const hasLimits = U.sum(Object.values(this.state.budget.categoryLimits || {})) > 0;
    if (t.type === 'income' && !hasLimits && typeof AI !== 'undefined') {
      this.state.budget.categoryLimits = AI.suggestCategoryLimits(this.state.budget.rule || '503020');
      t._autoPlanned = true;
    }
    this.save();
    return t;
  },
  updateTx(id, patch) { const t = this.state.transactions.find((x) => x.id === id); if (t) Object.assign(t, patch); this.save(); },
  deleteTx(id) { this.state.transactions = this.state.transactions.filter((x) => x.id !== id); this.save(); },
};

/* ---------------- Selectors ---------------- */
const Sel = {
  s: () => Store.state,
  txs: () => Store.state.transactions,
  expenses: (from, to) => Sel.txs().filter((t) => t.type === 'expense' && (!from || t.date >= from) && (!to || t.date <= to)),
  incomes: (from, to) => Sel.txs().filter((t) => t.type === 'income' && (!from || t.date >= from) && (!to || t.date <= to)),
  startedAt() {
    const base = Store.state.settings.startedAt || U.todayISO();
    const dates = Store.state.transactions.map((t) => t.date).filter(Boolean);
    return dates.length ? dates.reduce((a, b) => (b < a ? b : a), base) : base;
  },
  activeDays() {
    return Math.max(1, U.diffDays(U.today(), Sel.startedAt()) + 1);
  },
  hasData() {
    const s = Store.state;
    return s.transactions.length > 0 || s.debts.length > 0 || s.goals.length > 0 || s.settings.incomes.length > 0 || (s.settings.initialBalance || 0) > 0;
  },
  balance() {
    const s = Store.state;
    return (s.settings.initialBalance || 0) + U.sum(s.transactions, (t) => (t.type === 'income' ? t.amount : -t.amount));
  },
  monthlyIncome() {
    const rec = U.sum(Store.state.settings.incomes, (i) => i.amount);
    if (rec > 0) return rec;
    const from30 = U.iso(U.addDays(U.today(), -29));
    return U.sum(Sel.incomes(from30), (t) => t.amount);
  },

  /* Chu kỳ ngân sách bắt đầu từ ngày nhận tiền (vd ngày 15) */
  cycle(ref = U.today()) {
    const day = Store.state.settings.cycleStartDay || 1;
    let start = U.dayOfMonthClamped(ref.getFullYear(), ref.getMonth(), day);
    if (start > ref) start = U.dayOfMonthClamped(ref.getFullYear(), ref.getMonth() - 1, day);
    const next = U.dayOfMonthClamped(start.getFullYear(), start.getMonth() + 1, day);
    const end = U.addDays(next, -1);
    const total = U.diffDays(next, start);
    const elapsed = U.diffDays(ref, start) + 1;
    return { start: U.iso(start), end: U.iso(end), next: U.iso(next), total, elapsed, progress: elapsed / total, remaining: total - elapsed };
  },
  prevCycle() { const c = Sel.cycle(); return Sel.cycle(U.addDays(U.parse(c.start), -1)); },

  spendByCat(from, to) {
    const out = {};
    Sel.expenses(from, to).forEach((t) => { out[t.category] = (out[t.category] || 0) + t.amount; });
    return out;
  },
  spendByGroup(from, to) {
    const out = { fixed: 0, essential: 0, education: 0, leisure: 0 };
    Sel.expenses(from, to).forEach((t) => { const g = CATEGORIES[t.category]?.group || 'essential'; out[g] += t.amount; });
    return out;
  },
  savingsIn(from, to) { return U.sum(Sel.txs().filter((t) => t.type === 'saving' && t.date >= from && t.date <= to), (t) => t.amount); },
  dailySpend(from, to) {
    const map = {};
    for (let d = U.parse(from); U.iso(d) <= to; d = U.addDays(d, 1)) map[U.iso(d)] = 0;
    Sel.expenses(from, to).forEach((t) => { if (t.date in map) map[t.date] += t.amount; });
    return map;
  },
  upcomingDebts(days = 30) {
    const lim = U.iso(U.addDays(U.today(), days));
    return Store.state.debts.filter((d) => !d.paid && d.direction !== 'lent' && d.dueDate <= lim).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  },
  /* Hạn mức theo danh mục */
  categoryLimits() { return Store.state.budget.categoryLimits || {}; },
};

/* ---------------- Seed demo data ---------------- */
const Seed = {
  empty() {
    const today = U.today();
    return {
      version: 2,
      settings: {
        name: 'Bạn',
        initialBalance: 0,
        cycleStartDay: Math.min(28, today.getDate()),
        startedAt: U.iso(today),
        theme: 'dark',
        incomes: [],
        remindDays: 3,
        customCategories: {},
        hiddenCategories: [],
      },
      budget: { rule: '503020', categoryLimits: {} },
      transactions: [], debts: [], goals: [], chat: [], dismissed: [],
    };
  },
  create() {
    const r = U.rng(2619395);
    const rnd = (a, b, step = 1000) => Math.round((a + r() * (b - a)) / step) * step;
    const today = U.today();
    const incomes = [
      { id: 'inc1', name: 'Bố mẹ gửi tiền', amount: 3500000, day: 15, category: 'allowance' },
      { id: 'inc2', name: 'Lương gia sư', amount: 1800000, day: 5, category: 'salary' },
    ];
    const txs = [];
    const add = (date, type, category, amount, note, source = 'manual') => txs.push({ id: U.uid() + txs.length, date: U.iso(date), type, category, amount: Math.round(amount / 1000) * 1000, note, source });

    const foods = { b: ['Bánh mì trứng', 'Xôi sáng', 'Phở bò', 'Bún chả sáng'], l: ['Cơm trưa căng tin', 'Cơm gà', 'Bún bò', 'Cơm văn phòng'], d: ['Cơm tối', 'Mì xào', 'Lẩu với bạn', 'Bánh cuốn tối'], s: ['Trà sữa', 'Cà phê', 'Nước mía', 'Ăn vặt cổng trường'] };
    const pick = (a) => a[Math.floor(r() * a.length)];

    for (let i = 75; i >= 0; i--) {
      const d = U.addDays(today, -i);
      const dom = d.getDate();
      const spike = i <= 6 ? 1.7 : 1; // tuần gần nhất ăn ngoài tăng đột biến -> demo cảnh báo bất thường
      if (r() < 0.78) add(d, 'expense', 'food', rnd(15000, 22000), pick(foods.b));
      if (r() < 0.88) add(d, 'expense', 'food', rnd(25000, 38000) * (spike > 1 ? 1.35 : 1), pick(foods.l), i === 0 ? 'nlp' : 'manual');
      if (r() < 0.55 * spike) add(d, 'expense', 'food', rnd(28000, 50000) * (spike > 1 ? 1.45 : 1), pick(foods.d));
      if (r() < 0.25 * spike) add(d, 'expense', 'food', rnd(25000, 42000), pick(foods.s), i === 1 ? 'nlp' : 'manual');
      if (r() < 0.30) add(d, 'expense', 'transport', rnd(15000, 38000), pick(['Grab đi học', 'Be bike', 'Gửi xe', 'Xe buýt']));
      if (d.getDay() === 0) add(d, 'expense', 'transport', rnd(55000, 75000), 'Đổ xăng');
      if (r() < 0.06) add(d, 'expense', 'shopping', rnd(99000, 380000), pick(['Áo phông Shopee', 'Giày TikTok Shop', 'Mỹ phẩm', 'Đồ dùng phòng trọ']), i <= 10 ? 'ocr' : 'manual');
      if (r() < 0.07) add(d, 'expense', 'entertainment', rnd(50000, 150000), pick(['Xem phim CGV', 'Karaoke', 'Nạp game', 'Bida với bạn']));
      if (r() < 0.05) add(d, 'expense', 'education', rnd(30000, 150000), pick(['Photo tài liệu', 'Mua sách giáo trình', 'In slide', 'Bút vở']));
      if (r() < 0.025) add(d, 'expense', 'health', rnd(40000, 120000), pick(['Thuốc cảm', 'Vitamin C']));
      if (r() < 0.025) add(d, 'expense', 'social', rnd(100000, 200000), pick(['Quà sinh nhật bạn', 'Góp liên hoan lớp']));
      if (dom === 15) {
        add(d, 'income', 'allowance', 3500000, 'Bố mẹ gửi tiền');
        add(d, 'expense', 'housing', 1500000, 'Tiền trọ', 'debt');
        add(d, 'saving', 'saving', 400000, 'Trích vào hũ Laptop mới', 'goal');
      }
      if (dom === 5) {
        add(d, 'income', 'salary', 1800000, 'Lương gia sư');
        add(d, 'saving', 'saving', 250000, 'Trích vào Quỹ khẩn cấp', 'goal');
      }
      if (dom === 20) add(d, 'expense', 'bills', rnd(200000, 270000), 'Tiền điện nước', 'debt');
      if (dom === 1) add(d, 'expense', 'bills', 70000, 'Gói 4G Viettel', 'debt');
      if (dom === 10) add(d, 'expense', 'debt', 350000, 'Trả góp SPayLater - tai nghe', 'debt');
      if (dom === 28) add(d, 'expense', 'bills', 59000, 'Spotify Premium', 'debt');
    }

    const nextDom = (day) => { let x = U.dayOfMonthClamped(today.getFullYear(), today.getMonth(), day); if (x < today) x = U.dayOfMonthClamped(today.getFullYear(), today.getMonth() + 1, day); return U.iso(x); };
    const debts = [
      { id: 'd1', name: 'Tiền trọ tháng tới', type: 'rent', amount: 1500000, dueDate: nextDom(15), recurring: 'monthly', direction: 'owe', note: 'Chủ trọ: cô Hoa', penalty: 'Phạt 50.000đ/ngày trễ' },
      { id: 'd2', name: 'Nợ bạn Minh (tiền ăn)', type: 'friend', amount: 200000, dueDate: U.iso(U.addDays(today, 2)), recurring: 'none', direction: 'owe', note: 'Mượn hôm đi ăn lẩu' },
      { id: 'd3', name: 'SPayLater – Tai nghe Bluetooth', type: 'bnpl', amount: 350000, dueDate: nextDom(10), recurring: 'installment', installmentsLeft: 2, installmentsTotal: 3, direction: 'owe', interest: 0.0295, note: 'Phí trễ hạn 5%' },
      { id: 'd4', name: 'Học phí học lại môn Giải tích', type: 'tuition', amount: 1200000, dueDate: U.iso(U.addDays(today, 19)), recurring: 'none', direction: 'owe', note: 'Đóng qua cổng ctt.hust' },
      { id: 'd5', name: 'Spotify Premium', type: 'subscription', amount: 59000, dueDate: nextDom(28), recurring: 'monthly', direction: 'owe' },
      { id: 'd6', name: 'Tiền điện nước', type: 'bill', amount: 250000, dueDate: nextDom(20), recurring: 'monthly', direction: 'owe' },
      { id: 'd7', name: 'Gói 4G Viettel', type: 'subscription', amount: 70000, dueDate: nextDom(1), recurring: 'monthly', direction: 'owe' },
      { id: 'd8', name: 'Lan mượn tiền photo', type: 'friend', amount: 150000, dueDate: U.iso(U.addDays(today, 5)), recurring: 'none', direction: 'lent' },
    ];
    // Nếu khoản định kỳ trùng hôm nay đã được ghi trong lịch sử thì đẩy sang tháng sau
    debts.forEach((d) => {
      if (d.recurring !== 'none' && txs.some((t) => t.date === d.dueDate && t.category === DEBT_TYPES[d.type]?.cat && t.amount === d.amount)) {
        d.dueDate = U.iso(U.addMonths(U.parse(d.dueDate), 1));
      }
    });

    const goals = [
      { id: 'g1', name: 'Laptop mới cho đồ án', icon: '💻', target: 15000000, saved: 3200000, deadline: U.iso(U.addMonths(today, 8)), color: '#6366f1' },
      { id: 'g2', name: 'Quỹ khẩn cấp', icon: '🛟', target: 5000000, saved: 1500000, deadline: U.iso(U.addMonths(today, 6)), color: '#22c55e', emergency: true },
      { id: 'g3', name: 'Học phí kỳ sau', icon: '🎓', target: 4000000, saved: 800000, deadline: U.iso(U.addMonths(today, 4)), color: '#f59e0b' },
    ];

    // Hiệu chỉnh initialBalance để số dư ví hiện tại hợp lý (~2.250.000 ₫)
    const netTx = U.sum(txs, (t) => (t.type === 'income' ? t.amount : -t.amount));
    const initialBalance = Math.max(500000, Math.round((2250000 - netTx) / 10000) * 10000);

    const state = {
      version: 2,
      settings: { name: 'Phong', initialBalance, cycleStartDay: 15, startedAt: U.iso(U.addDays(today, -75)), theme: document.documentElement.dataset.theme || 'dark', incomes, remindDays: 3 },
      budget: { rule: '503020', categoryLimits: {} },
      transactions: txs, debts, goals, chat: [], dismissed: [],
    };
    // tính hạn mức đề xuất ban đầu
    Store.state = state;
    state.budget.categoryLimits = AI.suggestCategoryLimits('503020');
    return state;
  },
};
