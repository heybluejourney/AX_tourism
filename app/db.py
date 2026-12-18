"""SQLite 저장소. 상품은 고칠 때마다 version 이 올라가고, 예전 초안은 '이전 버전'이 된다."""
import json
import sqlite3
from pathlib import Path

from app.config import DB_PATH, STATUS_OLD

SCHEMA = """
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    version INTEGER NOT NULL DEFAULT 1,
    data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS drafts (
    id INTEGER PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id),
    product_version INTEGER NOT NULL,
    channel TEXT NOT NULL,
    text TEXT NOT NULL,
    generated_by TEXT NOT NULL,
    status TEXT NOT NULL,
    issues TEXT NOT NULL,
    approved INTEGER NOT NULL DEFAULT 0
);
"""


def connect(path: Path = DB_PATH) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    return conn


def add_product(conn, data: dict) -> int:
    cur = conn.execute("INSERT INTO products (data) VALUES (?)", (json.dumps(data, ensure_ascii=False),))
    conn.commit()
    return cur.lastrowid


def get_product(conn, product_id: int) -> dict | None:
    row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
    if row is None:
        return None
    return {"id": row["id"], "version": row["version"], **json.loads(row["data"])}


def update_product(conn, product_id: int, data: dict) -> int:
    """값이 바뀌면 버전을 올리고, 승인됐던 초안도 다시 승인받게 한다."""
    conn.execute(
        "UPDATE products SET data = ?, version = version + 1 WHERE id = ?",
        (json.dumps(data, ensure_ascii=False), product_id),
    )
    conn.execute(
        "UPDATE drafts SET status = ?, approved = 0 WHERE product_id = ?",
        (STATUS_OLD, product_id),
    )
    conn.commit()
    return get_product(conn, product_id)["version"]


def add_draft(conn, d: dict) -> int:
    cur = conn.execute(
        "INSERT INTO drafts (product_id, product_version, channel, text, generated_by, status, issues)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        (d["product_id"], d["product_version"], d["channel"], d["text"], d["generated_by"],
         d["status"], json.dumps(d["issues"], ensure_ascii=False)),
    )
    conn.commit()
    return cur.lastrowid


def get_draft(conn, draft_id: int) -> dict | None:
    row = conn.execute("SELECT * FROM drafts WHERE id = ?", (draft_id,)).fetchone()
    return _draft(row) if row else None


def list_drafts(conn, product_id: int) -> list[dict]:
    rows = conn.execute("SELECT * FROM drafts WHERE product_id = ? ORDER BY id", (product_id,)).fetchall()
    return [_draft(r) for r in rows]


def approve_draft(conn, draft_id: int) -> None:
    conn.execute("UPDATE drafts SET approved = 1 WHERE id = ?", (draft_id,))
    conn.commit()


def _draft(row) -> dict:
    d = dict(row)
    d["issues"] = json.loads(d["issues"])
    d["approved"] = bool(d["approved"])
    return d
