/* ==========================================================
   views.js – MoneyNote OLED Primary Screens:
   - #/input      (Image 2: Nhập khoản chi/thu + 3-col SVG grid)
   - #/categories (Image 1: Quản lý danh mục Chi tiêu / Thu nhập)
   - #/calendar   (Lịch thu chi hàng tháng + danh sách theo ngày)
   - #/report     (Image 4: Báo cáo Hàng Tháng/Năm + Donut + Health Score)
   - #/budget     (Image 3: Ngân sách thanh cam trên nền trắng + 50/30/20)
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
      ${actions ? `<div style="display:flex;gap:2px"><button class="btn btn-ghost btn-sm" style="padding:4px 6px" data-edit-tx="${t.id}" title="Sửa">✏️</button><button class="btn btn-ghost btn-sm" style="padding:4px 6px" data-del-tx="${t.id}" title="Xóa">🗑️</button></div>` : ''}
    </div>`;
  },
  alert(a, dismiss = false) {
    return `<div class="alert ${a.level}"><div>${a.icon}</div><div style="flex:1"><div class="alert-title">${U.esc(a.title)}</div><div class="alert-text">${U.esc(a.text)}</div></div>${dismiss ? `<button class="x" data-dismiss="${a.id}" title="Ẩn">✕</button>` : ''}</div>`;
  },
  gauge(score, color) {
    const r = 64, c = Math.PI * r, p = U.clamp(score / 100, 0, 1);
    return `<div class="gauge"><svg viewBox="0 0 160 88"><path d="M16 78 A64 64 0 0 1 144 78" fill="none" stroke="var(--surface-3)" stroke-width="12" stroke-linecap="round"/>
      <path d="M16 78 A64 64 0 0 1 144 78" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="transition:stroke-dashoffset .8s ease"/></svg>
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
      start: U.iso(start),
      end: U.iso(end),
      label: `${U.pad(m + 1)}/${y}`,
      sub: `(01/${U.pad(m + 1)} – ${U.pad(end.getDate())}/${U.pad(m + 1)})`,
    };
  },
  yearRange(y) {
    return { start: `${y}-01-01`, end: `${y}-12-31`, label: `Năm ${y}`, sub: `(01/01 – 31/12)` };
  },
};

const Views = {};

/* ===================== 1. NHẬP VÀO (Image 2) ===================== */
Views.input = {
  type: 'expense',
  date: U.todayISO(),
  category: 'food',
  note: '',
  amount: '',
  dockTab: 'input',
  appbar() {
    return `
      <div class="appbar-slot"><a href="#/ocr" class="circle-btn" title="Quét hóa đơn OCR">${Icons.svg('scan', 'currentColor', 20)}</a></div>
      <div class="seg-pill" id="inTypeSeg">
        <button data-t="expense" class="${this.type === 'expense' ? 'active' : ''}">Tiền chi</button>
        <button data-t="income" class="${this.type === 'income' ? 'active' : ''}">Tiền thu</button>
      </div>
      <div class="appbar-slot right"><a href="#/ai-input" class="circle-btn" title="Nhập bằng ngôn ngữ tự nhiên / Giọng nói">${Icons.svg('sparkle', '#38bdf8', 19)}</a></div>`;
  },
  render() {
    const cats = allCategories(this.type);
    if (!cats[this.category]) this.category = Object.keys(cats)[0] || 'other';
    return `
    <form class="mn-form" id="mnForm">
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
        <input class="mn-input-plain" id="inNote" placeholder="Chưa nhập vào (hoặc gõ: Ăn trưa 35k)" value="${U.esc(this.note)}" autocomplete="off" />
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
        <a href="#/categories?type=${this.type}" class="small muted" style="display:inline-flex;align-items:center;gap:2px">Chỉnh sửa ${Icons.svg('chevron', 'currentColor', 14)}</a>
      </div>

      <div class="cat-grid" id="catGrid">
        ${Object.entries(cats).map(([k, c]) => `<button type="button" class="cat-tile ${this.category === k ? 'selected' : ''}" data-cat="${k}">
          ${Icons.svg(c.icon || 'other', c.color || '#94a3b8', 26)}
          <span class="name">${U.esc(c.name)}</span>
        </button>`).join('')}
      </div>

      <button type="submit" class="submit-pill">${this.type === 'expense' ? 'Nhập khoản chi' : 'Nhập khoản thu'}</button>
    </form>`;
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
      // Hỗ trợ AI tự nhận diện số tiền & danh mục ngay khi gõ ghi chú!
      if (!this.note.trim()) return;
      const parsed = AI.parseNatural(this.note);
      if (parsed.length === 1 && !parsed[0].guessedAmount) {
        if (!amtEl.value) { amtEl.value = parsed[0].amount; this.amount = parsed[0].amount; }
        const cats = allCategories(this.type);
        if (cats[parsed[0].category]) {
          this.category = parsed[0].category;
          U.$$('#catGrid .cat-tile', root).forEach((t) => t.classList.toggle('selected', t.dataset.cat === this.category));
        }
      } else {
        const c = AI.categorize(this.note, this.type);
        const cats = allCategories(this.type);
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
      if (!amount && note) {
        const p = AI.parseNatural(note);
        if (p.length) { amount = p[0].amount; note = p[0].note; }
      }
      if (!amount) { App.toast('⚠️ Vui lòng nhập số tiền'); amtEl.focus(); return; }
      const tx = Store.addTx({
        type: this.type,
        category: this.category,
        amount,
        note: note || catInfo(this.category).name,
        date: this.date,
        source: 'manual',
      });
      this.note = '';
      this.amount = '';
      App.toast(`✅ Đã lưu ${this.type === 'expense' ? 'khoản chi' : 'khoản thu'} ${U.vnd(amount)}`, () => {
        Store.deleteTx(tx.id);
        App.render();
      });
      App.render();
    };
  },
};

