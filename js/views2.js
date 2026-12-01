/* ==========================================================
   views2.js – pages part 2:
   - P0: Nợ & Định kỳ (debts), Kiểm tra trước khi mua (check)
   - P1: Dự báo dòng tiền (forecast), Cố vấn AI (advisor), Hũ tiết kiệm (goals)
   - P2: Cài đặt (settings)
   ========================================================== */

/* ===================== NỢ & ĐỊNH KỲ (P0) ===================== */
Views.debts = {
  title: 'Nợ & Chi phí định kỳ',
  sub: () => 'Tiền trọ, học phí, nợ bạn bè, trả góp BNPL & lịch nhắc hạn tự động',
  tab: 'owe',
  render() {
    const s = Store.state, today = U.today();
    const owe = s.debts.filter((d) => !d.paid && d.direction === 'owe').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const lent = s.debts.filter((d) => !d.paid && d.direction === 'lent').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const paid = s.debts.filter((d) => d.paid).sort((a, b) => (b.paidDate || b.dueDate).localeCompare(a.paidDate || a.dueDate));

    const due30 = Sel.upcomingDebts(30);
    const total30 = U.sum(due30, (d) => d.amount);
    const urgent = owe.filter((d) => U.diffDays(d.dueDate, today) <= (s.settings.remindDays ?? 3));
    const bnplTotal = U.sum(owe.filter((d) => d.type === 'bnpl' || d.type === 'credit'), (d) => d.amount * (d.recurring === 'installment' ? (d.installmentsLeft || 1) : 1));
    const lentTotal = U.sum(lent, (d) => d.amount);

    // 30-day calendar timeline strip
    const tlDays = Array.from({ length: 30 }, (_, i) => {
      const d = U.addDays(today, i);
      const ds = U.iso(d);
      const outs = owe.filter((x) => x.dueDate === ds);
      const ins = s.settings.incomes.filter((inc) => U.iso(U.dayOfMonthClamped(d.getFullYear(), d.getMonth(), inc.day)) === ds);
      return { d, ds, outs, ins, outAmt: U.sum(outs, (x) => x.amount), inAmt: U.sum(ins, (x) => x.amount) };
    });

    const list = this.tab === 'owe' ? owe : this.tab === 'lent' ? lent : paid;

    return `
    <div class="grid g-4">
      <div class="card stat"><div class="stat-icon">📅</div><div class="stat-label">Phải trả trong 30 ngày</div><div class="stat-value ${total30 > Sel.balance() ? 'neg' : ''}">${U.vnd(total30)}</div><div class="small muted">${due30.length} khoản • Số dư: ${U.short(Sel.balance())}</div></div>
      <div class="card stat"><div class="stat-icon">⏰</div><div class="stat-label">Quá hạn / Sắp đến hạn</div><div class="stat-value ${urgent.length ? 'neg' : 'pos'}">${urgent.length} khoản</div><div class="small muted">Nhắc trước ${s.settings.remindDays ?? 3} ngày</div></div>
      <div class="card stat"><div class="stat-icon">🛒</div><div class="stat-label">Tổng dư nợ BNPL / Thẻ</div><div class="stat-value">${U.vnd(bnplTotal)}</div><div class="small muted">${owe.filter((d) => d.type === 'bnpl' || d.type === 'credit').length} khoản đang trả góp</div></div>
      <div class="card stat"><div class="stat-icon">🤝</div><div class="stat-label">Bạn bè đang nợ bạn</div><div class="stat-value pos">${U.vnd(lentTotal)}</div><div class="small muted">${lent.length} khoản chờ thu</div></div>
    </div>

    <div class="card mt">
      <div class="card-head">
        <div><h3>🗓️ Dòng thời gian 30 ngày tới</h3><div class="card-sub">Màu vàng: ngày phải trả nợ/định kỳ • Màu xanh: ngày nhận thu nhập</div></div>
        <button class="btn btn-primary" id="addDebtBtn">＋ Thêm khoản nợ / định kỳ</button>
      </div>
      <div class="timeline">${tlDays.map((x, idx) => `<div class="tl-day ${idx === 0 ? 'today' : ''} ${x.outAmt ? 'has' : x.inAmt ? 'has-in' : ''}" title="${U.fmtDateFull(x.ds)}${x.outs.length ? ' — Chi: ' + x.outs.map((o) => o.name).join(', ') : ''}${x.ins.length ? ' — Thu: ' + x.ins.map((o) => o.name).join(', ') : ''}">
        <div class="tiny muted">${U.WD[x.d.getDay()]}</div>
        <div class="n">${x.d.getDate()}</div>
        <div class="a ${x.outAmt ? 'neg' : x.inAmt ? 'pos' : 'muted'}">${x.outAmt ? '−' + U.short(x.outAmt) : x.inAmt ? '+' + U.short(x.inAmt) : '·'}</div>
      </div>`).join('')}</div>
    </div>

    <div class="card mt">
      <div class="card-head">
        <div class="seg" id="debtTabs">
          <button data-tab="owe" class="${this.tab === 'owe' ? 'active' : ''}">📋 Phải trả (${owe.length})</button>
          <button data-tab="lent" class="${this.tab === 'lent' ? 'active' : ''}">🤝 Cho vay (${lent.length})</button>
          <button data-tab="paid" class="${this.tab === 'paid' ? 'active' : ''}">✅ Đã hoàn tất (${paid.length})</button>
        </div>
        <a class="btn btn-sm" href="#/advisor">🤖 Xem thứ tự ưu tiên trả nợ</a>
      </div>
      <div>
        ${list.length ? list.map((d) => this.debtCard(d)).join('') : UI.empty('🎉', this.tab === 'owe' ? 'Bạn không có khoản nợ hay chi phí định kỳ nào!' : this.tab === 'lent' ? 'Không có ai đang nợ bạn' : 'Chưa có khoản nào đã hoàn tất')}
      </div>
    </div>`;
  },
  debtCard(d) {
    const dt = DEBT_TYPES[d.type] || { name: 'Khác', icon: '📌' };
    const due = U.parse(d.dueDate);
    const diff = U.diffDays(d.dueDate, U.today());
    const cls = d.paid ? '' : diff < 0 ? 'late' : diff <= (Store.state.settings.remindDays ?? 3) ? 'soon' : '';
    const recLabel = d.recurring === 'monthly' ? '🔁 Hàng tháng' : d.recurring === 'installment' ? `🔢 Còn ${d.installmentsLeft || 1}/${d.installmentsTotal || d.installmentsLeft || 1} kỳ` : '1 lần';
    return `<div class="debt-card ${cls}">
      <div class="debt-date"><div class="m">Th${due.getMonth() + 1}</div><div class="d">${due.getDate()}</div></div>
      <div class="row-icon" style="background:var(--bg-2)">${dt.icon}</div>
      <div class="row-main">
        <div class="row-title">${U.esc(d.name)}</div>
        <div class="row-sub">
          <span class="chip">${dt.name}</span>
          <span class="chip">${recLabel}</span>
          ${!d.paid ? `<span class="chip ${diff < 0 ? 'danger' : diff <= 3 ? 'warn' : 'info'}">${U.relDay(d.dueDate)}</span>` : `<span class="chip success">Đã trả ${d.paidDate ? U.fmtDate(d.paidDate) : ''}</span>`}
          ${d.interest ? `<span class="chip warn">Phí ${(d.interest * 100).toFixed(2)}%/th</span>` : ''}
          ${d.penalty ? `<span class="neg tiny">⚠️ ${U.esc(d.penalty)}</span>` : ''}
          ${d.note ? `<span class="tiny muted">• ${U.esc(d.note)}</span>` : ''}
        </div>
      </div>
      <div class="row-amt">
        <div style="font-size:16px">${U.vnd(d.amount)}</div>
        ${d.recurring === 'installment' && !d.paid ? `<div class="tiny muted">Tổng còn ${U.short(d.amount * (d.installmentsLeft || 1))}</div>` : ''}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
        ${!d.paid ? `<button class="btn btn-sm btn-primary" data-pay-debt="${d.id}">${d.direction === 'lent' ? '✓ Đã thu' : '✓ Đã trả'}</button>` : ''}
        <button class="btn btn-sm btn-ghost" data-edit-debt="${d.id}" title="Sửa">✏️</button>
        <button class="btn btn-sm btn-ghost btn-danger" data-del-debt="${d.id}" title="Xóa">🗑️</button>
      </div>
    </div>`;
  },
  mount(root) {
    U.$$('#debtTabs button', root).forEach((b) => b.onclick = () => { this.tab = b.dataset.tab; App.render(); });
    U.$('#addDebtBtn').onclick = () => this.openModal();
    U.$$('[data-pay-debt]', root).forEach((b) => b.onclick = () => this.payDebt(b.dataset.payDebt));
    U.$$('[data-edit-debt]', root).forEach((b) => b.onclick = () => { const d = Store.state.debts.find((x) => x.id === b.dataset.editDebt); if (d) this.openModal(d); });
    U.$$('[data-del-debt]', root).forEach((b) => b.onclick = () => {
      if (!confirm('Xóa khoản này khỏi sổ nợ?')) return;
      Store.state.debts = Store.state.debts.filter((x) => x.id !== b.dataset.delDebt);
      Store.save(); App.toast('🗑️ Đã xóa khỏi sổ nợ'); App.render();
    });
  },
  payDebt(id) {
    const d = Store.state.debts.find((x) => x.id === id);
    if (!d) return;
    const isLent = d.direction === 'lent';
    const cat = isLent ? 'other_income' : (DEBT_TYPES[d.type]?.cat || 'debt');
    const tx = Store.addTx({ type: isLent ? 'income' : 'expense', category: cat, amount: d.amount, note: `${isLent ? 'Thu nợ: ' : ''}${d.name}`, date: U.todayISO(), source: 'debt' });
    const prevSnap = { ...d };
    if (d.recurring === 'monthly') {
      d.dueDate = U.iso(U.addMonths(U.parse(d.dueDate), 1));
    } else if (d.recurring === 'installment' && (d.installmentsLeft || 1) > 1) {
      d.installmentsLeft -= 1;
      d.dueDate = U.iso(U.addMonths(U.parse(d.dueDate), 1));
    } else {
      d.paid = true;
      d.paidDate = U.todayISO();
    }
    Store.save();
    App.toast(`✅ Đã ghi nhận ${isLent ? 'thu' : 'trả'} "${d.name}" (${U.vnd(d.amount)})`, () => {
      Store.deleteTx(tx.id);
      Object.assign(d, prevSnap);
      delete d.paidDate;
      if (!prevSnap.paid) delete d.paid;
      Store.save(); App.render();
    });
    App.render();
  },
  openModal(debt = null) {
    const d = debt || { name: '', type: 'bnpl', amount: '', dueDate: U.iso(U.addDays(U.today(), 7)), recurring: 'none', direction: 'owe', installmentsLeft: 3, installmentsTotal: 3, interest: 0, penalty: '', note: '' };
    App.openModal(debt ? 'Sửa khoản nợ / định kỳ' : 'Thêm khoản nợ / chi phí định kỳ', `
      <form id="debtForm">
        <div class="form-grid">
          <div class="field full"><label>Tên khoản</label><input class="input" name="name" required placeholder="VD: SPayLater tai nghe, Tiền trọ, Nợ bạn An…" value="${U.esc(d.name)}" /></div>
          <div class="field"><label>Chiều giao dịch</label><select class="input" name="direction"><option value="owe" ${d.direction === 'owe' ? 'selected' : ''}>Tôi phải trả</option><option value="lent" ${d.direction === 'lent' ? 'selected' : ''}>Bạn bè nợ tôi</option></select></div>
          <div class="field"><label>Phân loại</label><select class="input" name="type">${Object.entries(DEBT_TYPES).map(([k, v]) => `<option value="${k}" ${d.type === k ? 'selected' : ''}>${v.icon} ${v.name}</option>`).join('')}</select></div>
          <div class="field"><label>Số tiền mỗi kỳ (₫)</label><input class="input" name="amount" type="number" min="1000" step="1000" required value="${d.amount}" /></div>
          <div class="field"><label>Hạn thanh toán</label><input class="input" name="dueDate" type="date" required value="${d.dueDate}" /></div>
          <div class="field"><label>Lặp lại</label><select class="input" name="recurring" id="dRec"><option value="none" ${d.recurring === 'none' ? 'selected' : ''}>Một lần</option><option value="monthly" ${d.recurring === 'monthly' ? 'selected' : ''}>Hàng tháng (định kỳ)</option><option value="installment" ${d.recurring === 'installment' ? 'selected' : ''}>Trả góp theo kỳ (BNPL)</option></select></div>
          <div class="field" id="dInstWrap" ${d.recurring !== 'installment' ? 'hidden' : ''}><label>Số kỳ còn lại</label><input class="input" name="installmentsLeft" type="number" min="1" max="36" value="${d.installmentsLeft || 3}" /></div>
          <div class="field"><label>Phí/Lãi mỗi tháng (%)</label><input class="input" name="interest" type="number" step="0.05" min="0" value="${((d.interest || 0) * 100).toFixed(2)}" /></div>
          <div class="field"><label>Cảnh báo phí trễ hạn</label><input class="input" name="penalty" placeholder="VD: Phạt 50k/ngày" value="${U.esc(d.penalty || '')}" /></div>
          <div class="field full"><label>Ghi chú</label><input class="input" name="note" value="${U.esc(d.note || '')}" /></div>
        </div>
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">💾 Lưu</button></div>
      </form>`);
    const rec = U.$('#dRec'), wrap = U.$('#dInstWrap');
    rec.onchange = () => { wrap.hidden = rec.value !== 'installment'; };
    U.$('#debtForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const left = Math.max(1, +fd.get('installmentsLeft') || 1);
      const obj = {
        id: debt ? debt.id : U.uid(),
        name: fd.get('name').trim(),
        direction: fd.get('direction'),
        type: fd.get('type'),
        amount: Math.round(+fd.get('amount') || 0),
        dueDate: fd.get('dueDate'),
        recurring: fd.get('recurring'),
        installmentsLeft: fd.get('recurring') === 'installment' ? left : undefined,
        installmentsTotal: fd.get('recurring') === 'installment' ? Math.max(left, debt?.installmentsTotal || left) : undefined,
        interest: (+fd.get('interest') || 0) / 100,
        penalty: fd.get('penalty').trim(),
        note: fd.get('note').trim(),
      };
      if (debt) Object.assign(debt, obj); else Store.state.debts.push(obj);
      Store.save(); App.closeModal(); App.toast('✅ Đã lưu vào sổ nợ'); App.render();
    };
  },
};

