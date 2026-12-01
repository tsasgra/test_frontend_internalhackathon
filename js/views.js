/* ==========================================================
   views.js – Windows Desktop OLED Primary Views:
   - #/input      (2-col: MoneyNote form + SVG grid | Recent & Quick AI)
   - #/calendar   (2-col: Spacious Monthly Calendar | Daily Transactions)
   - #/report     (3 summary boxes + 2-col: Donut/Breakdown | Health & Alerts)
   - #/budget     (2-col: White/Orange Budget Grid | 50/30/20 & 6 Jars Rule)
   - #/categories (2-col: Category List | Live Category Editor)
   ========================================================== */
const Charts = {
  list: [],
  css: (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(),
  make(el, cfg) {
    if (!window.Chart || !el) return null;
    Chart.defaults.font.family = "'Be Vietnam Pro', -apple-system, sans-serif";
    Chart.defaults.color = this.css('--muted');
    Chart.defaults.borderColor = this.css('--border');
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 10;
    const ch = new Chart(el, cfg);
    this.list.push(ch);
    return ch;
  },
  destroyAll() { this.list.forEach((c) => c.destroy()); this.list = []; },
  vndTick: (v) => U.short(v),
  vndTip: (ctx) => `${ctx.dataset.label ? ctx.dataset.label + ': ' : ''}${U.vnd(ctx.parsed.y ?? ctx.parsed)}`,
};

const UI = {
  catOptions(selected, type = 'expense') {
    const src = allCategories(type);
    return Object.entries(src).map(([k, v]) => `<option value="${k}" ${k === selected ? 'selected' : ''}>${U.esc(v.name)}</option>`).join('');
  },
  srcTag(src) {
    const m = { nlp: 'AI', ocr: 'OCR', debt: 'Nợ', goal: 'Hũ' };
    return m[src] ? `<span class="chip primary tiny" style="padding:1px 6px">${m[src]}</span>` : '';
  },
  txRow(t, { actions = true, showDate = false } = {}) {
    const c = catInfo(t.category);
    const isInc = t.type === 'income';
    return `<div class="row" data-id="${t.id}">
      ${catSvg(t.category, 22)}
      <div class="row-main">
        <div class="row-title">${U.esc(t.note || c.name)}</div>
        <div class="row-sub"><span>${U.esc(c.name)}</span>${showDate ? `<span>• ${U.fmtDate(t.date)}</span>` : ''}${UI.srcTag(t.source)}${t.receiptId ? `<button class="chip click info tiny" style="padding:1px 6px" data-view-receipt="${U.esc(t.receiptId)}">📎 Ảnh</button>` : ''}</div>
      </div>
      <div class="row-amt ${isInc ? 'pos' : ''}">${isInc ? '+' : '-'}${U.vnd(t.amount)}</div>
      ${actions ? `<div class="row-actions"><button class="btn btn-ghost btn-sm" style="padding:4px 6px" data-edit-tx="${t.id}" title="Sửa">✏️</button><button class="btn btn-ghost btn-sm" style="padding:4px 6px" data-del-tx="${t.id}" title="Xóa">🗑️</button></div>` : ''}
    </div>`;
  },
  alert(a, dismiss = false) {
    return `<div class="alert ${a.level}"><div>${a.icon}</div><div style="flex:1"><div class="alert-title">${U.esc(a.title)}</div><div class="alert-text">${U.esc(a.text)}</div></div>${dismiss ? `<button class="x" data-dismiss="${a.id}" title="Ẩn">✕</button>` : ''}</div>`;
  },
  gauge(score, color) {
    const r = 70, c = Math.PI * r, p = U.clamp(score / 100, 0, 1);
    return `<div class="gauge"><svg viewBox="0 0 175 96"><path d="M17.5 86 A70 70 0 0 1 157.5 86" fill="none" stroke="var(--surface-3)" stroke-width="13" stroke-linecap="round"/>
      <path d="M17.5 86 A70 70 0 0 1 157.5 86" fill="none" stroke="${color}" stroke-width="13" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="transition:stroke-dashoffset .8s ease"/></svg>
      <div class="gauge-val"><div class="num" style="color:${color}">${score}</div><div class="muted tiny">/ 100 điểm</div></div></div>`;
  },
  empty(icon, text) { return `<div class="empty"><div class="big">${icon}</div><div>${text}</div></div>`; },
  confChip(c) { const cls = c >= 0.8 ? 'success' : c >= 0.6 ? 'warn' : 'danger'; return `<span class="chip ${cls} tiny">AI ${Math.round(c * 100)}%</span>`; },
  md(text) { return U.esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>'); },
  activeAlerts() { const d = Store.state.dismissed || []; return AI.anomalies().filter((a) => !d.includes(a.id)); },
  monthRange(y, m) {
    const start = new Date(y, m, 1);
    const end = new Date(y, m + 1, 0);
    return {
      start: U.iso(start), end: U.iso(end),
      label: `${U.pad(m + 1)}/${y}`,
      sub: `(01/${U.pad(m + 1)} – ${U.pad(end.getDate())}/${U.pad(m + 1)})`,
    };
  },
  yearRange(y) {
    return { start: `${y}-01-01`, end: `${y}-12-31`, label: `Năm ${y}`, sub: `(01/01 – 31/12)` };
  },
  topbar(title, sub = '', centerHtml = '', rightExtra = '') {
    const isDark = (Store.state.settings.theme || 'dark') === 'dark';
    return `
      <div class="topbar-left">
        <div>
          <div class="topbar-title">${U.esc(title)}</div>
          ${sub ? `<div class="topbar-sub">${U.esc(sub)}</div>` : ''}
        </div>
      </div>
      <div class="topbar-center">${centerHtml}</div>
      <div class="topbar-right">
        ${rightExtra}
        <a href="#/ocr" class="pill-btn" title="Quét hóa đơn OCR">${Icons.svg('scan', 'currentColor', 17)}<span>OCR</span></a>
        <a href="#/ai-input" class="pill-btn" title="Nhập nhanh AI">${Icons.svg('sparkle', '#38bdf8', 17)}<span>AI</span></a>
        <button class="circle-btn" data-toggle-theme title="Đổi giao diện Sáng / Tối">${isDark ? '☀️' : '🌙'}</button>
      </div>`;
  },
};

const Views = {};

/* ===================== 1. NHẬP VÀO ===================== */
Views.input = {
  type: 'expense',
  date: U.todayISO(),
  category: 'food',
  note: '',
  amount: '',
  dockTab: 'input',
  appbar() {
    return UI.topbar(
      'Nhập vào',
      'Ghi chép thu chi nhanh hoặc gõ ghi chú tự nhiên để AI tự điền',
      `<div class="seg-pill" id="inTypeSeg">
        <button data-t="expense" class="${this.type === 'expense' ? 'active' : ''}">Tiền chi</button>
        <button data-t="income" class="${this.type === 'income' ? 'active' : ''}">Tiền thu</button>
      </div>`
    );
  },
  render() {
    const cats = allCategories(this.type);
    if (!cats[this.category]) this.category = Object.keys(cats)[0] || 'other';
    const todayStr = U.todayISO();
    const todayExp = U.sum(Sel.expenses(todayStr, todayStr), (t) => t.amount);
    const recent = [...Store.state.transactions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
      .slice(0, 9);

    return `
    <div class="grid g-split">
      <div class="card">
        <form id="mnForm">
          <div class="mn-row">
            <div class="mn-label">Ngày</div>
            <div class="mn-date-ctrl">
              <button type="button" class="period-nav" id="dayPrev" aria-label="Ngày trước">‹</button>
              <div class="mn-date-pill">
                <span id="dayLabel">${U.fmtDateInput(this.date)}</span>
                <input type="date" id="inDate" value="${this.date}" aria-label="Chọn ngày" />
              </div>
              <button type="button" class="period-nav" id="dayNext" aria-label="Ngày sau">›</button>
            </div>
          </div>

          <div class="mn-row">
            <div class="mn-label">Ghi chú</div>
            <input class="mn-input-plain" id="inNote" placeholder="Chưa nhập vào (VD: Cafe Highlands 45k — AI tự nhận tiền & danh mục)" value="${U.esc(this.note)}" autocomplete="off" />
          </div>

          <div class="mn-row">
            <div class="mn-label">${this.type === 'expense' ? 'Tiền chi' : 'Tiền thu'}</div>
            <div class="mn-amount-box">
              <input class="mn-amount-input" id="inAmount" type="number" inputmode="numeric" min="0" step="1000" placeholder="0" value="${this.amount}" />
              <span class="mn-unit">đ</span>
            </div>
          </div>

          <div class="cat-head">
            <div class="title">Danh mục</div>
            <a href="#/categories?type=${this.type}" class="small muted" style="display:inline-flex;align-items:center;gap:3px">Chỉnh sửa danh mục ${Icons.svg('chevron', 'currentColor', 14)}</a>
          </div>

          <div class="cat-grid" id="catGrid">
            ${Object.entries(cats).map(([k, c]) => `<button type="button" class="cat-tile ${this.category === k ? 'selected' : ''}" data-cat="${k}">
              ${Icons.svg(c.icon || 'other', c.color || '#94a3b8', 26)}
              <span class="name">${U.esc(c.name)}</span>
            </button>`).join('')}
          </div>

          <button type="submit" class="submit-pill">${this.type === 'expense' ? 'Nhập khoản chi' : 'Nhập khoản thu'}</button>
        </form>
      </div>

      <div>
        <div class="grid g-2">
          <div class="stat-mini"><div class="lbl">Chi tiêu hôm nay</div><div class="val ${todayExp > 0 ? 'neg' : ''}">${todayExp > 0 ? '-' : ''}${U.vnd(todayExp)}</div><div class="sub">${U.fmtDateFull(todayStr)}</div></div>
          <div class="stat-mini"><div class="lbl">Số dư ví</div><div class="val">${U.vnd(Sel.balance())}</div><div class="sub">Bắt đầu từ ${U.fmtDateFull(Sel.startedAt())}</div></div>
        </div>

        <div class="card mt">
          <div class="card-head">
            <div><h3>⚡ Nhập nhanh với AI</h3><div class="card-sub">Gửi ảnh hóa đơn hoặc gõ câu tự nhiên — hệ thống tự lên kế hoạch & phân tích ngay</div></div>
          </div>
          <div class="chips">
            <a class="btn btn-sm" href="#/ai-input">${Icons.svg('sparkle', '#38bdf8', 15)} Gõ / Nói tự nhiên</a>
            <a class="btn btn-sm" href="#/ocr">${Icons.svg('scan', '#a78bfa', 15)} Quét ảnh hóa đơn OCR</a>
            <a class="btn btn-sm" href="#/check">${Icons.svg('shield', '#f97316', 15)} Kiểm tra BNPL</a>
          </div>
        </div>

        <div class="card mt">
          <div class="card-head"><h3>🧾 Giao dịch gần đây</h3><a class="small" href="#/calendar">Xem lịch →</a></div>
          <div class="list">${recent.map((t) => UI.txRow(t, { showDate: true })).join('') || UI.empty('✨', 'Chưa có giao dịch nào.<br><span class="small muted">Hãy nhập khoản thu/chi đầu tiên hoặc quét hóa đơn OCR để bắt đầu theo dõi & lập kế hoạch!</span>')}</div>
        </div>
      </div>
    </div>`;
  },
  mount(root) {
    U.$$('#inTypeSeg button').forEach((b) => b.onclick = () => {
      this.type = b.dataset.t;
      this.category = Object.keys(allCategories(this.type))[0] || 'other';
      App.render();
    });
    const setDate = (d) => { this.date = d; U.$('#inDate').value = d; U.$('#dayLabel').textContent = U.fmtDateInput(d); };
    U.$('#dayPrev', root).onclick = () => setDate(U.iso(U.addDays(U.parse(this.date), -1)));
    U.$('#dayNext', root).onclick = () => setDate(U.iso(U.addDays(U.parse(this.date), 1)));
    U.$('#inDate', root).onchange = (e) => { if (e.target.value) setDate(e.target.value); };

    const noteEl = U.$('#inNote', root);
    const amtEl = U.$('#inAmount', root);
    noteEl.oninput = () => {
      this.note = noteEl.value;
      if (!this.note.trim()) return;
      const parsed = AI.parseNatural(this.note);
      const cats = allCategories(this.type);
      if (parsed.length === 1 && !parsed[0].guessedAmount) {
        if (!amtEl.value) { amtEl.value = parsed[0].amount; this.amount = parsed[0].amount; }
        if (cats[parsed[0].category]) {
          this.category = parsed[0].category;
          U.$$('#catGrid .cat-tile', root).forEach((t) => t.classList.toggle('selected', t.dataset.cat === this.category));
        }
      } else {
        const c = AI.categorize(this.note, this.type);
        if (c.matched.length && cats[c.category]) {
          this.category = c.category;
          U.$$('#catGrid .cat-tile', root).forEach((t) => t.classList.toggle('selected', t.dataset.cat === this.category));
        }
      }
    };
    amtEl.oninput = () => { this.amount = amtEl.value; };
    U.$$('#catGrid .cat-tile', root).forEach((tile) => tile.onclick = () => {
      this.category = tile.dataset.cat;
      U.$$('#catGrid .cat-tile', root).forEach((t) => t.classList.toggle('selected', t === tile));
    });
    U.$('#mnForm', root).onsubmit = (e) => {
      e.preventDefault();
      let amount = Math.round(+amtEl.value || 0);
      let note = noteEl.value.trim();
      if (!amount && note) { const p = AI.parseNatural(note); if (p.length) { amount = p[0].amount; note = p[0].note; } }
      if (!amount) { App.toast('⚠️ Vui lòng nhập số tiền'); amtEl.focus(); return; }
      const tx = Store.addTx({ type: this.type, category: this.category, amount, note: note || catInfo(this.category).name, date: this.date, source: 'manual' });
      this.note = ''; this.amount = '';
      const msg = tx._autoPlanned
        ? `✅ Đã lưu khoản thu ${U.vnd(amount)} & AI tự động lập kế hoạch ngân sách!`
        : `✅ Đã lưu ${this.type === 'expense' ? 'khoản chi' : 'khoản thu'} ${U.vnd(amount)}`;
      App.toast(msg, () => { Store.deleteTx(tx.id); App.render(); });
      App.render();
    };
  },
};

/* ===================== 2. LỊCH ===================== */
Views.calendar = {
  year: U.today().getFullYear(),
  month: U.today().getMonth(),
  selectedDate: null,
  searchQ: '',
  dockTab: 'calendar',
  appbar() {
    const r = UI.monthRange(this.year, this.month);
    return UI.topbar(
      'Lịch giao dịch',
      `Theo dõi thu chi từng ngày trong tháng ${r.label}`,
      `<div class="period-bar">
        <button class="period-nav" id="calPrev">‹</button>
        <div class="period-pill" id="calToday">${r.label} <span class="sub">${r.sub}</span></div>
        <button class="period-nav" id="calNext">›</button>
      </div>`
    );
  },
  render() {
    const r = UI.monthRange(this.year, this.month);
    const txs = Store.state.transactions.filter((t) => t.date >= r.start && t.date <= r.end);
    const totalInc = U.sum(txs.filter((t) => t.type === 'income'), (t) => t.amount);
    const totalExp = U.sum(txs.filter((t) => t.type !== 'income'), (t) => t.amount);
    const net = totalInc - totalExp;

    const dayInc = {}, dayExp = {};
    txs.forEach((t) => {
      if (t.type === 'income') dayInc[t.date] = (dayInc[t.date] || 0) + t.amount;
      else dayExp[t.date] = (dayExp[t.date] || 0) + t.amount;
    });

    const first = new Date(this.year, this.month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(this.year, this.month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const todayStr = U.todayISO();
    const cells = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(this.year, this.month, 1 - startOffset + i);
      const ds = U.iso(d);
      const other = d.getMonth() !== this.month;
      const inc = dayInc[ds] || 0, exp = dayExp[ds] || 0;
      cells.push(`<div class="cal-cell ${other ? 'other' : ''} ${ds === todayStr ? 'today' : ''} ${ds === this.selectedDate ? 'sel' : ''}" data-day="${ds}">
        <span class="daynum">${d.getDate()}</span>
        ${inc ? `<span class="ci">+${U.short(inc)}</span>` : ''}
        ${exp ? `<span class="ce">-${U.short(exp)}</span>` : ''}
      </div>`);
    }

    const q = U.norm(this.searchQ);
    const visibleTxs = txs
      .filter((t) => (!this.selectedDate || t.date === this.selectedDate) && (!q || U.norm(t.note + ' ' + catInfo(t.category).name).includes(q)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const byDay = {};
    visibleTxs.forEach((t) => (byDay[t.date] = byDay[t.date] || []).push(t));

    return `
      <div class="rep-box-grid">
        <div class="rep-box"><span class="lbl">Chi tiêu</span><span class="val neg">-${U.vnd(totalExp)}</span></div>
        <div class="rep-box"><span class="lbl">Thu nhập</span><span class="val pos">+${U.vnd(totalInc)}</span></div>
        <div class="rep-box"><span class="lbl">Thu chi</span><span class="val">${U.vnd(net, { sign: net !== 0 })}</span></div>
      </div>

      <div class="grid g-split">
        <div class="card" style="padding:14px">
          <div class="cal-grid">
            ${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((w) => `<div class="cal-wd">${w}</div>`).join('')}
            ${cells.join('')}
          </div>
        </div>

        <div class="card" style="display:flex;flex-direction:column;max-height:560px">
          <div class="card-head" style="margin-bottom:10px">
            <h3>${this.selectedDate ? `Ngày ${U.fmtDateFull(this.selectedDate)}` : `Giao dịch tháng ${r.label}`}</h3>
            <div style="display:flex;gap:6px">
              ${this.selectedDate ? '<button class="btn btn-sm" id="calClearDay">Xem cả tháng</button>' : ''}
              <a class="btn btn-sm btn-primary" href="#/input">＋ Thêm</a>
            </div>
          </div>
          <input class="input" id="calSearchInput" placeholder="🔍 Tìm theo nội dung hoặc danh mục…" value="${U.esc(this.searchQ)}" style="margin-bottom:10px" />
          <div class="list" style="overflow-y:auto;flex:1">
            ${Object.keys(byDay).length ? Object.entries(byDay).map(([d, ts]) => {
              const dNet = U.sum(ts, (t) => (t.type === 'income' ? t.amount : -t.amount));
              return `<div class="day-head"><span>${U.fmtDateInput(d)}</span><span class="${dNet >= 0 ? 'pos' : 'neg'}">${U.vnd(dNet, { sign: true })}</span></div>${ts.map((t) => UI.txRow(t)).join('')}`;
            }).join('') : UI.empty('📅', 'Không có giao dịch phù hợp')}
          </div>
        </div>
      </div>`;
  },
  mount(root) {
    U.$('#calPrev').onclick = () => { this.month--; if (this.month < 0) { this.month = 11; this.year--; } this.selectedDate = null; App.render(); };
    U.$('#calNext').onclick = () => { this.month++; if (this.month > 11) { this.month = 0; this.year++; } this.selectedDate = null; App.render(); };
    U.$('#calToday').onclick = () => { this.year = U.today().getFullYear(); this.month = U.today().getMonth(); this.selectedDate = null; App.render(); };
    U.$$('[data-day]', root).forEach((el) => el.onclick = () => { this.selectedDate = this.selectedDate === el.dataset.day ? null : el.dataset.day; App.render(); });
    if (U.$('#calClearDay', root)) U.$('#calClearDay', root).onclick = () => { this.selectedDate = null; App.render(); };
    const si = U.$('#calSearchInput', root);
    let tm;
    si.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { this.searchQ = si.value; App.render(); const n = U.$('#calSearchInput'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 180); };
  },
};

/* ===================== 3. BÁO CÁO ===================== */
Views.report = {
  mode: 'month',
  tab: 'expense',
  year: U.today().getFullYear(),
  month: U.today().getMonth(),
  dockTab: 'report',
  appbar() {
    const r = this.mode === 'month' ? UI.monthRange(this.year, this.month) : UI.yearRange(this.year);
    return UI.topbar(
      'Báo cáo',
      `${r.label} ${r.sub}`,
      `<div class="seg-pill" id="repModeSeg">
        <button data-m="month" class="${this.mode === 'month' ? 'active' : ''}">Hàng Tháng</button>
        <button data-m="year" class="${this.mode === 'year' ? 'active' : ''}">Hàng Năm</button>
      </div>`
    );
  },
  render() {
    const r = this.mode === 'month' ? UI.monthRange(this.year, this.month) : UI.yearRange(this.year);
    const txs = Store.state.transactions.filter((t) => t.date >= r.start && t.date <= r.end);
    const totalExp = U.sum(txs.filter((t) => t.type !== 'income'), (t) => t.amount);
    const totalInc = U.sum(txs.filter((t) => t.type === 'income'), (t) => t.amount);
    const net = totalInc - totalExp;

    const listTxs = txs.filter((t) => (this.tab === 'income' ? t.type === 'income' : t.type !== 'income'));
    const byCat = {};
    listTxs.forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
    const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const tabTotal = U.sum(rows, (x) => x[1]);
    const hs = AI.healthScore();
    const alerts = UI.activeAlerts();

    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px">
        <div class="period-bar">
          <button class="period-nav" id="repPrev">‹</button>
          <div class="period-pill">${r.label} <span class="sub">${r.sub}</span></div>
          <button class="period-nav" id="repNext">›</button>
        </div>
        <a class="btn btn-sm" href="#/forecast">📈 Xem dự báo dòng tiền →</a>
      </div>

      <div class="rep-box-grid">
        <div class="rep-box"><span class="lbl">Chi tiêu</span><span class="val neg">-${U.vnd(totalExp)}</span></div>
        <div class="rep-box"><span class="lbl">Thu nhập</span><span class="val pos">+${U.vnd(totalInc)}</span></div>
        <div class="rep-box"><span class="lbl">Thu chi</span><span class="val">${U.vnd(net, { sign: net !== 0 })}</span></div>
      </div>

      <div class="grid g-split">
        <div class="card">
          <div class="underline-tabs" id="repTabSeg">
            <button data-t="expense" class="${this.tab === 'expense' ? 'active' : ''}">Chi tiêu</button>
            <button data-t="income" class="${this.tab === 'income' ? 'active inc' : ''}">Thu nhập</button>
          </div>
          ${rows.length ? `<div class="donut-wrap"><canvas id="chReportDonut"></canvas></div>` : UI.empty('📊', 'Chưa có dữ liệu trong kỳ này')}
          <div>
            ${rows.map(([cat, amt]) => {
              const c = catInfo(cat);
              const pct = tabTotal ? ((amt / tabTotal) * 100).toFixed(1) : '0.0';
              return `<div class="rep-cat-row" data-drill="${cat}">
                ${catSvg(cat, 22)}
                <div class="name">${U.esc(c.name)}</div>
                <div class="amt">${U.vnd(amt)}</div>
                <div class="pct">${pct} %</div>
                <span class="muted">${Icons.svg('chevron', 'currentColor', 16)}</span>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div>
          <div class="card">
            <div class="card-head">
              <div><h3>🩺 Điểm sức khỏe tài chính</h3><div class="card-sub">Tính từ ngày bắt đầu dùng (${U.fmtDateFull(Sel.startedAt())})</div></div>
              <span class="chip ${hs.empty ? '' : hs.level.id === 'safe' ? 'success' : hs.level.id === 'warn' ? 'warn' : 'danger'}">${hs.level.name}</span>
            </div>
            ${hs.empty
              ? UI.empty('🩺', 'Chưa có dữ liệu để chấm điểm.<br><span class="small muted">Nhập khoản thu/chi hoặc quét hóa đơn đầu tiên để kích hoạt phân tích.</span>')
              : `${UI.gauge(hs.score, hs.level.color)}<div class="mt">${hs.parts.map((p) => `<div class="kv"><div><div class="bold small">${p.name}</div><div class="tiny muted">${p.hint}</div></div><b>${Math.round(p.value)}/${p.max}</b></div>`).join('')}</div>`}
          </div>

          <div class="card mt">
            <div class="card-head"><h3>🚨 Cảnh báo sớm (${alerts.length})</h3><a class="small" href="#/advisor">Cố vấn AI →</a></div>
            ${alerts.length ? alerts.slice(0, 3).map((a) => UI.alert(a)).join('') : UI.empty('✨', Store.state.transactions.length ? 'Không có cảnh báo bất thường' : 'Hệ thống sẽ tự động cảnh báo khi phát hiện chi tiêu bất thường')}
          </div>
        </div>
      </div>`;
  },
  mount(root) {
    U.$$('#repModeSeg button').forEach((b) => b.onclick = () => { this.mode = b.dataset.m; App.render(); });
    U.$$('#repTabSeg button', root).forEach((b) => b.onclick = () => { this.tab = b.dataset.t; App.render(); });
    U.$('#repPrev', root).onclick = () => { if (this.mode === 'year') this.year--; else { this.month--; if (this.month < 0) { this.month = 11; this.year--; } } App.render(); };
    U.$('#repNext', root).onclick = () => { if (this.mode === 'year') this.year++; else { this.month++; if (this.month > 11) { this.month = 0; this.year++; } } App.render(); };

    const r = this.mode === 'month' ? UI.monthRange(this.year, this.month) : UI.yearRange(this.year);
    const listTxs = Store.state.transactions.filter((t) => t.date >= r.start && t.date <= r.end && (this.tab === 'income' ? t.type === 'income' : t.type !== 'income'));
    const byCat = {};
    listTxs.forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
    const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

    if (rows.length && U.$('#chReportDonut', root)) {
      Charts.make(U.$('#chReportDonut', root), {
        type: 'doughnut',
        data: {
          labels: rows.map(([k]) => catInfo(k).name),
          datasets: [{ data: rows.map(([, v]) => v), backgroundColor: rows.map(([k]) => catInfo(k).color), borderColor: Charts.css('--surface'), borderWidth: 2 }],
        },
        options: { maintainAspectRatio: false, cutout: '48%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${U.vnd(ctx.parsed)}` } } } },
      });
    }
    U.$$('[data-drill]', root).forEach((row) => row.onclick = () => {
      const cat = row.dataset.drill;
      const items = listTxs.filter((t) => t.category === cat).sort((a, b) => b.date.localeCompare(a.date));
      App.openModal(`${catInfo(cat).name} (${r.label})`, `<div class="list">${items.map((t) => UI.txRow(t, { showDate: true })).join('')}</div>`);
    });
  },
};

/* ===================== 4. NGÂN SÁCH ===================== */
Views.budget = {
  year: U.today().getFullYear(),
  month: U.today().getMonth(),
  dockTab: 'budget',
  appbar() {
    const r = UI.monthRange(this.year, this.month);
    return UI.topbar(
      'Ngân sách',
      'Bấm vào bất kỳ danh mục nào để chỉnh hạn mức tháng',
      `<div class="period-bar">
        <button class="period-nav" id="bgtPrev">‹</button>
        <div class="period-pill">${r.label} <span class="sub">${r.sub}</span></div>
        <button class="period-nav" id="bgtNext">›</button>
      </div>`
    );
  },
  render() {
    const r = UI.monthRange(this.year, this.month);
    const byCat = Sel.spendByCat(r.start, r.end);
    const lim = Store.state.budget.categoryLimits || {};
    const cats = allCategories('expense');
    const ruleId = Store.state.budget.rule;
    const buckets = AI.bucketStatus(ruleId);

    const totalBudget = U.sum(Object.keys(cats), (k) => lim[k] || 0);
    const totalSpent = U.sum(Object.keys(cats), (k) => byCat[k] || 0);
    const totalRem = totalBudget - totalSpent;
    const totalPct = totalBudget ? Math.round((totalSpent / totalBudget) * 100) : 0;

    const ordered = Object.entries(cats).sort((a, b) => {
      const sa = (lim[a[0]] || 0) + (byCat[a[0]] || 0);
      const sb = (lim[b[0]] || 0) + (byCat[b[0]] || 0);
      if ((sa > 0) !== (sb > 0)) return sa > 0 ? -1 : 1;
      return (lim[b[0]] || 0) - (lim[a[0]] || 0);
    });

    const hasPlan = totalBudget > 0 || totalSpent > 0;
    const income = Sel.monthlyIncome();

    return `
    <div class="grid g-split">
      <div>
        ${!hasPlan && !income ? `
          <div class="card" style="margin-bottom:16px">
            <div class="alert info">
              <div>🎯</div>
              <div>
                <div class="alert-title">Chưa có kế hoạch ngân sách</div>
                <div class="alert-text">Bạn đang bắt đầu mới tinh (0đ). Hãy nhập khoản <b>Tiền thu</b> đầu tiên ở mục <a href="#/input">Nhập vào</a> (hoặc nhập mức thu nhập dự kiến ở khung bên phải), AI sẽ tự động chia hạn mức theo quy tắc 50/30/20 hoặc 6 chiếc lọ cho bạn.</div>
              </div>
            </div>
          </div>` : ''}
        <div class="bgt-item hero">
          <div class="bgt-top">
            <div class="bgt-name">Tổng ngân sách</div>
            <div class="bgt-rem">Còn lại:<b class="${totalRem < 0 ? 'neg' : ''}">${U.vnd(totalRem)}</b></div>
          </div>
          <div class="bgt-bar-row">
            <div class="bgt-track"><div class="bgt-fill ${totalPct > 100 ? 'over' : ''}" style="width:${U.clamp(totalPct, 0, 100)}%"></div></div>
            <div class="bgt-pct">${totalPct} %</div>
          </div>
          <div class="bgt-foot"><span>Ngân sách ${U.vnd(totalBudget)}</span><span>Chi tiêu ${U.vnd(totalSpent)}</span></div>
        </div>

        <div class="grid g-2">
          ${ordered.map(([k, c]) => {
            const L = lim[k] || 0, sp = byCat[k] || 0, rem = L - sp;
            const pct = L ? Math.round((sp / L) * 100) : (sp ? 100 : 0);
            return `<div class="bgt-item" data-bgt-cat="${k}">
              <div class="bgt-top">
                <div class="bgt-name">${Icons.svg(c.icon || 'other', c.color || '#94a3b8', 21)} ${U.esc(c.name)}</div>
                <div class="bgt-rem">Còn:<b class="${rem < 0 ? 'neg' : ''}">${U.vnd(rem)}</b></div>
              </div>
              <div class="bgt-bar-row">
                <div class="bgt-track"><div class="bgt-fill ${pct > 100 ? 'over' : ''}" style="width:${U.clamp(pct, 0, 100)}%"></div></div>
                <div class="bgt-pct">${pct} %</div>
              </div>
              <div class="bgt-foot"><span>Ngân sách ${U.vnd(L)}</span><span>Chi tiêu ${U.vnd(sp)}</span></div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div>
        <div class="card">
          <div class="card-head"><div><h3>🎯 Quy tắc ngân sách thông minh</h3><div class="card-sub">Thu nhập ghi nhận: ${U.vnd(income)}/tháng</div></div></div>
          <div class="seg-pill" id="bgtRuleSeg" style="width:100%;display:grid;grid-template-columns:1fr 1fr;margin-bottom:14px">
            ${Object.entries(BUDGET_RULES).map(([k, br]) => `<button data-r="${k}" class="${k === ruleId ? 'active' : ''}">${br.name}</button>`).join('')}
          </div>
          ${income > 0
            ? `<div>${buckets.map((b) => `<div class="kv"><span>${b.icon} ${b.name}</span><b>${U.vnd(b.limit)}</b></div>`).join('')}</div>
               <button class="submit-pill primary" id="applyRuleAI">✨ Áp dụng đề xuất AI</button>`
            : `<div class="small muted">Nhập thu nhập / trợ cấp hàng tháng để AI tự động đề xuất ngân sách ngay:</div>
               <form id="quickIncBgt" style="display:flex;gap:8px;margin-top:10px">
                 <input class="input" name="inc" type="number" step="100000" min="100000" placeholder="VD: 4000000" required />
                 <button class="btn btn-primary" style="white-space:nowrap">Lập kế hoạch</button>
               </form>`}
        </div>
      </div>
    </div>`;
  },
  mount(root) {
    U.$('#bgtPrev').onclick = () => { this.month--; if (this.month < 0) { this.month = 11; this.year--; } App.render(); };
    U.$('#bgtNext').onclick = () => { this.month++; if (this.month > 11) { this.month = 0; this.year++; } App.render(); };
    U.$$('#bgtRuleSeg button', root).forEach((b) => b.onclick = () => {
      Store.state.budget.rule = b.dataset.r;
      Store.state.budget.categoryLimits = AI.suggestCategoryLimits(b.dataset.r);
      Store.save(); App.toast(`🎯 Đã áp dụng ${BUDGET_RULES[b.dataset.r].name}`); App.render();
    });
    if (U.$('#applyRuleAI', root)) {
      U.$('#applyRuleAI', root).onclick = () => {
        Store.state.budget.categoryLimits = AI.suggestCategoryLimits(Store.state.budget.rule);
        Store.save(); App.toast('✨ Đã cập nhật hạn mức AI đề xuất'); App.render();
      };
    }
    if (U.$('#quickIncBgt', root)) {
      U.$('#quickIncBgt', root).onsubmit = (e) => {
        e.preventDefault();
        const amt = Math.round(+new FormData(e.target).get('inc') || 0);
        if (!amt) return;
        Store.state.settings.incomes.push({ id: U.uid(), name: 'Thu nhập / Trợ cấp tháng', amount: amt, day: Math.min(28, U.today().getDate()), category: 'allowance' });
        Store.state.budget.categoryLimits = AI.suggestCategoryLimits(Store.state.budget.rule);
        Store.save();
        App.toast(`🎯 Đã lập kế hoạch ${BUDGET_RULES[Store.state.budget.rule].name} từ ${U.vnd(amt)}/tháng`);
        App.render();
      };
    }
    U.$$('[data-bgt-cat]', root).forEach((el) => el.onclick = () => {
      const cat = el.dataset.bgtCat, c = catInfo(cat), cur = Store.state.budget.categoryLimits[cat] || 0;
      const sugg = AI.suggestCategoryLimits(Store.state.budget.rule)[cat] || 0;
      App.openModal(`Ngân sách: ${c.name}`, `<form id="bgtOneForm">
        <div class="field"><label>Hạn mức hàng tháng (đ)</label><input class="input" name="limit" type="number" step="10000" min="0" value="${cur}" autofocus /></div>
        ${sugg ? `<div class="small muted mt-sm">✨ AI đề xuất: <b>${U.vnd(sugg)}</b></div>` : ''}
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">💾 Lưu hạn mức</button></div>
      </form>`);
      U.$('#bgtOneForm').onsubmit = (e) => { e.preventDefault(); Store.state.budget.categoryLimits[cat] = Math.max(0, Math.round(+new FormData(e.target).get('limit') || 0)); Store.save(); App.closeModal(); App.toast(`✅ Đã lưu ngân sách ${c.name}`); App.render(); };
    });
  },
};

/* ===================== 5. QUẢN LÝ DANH MỤC (Desktop 2-col) ===================== */
Views.categories = {
  type: 'expense',
  selectedId: null,
  dockTab: 'more',
  appbar() {
    return UI.topbar(
      'Quản lý danh mục',
      'Thêm, đổi tên, chọn màu và biểu tượng cho từng danh mục',
      `<div class="seg-pill" id="cmTypeSeg">
        <button data-t="expense" class="${this.type === 'expense' ? 'active' : ''}">Chi tiêu</button>
        <button data-t="income" class="${this.type === 'income' ? 'active' : ''}">Thu nhập</button>
      </div>`
    );
  },
  render(params) {
    if (params.type === 'income' || params.type === 'expense') this.type = params.type;
    const cats = allCategories(this.type);
    const editing = this.selectedId && cats[this.selectedId] ? { id: this.selectedId, ...cats[this.selectedId] } : null;
    const iconKeys = ['food', 'daily', 'clothes', 'cosmetics', 'social', 'health', 'education', 'bills', 'transport', 'phone', 'housing', 'club', 'shopping', 'cafe', 'parking', 'entertainment', 'debt', 'allowance', 'salary', 'scholarship', 'other_income', 'other'];
    const colors = ['#ea580c', '#22c55e', '#6366f1', '#ec4899', '#eab308', '#34d399', '#f87171', '#38bdf8', '#c27850', '#94a3b8', '#f59e0b', '#ef4444', '#facc15', '#d97706', '#db2777', '#a78bfa'];
    const curIcon = editing ? editing.icon : (this.type === 'income' ? 'other_income' : 'shopping');
    const curColor = editing ? editing.color : '#f97316';

    return `
    <div class="grid g-split">
      <div>
        <div class="ios-card" style="margin-bottom:12px">
          <div class="ios-row ${!editing ? 'selected' : ''}" id="cmNewBtn">
            ${Icons.svg('tag', '#3b82f6', 20)}
            <div class="label bold">＋ Thêm danh mục mới</div>
            <span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span>
          </div>
        </div>
        <div class="ios-card">
          ${Object.entries(cats).map(([k, c]) => `<div class="ios-row ${this.selectedId === k ? 'selected' : ''}" data-cat-sel="${k}">
            ${Icons.svg(c.icon || 'other', c.color || '#94a3b8', 22)}
            <div class="label">${U.esc(c.name)}</div>
            <span class="meta">${this.type === 'expense' ? (GROUPS[c.group]?.name || '') : 'Thu nhập'}</span>
            <span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span>
          </div>`).join('')}
        </div>
      </div>

      <div class="card" style="align-self:start;position:sticky;top:84px">
        <div class="card-head"><h3>${editing ? `Chỉnh sửa: ${U.esc(editing.name)}` : 'Thêm danh mục mới'}</h3>${editing ? `<button class="btn btn-sm btn-danger" id="cmDelCur">🗑️ Xóa</button>` : ''}</div>
        <form id="catForm">
          <div class="field"><label>Tên danh mục</label><input class="input" name="name" required placeholder="VD: Móc khoá, Sửa đồ, Gym…" value="${U.esc(editing?.name || '')}" /></div>
          ${this.type === 'expense' ? `<div class="field mt-sm"><label>Nhóm ngân sách</label><select class="input" name="group">${Object.entries(GROUPS).map(([g, G]) => `<option value="${g}" ${(editing?.group || 'essential') === g ? 'selected' : ''}>${G.name}</option>`).join('')}</select></div>` : ''}
          <div class="field mt-sm"><label>Màu biểu tượng</label>
            <div class="chips" id="colPick">${colors.map((col) => `<button type="button" data-col="${col}" style="width:26px;height:26px;border-radius:50%;background:${col};border:2px solid ${col === curColor ? '#fff' : 'transparent'};cursor:pointer"></button>`).join('')}</div>
          </div>
          <div class="field mt-sm"><label>Biểu tượng</label>
            <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px" id="icoPick">${iconKeys.map((ik) => `<button type="button" class="cat-tile ${ik === curIcon ? 'selected' : ''}" data-ik="${ik}" style="padding:9px">${Icons.svg(ik, curColor, 20)}</button>`).join('')}</div>
          </div>
          <button class="submit-pill primary">${editing ? '💾 Lưu thay đổi' : '＋ Tạo danh mục'}</button>
        </form>
      </div>
    </div>`;
  },
  mount(root) {
    U.$$('#cmTypeSeg button').forEach((b) => b.onclick = () => { this.type = b.dataset.t; this.selectedId = null; App.render(); });
    U.$('#cmNewBtn', root).onclick = () => { this.selectedId = null; App.render(); };
    U.$$('[data-cat-sel]', root).forEach((r) => r.onclick = () => { this.selectedId = r.dataset.catSel; App.render(); });

    const cats = allCategories(this.type);
    const editing = this.selectedId && cats[this.selectedId] ? cats[this.selectedId] : null;
    let pickedIcon = editing?.icon || (this.type === 'income' ? 'other_income' : 'shopping');
    let pickedColor = editing?.color || '#f97316';

    const redrawIcons = () => {
      U.$$('#icoPick button', root).forEach((b) => {
        b.classList.toggle('selected', b.dataset.ik === pickedIcon);
        b.innerHTML = Icons.svg(b.dataset.ik, pickedColor, 20);
      });
    };
    U.$$('#colPick button', root).forEach((b) => b.onclick = () => {
      pickedColor = b.dataset.col;
      U.$$('#colPick button', root).forEach((x) => { x.style.borderColor = x === b ? '#fff' : 'transparent'; });
      redrawIcons();
    });
    U.$$('#icoPick button', root).forEach((b) => b.onclick = () => { pickedIcon = b.dataset.ik; redrawIcons(); });

    if (U.$('#cmDelCur', root)) {
      U.$('#cmDelCur', root).onclick = () => {
        if (!confirm(`Xóa danh mục "${editing.name}"?`)) return;
        const hidden = Store.state.settings.hiddenCategories || [];
        if (!hidden.includes(this.selectedId)) hidden.push(this.selectedId);
        Store.state.settings.hiddenCategories = hidden;
        this.selectedId = null; Store.save(); App.toast('🗑️ Đã xóa danh mục'); App.render();
      };
    }

    U.$('#catForm', root).onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const name = fd.get('name').trim();
      if (!name) return;
      const cid = this.selectedId || ('custom_' + U.uid());
      const custom = Store.state.settings.customCategories || {};
      custom[cid] = { name, icon: pickedIcon, color: pickedColor, group: fd.get('group') || 'essential', type: this.type };
      Store.state.settings.customCategories = custom;
      this.selectedId = cid; Store.save(); App.toast('✅ Đã lưu danh mục'); App.render();
    };
  },
};
