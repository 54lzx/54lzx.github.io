"""语冰子 —— FastAPI 主服务：REST API + SSE 流式对话 + 静态前端。"""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import os
import re
import secrets
import time

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import db
import providers
from plugins import all_plugins, find_plugin, resolve_enabled
import templates as tpl_lib

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC_DIR = os.path.join(BASE_DIR, "static")

APP_NAME = "语冰子"
APP_VERSION = "1.7.0"
# 可选主题色（与前端 css/themes.css + js/app.js 中的清单保持一致）
THEMES = [
    "indigo", "blue", "sky", "violet", "purple", "rose", "green", "amber", "slate",
]
AUTH_EXEMPT_PREFIXES = ("/api/health", "/api/auth/")

app = FastAPI(title=APP_NAME, version=APP_VERSION)


@app.on_event("startup")
def _startup() -> None:
    db.init_db()


# ----------------------------------------------------------------- helpers


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def make_title(text: str) -> str:
    t = re.sub(r"[#*`>\-\[\]()]", " ", text or "")
    t = re.sub(r"\s+", " ", t).strip()
    if not t:
        return "新对话"
    return t[:26] + ("…" if len(t) > 26 else "")


def _public_plugin(p: dict) -> dict:
    return {
        "id": p["id"],
        "name": p["name"],
        "icon": p.get("icon") or "🧩",
        "description": p.get("description") or "",
        "command": p.get("command") or "",
        "builtin": bool(p.get("builtin")),
        "order": p.get("order", 99),
    }


# ---------------------------------------------------------- access password


def hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), 120_000
    ).hex()


def make_session_token(settings: dict) -> str:
    """与会话无关的长期令牌：hash(密码哈希 + 盐 + 访问令牌)，改任一项即全部失效。"""
    base = (
        (settings.get("access_password_hash") or "")
        + (settings.get("access_salt") or "")
        + (settings.get("access_token") or "")
    )
    return hmac.new(base.encode(), b"yubingzi-session", hashlib.sha256).hexdigest()


def _bearer_token(req: Request) -> str:
    """从请求中取出用户令牌：X-API-Token 头、Authorization: Bearer、或 ?token=。"""
    token = (req.headers.get("x-api-token") or "").strip()
    if not token:
        auth = req.headers.get("authorization") or ""
        if auth.lower().startswith("bearer "):
            token = auth[7:].strip()
    if not token:
        token = (req.query_params.get("token") or "").strip()
    return token


def is_authorized(req: Request, settings: dict) -> bool:
    """授权判定：设置了访问令牌时需要令牌；否则免登录。"""
    pwd_hash = settings.get("access_password_hash") or ""
    access_token = settings.get("access_token") or ""
    if not pwd_hash and not access_token:
        return True
    # 1) 长效会话 Cookie（登录后签发）
    cookie = req.cookies.get("ybz_session") or ""
    if cookie and hmac.compare_digest(cookie, make_session_token(settings)):
        return True
    # 2) 用户自己填写的访问令牌
    token = _bearer_token(req)
    if token and access_token and hmac.compare_digest(token, access_token):
        return True
    if token and pwd_hash:
        candidate = hash_password(token, settings.get("access_salt", ""))
        if hmac.compare_digest(candidate, pwd_hash):
            return True
    return False


@app.middleware("http")
async def auth_guard(request: Request, call_next):
    path = request.url.path
    if path.startswith("/api/"):
        if not any(path.startswith(p) for p in AUTH_EXEMPT_PREFIXES):
            settings = db.get_settings()
            if not is_authorized(request, settings):
                return JSONResponse({"detail": "需要访问令牌"}, status_code=401)
    return await call_next(request)


@app.get("/api/auth/status")
def auth_status(req: Request) -> dict:
    settings = db.get_settings()
    return {
        "protected": bool(settings.get("access_password_hash") or settings.get("access_token")),
        "authorized": is_authorized(req, settings),
        "token_mode": bool(settings.get("access_token")),
    }


class PasswordRequest(BaseModel):
    password: str


def _set_session_cookie(resp: Response, settings: dict) -> None:
    token = make_session_token(settings)
    # 同源访问：SameSite=Lax；非 HTTPS 时不能带 Secure，否则浏览器丢弃 cookie
    resp.set_cookie(
        key="ybz_session",
        value=token,
        max_age=60 * 60 * 24 * 30,
        httponly=True,
        samesite="lax",
        path="/",
    )