/* ===================== KIỂM TRA TRƯỚC KHI MUA (P0) ===================== */
Views.check = {
  title: 'Chốt chặn trước khi mua sắm',
  sub: () => 'Mô phỏng tác động lên tiền ăn, tiền trọ & dòng tiền trước khi chốt đơn hoặc quẹt BNPL',
  state: { name: 'Tai nghe Sony WH-CH720N', price: 1850000, method: 'bnpl', months: 3, feeRate: 0.0295, payFirstNow: false },
  render(params) {
    if (params.price) this.state.price = +params.price || this.state.price;
    if (params.name) this.state.name = params.name;
    if (params.method === 'now' || params.method === 'bnpl') this.state.method = params.method;
    const st = this.state;
    const presets = [
      { label: '👟 Giày Sneaker 950k', name: 'Giày Sneaker', price: 950000, method: 'now' },
      { label: '🎧 Tai nghe 1,85tr (BNPL)', name: 'Tai nghe Sony', price: 1850000, method: 'bnpl', months: 3, feeRate: 0.0295 },
      { label: '📱 Điện thoại 6tr (BNPL 6 kỳ)', name: 'Điện thoại mới', price: 6000000, method: 'bnpl', months: 6, feeRate: 0.0295 },
      { label: '📚 Khóa học IELTS 2,5tr', name: 'Khóa học IELTS', price: 2500000, method: 'now' },
    ];
    return `
    <div class="grid g-main">
      <div class="card">
        <div class="card-head">
          <div><h3>🛡️ Nhập hoặc quét món đồ định mua</h3><div class="card-sub">Hỗ trợ mô phỏng trả thẳng hoặc trả góp SPayLater / Kredivo / thẻ tín dụng</div></div>
          <label class="btn btn-sm" style="cursor:pointer">📷 Quét ảnh giỏ hàng<input type="file" accept="image/*" id="chkOcrFile" hidden /></label>
        </div>
        <div class="chips" style="margin-bottom:14px">${presets.map((p, i) => `<span class="chip click" data-preset="${i}">${p.label}</span>`).join('')}</div>
        <div class="form-grid">
          <div class="field full"><label>Tên món đồ</label><input class="input" id="ckName" value="${U.esc(st.name)}" placeholder="VD: Bàn phím cơ, Giày chạy bộ…" /></div>
          <div class="field"><label>Giá tiền (₫)</label><input class="input" id="ckPrice" type="number" step="50000" min="10000" value="${st.price}" /></div>
          <div class="field"><label>Hình thức thanh toán</label>
            <div class="seg" id="ckMethod" style="width:100%"><button type="button" data-m="now" class="${st.method === 'now' ? 'active' : ''}" style="flex:1">💵 Trả thẳng</button><button type="button" data-m="bnpl" class="${st.method === 'bnpl' ? 'active' : ''}" style="flex:1">🛒 Trả góp BNPL</button></div>
          </div>
          <div class="field bnpl-only" ${st.method !== 'bnpl' ? 'hidden' : ''}><label>Số kỳ trả góp</label>
            <select class="input" id="ckMonths">${[2, 3, 6, 9, 12].map((m) => `<option value="${m}" ${st.months === m ? 'selected' : ''}>${m} tháng</option>`).join('')}</select>
          </div>
          <div class="field bnpl-only" ${st.method !== 'bnpl' ? 'hidden' : ''}><label>Phí trả góp / tháng</label>
            <select class="input" id="ckFee">
              <option value="0" ${st.feeRate === 0 ? 'selected' : ''}>0% (khuyến mãi / thẻ 0%)</option>
              <option value="0.0295" ${st.feeRate === 0.0295 ? 'selected' : ''}>2,95%/tháng (SPayLater phổ biến)</option>
              <option value="0.035" ${st.feeRate === 0.035 ? 'selected' : ''}>3,5%/tháng (Kredivo / ví trả sau)</option>
            </select>
          </div>
          <div class="field full bnpl-only" ${st.method !== 'bnpl' ? 'hidden' : ''}>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500;color:var(--text)">
              <input type="checkbox" id="ckFirstNow" ${st.payFirstNow ? 'checked' : ''} /> Thanh toán kỳ đầu tiên ngay hôm nay (thay vì sau 30 ngày)
            </label>
          </div>
        </div>
        <div id="ckOcrStatus" class="small muted mt-sm"></div>
      </div>

      <div class="card" id="ckSummary"></div>
    </div>

    <div class="card mt" id="ckChartCard">
      <div class="card-head">
        <div><h3>📉 So sánh dòng tiền: KHÔNG mua vs CÓ mua</h3><div class="card-sub">Đường đỏ đứt nét = ngưỡng 0 ₫ (âm ví)</div></div>
      </div>
      <div class="chart-box"><canvas id="chCheck"></canvas></div>
    </div>

    <div class="card mt" id="ckWeeksCard"></div>`;
  },
  mount(root) {
    const presets = [
      { name: 'Giày Sneaker', price: 950000, method: 'now', months: 3, feeRate: 0 },
      { name: 'Tai nghe Sony WH-CH720N', price: 1850000, method: 'bnpl', months: 3, feeRate: 0.0295 },
      { name: 'Điện thoại mới', price: 6000000, method: 'bnpl', months: 6, feeRate: 0.0295 },
      { name: 'Khóa học IELTS', price: 2500000, method: 'now', months: 3, feeRate: 0 },
    ];
    U.$$('[data-preset]', root).forEach((el) => el.onclick = () => {
      Object.assign(this.state, presets[+el.dataset.preset]);
      App.render();
    });
    U.$$('#ckMethod button', root).forEach((b) => b.onclick = () => {
      this.state.method = b.dataset.m;
      U.$$('#ckMethod button', root).forEach((x) => x.classList.toggle('active', x === b));
      U.$$('.bnpl-only', root).forEach((x) => { x.hidden = this.state.method !== 'bnpl'; });
      this.simulate();
    });
    const sync = () => {
      this.state.name = U.$('#ckName').value || 'Món đồ';
      this.state.price = Math.max(0, +U.$('#ckPrice').value || 0);
      this.state.months = +U.$('#ckMonths').value || 3;
      this.state.feeRate = +U.$('#ckFee').value || 0;
      this.state.payFirstNow = !!U.$('#ckFirstNow')?.checked;
      this.simulate();
    };
    ['ckName', 'ckPrice'].forEach((id) => U.$('#' + id).oninput = sync);
    ['ckMonths', 'ckFee', 'ckFirstNow'].forEach((id) => { const el = U.$('#' + id); if (el) el.onchange = sync; });

    // OCR quét ảnh giỏ hàng / giá sản phẩm
    U.$('#chkOcrFile').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const stEl = U.$('#ckOcrStatus');
      stEl.textContent = '🔍 Đang quét giá sản phẩm bằng OCR…';
      try {
        if (!window.Tesseract) await App.loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
        const res = await Tesseract.recognize(file, 'vie+eng');
        const r = AI.extractReceipt(res.data.text || '');
        if (r.amount) {
          this.state.price = r.amount;
          this.state.name = r.note || 'Món đồ quét từ ảnh';
          if (r.isBNPL) this.state.method = 'bnpl';
          App.toast(`✅ Đã đọc: ${this.state.name} (${U.vnd(r.amount)})`);
          App.render();
        } else stEl.textContent = '⚠️ Không tìm thấy giá tiền trong ảnh, hãy nhập thủ công.';
      } catch (err) { stEl.textContent = '⚠️ Lỗi OCR: ' + (err.message || err); }
    };

    this.simulate();
  },
  simulate() {
    const st = this.state;
    const sumBox = U.$('#ckSummary'), wkBox = U.$('#ckWeeksCard');
    if (!st.price) { sumBox.innerHTML = UI.empty('🛡️', 'Nhập giá món đồ để bắt đầu mô phỏng'); return; }
    const sim = AI.simulatePurchase(st);
    const icon = sim.level === 'safe' ? '✅' : sim.level === 'warn' ? '⚠️' : '⛔';
    const perInstallment = st.method === 'bnpl' ? Math.round(sim.totalCost / st.months) : st.price;

    const risks = [];
    if (sim.rentRisk) risks.push('🏠 **Nguy cơ thiếu tiền trọ** ở tuần đến hạn thuê phòng.');
    if (sim.foodRisk) risks.push(`🍜 **Thâm hụt tiền ăn** (chi phí ăn trung bình ${U.vnd(sim.weeklyFood)}/tuần, nhưng số dư đáy chỉ còn ${U.vnd(sim.minWith)}).`);
    if (sim.affectedBills.length) risks.push(`📅 **${sim.affectedBills.length} khoản định kỳ/nợ bị ảnh hưởng:** ${sim.affectedBills.slice(0, 3).map((b) => `${b.name} (${U.fmtDate(b.date)})`).join(', ')}.`);

    sumBox.innerHTML = `
      <div class="verdict ${sim.level}"><div class="big">${icon}</div><div><h2>${sim.verdict}</h2><div class="small muted">${sim.level === 'safe' ? 'Số dư vẫn đủ đệm an toàn cho tiền ăn và tiền trọ.' : sim.level === 'warn' ? 'Có thể mua nhưng bạn sẽ phải thắt chặt chi tiêu.' : 'Giao dịch này sẽ đẩy ví vào vùng âm / thiếu tiền sinh hoạt.'}</div></div></div>
      <div class="mt">
        <div class="kv"><span>Chi phí thực tế</span><b>${U.vnd(sim.totalCost)} ${st.method === 'bnpl' && sim.totalCost > st.price ? `<span class="neg small">(+${U.vnd(sim.totalCost - st.price)} phí)</span>` : ''}</b></div>
        ${st.method === 'bnpl' ? `<div class="kv"><span>Mỗi kỳ trả góp (${st.months} kỳ)</span><b>${U.vnd(perInstallment)} / tháng</b></div>` : ''}
        <div class="kv"><span>Tỷ lệ so với thu nhập tháng</span><b class="${sim.share > 0.3 ? 'neg' : ''}">${U.pct(sim.share)}</b></div>
        <div class="kv"><span>Số dư đáy dự kiến</span><b class="${sim.minWith < 0 ? 'neg' : sim.minWith < sim.weeklyEssential * 2 ? 'warn' : 'pos'}">${U.vnd(sim.minWith)} (${U.fmtDate(sim.withP.minPoint.date)})</b></div>
        <div class="kv"><span>Số tuần bị thâm hụt / căng</span><b class="${sim.deficitWeeks.length ? 'neg' : ''}">${sim.deficitWeeks.length} tuần âm • ${sim.tightWeeks.length} tuần căng</b></div>
      </div>
      ${risks.length ? `<div class="alert ${sim.level === 'danger' ? 'danger' : 'warn'} mt-sm"><div class="alert-icon">🚨</div><div class="small">${risks.map((x) => `<div>${UI.md(x)}</div>`).join('')}</div></div>` : ''}
      ${sim.level !== 'safe' && sim.waitDays ? `<div class="alert info mt-sm"><div class="alert-icon">💡</div><div class="small">Nếu hoãn khoảng <b>${sim.waitDays} ngày</b> và trích tiết kiệm thay vì mua ngay, dòng tiền sẽ an toàn.</div></div>` : ''}
      <div class="form-actions" style="flex-direction:column;align-items:stretch">
        ${sim.level !== 'safe' ? `<button class="btn btn-primary" id="ckToGoal" style="width:100%;white-space:normal">🐷 Tạo hũ tiết kiệm thay vì mua ngay</button>` : ''}
        <button class="btn ${sim.level === 'safe' ? 'btn-primary' : ''}" id="ckCommit" style="width:100%;white-space:normal">${st.method === 'bnpl' ? '📅 Chốt & Thêm vào lịch trả góp' : '💸 Vẫn mua & Ghi chi tiêu'}</button>
      </div>`;

    if (U.$('#ckToGoal')) U.$('#ckToGoal').onclick = () => {
      const days = Math.max(30, sim.waitDays || 60);
      Store.state.goals.push({ id: U.uid(), name: st.name, icon: '🎯', target: st.price, saved: 0, deadline: U.iso(U.addDays(U.today(), days)), color: '#4f46e5' });
      Store.save(); App.toast(`🐷 Đã tạo hũ tiết kiệm "${st.name}" — quyết định sáng suốt!`); location.hash = '#/goals';
    };
    U.$('#ckCommit').onclick = () => {
      if (st.method === 'bnpl') {
        const firstDue = U.iso(U.addMonths(U.today(), 1));
        if (st.payFirstNow) Store.addTx({ type: 'expense', category: 'debt', amount: perInstallment, note: `${st.name} (kỳ 1/${st.months})`, date: U.todayISO(), source: 'debt' });
        Store.state.debts.push({ id: U.uid(), name: `BNPL – ${st.name}`, type: 'bnpl', amount: perInstallment, dueDate: firstDue, recurring: 'installment', installmentsLeft: st.payFirstNow ? st.months - 1 : st.months, installmentsTotal: st.months, direction: 'owe', interest: st.feeRate, note: `Tổng ${U.vnd(sim.totalCost)}` });
        Store.save(); App.toast('📅 Đã thêm lịch trả góp vào Sổ nợ'); location.hash = '#/debts';
      } else {
        Store.addTx({ type: 'expense', category: AI.categorize(st.name, 'expense').category, amount: st.price, note: st.name, date: U.todayISO(), source: 'manual' });
        App.toast('💸 Đã ghi nhận giao dịch'); location.hash = '#/transactions';
      }
    };

    wkBox.innerHTML = `<div class="card-head"><div><h3>🗓️ Số dư thấp nhất theo từng tuần sau khi mua</h3><div class="card-sub">Chi phí sinh hoạt thiết yếu của bạn ≈ ${U.vnd(sim.weeklyEssential)}/tuần (riêng tiền ăn ≈ ${U.vnd(sim.weeklyFood)}/tuần)</div></div></div>
      <div class="week-grid">${sim.weeks.map((w) => `<div class="week ${w.withP < 0 ? 'bad' : w.deficit ? 'tight' : ''}">
        <div class="bold">${w.label}</div>
        <div class="tiny muted">${U.fmtDate(w.from)} – ${U.fmtDate(w.to)}</div>
        <div class="v ${w.withP < 0 ? 'neg' : ''}" style="margin-top:4px">${U.vnd(w.withP)}</div>
        <div class="tiny muted">Không mua: ${U.short(w.base)}</div>
      </div>`).join('')}</div>`;

    // Chart
    Charts.destroyAll();
    const labels = sim.withP.points.map((p) => U.fmtDate(p.date));
    Charts.make(U.$('#chCheck'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Không mua (dự kiến)', data: sim.base.points.map((p) => p.balance), borderColor: '#22c55e', borderDash: [5, 5], tension: 0.25, pointRadius: 0, borderWidth: 2 },
          { label: 'Nếu mua món này', data: sim.withP.points.map((p) => p.balance), borderColor: sim.level === 'danger' ? '#ef4444' : sim.level === 'warn' ? '#f59e0b' : '#4f46e5', backgroundColor: (sim.level === 'danger' ? '#ef4444' : '#4f46e5') + '1a', fill: true, tension: 0.25, pointRadius: 0, borderWidth: 3 },
          { label: 'Ngưỡng 0 ₫', data: labels.map(() => 0), borderColor: '#dc2626', borderDash: [3, 3], pointRadius: 0, borderWidth: 1.5 },
        ],
      },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { y: { ticks: { callback: Charts.vndTick } }, x: { ticks: { maxTicksLimit: 10 }, grid: { display: false } } }, plugins: { tooltip: { callbacks: { label: Charts.vndTip } } } },
    });
  },
};

