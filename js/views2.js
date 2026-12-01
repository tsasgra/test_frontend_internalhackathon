/* ==========================================================
   views2.js – Tab "Khác" (#/more) & các màn hình AI/Hệ thống:
   - #/more       Menu gom nhóm chuẩn iOS Dark
   - #/ai-input   Nhập liệu ngôn ngữ tự nhiên & giọng nói
   - #/ocr        Quét hóa đơn tự động OCR + lưu Kho ảnh
   - #/debts      Sổ theo dõi công nợ & chi phí định kỳ
   - #/check      Chốt chặn an toàn trước khi mua (BNPL)
   - #/forecast   Dự báo dòng tiền EWMA
   - #/advisor    Cố vấn AI & Cảnh báo bất thường
   - #/goals      Hũ tiết kiệm mục tiêu
   - #/vault      Kho lưu trữ (SQLite, Ảnh hóa đơn & Sao lưu)
   - #/settings   Cài đặt, Nguồn thu nhập, Light/Dark, CSV
   ========================================================== */

const subAppbar = (title, rightHtml = '') => `
  <div class="appbar-slot"><button class="circle-btn" data-go-back aria-label="Quay lại">${Icons.svg('back', 'currentColor', 20)}</button></div>
  <div class="appbar-title">${U.esc(title)}</div>
  <div class="appbar-slot right">${rightHtml}</div>`;

/* ===================== TAB 5: KHÁC ===================== */
Views.more = {
  dockTab: 'more',
  appbar() {
    const isDark = (Store.state.settings.theme || 'dark') === 'dark';
    return `
      <div class="appbar-slot"></div>
      <div class="appbar-title">Khác</div>
      <div class="appbar-slot right"><button class="circle-btn" id="moreThemeBtn" title="Đổi giao diện Sáng / Tối">${isDark ? '☀️' : '🌙'}</button></div>`;
  },
  render() {
    const bal = Sel.balance();
    const hs = AI.healthScore();
    const alerts = UI.activeAlerts();
    const urgentDebts = Store.state.debts.filter((d) => !d.paid && d.direction === 'owe' && U.diffDays(d.dueDate, U.today()) <= (Store.state.settings.remindDays ?? 3)).length;
    const online = window.API && API.isOnline();

    return `
      <div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
        <div>
          <div class="tiny muted">Số dư ví • ${U.esc(Store.state.settings.name)}</div>
          <div style="font-size:22px;font-weight:800;margin-top:2px">${U.vnd(bal)}</div>
          <div class="tiny muted" style="margin-top:4px">${online ? '🟢 SQLite Backend + Kho lưu trữ' : '🟡 Chế độ Offline (LocalStorage)'}</div>
        </div>
        <div style="text-align:right">
          <span class="chip ${hs.level.id === 'safe' ? 'success' : hs.level.id === 'warn' ? 'warn' : 'danger'}">🩺 ${hs.score}/100</span>
          <div class="tiny muted" style="margin-top:4px">${hs.level.name}</div>
        </div>
      </div>

      <div class="section-lbl">Thu thập dữ liệu AI</div>
      <div class="ios-card">
        <a class="ios-row" href="#/ai-input">${Icons.svg('sparkle', '#38bdf8', 22)}<div class="label">Nhập bằng ngôn ngữ tự nhiên / Giọng nói</div><span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
        <a class="ios-row" href="#/ocr">${Icons.svg('scan', '#a78bfa', 22)}<div class="label">Quét hóa đơn, chuyển khoản & Shopee (OCR)</div><span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
      </div>

      <div class="section-lbl">Kiểm soát nợ, BNPL & Dự báo</div>
      <div class="ios-card">
        <a class="ios-row" href="#/check">${Icons.svg('shield', '#f97316', 22)}<div class="label">Chốt chặn an toàn trước khi mua (BNPL)</div><span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
        <a class="ios-row" href="#/debts">${Icons.svg('debt', '#f87171', 22)}<div class="label">Sổ nợ & Chi phí định kỳ</div>${urgentDebts ? `<span class="chip danger">${urgentDebts}</span>` : ''}<span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
        <a class="ios-row" href="#/forecast">${Icons.svg('trend', '#34d399', 22)}<div class="label">Dự báo dòng tiền (Ngày 15 & Cuối tháng)</div><span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
      </div>

      <div class="section-lbl">Cố vấn AI & Mục tiêu</div>
      <div class="ios-card">
        <a class="ios-row" href="#/advisor">${Icons.svg('bot', '#60a5fa', 22)}<div class="label">Trợ lý cố vấn AI & Cảnh báo sớm</div>${alerts.length ? `<span class="chip warn">${alerts.length}</span>` : ''}<span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
        <a class="ios-row" href="#/goals">${Icons.svg('saving', '#ec4899', 22)}<div class="label">Hũ tiết kiệm mục tiêu</div><span class="meta">${Store.state.goals.length} hũ</span><span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
      </div>

      <div class="section-lbl">Quản lý & Hệ thống</div>
      <div class="ios-card">
        <a class="ios-row" href="#/categories">${Icons.svg('tag', '#eab308', 22)}<div class="label">Quản lý danh mục Chi tiêu / Thu nhập</div><span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
        <a class="ios-row" href="#/vault">${Icons.svg('vault', '#38bdf8', 22)}<div class="label">Kho lưu trữ (SQLite, Ảnh hóa đơn & Sao lưu)</div><span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
        <a class="ios-row" href="#/settings">${Icons.svg('gear', '#94a3b8', 22)}<div class="label">Cài đặt, Nguồn thu nhập & Xuất CSV</div><span class="chev">${Icons.svg('chevron', 'currentColor', 18)}</span></a>
      </div>`;
  },
  mount() {
    U.$('#moreThemeBtn').onclick = () => App.toggleTheme();
  },
};