@app.post("/api/auth/login")
def auth_login(req: Request, body: PasswordRequest, response: Response) -> dict:
    settings = db.get_settings()
    pwd_hash = settings.get("access_password_hash") or ""
    access_token = settings.get("access_token") or ""
    provided = (body.password or "").strip()
    if not pwd_hash and not access_token:
        return {"ok": True}
    ok_token = bool(access_token) and hmac.compare_digest(provided, access_token)
    ok_pwd = bool(pwd_hash) and hmac.compare_digest(
        hash_password(provided, settings.get("access_salt", "")), pwd_hash
    )
    if not (ok_token or ok_pwd):
        time.sleep(0.4)
        raise HTTPException(401, "访问令牌不正确")
    _set_session_cookie(response, settings)
    return {"ok": True}


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "name": APP_NAME, "version": app.version}


# ---------------------------------------------------------------- settings


class SettingsPatch(BaseModel):
    provider: str | None = None
    deepseek: dict | None = None
    ollama: dict | None = None
    temperature: float | None = None
    system_prompt: str | None = None
    enabled_plugins: list[str] | None = None
    theme_accent: str | None = None
    theme_mode: str | None = None
    access_password: str | None = None
    access_token: str | None = None


@app.get("/api/settings")
def get_settings() -> dict:
    return db.public_settings(db.get_settings())


@app.put("/api/settings")
def put_settings(patch: SettingsPatch, response: Response) -> dict:
    update: dict = {}
    if patch.provider is not None:
        if patch.provider not in ("deepseek", "ollama"):
            raise HTTPException(400, "provider 只能是 deepseek 或 ollama")
        update["provider"] = patch.provider
    if patch.deepseek is not None:
        ds = patch.deepseek
        if isinstance(ds.get("base_url"), str) and ds["base_url"].strip():
            base = ds["base_url"].strip()
            if not re.match(r"^https?://", base, re.I):
                raise HTTPException(400, "Base URL 需以 http:// 或 https:// 开头")
            update["deepseek_base_url"] = base
        if isinstance(ds.get("model"), str) and ds["model"].strip():
            update["deepseek_model"] = ds["model"].strip()
        key = ds.get("api_key")
        if isinstance(key, str) and key.strip().startswith("••"):
            key = None
        if isinstance(key, str) and key.strip():
            update["deepseek_api_key"] = key.strip()
    if patch.ollama is not None:
        ol = patch.ollama
        if isinstance(ol.get("base_url"), str) and ol["base_url"].strip():
            base = ol["base_url"].strip()
            if not re.match(r"^https?://", base, re.I):
                raise HTTPException(400, "服务地址需以 http:// 或 https:// 开头")
            update["ollama_base_url"] = base
        if isinstance(ol.get("model"), str):
            update["ollama_model"] = ol["model"].strip()
    if patch.temperature is not None:
        update["temperature"] = max(0.0, min(2.0, float(patch.temperature)))
    if patch.system_prompt is not None:
        update["system_prompt"] = patch.system_prompt.strip()
    if patch.enabled_plugins is not None:
        valid = {p["id"] for p in all_plugins()}
        update["enabled_plugins"] = [pid for pid in patch.enabled_plugins if pid in valid]
    if patch.theme_accent is not None:
        if patch.theme_accent not in THEMES:
            raise HTTPException(400, "不支持的主题色")
        update["theme_accent"] = patch.theme_accent
    if patch.theme_mode is not None:
        if patch.theme_mode not in ("dark", "light", "auto"):
            raise HTTPException(400, "theme_mode 只能是 dark / light / auto")
        update["theme_mode"] = patch.theme_mode
    if patch.access_password is not None:
        pwd = patch.access_password
        if pwd == "":
            update["access_password_hash"] = ""
            update["access_salt"] = ""
        else:
            if len(pwd) < 6:
                raise HTTPException(400, "访问令牌至少 6 位")
            if len(pwd) > 64:
                raise HTTPException(400, "访问令牌最多 64 位")
            salt = secrets.token_hex(16)
            update["access_salt"] = salt
            update["access_password_hash"] = hash_password(pwd, salt)
    if patch.access_token is not None:
        tok = patch.access_token.strip()
        if tok == "":
            update["access_token"] = ""
        else:
            if len(tok) < 6:
                raise HTTPException(400, "访问令牌至少 6 位")
            if len(tok) > 128:
                raise HTTPException(400, "访问令牌最多 128 位")
            update["access_token"] = tok
    updated = db.update_settings(update)
    if patch.access_password is not None or patch.access_token is not None:
        if updated.get("access_password_hash") or updated.get("access_token"):
            _set_session_cookie(response, updated)
        else:
            response.delete_cookie("ybz_session", path="/")
    return db.public_settings(updated)