/* ===================== DỰ BÁO DÒNG TIỀN (P1) ===================== */
Views.forecast = {
  title: 'Dự báo dòng tiền',
  sub: () => 'Mô hình chuỗi thời gian EWMA + mùa vụ theo thứ trong tuần, kèm lịch thu & nợ cố định',
  days: 45,
  cutPct: 0,
  render() {
    return `
    <div class="card">
      <div class="card-head">
        <div><h3>🎛️ Tùy chỉnh mô phỏng dự báo</h3><div class="card-sub">Thử điều chỉnh tốc độ chi tiêu hàng ngày để xem số dư ngày 15 & cuối tháng thay đổi thế nào</div></div>
        <div class="seg" id="fcDays">${[30, 45, 60].map((d) => `<button data-d="${d}" class="${this.days === d ? 'active' : ''}">${d} ngày</button>`).join('')}</div>
      </div>
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
        <label class="small bold" for="fcCut">Giảm chi tiêu biến đổi hàng ngày: <span id="fcCutVal" class="pos">${this.cutPct}%</span></label>
        <input type="range" id="fcCut" min="0" max="40" step="5" value="${this.cutPct}" style="flex:1;min-width:200px;accent-color:var(--primary)" />
        <span class="small muted" id="fcRateText"></span>
      </div>
    </div>

    <div class="grid g-4 mt" id="fcMilestones"></div>

    <div class="grid g-main mt">
      <div class="card">
        <div class="card-head"><div><h3>📈 Biểu đồ số dư dự báo & khoảng tin cậy</h3><div class="card-sub">Vùng mờ là biên độ dao động (±0,8σ) dựa trên độ biến động chi tiêu 28 ngày qua</div></div></div>
        <div class="chart-box lg"><canvas id="chForecast"></canvas></div>
      </div>
      <div>
        <div class="card">
          <div class="card-head"><h3>📊 Nhịp tiêu theo thứ trong tuần</h3></div>
          <div class="chart-box sm"><canvas id="chWd"></canvas></div>
        </div>
        <div class="card mt">
          <div class="card-head"><h3>🗓️ Các mốc thu / chi cố định</h3></div>
          <div class="list" id="fcEvents" style="max-height:260px;overflow-y:auto"></div>
        </div>
      </div>
    </div>`;
  },
  mount(root) {
    U.$$('#fcDays button', root).forEach((b) => b.onclick = () => {
      this.days = +b.dataset.d;
      U.$$('#fcDays button', root).forEach((x) => x.classList.toggle('active', x === b));
      this.draw();
    });
    U.$('#fcCut').oninput = (e) => { this.cutPct = +e.target.value; U.$('#fcCutVal').textContent = this.cutPct + '%'; this.draw(); };
    this.draw();
  },
  draw() {
    const scale = 1 - this.cutPct / 100;
    const base = AI.forecast(this.days, [], 1);
    const fc = AI.forecast(this.days, [], scale);
    U.$('#fcRateText').textContent = `≈ ${U.vnd(fc.model.level * scale)}/ngày (hiện tại: ${U.vnd(fc.model.level)}/ngày)`;

    const cards = fc.milestones.slice(0, 2).map((m) => `<div class="card stat"><div class="stat-icon">📌</div><div class="stat-label">${m.label}</div><div class="stat-value ${m.balance < 0 ? 'neg' : ''}">${U.vnd(m.balance)}</div><div class="small muted">Biên độ: ${U.short(m.low)} → ${U.short(m.high)}</div></div>`);
    cards.push(`<div class="card stat"><div class="stat-icon">⬇️</div><div class="stat-label">Mức đáy dự kiến</div><div class="stat-value ${fc.minPoint.balance < 0 ? 'neg' : ''}">${U.vnd(fc.minPoint.balance)}</div><div class="small muted">Vào ngày ${U.fmtDate(fc.minPoint.date, true)}</div></div>`);
    cards.push(`<div class="card stat"><div class="stat-icon">${fc.firstNeg ? '🚨' : '✅'}</div><div class="stat-label">Nguy cơ âm tiền</div><div class="stat-value ${fc.firstNeg ? 'neg' : 'pos'}">${fc.firstNeg ? U.fmtDate(fc.firstNeg.date) : 'An toàn'}</div><div class="small muted">${fc.firstNeg ? `Còn ${U.diffDays(fc.firstNeg.date, U.today())} ngày nữa` : `Không âm trong ${this.days} ngày tới`}</div></div>`);
    U.$('#fcMilestones').innerHTML = cards.join('');

    U.$('#fcEvents').innerHTML = fc.events.length ? fc.events.map((e) => `<div class="row">
      <div class="row-icon" style="width:34px;height:34px;background:${e.kind === 'in' ? 'var(--success-soft)' : 'var(--danger-soft)'};font-size:15px">${e.kind === 'in' ? '💰' : '📅'}</div>
      <div class="row-main"><div class="row-title">${U.esc(e.name)}</div><div class="row-sub">${U.fmtDate(e.date, true)} • Còn ${U.short(e.balance)}</div></div>
      <div class="row-amt ${e.kind === 'in' ? 'pos' : 'neg'}">${e.kind === 'in' ? '+' : '−'}${U.vnd(e.amount)}</div>
    </div>`).join('') : UI.empty('🗓️', 'Không có sự kiện thu/chi cố định nào');

    Charts.destroyAll();
    const labels = fc.points.map((p) => U.fmtDate(p.date));
    const datasets = [
      { label: 'Cận trên', data: fc.points.map((p) => p.high), borderColor: 'transparent', backgroundColor: Charts.css('--primary') + '18', fill: '+1', pointRadius: 0 },
      { label: 'Cận dưới', data: fc.points.map((p) => p.low), borderColor: 'transparent', pointRadius: 0 },
      { label: this.cutPct ? `Dự báo (giảm ${this.cutPct}%)` : 'Số dư dự báo', data: fc.points.map((p) => p.balance), borderColor: Charts.css('--primary'), borderWidth: 3, tension: 0.25, pointRadius: 0 },
      { label: 'Ngưỡng 0 ₫', data: labels.map(() => 0), borderColor: '#dc2626', borderDash: [4, 4], borderWidth: 1.5, pointRadius: 0 },
    ];
    if (this.cutPct > 0) datasets.splice(3, 0, { label: 'Nếu giữ tốc độ cũ', data: base.points.map((p) => p.balance), borderColor: '#94a3b8', borderDash: [5, 5], borderWidth: 2, tension: 0.25, pointRadius: 0 });
    Charts.make(U.$('#chForecast'), {
      type: 'line', data: { labels, datasets },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { y: { ticks: { callback: Charts.vndTick } }, x: { ticks: { maxTicksLimit: 10 }, grid: { display: false } } }, plugins: { legend: { labels: { filter: (i) => !['Cận trên', 'Cận dưới'].includes(i.text) } }, tooltip: { callbacks: { label: Charts.vndTip } } } },
    });

    Charts.make(U.$('#chWd'), {
      type: 'bar',
      data: { labels: U.WD, datasets: [{ label: 'Chi TB/ngày', data: fc.model.wdFactor.map((w) => Math.round(fc.model.level * scale * w)), backgroundColor: Charts.css('--primary') + 'cc', borderRadius: 6 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: Charts.vndTip } } }, scales: { y: { ticks: { callback: Charts.vndTick } }, x: { grid: { display: false } } } },
    });
  },
};