/* ===================== NHẬP NGÔN NGỮ TỰ NHIÊN ===================== */
Views['ai-input'] = {
  dockTab: 'input',
  parsed: [],
  appbar: () => subAppbar('Nhập nhanh AI'),
  render() {
    const examples = ['Vừa ăn trưa 35k với bạn', 'Grab 28k, cafe 45k', 'Hôm qua mua áo 189k', 'Đóng tiền nhà 1tr5', 'Mẹ gửi 3 triệu', 'Gửi xe 5k, đổ xăng 60k'];
    const hasSpeech = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
    return `
      <div class="card">
        <div class="card-head"><h3>✨ Gõ hoặc nói câu tiếng Việt tự nhiên</h3></div>
        <div style="display:flex;gap:8px;align-items:flex-end">
          <textarea class="input" id="nlpInput" rows="2" placeholder='VD: "Vừa ăn trưa 35k với bạn, cafe 40k"'></textarea>
          <button class="mic" id="micBtn" title="Nói để ghi" ${hasSpeech ? '' : 'disabled'}>🎙️</button>
        </div>
        <div class="chips mt-sm">${examples.map((e) => `<span class="chip click" data-ex="${U.esc(e)}">${U.esc(e)}</span>`).join('')}</div>
        <div id="nlpResult" class="mt"></div>
      </div>`;
  },
  mount(root) {
    const inp = U.$('#nlpInput', root);
    let timer;
    inp.oninput = () => { clearTimeout(timer); timer = setTimeout(() => this.run(inp.value), 200); };
    U.$$('[data-ex]', root).forEach((c) => c.onclick = () => { inp.value = c.dataset.ex; this.run(inp.value); });
    U.$('#micBtn', root).onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return;
      const btn = U.$('#micBtn', root);
      if (this.rec) { this.rec.stop(); return; }
      const rec = new SR();
      rec.lang = 'vi-VN'; rec.interimResults = true;
      rec.onresult = (e) => { inp.value = [...e.results].map((r) => r[0].transcript).join(' '); this.run(inp.value); };
      rec.onend = () => { btn.classList.remove('rec'); this.rec = null; };
      btn.classList.add('rec'); rec.start(); this.rec = rec;
    };
    inp.focus();
  },
  run(text) {
    const box = U.$('#nlpResult');
    if (!box) return;
    this.parsed = text.trim() ? AI.parseNatural(text) : [];
    if (!text.trim()) { box.innerHTML = ''; return; }
    if (!this.parsed.length) { box.innerHTML = `<div class="alert warn"><div>🤔</div><div><div class="alert-title">Chưa nhận thấy số tiền</div><div class="alert-text">Hãy thêm số tiền như 35k, 120.000đ hoặc 1tr5.</div></div></div>`; return; }
    box.innerHTML = `${this.parsed.map((p, i) => `<div class="parsed-item" data-i="${i}">
      <input class="input full" data-f="note" value="${U.esc(p.note)}" />
      <input class="input" data-f="amount" type="number" step="1000" value="${p.amount}" />
      <select class="input" data-f="category">${p.type === 'saving' ? '<option value="saving">Tiết kiệm</option>' : UI.catOptions(p.category, p.type)}</select>
      <input class="input" data-f="date" type="date" value="${p.date}" />
      <div style="display:flex;align-items:center;justify-content:flex-end;gap:6px">${UI.confChip(p.confidence)}<span class="chip tiny">${p.type === 'income' ? 'Thu' : 'Chi'}</span></div>
    </div>`).join('')}
    <button class="submit-pill primary" id="saveNlp">💾 Lưu ${this.parsed.length} giao dịch (${U.vnd(U.sum(this.parsed, (p) => p.amount))})</button>`;
    U.$$('.parsed-item', box).forEach((row) => {
      const i = +row.dataset.i;
      U.$$('[data-f]', row).forEach((el) => el.onchange = () => { const f = el.dataset.f; this.parsed[i][f] = f === 'amount' ? +el.value : el.value; });
    });
    U.$('#saveNlp').onclick = () => {
      const ids = this.parsed.map((p) => Store.addTx({ type: p.type, amount: p.amount, category: p.category, note: p.note, date: p.date, source: 'nlp' }).id);
      App.toast(`✅ Đã lưu ${ids.length} giao dịch`, () => { ids.forEach((id) => Store.deleteTx(id)); App.render(); });
      location.hash = '#/calendar';
    };
  },
};

/* ===================== QUÉT HÓA ĐƠN OCR ===================== */
Views.ocr = {
  dockTab: 'input',
  appbar: () => subAppbar('Quét hóa đơn (OCR)'),
  render() {
    return `
      <div class="card">
        <label class="dropzone" id="drop">
          <input type="file" accept="image/*" capture="environment" id="ocrFile" hidden />
          <div style="font-size:34px;margin-bottom:6px">📸</div>
          <div class="bold">Chụp hoặc chọn ảnh hóa đơn</div>
          <div class="small muted mt-sm">Hóa đơn giấy • Chuyển khoản ngân hàng • Đơn Shopee/TikTok Shop</div>
        </label>
        <div class="chips mt" style="justify-content:center">
          ${Object.entries(AI.OCR_SAMPLES).map(([k, v]) => `<button class="btn btn-sm" data-sample="${k}">${v.icon} ${v.title}</button>`).join('')}
        </div>
        <div id="ocrResult" class="mt"></div>
      </div>`;
  },
  mount(root) {
    const file = U.$('#ocrFile', root), drop = U.$('#drop', root);
    file.onchange = () => file.files[0] && this.runOCR(file.files[0]);
    ['dragover', 'dragenter'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f && f.type.startsWith('image/')) this.runOCR(f); });
    U.$$('[data-sample]', root).forEach((b) => b.onclick = () => this.runSample(b.dataset.sample));
  },
  scanningUI(previewHtml, status) {
    U.$('#ocrResult').innerHTML = `<div class="ocr-preview">${previewHtml}<div class="scanline"></div></div><div class="small muted" id="ocrStatus">${status}</div><div class="progress mt-sm"><span style="width:10%"></span></div>`;
  },
  async runSample(key) {
    const s = AI.OCR_SAMPLES[key];
    const pre = `<pre>${U.esc(s.text)}</pre>`;
    this.scanningUI(pre, 'Đang nhận dạng ký tự OCR…');
    const bar = U.$('#ocrResult .progress span');
    for (let i = 1; i <= 10; i++) { await new Promise((r) => setTimeout(r, 90)); if (bar) bar.style.width = i * 10 + '%'; }
    this.showOCR(AI.extractReceipt(s.text), pre);
  },
  async runOCR(file) {
    const url = URL.createObjectURL(file);
    const img = `<img src="${url}" alt="Ảnh hóa đơn" />`;
    this.scanningUI(img, 'Lưu ảnh vào Kho lưu trữ & nhận dạng tiếng Việt…');
    let receiptId = null;
    if (window.API && API.isOnline()) {
      try { const up = await API.uploadReceipt(file); receiptId = up.id; } catch (e) {}
    }
    try {
      if (!window.Tesseract) await App.loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
      const res = await Tesseract.recognize(file, 'vie+eng', {
        logger: (m) => {
          const st = U.$('#ocrStatus'), bar = U.$('#ocrResult .progress span');
          if (st) st.textContent = m.status + (m.progress ? ` ${Math.round(m.progress * 100)}%` : '');
          if (bar && m.status === 'recognizing text') bar.style.width = Math.round(m.progress * 100) + '%';
        },
      });
      const text = res.data.text || '';
      if (!text.trim()) throw new Error('Không đọc được chữ trong ảnh');
      const parsed = AI.extractReceipt(text);
      if (receiptId && window.API && API.isOnline()) API.patchReceipt(receiptId, { ocrText: text, parsed }).catch(() => {});
      this.showOCR({ ...parsed, receiptId }, img);
    } catch (e) {
      App.toast('⚠️ OCR lỗi: ' + (e.message || e));
      this.showOCR({ amount: 0, date: U.todayISO(), note: file.name.replace(/\.\w+$/, ''), category: 'other', type: 'expense', confidence: 0.3, lines: [], source: 'receipt', receiptId }, img);
    }
  },
  showOCR(r, previewHtml) {
    U.$('#ocrResult').innerHTML = `<div class="ocr-preview">${previewHtml}</div>
      <div class="chips" style="margin-bottom:10px">${UI.confChip(r.confidence)}${r.isBNPL ? '<span class="chip warn">🛒 Phát hiện BNPL</span>' : ''}</div>
      ${r.isBNPL ? `<div class="alert warn" style="margin-bottom:10px"><div>🛡️</div><div class="small">Đơn hàng dùng ví trả sau (BNPL). <a href="#/check?price=${r.amount || 0}&name=${encodeURIComponent(r.note)}&method=bnpl">Kiểm tra an toàn ngay →</a></div></div>` : ''}
      <div class="form-grid">
        <div class="field"><label>Loại</label><select class="input" id="oType"><option value="expense" ${r.type === 'expense' ? 'selected' : ''}>Khoản chi</option><option value="income" ${r.type === 'income' ? 'selected' : ''}>Khoản thu</option></select></div>
        <div class="field"><label>Số tiền (đ)</label><input class="input" id="oAmount" type="number" step="1000" value="${r.amount || ''}" /></div>
        <div class="field full"><label>Nội dung</label><input class="input" id="oNote" value="${U.esc(r.note)}" /></div>
        <div class="field"><label>Danh mục</label><select class="input" id="oCat">${UI.catOptions(r.category, r.type)}</select></div>
        <div class="field"><label>Ngày</label><input class="input" id="oDate" type="date" value="${r.date}" /></div>
      </div>
      <button class="submit-pill primary" id="oSave">💾 Lưu giao dịch</button>`;
    U.$('#oType').onchange = (e) => { U.$('#oCat').innerHTML = UI.catOptions(AI.categorize(U.$('#oNote').value, e.target.value).category, e.target.value); };
    U.$('#oSave').onclick = () => {
      const amount = +U.$('#oAmount').value;
      if (!amount) return App.toast('⚠️ Vui lòng nhập số tiền');
      const t = Store.addTx({ type: U.$('#oType').value, amount, category: U.$('#oCat').value, note: U.$('#oNote').value || 'Hóa đơn', date: U.$('#oDate').value, source: 'ocr', receiptId: r.receiptId || null });
      if (r.receiptId && window.API && API.isOnline()) API.patchReceipt(r.receiptId, { txId: t.id }).catch(() => {});
      App.toast('✅ Đã lưu giao dịch từ hóa đơn');
      location.hash = '#/calendar';
    };
  },
};

