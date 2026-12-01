/* ==========================================================
   utils.js – helpers: format, date, DOM, random
   ========================================================== */
const U = (() => {
  const nf = new Intl.NumberFormat('en-US');

  const vnd = (n, opts = {}) => {
    const v = Math.round(Number(n) || 0);
    const s = nf.format(Math.abs(v)) + 'đ';
    if (opts.sign) return (v > 0 ? '+' : v < 0 ? '-' : '') + s;
    return (v < 0 ? '-' : '') + s;
  };

  // short format: 35k, 1,2tr
  const short = (n) => {
    const v = Math.round(Number(n) || 0), a = Math.abs(v), sg = v < 0 ? '−' : '';
    if (a >= 1e6) return sg + (a / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + 'tr';
    if (a >= 1e3) return sg + Math.round(a / 1e3) + 'k';
    return sg + a;
  };

  const pct = (x, d = 0) => (x * 100).toFixed(d) + '%';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  /* ---------- dates (local, YYYY-MM-DD strings) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const todayISO = () => iso(today());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const addMonths = (d, n) => {
    const x = new Date(d), day = x.getDate();
    x.setDate(1); x.setMonth(x.getMonth() + n);
    const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    x.setDate(Math.min(day, last));
    return x;
  };
  const diffDays = (a, b) => Math.round((parse(typeof a === 'string' ? a : iso(a)) - parse(typeof b === 'string' ? b : iso(b))) / 864e5);
  const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const dayOfMonthClamped = (y, m, day) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));

  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const WD_FULL = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const fmtDate = (s, withWd = false) => {
    const d = typeof s === 'string' ? parse(s) : s;
    return (withWd ? WD[d.getDay()] + ', ' : '') + `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  };
  const fmtDateFull = (s) => { const d = typeof s === 'string' ? parse(s) : s; return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const fmtDateInput = (s) => { const d = typeof s === 'string' ? parse(s) : s; return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} (${WD_FULL[d.getDay()]})`; };
  const relDay = (s) => {
    const n = diffDays(s, today());
    if (n === 0) return 'Hôm nay';
    if (n === -1) return 'Hôm qua';
    if (n === 1) return 'Ngày mai';
    if (n > 1) return `${n} ngày nữa`;
    return `${-n} ngày trước`;
  };

  /* ---------- text ---------- */
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

  /* ---------- random ---------- */
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- stats ---------- */
  const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + f(x), 0);
  const mean = (arr) => arr.length ? sum(arr) / arr.length : 0;
  const std = (arr) => { const m = mean(arr); return Math.sqrt(mean(arr.map((x) => (x - m) ** 2))); };
  const median = (arr) => { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

  /* ---------- DOM ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  return { vnd, short, pct, clamp, pad, iso, parse, today, todayISO, addDays, addMonths, diffDays, endOfMonth, dayOfMonthClamped, fmtDate, fmtDateFull, fmtDateInput, relDay, norm, esc, cap, rng, uid, sum, mean, std, median, $, $$, WD, WD_FULL };
})();
