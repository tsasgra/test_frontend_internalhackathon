"""SmartWallet Backend API & Storage Server (Flask + SQLite + File Vault)."""
from __future__ import annotations

import datetime as dt
import io
import json
import os
import re
import uuid
from pathlib import Path

from flask import Flask, jsonify, request, send_file, send_from_directory
from PIL import Image
from werkzeug.utils import secure_filename

import db

ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}
MAX_UPLOAD_BYTES = (4 * 1024 * 1024) if db.IS_VERCEL else (10 * 1024 * 1024)
SAFE_BACKUP_RE = re.compile(r"^[A-Za-z0-9_\-]+\.json$")

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES


@app.errorhandler(413)
def handle_too_large(_err):
    mb = MAX_UPLOAD_BYTES // (1024 * 1024)
    return jsonify({"error": f"Ảnh quá lớn (giới hạn tối đa {mb}MB)"}), 413


@app.after_request
def add_cors(resp):
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    return resp


@app.route("/api/<path:_any>", methods=["OPTIONS"])
def handle_options(_any):
    return ("", 204)


# ---------------- Health & Storage Telemetry ----------------

@app.get("/api/health")
def api_health():
    with db.get_conn() as conn:
        stats = db.storage_stats(conn)
    return jsonify({"ok": True, "service": "SmartWallet API", "storage": stats})


@app.get("/api/storage/stats")
def api_storage_stats():
    with db.get_conn() as conn:
        return jsonify(db.storage_stats(conn))


# ---------------- Full State Sync ----------------

@app.get("/api/state")
def api_get_state():
    with db.get_conn() as conn:
        return jsonify(db.export_state(conn))


@app.put("/api/state")
def api_put_state():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or "transactions" not in payload or "settings" not in payload:
        return jsonify({"error": "Invalid state payload"}), 400
    with db.get_conn() as conn:
        db.import_state(conn, payload)
        state = db.export_state(conn)
    return jsonify(state)


@app.post("/api/state/reset")
def api_reset_state():
    body = request.get_json(silent=True) or {}
    empty = bool(body.get("empty", False))
    with db.get_conn() as conn:
        state = db.seed_demo(conn, empty=empty)
    return jsonify(state)


# ---------------- Transactions CRUD ----------------

@app.get("/api/transactions")
def api_list_transactions():
    q = (request.args.get("q") or "").strip().lower()
    ttype = request.args.get("type")
    cat = request.args.get("category")
    date_from = request.args.get("from")
    date_to = request.args.get("to")

    sql = "SELECT * FROM transactions WHERE 1=1"
    params: list = []
    if ttype and ttype != "all":
        sql += " AND type = ?"
        params.append(ttype)
    if cat and cat != "all":
        sql += " AND category = ?"
        params.append(cat)
    if date_from:
        sql += " AND date >= ?"
        params.append(date_from)
    if date_to:
        sql += " AND date <= ?"
        params.append(date_to)
    sql += " ORDER BY date DESC, created_at DESC"

    with db.get_conn() as conn:
        rows = conn.execute(sql, params).fetchall()
    items = [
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
        for r in rows
        if not q or q in (r["note"] or "").lower() or q in (r["category"] or "").lower()
    ]
    return jsonify({"items": items, "count": len(items)})


