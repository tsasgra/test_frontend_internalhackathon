PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL DEFAULT 'Phong',
    initial_balance INTEGER NOT NULL DEFAULT 1500000,
    cycle_start_day INTEGER NOT NULL DEFAULT 15,
    theme TEXT NOT NULL DEFAULT 'dark',
    remind_days INTEGER NOT NULL DEFAULT 3,
    budget_rule TEXT NOT NULL DEFAULT '503020',
    extra_json TEXT DEFAULT '{}',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS incomes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    amount INTEGER NOT NULL,
    day INTEGER NOT NULL,
    category TEXT NOT NULL DEFAULT 'allowance'
);

CREATE TABLE IF NOT EXISTS budget_limits (
    category TEXT PRIMARY KEY,
    limit_amount INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS receipts (
    id TEXT PRIMARY KEY,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    ocr_text TEXT DEFAULT '',
    parsed_json TEXT DEFAULT '{}',
    tx_id TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense', 'income', 'saving')),
    category TEXT NOT NULL,
    amount INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'manual',
    receipt_id TEXT DEFAULT NULL REFERENCES receipts(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date DESC);
CREATE INDEX IF NOT EXISTS idx_tx_type_cat ON transactions(type, category);

CREATE TABLE IF NOT EXISTS debts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    recurring TEXT NOT NULL DEFAULT 'none',
    installments_left INTEGER,
    installments_total INTEGER,
    direction TEXT NOT NULL DEFAULT 'owe' CHECK (direction IN ('owe', 'lent')),
    interest REAL DEFAULT 0,
    penalty TEXT DEFAULT '',
    note TEXT DEFAULT '',
    paid INTEGER NOT NULL DEFAULT 0,
    paid_date TEXT DEFAULT NULL
);
CREATE INDEX IF NOT EXISTS idx_debts_due ON debts(due_date);

CREATE TABLE IF NOT EXISTS goals (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT '🎯',
    target INTEGER NOT NULL,
    saved INTEGER NOT NULL DEFAULT 0,
    deadline TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#6366f1',
    emergency INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL CHECK (role IN ('user', 'bot')),
    text TEXT NOT NULL,
    meta_json TEXT DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS dismissed_alerts (
    alert_id TEXT PRIMARY KEY
);
