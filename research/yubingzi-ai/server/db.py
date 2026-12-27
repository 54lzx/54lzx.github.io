"""SQLite 持久层：设置、会话、消息、自定义插件、提示词模板。"""
from __future__ import annotations

import json
import os
import re
import sqlite3
import time
import uuid
from contextlib import contextmanager

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.environ.get("APP_DATA_DIR") or os.path.join(
    os.path.dirname(BASE_DIR), "data"
)
DB_PATH = os.path.join(DATA_DIR, "app.db")

DEFAULT_SETTINGS = {
    "provider": "deepseek",
    "deepseek_api_key": "",
    "deepseek_base_url": "https://api.deepseek.com",
    "deepseek_model": "deepseek-chat",
    "ollama_base_url": "http://localhost:11434",
    "ollama_model": "",
    "temperature": 1.0,
    "system_prompt": (
        "你是一个乐于助人的 AI 助手。回答要准确、清晰、有条理，"
        "必要时使用 Markdown（标题、列表、表格、代码块）组织内容。"
    ),
    "enabled_plugins": [],
    "theme_accent": "indigo",
    # 外观：dark（默认）/ light / auto（跟随系统）
    "theme_mode": "dark",
    "access_password_hash": "",
    "access_salt": "",
    # 用户自己粘贴/设置的访问令牌（Bearer token）明文保存，用于 X-API-Token 校验
    "access_token": "",
}


def now_ms() -> int:
    return int(time.time() * 1000)


def new_id(prefix: str = "") -> str:
    return prefix + uuid.uuid4().hex[:12]


