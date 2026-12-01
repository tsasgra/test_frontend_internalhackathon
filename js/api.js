/* ==========================================================
   api.js – REST client cho Flask + SQLite Backend & Kho lưu trữ
   Tự động phát hiện server, fallback mượt sang LocalStorage nếu offline
   ========================================================== */
const API = (window.API = (() => {
  let baseUrl = '';
  let online = false;
  let info = null;
  let syncTimer = null;
  let syncing = false;
  let pendingState = null;

  async function probe(url) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1800);
    try {
      const res = await fetch(`${url}/api/health`, { signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) return null;
      const data = await res.json();
      return data?.ok ? data : null;
    } catch (e) {
      clearTimeout(t);
      return null;
    }
  }

  async function init() {
    const candidates = [];
    if (location.protocol.startsWith('http')) candidates.push('');
    if (location.origin !== 'http://127.0.0.1:5000') candidates.push('http://127.0.0.1:5000');

    for (const c of candidates) {
      const res = await probe(c);
      if (res) {
        baseUrl = c;
        online = true;
        info = res.storage || null;
        return true;
      }
    }
    online = false;
    info = null;
    return false;
  }

  async function req(path, opts = {}) {
    const res = await fetch(`${baseUrl}${path}`, opts);
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try { const j = await res.json(); if (j?.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    }
    return res.json();
  }

  const getState = () => req('/api/state');

  function scheduleSave(state) {
    if (!online) return;
    pendingState = JSON.stringify(state);
    clearTimeout(syncTimer);
    syncTimer = setTimeout(flushSave, 180);
  }

  async function flushSave() {
    if (!online || syncing || !pendingState) return;
    const body = pendingState;
    pendingState = null;
    syncing = true;
    try {
      await fetch(`${baseUrl}/api/state`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
    } catch (e) {
      console.warn('Backend sync failed:', e);
    } finally {
      syncing = false;
      if (pendingState) flushSave();
    }
  }

  async function resetState(empty = false) {
    if (!online) return null;
    pendingState = null;
    clearTimeout(syncTimer);
    return req('/api/state/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ empty }),
    });
  }

  async function uploadReceipt(file, { ocrText = '', parsed = null, txId = null } = {}) {
    const fd = new FormData();
    fd.append('file', file);
    if (ocrText) fd.append('ocrText', ocrText);
    if (parsed) fd.append('parsedJson', JSON.stringify(parsed));
    if (txId) fd.append('txId', txId);
    return req('/api/receipts', { method: 'POST', body: fd });
  }

  const patchReceipt = (id, patch) => req(`/api/receipts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const listReceipts = () => req('/api/receipts');
  const deleteReceipt = (id) => req(`/api/receipts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const receiptFileUrl = (id) => `${baseUrl}/api/receipts/${encodeURIComponent(id)}/file`;

  const listBackups = () => req('/api/backups');
  const createBackup = (label = '') => req('/api/backups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label }),
  });
  const restoreBackup = (name) => req(`/api/backups/${encodeURIComponent(name)}/restore`, { method: 'POST' });
  const deleteBackup = (name) => req(`/api/backups/${encodeURIComponent(name)}`, { method: 'DELETE' });
  const backupDownloadUrl = (name) => `${baseUrl}/api/backups/${encodeURIComponent(name)}/download`;
  const getStorageStats = () => req('/api/storage/stats');

  return {
    init,
    isOnline: () => online,
    getInfo: () => info,
    getState,
    scheduleSave,
    flushSave,
    resetState,
    uploadReceipt,
    patchReceipt,
    listReceipts,
    deleteReceipt,
    receiptFileUrl,
    listBackups,
    createBackup,
    restoreBackup,
    deleteBackup,
    backupDownloadUrl,
    getStorageStats,
  };
})());