/* ===================== CỐ VẤN AI & CẢNH BÁO (P1) ===================== */
Views.advisor = {
  title: 'Cố vấn tài chính AI',
  sub: () => 'Cảnh báo bất thường sớm, thứ tự ưu tiên trả nợ & hỏi đáp cá nhân hóa',
  render() {
    const s = Store.state;
    const alerts = UI.activeAlerts();
    const prio = AI.debtPriority().slice(0, 4);
    const c = Sel.cycle(), byCat = Sel.spendByCat(c.start, c.end), lim = s.budget.categoryLimits;
    const worstCat = Object.entries(lim).map(([k, L]) => ({ k, over: L ? (byCat[k] || 0) - L * c.progress : 0 })).sort((a, b) => b.over - a.over)[0];
    const tipCat = worstCat && worstCat.over > 0 && AI.TIPS[worstCat.k] ? worstCat.k : 'food';
    const quickQ = ['Tôi còn bao nhiêu tiền?', 'Tháng này tôi tiêu gì nhiều nhất?', 'Nên trả khoản nợ nào trước?', 'Mẹo tiết kiệm tiền ăn', 'Có nên mua giày 850k trả góp không?', 'Đánh giá sức khỏe tài chính'];

    if (!s.chat.length) {
      s.chat.push({ role: 'bot', text: `Chào ${s.settings.name}! 👋 Mình đã xem qua tình hình chu kỳ này của bạn.\n\n• Số dư ví: **${U.vnd(Sel.balance())}**\n• Điểm sức khỏe tài chính: **${AI.healthScore().score}/100**\n• Cảnh báo cần chú ý: **${alerts.length} mục**\n\nBạn cần mình tư vấn điều gì hôm nay?` });
      Store.save();
    }

    return `
    <div class="grid g-main">
      <div class="card chat">
        <div class="card-head" style="margin-bottom:8px">
          <div><h3>🤖 Trợ lý SmartWallet</h3><div class="card-sub">Hỏi bằng tiếng Việt tự nhiên hoặc gõ luôn khoản chi để ghi nhanh</div></div>
          <button class="btn btn-sm btn-ghost" id="clearChat">Xóa hội thoại</button>
        </div>
        <div class="chat-log" id="chatLog">${s.chat.map((m, idx) => this.msgHtml(m, idx)).join('')}</div>
        <div class="chips" style="padding:6px 0">${quickQ.map((q) => `<span class="chip click" data-q="${U.esc(q)}">${U.esc(q)}</span>`).join('')}</div>
        <form class="chat-input" id="chatForm">
          <input class="input" id="chatText" placeholder="Hỏi cố vấn AI, VD: Nên trả khoản nợ nào trước?" autocomplete="off" />
          <button class="btn btn-primary">Gửi</button>
        </form>
      </div>

      <div>
        <div class="card">
          <div class="card-head"><h3>🚨 Cảnh báo bất thường (${alerts.length})</h3>${s.dismissed.length ? '<button class="btn btn-sm btn-ghost" id="restoreAlerts">Hiện lại</button>' : ''}</div>
          ${alerts.length ? alerts.map((a) => UI.alert(a, true)).join('') : UI.empty('🎉', 'Không phát hiện bất thường nào!')}
        </div>

        <div class="card mt">
          <div class="card-head"><h3>📋 Thứ tự ưu tiên trả nợ</h3><a class="small" href="#/debts">Sổ nợ →</a></div>
          <div class="list">${prio.length ? prio.map((d, i) => `<div class="row">
            <div class="row-icon" style="width:32px;height:32px;background:var(--primary-soft);color:var(--primary);font-weight:800;font-size:14px">${i + 1}</div>
            <div class="row-main"><div class="row-title">${U.esc(d.name)}</div><div class="row-sub">${U.fmtDate(d.dueDate)} • ${d.reason}</div></div>
            <div class="row-amt">${U.vnd(d.amount)}</div>
          </div>`).join('') : UI.empty('✅', 'Không có khoản nợ nào')}</div>
        </div>

        <div class="card mt">
          <div class="card-head"><h3>💡 Gợi ý thực tế (${CATEGORIES[tipCat]?.name || 'Chi tiêu'})</h3></div>
          <div class="list">${(AI.TIPS[tipCat] || AI.TIPS.general).slice(0, 3).map((t) => `<div class="row"><div class="small">• ${U.esc(t)}</div></div>`).join('')}</div>
        </div>
      </div>
    </div>`;
  },
  msgHtml(m, idx) {
    let extra = '';
    if (m.action) extra += `<div class="act"><a class="btn btn-sm btn-primary" href="${m.action.href}">${U.esc(m.action.label)} →</a></div>`;
    if (m.record && !m.recorded) extra += `<div class="act"><button class="btn btn-sm btn-primary" data-rec="${idx}">💾 Lưu giao dịch này</button></div>`;
    if (m.recorded) extra += `<div class="act"><span class="chip success">✓ Đã lưu giao dịch</span></div>`;
    return `<div class="msg ${m.role}">${UI.md(m.text)}${extra}</div>`;
  },
  mount(root) {
    const log = U.$('#chatLog');
    log.scrollTop = log.scrollHeight;
    const send = (text) => {
      text = text.trim();
      if (!text) return;
      Store.state.chat.push({ role: 'user', text });
      Store.save();
      log.insertAdjacentHTML('beforeend', this.msgHtml({ role: 'user', text }));
      const typing = document.createElement('div');
      typing.className = 'msg bot typing'; typing.innerHTML = '<span></span><span></span><span></span>';
      log.appendChild(typing); log.scrollTop = log.scrollHeight;
      setTimeout(() => {
        typing.remove();
        const ans = AI.advise(text);
        const msg = { role: 'bot', ...ans };
        Store.state.chat.push(msg);
        Store.save();
        log.insertAdjacentHTML('beforeend', this.msgHtml(msg, Store.state.chat.length - 1));
        this.bindRecordBtns(log);
        log.scrollTop = log.scrollHeight;
      }, 320);
    };
    U.$('#chatForm').onsubmit = (e) => { e.preventDefault(); const inp = U.$('#chatText'); send(inp.value); inp.value = ''; };
    U.$$('[data-q]', root).forEach((c) => c.onclick = () => send(c.dataset.q));
    U.$('#clearChat').onclick = () => { Store.state.chat = []; Store.save(); App.render(); };
    if (U.$('#restoreAlerts')) U.$('#restoreAlerts').onclick = () => { Store.state.dismissed = []; Store.save(); App.render(); };
    U.$$('[data-dismiss]', root).forEach((b) => b.onclick = () => { Store.state.dismissed.push(b.dataset.dismiss); Store.save(); App.render(); });
    this.bindRecordBtns(log);
  },
  bindRecordBtns(log) {
    U.$$('[data-rec]', log).forEach((b) => b.onclick = () => {
      const m = Store.state.chat[+b.dataset.rec];
      if (!m || m.recorded) return;
      m.record.forEach((p) => Store.addTx({ type: p.type, amount: p.amount, category: p.category, note: p.note, date: p.date, source: 'nlp' }));
      m.recorded = true; Store.save(); App.toast('✅ Đã lưu giao dịch từ cố vấn AI'); App.render();
    });
  },
};

