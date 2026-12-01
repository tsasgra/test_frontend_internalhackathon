/* ==========================================================
   app.js – Router, layout shell, modals, toasts, quick add
   ========================================================== */
const App = (() => {
  const routes = Object.keys(Views);
  let currentRoute = 'dashboard';

  function parseHash() {
    const raw = (location.hash || '#/dashboard').replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const route = Views[path] ? path : 'dashboard';
    const params = {};
    if (qs) new URLSearchParams(qs).forEach((v, k) => { params[k] = v; });
    return { route, params };
  }

  function render() {
    const { route, params } = parseHash();
    currentRoute = route;
    const view = Views[route];
    Charts.destroyAll();
    if (Views.add?.rec) { try { Views.add.rec.stop(); } catch (e) {} }

    // Title & nav active state
    U.$('#pageTitle').textContent = view.title;
    U.$('#pageSub').textContent = typeof view.sub === 'function' ? view.sub() : (view.sub || '');
    U.$$('[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === route));

    // Close mobile sidebar & notif panel
    U.$('#sidebar').classList.remove('open');
    U.$('#notifPanel').hidden = true;

    // Render view
    const host = U.$('#view');
    host.innerHTML = view.render(params);
    if (view.mount) view.mount(host, params);
    updateChrome();
    host.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function updateChrome() {
    U.$('#sideBalance').textContent = U.vnd(Sel.balance());
    const sb = U.$('#syncBadge');
    if (sb) {
      sb.textContent = (window.API && API.isOnline()) ? '🟢 SQLite Backend + Vault' : '🟡 Chế độ Offline (Local)';
    }
    const today = U.today();
    const remind = Store.state.settings.remindDays ?? 3;
    const urgentDebts = Store.state.debts.filter((d) => !d.paid && d.direction === 'owe' && U.diffDays(d.dueDate, today) <= remind).length;
    const alerts = UI.activeAlerts();

    const db = U.$('#debtBadge');
    db.textContent = urgentDebts; db.hidden = !urgentDebts;
    const ab = U.$('#alertBadge');
    ab.textContent = alerts.length; ab.hidden = !alerts.length;
    U.$('#notifDot').hidden = !alerts.length;

    const theme = Store.state.settings.theme || 'light';
    document.documentElement.dataset.theme = theme;
    U.$('#themeBtn').textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  /* ---------------- Notifications panel ---------------- */
  function toggleNotif() {
    const panel = U.$('#notifPanel');
    if (!panel.hidden) { panel.hidden = true; return; }
    const alerts = UI.activeAlerts();
    panel.innerHTML = `<h4><span>🔔 Thông báo (${alerts.length})</span><a class="small" href="#/advisor">Cố vấn AI →</a></h4>
      ${alerts.length ? alerts.slice(0, 6).map((a) => UI.alert(a, true)).join('') : UI.empty('🎉', 'Không có thông báo mới')}`;
    panel.hidden = false;
    U.$$('[data-dismiss]', panel).forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      Store.state.dismissed.push(b.dataset.dismiss);
      Store.save(); updateChrome(); toggleNotif(); toggleNotif();
    });
  }

  /* ---------------- Modal ---------------- */
  function openModal(title, html) {
    U.$('#modalTitle').textContent = title;
    U.$('#modalBody').innerHTML = html;
    U.$('#modal').hidden = false;
    U.$$('[data-close]', U.$('#modal')).forEach((b) => b.onclick = closeModal);
  }
  function closeModal() { U.$('#modal').hidden = true; U.$('#modalBody').innerHTML = ''; }

  /* ---------------- Toast ---------------- */
  function toast(msg, onUndo = null) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${U.esc(msg)}</span>${onUndo ? '<button>Hoàn tác</button>' : ''}`;
    if (onUndo) el.querySelector('button').onclick = () => { onUndo(); el.remove(); };
    U.$('#toasts').appendChild(el);
    setTimeout(() => el.remove(), onUndo ? 6000 : 3500);
  }

  /* ---------------- Reusable Transaction Form ---------------- */
  function txForm(tx = {}) {
    const t = { type: 'expense', amount: '', category: 'food', note: '', date: U.todayISO(), ...tx };
    return `<form class="tx-form">
      <div class="form-grid">
        <div class="field"><label>Loại giao dịch</label>
          <select class="input" name="type">
            <option value="expense" ${t.type === 'expense' ? 'selected' : ''}>💸 Khoản chi</option>
            <option value="income" ${t.type === 'income' ? 'selected' : ''}>💰 Khoản thu</option>
            <option value="saving" ${t.type === 'saving' ? 'selected' : ''}>🐷 Tiết kiệm</option>
          </select>
        </div>
        <div class="field"><label>Số tiền (₫)</label><input class="input" name="amount" type="number" step="1000" min="1000" required placeholder="VD: 35000" value="${t.amount}" /></div>
        <div class="field full"><label>Nội dung / Ghi chú</label><input class="input" name="note" placeholder="VD: Ăn trưa căng tin, Grab đi học…" value="${U.esc(t.note)}" /></div>
        <div class="field"><label>Danh mục <span class="tiny muted" data-ai-hint></span></label>
          <select class="input" name="category">${t.type === 'saving' ? '<option value="saving">🐷 Tiết kiệm</option>' : UI.catOptions(t.category, t.type)}</select>
        </div>
        <div class="field"><label>Ngày</label><input class="input" name="date" type="date" required value="${t.date}" /></div>
      </div>
      <div class="form-actions">${tx.id ? '<button type="button" class="btn" data-close>Hủy</button>' : ''}<button class="btn btn-primary">💾 Lưu giao dịch</button></div>
    </form>`;
  }

  function bindTxForm(root, onSubmit) {
    const form = U.$('.tx-form', root);
    if (!form) return;
    const typeEl = form.elements.type, catEl = form.elements.category, noteEl = form.elements.note, hintEl = U.$('[data-ai-hint]', form);
    let userPicked = false;
    catEl.onchange = () => { userPicked = true; };
    typeEl.onchange = () => {
      if (typeEl.value === 'saving') catEl.innerHTML = '<option value="saving">🐷 Tiết kiệm</option>';
      else catEl.innerHTML = UI.catOptions(AI.categorize(noteEl.value, typeEl.value).category, typeEl.value);
    };
    noteEl.oninput = () => {
      if (userPicked || typeEl.value === 'saving') return;
      const r = AI.categorize(noteEl.value, typeEl.value);
      if (r.matched.length) { catEl.value = r.category; hintEl.textContent = `(AI tự chọn ${Math.round(r.confidence * 100)}%)`; }
      else hintEl.textContent = '';
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const amount = Math.round(+fd.get('amount') || 0);
      if (!amount) return toast('⚠️ Vui lòng nhập số tiền hợp lệ');
      onSubmit({ type: fd.get('type'), amount, category: fd.get('category'), note: fd.get('note').trim() || catInfo(fd.get('category')).name, date: fd.get('date') });
    };
  }

  /* ---------------- Quick Add Modal ---------------- */
  function openQuickAdd() {
    openModal('⚡ Ghi nhanh bằng AI', `
      <div class="field"><label>Gõ câu tự nhiên (VD: "Ăn trưa 35k, trà sữa 40k")</label>
        <div style="display:flex;gap:8px"><input class="input" id="qaInput" placeholder="Vừa ăn phở 40k với bạn…" autofocus /><button class="btn btn-primary" id="qaSave" disabled>Lưu</button></div>
      </div>
      <div id="qaPreview" class="mt-sm"></div>
      <div class="chips mt-sm"><span class="chip click" data-qa="Ăn trưa 35k">🍜 Ăn trưa 35k</span><span class="chip click" data-qa="Đổ xăng 60k">🛵 Đổ xăng 60k</span><span class="chip click" data-qa="Trà sữa 45k">🧋 Trà sữa 45k</span><a class="chip click primary" href="#/add?tab=ocr" data-close>📷 Quét hóa đơn OCR →</a></div>`);
    let items = [];
    const inp = U.$('#qaInput'), btn = U.$('#qaSave'), prev = U.$('#qaPreview');
    const parse = () => {
      items = inp.value.trim() ? AI.parseNatural(inp.value) : [];
      btn.disabled = !items.length;
      prev.innerHTML = items.length ? items.map((p) => `<div class="row" style="padding:6px 0">${UI.catIcon(p.category, 32)}<div class="row-main"><div class="row-title">${U.esc(p.note)}</div><div class="row-sub">${catInfo(p.category).name} • ${U.fmtDate(p.date)} ${UI.confChip(p.confidence)}</div></div><div class="row-amt ${p.type === 'income' ? 'pos' : ''}">${U.vnd(p.amount)}</div></div>`).join('') : '';
    };
    const save = () => {
      if (!items.length) return;
      const ids = items.map((p) => Store.addTx({ type: p.type, amount: p.amount, category: p.category, note: p.note, date: p.date, source: 'nlp' }).id);
      closeModal();
      toast(`✅ Đã ghi ${ids.length} giao dịch`, () => { ids.forEach((id) => Store.deleteTx(id)); render(); });
      render();
    };
    inp.oninput = parse;
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } };
    btn.onclick = save;
    U.$$('[data-qa]', U.$('#modalBody')).forEach((c) => c.onclick = () => { inp.value = c.dataset.qa; parse(); inp.focus(); });
  }

  /* ---------------- Utilities ---------------- */
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được thư viện ' + src));
      document.head.appendChild(s);
    });
  }
  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------------- Init ---------------- */
  async function init() {
    await Store.loadAsync();
    Store.onChange(updateChrome);

    U.$('#menuBtn').onclick = () => U.$('#sidebar').classList.toggle('open');
    U.$('#quickAddBtn').onclick = openQuickAdd;
    U.$('#notifBtn').onclick = (e) => { e.stopPropagation(); toggleNotif(); };
    U.$('#themeBtn').onclick = () => {
      Store.state.settings.theme = Store.state.settings.theme === 'dark' ? 'light' : 'dark';
      Store.save();
      render(); // vẽ lại Chart.js đúng màu theme
    };
    U.$('#modal').onclick = (e) => { if (e.target === U.$('#modal')) closeModal(); };
    document.addEventListener('click', (e) => {
      if (!U.$('#notifPanel').hidden && !e.target.closest('#notifPanel') && !e.target.closest('#notifBtn')) U.$('#notifPanel').hidden = true;
      if (U.$('#sidebar').classList.contains('open') && !e.target.closest('#sidebar') && !e.target.closest('#menuBtn')) U.$('#sidebar').classList.remove('open');

      // Delegated View Receipt in Vault
      const rcptBtn = e.target.closest('[data-view-receipt]');
      if (rcptBtn && window.API && API.isOnline()) {
        const rid = rcptBtn.dataset.viewReceipt;
        openModal('🖼️ Ảnh hóa đơn đã lưu', `<div style="text-align:center"><img src="${API.receiptFileUrl(rid)}" alt="Hóa đơn" style="max-width:100%;max-height:68vh;border-radius:12px;border:1px solid var(--border)" /></div><div class="form-actions"><a class="btn" href="${API.receiptFileUrl(rid)}" download>⬇️ Tải ảnh về</a><button class="btn btn-primary" data-close>Đóng</button></div>`);
        return;
      }

      // Delegated Edit / Delete Transaction
      const editBtn = e.target.closest('[data-edit-tx]');
      if (editBtn) {
        const tx = Store.state.transactions.find((t) => t.id === editBtn.dataset.editTx);
        if (!tx) return;
        openModal('Sửa giao dịch', txForm(tx));
        bindTxForm(U.$('#modalBody'), (data) => { Store.updateTx(tx.id, data); closeModal(); toast('✅ Đã cập nhật giao dịch'); render(); });
      }
      const delBtn = e.target.closest('[data-del-tx]');
      if (delBtn) {
        const tx = Store.state.transactions.find((t) => t.id === delBtn.dataset.delTx);
        if (!tx) return;
        Store.deleteTx(tx.id);
        toast(`🗑️ Đã xóa "${tx.note}"`, () => { Store.state.transactions.push(tx); Store.save(); render(); });
        render();
      }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); U.$('#notifPanel').hidden = true; } });
    window.addEventListener('hashchange', render);
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
  return { render, openModal, closeModal, toast, txForm, bindTxForm, loadScript, download, routes };
})();
