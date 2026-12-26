"""插件注册中心：自动发现 plugins/ 目录下的内置插件，并合并数据库中的自定义插件。"""
from __future__ import annotations

import importlib
import os
import pkgutil

import db

_BUILTIN_CACHE: list[dict] | None = None


def load_builtin_plugins() -> list[dict]:
    global _BUILTIN_CACHE
    if _BUILTIN_CACHE is not None:
        return _BUILTIN_CACHE

    plugins: list[dict] = []
    pkg_dir = os.path.dirname(os.path.abspath(__file__))
    for mod in pkgutil.iter_modules([pkg_dir]):
        if mod.name.startswith("_"):
            continue
        module = importlib.import_module(f"{__name__}.{mod.name}")
        meta = getattr(module, "PLUGIN", None)
        if not isinstance(meta, dict) or not meta.get("id"):
            continue
        item = {
            "id": meta["id"],
            "name": meta.get("name", meta["id"]),
            "icon": meta.get("icon", "🧩"),
            "description": meta.get("description", ""),
            "command": meta.get("command", ""),
            "system_prompt": meta.get("system_prompt", ""),
            "order": meta.get("order", 99),
            "builtin": True,
        }
        plugins.append(item)
    plugins.sort(key=lambda p: p.get("order", 99))
    _BUILTIN_CACHE = plugins
    return plugins


def all_plugins() -> list[dict]:
    """内置 + 自定义，附带 order 字段方便前端排序。"""
    builtin = [dict(p) for p in load_builtin_plugins()]
    custom = db.list_custom_plugins()
    for i, p in enumerate(custom):
        p["order"] = 100 + i
    return builtin + custom


def find_plugin(plugin_id: str) -> dict | None:
    if not plugin_id:
        return None
    for p in all_plugins():
        if p["id"] == plugin_id:
            return p
    return None


def resolve_enabled(enabled_ids: list[str]) -> list[dict]:
    result = []
    for p in all_plugins():
        if p["id"] in (enabled_ids or []):
            result.append(p)
    return result