/* ===================== NỢ & ĐỊNH KỲ ===================== */
Views.debts = {
  tab: 'owe',
  dockTab: 'more',
  appbar: () => subAppbar('Nợ & Định kỳ', '<button class="circle-btn" id="addDebtTop" title="Thêm">＋</button>'),
  render() {
    const s = Store.state, today = U.today();
    const owe = s.debts.filter((d) => !d.paid && d.direction === 'owe').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const lent = s.debts.filter((d) => !d.paid && d.direction === 'lent').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const paid = s.debts.filter((d) => d.paid);
    const total30 = U.sum(Sel.upcomingDebts(30), (d) => d.amount);
    const bnplTotal = U.sum(owe.filter((d) => d.type === 'bnpl' || d.type === 'credit'), (d) => d.amount * (d.recurring === 'installment' ? (d.installmentsLeft || 1) : 1));

    const tlDays = Array.from({ length: 21 }, (_, i) => {
      const d = U.addDays(today, i), ds = U.iso(d);
      const outAmt = U.sum(owe.filter((x) => x.dueDate === ds), (x) => x.amount);
      const inAmt = U.sum(s.settings.incomes.filter((inc) => U.iso(U.dayOfMonthClamped(d.getFullYear(), d.getMonth(), inc.day)) === ds), (x) => x.amount);
      return { d, ds, outAmt, inAmt };
    });
    const list = this.tab === 'owe' ? owe : this.tab === 'lent' ? lent : paid;

    return `
      <div class="grid g-2">
        <div class="stat-mini"><div class="lbl">Phải trả 30 ngày</div><div class="val ${total30 > Sel.balance() ? 'neg' : ''}">${U.vnd(total30)}</div><div class="sub">Số dư: ${U.short(Sel.balance())}</div></div>
        <div class="stat-mini"><div class="lbl">Dư nợ BNPL / Thẻ</div><div class="val">${U.vnd(bnplTotal)}</div><div class="sub">${owe.length} khoản đang mở</div></div>
      </div>

      <div class="card mt">
        <div class="card-head"><h3>🗓️ Lịch 21 ngày tới</h3></div>
        <div class="timeline">${tlDays.map((x, idx) => `<div class="tl-day ${idx === 0 ? 'today' : ''} ${x.outAmt ? 'has' : x.inAmt ? 'has-in' : ''}">
          <div class="tiny muted">${U.WD[x.d.getDay()]}</div><div class="n">${x.d.getDate()}</div>
          <div class="tiny ${x.outAmt ? 'neg' : x.inAmt ? 'ok' : 'muted'}">${x.outAmt ? '-' + U.short(x.outAmt) : x.inAmt ? '+' + U.short(x.inAmt) : '·'}</div>
        </div>`).join('')}</div>
      </div>

      <div class="seg-pill" id="debtTabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr 1fr;margin-bottom:12px">
        <button data-tab="owe" class="${this.tab === 'owe' ? 'active' : ''}">Phải trả (${owe.length})</button>
        <button data-tab="lent" class="${this.tab === 'lent' ? 'active' : ''}">Cho vay (${lent.length})</button>
        <button data-tab="paid" class="${this.tab === 'paid' ? 'active' : ''}">Đã xong (${paid.length})</button>
      </div>

      ${list.length ? list.map((d) => {
        const due = U.parse(d.dueDate), diff = U.diffDays(d.dueDate, today);
        return `<div class="debt-card ${!d.paid && diff < 0 ? 'late' : ''}">
          <div class="debt-date"><div class="m">Th${due.getMonth() + 1}</div><div class="d">${due.getDate()}</div></div>
          <div class="row-main">
            <div class="row-title">${U.esc(d.name)}</div>
            <div class="row-sub"><span>${DEBT_TYPES[d.type]?.name || ''}</span><span>• ${d.paid ? 'Đã trả' : U.relDay(d.dueDate)}</span>${d.recurring === 'installment' ? `<span>• còn ${d.installmentsLeft} kỳ</span>` : ''}</div>
            ${d.penalty && !d.paid ? `<div class="tiny neg">⚠️ ${U.esc(d.penalty)}</div>` : ''}
          </div>
          <div style="text-align:right">
            <div class="bold">${U.vnd(d.amount)}</div>
            <div style="display:flex;gap:4px;justify-content:flex-end;margin-top:4px">
              ${!d.paid ? `<button class="btn btn-sm btn-primary" data-pay-debt="${d.id}">✓ Trả</button>` : ''}
              <button class="btn btn-sm btn-ghost" data-del-debt="${d.id}">🗑️</button>
            </div>
          </div>
        </div>`;
      }).join('') : UI.empty('🎉', 'Không có khoản nào')}`;
  },
  mount(root) {
    U.$$('#debtTabs button', root).forEach((b) => b.onclick = () => { this.tab = b.dataset.tab; App.render(); });
    U.$('#addDebtTop').onclick = () => this.openModal();
    U.$$('[data-pay-debt]', root).forEach((b) => b.onclick = () => this.payDebt(b.dataset.payDebt));
    U.$$('[data-del-debt]', root).forEach((b) => b.onclick = () => { if (!confirm('Xóa khoản này?')) return; Store.state.debts = Store.state.debts.filter((x) => x.id !== b.dataset.delDebt); Store.save(); App.render(); });
  },
  payDebt(id) {
    const d = Store.state.debts.find((x) => x.id === id);
    if (!d) return;
    const isLent = d.direction === 'lent';
    Store.addTx({ type: isLent ? 'income' : 'expense', category: isLent ? 'other_income' : (DEBT_TYPES[d.type]?.cat || 'debt'), amount: d.amount, note: `${isLent ? 'Thu nợ: ' : ''}${d.name}`, date: U.todayISO(), source: 'debt' });
    if (d.recurring === 'monthly') d.dueDate = U.iso(U.addMonths(U.parse(d.dueDate), 1));
    else if (d.recurring === 'installment' && (d.installmentsLeft || 1) > 1) { d.installmentsLeft -= 1; d.dueDate = U.iso(U.addMonths(U.parse(d.dueDate), 1)); }
    else { d.paid = true; d.paidDate = U.todayISO(); }
    Store.save(); App.toast(`✅ Đã ghi nhận "${d.name}"`); App.render();
  },
  openModal() {
    App.openModal('Thêm khoản nợ / định kỳ', `
      <form id="debtForm">
        <div class="form-grid">
          <div class="field full"><label>Tên khoản</label><input class="input" name="name" required placeholder="VD: Tiền trọ, SPayLater…" /></div>
          <div class="field"><label>Loại</label><select class="input" name="type">${Object.entries(DEBT_TYPES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></div>
          <div class="field"><label>Số tiền (đ)</label><input class="input" name="amount" type="number" step="1000" required /></div>
          <div class="field"><label>Hạn trả</label><input class="input" name="dueDate" type="date" value="${U.iso(U.addDays(U.today(), 7))}" required /></div>
          <div class="field"><label>Lặp lại</label><select class="input" name="recurring"><option value="none">1 lần</option><option value="monthly">Hàng tháng</option><option value="installment">Trả góp BNPL</option></select></div>
          <div class="field"><label>Số kỳ (nếu BNPL)</label><input class="input" name="installmentsLeft" type="number" min="1" value="3" /></div>
          <div class="field"><label>Chiều</label><select class="input" name="direction"><option value="owe">Tôi phải trả</option><option value="lent">Bạn nợ tôi</option></select></div>
        </div>
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">Lưu</button></div>
      </form>`);
    U.$('#debtForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const rec = fd.get('recurring');
      Store.state.debts.push({ id: U.uid(), name: fd.get('name').trim(), type: fd.get('type'), amount: Math.round(+fd.get('amount') || 0), dueDate: fd.get('dueDate'), recurring: rec, installmentsLeft: rec === 'installment' ? (+fd.get('installmentsLeft') || 3) : undefined, installmentsTotal: rec === 'installment' ? (+fd.get('installmentsLeft') || 3) : undefined, direction: fd.get('direction') });
      Store.save(); App.closeModal(); App.toast('✅ Đã thêm vào sổ nợ'); App.render();
    };
  },
};

