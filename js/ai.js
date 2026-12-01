/* ==========================================================
   ai.js – "bộ não" phía client:
   - Phân tích ngôn ngữ tự nhiên (Conversational Logging)
   - Bóc tách hóa đơn từ văn bản OCR
   - Tự động phân loại danh mục
   - Điểm sức khỏe tài chính, dự báo dòng tiền, mô phỏng mua sắm
   - Phát hiện bất thường & trợ lý cố vấn
   (Các hàm thuần JS, có thể thay bằng API backend/LLM sau này)
   ========================================================== */
const AI = (window.AI = (() => {
  /* ---------------- Từ khóa phân loại (đã bỏ dấu) ---------------- */
  const KEYWORDS = {
    food: ['an sang', 'an trua', 'an toi', 'an vat', 'an', 'com tam', 'quan com', 'com suon', 'com ga', 'com', 'canh', 'pho', 'bun', 'banh mi', 'banh cuon', 'xoi', 'chao', 'mi', 'mien', 'lau', 'nuong', 'do an', 'grabfood', 'shopeefood', 'baemin', 'sieu thi', 'di cho', 'rau', 'trung', 'thit', 'hoa qua', 'trai cay', 'banh', 'pizza', 'kfc', 'lotteria', 'mcdonald', 'ga ran', 'oc', 'che', 'bia'],
    cafe: ['tra sua', 'cafe', 'ca phe', 'cf', 'coffee', 'highlands', 'phuc long', 'starbucks', 'nuoc mia', 'sinh to', 'tra da', 'matcha', 'bac xiu'],
    daily: ['chi tieu hang ngay', 'nuoc giat', 'bot giat', 'giay ve sinh', 'dau goi', 'sua tam', 'kem danh rang', 'xa phong', 'tap hoa', 'do dung hang ngay'],
    clothes: ['quan ao', 'ao', 'quan', 'vay', 'giay', 'dep', 'tui xach', 'hoodie', 'ao khoac', 'tat', 'mu'],
    cosmetics: ['my pham', 'son', 'kem chong nang', 'sua rua mat', 'toner', 'serum', 'tay trang', 'nuoc hoa'],
    parking: ['gui xe', 've gui xe', 'trong xe', 'bai xe'],
    transport: ['grab', 'be bike', 'xanh sm', 'gojek', 'taxi', 'xang', 'do xang', 've xe', 'xe buyt', 'xe bus', 'bus', 'xe om', 'sua xe', 'rua xe', 've tau', 'may bay', 'thay nhot', 'vetc'],
    housing: ['tien tro', 'tien nha', 'thue nha', 'phong tro', 'tien phong', 'coc phong', 'ktx', 'ky tuc xa'],
    bills: ['tien dien', 'tien nuoc', 'dien nuoc', 'internet', 'wifi', 'netflix', 'spotify', 'youtube premium', 'icloud', 'google one', 'chatgpt', 'gas'],
    phone: ['4g', '5g', 'nap the', 'nap dien thoai', 'cuoc dien thoai', 'phi lien lac', 'viettel', 'vinaphone', 'mobifone'],
    club: ['quy lop', 'quy clb', 'clb', 'cau lac bo', 'doan phi', 'hoi phi'],
    education: ['sach', 'giao trinh', 'hoc phi', 'photo', 'in tai lieu', 'in slide', 'khoa hoc', 'udemy', 'coursera', 'but', 'vo', 'ielts', 'toeic', 'hoc them', 'le phi thi', 'tai lieu', 'may tinh casio'],
    shopping: ['shopee', 'lazada', 'tiki', 'tiktok shop', 'tai nghe', 'op lung', 'sac', 'phu kien', 'moc khoa', 'do dung', 'mua sam', 'mua'],
    entertainment: ['phim', 'cgv', 'lotte cinema', 'game', 'nap game', 'karaoke', 'nhau', 'bar', 'pub', 'du lich', 'concert', 'steam', 'bida', 'bowling', 'di choi', 've show'],
    health: ['thuoc', 'kham', 'benh vien', 'nha thuoc', 'phong kham', 'gym', 'vitamin', 'nha khoa', 'bao hiem y te', 'khau trang', 'y te'],
    social: ['qua', 'sinh nhat', 'dam cuoi', 'dam hieu', 'mung', 'tu thien', 'ung ho', 'li xi', 'moi', 'lien hoan', 'giao luu'],
    debt: ['tra no', 'tra gop', 'paylater', 'spaylater', 'the tin dung', 'kredivo', 'home credit', 'fe credit', 'tra ban', 'tra tien ban'],
  };
  const INCOME_KW = {
    allowance: ['bo me gui', 'me gui', 'bo gui', 'gia dinh gui', 'tro cap', 'me cho', 'bo cho', 'ong ba cho', 'tien chu cap'],
    salary: ['luong', 'gia su', 'lam them', 'part time', 'parttime', 'freelance', 'tien cong', 'ca lam'],
    scholarship: ['hoc bong'],
    other_income: ['duoc cho', 'nhan', 'thuong', 'ban do', 'ban lai', 'hoan tien', 'duoc tra', 'thu ve', 'lai tiet kiem', 'li xi duoc'],
  };
  const INCOME_TRIGGERS = ['nhan', 'duoc', 'gui cho', 'luong', 'thuong', 'hoc bong', 'tro cap', 'thu nhap', 'ban duoc', 'hoan tien', 'me gui', 'bo gui', 'bo me gui'];

  const hasWord = (text, kw) => new RegExp(`(^|[^a-z0-9])${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(text);

  /* Phân loại: điểm = tổng độ dài từ khóa khớp (từ khóa dài => cụ thể hơn) */
  function categorize(text, type = 'expense') {
    const t = U.norm(text);
    const dict = type === 'income' ? INCOME_KW : KEYWORDS;
    const scores = {};
    const matched = {};
    for (const [cat, kws] of Object.entries(dict)) {
      for (const kw of kws) {
        if (hasWord(t, kw)) {
          const w = kw.length + (kw.includes(' ') ? 4 : 0);
          scores[cat] = (scores[cat] || 0) + w;
          (matched[cat] = matched[cat] || []).push(kw);
        }
      }
    }
    // học hỏi từ lịch sử: ghi chú giống nhau trước đây đã được gán danh mục nào
    if (Store.state) {
      const hist = Store.state.transactions.filter((x) => x.type === type && x.note && U.norm(x.note) === t);
      if (hist.length) { const c = hist[hist.length - 1].category; scores[c] = (scores[c] || 0) + 20; (matched[c] = matched[c] || []).push('lịch sử'); }
    }
    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    if (!ranked.length) return { category: type === 'income' ? 'other_income' : 'other', confidence: 0.35, matched: [], alternatives: [] };
    const [best, sc] = ranked[0];
    const second = ranked[1]?.[1] || 0;
    const confidence = U.clamp(0.55 + Math.min(sc, 20) / 50 + (sc - second) / 60, 0.5, 0.98);
    return { category: best, confidence, matched: matched[best], alternatives: ranked.slice(1, 3).map((x) => x[0]) };
  }

  /* ---------------- Bóc tách số tiền tiếng Việt ---------------- */
  function parseAmount(raw) {
    const t = U.norm(raw);
    let m;
    // 1tr2, 1.5tr, 2 trieu 500, 1 cu
    if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu|m)(?![a-z])\s*(\d{1,3})?(?:\s*(k|nghin|ngan))?/))) {
      let v = parseFloat(m[1].replace(',', '.')) * 1e6;
      if (m[3]) { const r = m[3]; v += r.length === 1 ? +r * 1e5 : r.length === 2 ? +r * 1e4 : +r * 1e3; }
      return { amount: Math.round(v), match: m[0] };
    }
    // 35k, 35 nghin, 35 ngan, 2 lit/xi (=100k), 2 chai? (=1tr)
    if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|ng|lit|xi)(?![a-z])/))) {
      const mul = ['lit', 'xi'].includes(m[2]) ? 1e5 : 1e3;
      return { amount: Math.round(parseFloat(m[1].replace(',', '.')) * mul), match: m[0] };
    }
    // 200.000 / 200,000 / 200000d / 200000 vnd
    if ((m = t.match(/(\d{1,3}(?:[.,]\d{3})+|\d{4,})\s*(d|vnd|dong)?(?![a-z0-9])/))) {
      return { amount: parseInt(m[1].replace(/[.,]/g, ''), 10), match: m[0] };
    }
    // số nhỏ không đơn vị: "an sang 25" -> 25k
    if ((m = t.match(/(?:^|\s)(\d{1,3})(?:\s|$)/))) {
      const v = +m[1];
      if (v >= 1) return { amount: v * 1000, match: m[0].trim(), guessed: true };
    }
    return null;
  }

  function parseDate(raw) {
    const t = U.norm(raw);
    const today = U.today();
    let m;
    if (/hom kia/.test(t)) return U.iso(U.addDays(today, -2));
    if (/hom qua|toi qua|dem qua|sang qua|trua qua/.test(t)) return U.iso(U.addDays(today, -1));
    if ((m = t.match(/(\d+)\s*ngay truoc/))) return U.iso(U.addDays(today, -+m[1]));
    if ((m = t.match(/(?:ngay\s*)?(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?/))) {
      const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : today.getFullYear();
      const d = new Date(y, +m[2] - 1, +m[1]);
      if (!isNaN(d) && +m[2] <= 12 && +m[1] <= 31) return U.iso(d > today && !m[3] ? new Date(y - 1, +m[2] - 1, +m[1]) : d);
    }
    if ((m = t.match(/thu\s*(2|3|4|5|6|7|hai|ba|tu|nam|sau|bay)\s*(tuan truoc)?/))) {
      const map = { 2: 1, hai: 1, 3: 2, ba: 2, 4: 3, tu: 3, 5: 4, nam: 4, 6: 5, sau: 5, 7: 6, bay: 6 };
      const target = map[m[1]];
      let diff = (today.getDay() - target + 7) % 7;
      if (m[2]) diff += 7;
      return U.iso(U.addDays(today, -diff));
    }
    if (/chu nhat/.test(t)) return U.iso(U.addDays(today, -today.getDay()));
    return U.todayISO();
  }

  function detectType(raw) {
    const t = U.norm(raw);
    if (/\b(bo heo|bo ong|de danh|gui tiet kiem|trich tiet kiem)\b/.test(t) || (/\btiet kiem\b/.test(t) && /\b(bo vao|gui|cat|trich|nap)\b/.test(t))) return 'saving';
    if (/^(chi|tra|mua|tieu|an|uong|dong)\b/.test(t)) return 'expense';
    return INCOME_TRIGGERS.some((k) => hasWord(t, k)) && !/\b(tra|mua|chi)\b/.test(t) ? 'income' : 'expense';
  }

  function cleanNote(seg, amountMatch) {
    let n = seg.normalize('NFC').replace(/\s+/g, ' ').trim();
    if (amountMatch) {
      // xóa phần số tiền khỏi câu gốc (chuẩn hóa NFC & khoảng trắng để khớp chỉ mục 1-1)
      const nn = U.norm(n);
      const idx = nn.indexOf(amountMatch);
      if (idx >= 0) n = (n.slice(0, idx) + ' ' + n.slice(idx + amountMatch.length));
    }
    n = n.replace(/\b(vừa|mới|đã|hết|mất|tốn|khoảng|tầm|là|giá|hôm qua|hôm kia|hôm nay|sáng nay|trưa nay|tối nay|tối qua)\b/gi, ' ')
      .replace(/\s+(đ|vnd|đồng)\b/gi, ' ').replace(/[,.;:!]+$/g, '').replace(/\s+/g, ' ').trim();
    return U.cap(n) || 'Giao dịch';
  }

  /* Câu tự nhiên -> danh sách giao dịch. Hỗ trợ nhiều khoản: "ăn sáng 25k, grab 30k và trà sữa 40k" */
  function parseNatural(text) {
    const date = parseDate(text);
    const segments = text.split(/[;\n]|,(?!\d{3})|\s+(?:và|với cả|\+)\s+(?=[^\d]*\d)/i).map((s) => s.trim()).filter(Boolean);
    const results = [];
    for (const seg of segments) {
      const a = parseAmount(seg);
      if (!a) continue;
      const type = detectType(seg);
      const cat = type === 'saving' ? { category: 'saving', confidence: 0.9, matched: ['tiết kiệm'] } : categorize(seg, type);
      const nn = U.norm(seg);
      const withM = nn.match(/voi (ban|nguoi yeu|ny|ca lop|nhom|dong nghiep|gia dinh|[a-z]+)/);
      results.push({ type, amount: a.amount, category: cat.category, confidence: a.guessed ? cat.confidence * 0.8 : cat.confidence, matched: cat.matched || [], note: cleanNote(seg, a.match), date, guessedAmount: !!a.guessed, with: withM ? withM[1] : null, raw: seg });
    }
    return results;
  }

  /* ---------------- OCR: văn bản -> trường dữ liệu ---------------- */
  function extractReceipt(text) {
    const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const nlines = lines.map(U.norm);
    const full = nlines.join(' ');
    const amountsIn = (l) => [...l.matchAll(/(\d{1,3}(?:[.,]\d{3})+|\d{4,})(?:\s*(?:d|vnd|dong|₫))?/g)].map((m) => parseInt(m[1].replace(/[.,]/g, ''), 10)).filter((v) => v >= 1000 && v < 1e9);
    let amount = 0, amountLine = -1;
    const totalKw = /(tong thanh toan|tong cong|thanh tien|tong tien|total|so tien|thanh toan|tong|amount|-\s*\d)/;
    for (let i = nlines.length - 1; i >= 0; i--) {
      if (totalKw.test(nlines[i])) {
        let a = amountsIn(nlines[i]);
        if (!a.length && nlines[i + 1]) a = amountsIn(nlines[i + 1]);
        if (a.length) { amount = Math.max(...a); amountLine = i; break; }
      }
    }
    if (!amount) { const all = nlines.flatMap(amountsIn); if (all.length) amount = Math.max(...all); }

    let date = U.todayISO();
    const dm = full.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
    if (dm) { const y = dm[3].length === 2 ? 2000 + +dm[3] : +dm[3]; const d = new Date(y, +dm[2] - 1, +dm[1]); if (!isNaN(d) && +dm[2] <= 12) date = U.iso(d); }
    const tm = full.match(/(\d{1,2}):(\d{2})/);

    let source = 'receipt', merchant = lines.find((l) => /[a-zA-ZÀ-ỹ]{3,}/.test(l)) || 'Hóa đơn';
    let note = merchant;
    if (/shopee/.test(full)) { source = 'ecommerce'; merchant = 'Shopee'; }
    else if (/tiktok/.test(full)) { source = 'ecommerce'; merchant = 'TikTok Shop'; }
    else if (/lazada/.test(full)) { source = 'ecommerce'; merchant = 'Lazada'; }
    if (/(chuyen tien|chuyen khoan|giao dich thanh cong|so tai khoan|stk|ngan hang|vietcombank|techcombank|mb bank|bidv|momo|zalopay)/.test(full)) source = source === 'ecommerce' ? source : 'bank';
    if (source === 'bank') {
      const ci = nlines.findIndex((l) => /(noi dung|loi nhan|nd:|message)/.test(l));
      if (ci >= 0) { const raw = lines[ci].split(/[:]/).slice(1).join(':').trim() || lines[ci + 1] || ''; note = raw || 'Chuyển khoản'; }
      else note = 'Chuyển khoản';
      const isIn = /(\+\s*\d|nhan tien|tien vao|ghi co)/.test(full);
      if (isIn) source = 'bank-in';
    } else if (source === 'ecommerce') {
      const pi = nlines.findIndex((l) => /(san pham|ten sp|x1|x 1|phan loai)/.test(l));
      note = `${merchant}: ${pi >= 0 ? lines[pi].replace(/^(sản phẩm|tên sp)[:\s]*/i, '') : 'đơn hàng'}`;
    }
    const type = source === 'bank-in' ? 'income' : 'expense';
    const cat = categorize(note + ' ' + full, type);
    const isBNPL = /(spaylater|paylater|tra gop|tra sau|kredivo|fundiin|home paylater)/.test(full);
    return { amount, date, time: tm ? `${tm[1].padStart(2, '0')}:${tm[2]}` : null, note: note.slice(0, 80), merchant, source, type, category: cat.category, confidence: amount ? cat.confidence : 0.3, amountLine, lines, isBNPL };
  }

  const OCR_SAMPLES = {
    receipt: { title: 'Hóa đơn quán ăn', icon: '🧾', text: `QUÁN CƠM TẤM SÀI GÒN\n12 Tạ Quang Bửu, Hai Bà Trưng\nHÓA ĐƠN BÁN HÀNG\nNgày: ${U.fmtDateFull(U.today())} 12:35\nCơm tấm sườn bì chả   x1   45.000\nTrà đá                 x2    6.000\nCanh                   x1    5.000\nTổng cộng:                  56.000 đ\nTiền khách đưa:            100.000\nCảm ơn quý khách!` },
    bank: { title: 'Ảnh chụp chuyển khoản', icon: '🏦', text: `Techcombank\nGiao dịch thành công\n- 250.000 VND\nNgười nhận: NGUYEN VAN MINH\nSố tài khoản: 1903 5566 7788\nNội dung: Tra tien an lau toi thu 7\nThời gian: 09:12 ${U.fmtDateFull(U.today())}\nMã giao dịch: FT2433512` },
    shopee: { title: 'Đơn hàng Shopee', icon: '🛍️', text: `Shopee\nĐơn hàng đã đặt thành công\nMã đơn: 241201ABCXYZ\nSản phẩm: Áo hoodie nỉ unisex form rộng x1\nPhân loại: Xám, L\nTổng tiền hàng 189.000\nPhí vận chuyển 15.000\nVoucher -20.000\nThành tiền: 184.000₫\nPhương thức: SPayLater\n${U.fmtDateFull(U.today())}` },
  };

  /* ---------------- Ngân sách ---------------- */
  const DEFAULT_WEIGHTS = {
    food: 40, housing: 28, transport: 9, bills: 8, daily: 6, education: 5, health: 2, phone: 1, parking: 1,
    club: 2,
    cafe: 28, shopping: 28, clothes: 18, entertainment: 14, social: 8, cosmetics: 4,
  };

  function suggestCategoryLimits(ruleId) {
    const rule = BUDGET_RULES[ruleId];
    const income = Sel.monthlyIncome();
    if (!income) return {};
    const from = Sel.startedAt();
    const hist = Sel.spendByCat(from, U.todayISO());
    const limits = {};
    rule.buckets.filter((b) => !b.saving).forEach((b) => {
      const cats = Object.keys(CATEGORIES).filter((c) => bucketHasCat(b, c));
      const totalHist = U.sum(cats, (c) => hist[c] || 0);
      const totalDef = U.sum(cats, (c) => DEFAULT_WEIGHTS[c] || 0);
      cats.forEach((c) => {
        let share = 0;
        if (totalHist > 0) share = (hist[c] || 0) / totalHist;
        else if (totalDef > 0) share = (DEFAULT_WEIGHTS[c] || 0) / totalDef;
        else share = 1 / cats.length;
        const val = Math.round((income * b.pct * share) / 10000) * 10000;
        if (val > 0) limits[c] = val;
      });
    });
    const fixedByCat = {};
    Store.state.debts.filter((d) => !d.paid && d.recurring !== 'none' && d.direction === 'owe').forEach((d) => {
      const c = DEBT_TYPES[d.type]?.cat;
      if (c) fixedByCat[c] = (fixedByCat[c] || 0) + d.amount;
    });
    Object.entries(fixedByCat).forEach(([c, amt]) => {
      if ((limits[c] || 0) < amt) limits[c] = Math.ceil(amt / 10000) * 10000;
    });
    const maxSpend = income * U.sum(rule.buckets.filter((b) => !b.saving), (b) => b.pct);
    const curTotal = U.sum(Object.values(limits));
    if (curTotal > maxSpend) {
      const flexCats = Object.keys(limits).filter((c) => !fixedByCat[c]);
      const flexSum = U.sum(flexCats, (c) => limits[c]);
      const flexTarget = Math.max(0, maxSpend - (curTotal - flexSum));
      if (flexSum > 0) flexCats.forEach((c) => { limits[c] = Math.round((limits[c] * (flexTarget / flexSum)) / 10000) * 10000; });
    }
    return limits;
  }

  function bucketStatus(ruleId = Store.state.budget.rule) {
    const rule = BUDGET_RULES[ruleId];
    const income = Sel.monthlyIncome();
    const c = Sel.cycle();
    const byCat = Sel.spendByCat(c.start, c.end);
    const saved = Sel.savingsIn(c.start, c.end);
    const savingBuckets = rule.buckets.filter((b) => b.saving);
    return rule.buckets.map((b) => {
      const limit = income * b.pct;
      let spent;
      if (b.saving) spent = saved * (b.pct / U.sum(savingBuckets, (x) => x.pct));
      else spent = U.sum(Object.keys(byCat).filter((cat) => bucketHasCat(b, cat)), (cat) => byCat[cat]);
      return { ...b, limit, spent, ratio: limit ? spent / limit : 0 };
    });
  }

  /* ---------------- Dự báo dòng tiền ----------------
     Chỉ tính từ thời điểm bắt đầu dùng (tối đa 28 ngày gần nhất) */
  const FIXED_CATS = ['housing', 'bills', 'debt'];
  function spendingModel() {
    if (!Store.state.transactions.length) {
      return { hasData: false, activeDays: 0, avg: 0, level: 0, sd: 0, wdFactor: [1, 1, 1, 1, 1, 1, 1], daily: {} };
    }
    const to = U.todayISO();
    const activeDays = Math.min(28, Sel.activeDays());
    const from = U.iso(U.addDays(U.today(), -(activeDays - 1)));
    const daily = {};
    for (let i = 0; i < activeDays; i++) daily[U.iso(U.addDays(U.parse(from), i))] = 0;
    Sel.expenses(from, to).filter((t) => !FIXED_CATS.includes(t.category) && t.source !== 'debt').forEach((t) => { if (t.date in daily) daily[t.date] += t.amount; });
    const vals = Object.values(daily);
    const byWd = Array.from({ length: 7 }, () => []);
    Object.entries(daily).forEach(([d, v]) => byWd[U.parse(d).getDay()].push(v));
    const avg = U.mean(vals);
    let ew = vals[0] || 0; vals.forEach((v) => { ew = 0.2 * v + 0.8 * ew; });
    const level = activeDays >= 3 ? (0.5 * avg + 0.5 * ew) : avg;
    const wdFactor = activeDays >= 7 ? byWd.map((a) => (avg && a.length ? U.mean(a) / avg : 1)) : [1, 1, 1, 1, 1, 1, 1];
    return { hasData: true, activeDays, avg, level, sd: U.std(vals), wdFactor, daily };
  }

  function forecast(days = 45, extra = [], spendScale = 1) {
    const s = Store.state;
    const model = spendingModel();
    const today = U.today();
    let bal = Sel.balance();
    const points = [];
    const events = [];
    // nhân bản lịch nợ định kỳ trong khoảng dự báo
    const sched = [];
    s.debts.filter((d) => !d.paid && d.direction === 'owe').forEach((d) => {
      let due = U.parse(d.dueDate), n = 0;
      const maxN = d.recurring === 'installment' ? (d.installmentsLeft || 1) : d.recurring === 'monthly' ? 6 : 1;
      while (U.diffDays(due, today) <= days && n < maxN) { sched.push({ date: U.iso(due < today ? today : due), amount: d.amount, name: d.name, kind: 'out', debtType: d.type }); due = U.addMonths(due, 1); n++; }
    });
    s.settings.incomes.forEach((inc) => {
      for (let k = 0; k < 3; k++) {
        const d = U.dayOfMonthClamped(today.getFullYear(), today.getMonth() + k, inc.day);
        const alreadyGot = U.diffDays(d, today) === 0 && Sel.incomes(U.todayISO(), U.todayISO()).some((t) => t.category === inc.category);
        if (d > today || (U.diffDays(d, today) === 0 && !alreadyGot)) if (U.diffDays(d, today) <= days) sched.push({ date: U.iso(d), amount: inc.amount, name: inc.name, kind: 'in' });
      }
    });
    extra.forEach((e) => sched.push(e));
    let varAcc = 0;
    for (let i = 1; i <= days; i++) {
      const d = U.addDays(today, i);
      const ds = U.iso(d);
      const spend = model.level * spendScale * (model.wdFactor[d.getDay()] || 1);
      bal -= spend;
      varAcc += (model.sd * spendScale) ** 2;
      sched.filter((e) => e.date === ds || (i === 1 && e.date <= U.todayISO() && e.kind === 'out')).forEach((e) => { bal += e.kind === 'in' ? e.amount : -e.amount; events.push({ ...e, date: ds, balance: bal }); });
      const band = Math.sqrt(varAcc) * 0.8;
      points.push({ date: ds, balance: bal, low: bal - band, high: bal + band, spend });
    }
    const milestones = [];
    for (let k = 0; k < 3; k++) {
      const m15 = U.iso(U.dayOfMonthClamped(today.getFullYear(), today.getMonth() + k, 15));
      const eom = U.iso(U.endOfMonth(new Date(today.getFullYear(), today.getMonth() + k, 1)));
      [[m15, 'Ngày 15'], [eom, 'Cuối tháng']].forEach(([d, label]) => {
        if (!milestones.some((x) => x.date === d)) {
          const p = points.find((x) => x.date === d);
          if (p) milestones.push({ ...p, label: `${label} (${U.fmtDate(d)})` });
        }
      });
    }
    milestones.sort((a, b) => a.date.localeCompare(b.date));
    const firstNeg = points.find((p) => p.balance < 0);
    const minPoint = points.reduce((a, p) => (p.balance < a.balance ? p : a), points[0]);
    return { points, events, milestones, firstNeg, minPoint, model, start: Sel.balance() };
  }

  /* ---------------- Mô phỏng trước khi mua (Pre-purchase Safety Check) ---------------- */
  function simulatePurchase({ price, method, months = 3, feeRate = 0, name = 'Món đồ', payFirstNow = false }) {
    const today = U.today();
    const extra = [];
    let totalCost = price;
    if (method === 'now') extra.push({ date: U.todayISO(), amount: price, name, kind: 'out', isPurchase: true });
    else {
      // BNPL: tính phí theo tháng, chia đều các kỳ
      totalCost = Math.round(price * (1 + feeRate * months));
      const per = Math.round(totalCost / months);
      for (let k = 0; k < months; k++) {
        const dt = payFirstNow ? U.addMonths(today, k) : U.addMonths(today, k + 1);
        extra.push({ date: U.iso(dt), amount: per, name: `${name} (kỳ ${k + 1}/${months})`, kind: 'out', isPurchase: true });
      }
    }
    const horizon = Math.max(56, method === 'now' ? 56 : months * 30 + 7);
    const base = forecast(horizon);
    const withP = forecast(horizon, extra);
    const model = base.model;
    // chi phí thiết yếu tối thiểu mỗi tuần tính từ lúc bắt đầu dùng
    const activeDays = Math.min(28, Sel.activeDays());
    const from = U.iso(U.addDays(today, -(activeDays - 1)));
    const ess = Sel.spendByCat(from, U.todayISO());
    const activeWeeks = Math.max(1 / 7, activeDays / 7);
    const weeklyFood = (ess.food || 0) / activeWeeks;
    const weeklyEssential = ((ess.food || 0) + (ess.transport || 0) + (ess.health || 0)) / activeWeeks;
    const weeks = [];
    for (let w = 0; w < Math.ceil(horizon / 7); w++) {
      const slice = withP.points.slice(w * 7, w * 7 + 7);
      const bslice = base.points.slice(w * 7, w * 7 + 7);
      if (!slice.length) break;
      const minW = Math.min(...slice.map((p) => p.balance));
      const minB = Math.min(...bslice.map((p) => p.balance));
      weeks.push({ label: `Tuần ${w + 1}`, from: slice[0].date, to: slice[slice.length - 1].date, withP: minW, base: minB, deficit: minW < weeklyEssential * 0.5 });
    }
    const minWith = withP.minPoint.balance;
    const deficitWeeks = weeks.filter((w) => w.withP < 0);
    const tightWeeks = weeks.filter((w) => w.deficit);
    // Kiểm tra các khoản thiết yếu (tiền trọ, học phí, hóa đơn, trả góp) rơi vào giai đoạn căng/âm tiền
    const affectedBills = withP.events.filter((e) => e.kind === 'out' && !e.isPurchase && e.balance < weeklyEssential);
    const rentRisk = affectedBills.some((e) => e.debtType === 'rent');
    const foodRisk = minWith < weeklyFood;
    let verdict, level;
    if (minWith >= weeklyEssential * 2) { level = 'safe'; verdict = 'An toàn để mua'; }
    else if (minWith >= 0) { level = 'warn'; verdict = 'Cân nhắc kỹ – ví sẽ khá căng'; }
    else { level = 'danger'; verdict = 'Không nên mua lúc này'; }
    // Gợi ý: cần tiết kiệm thêm bao lâu
    const dailySurplus = (Sel.monthlyIncome() - (model.level * 30) - U.sum(Store.state.debts.filter((d) => !d.paid && d.recurring === 'monthly' && d.direction === 'owe'), (d) => d.amount)) / 30;
    const shortfall = Math.max(0, weeklyEssential * 2 - minWith);
    const waitDays = dailySurplus > 0 ? Math.ceil(shortfall / dailySurplus) : null;
    const share = price / Math.max(1, Sel.monthlyIncome());
    return { base, withP, weeks, minWith, deficitWeeks, tightWeeks, verdict, level, weeklyFood, weeklyEssential, affectedBills, rentRisk, foodRisk, totalCost, extra, waitDays, share };
  }

  /* ---------------- Điểm sức khỏe tài chính ---------------- */
  function healthScore() {
    const s = Store.state;
    if (!s.transactions.length && !s.debts.length) {
      return { empty: true, score: null, level: { id: 'idle', name: 'Chưa có dữ liệu', color: '#8e8e93' }, parts: [] };
    }
    const c = Sel.cycle();
    const income = Sel.monthlyIncome() || 1;
    const spendBudget = U.sum(Object.values(s.budget.categoryLimits || {})) || income * 0.8;
    const spent = U.sum(Sel.expenses(c.start, c.end), (t) => t.amount);
    const pace = spendBudget > 0 ? spent / Math.max(1, spendBudget * c.progress) : 0;
    const s1 = 35 * U.clamp(pace <= 1 ? 1 : 1 - (pace - 1) / 0.8, 0, 1);

    const from30 = U.iso(U.addDays(U.today(), -29));
    const inc30 = U.sum(Sel.incomes(from30), (t) => t.amount) || income;
    const exp30 = U.sum(Sel.expenses(from30), (t) => t.amount);
    const rate = inc30 > 0 ? (inc30 - exp30) / inc30 : 0;
    const s2 = 20 * U.clamp(rate / 0.2, 0, 1);

    const bal = Sel.balance();
    const upcoming = U.sum(Sel.upcomingDebts(30), (d) => d.amount);
    const dti = upcoming / Math.max(1, bal + income);
    const s3 = 25 * U.clamp(1 - (dti - 0.25) / 0.6, 0, 1);

    const emer = U.sum(s.goals.filter((g) => g.emergency), (g) => g.saved);
    const months = exp30 > 0 ? (Math.max(0, bal) + emer) / exp30 : (bal > 0 ? 1.5 : 0);
    const s4 = 20 * U.clamp(months / 1.5, 0, 1);

    const score = Math.round(s1 + s2 + s3 + s4);
    const level = score >= 70 ? { id: 'safe', name: 'An toàn', color: '#34d399' } : score >= 45 ? { id: 'warn', name: 'Cảnh báo', color: '#fbbf24' } : { id: 'danger', name: 'Nguy hiểm', color: '#ff5e57' };
    return {
      empty: false, score, level,
      parts: [
        { name: 'Tuân thủ ngân sách', value: s1, max: 35, hint: pace <= 1 ? 'Tốc độ chi tiêu trong tầm kiểm soát' : `Đang tiêu nhanh hơn kế hoạch ${U.pct(pace - 1)}` },
        { name: 'Tỷ lệ tiết kiệm', value: s2, max: 20, hint: `Giữ lại ${U.pct(Math.max(0, rate))} thu nhập` },
        { name: 'Gánh nặng nợ sắp đến hạn', value: s3, max: 25, hint: `${U.vnd(upcoming)} phải trả trong 30 ngày` },
        { name: 'Quỹ dự phòng', value: s4, max: 20, hint: exp30 > 0 ? `Đủ trang trải ~${months.toFixed(1)} tháng` : 'Chưa phát sinh chi tiêu' },
      ],
    };
  }

  /* ---------------- Phát hiện bất thường & cảnh báo ---------------- */
  function anomalies() {
    const s = Store.state;
    if (!Sel.hasData()) return [];
    const out = [];
    const today = U.today();
    const t = U.todayISO();
    const w1 = U.iso(U.addDays(today, -6));
    const w0s = U.iso(U.addDays(today, -13)), w0e = U.iso(U.addDays(today, -7));
    const m4s = U.iso(U.addDays(today, -34));
    const cur = Sel.spendByCat(w1, t), prev = Sel.spendByCat(w0s, w0e), base = Sel.spendByCat(m4s, w0e);
    if (Sel.activeDays() >= 8) {
      Object.keys(CATEGORIES).forEach((c) => {
        if (FIXED_CATS.includes(c)) return;
        const a = cur[c] || 0, b = prev[c] || 0, avg4 = (base[c] || 0) / 4;
        const ref = Math.max(b, avg4);
        if (a > 100000 && ref > 0 && a / ref >= 1.4) {
          out.push({ id: `spike-${c}-${t}`, level: a / ref >= 2 ? 'danger' : 'warn', icon: '📈', title: `Chi tiêu ${catInfo(c).name.toLowerCase()} tăng đột biến`, text: `7 ngày qua bạn đã chi ${U.vnd(a)} cho ${catInfo(c).name.toLowerCase()}, cao hơn ${U.pct(a / ref - 1)} so với tuần trước (${U.vnd(b)}).`, cat: c });
        }
      });
    }
    const c = Sel.cycle();
    const byCat = Sel.spendByCat(c.start, c.end);
    const lim = s.budget.categoryLimits || {};
    Object.entries(lim).forEach(([cat, L]) => {
      const sp = byCat[cat] || 0;
      if (!L) return;
      const r = sp / L;
      const cname = catInfo(cat).name;
      if (r >= 1) out.push({ id: `over-${cat}-${c.start}`, level: 'danger', icon: '🚨', title: `Vượt ngân sách ${cname}`, text: `Bạn đã tiêu ${U.vnd(sp)} / ${U.vnd(L)} (${U.pct(r)}) cho ${cname.toLowerCase()} trong chu kỳ này.`, cat });
      else if (r >= 0.8 && c.progress < 0.75) out.push({ id: `pace-${cat}-${c.start}`, level: 'warn', icon: '⚠️', title: `Sắp chạm hạn mức ${cname}`, text: `Mới qua ${U.pct(c.progress)} chu kỳ nhưng bạn đã tiêu hết ${U.pct(r)} ngân sách ${cname.toLowerCase()}.`, cat });
    });
    const recent = Sel.expenses(w1, t);
    recent.forEach((x) => {
      if (FIXED_CATS.includes(x.category)) return;
      const hist = Sel.expenses(m4s, w0e).filter((y) => y.category === x.category).map((y) => y.amount);
      const med = U.median(hist);
      if (hist.length >= 3 && x.amount >= Math.max(200000, med * 4)) out.push({ id: `big-${x.id}`, level: 'info', icon: '🔍', title: 'Giao dịch lớn bất thường', text: `"${x.note}" ${U.vnd(x.amount)} (${U.fmtDate(x.date)}) lớn gấp ${Math.round(x.amount / med)} lần mức thường ngày của danh mục ${catInfo(x.category).name.toLowerCase()}.` });
    });
    s.debts.filter((d) => !d.paid && d.direction === 'owe').forEach((d) => {
      const n = U.diffDays(d.dueDate, today);
      if (n < 0) out.push({ id: `late-${d.id}-${d.dueDate}`, level: 'danger', icon: '⏰', title: `Quá hạn: ${d.name}`, text: `Đã trễ ${-n} ngày (${U.vnd(d.amount)}). ${d.penalty || 'Hãy thanh toán sớm để tránh phí phạt.'}`, debt: d.id });
      else if (n <= (s.settings.remindDays ?? 3)) out.push({ id: `due-${d.id}-${d.dueDate}`, level: 'warn', icon: '📅', title: `Sắp đến hạn: ${d.name}`, text: `${U.relDay(d.dueDate)} (${U.fmtDate(d.dueDate)}) cần trả ${U.vnd(d.amount)}.`, debt: d.id });
    });
    if (Sel.expenses().length > 0 || s.debts.length > 0) {
      const f = forecast(30);
      if (f.firstNeg) out.push({ id: `neg-${f.firstNeg.date}`, level: 'danger', icon: '📉', title: 'Dự báo âm tiền', text: `Với tốc độ chi tiêu hiện tại, ví của bạn có thể âm vào khoảng ${U.fmtDate(f.firstNeg.date)}. Hãy cân đối lại chi tiêu.` });
    }
    const order = { danger: 0, warn: 1, info: 2 };
    return out.sort((a, b) => order[a.level] - order[b.level]);
  }

  /* ---------------- Trợ lý cố vấn (rule-based NLU) ---------------- */
  const TIPS = {
    food: ['Nấu cơm mang đi học 3 buổi/tuần có thể tiết kiệm ~300.000đ/tháng.', 'Đi chợ đầu tuần, mua theo danh sách – tránh gọi đồ ăn qua app (thường đắt hơn 20–30% do phí ship).', 'Thay trà sữa bằng trà đá/nước lọc mang theo: bớt 2 ly/tuần = ~250.000đ/tháng.', 'Rủ bạn cùng phòng nấu chung: 1 bữa lẩu tại nhà chỉ bằng 1/3 đi quán.'],
    shopping: ['Áp dụng quy tắc 72 giờ: thêm vào giỏ hàng, đợi 3 ngày rồi mới quyết định mua.', 'Tắt thông báo flash sale của Shopee/TikTok Shop.', 'Hủy liên kết ví trả sau (SPayLater) nếu thấy hay mua bốc đồng.'],
    entertainment: ['Tận dụng ưu đãi vé phim sinh viên vào thứ 2/thứ 4.', 'Đặt hạn mức giải trí cố định mỗi tuần và rút tiền mặt để tiêu.'],
    transport: ['Dùng thẻ xe buýt tháng cho sinh viên (~100.000đ) thay vì xe ôm công nghệ.', 'Đi chung xe với bạn cùng hướng và chia tiền xăng.'],
    general: ['Trích tiết kiệm ngay khi nhận tiền (trả cho mình trước), đừng đợi cuối tháng mới để dành phần còn lại.', 'Ghi chép mọi khoản chi, kể cả 5.000đ – các khoản nhỏ cộng lại rất lớn.'],
  };

  function debtPriority() {
    const today = U.today();
    const typeW = { rent: 5, tuition: 5, bnpl: 4, credit: 4, bill: 3, friend: 2, subscription: 1 };
    return Store.state.debts.filter((d) => !d.paid && d.direction === 'owe').map((d) => {
      const days = U.diffDays(d.dueDate, today);
      const score = (typeW[d.type] || 1) * 10 + Math.max(0, 30 - days) * 2 + (d.interest ? d.interest * 500 : 0) + (d.penalty ? 10 : 0);
      const reason = d.type === 'bnpl' || d.type === 'credit' ? 'có phí phạt trễ hạn/lãi cao' : d.type === 'rent' ? 'ảnh hưởng chỗ ở, có phí phạt' : d.type === 'tuition' ? 'ảnh hưởng việc học, có hạn chót cứng' : d.type === 'friend' ? 'giữ uy tín với bạn bè' : 'dịch vụ có thể tạm dừng nếu cần';
      return { ...d, days, score, reason };
    }).sort((a, b) => b.score - a.score);
  }

  function advise(question) {
    const q = U.norm(question);
    const bal = Sel.balance();
    const c = Sel.cycle();
    const hs = healthScore();
    const byCat = Sel.spendByCat(c.start, c.end);
    const top = Object.entries(byCat).filter(([k]) => !FIXED_CATS.includes(k)).sort((a, b) => b[1] - a[1]);
    const lim = Store.state.budget.categoryLimits;
    const overs = Object.entries(lim).filter(([k, L]) => L && (byCat[k] || 0) > L * c.progress * 1.1).map(([k]) => k);

    // có nên mua X giá Y?
    if (/(co nen mua|nen mua|mua .* duoc khong|mua .* khong|du tien mua|tra gop)/.test(q)) {
      const a = parseAmount(question);
      if (a) {
        const bnpl = /(tra gop|tra sau|paylater|bnpl)/.test(q);
        const sim = simulatePurchase({ price: a.amount, method: bnpl ? 'bnpl' : 'now', months: 3, feeRate: bnpl ? 0.0295 : 0, name: 'Món đồ' });
        const emoji = sim.level === 'safe' ? '✅' : sim.level === 'warn' ? '⚠️' : '⛔';
        let r = `${emoji} **${sim.verdict}.**\n\nNếu ${bnpl ? 'trả góp 3 kỳ' : 'mua ngay'} khoản ${U.vnd(a.amount)}, số dư thấp nhất trong ${Math.round(sim.withP.points.length / 7)} tuần tới dự kiến còn **${U.vnd(sim.minWith)}** (chi phí thiết yếu của bạn khoảng ${U.vnd(sim.weeklyEssential)}/tuần).`;
        if (sim.deficitWeeks.length) r += `\n\n• Có ${sim.deficitWeeks.length} tuần bị thâm hụt, sớm nhất là ${sim.deficitWeeks[0].label} (${U.fmtDate(sim.deficitWeeks[0].from)} – ${U.fmtDate(sim.deficitWeeks[0].to)}).`;
        if (bnpl) r += `\n• Tổng chi phí thực khi trả góp: ${U.vnd(sim.totalCost)} (+${U.vnd(sim.totalCost - a.amount)} phí).`;
        if (sim.level !== 'safe' && sim.waitDays) r += `\n• Gợi ý: hoãn khoảng **${sim.waitDays} ngày** và tích lũy trước sẽ an toàn hơn.`;
        r += `\n\nXem chi tiết ở mục **Kiểm tra trước khi mua**.`;
        return { text: r, action: { label: 'Mở Kiểm tra trước khi mua', href: `#/check?price=${a.amount}` } };
      }
      return { text: 'Bạn cho mình biết giá món đồ nhé, ví dụ: *"Có nên mua tai nghe 1tr2 trả góp không?"*' };
    }
    if (/(tra no|no nao|uu tien|tra truoc|khoan no)/.test(q)) {
      const list = debtPriority();
      if (!list.length) return { text: '🎉 Bạn không có khoản nợ nào chưa trả. Tuyệt vời!' };
      const total = U.sum(list.filter((d) => d.days <= 30), (d) => d.amount);
      let r = `📋 **Thứ tự ưu tiên trả nợ đề xuất** (dựa trên hạn chót, phí phạt và mức độ ảnh hưởng):\n`;
      list.slice(0, 5).forEach((d, i) => { r += `\n${i + 1}. **${d.name}** – ${U.vnd(d.amount)}, ${d.days < 0 ? `đã trễ ${-d.days} ngày` : `hạn ${U.fmtDate(d.dueDate)} (${U.relDay(d.dueDate).toLowerCase()})`} → ${d.reason}.`; });
      r += `\n\nTổng cần trả trong 30 ngày: **${U.vnd(total)}**, số dư hiện tại ${U.vnd(bal)}.`;
      if (total > bal) r += ` ⚠️ Bạn đang thiếu ${U.vnd(total - bal)} – hãy chờ khoản thu ngày ${Store.state.settings.incomes.map((i) => i.day).join(', ')} hoặc thương lượng giãn hạn với bạn bè trước.`;
      return { text: r, action: { label: 'Mở Sổ nợ', href: '#/debts' } };
    }
    if (/(meo|tiet kiem|bot chi|giam chi|cat giam|lam sao de|an uong|nau an)/.test(q)) {
      const focus = /an|nau|com/.test(q) ? 'food' : overs.find((k) => TIPS[k]) || top.map((x) => x[0]).find((k) => TIPS[k]) || 'general';
      const name = CATEGORIES[focus]?.name.toLowerCase() || 'chi tiêu';
      const over = lim[focus] ? (byCat[focus] || 0) - lim[focus] * c.progress : 0;
      let r = `💡 **Mẹo cho khoản ${name}**`;
      if (over > 0) r += ` (bạn đang vượt nhịp ngân sách khoảng ${U.vnd(over)}):`;
      r += '\n' + TIPS[focus].map((x) => `\n• ${x}`).join('');
      if (over > 0 && focus === 'food') r += `\n\n👉 Nấu ăn tại nhà ${Math.ceil(over / 25000)} bữa (tiết kiệm ~25.000đ/bữa so với ăn ngoài) là bù lại được phần vượt.`;
      return { text: r };
    }
    if (/(con bao nhieu|so du|con lai|het tien|du tieu)/.test(q)) {
      const f = forecast(45);
      const perDay = Math.max(0, (bal - U.sum(Sel.upcomingDebts(c.remaining), (d) => d.amount)) / Math.max(1, c.remaining));
      let r = `💰 Số dư ví hiện tại: **${U.vnd(bal)}**.\n\n• Chu kỳ còn ${c.remaining} ngày (đến ${U.fmtDate(c.end)}).\n• Sau khi trừ các khoản sắp phải trả, bạn nên tiêu tối đa **${U.vnd(perDay)}/ngày**.`;
      f.milestones.slice(0, 2).forEach((m) => { r += `\n• Dự báo ${m.label}: ${U.vnd(m.balance)}.`; });
      return { text: r, action: { label: 'Xem dự báo dòng tiền', href: '#/forecast' } };
    }
    if (/(tieu gi|nhieu nhat|di dau|chi vao|tieu vao|phan tich|thong ke)/.test(q)) {
      const total = U.sum(Object.values(byCat));
      if (!total) return { text: '📊 Bạn chưa ghi nhận khoản chi tiêu nào từ lúc bắt đầu dùng. Hãy nhập giao dịch hoặc quét hóa đơn để mình phân tích cơ cấu chi phí giúp bạn nhé!', action: { label: 'Nhập chi tiêu ngay', href: '#/input' } };
      let r = `📊 **Chu kỳ này (${U.fmtDate(c.start)} – ${U.fmtDate(c.end)})** bạn đã chi ${U.vnd(total)}. Nhiều nhất:\n`;
      Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([k, v]) => { r += `\n• **${catInfo(k).name}**: ${U.vnd(v)} (${U.pct(v / total)})`; });
      if (overs.length) r += `\n\n⚠️ Đang vượt nhịp ngân sách: ${overs.map((k) => catInfo(k).name).join(', ')}.`;
      return { text: r };
    }
    if (/(diem|suc khoe|tinh hinh|on khong|danh gia)/.test(q)) {
      if (hs.empty) return { text: '🩺 Chưa đủ dữ liệu để chấm điểm sức khỏe tài chính. Hãy nhập khoản thu/chi đầu tiên hoặc quét hóa đơn để hệ thống bắt đầu đánh giá nhé!', action: { label: 'Nhập giao dịch đầu tiên', href: '#/input' } };
      const weak = [...hs.parts].sort((a, b) => a.value / a.max - b.value / b.max)[0];
      return { text: `🩺 Điểm sức khỏe tài chính: **${hs.score}/100 – ${hs.level.name}**.\n\n${hs.parts.map((p) => `• ${p.name}: ${Math.round(p.value)}/${p.max} – ${p.hint}`).join('\n')}\n\n👉 Điểm yếu nhất: **${weak.name}**. Cải thiện mục này sẽ giúp tăng điểm nhanh nhất.` };
    }
    if (/(muc tieu|laptop|hu|tich luy|de danh)/.test(q)) {
      const gs = Store.state.goals;
      if (!gs.length) return { text: 'Bạn chưa có mục tiêu nào. Hãy tạo một hũ tiết kiệm ở mục **Hũ tiết kiệm** nhé!', action: { label: 'Tạo mục tiêu', href: '#/goals' } };
      return { text: `🐷 **Tiến độ mục tiêu:**\n${gs.map((g) => { const p = goalPlan(g); return `\n• ${g.icon} ${g.name}: ${U.pct(g.saved / g.target)} – cần ${U.vnd(p.perWeek)}/tuần (${U.vnd(p.perMonth)}/tháng) để kịp ${U.fmtDate(g.deadline)}.`; }).join('')}`, action: { label: 'Mở Hũ tiết kiệm', href: '#/goals' } };
    }
    if (/^(chao|hi|hello|xin chao|alo)/.test(q)) return { text: `Chào ${Store.state.settings.name}! 👋 Mình là trợ lý tài chính của bạn. Bạn có thể hỏi mình về số dư, chi tiêu, nợ, mục tiêu tiết kiệm hoặc nhờ mình đánh giá một món đồ trước khi mua.` };
    // thử hiểu như câu ghi chép chi tiêu
    const parsed = parseNatural(question);
    if (parsed.length && !parsed[0].guessedAmount) return { text: `Có vẻ bạn muốn ghi lại giao dịch: **${parsed.map((p) => `${p.note} – ${U.vnd(p.amount)}`).join('; ')}**. Bấm nút bên dưới để lưu nhé.`, record: parsed };
    return { text: 'Mình chưa hiểu câu hỏi lắm 🤔. Bạn thử hỏi:\n\n• "Tôi còn bao nhiêu tiền?"\n• "Tháng này tôi tiêu gì nhiều nhất?"\n• "Nên trả khoản nợ nào trước?"\n• "Mẹo tiết kiệm tiền ăn"\n• "Có nên mua giày 800k không?"' };
  }

  function goalPlan(g) {
    const left = Math.max(0, g.target - g.saved);
    const days = Math.max(1, U.diffDays(g.deadline, U.today()));
    const perWeek = Math.ceil(left / (days / 7) / 1000) * 1000;
    const perMonth = Math.ceil(left / (days / 30) / 1000) * 1000;
    const pctIncome = perMonth / Math.max(1, Sel.monthlyIncome());
    return { left, days, perWeek, perMonth, pctIncome, done: left <= 0 };
  }

  return { categorize, parseAmount, parseDate, parseNatural, extractReceipt, OCR_SAMPLES, suggestCategoryLimits, bucketStatus, forecast, simulatePurchase, healthScore, anomalies, advise, debtPriority, goalPlan, spendingModel, TIPS };
})());