class TestRequest(BaseModel):
    provider: str
    base_url: str | None = None
    api_key: str | None = None


@app.post("/api/settings/test")
async def test_provider(req: TestRequest) -> dict:
    settings = db.get_settings()
    if req.provider == "deepseek":
        key = (req.api_key or "").strip()
        if key.startswith("••") or not key:
            key = settings.get("deepseek_api_key", "")
        cfg = {
            "api_key": key,
            "base_url": (req.base_url or settings.get("deepseek_base_url") or "").strip(),
        }
    elif req.provider == "ollama":
        cfg = {
            "base_url": (req.base_url or settings.get("ollama_base_url") or "").strip(),
        }
    else:
        raise HTTPException(400, "未知的 provider")
    return await providers.test_connection(req.provider, cfg)


@app.get("/api/models")
async def get_models(provider: str = Query("deepseek")) -> dict:
    if provider == "deepseek":
        return {"models": ["deepseek-chat", "deepseek-reasoner"], "error": None}
    if provider == "ollama":
        settings = db.get_settings()
        try:
            models = await providers.list_ollama_models(
                settings.get("ollama_base_url", "")
            )
            return {"models": models, "error": None}
        except providers.ProviderError as exc:
            return {"models": [], "error": str(exc)}
    raise HTTPException(400, "未知的 provider")


# ----------------------------------------------------------------- plugins


class PluginCreate(BaseModel):
    name: str
    icon: str = "🧩"
    description: str = ""
    command: str = ""
    system_prompt: str


@app.get("/api/plugins")
def get_plugins() -> dict:
    enabled = set(db.get_settings().get("enabled_plugins", []))
    return {
        "plugins": [
            {**_public_plugin(p), "enabled": p["id"] in enabled} for p in all_plugins()
        ]
    }


@app.post("/api/plugins")
def create_plugin(body: PluginCreate) -> dict:
    name = body.name.strip()
    prompt = body.system_prompt.strip()
    if not name:
        raise HTTPException(400, "插件名称不能为空")
    if len(name) > 24:
        raise HTTPException(400, "插件名称不能超过 24 个字")
    if not prompt:
        raise HTTPException(400, "系统提示词不能为空")
    if len(prompt) > 4000:
        raise HTTPException(400, "系统提示词过长（最多 4000 字）")

    command = body.command.strip().lower()
    if command and not command.startswith("/"):
        command = "/" + command
    if command and not re.fullmatch(r"/[a-z0-9_\-]{1,20}", command):
        raise HTTPException(400, "触发指令只能包含字母、数字、- 和 _，如 /translate")
    if command:
        for p in all_plugins():
            if (p.get("command") or "").lower() == command:
                raise HTTPException(400, f"指令 {command} 已被插件「{p['name']}」占用")

    plugin = db.create_custom_plugin(
        name=name,
        icon=(body.icon or "🧩").strip()[:4] or "🧩",
        description=body.description.strip()[:200],
        command=command,
        system_prompt=prompt,
    )
    return {**_public_plugin(plugin), "enabled": False}


@app.delete("/api/plugins/{plugin_id}")
def delete_plugin(plugin_id: str) -> dict:
    plugin = find_plugin(plugin_id)
    if not plugin:
        raise HTTPException(404, "插件不存在")
    if plugin.get("builtin"):
        raise HTTPException(400, "内置插件不可删除，可以将其关闭")
    db.delete_custom_plugin(plugin_id)
    settings = db.get_settings()
    enabled = [pid for pid in settings.get("enabled_plugins", []) if pid != plugin_id]
    db.update_settings({"enabled_plugins": enabled})
    return {"ok": True}


# ---------------------------------------------------------- prompt templates