/* ===================== CHỐT CHẶN TRƯỚC KHI MUA (BNPL) ===================== */
Views.check = {
  dockTab: 'more',
  state: { name: 'Tai nghe Sony WH-CH720N', price: 1850000, method: 'bnpl', months: 3, feeRate: 0.0295, payFirstNow: false },
  appbar: () => subAppbar('Kiểm tra trước khi mua'),
  render(params) {
    if (params.price) this.state.price = +params.price || this.state.price;
    if (params.name) this.state.name = params.name;
    if (params.method === 'now' || params.method === 'bnpl') this.state.method = params.method;
    const st = this.state;
    const presets = [
      { label: '👟 Giày 950k', name: 'Giày Sneaker', price: 950000, method: 'now' },
      { label: '🎧 Tai nghe 1,85tr (BNPL)', name: 'Tai nghe Sony', price: 1850000, method: 'bnpl', months: 3, feeRate: 0.0295 },
      { label: '📱 Điện thoại 6tr (6 kỳ)', name: 'Điện thoại mới', price: 6000000, method: 'bnpl', months: 6, feeRate: 0.0295 },
    ];
    return `
      <div class="card">
        <div class="chips" style="margin-bottom:10px">${presets.map((p, i) => `<span class="chip click" data-preset="${i}">${p.label}</span>`).join('')}</div>
        <div class="form-grid">
          <div class="field full"><label>Món đồ định mua</label><input class="input" id="ckName" value="${U.esc(st.name)}" /></div>
          <div class="field"><label>Giá tiền (đ)</label><input class="input" id="ckPrice" type="number" step="50000" value="${st.price}" /></div>
          <div class="field"><label>Thanh toán</label>
            <div class="seg-pill" id="ckMethod" style="width:100%;display:grid;grid-template-columns:1fr 1fr"><button type="button" data-m="now" class="${st.method === 'now' ? 'active' : ''}" style="padding:7px 6px;font-size:12.5px">Trả thẳng</button><button type="button" data-m="bnpl" class="${st.method === 'bnpl' ? 'active' : ''}" style="padding:7px 6px;font-size:12.5px">BNPL</button></div>
          </div>
          <div class="field bnpl-only" ${st.method !== 'bnpl' ? 'hidden' : ''}><label>Số kỳ</label><select class="input" id="ckMonths">${[2, 3, 6, 9, 12].map((m) => `<option value="${m}" ${st.months === m ? 'selected' : ''}>${m} tháng</option>`).join('')}</select></div>
          <div class="field bnpl-only" ${st.method !== 'bnpl' ? 'hidden' : ''}><label>Phí/tháng</label><select class="input" id="ckFee"><option value="0" ${st.feeRate === 0 ? 'selected' : ''}>0%</option><option value="0.0295" ${st.feeRate === 0.0295 ? 'selected' : ''}>2.95% (SPayLater)</option><option value="0.035" ${st.feeRate === 0.035 ? 'selected' : ''}>3.5% (Kredivo)</option></select></div>
        </div>
      </div>
      <div class="card" id="ckSummary"></div>
      <div class="card"><div class="card-head"><h3>📉 Dòng tiền: Không mua vs Có mua</h3></div><div class="chart-box"><canvas id="chCheck"></canvas></div></div>
      <div class="card" id="ckWeeksCard"></div>`;
  },
  mount(root) {
    const presets = [
      { name: 'Giày Sneaker', price: 950000, method: 'now', months: 3, feeRate: 0 },
      { name: 'Tai nghe Sony WH-CH720N', price: 1850000, method: 'bnpl', months: 3, feeRate: 0.0295 },
      { name: 'Điện thoại mới', price: 6000000, method: 'bnpl', months: 6, feeRate: 0.0295 },
    ];
    U.$$('[data-preset]', root).forEach((el) => el.onclick = () => { Object.assign(this.state, presets[+el.dataset.preset]); App.render(); });
    U.$$('#ckMethod button', root).forEach((b) => b.onclick = () => {
      this.state.method = b.dataset.m;
      U.$$('#ckMethod button', root).forEach((x) => x.classList.toggle('active', x === b));
      U.$$('.bnpl-only', root).forEach((x) => { x.hidden = this.state.method !== 'bnpl'; });
      this.simulate();
    });
    const sync = () => { this.state.name = U.$('#ckName').value || 'Món đồ'; this.state.price = Math.max(0, +U.$('#ckPrice').value || 0); this.state.months = +U.$('#ckMonths').value || 3; this.state.feeRate = +U.$('#ckFee').value || 0; this.simulate(); };
    ['ckName', 'ckPrice'].forEach((id) => U.$('#' + id).oninput = sync);
    ['ckMonths', 'ckFee'].forEach((id) => { const el = U.$('#' + id); if (el) el.onchange = sync; });
    this.simulate();
  },
  simulate() {
    const st = this.state;
    if (!st.price) return;
    const sim = AI.simulatePurchase(st);
    const icon = sim.level === 'safe' ? '✅' : sim.level === 'warn' ? '⚠️' : '⛔';
    const per = st.method === 'bnpl' ? Math.round(sim.totalCost / st.months) : st.price;
    U.$('#ckSummary').innerHTML = `
      <div class="verdict ${sim.level}"><div class="big">${icon}</div><div><h2>${sim.verdict}</h2><div class="tiny muted">${sim.rentRisk ? 'Nguy cơ thiếu tiền nhà! ' : ''}${sim.foodRisk ? 'Ảnh hưởng tiền ăn hàng tuần.' : 'Tiền ăn và tiền nhà vẫn đảm bảo.'}</div></div></div>
      <div class="mt-sm">
        <div class="kv"><span>Chi phí thực tế</span><b>${U.vnd(sim.totalCost)}</b></div>
        ${st.method === 'bnpl' ? `<div class="kv"><span>Mỗi kỳ (${st.months} tháng)</span><b>${U.vnd(per)}</b></div>` : ''}
        <div class="kv"><span>Số dư đáy dự kiến</span><b class="${sim.minWith < 0 ? 'neg' : 'ok'}">${U.vnd(sim.minWith)} (${U.fmtDate(sim.withP.minPoint.date)})</b></div>
        <div class="kv"><span>Tuần thâm hụt / căng</span><b>${sim.deficitWeeks.length} tuần âm • ${sim.tightWeeks.length} tuần căng</b></div>
      </div>
      <div class="form-actions" style="flex-direction:column;align-items:stretch">
        ${sim.level !== 'safe' ? '<button class="btn btn-primary" id="ckToGoal">🐷 Tạo hũ tiết kiệm thay vì mua ngay</button>' : ''}
        <button class="btn" id="ckCommit">${st.method === 'bnpl' ? '📅 Thêm vào lịch trả góp' : '💸 Vẫn mua & Ghi chi tiêu'}</button>
      </div>`;
    if (U.$('#ckToGoal')) U.$('#ckToGoal').onclick = () => {
      Store.state.goals.push({ id: U.uid(), name: st.name, icon: '🎯', target: st.price, saved: 0, deadline: U.iso(U.addDays(U.today(), Math.max(30, sim.waitDays || 60))), color: '#3b82f6' });
      Store.save(); App.toast('🐷 Đã tạo hũ tiết kiệm'); location.hash = '#/goals';
    };
    U.$('#ckCommit').onclick = () => {
      if (st.method === 'bnpl') {
        Store.state.debts.push({ id: U.uid(), name: `BNPL – ${st.name}`, type: 'bnpl', amount: per, dueDate: U.iso(U.addMonths(U.today(), 1)), recurring: 'installment', installmentsLeft: st.months, installmentsTotal: st.months, direction: 'owe', interest: st.feeRate });
        Store.save(); App.toast('📅 Đã thêm lịch trả góp'); location.hash = '#/debts';
      } else {
        Store.addTx({ type: 'expense', category: AI.categorize(st.name, 'expense').category, amount: st.price, note: st.name, date: U.todayISO(), source: 'manual' });
        App.toast('💸 Đã ghi chi tiêu'); location.hash = '#/calendar';
      }
    };
    U.$('#ckWeeksCard').innerHTML = `<div class="card-head"><h3>🗓️ Số dư thấp nhất theo tuần</h3></div><div class="week-grid">${sim.weeks.slice(0, 8).map((w) => `<div class="week ${w.withP < 0 ? 'bad' : w.deficit ? 'tight' : ''}"><div class="bold">${w.label}</div><div class="tiny muted">${U.fmtDate(w.from)}–${U.fmtDate(w.to)}</div><div class="v ${w.withP < 0 ? 'neg' : ''}">${U.vnd(w.withP)}</div></div>`).join('')}</div>`;
    Charts.destroyAll();
    const labels = sim.withP.points.map((p) => U.fmtDate(p.date));
    Charts.make(U.$('#chCheck'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Không mua', data: sim.base.points.map((p) => p.balance), borderColor: '#34d399', borderDash: [5, 5], tension: 0.25, pointRadius: 0, borderWidth: 2 },
          { label: 'Nếu mua', data: sim.withP.points.map((p) => p.balance), borderColor: sim.level === 'danger' ? '#ff5e57' : '#3b82f6', backgroundColor: 'rgba(59,130,246,0.12)', fill: true, tension: 0.25, pointRadius: 0, borderWidth: 2.5 },
          { label: '0đ', data: labels.map(() => 0), borderColor: '#ef4444', borderDash: [3, 3], pointRadius: 0, borderWidth: 1 },
        ],
      },
      options: { maintainAspectRatio: false, scales: { y: { ticks: { callback: Charts.vndTick } }, x: { ticks: { maxTicksLimit: 6 }, grid: { display: false } } }, plugins: { tooltip: { callbacks: { label: Charts.vndTip } } } },
    });
  },
};

