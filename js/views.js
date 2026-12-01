/* ==========================================================
   views.js – shared UI components + pages part 1
   (Dashboard, Nhập chi tiêu, Giao dịch, Ngân sách)
   ========================================================== */
const Charts = {
  list: [],
  css: (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(),
  make(el, cfg) {
    if (!window.Chart || !el) return null;
    Chart.defaults.font.family = "'Be Vietnam Pro', system-ui, sans-serif";
    Chart.defaults.color = this.css('--muted');
    Chart.defaults.borderColor = this.css('--border');
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 10;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    const ch = new Chart(el, cfg);
    this.list.push(ch);
    return ch;
  },
  destroyAll() { this.list.forEach((c) => c.destroy()); this.list = []; },
  vndTick: (v) => U.short(v),
  vndTip: (ctx) => `${ctx.dataset.label ? ctx.dataset.label + ': ' : ''}${U.vnd(ctx.parsed.y ?? ctx.parsed)}`,
};

/* ---------------- Components ---------------- */
const UI = {
  catIcon(cat, size = 40) {
    const c = catInfo(cat);
    return `<div class="row-icon" style="width:${size}px;height:${size}px;background:${c.color}22">${c.icon}</div>`;
  },
  srcTag(src) {
    const m = { nlp: '💬 AI', ocr: '📷 OCR', debt: '📅 Nợ', goal: '🐷 Hũ' };
    return m[src] ? `<span class="tag-src">${m[src]}</span>` : '';
  },
  txRow(t, { actions = true, showDate = false } = {}) {
    const c = catInfo(t.category);
    const sign = t.type === 'income' ? 1 : -1;
    return `<div class="row" data-id="${t.id}">
      ${UI.catIcon(t.category)}
      <div class="row-main">
        <div class="row-title">${U.esc(t.note || c.name)}</div>
        <div class="row-sub"><span>${c.name}</span>${showDate ? `<span>• ${U.fmtDate(t.date, true)}</span>` : ''}${UI.srcTag(t.source)}${t.receiptId ? `<button class="chip click info tiny" style="padding:1px 7px" data-view-receipt="${U.esc(t.receiptId)}">📎 Hóa đơn</button>` : ''}</div>
      </div>
      <div class="row-amt ${sign > 0 ? 'pos' : ''}">${U.vnd(sign * t.amount, { sign: sign > 0 })}</div>
      ${actions ? `<div class="row-actions"><button class="btn btn-ghost btn-sm" data-edit-tx="${t.id}" title="Sửa">✏️</button><button class="btn btn-ghost btn-sm" data-del-tx="${t.id}" title="Xóa">🗑️</button></div>` : ''}
    </div>`;
  },
  catOptions(selected, type = 'expense') {
    const src = type === 'income' ? INCOME_CATEGORIES : CATEGORIES;
    return Object.entries(src).map(([k, v]) => `<option value="${k}" ${k === selected ? 'selected' : ''}>${v.icon} ${v.name}</option>`).join('');
  },
  progress(ratio, color, marker) {
    const col = color || (ratio >= 1 ? 'var(--danger)' : ratio >= 0.8 ? 'var(--warn)' : 'var(--success)');
    return `<div class="progress"><span style="width:${U.clamp(ratio, 0, 1) * 100}%;background:${col}"></span>${marker != null ? `<i class="marker" style="left:${U.clamp(marker, 0, 1) * 100}%" title="Tiến độ thời gian"></i>` : ''}</div>`;
  },
  gauge(score, color) {
    const r = 80, c = Math.PI * r, p = U.clamp(score / 100, 0, 1);
    return `<div class="gauge"><svg viewBox="0 0 190 105"><path d="M15 95 A80 80 0 0 1 175 95" fill="none" stroke="var(--bg-2)" stroke-width="16" stroke-linecap="round"/>
      <path d="M15 95 A80 80 0 0 1 175 95" fill="none" stroke="${color}" stroke-width="16" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="transition:stroke-dashoffset 1s ease"/></svg>
      <div class="gauge-val"><div class="num" style="color:${color}">${score}</div><div class="muted tiny">/ 100 điểm</div></div></div>`;
  },
  alert(a, dismiss = false) {
    return `<div class="alert ${a.level}"><div class="alert-icon">${a.icon}</div><div><div class="alert-title">${U.esc(a.title)}</div><div class="alert-text">${U.esc(a.text)}</div></div>${dismiss ? `<button class="x" data-dismiss="${a.id}" title="Ẩn">✕</button>` : ''}</div>`;
  },
  empty(icon, text, action = '') { return `<div class="empty"><div class="big">${icon}</div><div>${text}</div>${action}</div>`; },
  confChip(c) { const cls = c >= 0.8 ? 'success' : c >= 0.6 ? 'warn' : 'danger'; return `<span class="chip ${cls} conf">AI ${Math.round(c * 100)}%</span>`; },
  md(text) { // markdown tối giản cho chat
    return U.esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
  },
  activeAlerts() { const d = Store.state.dismissed || []; return AI.anomalies().filter((a) => !d.includes(a.id)); },
};

/* ===================== DASHBOARD ===================== */
const Views = {};

Views.dashboard = {
  title: 'Bảng điều khiển',
  sub: () => { const c = Sel.cycle(); return `Chu kỳ ${U.fmtDate(c.start)} – ${U.fmtDate(c.end)} • ngày ${c.elapsed}/${c.total}`; },
  render() {
    const s = Store.state, c = Sel.cycle(), pc = Sel.prevCycle();
    const bal = Sel.balance();
    const spent = U.sum(Sel.expenses(c.start, c.end), (t) => t.amount);
    const prevSpentSame = U.sum(Sel.expenses(pc.start, U.iso(U.addDays(U.parse(pc.start), c.elapsed - 1))), (t) => t.amount);
    const income = U.sum(Sel.incomes(c.start, c.end), (t) => t.amount);
    const budgetTotal = U.sum(Object.values(s.budget.categoryLimits));
    const upcoming = Sel.upcomingDebts(c.remaining);
    const perDay = Math.max(0, (bal - U.sum(upcoming, (d) => d.amount)) / Math.max(1, c.remaining));
    const hs = AI.healthScore();
    const alerts = UI.activeAlerts();
    const recent = [...s.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 6);
    const debts = s.debts.filter((d) => !d.paid && d.direction === 'owe').sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
    const diff = prevSpentSame ? spent / prevSpentSame - 1 : 0;
    const byGroup = Sel.spendByGroup(c.start, c.end);
    const gTotal = U.sum(Object.values(byGroup));

    return `
    <div class="grid g-4">
      <div class="card stat hero"><div class="stat-icon">👛</div><div class="stat-label">Số dư ví hiện tại</div><div class="stat-value">${U.vnd(bal)}</div><div class="small muted">Có thể tiêu ~<b style="color:#fff">${U.vnd(perDay)}</b>/ngày</div></div>
      <div class="card stat"><div class="stat-icon">💸</div><div class="stat-label">Đã chi chu kỳ này</div><div class="stat-value">${U.vnd(spent)}</div>
        ${UI.progress(budgetTotal ? spent / budgetTotal : 0, null, c.progress)}
        <div class="small muted mt-sm">${budgetTotal ? `${U.pct(spent / budgetTotal)} ngân sách • ` : ''}<span class="${diff > 0.05 ? 'neg' : 'pos'}">${diff >= 0 ? '▲' : '▼'} ${U.pct(Math.abs(diff))}</span> so với cùng kỳ</div></div>
      <div class="card stat"><div class="stat-icon">💰</div><div class="stat-label">Thu nhập chu kỳ này</div><div class="stat-value pos">${U.vnd(income)}</div><div class="small muted">Dự kiến/tháng: ${U.vnd(Sel.monthlyIncome())}</div></div>
      <div class="card stat"><div class="stat-icon">📅</div><div class="stat-label">Phải trả đến cuối chu kỳ</div><div class="stat-value ${U.sum(upcoming, (d) => d.amount) > bal ? 'neg' : ''}">${U.vnd(U.sum(upcoming, (d) => d.amount))}</div><div class="small muted">${upcoming.length} khoản • còn ${c.remaining} ngày</div></div>
    </div>

    <div class="grid g-main mt">
      <div class="card">
        <div class="card-head"><div><h3>📊 Ngân sách vs Thực tế</h3><div class="card-sub">Theo danh mục, cập nhật theo thời gian thực</div></div><a class="btn btn-sm" href="#/budget">Điều chỉnh</a></div>
        <div class="chart-box"><canvas id="chBudget"></canvas></div>
      </div>
      <div class="card">
        <div class="card-head"><div><h3>🩺 Sức khỏe tài chính</h3><div class="card-sub">Tổng hợp 4 chỉ số</div></div><span class="chip ${hs.level.id === 'safe' ? 'success' : hs.level.id === 'warn' ? 'warn' : 'danger'}">${hs.level.name}</span></div>
        ${UI.gauge(hs.score, hs.level.color)}
        <div class="health-parts">${hs.parts.map((p) => `<div class="health-part"><div class="top"><span>${p.name}</span><span>${Math.round(p.value)}/${p.max}</span></div>${UI.progress(p.value / p.max, p.value / p.max >= 0.7 ? 'var(--success)' : p.value / p.max >= 0.4 ? 'var(--warn)' : 'var(--danger)')}<div class="tiny muted">${p.hint}</div></div>`).join('')}</div>
      </div>
    </div>

    <div class="grid g-main mt">
      <div class="card">
        <div class="card-head"><div><h3>📈 Chi tiêu tích lũy trong chu kỳ</h3><div class="card-sub">So với đường ngân sách lý tưởng</div></div></div>
        <div class="chart-box"><canvas id="chCum"></canvas></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>🧩 Cơ cấu chi tiêu</h3></div>
        <div class="chart-box sm"><canvas id="chGroup"></canvas></div>
        <div class="legend mt">${Object.entries(byGroup).map(([g, v]) => `<div class="legend-item"><span class="legend-dot" style="background:${GROUPS[g].color}"></span>${GROUPS[g].name}<span class="muted tiny">${gTotal ? U.pct(v / gTotal) : '0%'}</span><span class="v">${U.vnd(v)}</span></div>`).join('')}</div>
      </div>
    </div>

    <div class="grid g-3 mt">
      <div class="card">
        <div class="card-head"><h3>🚨 Cảnh báo sớm</h3><a class="small" href="#/advisor">Xem tất cả →</a></div>
        ${alerts.length ? alerts.slice(0, 3).map((a) => UI.alert(a)).join('') : UI.empty('🎉', 'Không có cảnh báo nào. Bạn đang làm rất tốt!')}
      </div>
      <div class="card">
        <div class="card-head"><h3>📅 Sắp đến hạn</h3><a class="small" href="#/debts">Sổ nợ →</a></div>
        <div class="list">${debts.length ? debts.map((d) => { const n = U.diffDays(d.dueDate, U.today()); return `<div class="row"><div class="row-icon" style="background:var(--bg-2)">${DEBT_TYPES[d.type]?.icon}</div><div class="row-main"><div class="row-title">${U.esc(d.name)}</div><div class="row-sub"><span class="chip ${n < 0 ? 'danger' : n <= 3 ? 'warn' : ''}">${U.relDay(d.dueDate)}</span><span>${U.fmtDate(d.dueDate)}</span></div></div><div class="row-amt">${U.vnd(d.amount)}</div></div>`; }).join('') : UI.empty('✅', 'Không có khoản nào sắp đến hạn')}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>🧾 Giao dịch gần đây</h3><a class="small" href="#/transactions">Tất cả →</a></div>
        <div class="list">${recent.map((t) => UI.txRow(t, { actions: false, showDate: true })).join('') || UI.empty('🧾', 'Chưa có giao dịch')}</div>
      </div>
    </div>`;
  },
  mount() {
    const s = Store.state, c = Sel.cycle();
    const byCat = Sel.spendByCat(c.start, c.end);
    const lim = s.budget.categoryLimits;
    const cats = Object.keys(CATEGORIES).filter((k) => (byCat[k] || 0) > 0 || lim[k] > 0);
    Charts.make(document.getElementById('chBudget'), {
      type: 'bar',
      data: {
        labels: cats.map((k) => `${CATEGORIES[k].icon} ${CATEGORIES[k].name}`),
        datasets: [
          { label: 'Đã chi', data: cats.map((k) => byCat[k] || 0), backgroundColor: cats.map((k) => ((byCat[k] || 0) > (lim[k] || Infinity) ? '#ef4444' : CATEGORIES[k].color)), borderRadius: 6, barPercentage: 0.7 },
          { label: 'Hạn mức', data: cats.map((k) => lim[k] || 0), backgroundColor: Charts.css('--bg-2'), borderColor: Charts.css('--muted'), borderWidth: 1, borderDash: [4, 4], borderRadius: 6, barPercentage: 0.7 },
        ],
      },
      options: { indexAxis: 'y', maintainAspectRatio: false, scales: { x: { ticks: { callback: Charts.vndTick } }, y: { grid: { display: false } } }, plugins: { tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${U.vnd(ctx.parsed.x)}` } } } },
    });

    // cumulative
    const daily = Sel.dailySpend(c.start, c.end);
    const labels = Object.keys(daily);
    let acc = 0;
    const cum = labels.map((d) => (d <= U.todayISO() ? (acc += daily[d]) : null));
    const budgetTotal = U.sum(Object.values(lim));
    const ideal = labels.map((_, i) => (budgetTotal * (i + 1)) / labels.length);
    const pc = Sel.prevCycle();
    const pdaily = Object.values(Sel.dailySpend(pc.start, pc.end));
    let pacc = 0;
    const pcum = labels.map((_, i) => (pdaily[i] != null ? (pacc += pdaily[i]) : null));
    Charts.make(document.getElementById('chCum'), {
      type: 'line',
      data: {
        labels: labels.map((d) => U.fmtDate(d)),
        datasets: [
          { label: 'Chu kỳ này', data: cum, borderColor: Charts.css('--primary'), backgroundColor: Charts.css('--primary') + '22', fill: true, tension: 0.3, pointRadius: 0, borderWidth: 3 },
          { label: 'Chu kỳ trước', data: pcum, borderColor: '#94a3b8', borderDash: [5, 5], tension: 0.3, pointRadius: 0, borderWidth: 2 },
          { label: 'Ngân sách lý tưởng', data: ideal, borderColor: '#22c55e', borderDash: [2, 4], pointRadius: 0, borderWidth: 2 },
        ],
      },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { y: { ticks: { callback: Charts.vndTick } }, x: { ticks: { maxTicksLimit: 8 }, grid: { display: false } } }, plugins: { tooltip: { callbacks: { label: Charts.vndTip } } } },
    });

    const byGroup = Sel.spendByGroup(c.start, c.end);
    Charts.make(document.getElementById('chGroup'), {
      type: 'doughnut',
      data: { labels: Object.keys(byGroup).map((g) => GROUPS[g].name), datasets: [{ data: Object.values(byGroup), backgroundColor: Object.keys(byGroup).map((g) => GROUPS[g].color), borderWidth: 0, hoverOffset: 8 }] },
      options: { maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${U.vnd(ctx.parsed)}` } } } },
    });
  },
};