/* ===================== 2. QUẢN LÝ DANH MỤC (Image 1) ===================== */
Views.categories = {
  type: 'expense',
  editMode: false,
  dockTab: 'more',
  appbar() {
    return `
      <div class="appbar-slot"><button class="circle-btn" id="catBack" aria-label="Quay lại">${Icons.svg('back', 'currentColor', 20)}</button></div>
      <div class="seg-pill" id="cmTypeSeg">
        <button data-t="expense" class="${this.type === 'expense' ? 'active' : ''}">Chi tiêu</button>
        <button data-t="income" class="${this.type === 'income' ? 'active' : ''}">Thu nhập</button>
      </div>
      <div class="appbar-slot right"><button class="pill-btn ${this.editMode ? 'active' : ''}" id="cmEditBtn">${this.editMode ? 'Xong' : 'Chỉnh sửa'}</button></div>`;
  },
  render(params) {
    if (params.type === 'income' || params.type === 'expense') this.type = params.type;
    const cats = allCategories(this.type);
    return `
      <div class="ios-card" style="border-radius:999px;margin-top:4px">
        <div class="ios-row" id="cmAddBtn" style="padding:14px 18px">
          <div class="label">Thêm danh mục</div>
          <span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span>
        </div>
      </div>

      <div class="ios-card">
        ${Object.entries(cats).map(([k, c]) => `<div class="ios-row" data-cat-edit="${k}">
          ${Icons.svg(c.icon || 'other', c.color || '#94a3b8', 22)}
          <div class="label">${U.esc(c.name)}</div>
          ${this.editMode ? `<button type="button" class="btn btn-sm btn-danger" data-cat-del="${k}">Xóa</button>` : `<span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span>`}
        </div>`).join('')}
      </div>`;
  },
  mount(root) {
    U.$('#catBack').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/input');
    U.$$('#cmTypeSeg button').forEach((b) => b.onclick = () => { this.type = b.dataset.t; App.render(); });
    U.$('#cmEditBtn').onclick = () => { this.editMode = !this.editMode; App.render(); };
    U.$('#cmAddBtn', root).onclick = () => this.openCatModal();
    U.$$('[data-cat-del]', root).forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const id = b.dataset.catDel;
      if (!confirm(`Ẩn/xóa danh mục "${catInfo(id).name}"?`)) return;
      const hidden = Store.state.settings.hiddenCategories || [];
      if (!hidden.includes(id)) hidden.push(id);
      Store.state.settings.hiddenCategories = hidden;
      Store.save();
      App.toast('🗑️ Đã xóa danh mục');
      App.render();
    });
    U.$$('[data-cat-edit]', root).forEach((r) => r.onclick = () => this.openCatModal(r.dataset.catEdit));
  },
  openCatModal(id = null) {
    const existing = id ? catInfo(id) : { name: '', icon: this.type === 'income' ? 'other_income' : 'shopping', color: '#f97316', group: 'essential' };
    const iconKeys = ['food', 'daily', 'clothes', 'cosmetics', 'social', 'health', 'education', 'bills', 'transport', 'phone', 'housing', 'club', 'shopping', 'cafe', 'parking', 'entertainment', 'debt', 'allowance', 'salary', 'scholarship', 'other_income', 'other'];
    const colors = ['#ea580c', '#22c55e', '#6366f1', '#ec4899', '#eab308', '#34d399', '#f87171', '#38bdf8', '#c27850', '#94a3b8', '#f59e0b', '#ef4444', '#facc15', '#d97706', '#db2777', '#a78bfa'];
    let pickedIcon = existing.icon || 'other';
    let pickedColor = existing.color || '#f97316';

    App.openModal(id ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới', `
      <form id="catForm">
        <div class="field"><label>Tên danh mục</label><input class="input" name="name" required placeholder="VD: Móc khoá, Sửa đồ, Gym…" value="${U.esc(existing.name)}" /></div>
        ${this.type === 'expense' ? `<div class="field mt-sm"><label>Nhóm ngân sách</label><select class="input" name="group">${Object.entries(GROUPS).map(([g, G]) => `<option value="${g}" ${existing.group === g ? 'selected' : ''}>${G.name}</option>`).join('')}</select></div>` : ''}
        <div class="field mt-sm"><label>Màu biểu tượng</label>
          <div class="chips" id="colPick">${colors.map((col) => `<button type="button" data-col="${col}" style="width:26px;height:26px;border-radius:50%;background:${col};border:2px solid ${col === pickedColor ? '#fff' : 'transparent'};cursor:pointer"></button>`).join('')}</div>
        </div>
        <div class="field mt-sm"><label>Biểu tượng</label>
          <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px" id="icoPick">${iconKeys.map((ik) => `<button type="button" class="cat-tile ${ik === pickedIcon ? 'selected' : ''}" data-ik="${ik}" style="padding:8px">${Icons.svg(ik, pickedColor, 20)}</button>`).join('')}</div>
        </div>
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">💾 Lưu danh mục</button></div>
      </form>`);

    const redrawIcons = () => {
      U.$$('#icoPick button').forEach((b) => {
        b.classList.toggle('selected', b.dataset.ik === pickedIcon);
        b.innerHTML = Icons.svg(b.dataset.ik, pickedColor, 20);
      });
    };
    U.$$('#colPick button').forEach((b) => b.onclick = () => {
      pickedColor = b.dataset.col;
      U.$$('#colPick button').forEach((x) => { x.style.borderColor = x === b ? '#fff' : 'transparent'; });
      redrawIcons();
    });
    U.$$('#icoPick button').forEach((b) => b.onclick = () => { pickedIcon = b.dataset.ik; redrawIcons(); });
    U.$('#catForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const name = fd.get('name').trim();
      if (!name) return;
      const cid = id || ('custom_' + U.uid());
      const custom = Store.state.settings.customCategories || {};
      custom[cid] = { name, icon: pickedIcon, color: pickedColor, group: fd.get('group') || 'essential', type: this.type };
      Store.state.settings.customCategories = custom;
      Store.save();
      App.closeModal();
      App.toast('✅ Đã lưu danh mục');
      App.render();
    };
  },
};

/* ===================== 3. LỊCH (Bottom Tab 2) ===================== */
Views.calendar = {
  year: U.today().getFullYear(),
  month: U.today().getMonth(),
  selectedDate: null,
  searchQ: '',
  dockTab: 'calendar',
  appbar() {
    return `
      <div class="appbar-slot"><a href="#/ocr" class="circle-btn" title="Quét hóa đơn">${Icons.svg('scan', 'currentColor', 20)}</a></div>
      <div class="appbar-title">Lịch</div>
      <div class="appbar-slot right"><button class="circle-btn" id="calSearchBtn" title="Tìm kiếm">${Icons.svg('search', 'currentColor', 19)}</button></div>`;
  },
  render() {
    const r = UI.monthRange(this.year, this.month);
    const txs = Store.state.transactions.filter((t) => t.date >= r.start && t.date <= r.end);
    const totalInc = U.sum(txs.filter((t) => t.type === 'income'), (t) => t.amount);
    const totalExp = U.sum(txs.filter((t) => t.type !== 'income'), (t) => t.amount);
    const net = totalInc - totalExp;

    // Daily sums map
    const dayInc = {}, dayExp = {};
    txs.forEach((t) => {
      if (t.type === 'income') dayInc[t.date] = (dayInc[t.date] || 0) + t.amount;
      else dayExp[t.date] = (dayExp[t.date] || 0) + t.amount;
    });

    // Build calendar cells (Mon..Sun)
    const first = new Date(this.year, this.month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Mon=0
    const daysInMonth = new Date(this.year, this.month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const todayStr = U.todayISO();
    const cells = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(this.year, this.month, 1 - startOffset + i);
      const ds = U.iso(d);
      const other = d.getMonth() !== this.month;
      const inc = dayInc[ds] || 0;
      const exp = dayExp[ds] || 0;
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
      <div class="period-bar">
        <button class="period-nav" id="calPrev">‹</button>
        <div class="period-pill" id="calToday">${r.label} <span class="sub">${r.sub}</span></div>
        <button class="period-nav" id="calNext">›</button>
      </div>

      ${this.searchQ ? `<div class="chips" style="margin-bottom:8px"><span class="chip info">Tìm: "${U.esc(this.searchQ)}"</span><button class="chip click" id="calClearQ">✕ Xóa lọc</button></div>` : ''}

      <div class="cal-summary">
        <div><div class="lbl">Thu nhập</div><div class="val pos">+${U.vnd(totalInc)}</div></div>
        <div><div class="lbl">Chi tiêu</div><div class="val neg">-${U.vnd(totalExp)}</div></div>
        <div><div class="lbl">Tổng</div><div class="val">${U.vnd(net, { sign: true })}</div></div>
      </div>

      <div class="cal-grid">
        ${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((w) => `<div class="cal-wd">${w}</div>`).join('')}
        ${cells.join('')}
      </div>

      ${this.selectedDate ? `<div class="chips" style="margin-bottom:6px"><span class="chip primary">Ngày ${U.fmtDateFull(this.selectedDate)}</span><button class="chip click" id="calClearDay">Xem cả tháng</button></div>` : ''}

      <div class="list">
        ${Object.keys(byDay).length ? Object.entries(byDay).map(([d, ts]) => {
          const dNet = U.sum(ts, (t) => (t.type === 'income' ? t.amount : -t.amount));
          return `<div class="day-head"><span>${U.fmtDateInput(d)}</span><span class="${dNet >= 0 ? 'pos' : 'neg'}">${U.vnd(dNet, { sign: true })}</span></div>${ts.map((t) => UI.txRow(t)).join('')}`;
        }).join('') : UI.empty('📅', 'Không có giao dịch trong khoảng này')}
      </div>`;
  },
  mount(root) {
    U.$('#calPrev', root).onclick = () => { this.month--; if (this.month < 0) { this.month = 11; this.year--; } this.selectedDate = null; App.render(); };
    U.$('#calNext', root).onclick = () => { this.month++; if (this.month > 11) { this.month = 0; this.year++; } this.selectedDate = null; App.render(); };
    U.$('#calToday', root).onclick = () => { this.year = U.today().getFullYear(); this.month = U.today().getMonth(); this.selectedDate = null; App.render(); };
    U.$$('[data-day]', root).forEach((el) => el.onclick = () => {
      this.selectedDate = this.selectedDate === el.dataset.day ? null : el.dataset.day;
      App.render();
    });
    if (U.$('#calClearDay', root)) U.$('#calClearDay', root).onclick = () => { this.selectedDate = null; App.render(); };
    if (U.$('#calClearQ', root)) U.$('#calClearQ', root).onclick = () => { this.searchQ = ''; App.render(); };
    U.$('#calSearchBtn').onclick = () => {
      const q = prompt('Tìm giao dịch theo nội dung hoặc danh mục:', this.searchQ);
      if (q !== null) { this.searchQ = q.trim(); App.render(); }
    };
  },
};