/* ===================== DỰ BÁO DÒNG TIỀN ===================== */
Views.forecast = {
  dockTab: 'more',
  days: 45,
  cutPct: 0,
  appbar: () => subAppbar('Dự báo dòng tiền'),
  render() {
    return `
      <div class="card">
        <div class="seg-pill" id="fcDays" style="width:100%;display:grid;grid-template-columns:1fr 1fr 1fr;margin-bottom:12px">${[30, 45, 60].map((d) => `<button data-d="${d}" class="${this.days === d ? 'active' : ''}">${d} ngày</button>`).join('')}</div>
        <div class="small">Giảm chi tiêu biến đổi hàng ngày: <b id="fcCutVal" class="ok">${this.cutPct}%</b></div>
        <input type="range" id="fcCut" min="0" max="40" step="5" value="${this.cutPct}" style="width:100%;margin-top:6px;accent-color:var(--primary)" />
        <div class="tiny muted mt-sm" id="fcRateText"></div>
      </div>
      <div class="grid g-2" id="fcMilestones"></div>
      <div class="card mt"><div class="card-head"><h3>📈 Số dư dự báo & khoảng tin cậy</h3></div><div class="chart-box"><canvas id="chForecast"></canvas></div></div>
      <div class="card"><div class="card-head"><h3>🗓️ Mốc thu / chi cố định</h3></div><div class="list" id="fcEvents"></div></div>`;
  },
  mount(root) {
    U.$$('#fcDays button', root).forEach((b) => b.onclick = () => { this.days = +b.dataset.d; U.$$('#fcDays button', root).forEach((x) => x.classList.toggle('active', x === b)); this.draw(); });
    U.$('#fcCut', root).oninput = (e) => { this.cutPct = +e.target.value; U.$('#fcCutVal').textContent = this.cutPct + '%'; this.draw(); };
    this.draw();
  },
  draw() {
    const scale = 1 - this.cutPct / 100;
    const fc = AI.forecast(this.days, [], scale);
    U.$('#fcRateText').textContent = `≈ ${U.vnd(fc.model.level * scale)}/ngày (hiện tại: ${U.vnd(fc.model.level)}/ngày)`;
    const cards = fc.milestones.slice(0, 2).map((m) => `<div class="stat-mini"><div class="lbl">${m.label}</div><div class="val ${m.balance < 0 ? 'neg' : ''}">${U.vnd(m.balance)}</div><div class="sub">${U.short(m.low)} → ${U.short(m.high)}</div></div>`);
    cards.push(`<div class="stat-mini"><div class="lbl">Mức đáy dự kiến</div><div class="val ${fc.minPoint.balance < 0 ? 'neg' : ''}">${U.vnd(fc.minPoint.balance)}</div><div class="sub">${U.fmtDate(fc.minPoint.date)}</div></div>`);
    cards.push(`<div class="stat-mini"><div class="lbl">Nguy cơ âm ví</div><div class="val ${fc.firstNeg ? 'neg' : 'ok'}">${fc.firstNeg ? U.fmtDate(fc.firstNeg.date) : 'An toàn'}</div><div class="sub">${this.days} ngày tới</div></div>`);
    U.$('#fcMilestones').innerHTML = cards.join('');
    U.$('#fcEvents').innerHTML = fc.events.slice(0, 12).map((e) => `<div class="row"><div class="row-main"><div class="row-title">${U.esc(e.name)}</div><div class="row-sub">${U.fmtDate(e.date)} • Còn ${U.short(e.balance)}</div></div><div class="row-amt ${e.kind === 'in' ? 'pos' : 'neg'}">${e.kind === 'in' ? '+' : '-'}${U.vnd(e.amount)}</div></div>`).join('') || UI.empty('🗓️', 'Không có sự kiện');
    Charts.destroyAll();
    const labels = fc.points.map((p) => U.fmtDate(p.date));
    Charts.make(U.$('#chForecast'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Cận trên', data: fc.points.map((p) => p.high), borderColor: 'transparent', backgroundColor: 'rgba(59,130,246,0.14)', fill: '+1', pointRadius: 0 },
          { label: 'Cận dưới', data: fc.points.map((p) => p.low), borderColor: 'transparent', pointRadius: 0 },
          { label: 'Dự báo', data: fc.points.map((p) => p.balance), borderColor: '#3b82f6', borderWidth: 2.5, tension: 0.25, pointRadius: 0 },
          { label: '0đ', data: labels.map(() => 0), borderColor: '#ef4444', borderDash: [4, 4], borderWidth: 1, pointRadius: 0 },
        ],
      },
      options: { maintainAspectRatio: false, scales: { y: { ticks: { callback: Charts.vndTick } }, x: { ticks: { maxTicksLimit: 6 }, grid: { display: false } } }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: Charts.vndTip } } } },
    });
  },
};

