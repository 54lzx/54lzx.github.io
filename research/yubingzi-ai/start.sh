#!/usr/bin/env bash
# 一键启动 语冰子
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-8000}"
HOST="${HOST:-0.0.0.0}"

exec python3 -m uvicorn app:app --app-dir server --host "$HOST" --port "$PORT"