/* ===================== 4. BÁO CÁO (Image 4) ===================== */
Views.report = {
  mode: 'month', // 'month' | 'year'
  tab: 'expense', // 'expense' | 'income'
  year: U.today().getFullYear(),
  month: U.today().getMonth(),
  dockTab: 'report',
  appbar() {
    return `
      <div class="appbar-slot"><a href="#/ocr" class="circle-btn" title="Quét hóa đơn">${Icons.svg('scan', 'currentColor', 20)}</a></div>
      <div class="seg-pill" id="repModeSeg">
        <button data-m="month" class="${this.mode === 'month' ? 'active' : ''}">Hàng Tháng</button>
        <button data-m="year" class="${this.mode === 'year' ? 'active' : ''}">Hàng Năm</button>
      </div>
      <div class="appbar-slot right"><a href="#/calendar" class="circle-btn" title="Tìm kiếm giao dịch">${Icons.svg('search', 'currentColor', 19)}</a></div>`;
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

    return `
      <div class="period-bar">
        <button class="period-nav" id="repPrev">‹</button>
        <div class="period-pill">${r.label} <span class="sub">${r.sub}</span></div>
        <button class="period-nav" id="repNext">›</button>
      </div>

      <div class="rep-box-grid">
        <div class="rep-box"><span class="lbl">Chi tiêu</span><span class="val neg">-${U.vnd(totalExp)}</span></div>
        <div class="rep-box"><span class="lbl">Thu nhập</span><span class="val pos">+${U.vnd(totalInc)}</span></div>
        <div class="rep-box full"><span class="lbl">Thu chi</span><span class="val">${U.vnd(net, { sign: net !== 0 })}</span></div>
      </div>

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

      <div class="card mt">
        <div class="card-head">
          <div><h3>🩺 Điểm sức khỏe tài chính</h3><div class="card-sub">Số dư ví hiện tại: ${U.vnd(Sel.balance())}</div></div>
          <span class="chip ${hs.level.id === 'safe' ? 'success' : hs.level.id === 'warn' ? 'warn' : 'danger'}">${hs.level.name}</span>
        </div>
        ${UI.gauge(hs.score, hs.level.color)}
        <div class="mt-sm">${hs.parts.map((p) => `<div class="kv"><span>${p.name}</span><b>${Math.round(p.value)}/${p.max}</b></div>`).join('')}</div>
      </div>`;
  },
  mount(root) {
    U.$$('#repModeSeg button').forEach((b) => b.onclick = () => { this.mode = b.dataset.m; App.render(); });
    U.$$('#repTabSeg button', root).forEach((b) => b.onclick = () => { this.tab = b.dataset.t; App.render(); });
    U.$('#repPrev', root).onclick = () => {
      if (this.mode === 'year') this.year--;
      else { this.month--; if (this.month < 0) { this.month = 11; this.year--; } }
      App.render();
    };
    U.$('#repNext', root).onclick = () => {
      if (this.mode === 'year') this.year++;
      else { this.month++; if (this.month > 11) { this.month = 0; this.year++; } }
      App.render();
    };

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
          datasets: [{
            data: rows.map(([, v]) => v),
            backgroundColor: rows.map(([k]) => catInfo(k).color),
            borderColor: Charts.css('--bg'),
            borderWidth: 2,
          }],
        },
        options: {
          maintainAspectRatio: false,
          cutout: '46%',
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${U.vnd(ctx.parsed)}` } },
          },
        },
      });
    }

    U.$$('[data-drill]', root).forEach((row) => row.onclick = () => {
      const cat = row.dataset.drill;
      const items = listTxs.filter((t) => t.category === cat).sort((a, b) => b.date.localeCompare(a.date));
      App.openModal(`${catInfo(cat).name} (${r.label})`, `<div class="list">${items.map((t) => UI.txRow(t, { showDate: true })).join('')}</div>`);
    });
  },
};

/* ===================== 5. NGÂN SÁCH (Image 3) ===================== */
Views.budget = {
  year: U.today().getFullYear(),
  month: U.today().getMonth(),
  dockTab: 'budget',
  appbar() {
    return `
      <div class="appbar-slot"><a href="#/ocr" class="circle-btn" title="Quét hóa đơn">${Icons.svg('scan', 'currentColor', 20)}</a></div>
      <div class="appbar-title">Ngân sách</div>
      <div class="appbar-slot right"><button class="circle-btn" id="bgtRuleBtn" title="Quy tắc ngân sách thông minh 50/30/20 & 6 chiếc lọ">${Icons.svg('sliders', 'currentColor', 19)}</button></div>`;
  },
  render() {
    const r = UI.monthRange(this.year, this.month);
    const byCat = Sel.spendByCat(r.start, r.end);
    const lim = Store.state.budget.categoryLimits || {};
    const cats = allCategories('expense');

    const totalBudget = U.sum(Object.keys(cats), (k) => lim[k] || 0);
    const totalSpent = U.sum(Object.keys(cats), (k) => byCat[k] || 0);
    const totalRem = totalBudget - totalSpent;
    const totalPct = totalBudget ? Math.round((totalSpent / totalBudget) * 100) : 0;

    // Hiển thị các danh mục đã có hạn mức hoặc đã chi trước, sau đó các danh mục còn lại
    const ordered = Object.entries(cats).sort((a, b) => {
      const sa = (lim[a[0]] || 0) + (byCat[a[0]] || 0);
      const sb = (lim[b[0]] || 0) + (byCat[b[0]] || 0);
      if ((sa > 0) !== (sb > 0)) return sa > 0 ? -1 : 1;
      return (lim[b[0]] || 0) - (lim[a[0]] || 0);
    });

    return `
      <div class="period-bar">
        <button class="period-nav" id="bgtPrev">‹</button>
        <div class="period-pill">${r.label} <span class="sub">${r.sub}</span></div>
        <button class="period-nav" id="bgtNext">›</button>
      </div>

      <div class="bgt-item" id="bgtTotalRow">
        <div class="bgt-top">
          <div class="bgt-name">Tổng ngân sách</div>
          <div class="bgt-rem">Còn lại:<b class="${totalRem < 0 ? 'neg' : ''}">${U.vnd(totalRem)}</b></div>
        </div>
        <div class="bgt-bar-row">
          <div class="bgt-track"><div class="bgt-fill ${totalPct > 100 ? 'over' : ''}" style="width:${U.clamp(totalPct, 0, 100)}%"></div></div>
          <div class="bgt-pct">${totalPct} %</div>
          <span class="muted">${Icons.svg('chevron', 'currentColor', 16)}</span>
        </div>
        <div class="bgt-foot">
          <span>Ngân sách ${U.vnd(totalBudget)}</span>
          <span>Chi tiêu ${U.vnd(totalSpent)}</span>
        </div>
      </div>

      ${ordered.map(([k, c]) => {
        const L = lim[k] || 0;
        const sp = byCat[k] || 0;
        const rem = L - sp;
        const pct = L ? Math.round((sp / L) * 100) : (sp ? 100 : 0);
        return `<div class="bgt-item" data-bgt-cat="${k}">
          <div class="bgt-top">
            <div class="bgt-name">${Icons.svg(c.icon || 'other', c.color || '#94a3b8', 22)} ${U.esc(c.name)}</div>
            <div class="bgt-rem">Còn lại:<b class="${rem < 0 ? 'neg' : ''}">${U.vnd(rem)}</b></div>
          </div>
          <div class="bgt-bar-row">
            <div class="bgt-track"><div class="bgt-fill ${pct > 100 ? 'over' : ''}" style="width:${U.clamp(pct, 0, 100)}%"></div></div>
            <div class="bgt-pct">${pct} %</div>
            <span class="muted">${Icons.svg('chevron', 'currentColor', 16)}</span>
          </div>
          <div class="bgt-foot">
            <span>Ngân sách ${U.vnd(L)}</span>
            <span>Chi tiêu ${U.vnd(sp)}</span>
          </div>
        </div>`;
      }).join('')}`;
  },
  mount(root) {
    U.$('#bgtPrev', root).onclick = () => { this.month--; if (this.month < 0) { this.month = 11; this.year--; } App.render(); };
    U.$('#bgtNext', root).onclick = () => { this.month++; if (this.month > 11) { this.month = 0; this.year++; } App.render(); };
    U.$('#bgtRuleBtn').onclick = () => this.openRuleModal();
    U.$('#bgtTotalRow', root).onclick = () => this.openRuleModal();
    U.$$('[data-bgt-cat]', root).forEach((el) => el.onclick = () => this.openCatLimitModal(el.dataset.bgtCat));
  },
  openCatLimitModal(cat) {
    const c = catInfo(cat);
    const cur = Store.state.budget.categoryLimits[cat] || 0;
    const sugg = AI.suggestCategoryLimits(Store.state.budget.rule)[cat] || 0;
    App.openModal(`Ngân sách: ${c.name}`, `
      <form id="bgtOneForm">
        <div class="field"><label>Hạn mức hàng tháng (đ)</label><input class="input" name="limit" type="number" step="10000" min="0" value="${cur}" autofocus /></div>
        ${sugg ? `<div class="small muted mt-sm">✨ AI gợi ý theo quy tắc ${BUDGET_RULES[Store.state.budget.rule].name}: <b>${U.vnd(sugg)}</b></div>` : ''}
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">💾 Lưu hạn mức</button></div>
      </form>`);
    U.$('#bgtOneForm').onsubmit = (e) => {
      e.preventDefault();
      Store.state.budget.categoryLimits[cat] = Math.max(0, Math.round(+new FormData(e.target).get('limit') || 0));
      Store.save();
      App.closeModal();
      App.toast(`✅ Đã cập nhật ngân sách ${c.name}`);
      App.render();
    };
  },
  openRuleModal() {
    const ruleId = Store.state.budget.rule;
    const buckets = AI.bucketStatus(ruleId);
    App.openModal('Thiết lập ngân sách thông minh', `
      <div class="small muted" style="margin-bottom:10px">Thu nhập định kỳ: <b style="color:var(--text)">${U.vnd(Sel.monthlyIncome())}/tháng</b></div>
      <div class="seg-pill" id="ruleModalSeg" style="width:100%;display:grid;grid-template-columns:1fr 1fr">
        ${Object.entries(BUDGET_RULES).map(([k, r]) => `<button type="button" data-r="${k}" class="${k === ruleId ? 'active' : ''}">${r.name}</button>`).join('')}
      </div>
      <div class="mt">
        ${buckets.map((b) => `<div class="kv"><span>${b.icon} ${b.name}</span><b>${U.vnd(b.limit)}</b></div>`).join('')}
      </div>
      <div class="form-actions">
        <button type="button" class="btn" data-close>Đóng</button>
        <button type="button" class="btn btn-primary" id="applyRuleAI">✨ Áp dụng đề xuất AI</button>
      </div>`);
    let chosen = ruleId;
    U.$$('#ruleModalSeg button').forEach((b) => b.onclick = () => {
      chosen = b.dataset.r;
      Store.state.budget.rule = chosen;
      Store.state.budget.categoryLimits = AI.suggestCategoryLimits(chosen);
      Store.save();
      App.closeModal();
      App.toast(`🎯 Đã áp dụng ${BUDGET_RULES[chosen].name}`);
      App.render();
    });
    U.$('#applyRuleAI').onclick = () => {
      Store.state.budget.categoryLimits = AI.suggestCategoryLimits(chosen);
      Store.save();
      App.closeModal();
      App.toast('✨ Đã cập nhật hạn mức theo đề xuất AI');
      App.render();
    };
  },
};