/* ===================== CỐ VẤN AI & CẢNH BÁO ===================== */
Views.advisor = {
  dockTab: 'more',
  appbar: () => subAppbar('Cố vấn AI'),
  render() {
    const s = Store.state, alerts = UI.activeAlerts();
    const quickQ = ['Tôi còn bao nhiêu tiền?', 'Tháng này tiêu gì nhiều nhất?', 'Nên trả khoản nợ nào trước?', 'Mẹo tiết kiệm tiền ăn', 'Có nên mua giày 850k trả góp không?'];
    if (!s.chat.length) { s.chat.push({ role: 'bot', text: `Chào ${s.settings.name}! 👋 Số dư hiện tại **${U.vnd(Sel.balance())}**, điểm sức khỏe **${AI.healthScore().score}/100**. Bạn cần mình tư vấn gì hôm nay?` }); Store.save(); }
    return `
      <div class="card">
        <div class="card-head"><h3>🤖 Trợ lý SmartWallet</h3><button class="btn btn-sm btn-ghost" id="clearChat">Xóa</button></div>
        <div class="chat-log" id="chatLog">${s.chat.map((m, idx) => this.msgHtml(m, idx)).join('')}</div>
        <div class="chips mt-sm">${quickQ.map((q) => `<span class="chip click" data-q="${U.esc(q)}">${U.esc(q)}</span>`).join('')}</div>
        <form class="chat-input" id="chatForm"><input class="input" id="chatText" placeholder="Hỏi cố vấn AI…" autocomplete="off" /><button class="btn btn-primary">Gửi</button></form>
      </div>
      <div class="card">
        <div class="card-head"><h3>🚨 Cảnh báo sớm (${alerts.length})</h3>${s.dismissed.length ? '<button class="btn btn-sm btn-ghost" id="restoreAlerts">Hiện lại</button>' : ''}</div>
        ${alerts.length ? alerts.map((a) => UI.alert(a, true)).join('') : UI.empty('🎉', 'Không có cảnh báo bất thường')}
      </div>`;
  },
  msgHtml(m, idx) {
    let extra = '';
    if (m.action) extra += `<div class="act"><a class="btn btn-sm btn-primary" href="${m.action.href}">${U.esc(m.action.label)} →</a></div>`;
    if (m.record && !m.recorded) extra += `<div class="act"><button class="btn btn-sm btn-primary" data-rec="${idx}">💾 Lưu giao dịch</button></div>`;
    return `<div class="msg ${m.role}">${UI.md(m.text)}${extra}</div>`;
  },
  mount(root) {
    const log = U.$('#chatLog', root); log.scrollTop = log.scrollHeight;
    const send = (text) => {
      text = text.trim(); if (!text) return;
      Store.state.chat.push({ role: 'user', text }); Store.save();
      log.insertAdjacentHTML('beforeend', this.msgHtml({ role: 'user', text }));
      setTimeout(() => {
        const msg = { role: 'bot', ...AI.advise(text) };
        Store.state.chat.push(msg); Store.save();
        log.insertAdjacentHTML('beforeend', this.msgHtml(msg, Store.state.chat.length - 1));
        log.scrollTop = log.scrollHeight;
      }, 220);
    };
    U.$('#chatForm', root).onsubmit = (e) => { e.preventDefault(); const i = U.$('#chatText', root); send(i.value); i.value = ''; };
    U.$$('[data-q]', root).forEach((c) => c.onclick = () => send(c.dataset.q));
    U.$('#clearChat', root).onclick = () => { Store.state.chat = []; Store.save(); App.render(); };
    if (U.$('#restoreAlerts', root)) U.$('#restoreAlerts', root).onclick = () => { Store.state.dismissed = []; Store.save(); App.render(); };
    U.$$('[data-dismiss]', root).forEach((b) => b.onclick = () => { Store.state.dismissed.push(b.dataset.dismiss); Store.save(); App.render(); });
  },
};

