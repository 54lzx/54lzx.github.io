#!/usr/bin/env python3
"""生成 static/js/static-builtins.js（静态直连版内置插件 + 提示词模板）。

用法：python3 tools/gen_static_builtins.py
数据源：server/plugins/*.py（内置插件）与 server/templates.py（内置模板）。
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "server"))

from plugins import load_builtin_plugins  # noqa: E402
import templates as tpl_lib  # noqa: E402


def main() -> None:
    plugins = [
        {
            "id": p["id"],
            "name": p["name"],
            "icon": p.get("icon", "🧩"),
            "description": p.get("description", ""),
            "command": p.get("command", ""),
            "system_prompt": p.get("system_prompt", ""),
            "order": p.get("order", 99),
            "builtin": True,
        }
        for p in load_builtin_plugins()
    ]
    templates = tpl_lib.builtin_templates()
    out = (
        "/* 语冰子 · 静态直连版内置插件与提示词模板"
        "（由 server/plugins 与 server/templates.py 生成，勿手改） */\n"
        "window.__YBZ_BUILTIN_PLUGINS__ = "
        + json.dumps(plugins, ensure_ascii=False)
        + ";\n"
        "window.__YBZ_BUILTIN_TEMPLATES__ = "
        + json.dumps(templates, ensure_ascii=False)
        + ";\n"
    )
    path = os.path.join(ROOT, "static", "js", "static-builtins.js")
    with open(path, "w", encoding="utf-8") as f:
        f.write(out)
    print(
        f"wrote {path} ({len(out)} bytes): "
        f"{len(plugins)} plugins, {len(templates)} templates"
    )


if __name__ == "__main__":
    main()
