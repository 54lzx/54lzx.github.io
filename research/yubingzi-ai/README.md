# 语冰子 · Yubingzi AI

配合 DeepSeek 官方 API 与本地 Ollama 使用的 AI 对话助手（研究栏目的可交互实验成果）。

- **纯静态浏览**：`index.html` + `static/` 即完整前端界面（本目录内相对路径引用，无需构建）。
- **完整功能**：本目录同时附带 `server/`（FastAPI + SQLite、SSE 流式、深度思考折叠、多会话、Markdown、插件、统计、编辑重发、导出等）与 `app.py` / `start.sh` 入口，在本地安装依赖后：

```bash
pip install -r requirements.txt
PORT=8000 python app.py      # 或 bash start.sh
```

然后打开 http://localhost:8000 即可使用对话与设置（GitHub Pages 仅托管静态文件，不运行后端）。

> 说明：`static/js/app.js` 中 API 基址已改为相对路径 `./api`，静态托管时页面可正常渲染，服务能力需自备后端。