/* ===================== HŨ TIẾT KIỆM MỤC TIÊU ===================== */
Views.goals = {
  dockTab: 'more',
  appbar: () => subAppbar('Hũ tiết kiệm', '<button class="circle-btn" id="addGoalTop" title="Tạo hũ mới">＋</button>'),
  render() {
    const gs = Store.state.goals;
    const totalSaved = U.sum(gs, (g) => g.saved);
    const totalWeek = U.sum(gs, (g) => AI.goalPlan(g).perWeek);
    return `
      <div class="grid g-2">
        <div class="stat-mini"><div class="lbl">Tổng đã tích lũy</div><div class="val ok">${U.vnd(totalSaved)}</div><div class="sub">${gs.length} hũ mục tiêu</div></div>
        <div class="stat-mini"><div class="lbl">Cần trích / tuần</div><div class="val">${U.vnd(totalWeek)}</div><div class="sub">Để kịp hạn chót</div></div>
      </div>
      <div class="mt">
        ${gs.length ? gs.map((g) => {
          const p = AI.goalPlan(g), ratio = g.target ? U.clamp(g.saved / g.target, 0, 1) : 1;
          return `<div class="card">
            <div style="display:flex;gap:12px;align-items:center">
              <div class="jar"><span style="height:${ratio * 100}%;background:${g.color || '#3b82f6'}"></span></div>
              <div style="flex:1;min-width:0">
                <div class="bold">${g.icon || '🎯'} ${U.esc(g.name)}</div>
                <div class="tiny muted">Hạn ${U.fmtDateFull(g.deadline)} (${p.days} ngày)</div>
                <div style="margin-top:6px"><b>${U.vnd(g.saved)}</b> <span class="muted small">/ ${U.vnd(g.target)} (${U.pct(ratio)})</span></div>
                <div class="bgt-track mt-sm"><div class="bgt-fill" style="width:${ratio * 100}%;background:${g.color || '#f97316'}"></div></div>
              </div>
            </div>
            <div class="kv mt-sm"><span>Cần trích mỗi tuần / tháng</span><b>${p.done ? '🎉 Đạt!' : `${U.vnd(p.perWeek)} / ${U.vnd(p.perMonth)}`}</b></div>
            <div class="form-actions"><button class="btn btn-sm btn-ghost btn-danger" data-del-g="${g.id}">Xóa</button><button class="btn btn-sm btn-primary" data-dep-g="${g.id}" ${p.done ? 'disabled' : ''}>＋ Nạp tiền</button></div>
          </div>`;
        }).join('') : UI.empty('🐷', 'Chưa có hũ tiết kiệm nào')}
      </div>`;
  },
  mount(root) {
    U.$('#addGoalTop').onclick = () => this.openModal();
    U.$$('[data-del-g]', root).forEach((b) => b.onclick = () => { if (!confirm('Xóa hũ này?')) return; Store.state.goals = Store.state.goals.filter((x) => x.id !== b.dataset.delG); Store.save(); App.render(); });
    U.$$('[data-dep-g]', root).forEach((b) => b.onclick = () => {
      const g = Store.state.goals.find((x) => x.id === b.dataset.depG); if (!g) return;
      const p = AI.goalPlan(g);
      App.openModal(`Nạp vào "${g.name}"`, `<form id="depForm"><div class="field"><label>Số tiền (đ)</label><input class="input" name="amount" type="number" step="10000" value="${Math.min(p.perWeek || 100000, p.left)}" required /></div><div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">Xác nhận</button></div></form>`);
      U.$('#depForm').onsubmit = (e) => { e.preventDefault(); const amt = Math.round(+new FormData(e.target).get('amount') || 0); if (!amt) return; g.saved += amt; Store.addTx({ type: 'saving', category: 'saving', amount: amt, note: `Nạp hũ ${g.name}`, date: U.todayISO(), source: 'goal' }); App.closeModal(); App.toast(`🎉 Đã nạp ${U.vnd(amt)}`); App.render(); };
    });
  },
  openModal() {
    App.openModal('Tạo hũ tiết kiệm', `<form id="gForm"><div class="form-grid"><div class="field full"><label>Tên mục tiêu</label><input class="input" name="name" required placeholder="VD: Mua laptop mới…" /></div><div class="field"><label>Mục tiêu (đ)</label><input class="input" name="target" type="number" step="50000" value="5000000" required /></div><div class="field"><label>Hạn đạt</label><input class="input" name="deadline" type="date" value="${U.iso(U.addMonths(U.today(), 6))}" required /></div></div><div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">Tạo hũ</button></div></form>`);
    U.$('#gForm').onsubmit = (e) => { e.preventDefault(); const fd = new FormData(e.target); Store.state.goals.push({ id: U.uid(), name: fd.get('name').trim(), icon: '🎯', target: Math.round(+fd.get('target') || 0), saved: 0, deadline: fd.get('deadline'), color: '#3b82f6' }); Store.save(); App.closeModal(); App.toast('✅ Đã tạo hũ'); App.render(); };
  },
};

/* ===================== KHO LƯU TRỮ (VAULT) ===================== */
Views.vault = {
  dockTab: 'more',
  appbar: () => subAppbar('Kho lưu trữ'),
  fmtBytes(b) { if (!b) return '0 B'; if (b >= 1048576) return (b / 1048576).toFixed(2) + ' MB'; if (b >= 1024) return (b / 1024).toFixed(1) + ' KB'; return b + ' B'; },
  render() {
    if (!window.API || !API.isOnline()) return `<div class="card"><div class="alert warn"><div>🔌</div><div><div class="alert-title">Chế độ Offline</div><div class="alert-text">Khởi động <code>python backend/app.py</code> hoặc truy cập bản Vercel để dùng SQLite & Kho lưu trữ.</div></div></div></div>`;
    return `
      <div class="grid g-2" id="vaultStats"><div class="stat-mini"><div class="lbl">Cơ sở dữ liệu</div><div class="val">SQLite</div></div><div class="stat-mini"><div class="lbl">Dung lượng</div><div class="val">—</div></div></div>
      <div class="card mt">
        <div class="card-head"><h3>🖼️ Ảnh hóa đơn</h3><label class="btn btn-sm btn-primary" style="cursor:pointer">⬆️ Tải ảnh<input type="file" accept="image/*" id="vaultUpload" hidden /></label></div>
        <div id="vaultReceipts" class="vault-grid"><div class="small muted">Đang tải…</div></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>📦 Bản sao lưu Server</h3></div>
        <form id="backupForm" style="display:flex;gap:8px;margin-bottom:10px;align-items:stretch"><input class="input" id="bkLabel" placeholder="Nhãn sao lưu…" /><button class="btn btn-primary" style="white-space:nowrap;flex-shrink:0">📸 Lưu</button></form>
        <div id="vaultBackups" class="list"><div class="small muted">Đang tải…</div></div>
      </div>`;
  },
  mount(root) {
    if (!window.API || !API.isOnline()) return;
    this.loadAll();
    U.$('#vaultUpload', root).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { await API.uploadReceipt(f); App.toast('✅ Đã lưu ảnh'); this.loadAll(); } catch (err) { App.toast('⚠️ ' + err.message); } e.target.value = ''; };
    U.$('#backupForm', root).onsubmit = async (e) => { e.preventDefault(); const i = U.$('#bkLabel', root); try { await API.flushSave(); const m = await API.createBackup(i.value.trim() || 'Sao lưu thủ công'); i.value = ''; App.toast(`📸 Đã sao lưu "${m.label}"`); this.loadAll(); } catch (err) { App.toast('⚠️ ' + err.message); } };
  },
  async loadAll() {
    try {
      const [stats, rcpts, bks] = await Promise.all([API.getStorageStats(), API.listReceipts(), API.listBackups()]);
      const stEl = U.$('#vaultStats');
      if (stEl) stEl.innerHTML = `<div class="stat-mini"><div class="lbl">${U.esc(stats.engine)}</div><div class="val">${stats.counts.transactions} GD</div><div class="sub">${stats.counts.debts} nợ • ${stats.counts.goals} hũ</div></div><div class="stat-mini"><div class="lbl">Tổng kho lưu trữ</div><div class="val">${this.fmtBytes(stats.totalSizeBytes)}</div><div class="sub">${stats.counts.receipts} ảnh • ${stats.counts.backups} bản sao lưu</div></div>`;
      const rEl = U.$('#vaultReceipts');
      if (rEl) {
        rEl.innerHTML = rcpts.items.length ? rcpts.items.map((r) => `<div class="rcpt-card"><div class="rcpt-thumb" data-view-receipt="${U.esc(r.id)}"><img src="${API.receiptFileUrl(r.id)}" alt="${U.esc(r.originalName)}" loading="lazy" /></div><div class="rcpt-info"><div class="row-title">${U.esc(r.txNote || r.originalName)}</div><div class="tiny muted">${this.fmtBytes(r.sizeBytes)}</div><div class="chips mt-sm"><button class="btn btn-sm" data-view-receipt="${U.esc(r.id)}">Xem</button><button class="btn btn-sm btn-danger" data-del-rcpt="${U.esc(r.id)}">🗑️</button></div></div></div>`).join('') : `<div style="grid-column:1/-1">${UI.empty('🖼️', 'Chưa có ảnh hóa đơn')}</div>`;
        U.$$('[data-del-rcpt]', rEl).forEach((b) => b.onclick = async () => { if (!confirm('Xóa ảnh này?')) return; await API.deleteReceipt(b.dataset.delRcpt); this.loadAll(); });
      }
      const bEl = U.$('#vaultBackups');
      if (bEl) {
        bEl.innerHTML = bks.items.length ? bks.items.map((bk) => `<div class="row"><div class="row-main"><div class="row-title">${U.esc(bk.label)}</div><div class="row-sub">${(bk.createdAt || '').replace('T', ' ')} • ${this.fmtBytes(bk.sizeBytes)}</div></div><button class="btn btn-sm btn-primary" data-restore-bk="${U.esc(bk.name)}">↩️</button><button class="btn btn-sm btn-ghost btn-danger" data-del-bk="${U.esc(bk.name)}">🗑️</button></div>`).join('') : UI.empty('📦', 'Chưa có bản sao lưu');
        U.$$('[data-restore-bk]', bEl).forEach((b) => b.onclick = async () => { if (!confirm('Khôi phục bản này?')) return; Store.state = await API.restoreBackup(b.dataset.restoreBk); Store.save(true); App.toast('✅ Đã khôi phục'); App.render(); });
        U.$$('[data-del-bk]', bEl).forEach((b) => b.onclick = async () => { await API.deleteBackup(b.dataset.delBk); this.loadAll(); });
      }
    } catch (e) { App.toast('⚠️ ' + e.message); }
  },
};