@app.post("/api/transactions")
def api_create_transaction():
    body = request.get_json(silent=True) or {}
    amount = abs(int(body.get("amount") or 0))
    if amount <= 0:
        return jsonify({"error": "Số tiền phải lớn hơn 0"}), 400
    tx_id = body.get("id") or f"tx_{uuid.uuid4().hex[:10]}"
    ttype = body.get("type", "expense")
    if ttype not in ("expense", "income", "saving"):
        return jsonify({"error": "Loại giao dịch không hợp lệ"}), 400
    date_str = body.get("date") or dt.date.today().isoformat()
    category = body.get("category") or ("saving" if ttype == "saving" else "other")
    note = str(body.get("note") or "").strip()
    source = str(body.get("source") or "manual")
    receipt_id = body.get("receiptId")

    with db.get_conn() as conn:
        if receipt_id:
            r = conn.execute("SELECT id FROM receipts WHERE id = ?", (receipt_id,)).fetchone()
            if not r:
                receipt_id = None
        conn.execute(
            """INSERT OR REPLACE INTO transactions (id, date, type, category, amount, note, source, receipt_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (tx_id, date_str, ttype, category, amount, note, source, receipt_id),
        )
        if receipt_id:
            conn.execute("UPDATE receipts SET tx_id = ? WHERE id = ?", (tx_id, receipt_id))

    return jsonify({
        "id": tx_id,
        "date": date_str,
        "type": ttype,
        "category": category,
        "amount": amount,
        "note": note,
        "source": source,
        "receiptId": receipt_id,
    }), 201


@app.put("/api/transactions/<tx_id>")
def api_update_transaction(tx_id: str):
    body = request.get_json(silent=True) or {}
    with db.get_conn() as conn:
        row = conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone()
        if not row:
            return jsonify({"error": "Không tìm thấy giao dịch"}), 404
        date_str = body.get("date", row["date"])
        ttype = body.get("type", row["type"])
        category = body.get("category", row["category"])
        amount = abs(int(body.get("amount", row["amount"])))
        note = body.get("note", row["note"])
        conn.execute(
            "UPDATE transactions SET date=?, type=?, category=?, amount=?, note=? WHERE id=?",
            (date_str, ttype, category, amount, note, tx_id),
        )
    return jsonify({"id": tx_id, "date": date_str, "type": ttype, "category": category, "amount": amount, "note": note})


@app.delete("/api/transactions/<tx_id>")
def api_delete_transaction(tx_id: str):
    with db.get_conn() as conn:
        conn.execute("UPDATE receipts SET tx_id = NULL WHERE tx_id = ?", (tx_id,))
        cur = conn.execute("DELETE FROM transactions WHERE id = ?", (tx_id,))
        if cur.rowcount == 0:
            return jsonify({"error": "Không tìm thấy giao dịch"}), 404
    return jsonify({"deleted": tx_id})


# ---------------- Debts CRUD & Atomic Pay ----------------

@app.post("/api/debts/<debt_id>/pay")
def api_pay_debt(debt_id: str):
    with db.get_conn() as conn:
        d = conn.execute("SELECT * FROM debts WHERE id = ?", (debt_id,)).fetchone()
        if not d:
            return jsonify({"error": "Không tìm thấy khoản nợ"}), 404
        is_lent = d["direction"] == "lent"
        cat = "other_income" if is_lent else db.DEBT_TYPE_CAT.get(d["type"], "debt")
        tx_id = f"tx_{uuid.uuid4().hex[:10]}"
        today_str = dt.date.today().isoformat()
        conn.execute(
            """INSERT INTO transactions (id, date, type, category, amount, note, source)
               VALUES (?, ?, ?, ?, ?, ?, 'debt')""",
            (tx_id, today_str, "income" if is_lent else "expense", cat, d["amount"], f"{'Thu nợ: ' if is_lent else ''}{d['name']}"),
        )
        due = dt.date.fromisoformat(d["due_date"])
        if d["recurring"] == "monthly":
            conn.execute("UPDATE debts SET due_date = ? WHERE id = ?", (db._add_months(due, 1).isoformat(), debt_id))
        elif d["recurring"] == "installment" and (d["installments_left"] or 1) > 1:
            conn.execute(
                "UPDATE debts SET installments_left = ?, due_date = ? WHERE id = ?",
                ((d["installments_left"] or 1) - 1, db._add_months(due, 1).isoformat(), debt_id),
            )
        else:
            conn.execute("UPDATE debts SET paid = 1, paid_date = ? WHERE id = ?", (today_str, debt_id))
        state = db.export_state(conn)
    return jsonify({"txId": tx_id, "state": state})


# ---------------- Receipt Storage Vault (Kho lưu trữ hóa đơn) ----------------

@app.get("/api/receipts")
def api_list_receipts():
    with db.get_conn() as conn:
        rows = conn.execute(
            """SELECT r.*, t.note AS tx_note, t.amount AS tx_amount, t.date AS tx_date, t.category AS tx_category
               FROM receipts r
               LEFT JOIN transactions t ON t.id = r.tx_id
               ORDER BY r.created_at DESC"""
        ).fetchall()
    items = []
    for r in rows:
        parsed = {}
        try:
            parsed = json.loads(r["parsed_json"] or "{}")
        except Exception:
            pass
        items.append({
            "id": r["id"],
            "originalName": r["original_name"],
            "mimeType": r["mime_type"],
            "sizeBytes": r["size_bytes"],
            "ocrText": r["ocr_text"] or "",
            "parsed": parsed,
            "txId": r["tx_id"],
            "txNote": r["tx_note"],
            "txAmount": r["tx_amount"],
            "txDate": r["tx_date"],
            "txCategory": r["tx_category"],
            "fileUrl": f"/api/receipts/{r['id']}/file",
            "createdAt": r["created_at"],
        })
    return jsonify({"items": items, "count": len(items)})


@app.post("/api/receipts")
def api_upload_receipt():
    db.ensure_dirs()
    file = request.files.get("file")
    if not file or not file.filename:
        return jsonify({"error": "Thiếu tệp ảnh hóa đơn"}), 400

    orig = secure_filename(file.filename) or "receipt.png"
    ext = Path(orig).suffix.lower() or ".png"
    if ext not in ALLOWED_IMAGE_EXTS:
        return jsonify({"error": "Chỉ hỗ trợ ảnh PNG, JPG, WEBP, GIF, BMP"}), 400

    raw = file.read()
    if not raw or len(raw) > MAX_UPLOAD_BYTES:
        return jsonify({"error": "Dung lượng ảnh không hợp lệ (tối đa 10MB)"}), 400

    # Validate actual image bytes via Pillow
    try:
        with Image.open(io.BytesIO(raw)) as img:
            img.verify()
    except Exception:
        return jsonify({"error": "Tệp tải lên không phải là ảnh hợp lệ"}), 400

    rid = f"rcpt_{uuid.uuid4().hex[:12]}"
    stored_name = f"{rid}{ext}"
    dest = db.UPLOADS_DIR / stored_name
    dest.write_bytes(raw)

    ocr_text = request.form.get("ocrText", "")
    parsed_json = request.form.get("parsedJson", "{}")
    tx_id = request.form.get("txId") or None
    mime = file.mimetype or "image/png"

    with db.get_conn() as conn:
        conn.execute(
            """INSERT INTO receipts (id, original_name, stored_name, mime_type, size_bytes, ocr_text, parsed_json, tx_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (rid, orig, stored_name, mime, len(raw), ocr_text, parsed_json, tx_id),
        )
        if tx_id:
            conn.execute("UPDATE transactions SET receipt_id = ? WHERE id = ?", (rid, tx_id))

    return jsonify({
        "id": rid,
        "originalName": orig,
        "mimeType": mime,
        "sizeBytes": len(raw),
        "fileUrl": f"/api/receipts/{rid}/file",
        "txId": tx_id,
    }), 201


@app.patch("/api/receipts/<rid>")
def api_patch_receipt(rid: str):
    body = request.get_json(silent=True) or {}
    with db.get_conn() as conn:
        row = conn.execute("SELECT * FROM receipts WHERE id = ?", (rid,)).fetchone()
        if not row:
            return jsonify({"error": "Không tìm thấy hóa đơn"}), 404
        ocr_text = body.get("ocrText", row["ocr_text"])
        parsed_json = json.dumps(body["parsed"], ensure_ascii=False) if "parsed" in body else row["parsed_json"]
        tx_id = body.get("txId", row["tx_id"])
        conn.execute(
            "UPDATE receipts SET ocr_text = ?, parsed_json = ?, tx_id = ? WHERE id = ?",
            (ocr_text, parsed_json, tx_id, rid),
        )
        if tx_id:
            conn.execute("UPDATE transactions SET receipt_id = ? WHERE id = ?", (rid, tx_id))
    return jsonify({"id": rid, "txId": tx_id})


@app.get("/api/receipts/<rid>/file")
def api_get_receipt_file(rid: str):
    with db.get_conn() as conn:
        row = conn.execute("SELECT stored_name, mime_type, original_name FROM receipts WHERE id = ?", (rid,)).fetchone()
    if not row:
        return jsonify({"error": "Không tìm thấy ảnh hóa đơn"}), 404
    path = db.UPLOADS_DIR / row["stored_name"]
    if not path.exists():
        return jsonify({"error": "Tệp ảnh không tồn tại trên ổ đĩa"}), 404
    return send_file(path, mimetype=row["mime_type"], download_name=row["original_name"])


@app.delete("/api/receipts/<rid>")
def api_delete_receipt(rid: str):
    with db.get_conn() as conn:
        row = conn.execute("SELECT stored_name FROM receipts WHERE id = ?", (rid,)).fetchone()
        if not row:
            return jsonify({"error": "Không tìm thấy hóa đơn"}), 404
        conn.execute("UPDATE transactions SET receipt_id = NULL WHERE receipt_id = ?", (rid,))
        conn.execute("DELETE FROM receipts WHERE id = ?", (rid,))
    path = db.UPLOADS_DIR / row["stored_name"]
    if path.exists():
        path.unlink(missing_ok=True)
    return jsonify({"deleted": rid})


# ---------------- Server Backup Vault (Kho sao lưu snapshot) ----------------

@app.get("/api/backups")
def api_list_backups():
    items = db.list_backups()
    return jsonify({"items": items, "count": len(items)})


@app.post("/api/backups")
def api_create_backup():
    body = request.get_json(silent=True) or {}
    label = str(body.get("label") or "Sao lưu thủ công").strip()[:60]
    with db.get_conn() as conn:
        meta = db.create_backup(conn, label=label)
    return jsonify(meta), 201


@app.get("/api/backups/<name>/download")
def api_download_backup(name: str):
    if not SAFE_BACKUP_RE.match(name):
        return jsonify({"error": "Tên tệp không hợp lệ"}), 400
    path = db.BACKUPS_DIR / name
    if not path.exists():
        return jsonify({"error": "Không tìm thấy bản sao lưu"}), 404
    return send_file(path, mimetype="application/json", as_attachment=True, download_name=name)


@app.post("/api/backups/<name>/restore")
def api_restore_backup(name: str):
    if not SAFE_BACKUP_RE.match(name):
        return jsonify({"error": "Tên tệp không hợp lệ"}), 400
    path = db.BACKUPS_DIR / name
    if not path.exists():
        return jsonify({"error": "Không tìm thấy bản sao lưu"}), 404
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
        state = payload.get("state", payload)
        with db.get_conn() as conn:
            db.import_state(conn, state)
            restored = db.export_state(conn)
        return jsonify(restored)
    except Exception as exc:
        return jsonify({"error": f"Khôi phục thất bại: {exc}"}), 400


@app.delete("/api/backups/<name>")
def api_delete_backup(name: str):
    if not SAFE_BACKUP_RE.match(name):
        return jsonify({"error": "Tên tệp không hợp lệ"}), 400
    path = db.BACKUPS_DIR / name
    if not path.exists():
        return jsonify({"error": "Không tìm thấy bản sao lưu"}), 404
    path.unlink(missing_ok=True)
    return jsonify({"deleted": name})


# ---------------- Static Frontend Hosting ----------------

@app.get("/")
def serve_index():
    return send_from_directory(db.PROJECT_ROOT, "index.html")


@app.get("/<path:filename>")
def serve_static(filename: str):
    # Only allow public frontend assets (css/, js/, index.html)
    allowed = filename == "index.html" or filename.startswith(("css/", "js/"))
    if not allowed:
        return jsonify({"error": "Not found"}), 404
    target = db.PROJECT_ROOT / filename
    if target.is_file():
        return send_from_directory(db.PROJECT_ROOT, filename)
    return jsonify({"error": "Not found"}), 404


if __name__ == "__main__":
    db.init_db()
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    print(f"SmartWallet Server running at http://{host}:{port}")
    print(f"SQLite DB: {db.DB_PATH}")
    print(f"Receipt Vault: {db.UPLOADS_DIR}")
    print(f"Backup Vault: {db.BACKUPS_DIR}")
    app.run(host=host, port=port, debug=False)
