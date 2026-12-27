# 语冰子 · Yubingzi AI

配合 DeepSeek 官方 API 与本地 Ollama 使用的 AI 对话助手（研究栏目的可交互实验成果）。

## 在 GitHub Pages 上直接体验（浏览器直连版）

GitHub Pages 只托管静态文件、没有后端，因此本目录附带 `static/js/static-adapter.js`：
它在浏览器内实现与原后端一致的 `/api/*` 约定，让这页不用服务器也能真正用起来。

- 打开 `index.html` → 「设置」里填 **DeepSeek API Key**（可选修改 Base URL / 模型）→ 保存即可对话；
- API Key 与历史对话**只保存在当前浏览器的 localStorage**，由浏览器直接请求
  `https://api.deepseek.com`（该接口已开启 CORS），不经过任何第三方服务器；
- 也支持填本地 Ollama 地址（如 `http://localhost:11434`），但需要让 Ollama 允许跨域：
  启动前设置环境变量 `OLLAMA_ORIGINS=*`，再 `ollama serve`；
- 内置 5 个插件、自定义插件、**13 个提示词模板 + 自定义模板（v1.5）**、**对话全文搜索（v1.6）**、**长期记忆 · 对话分叉 · 提示词体检（v1.7）**、编辑重发、停止生成、重新生成、重命名/删除、
  Markdown 导出、用量统计、深色/浅色/跟随系统均可使用；
- 对话全文搜索（v1.6）：侧栏搜索框连历史消息正文一起搜，结果给出关键词高亮的命中摘要与命中处数，点击直接打开会话并定位、高亮那条消息；
- 长期记忆（v1.7）：侧栏「记忆」里写下背景与偏好（存在 localStorage），每次对话自动带进系统提示词，不在聊天记录里显示；
- 对话分叉（v1.7）：任意助手回复上点「分叉」，把到这条回复为止的上下文复制成一个新对话（标题带「分支 · 」），原对话保持不变；
- 提示词体检（v1.7）：输入时在输入框上方实时打分并列出问题，可一键「补上」背景 / 输出要求；纯本地规则，不发请求、不上传内容；
- 提示词模板：输入框「模板」按钮打开浮层（按分类、可搜索），点选即填入；正文里的 `{{内容}}` 会替换成
  输入框已输入的文字（为空时占位符变成提示并被选中）；「管理模板」里可新建 / 编辑 / 删除自定义模板，存 `localStorage`；
- 没有访问令牌 / 多设备同步（那是带后端完整版的能力）。

> 静态版没有服务器，请勿在公共电脑上保存 API Key；清除浏览器站点数据会清空本地设置与对话。

## 本地运行完整版（带服务器）

本目录同时附带 `server/`（FastAPI + SQLite、SSE 流式、深度思考折叠、多会话、Markdown、插件、统计、编辑重发、导出等）与 `app.py` / `start.sh` 入口：

```bash
pip install -r requirements.txt
PORT=8000 python app.py      # 或 bash start.sh
```

打开 http://localhost:8000 即可使用完整功能（API Key 保存在服务端数据库，支持访问令牌保护与多设备同步）。

## 结构说明

- `index.html`、`static/`：前端（相对路径引用，无需构建）；
- `static/js/app.js`：由 `build.mjs` 构建；本目录副本只把 API 基址改为 `./api`；
- `static/js/static-adapter.js`：静态直连适配器（仅本目录使用）；
- `static/js/static-builtins.js`：内置插件与提示词模板数据（由 `tools/gen_static_builtins.py` 生成）；
- `server/`、`app.py`、`start.sh`、`requirements.txt`：带后端的完整版源码。