/* ===================== CÀI ĐẶT ===================== */
Views.settings = {
  dockTab: 'more',
  appbar: () => subAppbar('Cài đặt'),
  render() {
    const s = Store.state.settings;
    return `
      <div class="card">
        <div class="card-head"><h3>👤 Hồ sơ & Chu kỳ</h3></div>
        <form id="setForm">
          <div class="form-grid">
            <div class="field"><label>Tên</label><input class="input" name="name" value="${U.esc(s.name)}" /></div>
            <div class="field"><label>Số dư khởi tạo (đ)</label><input class="input" name="initialBalance" type="number" step="10000" value="${s.initialBalance}" /></div>
            <div class="field"><label>Ngày bắt đầu chu kỳ</label><input class="input" name="cycleStartDay" type="number" min="1" max="28" value="${s.cycleStartDay || 1}" /></div>
            <div class="field"><label>Nhắc trước hạn (ngày)</label><input class="input" name="remindDays" type="number" min="1" max="14" value="${s.remindDays ?? 3}" /></div>
          </div>
          <div class="form-actions"><button class="btn btn-primary">💾 Lưu</button></div>
        </form>
      </div>

      <div class="card">
        <div class="card-head"><h3>💰 Thu nhập định kỳ</h3><button class="btn btn-sm btn-primary" id="addIncBtn">＋ Thêm</button></div>
        <div class="list">${s.incomes.map((inc) => `<div class="row">${catSvg(inc.category, 20)}<div class="row-main"><div class="row-title">${U.esc(inc.name)}</div><div class="row-sub">Ngày ${inc.day} hàng tháng</div></div><div class="row-amt pos">+${U.vnd(inc.amount)}</div><button class="btn btn-sm btn-ghost btn-danger" data-del-inc="${inc.id}">🗑️</button></div>`).join('') || UI.empty('💰', 'Chưa có nguồn thu')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>💾 Dữ liệu & Giao diện</h3></div>
        <div class="chips">
          <button class="btn btn-sm" id="setThemeBtn">${(s.theme || 'dark') === 'dark' ? '☀️ Giao diện Sáng' : '🌙 Giao diện Tối OLED'}</button>
          <button class="btn btn-sm" id="btnCsv">⬇️ Xuất CSV</button>
          <button class="btn btn-sm" id="btnExport">⬇️ Sao lưu JSON</button>
          <button class="btn btn-sm" id="btnResetDemo">🔄 Dữ liệu mẫu</button>
          <button class="btn btn-sm btn-danger" id="btnResetEmpty">🗑️ Xóa sạch</button>
        </div>
      </div>`;
  },
  mount(root) {
    U.$('#setForm', root).onsubmit = (e) => { e.preventDefault(); const fd = new FormData(e.target); Object.assign(Store.state.settings, { name: fd.get('name').trim() || 'Bạn', initialBalance: Math.round(+fd.get('initialBalance') || 0), cycleStartDay: U.clamp(+fd.get('cycleStartDay') || 1, 1, 28), remindDays: U.clamp(+fd.get('remindDays') || 3, 1, 14) }); Store.save(); App.toast('✅ Đã lưu cài đặt'); App.render(); };
    U.$('#setThemeBtn', root).onclick = () => App.toggleTheme();
    U.$('#addIncBtn', root).onclick = () => {
      App.openModal('Thêm nguồn thu định kỳ', `<form id="incForm"><div class="form-grid"><div class="field full"><label>Tên</label><input class="input" name="name" required placeholder="VD: Bố mẹ gửi tiền" /></div><div class="field"><label>Số tiền (đ)</label><input class="input" name="amount" type="number" step="50000" required /></div><div class="field"><label>Ngày nhận</label><input class="input" name="day" type="number" min="1" max="28" value="15" required /></div></div><div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">Lưu</button></div></form>`);
      U.$('#incForm').onsubmit = (e) => { e.preventDefault(); const fd = new FormData(e.target); Store.state.settings.incomes.push({ id: U.uid(), name: fd.get('name').trim(), amount: Math.round(+fd.get('amount') || 0), day: U.clamp(+fd.get('day') || 1, 1, 28), category: 'allowance' }); Store.save(); App.closeModal(); App.render(); };
    };
    U.$$('[data-del-inc]', root).forEach((b) => b.onclick = () => { Store.state.settings.incomes = Store.state.settings.incomes.filter((i) => i.id !== b.dataset.delInc); Store.save(); App.render(); });
    U.$('#btnCsv', root).onclick = () => {
      const rows = [['Ngày', 'Loại', 'Danh mục', 'Nội dung', 'Số tiền']].concat(Store.state.transactions.map((t) => [t.date, t.type, catInfo(t.category).name, t.note, t.amount]));
      App.download(`giao-dich-${U.todayISO()}.csv`, '\ufeff' + rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
    };
    U.$('#btnExport', root).onclick = () => App.download(`smartwallet-${U.todayISO()}.json`, JSON.stringify(Store.state, null, 2), 'application/json');
    U.$('#btnResetDemo', root).onclick = async () => { if (confirm('Khôi phục dữ liệu mẫu 75 ngày?')) { await Store.reset(false); App.toast('🔄 Đã khôi phục dữ liệu mẫu'); App.render(); } };
    U.$('#btnResetEmpty', root).onclick = async () => { if (confirm('Xóa sạch dữ liệu?')) { await Store.reset(true); App.toast('🗑️ Đã xóa sạch'); App.render(); } };
  },
};