class TemplateCreate(BaseModel):
    name: str
    icon: str = "📝"
    category: str = "其他"
    content: str


class TemplatePatch(BaseModel):
    name: str | None = None
    icon: str | None = None
    category: str | None = None
    content: str | None = None


class MemoryCreate(BaseModel):
    content: str
    tag: str | None = None


MEMORY_MAX_COUNT = 50
MEMORY_MAX_LEN = 500
# 拼进系统提示词时最多带多少条（从新到旧）
MEMORY_PROMPT_LIMIT = 30


def _memory_prompt_block(memories: list[dict]) -> str:
    """把长期记忆卡拼成一段系统提示词；没有记忆时返回空字符串。"""
    lines = []
    for m in memories[:MEMORY_PROMPT_LIMIT]:
        text = (m.get("content") or "").strip()
        if not text:
            continue
        tag = (m.get("tag") or "").strip()
        lines.append(f"- {text}" + (f"（{tag}）" if tag else ""))
    if not lines:
        return ""
    return (
        "【长期记忆】以下是用户明确希望你记住的信息，回答时自然参考，"
        "不要刻意复述，也不要声称自己「查到了记录」：\n" + "\n".join(lines)
    )


def _clean_template_fields(name, icon, category, content) -> dict:
    """校验并整理模板字段（创建与编辑共用）。"""
    out: dict = {}
    if name is not None:
        name = name.strip()
        if not name:
            raise HTTPException(400, "模板名称不能为空")
        if len(name) > 24:
            raise HTTPException(400, "模板名称不能超过 24 个字")
        out["name"] = name
    if icon is not None:
        out["icon"] = (icon or "").strip()[:4] or "📝"
    if category is not None:
        category = (category or "").strip()[:8] or "其他"
        if category not in tpl_lib.CATEGORIES:
            category = "其他"
        out["category"] = category
    if content is not None:
        content = content.strip()
        if not content:
            raise HTTPException(400, "模板内容不能为空")
        if len(content) > 4000:
            raise HTTPException(400, "模板内容过长（最多 4000 字）")
        out["content"] = content
    return out


def _public_template(t: dict) -> dict:
    return {
        "id": t["id"],
        "name": t["name"],
        "icon": t.get("icon") or "📝",
        "category": t.get("category") or "其他",
        "content": t.get("content") or "",
        "builtin": bool(t.get("builtin")),
        "order": t.get("order", 99),
    }


@app.get("/api/templates")
def get_templates() -> dict:
    return {"templates": [_public_template(t) for t in tpl_lib.all_templates()]}


@app.post("/api/templates")
def create_template(body: TemplateCreate) -> dict:
    fields = _clean_template_fields(
        body.name, body.icon, body.category, body.content
    )
    tpl = db.create_custom_template(
        name=fields["name"],
        icon=fields.get("icon", "📝"),
        category=fields.get("category", "其他"),
        content=fields["content"],
    )
    tpl["order"] = 100 + len(db.list_custom_templates()) - 1
    return _public_template(tpl)


@app.put("/api/templates/{template_id}")
def update_template(template_id: str, body: TemplatePatch) -> dict:
    tpl = tpl_lib.find_template(template_id)
    if not tpl:
        raise HTTPException(404, "模板不存在")
    if tpl.get("builtin"):
        raise HTTPException(400, "内置模板不可修改，可以复制内容后新建自定义模板")
    fields = _clean_template_fields(body.name, body.icon, body.category, body.content)
    updated = db.update_custom_template(template_id, **fields)
    if not updated:
        raise HTTPException(404, "模板不存在")
    for t in tpl_lib.all_templates():
        if t["id"] == template_id:
            return _public_template(t)
    return _public_template(updated)


@app.delete("/api/templates/{template_id}")
def delete_template(template_id: str) -> dict:
    tpl = tpl_lib.find_template(template_id)
    if not tpl:
        raise HTTPException(404, "模板不存在")
    if tpl.get("builtin"):
        raise HTTPException(400, "内置模板不可删除")
    db.delete_custom_template(template_id)
    return {"ok": True}


# ------------------------------------------------------------- memories (v1.7)
# 长期记忆卡：用户显式要求 AI 记住的信息；每次对话自动拼进系统提示词。


@app.get("/api/memories")
def get_memories() -> dict:
    return {"memories": db.list_memories()}