/* ===================== NHẬP CHI TIÊU ===================== */
Views.add = {
  title: 'Nhập chi tiêu',
  sub: () => 'Ghi chép trong 3 giây: gõ/nói tự nhiên, chụp hóa đơn hoặc nhập tay',
  tab: 'nlp',
  parsed: [],
  render(params) {
    if (params.tab) this.tab = params.tab;
    const recent = [...Store.state.transactions].filter((t) => ['nlp', 'ocr'].includes(t.source)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    return `
    <div class="grid g-main">
      <div class="card">
        <div class="seg" id="addTabs">
          <button data-tab="nlp" class="${this.tab === 'nlp' ? 'active' : ''}">💬 Ngôn ngữ tự nhiên</button>
          <button data-tab="ocr" class="${this.tab === 'ocr' ? 'active' : ''}">📷 Quét hóa đơn (OCR)</button>
          <button data-tab="manual" class="${this.tab === 'manual' ? 'active' : ''}">✍️ Nhập thủ công</button>
        </div>
        <div id="addPane" class="mt"></div>
      </div>
      <div>
        <div class="card">
          <div class="card-head"><h3>🧠 AI hoạt động thế nào?</h3></div>
          <div class="kv"><span>💬 Hiểu tiếng Việt đời thường</span><span class="muted small">"35k", "1tr2", "2 lít", "hôm qua"…</span></div>
          <div class="kv"><span>🏷️ Tự phân loại danh mục</span><span class="muted small">${Object.keys(CATEGORIES).length} danh mục • 4 nhóm</span></div>
          <div class="kv"><span>📷 OCR hóa đơn / chuyển khoản / TMĐT</span><span class="muted small">Tesseract (vie)</span></div>
          <div class="kv"><span>📚 Học từ lịch sử của bạn</span><span class="muted small">Sửa danh mục 1 lần, lần sau tự nhớ</span></div>
          <div class="chips mt">${Object.entries(GROUPS).map(([, g]) => `<span class="chip" style="background:${g.color}22;color:${g.color}">${g.name}</span>`).join('')}</div>
        </div>
        <div class="card mt">
          <div class="card-head"><h3>⚡ Ghi bằng AI gần đây</h3></div>
          <div class="list">${recent.length ? recent.map((t) => UI.txRow(t, { actions: false, showDate: true })).join('') : UI.empty('✨', 'Thử ghi một khoản bằng AI nhé!')}</div>
        </div>
      </div>
    </div>`;
  },
  mount(root) {
    U.$$('#addTabs button', root).forEach((b) => b.onclick = () => { this.tab = b.dataset.tab; U.$$('#addTabs button', root).forEach((x) => x.classList.toggle('active', x === b)); this.renderPane(); });
    this.renderPane();
  },
  renderPane() {
    const pane = document.getElementById('addPane');
    if (!pane) return;
    if (this.tab === 'nlp') this.paneNLP(pane);
    else if (this.tab === 'ocr') this.paneOCR(pane);
    else this.paneManual(pane);
  },

  /* ---------- NLP ---------- */
  paneNLP(pane) {
    const examples = ['Vừa ăn trưa 35k với bạn', 'Grab đi học 28k, trà sữa 45k', 'Hôm qua mua áo Shopee 189k', 'Đóng tiền trọ 1tr5', 'Mẹ gửi 3 triệu', 'Đổ xăng 2 lít', 'Mua giáo trình 120.000đ', 'Xem phim CGV 90k và bỏng nước 65k'];
    const hasSpeech = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
    pane.innerHTML = `
      <div class="composer">
        <textarea class="input" id="nlpInput" rows="2" placeholder='Gõ hoặc nói, ví dụ: "Vừa ăn trưa 35k với bạn, grab về 25k"'></textarea>
        <button class="icon-btn mic" id="micBtn" title="${hasSpeech ? 'Nói để ghi chép' : 'Trình duyệt không hỗ trợ nhận diện giọng nói'}" ${hasSpeech ? '' : 'disabled'}>🎙️</button>
      </div>
      <div class="examples">${examples.map((e) => `<span class="chip click" data-ex="${U.esc(e)}">${U.esc(e)}</span>`).join('')}</div>
      <div id="nlpResult"></div>`;
    const input = U.$('#nlpInput');
    let timer;
    input.oninput = () => { clearTimeout(timer); timer = setTimeout(() => this.runNLP(input.value), 250); };
    input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.runNLP(input.value); if (this.parsed.length) this.saveParsed(); } };
    U.$$('[data-ex]', pane).forEach((c) => c.onclick = () => { input.value = c.dataset.ex; this.runNLP(input.value); });
    U.$('#micBtn').onclick = () => this.listen(input);
    input.focus();
  },
  listen(input) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const btn = U.$('#micBtn');
    if (this.rec) { this.rec.stop(); return; }
    const rec = new SR();
    rec.lang = 'vi-VN'; rec.interimResults = true; rec.continuous = false;
    rec.onresult = (e) => { input.value = [...e.results].map((r) => r[0].transcript).join(' '); this.runNLP(input.value); };
    rec.onend = () => { btn.classList.remove('rec'); this.rec = null; };
    rec.onerror = (e) => { App.toast('🎙️ Không nhận được giọng nói: ' + e.error); };
    btn.classList.add('rec'); rec.start(); this.rec = rec;
  },
  runNLP(text) {
    const box = U.$('#nlpResult');
    if (!box) return;
    this.parsed = text.trim() ? AI.parseNatural(text) : [];
    if (!text.trim()) { box.innerHTML = ''; return; }
    if (!this.parsed.length) { box.innerHTML = `<div class="alert warn mt"><div class="alert-icon">🤔</div><div><div class="alert-title">Chưa tìm thấy số tiền</div><div class="alert-text">Hãy thêm số tiền, ví dụ "35k", "120.000đ", "1tr5".</div></div></div>`; return; }
    box.innerHTML = `<div class="parsed">
      <div class="card-head" style="margin-bottom:4px"><b>✨ AI đã hiểu ${this.parsed.length} giao dịch</b><span class="muted small">Kiểm tra & chỉnh sửa nếu cần</span></div>
      ${this.parsed.map((p, i) => `<div class="parsed-item" data-i="${i}">
        <input class="input" data-f="note" value="${U.esc(p.note)}" />
        <input class="input" data-f="amount" type="number" step="1000" value="${p.amount}" />
        <select class="input" data-f="category">${p.type === 'saving' ? '<option value="saving">🐷 Tiết kiệm</option>' : UI.catOptions(p.category, p.type)}</select>
        <input class="input" data-f="date" type="date" value="${p.date}" />
        <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">${UI.confChip(p.confidence)}<span class="chip ${p.type === 'income' ? 'success' : p.type === 'saving' ? 'primary' : ''} tiny">${p.type === 'income' ? 'Thu' : p.type === 'saving' ? 'Tiết kiệm' : 'Chi'}</span></div>
        ${p.matched.length || p.guessedAmount || p.with ? `<div class="tiny muted" style="grid-column:1/-1">${p.matched.length ? `🔑 Từ khóa: ${p.matched.slice(0, 4).join(', ')}` : ''} ${p.with ? ` • 👥 cùng ${U.esc(p.with)}` : ''} ${p.guessedAmount ? ' • ⚠️ Đoán đơn vị là nghìn đồng' : ''}</div>` : ''}
      </div>`).join('')}
      <div class="form-actions"><span class="muted small" style="margin-right:auto;align-self:center">Tổng: <b>${U.vnd(U.sum(this.parsed, (p) => p.amount))}</b> • Enter để lưu nhanh</span><button class="btn btn-primary" id="saveParsed">💾 Lưu ${this.parsed.length > 1 ? 'tất cả' : ''}</button></div>
    </div>`;
    U.$$('.parsed-item', box).forEach((row) => {
      const i = +row.dataset.i;
      U.$$('[data-f]', row).forEach((el) => el.onchange = () => { const f = el.dataset.f; this.parsed[i][f] = f === 'amount' ? +el.value : el.value; });
    });
    U.$('#saveParsed').onclick = () => this.saveParsed();
  },
  saveParsed() {
    if (!this.parsed.length) return;
    const ids = this.parsed.map((p) => Store.addTx({ type: p.type, amount: p.amount, category: p.category, note: p.note, date: p.date, source: 'nlp' }).id);
    const n = this.parsed.length;
    this.parsed = [];
    App.toast(`✅ Đã lưu ${n} giao dịch`, () => { ids.forEach((id) => Store.deleteTx(id)); App.render(); });
    App.render();
  },

  /* ---------- OCR ---------- */
  paneOCR(pane) {
    pane.innerHTML = `
      <label class="dropzone" id="drop">
        <input type="file" accept="image/*" capture="environment" id="ocrFile" hidden />
        <div class="big">📸</div>
        <div class="bold">Chụp hoặc kéo thả ảnh vào đây</div>
        <div class="muted small">Hóa đơn giấy • Ảnh chụp màn hình chuyển khoản ngân hàng • Đơn hàng Shopee/TikTok Shop</div>
      </label>
      <div class="sample-btns"><span class="muted small" style="align-self:center">Hoặc thử ảnh mẫu:</span>${Object.entries(AI.OCR_SAMPLES).map(([k, v]) => `<button class="btn btn-sm" data-sample="${k}">${v.icon} ${v.title}</button>`).join('')}</div>
      <div id="ocrResult"></div>`;
    const file = U.$('#ocrFile'), drop = U.$('#drop');
    file.onchange = () => file.files[0] && this.runOCR(file.files[0]);
    ['dragover', 'dragenter'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f && f.type.startsWith('image/')) this.runOCR(f); });
    U.$$('[data-sample]', pane).forEach((b) => b.onclick = () => this.runSample(b.dataset.sample));
  },
  scanningUI(previewHtml, status) {
    U.$('#ocrResult').innerHTML = `<div class="ocr-wrap"><div class="ocr-preview">${previewHtml}<div class="scanline"></div></div>
      <div><h3>🔍 Đang bóc tách dữ liệu…</h3><p class="muted" id="ocrStatus">${status}</p>${UI.progress(0.05, 'var(--primary)')}</div></div>`;
  },
  async runSample(key) {
    const s = AI.OCR_SAMPLES[key];
    const pre = `<pre>${U.esc(s.text)}</pre>`;
    this.scanningUI(pre, 'Nhận dạng ký tự (OCR)…');
    const bar = U.$('#ocrResult .progress span');
    for (let i = 1; i <= 10; i++) { await new Promise((r) => setTimeout(r, 110)); if (bar) bar.style.width = i * 10 + '%'; }
    this.showOCR(AI.extractReceipt(s.text), pre);
  },
  async runOCR(file) {
    const url = URL.createObjectURL(file);
    const img = `<img src="${url}" alt="Ảnh hóa đơn" />`;
    this.scanningUI(img, 'Đang lưu ảnh vào Kho lưu trữ & tải mô hình OCR tiếng Việt…');
    let receiptId = null;
    if (window.API && API.isOnline()) {
      try {
        const up = await API.uploadReceipt(file);
        receiptId = up.id;
      } catch (e) { console.warn('Upload receipt failed:', e); }
    }
    try {
      if (!window.Tesseract) await App.loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
      const res = await Tesseract.recognize(file, 'vie+eng', {
        logger: (m) => {
          const st = U.$('#ocrStatus'), bar = U.$('#ocrResult .progress span');
          if (st) st.textContent = ({ 'loading tesseract core': 'Tải lõi OCR…', 'loading language traineddata': 'Tải dữ liệu tiếng Việt…', 'initializing api': 'Khởi tạo…', 'recognizing text': 'Nhận dạng ký tự…' }[m.status] || m.status) + (m.progress ? ` ${Math.round(m.progress * 100)}%` : '');
          if (bar && m.status === 'recognizing text') bar.style.width = Math.round(m.progress * 100) + '%';
        },
      });
      const text = res.data.text || '';
      if (!text.trim()) throw new Error('Không đọc được chữ trong ảnh');
      const parsed = AI.extractReceipt(text);
      if (receiptId && window.API && API.isOnline()) {
        API.patchReceipt(receiptId, { ocrText: text, parsed }).catch(() => {});
      }
      this.showOCR({ ...parsed, receiptId }, img);
    } catch (e) {
      console.error(e);
      App.toast('⚠️ OCR lỗi: ' + (e.message || e) + '. Bạn có thể nhập tay bên dưới.');
      this.showOCR({ amount: 0, date: U.todayISO(), note: file.name.replace(/\.\w+$/, ''), category: 'other', type: 'expense', confidence: 0.3, lines: [], source: 'receipt', receiptId }, img);
    }
  },
  showOCR(r, previewHtml) {
    const srcName = { receipt: '🧾 Hóa đơn giấy', bank: '🏦 Chuyển khoản ngân hàng', 'bank-in': '🏦 Tiền vào tài khoản', ecommerce: '🛍️ Đơn hàng TMĐT' }[r.source] || '🧾 Hóa đơn';
    U.$('#ocrResult').innerHTML = `<div class="ocr-wrap"><div class="ocr-preview">${previewHtml}</div>
      <div>
        <div class="card-head" style="margin-bottom:8px"><h3>✅ Kết quả bóc tách</h3><div class="chips"><span class="chip info">${srcName}</span>${r.isBNPL ? '<span class="chip warn">🛒 Phát hiện BNPL</span>' : ''}${UI.confChip(r.confidence)}</div></div>
        ${r.isBNPL ? `<div class="alert warn" style="margin-bottom:12px"><div class="alert-icon">🛡️</div><div><div class="alert-title">Đơn hàng dùng ví trả sau (BNPL)</div><div class="alert-text">Bạn nên kiểm tra tác động lên dòng tiền hoặc thêm vào Sổ nợ để tránh quên kỳ hạn. <a href="#/check?price=${r.amount || 0}&name=${encodeURIComponent(r.note)}&method=bnpl">Kiểm tra ngay →</a></div></div></div>` : ''}
        <div class="form-grid">
          <div class="field"><label>Loại</label><select class="input" id="oType"><option value="expense" ${r.type === 'expense' ? 'selected' : ''}>Khoản chi</option><option value="income" ${r.type === 'income' ? 'selected' : ''}>Khoản thu</option></select></div>
          <div class="field"><label>Số tiền (₫)</label><input class="input" id="oAmount" type="number" step="1000" value="${r.amount || ''}" /></div>
          <div class="field full"><label>Nội dung</label><input class="input" id="oNote" value="${U.esc(r.note)}" /></div>
          <div class="field"><label>Danh mục (tự động)</label><select class="input" id="oCat">${UI.catOptions(r.category, r.type)}</select></div>
          <div class="field"><label>Ngày ${r.time ? `• ${r.time}` : ''}</label><input class="input" id="oDate" type="date" value="${r.date}" /></div>
        </div>
        ${r.lines?.length ? `<details class="mt-sm"><summary class="small muted" style="cursor:pointer">Văn bản OCR thô (${r.lines.length} dòng)</summary><div class="ocr-raw mt-sm">${r.lines.map((l, i) => (i === r.amountLine ? `<mark>${U.esc(l)}</mark>` : U.esc(l))).join('\n')}</div></details>` : ''}
        <div class="form-actions"><button class="btn" id="oCancel">Hủy</button><button class="btn btn-primary" id="oSave">💾 Lưu giao dịch</button></div>
      </div></div>`;
    U.$('#oType').onchange = (e) => { U.$('#oCat').innerHTML = UI.catOptions(AI.categorize(U.$('#oNote').value, e.target.value).category, e.target.value); };
    U.$('#oCancel').onclick = () => { U.$('#ocrResult').innerHTML = ''; };
    U.$('#oSave').onclick = () => {
      const amount = +U.$('#oAmount').value;
      if (!amount) return App.toast('⚠️ Vui lòng nhập số tiền');
      const t = Store.addTx({ type: U.$('#oType').value, amount, category: U.$('#oCat').value, note: U.$('#oNote').value || 'Hóa đơn', date: U.$('#oDate').value, source: 'ocr', receiptId: r.receiptId || null });
      if (r.receiptId && window.API && API.isOnline()) API.patchReceipt(r.receiptId, { txId: t.id }).catch(() => {});
      App.toast('✅ Đã lưu từ hóa đơn' + (r.receiptId ? ' & đính kèm vào Kho lưu trữ' : ''), () => { Store.deleteTx(t.id); App.render(); });
      App.render();
    };
  },

  /* ---------- Manual ---------- */
  paneManual(pane) {
    pane.innerHTML = App.txForm({ type: 'expense', date: U.todayISO() });
    App.bindTxForm(pane, (data) => { const t = Store.addTx({ ...data, source: 'manual' }); App.toast('✅ Đã lưu giao dịch', () => { Store.deleteTx(t.id); App.render(); }); App.render(); });
  },
};

