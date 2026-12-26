"""内置提示词模板（Prompt 模板）。

模板是把常用场景的提示词固化下来：在输入框点「模板」即可填进去，
正文里的 `{{内容}}` 占位符会被输入框里已有的文字替换；输入框为空时占位符被选中，
用户直接打字即可覆盖。内置模板只读，自定义模板存在 SQLite 的 templates 表。
"""
from __future__ import annotations

import db

# 分类按此顺序展示
CATEGORIES = ["写作", "编程", "学习", "效率", "其他"]

TEMPLATES: list[dict] = [
    {
        "id": "tpl_polish",
        "name": "文章润色",
        "icon": "✍️",
        "category": "写作",
        "order": 1,
        "content": (
            "请帮我润色下面这段文字，使表达更通顺、准确、得体，保持原意与原有信息量：\n\n"
            "{{内容}}\n\n"
            "要求：先给出润色后的完整版本，再用 2–3 条简短说明主要改了什么。"
        ),
    },
    {
        "id": "tpl_email",
        "name": "工作邮件",
        "icon": "📧",
        "category": "写作",
        "order": 2,
        "content": (
            "请帮我写一封工作邮件，邮件要说明的事情是：{{内容}}。\n"
            "要求：给出主题 + 称呼 + 背景 + 具体诉求 + 礼貌结尾；语气专业得体，篇幅克制，"
            "并在最后附一个更简短的三行版本。"
        ),
    },
    {
        "id": "tpl_summary",
        "name": "内容总结",
        "icon": "📝",
        "category": "写作",
        "order": 3,
        "content": (
            "请总结下面的内容：\n\n{{内容}}\n\n"
            "输出格式：先用一句话概括（不超过 50 字），再列 3–6 条核心要点，"
            "保留关键数字、日期和人名，不要编造原文没有的信息。"
        ),
    },
    {
        "id": "tpl_translate",
        "name": "中英翻译",
        "icon": "🌐",
        "category": "写作",
        "order": 4,
        "content": (
            "请把下面的内容翻译成地道的英文（如果原文是英文则译为中文）：\n\n{{内容}}\n\n"
            "要求：先给译文，保留原文段落与格式；语气与原文一致，专有名词首次出现时括注原文；"
            "不要添加「译文：」之类的前缀。"
        ),
    },
    {
        "id": "tpl_xhs",
        "name": "小红书文案",
        "icon": "📣",
        "category": "写作",
        "order": 5,
        "content": (
            "请把下面这个主题/素材改写成一条小红书风格的文案：{{内容}}\n"
            "要求：吸睛标题（带 1–2 个 emoji）、口语化分点正文、结尾互动引导，并附 3–5 个话题标签。"
        ),
    },
    {
        "id": "tpl_review",
        "name": "代码审查",
        "icon": "🔍",
        "category": "编程",
        "order": 6,
        "content": (
            "请审查下面的代码：\n\n{{内容}}\n\n"
            "按「问题 → 影响 → 修复建议」列出潜在的 Bug、性能问题与安全隐患，"
            "最后给出改进后的完整代码。只指出真实存在的问题，不确定的地方要说明。"
        ),
    },
    {
        "id": "tpl_debug",
        "name": "报错排查",
        "icon": "🐛",
        "category": "编程",
        "order": 7,
        "content": (
            "我的程序报错了，请帮我定位原因并给出修复步骤。报错信息与相关代码：\n\n{{内容}}\n\n"
            "请先解释报错含义和最可能的根因，再给出修改后的代码，并说明如何验证已修复。"
        ),
    },
    {
        "id": "tpl_code_explain",
        "name": "代码解释",
        "icon": "💡",
        "category": "编程",
        "order": 8,
        "content": (
            "请解释下面这段代码：\n\n{{内容}}\n\n"
            "要求：逐段说明它做了什么、关键实现思路、时间与空间复杂度，并给一个最小的调用示例。"
        ),
    },
    {
        "id": "tpl_concept",
        "name": "概念讲解",
        "icon": "🎓",
        "category": "学习",
        "order": 9,
        "content": (
            "请用通俗易懂的语言和生活中的类比，由浅入深地讲解「{{内容}}」。\n"
            "要求：先讲它解决什么问题，再讲核心原理，最后出 2 道小练习（附答案与解析）。"
        ),
    },
    {
        "id": "tpl_study_plan",
        "name": "学习计划",
        "icon": "🗓️",
        "category": "学习",
        "order": 10,
        "content": (
            "我想学习「{{内容}}」，请为我制定一份可执行的学习计划。\n"
            "要求：按阶段给出目标与每周安排、每个阶段推荐的学习资源类型、以及自测方式；"
            "如果信息不够，先问我 1–2 个关键问题。"
        ),
    },
    {
        "id": "tpl_weekly",
        "name": "周报生成",
        "icon": "📊",
        "category": "效率",
        "order": 11,
        "content": (
            "请根据我下面零散的工作记录，整理成一份结构清晰的周报：\n\n{{内容}}\n\n"
            "包含四部分：本周完成、进展与数据、问题与风险、下周计划。语言简洁、条理清楚，"
            "不要编造我没提到的数据。"
        ),
    },
    {
        "id": "tpl_meeting",
        "name": "会议纪要",
        "icon": "🗒️",
        "category": "效率",
        "order": 12,
        "content": (
            "请把下面的会议记录整理成会议纪要：\n\n{{内容}}\n\n"
            "包含：会议主题、关键讨论点、决议事项、待办行动项（负责人 + 截止时间，如有）。"
        ),
    },
    {
        "id": "tpl_brainstorm",
        "name": "头脑风暴",
        "icon": "🧠",
        "category": "效率",
        "order": 13,
        "content": (
            "围绕「{{内容}}」帮我做一次头脑风暴：\n"
            "给出 8–10 个有差异化的想法，每个想法用一两句话说明亮点与潜在风险，最后挑出最值得先试的 2 个。"
        ),
    },
]


def builtin_templates() -> list[dict]:
    """内置模板（只读），附带 builtin=True。"""
    items = []
    for t in sorted(TEMPLATES, key=lambda x: x.get("order", 99)):
        items.append(
            {
                "id": t["id"],
                "name": t["name"],
                "icon": t.get("icon", "📝"),
                "category": t.get("category", "其他"),
                "content": t["content"],
                "order": t.get("order", 99),
                "builtin": True,
            }
        )
    return items


def all_templates() -> list[dict]:
    """内置 + 自定义；自定义按创建时间排在后面。"""
    builtin = builtin_templates()
    custom = db.list_custom_templates()
    for i, t in enumerate(custom):
        t["order"] = 100 + i
    return builtin + custom


def find_template(template_id: str) -> dict | None:
    if not template_id:
        return None
    for t in all_templates():
        if t["id"] == template_id:
            return t
    return None