@app.post("/api/memories")
def create_memory(body: MemoryCreate) -> dict:
    content = re.sub(r"\s+", " ", body.content or "").strip()
    if not content:
        raise HTTPException(400, "记忆内容不能为空")
    if len(content) > MEMORY_MAX_LEN:
        raise HTTPException(400, f"单条记忆最多 {MEMORY_MAX_LEN} 字")
    if len(db.list_memories()) >= MEMORY_MAX_COUNT:
        raise HTTPException(400, f"记忆卡最多 {MEMORY_MAX_COUNT} 条，请先删掉一些")
    tag = re.sub(r"\s+", " ", body.tag or "").strip()[:12]
    return db.create_memory(content, tag)


@app.delete("/api/memories/{memory_id}")
def remove_memory(memory_id: str) -> dict:
    if not db.delete_memory(memory_id):
        raise HTTPException(404, "记忆不存在")
    return {"ok": True}


# ------------------------------------------------------------ conversations


class ConversationCreate(BaseModel):
    title: str | None = None


class ConversationPatch(BaseModel):
    title: str


@app.get("/api/conversations")
def list_conversations() -> dict:
    return {"conversations": db.list_conversations()}


@app.post("/api/conversations")
def create_conversation(body: ConversationCreate | None = None) -> dict:
    title = ((body.title if body else None) or "新对话").strip()[:60] or "新对话"
    return db.create_conversation(title=title)


@app.get("/api/conversations/{conv_id}")
def get_conversation(conv_id: str) -> dict:
    conv = db.get_conversation(conv_id)
    if not conv:
        raise HTTPException(404, "会话不存在")
    return {"conversation": conv, "messages": db.list_messages(conv_id)}


@app.patch("/api/conversations/{conv_id}")
def patch_conversation(conv_id: str, body: ConversationPatch) -> dict:
    conv = db.get_conversation(conv_id)
    if not conv:
        raise HTTPException(404, "会话不存在")
    title = body.title.strip()[:60]
    if not title:
        raise HTTPException(400, "标题不能为空")
    return db.update_conversation(conv_id, title=title) or {}


@app.delete("/api/conversations/{conv_id}")
def remove_conversation(conv_id: str) -> dict:
    if not db.get_conversation(conv_id):
        raise HTTPException(404, "会话不存在")
    db.delete_conversation(conv_id)
    return {"ok": True}


class BranchRequest(BaseModel):
    message_id: str


@app.post("/api/conversations/{conv_id}/branch")
def branch_conversation(conv_id: str, body: BranchRequest) -> dict:
    """从某条消息处分叉出新会话（复制到这条消息为止的上下文），原会话保持不变。"""
    if not db.get_conversation(conv_id):
        raise HTTPException(404, "会话不存在")
    msg_id = (body.message_id or "").strip()
    if not msg_id:
        raise HTTPException(400, "缺少消息 ID")
    conv = db.branch_conversation(conv_id, msg_id)
    if not conv:
        raise HTTPException(404, "要分叉的消息不存在")
    return {"conversation": conv, "message_count": conv.get("message_count", 0)}


@app.get("/api/search")
def search_conversations(q: str = "", limit: int = 30) -> dict:
    """全文搜索：会话标题 + 全部消息内容，返回带命中摘要和定位消息 ID 的会话结果。"""
    query = re.sub(r"\s+", " ", q or "").strip()[:80]
    if not query:
        return {"query": "", "results": []}
    return {"query": query, "results": db.search_conversations(query, limit)}


# -------------------------------------------------------------------- chat


class ChatRequest(BaseModel):
    conversation_id: str | None = None
    content: str | None = None
    regenerate: bool = False
    plugin_id: str | None = None
    provider: str | None = None
    model: str | None = None
    edit_message_id: str | None = None