/* ===================== GIAO DỊCH ===================== */
Views.transactions = {
  title: 'Giao dịch',
  sub: () => `${Store.state.transactions.length} giao dịch đã ghi`,
  f: { q: '', type: 'all', cat: 'all', period: 'cycle' },
  render() {
    const f = this.f;
    return `
    <div class="card">
      <div class="toolbar">
        <input class="input grow" id="fQ" placeholder="🔍 Tìm theo nội dung…" value="${U.esc(f.q)}" />
        <select class="input" id="fType"><option value="all">Tất cả loại</option><option value="expense">Khoản chi</option><option value="income">Khoản thu</option><option value="saving">Tiết kiệm</option></select>
        <select class="input" id="fCat"><option value="all">Tất cả danh mục</option>${Object.entries(GROUPS).map(([g, G]) => `<optgroup label="${G.name}">${Object.entries(CATEGORIES).filter(([, c]) => c.group === g).map(([k, c]) => `<option value="${k}">${c.icon} ${c.name}</option>`).join('')}</optgroup>`).join('')}<optgroup label="Thu nhập">${Object.entries(INCOME_CATEGORIES).map(([k, c]) => `<option value="${k}">${c.icon} ${c.name}</option>`).join('')}</optgroup></select>
        <select class="input" id="fPeriod"><option value="cycle">Chu kỳ này</option><option value="prev">Chu kỳ trước</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option><option value="all">Toàn bộ</option></select>
        <button class="btn" id="exportCsv">⬇️ CSV</button>
        <a class="btn btn-primary" href="#/add">＋ Thêm</a>
      </div>
      <div id="txSummary" class="chips"></div>
      <div id="txList" class="list mt-sm"></div>
    </div>`;
  },
  mount(root) {
    const f = this.f;
    U.$('#fType').value = f.type; U.$('#fCat').value = f.cat; U.$('#fPeriod').value = f.period;
    const upd = () => { f.q = U.$('#fQ').value; f.type = U.$('#fType').value; f.cat = U.$('#fCat').value; f.period = U.$('#fPeriod').value; this.list(); };
    ['fType', 'fCat', 'fPeriod'].forEach((id) => U.$('#' + id).onchange = upd);
    U.$('#fQ').oninput = upd;
    U.$('#exportCsv').onclick = () => this.exportCsv();
    this.list();
  },
  filtered() {
    const f = this.f;
    let from = null, to = null;
    if (f.period === 'cycle') { const c = Sel.cycle(); from = c.start; to = c.end; }
    else if (f.period === 'prev') { const c = Sel.prevCycle(); from = c.start; to = c.end; }
    else if (f.period !== 'all') from = U.iso(U.addDays(U.today(), -(+f.period - 1)));
    const q = U.norm(f.q);
    return Store.state.transactions.filter((t) => (!from || t.date >= from) && (!to || t.date <= to) && (f.type === 'all' || t.type === f.type) && (f.cat === 'all' || t.category === f.cat) && (!q || U.norm(t.note + ' ' + catInfo(t.category).name).includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  },
  list() {
    const items = this.filtered();
    const out = U.sum(items.filter((t) => t.type === 'expense'), (t) => t.amount);
    const inc = U.sum(items.filter((t) => t.type === 'income'), (t) => t.amount);
    const sav = U.sum(items.filter((t) => t.type === 'saving'), (t) => t.amount);
    U.$('#txSummary').innerHTML = `<span class="chip">${items.length} giao dịch</span><span class="chip danger">Chi: ${U.vnd(out)}</span><span class="chip success">Thu: ${U.vnd(inc)}</span>${sav ? `<span class="chip primary">Tiết kiệm: ${U.vnd(sav)}</span>` : ''}<span class="chip ${inc - out - sav >= 0 ? 'success' : 'danger'}">Ròng: ${U.vnd(inc - out - sav, { sign: true })}</span>`;
    const byDay = {};
    items.forEach((t) => (byDay[t.date] = byDay[t.date] || []).push(t));
    const box = U.$('#txList');
    box.innerHTML = Object.keys(byDay).length ? Object.entries(byDay).slice(0, 60).map(([d, ts]) => {
      const net = U.sum(ts, (t) => (t.type === 'income' ? t.amount : -t.amount));
      return `<div class="day-head"><span>${U.relDay(d) === 'Hôm nay' || U.relDay(d) === 'Hôm qua' ? U.relDay(d) + ' • ' : ''}${U.fmtDate(d, true)}/${U.parse(d).getFullYear()}</span><span class="${net >= 0 ? 'pos' : ''}">${U.vnd(net, { sign: net > 0 })}</span></div>${ts.map((t) => UI.txRow(t)).join('')}`;
    }).join('') : UI.empty('🔍', 'Không có giao dịch phù hợp');
  },
  exportCsv() {
    const rows = [['Ngày', 'Loại', 'Danh mục', 'Nội dung', 'Số tiền', 'Nguồn']].concat(this.filtered().map((t) => [t.date, t.type, catInfo(t.category).name, t.note, t.amount, t.source]));
    const csv = '\ufeff' + rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    App.download(`giao-dich-${U.todayISO()}.csv`, csv, 'text/csv');
  },
};

/* ===================== NGÂN SÁCH ===================== */
Views.budget = {
  title: 'Ngân sách thông minh',
  sub: () => { const c = Sel.cycle(); return `Chu kỳ ${U.fmtDate(c.start)} – ${U.fmtDate(c.end)} • đã qua ${U.pct(c.progress)}`; },
  render() {
    const s = Store.state, c = Sel.cycle();
    const ruleId = s.budget.rule, rule = BUDGET_RULES[ruleId];
    const income = Sel.monthlyIncome();
    const buckets = AI.bucketStatus(ruleId);
    const byCat = Sel.spendByCat(c.start, c.end);
    const lim = s.budget.categoryLimits;
    const sugg = AI.suggestCategoryLimits(ruleId);
    const totalLim = U.sum(Object.values(lim));
    return `
    <div class="grid g-main">
      <div class="card">
        <div class="card-head"><div><h3>🎯 Quy tắc phân bổ</h3><div class="card-sub">AI đề xuất hạn mức dựa trên thu nhập/trợ cấp và thói quen chi tiêu 60 ngày qua</div></div>
          <div class="seg" id="ruleSeg">${Object.entries(BUDGET_RULES).map(([k, r]) => `<button data-rule="${k}" class="${k === ruleId ? 'active' : ''}">${r.name}</button>`).join('')}</div></div>
        <div class="alert info"><div class="alert-icon">💡</div><div><div class="alert-title">${rule.name}</div><div class="alert-text">${rule.desc}. Thu nhập hằng tháng: <b>${U.vnd(income)}</b> (${s.settings.incomes.map((i) => `${i.name} ${U.short(i.amount)}`).join(' + ') || 'chưa thiết lập'}) – <a href="#/settings">sửa</a></div></div></div>
        <div class="grid g-3 mt">${buckets.map((b) => `<div class="bucket">
          <div class="bucket-top"><div class="bucket-icon" style="background:${b.color}22">${b.icon}</div><div><div class="bold">${b.name}</div><div class="tiny muted">${b.saving ? 'Chuyển vào hũ tiết kiệm' : (b.cats ? b.cats.map((x) => CATEGORIES[x].name) : b.groups.map((g) => GROUPS[g].name)).join(', ')}</div></div></div>
          <div class="goal-amt"><span class="bold">${U.vnd(b.spent)}</span><span class="muted small">/ ${U.vnd(b.limit)}</span></div>
          ${UI.progress(b.ratio, b.saving ? b.color : null, b.saving ? null : c.progress)}
          <div class="tiny muted mt-sm">${b.saving ? (b.ratio >= 1 ? '🎉 Đã đạt mục tiêu tiết kiệm' : `Còn cần trích ${U.vnd(b.limit - b.spent)}`) : b.ratio > c.progress * 1.1 ? `<span class="neg">⚠️ Tiêu nhanh hơn tiến độ thời gian</span>` : `<span class="pos">✓ Trong tầm kiểm soát</span> • còn ${U.vnd(Math.max(0, b.limit - b.spent))}`}</div>
        </div>`).join('')}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>🥧 Phân bổ đề xuất</h3></div>
        <div class="chart-box sm"><canvas id="chAlloc"></canvas></div>
        <div class="kv mt"><span>Tổng hạn mức chi tiêu</span><b>${U.vnd(totalLim)}</b></div>
        <div class="kv"><span>Dành cho tiết kiệm</span><b class="pos">${U.vnd(Math.max(0, income - totalLim))}</b></div>
        <div class="kv"><span>Có thể tiêu mỗi ngày</span><b>${U.vnd(totalLim / c.total)}</b></div>
      </div>
    </div>
    <div class="card mt">
      <div class="card-head"><div><h3>🏷️ Hạn mức theo danh mục</h3><div class="card-sub">Vạch dọc là tiến độ thời gian của chu kỳ. Chỉnh trực tiếp số tiền để thay đổi.</div></div>
        <div class="chips"><button class="btn btn-sm" id="applySugg">✨ Áp dụng đề xuất AI</button><button class="btn btn-sm btn-primary" id="saveLim">💾 Lưu hạn mức</button></div></div>
      ${Object.entries(GROUPS).map(([g, G]) => `<div class="day-head"><span style="color:${G.color}">${G.name}</span><span>${G.desc}</span></div>
        ${Object.entries(CATEGORIES).filter(([, cc]) => cc.group === g).map(([k, cc]) => { const sp = byCat[k] || 0, L = lim[k] || 0; return `<div class="cat-limit">
          <div class="row-icon" style="width:34px;height:34px;background:${cc.color}22;font-size:16px">${cc.icon}</div>
          <div><div class="bold">${cc.name}</div><div class="tiny muted">Đã chi ${U.vnd(sp)}${sugg[k] && sugg[k] !== L ? ` • AI gợi ý ${U.short(sugg[k])}` : ''}</div></div>
          <div class="progress-cell">${UI.progress(L ? sp / L : sp ? 1 : 0, null, c.progress)}<div class="tiny muted" style="margin-top:3px">${L ? `${U.pct(sp / L)} • ${sp > L ? `<span class="neg">vượt ${U.vnd(sp - L)}</span>` : `còn ${U.vnd(L - sp)}`}` : 'Chưa đặt hạn mức'}</div></div>
          <input class="input" type="number" step="10000" min="0" data-lim="${k}" value="${L}" />
        </div>`; }).join('')}`).join('')}
    </div>`;
  },
  mount(root) {
    U.$$('#ruleSeg button', root).forEach((b) => b.onclick = () => {
      Store.state.budget.rule = b.dataset.rule;
      Store.state.budget.categoryLimits = AI.suggestCategoryLimits(b.dataset.rule);
      Store.save(); App.toast(`🎯 Đã chuyển sang ${BUDGET_RULES[b.dataset.rule].name} và cập nhật hạn mức`); App.render();
    });
    U.$('#applySugg').onclick = () => { Store.state.budget.categoryLimits = AI.suggestCategoryLimits(Store.state.budget.rule); Store.save(); App.toast('✨ Đã áp dụng hạn mức AI đề xuất'); App.render(); };
    U.$('#saveLim').onclick = () => { U.$$('[data-lim]', root).forEach((i) => { Store.state.budget.categoryLimits[i.dataset.lim] = Math.max(0, +i.value || 0); }); Store.save(); App.toast('💾 Đã lưu hạn mức'); App.render(); };
    const buckets = AI.bucketStatus();
    Charts.make(U.$('#chAlloc'), {
      type: 'doughnut',
      data: { labels: buckets.map((b) => b.name), datasets: [{ data: buckets.map((b) => b.limit), backgroundColor: buckets.map((b) => b.color), borderWidth: 0 }] },
      options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } }, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${U.vnd(ctx.parsed)}` } } } },
    });
  },
};
