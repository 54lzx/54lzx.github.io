"""语冰子 —— 根目录启动入口（`python app.py`，与 `bash start.sh` 等价）。

内部会带上 `server/` 目录，再以 uvicorn 启动 FastAPI 应用，供云端/脚本一键拉起。
"""
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SERVER = os.path.join(ROOT, "server")
if SERVER not in sys.path:
    sys.path.insert(0, SERVER)
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

import uvicorn  # noqa: E402

if __name__ == "__main__":
    uvicorn.run(
        "app:app",
        host=os.environ.get("HOST", "0.0.0.0"),
        port=int(os.environ.get("PORT", "8000")),
        app_dir=SERVER,
    )
