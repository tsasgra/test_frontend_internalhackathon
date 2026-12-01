/* ==========================================================
   app.js – MoneyNote OLED Shell Router, Floating Dock, Modals
   ========================================================== */
const App = (() => {
  const DOCK_ITEMS = [
    { route: 'input',    label: 'Nhập vào', icon: 'pencil' },
    { route: 'calendar', label: 'Lịch',     icon: 'calendar' },
    { route: 'report',   label: 'Báo cáo',  icon: 'pie' },
    { route: 'budget',   label: 'Ngân sách', icon: 'wallet' },
    { route: 'more',     label: 'Khác',     icon: 'more' },
  ];

  // Map legacy routes cleanly so bookmarked links never break
  const ALIASES = {
    dashboard: 'report',
    add: 'input',
    transactions: 'calendar',
  };

  function parseHash() {
    const raw = (location.hash || '#/input').replace(/^#\/?/, '');
    const [rawPath, qs] = raw.split('?');
    const mapped = ALIASES[rawPath] || rawPath;
    const route = Views[mapped] ? mapped : 'input';
    const params = {};
    if (qs) new URLSearchParams(qs).forEach((v, k) => { params[k] = v; });
    return { route, params };
  }

  function renderDock(activeTab) {
    const hasAlerts = UI.activeAlerts().length > 0;
    DOCK_ITEMS.forEach((item) => {
      const a = U.$(`#nav-${item.route}`);
      if (!a) return;
      a.classList.toggle('active', item.route === activeTab);
      a.innerHTML = `${Icons.svg(item.icon, 'currentColor', 20)}<span>${item.label}</span>${item.route === 'more' && hasAlerts ? '<i class="dot"></i>' : ''}`;
    });
  }

  function render() {
    const { route, params } = parseHash();
    const view = Views[route];
    Charts.destroyAll();
    if (Views['ai-input']?.rec) { try { Views['ai-input'].rec.stop(); } catch (e) {} }

    const theme = Store.state.settings.theme || 'dark';
    document.documentElement.dataset.theme = theme;

    U.$('#appbar').innerHTML = typeof view.appbar === 'function' ? view.appbar(params) : '';
    const host = U.$('#view');
    host.innerHTML = view.render(params);
    renderDock(view.dockTab || route);

    U.$$('[data-go-back]').forEach((b) => b.onclick = () => {
      if (history.length > 1) history.back();
      else location.hash = '#/more';
    });

    if (view.mount) view.mount(host, params);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function toggleTheme() {
    Store.state.settings.theme = (Store.state.settings.theme || 'dark') === 'dark' ? 'light' : 'dark';
    Store.save();
    render();
  }

  function openModal(title, html) {
    U.$('#modalTitle').textContent = title;
    U.$('#modalBody').innerHTML = html;
    U.$('#modal').hidden = false;
    U.$$('[data-close]', U.$('#modal')).forEach((b) => b.onclick = closeModal);
  }
  function closeModal() { U.$('#modal').hidden = true; U.$('#modalBody').innerHTML = ''; }

  function toast(msg, onUndo = null) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${U.esc(msg)}</span>${onUndo ? '<button>Hoàn tác</button>' : ''}`;
    if (onUndo) el.querySelector('button').onclick = () => { onUndo(); el.remove(); };
    U.$('#toasts').appendChild(el);
    setTimeout(() => el.remove(), onUndo ? 5500 : 3000);
  }

  function txForm(tx = {}) {
    const t = { type: 'expense', amount: '', category: 'food', note: '', date: U.todayISO(), ...tx };
    return `<form class="tx-form">
      <div class="form-grid">
        <div class="field"><label>Loại</label><select class="input" name="type"><option value="expense" ${t.type === 'expense' ? 'selected' : ''}>Tiền chi</option><option value="income" ${t.type === 'income' ? 'selected' : ''}>Tiền thu</option><option value="saving" ${t.type === 'saving' ? 'selected' : ''}>Tiết kiệm</option></select></div>
        <div class="field"><label>Số tiền (đ)</label><input class="input" name="amount" type="number" step="1000" min="1000" required value="${t.amount}" /></div>
        <div class="field full"><label>Ghi chú</label><input class="input" name="note" value="${U.esc(t.note)}" /></div>
        <div class="field"><label>Danh mục</label><select class="input" name="category">${t.type === 'saving' ? '<option value="saving">Tiết kiệm</option>' : UI.catOptions(t.category, t.type)}</select></div>
        <div class="field"><label>Ngày</label><input class="input" name="date" type="date" required value="${t.date}" /></div>
      </div>
      <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary">💾 Lưu</button></div>
    </form>`;
  }

  function bindTxForm(root, onSubmit) {
    const form = U.$('.tx-form', root);
    if (!form) return;
    const typeEl = form.elements.type, catEl = form.elements.category;
    typeEl.onchange = () => {
      catEl.innerHTML = typeEl.value === 'saving' ? '<option value="saving">Tiết kiệm</option>' : UI.catOptions(Object.keys(allCategories(typeEl.value))[0], typeEl.value);
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const amount = Math.round(+fd.get('amount') || 0);
      if (!amount) return toast('⚠️ Nhập số tiền hợp lệ');
      onSubmit({ type: fd.get('type'), amount, category: fd.get('category'), note: fd.get('note').trim() || catInfo(fd.get('category')).name, date: fd.get('date') });
    };
  }

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được ' + src));
      document.head.appendChild(s);
    });
  }
  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function init() {
    await Store.loadAsync();
    // Ensure dark OLED theme by default for new MoneyNote UI unless user explicitly switched
    if (!Store.state.settings.theme) Store.state.settings.theme = 'dark';

    U.$('#modal').onclick = (e) => { if (e.target === U.$('#modal')) closeModal(); };
    document.addEventListener('click', (e) => {
      const rcptBtn = e.target.closest('[data-view-receipt]');
      if (rcptBtn && window.API && API.isOnline()) {
        const rid = rcptBtn.dataset.viewReceipt;
        openModal('🖼️ Ảnh hóa đơn đã lưu', `<div style="text-align:center"><img src="${API.receiptFileUrl(rid)}" alt="Hóa đơn" style="max-width:100%;max-height:65vh;border-radius:12px" /></div><div class="form-actions"><a class="btn" href="${API.receiptFileUrl(rid)}" download>⬇️ Tải ảnh</a><button class="btn btn-primary" data-close>Đóng</button></div>`);
        return;
      }
      const editBtn = e.target.closest('[data-edit-tx]');
      if (editBtn) {
        const tx = Store.state.transactions.find((t) => t.id === editBtn.dataset.editTx);
        if (!tx) return;
        openModal('Sửa giao dịch', txForm(tx));
        bindTxForm(U.$('#modalBody'), (data) => { Store.updateTx(tx.id, data); closeModal(); toast('✅ Đã cập nhật'); render(); });
        return;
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
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
    window.addEventListener('hashchange', render);
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
  return { render, toggleTheme, openModal, closeModal, toast, loadScript, download };
})();