@app.post("/api/chat")
async def chat(req: ChatRequest):
    settings = db.get_settings()
    provider = (req.provider or settings.get("provider") or "deepseek").strip()
    if provider not in ("deepseek", "ollama"):
        raise HTTPException(400, "provider 只能是 deepseek 或 ollama")
    model = (req.model or settings.get(f"{provider}_model") or "").strip()
    if provider == "deepseek" and not model:
        model = "deepseek-chat"

    one_shot_id = (req.plugin_id or "").strip() or None
    created = False
    user_msg_id = None

    if req.conversation_id:
        conv = db.get_conversation(req.conversation_id)
        if not conv:
            raise HTTPException(404, "会话不存在（可能已被删除）")
        conv_id = conv["id"]
        title = conv["title"]
    else:
        if req.regenerate:
            raise HTTPException(400, "缺少会话 ID")
        content = (req.content or "").strip()
        if not content:
            raise HTTPException(400, "消息内容不能为空")
        conv = db.create_conversation(
            title=make_title(content), provider=provider, model=model
        )
        conv_id = conv["id"]
        title = conv["title"]
        created = True

    if req.regenerate and req.edit_message_id:
        raise HTTPException(400, "regenerate 与 edit_message_id 不能同时使用")

    if req.edit_message_id:
        # 编辑某条用户消息并重发：保留到这条为止，删掉它之后的所有回复
        content = (req.content or "").strip()
        if not content:
            raise HTTPException(400, "消息内容不能为空")
        if len(content) > 20000:
            raise HTTPException(400, "单条消息过长（最多 20000 字）")
        target = None
        for m in db.list_messages(conv_id):
            if m["id"] == req.edit_message_id:
                target = m
                break
        if not target or target["role"] != "user":
            raise HTTPException(404, "要编辑的消息不存在")
        db.truncate_messages_after(conv_id, target["id"])
        db.update_message_content(target["id"], content)
        if not one_shot_id:
            one_shot_id = target.get("plugin_id") or None
        # 编辑的是第一条用户消息时，按新内容重新生成标题（与首次发送时的自动标题一致）
        first_user = next(
            (m for m in db.list_messages(conv_id) if m["role"] == "user"), None
        )
        if first_user and first_user["id"] == target["id"]:
            title = make_title(content)
            db.update_conversation(conv_id, title=title)
    elif req.regenerate:
        history = db.list_messages(conv_id)
        user_msgs = [m for m in history if m["role"] == "user"]
        if not user_msgs:
            raise HTTPException(400, "当前会话没有可重新生成的内容")
        db.delete_last_assistant_message(conv_id)
        last_user = user_msgs[-1]
        content = last_user["content"]
        if not one_shot_id:
            one_shot_id = last_user.get("plugin_id") or None
    else:
        content = (req.content or "").strip()
        if not content:
            raise HTTPException(400, "消息内容不能为空")
        if len(content) > 20000:
            raise HTTPException(400, "单条消息过长（最多 20000 字）")
        user_msg = db.add_message(
            conv_id, "user", content, plugin_id=one_shot_id
        )
        user_msg_id = user_msg.get("id") if isinstance(user_msg, dict) else None
        # 会话还是默认标题且只有这一条消息时，用首句生成标题
        if title in ("", "新对话") and len(db.list_messages(conv_id)) == 1:
            title = make_title(content)
            db.update_conversation(conv_id, title=title)

    # ---- 组装给模型的消息
    enabled_ids = settings.get("enabled_plugins", []) or []
    used_plugins = resolve_enabled(enabled_ids)
    if one_shot_id:
        p = find_plugin(one_shot_id)
        if p and p["id"] not in [x["id"] for x in used_plugins]:
            used_plugins.append(p)

    system_parts = []
    base_prompt = (settings.get("system_prompt") or "").strip()
    if base_prompt:
        system_parts.append(base_prompt)
    for p in used_plugins:
        system_parts.append(f"【插件：{p['name']}】\n{p['system_prompt']}")
    memory_block = _memory_prompt_block(db.list_memories())
    if memory_block:
        system_parts.append(memory_block)
    messages: list[dict] = []
    if system_parts:
        messages.append({"role": "system", "content": "\n\n".join(system_parts)})

    for m in db.list_messages(conv_id):
        if m["role"] in ("user", "assistant") and (m["content"] or "").strip():
            messages.append({"role": m["role"], "content": m["content"]})

    temperature = float(settings.get("temperature", 1.0))

    async def event_generator():
        content_parts: list[str] = []
        reasoning_parts: list[str] = []
        msg_id = db.new_id("m_")
        saved = False
        t0 = time.time()
        usage = [None, None]

        def persist() -> None:
            nonlocal saved
            if saved:
                return
            saved = True
            text = "".join(content_parts)
            rtext = "".join(reasoning_parts)
            if not text and not rtext:
                return
            try:
                db.add_message(
                    conv_id,
                    "assistant",
                    text,
                    msg_id=msg_id,
                    reasoning=rtext,
                    plugin_id=one_shot_id,
                    provider=provider,
                    model=model,
                    elapsed_ms=int((time.time() - t0) * 1000),
                    prompt_tokens=usage[0],
                    completion_tokens=usage[1],
                )
                db.update_conversation(
                    conv_id, provider=provider, model=model
                )
            except Exception:
                pass

        try:
            yield sse(
                "meta",
                {
                    "conversation_id": conv_id,
                    "title": title,
                    "created": created,
                    "provider": provider,
                    "model": model,
                    "plugins": [
                        {"id": p["id"], "name": p["name"], "icon": p["icon"]}
                        for p in used_plugins
                    ],
                },
            )
            if provider == "deepseek":
                stream = providers.stream_deepseek(
                    api_key=settings.get("deepseek_api_key", ""),
                    base_url=settings.get("deepseek_base_url", ""),
                    model=model,
                    messages=messages,
                    temperature=temperature,
                )
            else:
                stream = providers.stream_ollama(
                    base_url=settings.get("ollama_base_url", ""),
                    model=model,
                    messages=messages,
                    temperature=temperature,
                )
            async for kind, text in stream:
                if kind == "reasoning":
                    reasoning_parts.append(text)
                    yield sse("reasoning", {"content": text})
                elif kind == "content":
                    content_parts.append(text)
                    yield sse("delta", {"content": text})
                elif kind == "usage":
                    # providers 产出的用量提示：text = json 字符串 {"prompt_tokens":..,"completion_tokens":..}
                    try:
                        u = json.loads(text)
                        usage[0] = u.get("prompt_tokens")
                        usage[1] = u.get("completion_tokens")
                    except Exception:
                        pass
            persist()
            yield sse(
                "done",
                {
                    "message_id": msg_id,
                    "conversation_id": conv_id,
                    "title": title,
                    "elapsed_ms": int((time.time() - t0) * 1000),
                    "user_message_id": user_msg_id,
                    "usage": {
                        "prompt_tokens": usage[0],
                        "completion_tokens": usage[1],
                    },
                },
            )
        except providers.ProviderError as exc:
            persist()
            yield sse("error", {"message": str(exc)})
        except asyncio.CancelledError:
            persist()
            raise
        except Exception as exc:  # noqa: BLE001
            persist()
            yield sse(
                "error",
                {"message": f"服务异常：{type(exc).__name__}: {exc}"},
            )
        finally:
            persist()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/stats")