/* ===================== HŨ TIẾT KIỆM MỤC TIÊU (P1) ===================== */
Views.goals = {
  title: 'Hũ tiết kiệm mục tiêu',
  sub: () => 'Đặt mục tiêu & tự động tính số tiền cần trích mỗi tuần/tháng',
  render() {
    const gs = Store.state.goals;
    const totalSaved = U.sum(gs, (g) => g.saved);
    const totalTarget = U.sum(gs, (g) => g.target);
    const totalWeek = U.sum(gs, (g) => AI.goalPlan(g).perWeek);
    const totalMonth = U.sum(gs, (g) => AI.goalPlan(g).perMonth);
    const pctInc = totalMonth / Math.max(1, Sel.monthlyIncome());

    return `
    <div class="grid g-4">
      <div class="card stat hero"><div class="stat-icon">🐷</div><div class="stat-label">Tổng đã tích lũy</div><div class="stat-value">${U.vnd(totalSaved)}</div><div class="small muted">${totalTarget ? U.pct(totalSaved / totalTarget) : '0%'} tổng mục tiêu (${U.short(totalTarget)})</div></div>
      <div class="card stat"><div class="stat-icon">📆</div><div class="stat-label">Cần trích mỗi tuần</div><div class="stat-value">${U.vnd(totalWeek)}</div><div class="small muted">Để kịp mọi hạn chót</div></div>
      <div class="card stat"><div class="stat-icon">🗓️</div><div class="stat-label">Cần trích mỗi tháng</div><div class="stat-value">${U.vnd(totalMonth)}</div><div class="small muted ${pctInc > 0.35 ? 'neg' : ''}">${U.pct(pctInc)} thu nhập tháng</div></div>
      <div class="card stat" style="display:flex;flex-direction:column;justify-content:center;align-items:center;gap:8px">
        <button class="btn btn-primary" id="addGoalBtn" style="width:100%">＋ Tạo hũ mục tiêu mới</button>
        <div class="tiny muted">Laptop, học phí, quỹ khẩn cấp…</div>
      </div>
    </div>

    <div class="grid g-3 mt">
      ${gs.length ? gs.map((g) => {
        const p = AI.goalPlan(g);
        const ratio = g.target ? U.clamp(g.saved / g.target, 0, 1) : 1;
        return `<div class="card goal">
          <div class="goal-top">
            <div class="jar"><span style="height:${ratio * 100}%;background:${g.color || 'var(--primary)'}"></span></div>
            <div style="flex:1;min-width:0">
              <div class="card-head" style="margin-bottom:4px">
                <h3>${g.icon || '🎯'} ${U.esc(g.name)}</h3>
                <div style="display:flex;gap:2px"><button class="btn btn-sm btn-ghost" data-edit-g="${g.id}">✏️</button><button class="btn btn-sm btn-ghost btn-danger" data-del-g="${g.id}">🗑️</button></div>
              </div>
              <div class="chips">${g.emergency ? '<span class="chip success">Quỹ khẩn cấp</span>' : ''}<span class="chip">Hạn ${U.fmtDateFull(g.deadline)} (${p.days} ngày)</span></div>
            </div>
          </div>
          <div class="goal-amt"><span class="s" style="color:${g.color || 'var(--primary)'}">${U.vnd(g.saved)}</span><span class="muted small">/ ${U.vnd(g.target)} (${U.pct(ratio)})</span></div>
          ${UI.progress(ratio, g.color || 'var(--primary)')}
          <div class="goal-plan">
            <div><div class="tiny muted">Cần trích / tuần</div><div class="v">${p.done ? '🎉 Đạt!' : U.vnd(p.perWeek)}</div></div>
            <div><div class="tiny muted">Cần trích / tháng</div><div class="v">${p.done ? 'Hoàn thành' : `${U.vnd(p.perMonth)} (${U.pct(p.pctIncome)})`}</div></div>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary btn-sm" style="width:100%" data-dep-g="${g.id}" ${p.done ? 'disabled' : ''}>＋ Nạp tiền vào hũ</button>
          </div>
        </div>`;
      }).join('') : `<div class="card span-2">${UI.empty('🐷', 'Bạn chưa có hũ tiết kiệm nào. Hãy tạo mục tiêu đầu tiên!')}</div>`}
    </div>`;
  },
  mount(root) {
    U.$('#addGoalBtn').onclick = () => this.openModal();
    U.$$('[data-edit-g]', root).forEach((b) => b.onclick = () => { const g = Store.state.goals.find((x) => x.id === b.dataset.editG); if (g) this.openModal(g); });
    U.$$('[data-del-g]', root).forEach((b) => b.onclick = () => { if (!confirm('Xóa hũ tiết kiệm này?')) return; Store.state.goals = Store.state.goals.filter((x) => x.id !== b.dataset.delG); Store.save(); App.toast('🗑️ Đã xóa hũ tiết kiệm'); App.render(); });
    U.$$('[data-dep-g]', root).forEach((b) => b.onclick = () => this.depositModal(b.dataset.depG));
  },
  depositModal(id) {
    const g = Store.state.goals.find((x) => x.id === id);
    if (!g) return;
    const p = AI.goalPlan(g);
    App.openModal(`Nạp tiền vào "${g.name}"`, `
      <form id="depForm">
        <div class="alert info"><div class="alert-icon">💡</div><div class="small">Còn thiếu <b>${U.vnd(p.left)}</b>. Mức trích đề xuất: <b>${U.vnd(p.perWeek)}/tuần</b>. Số dư ví hiện tại: <b>${U.vnd(Sel.balance())}</b>.</div></div>
        <div class="form-grid mt">
          <div class="field full"><label>Số tiền nạp (₫)</label><input class="input" name="amount" type="number" step="10000" min="1000" required value="${Math.min(p.perWeek || 100000, p.left)}" /></div>
          <div class="field full"><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500;color:var(--text)"><input type="checkbox" name="deduct" checked /> Trừ trực tiếp từ số dư ví (ghi giao dịch Tiết kiệm)</label></div>
        </div>
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">🐷 Xác nhận nạp</button></div>
      </form>`);
    U.$('#depForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const amt = Math.round(+fd.get('amount') || 0);
      if (!amt) return;
      g.saved += amt;
      let txId = null;
      if (fd.get('deduct')) txId = Store.addTx({ type: 'saving', category: 'saving', amount: amt, note: `Trích vào hũ ${g.name}`, date: U.todayISO(), source: 'goal' }).id;
      else Store.save();
      App.closeModal();
      App.toast(`🎉 Đã nạp ${U.vnd(amt)} vào "${g.name}"`, () => { g.saved = Math.max(0, g.saved - amt); if (txId) Store.deleteTx(txId); else Store.save(); App.render(); });
      App.render();
    };
  },
  openModal(goal = null) {
    const g = goal || { name: '', icon: '🎯', target: 5000000, saved: 0, deadline: U.iso(U.addMonths(U.today(), 6)), color: '#6366f1', emergency: false };
    const icons = ['💻', '🎓', '🛟', '📱', '✈️', '🛵', '📚', '🎯', '💍', '🎸'];
    const colors = ['#6366f1', '#22c55e', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6'];
    App.openModal(goal ? 'Sửa hũ tiết kiệm' : 'Tạo hũ tiết kiệm mới', `
      <form id="goalForm">
        <div class="form-grid">
          <div class="field full"><label>Tên mục tiêu</label><input class="input" name="name" required placeholder="VD: Mua laptop mới, Đóng học phí kỳ sau…" value="${U.esc(g.name)}" /></div>
          <div class="field"><label>Số tiền mục tiêu (₫)</label><input class="input" name="target" type="number" step="50000" min="10000" required value="${g.target}" /></div>
          <div class="field"><label>Đã có sẵn (₫)</label><input class="input" name="saved" type="number" step="10000" min="0" value="${g.saved}" /></div>
          <div class="field"><label>Hạn đạt mục tiêu</label><input class="input" name="deadline" type="date" required value="${g.deadline}" /></div>
          <div class="field"><label>Biểu tượng</label><select class="input" name="icon">${icons.map((i) => `<option value="${i}" ${g.icon === i ? 'selected' : ''}>${i}</option>`).join('')}</select></div>
          <div class="field"><label>Màu hũ</label><select class="input" name="color">${colors.map((c) => `<option value="${c}" ${g.color === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
          <div class="field" style="justify-content:flex-end"><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500;color:var(--text)"><input type="checkbox" name="emergency" ${g.emergency ? 'checked' : ''} /> Tính vào Quỹ khẩn cấp</label></div>
        </div>
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">💾 Lưu mục tiêu</button></div>
      </form>`);
    U.$('#goalForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const obj = { id: goal ? goal.id : U.uid(), name: fd.get('name').trim(), icon: fd.get('icon'), target: Math.round(+fd.get('target') || 0), saved: Math.round(+fd.get('saved') || 0), deadline: fd.get('deadline'), color: fd.get('color'), emergency: !!fd.get('emergency') };
      if (goal) Object.assign(goal, obj); else Store.state.goals.push(obj);
      Store.save(); App.closeModal(); App.toast('✅ Đã lưu hũ tiết kiệm'); App.render();
    };
  },
};

/* ===================== KHO LƯU TRỮ (BACKEND & VAULT) ===================== */
Views.vault = {
  title: 'Kho lưu trữ',
  sub: () => 'Cơ sở dữ liệu SQLite, kho chứng từ/hóa đơn ảnh & bản sao lưu trên máy chủ',
  fmtBytes(b) {
    if (!b) return '0 B';
    if (b >= 1048576) return (b / 1048576).toFixed(2) + ' MB';
    if (b >= 1024) return (b / 1024).toFixed(1) + ' KB';
    return b + ' B';
  },
  render() {
    if (!window.API || !API.isOnline()) {
      return `<div class="card">
        <div class="alert warn">
          <div class="alert-icon">🔌</div>
          <div>
            <div class="alert-title">Chưa kết nối với Backend Server</div>
            <div class="alert-text">Hiện ứng dụng đang chạy ở chế độ Offline (LocalStorage). Hãy khởi động server bằng lệnh <code>python backend/app.py</code> và mở <code>http://127.0.0.1:5000</code> để sử dụng SQLite & Kho lưu trữ hóa đơn / bản sao lưu.</div>
          </div>
        </div>
        <div class="form-actions"><button class="btn btn-primary" id="retryBackend">🔄 Thử kết nối lại</button></div>
      </div>`;
    }
    return `
    <div class="grid g-4" id="vaultStats">
      <div class="card stat hero"><div class="stat-icon">🗄️</div><div class="stat-label">Cơ sở dữ liệu</div><div class="stat-value">SQLite</div><div class="small muted">Đang tải thông số…</div></div>
      <div class="card stat"><div class="stat-icon">🧾</div><div class="stat-label">Ảnh hóa đơn lưu trữ</div><div class="stat-value">—</div><div class="small muted">Đang tải…</div></div>
      <div class="card stat"><div class="stat-icon">📦</div><div class="stat-label">Bản sao lưu Server</div><div class="stat-value">—</div><div class="small muted">Đang tải…</div></div>
      <div class="card stat"><div class="stat-icon">💾</div><div class="stat-label">Tổng dung lượng kho</div><div class="stat-value">—</div><div class="small muted">Đang tải…</div></div>
    </div>

    <div class="grid g-main mt">
      <div class="card">
        <div class="card-head">
          <div><h3>🖼️ Kho hóa đơn & chứng từ ảnh</h3><div class="card-sub">Ảnh chụp hóa đơn, chuyển khoản ngân hàng & đơn TMĐT được lưu bền vững trên server</div></div>
          <label class="btn btn-primary btn-sm" style="cursor:pointer">⬆️ Tải ảnh hóa đơn lên<input type="file" accept="image/*" id="vaultUpload" hidden /></label>
        </div>
        <div id="vaultReceipts" class="vault-grid"><div class="muted small">Đang tải danh sách hóa đơn…</div></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>📸 Bản sao lưu trên Server</h3><div class="card-sub">Snapshot toàn bộ dữ liệu tài chính lưu tại <code>backend/storage/backups/</code></div></div>
        </div>
        <form id="backupForm" style="display:flex;gap:8px;margin-bottom:14px">
          <input class="input" id="bkLabel" placeholder="Nhãn sao lưu (VD: Cuối tháng 12)…" />
          <button class="btn btn-primary">📸 Sao lưu</button>
        </form>
        <div id="vaultBackups" class="list"><div class="muted small">Đang tải…</div></div>
      </div>
    </div>`;
  },
  mount(root) {
    if (!window.API || !API.isOnline()) {
      const btn = U.$('#retryBackend', root);
      if (btn) btn.onclick = async () => { await Store.loadAsync(); App.render(); };
      return;
    }
    this.loadAll();

    U.$('#vaultUpload', root).onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        await API.uploadReceipt(file);
        App.toast(`✅ Đã lưu "${file.name}" vào Kho hóa đơn`);
        this.loadAll();
      } catch (err) {
        App.toast('⚠️ Tải lên thất bại: ' + err.message);
      }
      e.target.value = '';
    };

    U.$('#backupForm', root).onsubmit = async (e) => {
      e.preventDefault();
      const inp = U.$('#bkLabel', root);
      try {
        await API.flushSave();
        const meta = await API.createBackup(inp.value.trim() || 'Sao lưu thủ công');
        inp.value = '';
        App.toast(`📸 Đã tạo bản sao lưu "${meta.label}"`);
        this.loadAll();
      } catch (err) {
        App.toast('⚠️ Sao lưu lỗi: ' + err.message);
      }
    };
  },
  async loadAll() {
    try {
      const [stats, rcpts, bks] = await Promise.all([API.getStorageStats(), API.listReceipts(), API.listBackups()]);
      const stEl = U.$('#vaultStats');
      if (stEl) {
        stEl.innerHTML = `
          <div class="card stat hero"><div class="stat-icon">🗄️</div><div class="stat-label">Cơ sở dữ liệu</div><div class="stat-value">${U.esc(stats.engine)}</div><div class="small muted">${stats.counts.transactions} GD • ${stats.counts.debts} nợ • ${stats.counts.goals} hũ</div></div>
          <div class="card stat"><div class="stat-icon">🖼️</div><div class="stat-label">Ảnh hóa đơn lưu trữ</div><div class="stat-value">${stats.counts.receipts} ảnh</div><div class="small muted">${this.fmtBytes(stats.uploadsSizeBytes)} trên đĩa</div></div>
          <div class="card stat"><div class="stat-icon">📦</div><div class="stat-label">Bản sao lưu Server</div><div class="stat-value">${stats.counts.backups} bản</div><div class="small muted">${this.fmtBytes(stats.backupsSizeBytes)} JSON snapshots</div></div>
          <div class="card stat"><div class="stat-icon">💾</div><div class="stat-label">Tổng dung lượng kho</div><div class="stat-value">${this.fmtBytes(stats.totalSizeBytes)}</div><div class="small muted">${stats.ephemeral ? 'Vercel /tmp (tạm thời) • ' : ''}DB: ${this.fmtBytes(stats.dbSizeBytes)}</div></div>`;
      }

      const rEl = U.$('#vaultReceipts');
      if (rEl) {
        rEl.innerHTML = rcpts.items.length ? rcpts.items.map((r) => `<div class="rcpt-card">
          <div class="rcpt-thumb" data-view-receipt="${U.esc(r.id)}"><img src="${API.receiptFileUrl(r.id)}" alt="${U.esc(r.originalName)}" loading="lazy" /></div>
          <div class="rcpt-info">
            <div class="row-title" title="${U.esc(r.originalName)}">${U.esc(r.txNote || r.originalName)}</div>
            <div class="tiny muted">${r.txAmount ? `<b style="color:var(--text)">${U.vnd(r.txAmount)}</b> • ` : ''}${this.fmtBytes(r.sizeBytes)} • ${(r.createdAt || '').slice(0, 10)}</div>
            <div class="chips mt-sm">
              <button class="btn btn-sm" data-view-receipt="${U.esc(r.id)}">🔍 Xem</button>
              <a class="btn btn-sm" href="${API.receiptFileUrl(r.id)}" download="${U.esc(r.originalName)}">⬇️</a>
              <button class="btn btn-sm btn-danger" data-del-rcpt="${U.esc(r.id)}">🗑️</button>
            </div>
          </div>
        </div>`).join('') : `<div style="grid-column:1/-1">${UI.empty('🖼️', 'Chưa có hóa đơn nào trong kho. Tải ảnh lên tại đây hoặc quét ở mục Nhập chi tiêu (OCR)!')}</div>`;

        U.$$('[data-del-rcpt]', rEl).forEach((b) => b.onclick = async () => {
          if (!confirm('Xóa vĩnh viễn ảnh hóa đơn này khỏi kho lưu trữ?')) return;
          try {
            await API.deleteReceipt(b.dataset.delRcpt);
            Store.state.transactions.forEach((t) => { if (t.receiptId === b.dataset.delRcpt) t.receiptId = null; });
            Store.save(true);
            App.toast('🗑️ Đã xóa ảnh hóa đơn');
            this.loadAll();
          } catch (err) { App.toast('⚠️ Lỗi: ' + err.message); }
        });
      }

      const bEl = U.$('#vaultBackups');
      if (bEl) {
        bEl.innerHTML = bks.items.length ? bks.items.map((bk) => `<div class="row">
          <div class="row-icon" style="width:36px;height:36px;background:var(--primary-soft);font-size:16px">📦</div>
          <div class="row-main">
            <div class="row-title">${U.esc(bk.label)}</div>
            <div class="row-sub">${(bk.createdAt || '').replace('T', ' ')} • ${this.fmtBytes(bk.sizeBytes)} • ${bk.stats?.transactions ?? 0} GD</div>
          </div>
          <div style="display:flex;gap:4px">
            <button class="btn btn-sm btn-primary" data-restore-bk="${U.esc(bk.name)}" title="Khôi phục">↩️</button>
            <a class="btn btn-sm" href="${API.backupDownloadUrl(bk.name)}" title="Tải về">⬇️</a>
            <button class="btn btn-sm btn-ghost btn-danger" data-del-bk="${U.esc(bk.name)}" title="Xóa">🗑️</button>
          </div>
        </div>`).join('') : UI.empty('📦', 'Chưa có bản sao lưu nào trên server');

        U.$$('[data-restore-bk]', bEl).forEach((b) => b.onclick = async () => {
          if (!confirm(`Khôi phục toàn bộ dữ liệu từ bản sao lưu "${b.dataset.restoreBk}"?`)) return;
          try {
            const restored = await API.restoreBackup(b.dataset.restoreBk);
            Store.state = restored;
            Store.save(true);
            App.toast('✅ Đã khôi phục dữ liệu từ bản sao lưu server');
            App.render();
          } catch (err) { App.toast('⚠️ Khôi phục lỗi: ' + err.message); }
        });
        U.$$('[data-del-bk]', bEl).forEach((b) => b.onclick = async () => {
          if (!confirm('Xóa bản sao lưu này khỏi server?')) return;
          try { await API.deleteBackup(b.dataset.delBk); App.toast('🗑️ Đã xóa bản sao lưu'); this.loadAll(); }
          catch (err) { App.toast('⚠️ Lỗi: ' + err.message); }
        });
      }
    } catch (err) {
      App.toast('⚠️ Không thể tải Kho lưu trữ: ' + err.message);
    }
  },
};

/* ===================== CÀI ĐẶT (P2) ===================== */
Views.settings = {
  title: 'Cài đặt',
  sub: () => 'Hồ sơ, nguồn thu nhập định kỳ, chu kỳ ngân sách & sao lưu dữ liệu',
  render() {
    const s = Store.state.settings;
    return `
    <div class="grid g-2">
      <div class="card">
        <div class="card-head"><h3>👤 Hồ sơ & Chu kỳ</h3></div>
        <form id="setForm">
          <div class="form-grid">
            <div class="field"><label>Tên hiển thị</label><input class="input" name="name" value="${U.esc(s.name)}" /></div>
            <div class="field"><label>Số dư khởi tạo (₫)</label><input class="input" name="initialBalance" type="number" step="10000" value="${s.initialBalance}" /></div>
            <div class="field"><label>Ngày bắt đầu chu kỳ tháng</label><input class="input" name="cycleStartDay" type="number" min="1" max="28" value="${s.cycleStartDay || 1}" /></div>
            <div class="field"><label>Nhắc trước hạn nợ (ngày)</label><input class="input" name="remindDays" type="number" min="1" max="14" value="${s.remindDays ?? 3}" /></div>
          </div>
          <div class="form-actions"><button class="btn btn-primary">💾 Lưu cài đặt</button></div>
        </form>
      </div>

      <div class="card">
        <div class="card-head"><h3>💰 Nguồn thu nhập / Trợ cấp định kỳ</h3><button class="btn btn-sm btn-primary" id="addIncBtn">＋ Thêm</button></div>
        <div class="list" id="incList">
          ${s.incomes.length ? s.incomes.map((inc) => `<div class="row">
            ${UI.catIcon(inc.category, 36)}
            <div class="row-main"><div class="row-title">${U.esc(inc.name)}</div><div class="row-sub">Ngày ${inc.day} hàng tháng • ${catInfo(inc.category).name}</div></div>
            <div class="row-amt pos">${U.vnd(inc.amount)}</div>
            <button class="btn btn-sm btn-ghost btn-danger" data-del-inc="${inc.id}">🗑️</button>
          </div>`).join('') : UI.empty('💰', 'Chưa có nguồn thu nhập định kỳ')}
        </div>
        <div class="kv mt"><span>Tổng thu nhập dự kiến / tháng</span><b class="pos">${U.vnd(Sel.monthlyIncome())}</b></div>
      </div>

      <div class="card span-2">
        <div class="card-head"><h3>💾 Quản lý dữ liệu (LocalStorage)</h3></div>
        <div class="chips">
          <button class="btn" id="btnExport">⬇️ Xuất sao lưu JSON</button>
          <label class="btn" style="cursor:pointer">⬆️ Nhập từ JSON<input type="file" accept=".json" id="btnImport" hidden /></label>
          <button class="btn" id="btnResetDemo">🔄 Khôi phục dữ liệu mẫu (75 ngày)</button>
          <button class="btn btn-danger" id="btnResetEmpty">🗑️ Xóa sạch bắt đầu mới</button>
        </div>
        <p class="small muted mt-sm">Mọi dữ liệu được lưu cục bộ trên trình duyệt của bạn, không gửi ra máy chủ bên ngoài.</p>
      </div>
    </div>`;
  },
  mount(root) {
    U.$('#setForm').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      Object.assign(Store.state.settings, { name: fd.get('name').trim() || 'Bạn', initialBalance: Math.round(+fd.get('initialBalance') || 0), cycleStartDay: U.clamp(+fd.get('cycleStartDay') || 1, 1, 28), remindDays: U.clamp(+fd.get('remindDays') || 3, 1, 14) });
      Store.save(); App.toast('✅ Đã lưu cài đặt'); App.render();
    };
    U.$('#addIncBtn').onclick = () => {
      App.openModal('Thêm nguồn thu nhập định kỳ', `
        <form id="incForm">
          <div class="form-grid">
            <div class="field full"><label>Tên nguồn thu</label><input class="input" name="name" required placeholder="VD: Bố mẹ gửi tiền, Lương làm thêm…" /></div>
            <div class="field"><label>Số tiền (₫)</label><input class="input" name="amount" type="number" step="50000" min="10000" required /></div>
            <div class="field"><label>Ngày nhận trong tháng</label><input class="input" name="day" type="number" min="1" max="28" value="15" required /></div>
            <div class="field full"><label>Danh mục</label><select class="input" name="category">${UI.catOptions('allowance', 'income')}</select></div>
          </div>
          <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">💾 Lưu</button></div>
        </form>`);
      U.$('#incForm').onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        Store.state.settings.incomes.push({ id: U.uid(), name: fd.get('name').trim(), amount: Math.round(+fd.get('amount') || 0), day: U.clamp(+fd.get('day') || 1, 1, 28), category: fd.get('category') });
        Store.save(); App.closeModal(); App.toast('✅ Đã thêm nguồn thu nhập'); App.render();
      };
    };
    U.$$('[data-del-inc]', root).forEach((b) => b.onclick = () => {
      Store.state.settings.incomes = Store.state.settings.incomes.filter((i) => i.id !== b.dataset.delInc);
      Store.save(); App.toast('🗑️ Đã xóa nguồn thu'); App.render();
    });
    U.$('#btnExport').onclick = () => App.download(`smartwallet-backup-${U.todayISO()}.json`, JSON.stringify(Store.state, null, 2), 'application/json');
    U.$('#btnImport').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => { try { const obj = JSON.parse(r.result); if (!obj.transactions || !obj.settings) throw new Error('Sai định dạng'); Store.state = obj; Store.save(); App.toast('✅ Đã khôi phục dữ liệu'); App.render(); } catch (err) { App.toast('⚠️ File không hợp lệ: ' + err.message); } };
      r.readAsText(f);
    };
    U.$('#btnResetDemo').onclick = async () => { if (confirm('Khôi phục toàn bộ dữ liệu mẫu 75 ngày?')) { await Store.reset(false); App.toast('🔄 Đã khôi phục dữ liệu mẫu'); App.render(); } };
    U.$('#btnResetEmpty').onclick = async () => { if (confirm('Xóa toàn bộ dữ liệu hiện tại để bắt đầu mới?')) { await Store.reset(true); App.toast('🗑️ Đã đặt lại trống'); App.render(); } };
  },
};
