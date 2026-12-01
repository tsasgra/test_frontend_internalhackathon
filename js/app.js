/* ==========================================================
   app.js – Windows Desktop OLED Sidebar Router & App Shell
   ========================================================== */
const App = (() => {
  const SIDE_SECTIONS = [
    {
      title: 'Sổ thu chi',
      items: [
        { route: 'input',      label: 'Nhập vào',          icon: 'pencil',   color: '#f97316' },
        { route: 'calendar',   label: 'Lịch giao dịch',    icon: 'calendar', color: '#38bdf8' },
        { route: 'report',     label: 'Báo cáo',           icon: 'pie',      color: '#ec4899' },
        { route: 'budget',     label: 'Ngân sách',         icon: 'wallet',   color: '#22c55e' },
        { route: 'categories', label: 'Quản lý danh mục',  icon: 'tag',      color: '#eab308' },
      ],
    },
    {
      title: 'AI & Kiểm soát BNPL',
      items: [
        { route: 'ai-input', label: 'Nhập nhanh AI',      icon: 'sparkle', color: '#38bdf8' },
        { route: 'ocr',      label: 'Quét hóa đơn OCR',   icon: 'scan',    color: '#a78bfa' },
        { route: 'check',    label: 'Kiểm tra trước mua', icon: 'shield',  color: '#f97316' },
        { route: 'debts',    label: 'Nợ & Định kỳ',       icon: 'debt',    color: '#f87171', badge: 'debt' },
        { route: 'forecast', label: 'Dự báo dòng tiền',   icon: 'trend',   color: '#34d399' },
        { route: 'advisor',  label: 'Cố vấn AI',          icon: 'bot',     color: '#60a5fa', badge: 'alert' },
        { route: 'goals',    label: 'Hũ tiết kiệm',       icon: 'saving',  color: '#ec4899' },
      ],
    },
    {
      title: 'Hệ thống',
      items: [
        { route: 'vault',    label: 'Kho lưu trữ', icon: 'vault', color: '#38bdf8' },
        { route: 'settings', label: 'Cài đặt',     icon: 'gear',  color: '#94a3b8' },
      ],
    },
  ];

  const DOCK_ITEMS = [
    { route: 'input',    label: 'Nhập vào', icon: 'pencil' },
    { route: 'calendar', label: 'Lịch',     icon: 'calendar' },
    { route: 'report',   label: 'Báo cáo',  icon: 'pie' },
    { route: 'budget',   label: 'Ngân sách', icon: 'wallet' },
    { route: 'more',     label: 'Khác',     icon: 'more' },
  ];

  const ALIASES = { dashboard: 'report', add: 'input', transactions: 'calendar' };

  function parseHash() {
    const raw = (location.hash || '#/input').replace(/^#\/?/, '');
    const [rawPath, qs] = raw.split('?');
    const mapped = ALIASES[rawPath] || rawPath;
    const route = Views[mapped] ? mapped : 'input';
    const params = {};
    if (qs) new URLSearchParams(qs).forEach((v, k) => { params[k] = v; });
    return { route, params };
  }

  function renderNav(activeRoute, activeDock) {
    const today = U.today();
    const remind = Store.state.settings.remindDays ?? 3;
    const debtCount = Store.state.debts.filter((d) => !d.paid && d.direction === 'owe' && U.diffDays(d.dueDate, today) <= remind).length;
    const alertCount = UI.activeAlerts().length;

    U.$('#sidenav').innerHTML = SIDE_SECTIONS.map((sec) => `
      <div class="nav-sec">${sec.title}</div>
      ${sec.items.map((it) => {
        const b = it.badge === 'debt' && debtCount ? `<span class="nav-badge">${debtCount}</span>` : it.badge === 'alert' && alertCount ? `<span class="nav-badge warn">${alertCount}</span>` : '';
        return `<a href="#/${it.route}" class="${it.route === activeRoute ? 'active' : ''}">${Icons.svg(it.icon, it.color, 18)}<span>${it.label}</span>${b}</a>`;
      }).join('')}
    `).join('');

    DOCK_ITEMS.forEach((item) => {
      const a = U.$(`#nav-${item.route}`);
      if (!a) return;
      a.classList.toggle('active', item.route === activeDock);
      a.innerHTML = `${Icons.svg(item.icon, 'currentColor', 20)}<span>${item.label}</span>`;
    });

    U.$('#sideBalance').textContent = U.vnd(Sel.balance());
    U.$('#syncBadge').textContent = (window.API && API.isOnline()) ? '🟢 SQLite Backend + Kho lưu trữ' : '🟡 Chế độ Offline (Local)';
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
    renderNav(route, view.dockTab || route);

    U.$$('[data-toggle-theme]').forEach((b) => b.onclick = toggleTheme);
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
    setTimeout(() => el.remove(), onUndo ? 5500 : 3200);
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
    const form = U.$('.tx-form', root); if (!form) return;
    const typeEl = form.elements.type, catEl = form.elements.category;
    typeEl.onchange = () => { catEl.innerHTML = typeEl.value === 'saving' ? '<option value="saving">Tiết kiệm</option>' : UI.catOptions(Object.keys(allCategories(typeEl.value))[0], typeEl.value); };
    form.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(form), amount = Math.round(+fd.get('amount') || 0);
      if (!amount) return toast('⚠️ Nhập số tiền hợp lệ');
      onSubmit({ type: fd.get('type'), amount, category: fd.get('category'), note: fd.get('note').trim() || catInfo(fd.get('category')).name, date: fd.get('date') });
    };
  }

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được ' + src)); document.head.appendChild(s); });
  }
  function download(name, content, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function init() {
    await Store.loadAsync();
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
        const tx = Store.state.transactions.find((t) => t.id === editBtn.dataset.editTx); if (!tx) return;
        openModal('Sửa giao dịch', txForm(tx));
        bindTxForm(U.$('#modalBody'), (data) => { Store.updateTx(tx.id, data); closeModal(); toast('✅ Đã cập nhật'); render(); });
        return;
      }
      const delBtn = e.target.closest('[data-del-tx]');
      if (delBtn) {
        const tx = Store.state.transactions.find((t) => t.id === delBtn.dataset.delTx); if (!tx) return;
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