def stats() -> dict:
    return db.get_stats()


# ------------------------------------------------------------------ static

if os.path.isdir(STATIC_DIR):
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


def _render_index() -> str:
    """把主题色、品牌等首屏变量注入 HTML，避免主题闪烁（FOUC）。"""
    index_path = os.path.join(STATIC_DIR, "index.html")
    if not os.path.isfile(index_path):
        raise HTTPException(500, "前端文件缺失")
    with open(index_path, "r", encoding="utf-8") as fh:
        html = fh.read()
    try:
        theme = db.get_settings().get("theme_accent", "indigo")
    except Exception:
        theme = "indigo"
    if theme not in THEMES:
        theme = "indigo"
    return html.replace("__THEME__", theme)


@app.get("/")
def index():
    return Response(
        content=_render_index(),
        media_type="text/html; charset=utf-8",
        headers={"Cache-Control": "no-cache"},
    )


@app.get("/favicon.ico")
def favicon():
    path = os.path.join(STATIC_DIR, "img", "logo-64.png")
    if not os.path.isfile(path):
        raise HTTPException(404)
    return FileResponse(path, media_type="image/png")


@app.get("/manifest.webmanifest")
def manifest():
    data = {
        "name": APP_NAME,
        "short_name": APP_NAME,
        "start_url": "/",
        "display": "standalone",
        "background_color": "#ffffff",
        "theme_color": "#4d6bfe",
        "icons": [
            {"src": "/static/img/logo-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "/static/img/logo-512.png", "sizes": "512x512", "type": "image/png"},
        ],
    }
    return JSONResponse(data, media_type="application/manifest+json")