@contextmanager
def get_db():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode=WAL")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_db() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT
            );
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                provider TEXT,
                model TEXT
            );
            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL DEFAULT '',
                reasoning TEXT NOT NULL DEFAULT '',
                created_at INTEGER NOT NULL,
                plugin_id TEXT,
                provider TEXT,
                model TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_messages_conv
                ON messages(conversation_id, created_at);
            CREATE TABLE IF NOT EXISTS plugins (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                icon TEXT DEFAULT '🧩',
                description TEXT DEFAULT '',
                command TEXT DEFAULT '',
                system_prompt TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS templates (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                icon TEXT DEFAULT '📝',
                category TEXT DEFAULT '其他',
                content TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS memories (
                id TEXT PRIMARY KEY,
                content TEXT NOT NULL,
                tag TEXT DEFAULT '',
                created_at INTEGER NOT NULL
            );
            """
        )
        # v1.3：消息补充耗时 / token 用量，旧库自动补列
        cols = {r["name"] for r in db.execute("PRAGMA table_info(messages)").fetchall()}
        for col, ddl in (
            ("elapsed_ms", "INTEGER"),
            ("prompt_tokens", "INTEGER"),
            ("completion_tokens", "INTEGER"),
        ):
            if col not in cols:
                try:
                    db.execute(f"ALTER TABLE messages ADD COLUMN {col} {ddl}")
                except Exception:
                    pass


# ---------------------------------------------------------------- settings


def get_settings() -> dict:
    settings = dict(DEFAULT_SETTINGS)
    with get_db() as db:
        rows = db.execute("SELECT key, value FROM settings").fetchall()
    for row in rows:
        if row["key"] not in DEFAULT_SETTINGS:
            continue
        try:
            settings[row["key"]] = json.loads(row["value"])
        except (TypeError, ValueError):
            settings[row["key"]] = row["value"]
    return settings


def update_settings(patch: dict) -> dict:
    current = get_settings()
    with get_db() as db:
        for key, value in patch.items():
            if key not in DEFAULT_SETTINGS:
                continue
            db.execute(
                "INSERT INTO settings(key, value) VALUES(?, ?) "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (key, json.dumps(value, ensure_ascii=False)),
            )
    return {**current, **{k: v for k, v in patch.items() if k in DEFAULT_SETTINGS}}


def public_settings(settings: dict) -> dict:
    key = settings.get("deepseek_api_key") or ""
    return {
        "provider": settings.get("provider", "deepseek"),
        "deepseek": {
            "base_url": settings.get("deepseek_base_url", ""),
            "model": settings.get("deepseek_model", "deepseek-chat"),
            "api_key_set": bool(key),
            "api_key_hint": key[-4:] if len(key) >= 4 else "",
        },
        "ollama": {
            "base_url": settings.get("ollama_base_url", ""),
            "model": settings.get("ollama_model", ""),
        },
        "temperature": settings.get("temperature", 1.0),
        "system_prompt": settings.get("system_prompt", ""),
        "enabled_plugins": settings.get("enabled_plugins", []),
        "theme_accent": settings.get("theme_accent", "indigo"),
        "access_protected": bool(settings.get("access_password_hash") or settings.get("access_token")),
        "access_token_set": bool(settings.get("access_token")),
        "theme_mode": settings.get("theme_mode") or "dark",
    }


# ----------------------------------------------------------- conversations


def list_conversations() -> list[dict]:
    with get_db() as db:
        rows = db.execute(
            "SELECT c.id, c.title, c.created_at, c.updated_at, c.provider, c.model, "
            "(SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count "
            "FROM conversations c ORDER BY c.updated_at DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def get_conversation(conv_id: str) -> dict | None:
    with get_db() as db:
        row = db.execute("SELECT * FROM conversations WHERE id = ?", (conv_id,)).fetchone()
    return dict(row) if row else None


def create_conversation(title: str = "新对话", provider: str = "", model: str = "") -> dict:
    conv_id = new_id("c_")
    ts = now_ms()
    with get_db() as db:
        db.execute(
            "INSERT INTO conversations(id, title, created_at, updated_at, provider, model) "
            "VALUES(?, ?, ?, ?, ?, ?)",
            (conv_id, title, ts, ts, provider, model),
        )
    return {
        "id": conv_id,
        "title": title,
        "created_at": ts,
        "updated_at": ts,
        "provider": provider,
        "model": model,
        "message_count": 0,
    }


def update_conversation(conv_id: str, **fields) -> dict | None:
    allowed = {"title", "updated_at", "provider", "model"}
    updates = {k: v for k, v in fields.items() if k in allowed and v is not None}
    if not updates:
        return get_conversation(conv_id)
    sets = ", ".join(f"{k} = ?" for k in updates)
    with get_db() as db:
        db.execute(
            f"UPDATE conversations SET {sets} WHERE id = ?",
            (*updates.values(), conv_id),
        )
    return get_conversation(conv_id)


def delete_conversation(conv_id: str) -> None:
    with get_db() as db:
        db.execute("DELETE FROM messages WHERE conversation_id = ?", (conv_id,))
        db.execute("DELETE FROM conversations WHERE id = ?", (conv_id,))


# ----------------------------------------------------------- full-text search


def snippet_for(text: str, query: str, radius: int = 44) -> str:
    """把命中位置前后的内容压成一行摘要（折叠空白，两端按需加省略号）。"""
    flat = re.sub(r"\s+", " ", text or "").strip()
    needle = (query or "").strip().lower()
    idx = flat.lower().find(needle) if needle else -1
    if idx < 0:
        cut = radius * 2
        return flat[:cut] + ("…" if len(flat) > cut else "")
    start = max(0, idx - radius)
    end = min(len(flat), idx + len(needle) + radius)
    return ("…" if start > 0 else "") + flat[start:end] + ("…" if end < len(flat) else "")


def search_conversations(query: str, limit: int = 30) -> list[dict]:
    """同时搜会话标题与消息正文（英文不区分大小写），返回会话级命中结果。

    关键词里的 % 和 _ 按字面量处理，不当 SQL 通配符。
    """
    q = re.sub(r"\s+", " ", query or "").strip()
    if not q:
        return []
    try:
        limit = int(limit)
    except (TypeError, ValueError):
        limit = 30
    limit = max(1, min(limit, 100))
    needle = q.lower()
    escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    pattern = f"%{escaped}%"
    with get_db() as db:
        convs = db.execute(
            "SELECT id, title, provider, model, created_at, updated_at FROM conversations"
        ).fetchall()
        msg_rows = db.execute(
            "SELECT id, conversation_id, role, content FROM messages "
            "WHERE content LIKE ? ESCAPE '\\' ORDER BY created_at ASC, rowid ASC",
            (pattern,),
        ).fetchall()
        counts = {
            r["conversation_id"]: r["n"]
            for r in db.execute(
                "SELECT conversation_id, COUNT(*) AS n FROM messages GROUP BY conversation_id"
            ).fetchall()
        }
    hits: dict[str, list] = {}
    for m in msg_rows:
        # SQLite LIKE 仅对 ASCII 不区分大小写，这里用 Python lower 再核对，确保与摘要一致
        if needle in (m["content"] or "").lower():
            hits.setdefault(m["conversation_id"], []).append(m)
    results: list[dict] = []
    for c in convs:
        title = c["title"] or "新对话"
        title_match = needle in title.lower()
        conv_hits = hits.get(c["id"], [])
        if not title_match and not conv_hits:
            continue
        first = conv_hits[0] if conv_hits else None
        results.append(
            {
                "id": c["id"],
                "title": title,
                "provider": c["provider"] or "",
                "model": c["model"] or "",
                "created_at": c["created_at"],
                "updated_at": c["updated_at"],
                "message_count": int(counts.get(c["id"], 0)),
                "title_match": title_match,
                "match_count": len(conv_hits),
                "message_id": first["id"] if first else None,
                "role": first["role"] if first else None,
                "snippet": snippet_for(first["content"], q) if first else "",
            }
        )
    results.sort(key=lambda r: (r["updated_at"] or 0, r["match_count"]), reverse=True)
    return results[:limit]


# ---------------------------------------------------------------- messages


def list_messages(conv_id: str) -> list[dict]:
    with get_db() as db:
        rows = db.execute(
            "SELECT id, conversation_id, role, content, reasoning, created_at, "
            "plugin_id, provider, model, elapsed_ms, prompt_tokens, completion_tokens "
            "FROM messages "
            "WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC",
            (conv_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def add_message(
    conv_id: str,
    role: str,
    content: str,
    *,
    msg_id: str | None = None,
    reasoning: str = "",
    plugin_id: str | None = None,
    provider: str | None = None,
    model: str | None = None,
    created_at: int | None = None,
    elapsed_ms: int | None = None,
    prompt_tokens: int | None = None,
    completion_tokens: int | None = None,
) -> dict:
    msg_id = msg_id or new_id("m_")
    ts = created_at or now_ms()
    with get_db() as db:
        db.execute(
            "INSERT INTO messages(id, conversation_id, role, content, reasoning, "
            "created_at, plugin_id, provider, model, elapsed_ms, prompt_tokens, "
            "completion_tokens) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (msg_id, conv_id, role, content, reasoning, ts, plugin_id,
             provider, model, elapsed_ms, prompt_tokens, completion_tokens),
        )
        db.execute(
            "UPDATE conversations SET updated_at = ? WHERE id = ?", (now_ms(), conv_id)
        )
    return {
        "id": msg_id,
        "conversation_id": conv_id,
        "role": role,
        "content": content,
        "reasoning": reasoning,
        "created_at": ts,
        "plugin_id": plugin_id,
        "provider": provider,
        "model": model,
        "elapsed_ms": elapsed_ms,
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
    }


def truncate_messages_after(conv_id: str, message_id: str) -> int:
    """删除指定消息之后（不含它自己）的全部消息，用于「编辑重发」。返回删除条数。"""
    with get_db() as db:
        row = db.execute(
            "SELECT rowid AS rid FROM messages WHERE id = ? AND conversation_id = ?",
            (message_id, conv_id),
        ).fetchone()
        if not row:
            return 0
        cur = db.execute(
            "DELETE FROM messages WHERE conversation_id = ? AND rowid > ?",
            (conv_id, row["rid"]),
        )
        db.execute(
            "UPDATE conversations SET updated_at = ? WHERE id = ?", (now_ms(), conv_id)
        )
        return cur.rowcount or 0


def update_message_content(message_id: str, content: str) -> None:
    with get_db() as db:
        db.execute("UPDATE messages SET content = ? WHERE id = ?", (content, message_id))


def delete_last_assistant_message(conv_id: str) -> str | None:
    """删除会话中最后一条 assistant 消息，返回被删除消息的 id。"""
    with get_db() as db:
        row = db.execute(
            "SELECT id FROM messages WHERE conversation_id = ? AND role = 'assistant' "
            "ORDER BY created_at DESC, rowid DESC LIMIT 1",
            (conv_id,),
        ).fetchone()
        if not row:
            return None
        db.execute("DELETE FROM messages WHERE id = ?", (row["id"],))
    return row["id"]


# ----------------------------------------------------------- custom plugins


def list_custom_plugins() -> list[dict]:
    with get_db() as db:
        rows = db.execute(
            "SELECT id, name, icon, description, command, system_prompt, created_at "
            "FROM plugins ORDER BY created_at ASC"
        ).fetchall()
    items = []
    for r in rows:
        d = dict(r)
        d["builtin"] = False
        items.append(d)
    return items


def create_custom_plugin(
    name: str, icon: str, description: str, command: str, system_prompt: str
) -> dict:
    plugin_id = new_id("custom_")
    with get_db() as db:
        db.execute(
            "INSERT INTO plugins(id, name, icon, description, command, system_prompt, "
            "created_at) VALUES(?, ?, ?, ?, ?, ?, ?)",
            (plugin_id, name, icon or "🧩", description, command, system_prompt, now_ms()),
        )
    return {
        "id": plugin_id,
        "name": name,
        "icon": icon or "🧩",
        "description": description,
        "command": command,
        "system_prompt": system_prompt,
        "builtin": False,
    }


def delete_custom_plugin(plugin_id: str) -> bool:
    with get_db() as db:
        cur = db.execute("DELETE FROM plugins WHERE id = ?", (plugin_id,))
    return cur.rowcount > 0


# ------------------------------------------------------- custom templates


def list_custom_templates() -> list[dict]:
    with get_db() as db:
        rows = db.execute(
            "SELECT id, name, icon, category, content, created_at "
            "FROM templates ORDER BY created_at ASC, rowid ASC"
        ).fetchall()
    items = []
    for r in rows:
        d = dict(r)
        d["builtin"] = False
        items.append(d)
    return items


def create_custom_template(
    name: str, icon: str, category: str, content: str
) -> dict:
    template_id = new_id("tpl_")
    ts = now_ms()
    with get_db() as db:
        db.execute(
            "INSERT INTO templates(id, name, icon, category, content, created_at) "
            "VALUES(?, ?, ?, ?, ?, ?)",
            (template_id, name, icon or "📝", category or "其他", content, ts),
        )
    return {
        "id": template_id,
        "name": name,
        "icon": icon or "📝",
        "category": category or "其他",
        "content": content,
        "created_at": ts,
        "builtin": False,
    }


def update_custom_template(template_id: str, **fields) -> dict | None:
    allowed = {"name", "icon", "category", "content"}
    updates = {k: v for k, v in fields.items() if k in allowed and v is not None}
    if not updates:
        return None
    sets = ", ".join(f"{k} = ?" for k in updates)
    with get_db() as db:
        cur = db.execute(
            f"UPDATE templates SET {sets} WHERE id = ?",
            (*updates.values(), template_id),
        )
    if not cur.rowcount:
        return None
    for t in list_custom_templates():
        if t["id"] == template_id:
            return t
    return None


def delete_custom_template(template_id: str) -> bool:
    with get_db() as db:
        cur = db.execute("DELETE FROM templates WHERE id = ?", (template_id,))
    return cur.rowcount > 0


# ------------------------------------------------------------- memories (v1.7)
# 长期记忆卡：用户明确要求 AI 记住的事实 / 偏好，发消息时会拼进系统提示词。


def list_memories() -> list[dict]:
    with get_db() as db:
        rows = db.execute(
            "SELECT id, content, tag, created_at FROM memories "
            "ORDER BY created_at DESC, rowid DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def create_memory(content: str, tag: str = "") -> dict:
    memory_id = new_id("mem_")
    ts = now_ms()
    with get_db() as db:
        db.execute(
            "INSERT INTO memories(id, content, tag, created_at) VALUES(?, ?, ?, ?)",
            (memory_id, content, tag or "", ts),
        )
    return {"id": memory_id, "content": content, "tag": tag or "", "created_at": ts}


def delete_memory(memory_id: str) -> bool:
    with get_db() as db:
        cur = db.execute("DELETE FROM memories WHERE id = ?", (memory_id,))
    return cur.rowcount > 0


# --------------------------------------------------------------- branch (v1.7)


def branch_conversation(conv_id: str, message_id: str) -> dict | None:
    """从某条消息处「分叉」出一个新会话：复制原会话到这条消息（含）为止的全部内容。"""
    src = get_conversation(conv_id)
    if not src:
        return None
    rows = list_messages(conv_id)
    cut = None
    for i, m in enumerate(rows):
        if m["id"] == message_id:
            cut = i
            break
    if cut is None:
        return None
    title = ("分支 · " + (src.get("title") or "新对话")).strip()[:60]
    new_conv = create_conversation(
        title=title, provider=src.get("provider") or "", model=src.get("model") or ""
    )
    for m in rows[: cut + 1]:
        add_message(
            new_conv["id"],
            m["role"],
            m["content"] or "",
            reasoning=m.get("reasoning") or "",
            plugin_id=m.get("plugin_id"),
            provider=m.get("provider"),
            model=m.get("model"),
            elapsed_ms=m.get("elapsed_ms"),
            prompt_tokens=m.get("prompt_tokens"),
            completion_tokens=m.get("completion_tokens"),
        )
    copied = cut + 1
    new_conv["message_count"] = copied
    return new_conv


# ---------------------------------------------------------------- stats


def get_stats() -> dict:
    """总览统计：会话数、消息数、字符数、估算 tokens、按模型分布、最近 7 天活跃。"""
    with get_db() as db:
        convs = db.execute("SELECT COUNT(*) AS n FROM conversations").fetchone()["n"]
        msg = db.execute(
            "SELECT COUNT(*) AS n, "
            "COALESCE(SUM(length(content)), 0) AS chars, "
            "COALESCE(SUM(CASE WHEN role = 'assistant' THEN 1 ELSE 0 END), 0) AS assistant_n, "
            "COALESCE(SUM(COALESCE(completion_tokens, 0)), 0) AS comp_tokens "
            "FROM messages"
        ).fetchone()
        user_n = db.execute(
            "SELECT COUNT(*) AS n FROM messages WHERE role = 'user'"
        ).fetchone()["n"]
        by_model = db.execute(
            "SELECT COALESCE(NULLIF(model, ''), '未记录') AS model, COUNT(*) AS n "
            "FROM messages WHERE role = 'assistant' GROUP BY model ORDER BY n DESC LIMIT 6"
        ).fetchall()
        days = db.execute(
            "SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch', 'localtime') AS d, "
            "COUNT(*) AS n FROM messages WHERE role = 'user' GROUP BY d ORDER BY d DESC LIMIT 7"
        ).fetchall()
        plugins_n = db.execute("SELECT COUNT(*) AS n FROM plugins").fetchone()["n"]
    chars = int(msg["chars"] or 0)
    # 粗估：中文约 1 字 ≈ 1 token，英文约 4 字符 ≈ 1 token，取折中 1.6 字符/token
    est_tokens = int(chars / 1.6)
    return {
        "conversations": int(convs or 0),
        "messages": int(msg["n"] or 0),
        "user_messages": int(user_n or 0),
        "assistant_messages": int(msg["assistant_n"] or 0),
        "chars": chars,
        "est_tokens": est_tokens,
        "by_model": [{"model": r["model"], "count": r["n"]} for r in by_model],
        "active_days": [{"date": r["d"], "count": r["n"]} for r in reversed(days)],
        "custom_plugins": int(plugins_n or 0),
    }
