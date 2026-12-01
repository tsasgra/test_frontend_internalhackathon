"""SQLite database & file-storage layer for SmartWallet."""
from __future__ import annotations

import calendar
import datetime as dt
import json
import os
import random
import sqlite3
import uuid
from pathlib import Path
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
IS_VERCEL = bool(os.environ.get("VERCEL"))
STORAGE_DIR = Path(os.environ.get("STORAGE_DIR") or ("/tmp/smartwallet_storage" if IS_VERCEL else str(BACKEND_DIR / "storage")))
UPLOADS_DIR = STORAGE_DIR / "uploads"
BACKUPS_DIR = STORAGE_DIR / "backups"
DB_PATH = STORAGE_DIR / "smartwallet.db"
SCHEMA_PATH = BACKEND_DIR / "schema.sql"

CATEGORIES_GROUP = {
    "food": "essential",
    "daily": "essential",
    "clothes": "leisure",
    "cosmetics": "leisure",
    "social": "leisure",
    "health": "essential",
    "education": "education",
    "bills": "fixed",
    "transport": "essential",
    "phone": "fixed",
    "housing": "fixed",
    "club": "education",
    "shopping": "leisure",
    "cafe": "leisure",
    "parking": "essential",
    "debt": "fixed",
    "entertainment": "leisure",
    "other": "essential",
}

DEBT_TYPE_CAT = {
    "rent": "housing",
    "tuition": "education",
    "friend": "debt",
    "bnpl": "debt",
    "credit": "debt",
    "bill": "bills",
    "subscription": "bills",
}


def ensure_dirs() -> None:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    BACKUPS_DIR.mkdir(parents=True, exist_ok=True)


def get_conn() -> sqlite3.Connection:
    ensure_dirs()
    needs_init = not DB_PATH.exists()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    if needs_init:
        conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        seed_demo(conn, empty=True)
        conn.commit()
    else:
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(settings)").fetchall()}
        if cols and "extra_json" not in cols:
            conn.execute("ALTER TABLE settings ADD COLUMN extra_json TEXT DEFAULT '{}'")
            conn.commit()
    return conn


def init_db() -> None:
    ensure_dirs()
    with get_conn() as conn:
        conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        row = conn.execute("SELECT COUNT(*) AS c FROM settings").fetchone()
        if row["c"] == 0:
            seed_demo(conn, empty=True)


def _clamp_dom(year: int, month: int, day: int) -> dt.date:
    while month > 12:
        month -= 12
        year += 1
    while month < 1:
        month += 12
        year -= 1
    last = calendar.monthrange(year, month)[1]
    return dt.date(year, month, min(day, last))


def _add_months(d: dt.date, months: int) -> dt.date:
    return _clamp_dom(d.year, d.month + months, d.day)


def _uid(prefix: str = "") -> str:
    return f"{prefix}{uuid.uuid4().hex[:10]}"


def _suggest_limits(incomes: list[dict], txs: list[dict], debts: list[dict], rule: str = "503020") -> dict[str, int]:
    total_income = sum(i["amount"] for i in incomes) or 5300000
    today = dt.date.today()
    cutoff = (today - dt.timedelta(days=60)).isoformat()
    hist: dict[str, int] = {}
    for t in txs:
        if t["type"] == "expense" and t["date"] >= cutoff:
            hist[t["category"]] = hist.get(t["category"], 0) + t["amount"]

    if rule == "6jars":
        buckets = [
            (0.55, [c for c, g in CATEGORIES_GROUP.items() if g in ("fixed", "essential")]),
            (0.10, ["education"]),
            (0.10, ["shopping", "entertainment"]),
            (0.05, ["social"]),
        ]
    else:
        buckets = [
            (0.50, [c for c, g in CATEGORIES_GROUP.items() if g in ("fixed", "essential", "education")]),
            (0.30, [c for c, g in CATEGORIES_GROUP.items() if g == "leisure"]),
        ]

    limits: dict[str, int] = {c: 0 for c in CATEGORIES_GROUP}
    for pct, cats in buckets:
        tot = sum(hist.get(c, 0) for c in cats)
        for c in cats:
            share = (hist.get(c, 0) / tot) if tot > 0 else (1.0 / len(cats))
            limits[c] = int(round((total_income * pct * share) / 10000.0) * 10000)

    fixed_by_cat: dict[str, int] = {}
    for d in debts:
        if not d.get("paid") and d.get("recurring") != "none" and d.get("direction") == "owe":
            c = DEBT_TYPE_CAT.get(d["type"])
            if c:
                fixed_by_cat[c] = fixed_by_cat.get(c, 0) + d["amount"]
    for c, amt in fixed_by_cat.items():
        if limits.get(c, 0) < amt:
            limits[c] = int(((amt + 9999) // 10000) * 10000)

    max_spend = total_income * sum(p for p, _ in buckets)
    cur_total = sum(limits.values())
    if cur_total > max_spend:
        flex_cats = [c for c in limits if c not in fixed_by_cat]
        flex_sum = sum(limits[c] for c in flex_cats)
        flex_target = max(0.0, max_spend - (cur_total - flex_sum))
        if flex_sum > 0:
            for c in flex_cats:
                limits[c] = int(round((limits[c] * (flex_target / flex_sum)) / 10000.0) * 10000)
    return limits


def build_seed_state(empty: bool = True) -> dict[str, Any]:
    today = dt.date.today()
    if empty:
        return {
            "version": 2,
            "settings": {
                "name": "Bạn",
                "initialBalance": 0,
                "cycleStartDay": min(28, today.day),
                "startedAt": today.isoformat(),
                "theme": "dark",
                "incomes": [],
                "remindDays": 3,
                "customCategories": {},
                "hiddenCategories": [],
            },
            "budget": {"rule": "503020", "categoryLimits": {}},
            "transactions": [],
            "debts": [],
            "goals": [],
            "chat": [],
            "dismissed": [],
        }

    rng = random.Random(2619395)
    rnd = lambda a, b, step=1000: int(round((a + rng.random() * (b - a)) / step) * step)

    incomes = [
        {"id": "inc1", "name": "Bố mẹ gửi tiền", "amount": 3500000, "day": 15, "category": "allowance"},
        {"id": "inc2", "name": "Lương gia sư", "amount": 1800000, "day": 5, "category": "salary"},
    ]

    foods = {
        "b": ["Bánh mì trứng", "Xôi sáng", "Phở bò", "Bún chả sáng"],
        "l": ["Cơm trưa căng tin", "Cơm gà", "Bún bò", "Cơm văn phòng"],
        "d": ["Cơm tối", "Mì xào", "Lẩu với bạn", "Bánh cuốn tối"],
        "s": ["Trà sữa", "Cà phê", "Nước mía", "Ăn vặt cổng trường"],
    }

    txs: list[dict[str, Any]] = []

    def add_tx(d: dt.date, ttype: str, cat: str, amt: float, note: str, src: str = "manual") -> None:
        txs.append({
            "id": f"tx_{len(txs) + 1}_{d.strftime('%Y%m%d')}",
            "date": d.isoformat(),
            "type": ttype,
            "category": cat,
            "amount": int(round(amt / 1000.0) * 1000),
            "note": note,
            "source": src,
            "receiptId": None,
        })

    for i in range(75, -1, -1):
        d = today - dt.timedelta(days=i)
        dom = d.day
        spike = 1.7 if i <= 6 else 1.0
        if rng.random() < 0.78:
            add_tx(d, "expense", "food", rnd(15000, 22000), rng.choice(foods["b"]))
        if rng.random() < 0.88:
            add_tx(d, "expense", "food", rnd(25000, 38000) * (1.35 if spike > 1 else 1), rng.choice(foods["l"]), "nlp" if i == 0 else "manual")
        if rng.random() < 0.55 * spike:
            add_tx(d, "expense", "food", rnd(28000, 50000) * (1.45 if spike > 1 else 1), rng.choice(foods["d"]))
        if rng.random() < 0.25 * spike:
            add_tx(d, "expense", "food", rnd(25000, 42000), rng.choice(foods["s"]), "nlp" if i == 1 else "manual")
        if rng.random() < 0.30:
            add_tx(d, "expense", "transport", rnd(15000, 38000), rng.choice(["Grab đi học", "Be bike", "Gửi xe", "Xe buýt"]))
        if d.weekday() == 6:
            add_tx(d, "expense", "transport", rnd(55000, 75000), "Đổ xăng")
        if rng.random() < 0.06:
            add_tx(d, "expense", "shopping", rnd(99000, 380000), rng.choice(["Áo phông Shopee", "Giày TikTok Shop", "Mỹ phẩm", "Đồ dùng phòng trọ"]), "ocr" if i <= 10 else "manual")
        if rng.random() < 0.07:
            add_tx(d, "expense", "entertainment", rnd(50000, 150000), rng.choice(["Xem phim CGV", "Karaoke", "Nạp game", "Bida với bạn"]))
        if rng.random() < 0.05:
            add_tx(d, "expense", "education", rnd(30000, 150000), rng.choice(["Photo tài liệu", "Mua sách giáo trình", "In slide", "Bút vở"]))
        if rng.random() < 0.025:
            add_tx(d, "expense", "health", rnd(40000, 120000), rng.choice(["Thuốc cảm", "Vitamin C"]))
        if rng.random() < 0.025:
            add_tx(d, "expense", "social", rnd(100000, 200000), rng.choice(["Quà sinh nhật bạn", "Góp liên hoan lớp"]))
        if dom == 15:
            add_tx(d, "income", "allowance", 3500000, "Bố mẹ gửi tiền")
            add_tx(d, "expense", "housing", 1500000, "Tiền trọ", "debt")
            add_tx(d, "saving", "saving", 400000, "Trích vào hũ Laptop mới", "goal")
        if dom == 5:
            add_tx(d, "income", "salary", 1800000, "Lương gia sư")
            add_tx(d, "saving", "saving", 250000, "Trích vào Quỹ khẩn cấp", "goal")
        if dom == 20:
            add_tx(d, "expense", "bills", rnd(200000, 270000), "Tiền điện nước", "debt")
        if dom == 1:
            add_tx(d, "expense", "bills", 70000, "Gói 4G Viettel", "debt")
        if dom == 10:
            add_tx(d, "expense", "debt", 350000, "Trả góp SPayLater - tai nghe", "debt")
        if dom == 28:
            add_tx(d, "expense", "bills", 59000, "Spotify Premium", "debt")

    def next_dom(day: int) -> str:
        x = _clamp_dom(today.year, today.month, day)
        if x < today:
            x = _clamp_dom(today.year, today.month + 1, day)
        return x.isoformat()

    debts = [
        {"id": "d1", "name": "Tiền trọ tháng tới", "type": "rent", "amount": 1500000, "dueDate": next_dom(15), "recurring": "monthly", "direction": "owe", "note": "Chủ trọ: cô Hoa", "penalty": "Phạt 50.000đ/ngày trễ"},
        {"id": "d2", "name": "Nợ bạn Minh (tiền ăn)", "type": "friend", "amount": 200000, "dueDate": (today + dt.timedelta(days=2)).isoformat(), "recurring": "none", "direction": "owe", "note": "Mượn hôm đi ăn lẩu"},
        {"id": "d3", "name": "SPayLater – Tai nghe Bluetooth", "type": "bnpl", "amount": 350000, "dueDate": next_dom(10), "recurring": "installment", "installmentsLeft": 2, "installmentsTotal": 3, "direction": "owe", "interest": 0.0295, "note": "Phí trễ hạn 5%"},
        {"id": "d4", "name": "Học phí học lại môn Giải tích", "type": "tuition", "amount": 1200000, "dueDate": (today + dt.timedelta(days=19)).isoformat(), "recurring": "none", "direction": "owe", "note": "Đóng qua cổng ctt.hust"},
        {"id": "d5", "name": "Spotify Premium", "type": "subscription", "amount": 59000, "dueDate": next_dom(28), "recurring": "monthly", "direction": "owe"},
        {"id": "d6", "name": "Tiền điện nước", "type": "bill", "amount": 250000, "dueDate": next_dom(20), "recurring": "monthly", "direction": "owe"},
        {"id": "d7", "name": "Gói 4G Viettel", "type": "subscription", "amount": 70000, "dueDate": next_dom(1), "recurring": "monthly", "direction": "owe"},
        {"id": "d8", "name": "Lan mượn tiền photo", "type": "friend", "amount": 150000, "dueDate": (today + dt.timedelta(days=5)).isoformat(), "recurring": "none", "direction": "lent"},
    ]
    for d in debts:
        if d["recurring"] != "none" and any(
            t["date"] == d["dueDate"] and t["category"] == DEBT_TYPE_CAT.get(d["type"]) and t["amount"] == d["amount"]
            for t in txs
        ):
            d["dueDate"] = _add_months(dt.date.fromisoformat(d["dueDate"]), 1).isoformat()

    goals = [
        {"id": "g1", "name": "Laptop mới cho đồ án", "icon": "💻", "target": 15000000, "saved": 3200000, "deadline": _add_months(today, 8).isoformat(), "color": "#6366f1", "emergency": False},
        {"id": "g2", "name": "Quỹ khẩn cấp", "icon": "🛟", "target": 5000000, "saved": 1500000, "deadline": _add_months(today, 6).isoformat(), "color": "#22c55e", "emergency": True},
        {"id": "g3", "name": "Học phí kỳ sau", "icon": "🎓", "target": 4000000, "saved": 800000, "deadline": _add_months(today, 4).isoformat(), "color": "#f59e0b", "emergency": False},
    ]

    net_tx = sum(t["amount"] if t["type"] == "income" else -t["amount"] for t in txs)
    initial_balance = max(500000, int(round((2250000 - net_tx) / 10000.0) * 10000))
    limits = _suggest_limits(incomes, txs, debts, "503020")

    return {
        "version": 2,
        "settings": {
            "name": "Phong",
            "initialBalance": initial_balance,
            "cycleStartDay": 15,
            "startedAt": (today - dt.timedelta(days=75)).isoformat(),
            "theme": "dark",
            "incomes": incomes,
            "remindDays": 3,
        },
        "budget": {"rule": "503020", "categoryLimits": limits},
        "transactions": txs,
        "debts": debts,
        "goals": goals,
        "chat": [],
        "dismissed": [],
    }


def import_state(conn: sqlite3.Connection, state: dict[str, Any]) -> None:
    """Replace all structured tables from a frontend state snapshot atomically."""
    s = state.get("settings", {})
    b = state.get("budget", {})

    conn.execute("DELETE FROM transactions")
    conn.execute("DELETE FROM incomes")
    conn.execute("DELETE FROM budget_limits")
    conn.execute("DELETE FROM debts")
    conn.execute("DELETE FROM goals")
    conn.execute("DELETE FROM chat_messages")
    conn.execute("DELETE FROM dismissed_alerts")
    conn.execute("DELETE FROM settings")

    conn.execute(
        """INSERT INTO settings (id, name, initial_balance, cycle_start_day, theme, remind_days, budget_rule, extra_json, updated_at)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?, datetime('now'))""",
        (
            s.get("name", "Bạn"),
            int(s.get("initialBalance", 0)),
            int(s.get("cycleStartDay", min(28, dt.date.today().day))),
            s.get("theme", "dark"),
            int(s.get("remindDays", 3)),
            b.get("rule", "503020"),
            json.dumps({
                "startedAt": s.get("startedAt") or dt.date.today().isoformat(),
                "customCategories": s.get("customCategories", {}),
                "hiddenCategories": s.get("hiddenCategories", []),
            }, ensure_ascii=False),
        ),
    )

    for inc in s.get("incomes", []):
        conn.execute(
            "INSERT INTO incomes (id, name, amount, day, category) VALUES (?, ?, ?, ?, ?)",
            (inc.get("id") or _uid("inc_"), inc["name"], int(inc["amount"]), int(inc["day"]), inc.get("category", "allowance")),
        )

    for cat, lim in (b.get("categoryLimits") or {}).items():
        conn.execute("INSERT INTO budget_limits (category, limit_amount) VALUES (?, ?)", (cat, int(lim or 0)))

    valid_receipts = {r["id"] for r in conn.execute("SELECT id FROM receipts").fetchall()}
    for tx in state.get("transactions", []):
        rid = tx.get("receiptId")
        if rid not in valid_receipts:
            rid = None
        conn.execute(
            """INSERT INTO transactions (id, date, type, category, amount, note, source, receipt_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                tx.get("id") or _uid("tx_"),
                tx["date"],
                tx["type"],
                tx["category"],
                abs(int(tx["amount"])),
                tx.get("note", ""),
                tx.get("source", "manual"),
                rid,
            ),
        )

    for d in state.get("debts", []):
        conn.execute(
            """INSERT INTO debts (id, name, type, amount, due_date, recurring, installments_left, installments_total,
                                  direction, interest, penalty, note, paid, paid_date)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                d.get("id") or _uid("d_"),
                d["name"],
                d["type"],
                abs(int(d["amount"])),
                d["dueDate"],
                d.get("recurring", "none"),
                d.get("installmentsLeft"),
                d.get("installmentsTotal"),
                d.get("direction", "owe"),
                float(d.get("interest") or 0),
                d.get("penalty", ""),
                d.get("note", ""),
                1 if d.get("paid") else 0,
                d.get("paidDate"),
            ),
        )

    for g in state.get("goals", []):
        conn.execute(
            """INSERT INTO goals (id, name, icon, target, saved, deadline, color, emergency)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                g.get("id") or _uid("g_"),
                g["name"],
                g.get("icon", "🎯"),
                abs(int(g["target"])),
                max(0, int(g.get("saved", 0))),
                g["deadline"],
                g.get("color", "#6366f1"),
                1 if g.get("emergency") else 0,
            ),
        )

    for m in state.get("chat", []):
        meta = {k: v for k, v in m.items() if k not in ("role", "text")}
        conn.execute(
            "INSERT INTO chat_messages (role, text, meta_json) VALUES (?, ?, ?)",
            (m["role"], m["text"], json.dumps(meta, ensure_ascii=False)),
        )

    for aid in state.get("dismissed", []):
        conn.execute("INSERT OR IGNORE INTO dismissed_alerts (alert_id) VALUES (?)", (aid,))


def seed_demo(conn: sqlite3.Connection, empty: bool = False) -> dict[str, Any]:
    state = build_seed_state(empty=empty)
    import_state(conn, state)
    return state


def export_state(conn: sqlite3.Connection) -> dict[str, Any]:
    s = conn.execute("SELECT * FROM settings WHERE id = 1").fetchone()
    if not s:
        seed_demo(conn, empty=True)
        s = conn.execute("SELECT * FROM settings WHERE id = 1").fetchone()

    incomes = [dict(r) for r in conn.execute("SELECT id, name, amount, day, category FROM incomes ORDER BY day").fetchall()]
    limits = {r["category"]: r["limit_amount"] for r in conn.execute("SELECT category, limit_amount FROM budget_limits").fetchall()}
    txs = [
        {
            "id": r["id"],
            "date": r["date"],
            "type": r["type"],
            "category": r["category"],
            "amount": r["amount"],
            "note": r["note"],
            "source": r["source"],
            "receiptId": r["receipt_id"],
        }
        for r in conn.execute("SELECT * FROM transactions ORDER BY date ASC, created_at ASC").fetchall()
    ]
    debts = []
    for r in conn.execute("SELECT * FROM debts ORDER BY due_date ASC").fetchall():
        item: dict[str, Any] = {
            "id": r["id"],
            "name": r["name"],
            "type": r["type"],
            "amount": r["amount"],
            "dueDate": r["due_date"],
            "recurring": r["recurring"],
            "direction": r["direction"],
            "interest": r["interest"],
            "penalty": r["penalty"],
            "note": r["note"],
        }
        if r["installments_left"] is not None:
            item["installmentsLeft"] = r["installments_left"]
        if r["installments_total"] is not None:
            item["installmentsTotal"] = r["installments_total"]
        if r["paid"]:
            item["paid"] = True
            item["paidDate"] = r["paid_date"]
        debts.append(item)

    goals = [
        {
            "id": r["id"],
            "name": r["name"],
            "icon": r["icon"],
            "target": r["target"],
            "saved": r["saved"],
            "deadline": r["deadline"],
            "color": r["color"],
            "emergency": bool(r["emergency"]),
        }
        for r in conn.execute("SELECT * FROM goals").fetchall()
    ]

    chat = []
    for r in conn.execute("SELECT role, text, meta_json FROM chat_messages ORDER BY id ASC").fetchall():
        msg = {"role": r["role"], "text": r["text"]}
        try:
            msg.update(json.loads(r["meta_json"] or "{}"))
        except Exception:
            pass
        chat.append(msg)

    dismissed = [r["alert_id"] for r in conn.execute("SELECT alert_id FROM dismissed_alerts").fetchall()]

    extra = {}
    try:
        extra = json.loads(s["extra_json"] or "{}") if "extra_json" in s.keys() else {}
    except Exception:
        extra = {}

    return {
        "version": 2,
        "settings": {
            "name": s["name"],
            "initialBalance": s["initial_balance"],
            "cycleStartDay": s["cycle_start_day"],
            "startedAt": extra.get("startedAt") or dt.date.today().isoformat(),
            "theme": s["theme"],
            "incomes": incomes,
            "remindDays": s["remind_days"],
            "customCategories": extra.get("customCategories", {}),
            "hiddenCategories": extra.get("hiddenCategories", []),
        },
        "budget": {
            "rule": s["budget_rule"],
            "categoryLimits": limits,
        },
        "transactions": txs,
        "debts": debts,
        "goals": goals,
        "chat": chat,
        "dismissed": dismissed,
    }


def storage_stats(conn: sqlite3.Connection) -> dict[str, Any]:
    ensure_dirs()
    db_size = DB_PATH.stat().st_size if DB_PATH.exists() else 0
    upload_files = [p for p in UPLOADS_DIR.iterdir() if p.is_file()]
    backup_files = [p for p in BACKUPS_DIR.iterdir() if p.is_file() and p.suffix == ".json"]
    uploads_size = sum(p.stat().st_size for p in upload_files)
    backups_size = sum(p.stat().st_size for p in backup_files)
    counts = {
        "transactions": conn.execute("SELECT COUNT(*) FROM transactions").fetchone()[0],
        "debts": conn.execute("SELECT COUNT(*) FROM debts").fetchone()[0],
        "goals": conn.execute("SELECT COUNT(*) FROM goals").fetchone()[0],
        "receipts": conn.execute("SELECT COUNT(*) FROM receipts").fetchone()[0],
        "backups": len(backup_files),
    }
    return {
        "engine": f"SQLite {sqlite3.sqlite_version}",
        "dbPath": "/tmp/smartwallet_storage/smartwallet.db" if IS_VERCEL else "backend/storage/smartwallet.db",
        "ephemeral": IS_VERCEL,
        "dbSizeBytes": db_size,
        "uploadsSizeBytes": uploads_size,
        "backupsSizeBytes": backups_size,
        "totalSizeBytes": db_size + uploads_size + backups_size,
        "counts": counts,
    }


def create_backup(conn: sqlite3.Connection, label: str = "") -> dict[str, Any]:
    ensure_dirs()
    state = export_state(conn)
    ts = dt.datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_label = "".join(c for c in label if c.isalnum() or c in "-_")[:24]
    fname = f"snapshot_{ts}{('_' + safe_label) if safe_label else ''}.json"
    path = BACKUPS_DIR / fname
    payload = {
        "createdAt": dt.datetime.now().isoformat(timespec="seconds"),
        "label": label or "Sao lưu thủ công",
        "stats": {
            "transactions": len(state["transactions"]),
            "debts": len(state["debts"]),
            "goals": len(state["goals"]),
        },
        "state": state,
    }
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return {
        "name": fname,
        "label": payload["label"],
        "createdAt": payload["createdAt"],
        "sizeBytes": path.stat().st_size,
        "stats": payload["stats"],
    }


def list_backups() -> list[dict[str, Any]]:
    ensure_dirs()
    out = []
    for p in sorted(BACKUPS_DIR.glob("*.json"), key=lambda x: x.stat().st_mtime, reverse=True):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            out.append({
                "name": p.name,
                "label": data.get("label", p.stem),
                "createdAt": data.get("createdAt", dt.datetime.fromtimestamp(p.stat().st_mtime).isoformat(timespec="seconds")),
                "sizeBytes": p.stat().st_size,
                "stats": data.get("stats", {}),
            })
        except Exception:
            continue
    return out
