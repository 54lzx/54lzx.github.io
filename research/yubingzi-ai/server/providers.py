"""模型服务接入：DeepSeek 官方 API（OpenAI 兼容）与本地 Ollama。"""
from __future__ import annotations

import json
from typing import AsyncIterator

import httpx

DEFAULT_TIMEOUT = httpx.Timeout(15.0, connect=10.0, read=600.0, write=30.0)


class ProviderError(Exception):
    """面向用户可读的错误。"""


def _chat_endpoint(base_url: str) -> str:
    base = (base_url or "").strip().rstrip("/")
    if not base:
        base = "https://api.deepseek.com"
    if base.endswith("/chat/completions"):
        return base
    return base + "/chat/completions"


def _parse_http_error(status: int, body: str) -> str:
    message = ""
    try:
        data = json.loads(body)
        err = data.get("error")
        if isinstance(err, dict):
            message = err.get("message") or ""
        elif isinstance(err, str):
            message = err
        if not message:
            message = data.get("message") or data.get("detail") or ""
    except Exception:
        message = (body or "").strip()[:300]

    hints = {
        400: "请求参数有误",
        401: "API Key 无效或未授权，请检查设置",
        402: "账户余额不足，请前往 DeepSeek 开放平台充值",
        403: "没有访问权限",
        404: "接口地址或模型不存在，请检查 Base URL / 模型名称",
        422: "请求参数格式错误",
        429: "请求过于频繁或并发超限，请稍后再试",
        500: "模型服务内部错误，请稍后重试",
        502: "模型服务网关错误，请稍后重试",
        503: "模型服务繁忙，请稍后重试",
        504: "模型服务超时，请稍后重试",
    }
    hint = hints.get(status, f"请求失败（HTTP {status}）")
    detail = f"：{message}" if message else ""
    return f"{hint}{detail}"


def _connect_error(exc: Exception, url: str, provider: str) -> ProviderError:
    if provider == "ollama":
        return ProviderError(
            f"无法连接本地 Ollama 服务（{url}）。请确认已运行 `ollama serve`，"
            f"并检查设置中的服务地址。"
        )
    return ProviderError(
        f"无法连接 DeepSeek API（{url}）：{type(exc).__name__}: {exc}。"
        f"请检查网络或设置中的 Base URL。"
    )


# ------------------------------------------------------------------ streaming


async def stream_deepseek(
    api_key: str,
    base_url: str,
    model: str,
    messages: list[dict],
    temperature: float | None = None,
) -> AsyncIterator[tuple[str, str]]:
    """产出 ("reasoning" | "content", text)。"""
    if not api_key:
        raise ProviderError("尚未配置 DeepSeek API Key。请点击左下角「设置」填写后再试。")

    url = _chat_endpoint(base_url)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }
    payload: dict = {
        "model": model or "deepseek-chat",
        "messages": messages,
        "stream": True,
        "stream_options": {"include_usage": True},
    }
    is_reasoner = "reasoner" in (model or "").lower() or "r1" in (model or "").lower()
    if temperature is not None and not is_reasoner:
        payload["temperature"] = temperature

    try:
        async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
            async with client.stream("POST", url, headers=headers, json=payload) as resp:
                if resp.status_code != 200:
                    body = (await resp.aread()).decode("utf-8", "replace")
                    raise ProviderError(_parse_http_error(resp.status_code, body))
                async for line in resp.aiter_lines():
                    line = line.strip()
                    if not line or not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        obj = json.loads(data)
                    except ValueError:
                        continue
                    if obj.get("error"):
                        err = obj["error"]
                        msg = err.get("message") if isinstance(err, dict) else str(err)
                        raise ProviderError(f"模型返回错误：{msg}")
                    usage = obj.get("usage")
                    if isinstance(usage, dict) and (usage.get("prompt_tokens") or usage.get("completion_tokens")):
                        yield ("usage", json.dumps({
                            "prompt_tokens": usage.get("prompt_tokens"),
                            "completion_tokens": usage.get("completion_tokens"),
                        }))
                    choices = obj.get("choices") or []
                    if not choices:
                        continue
                    delta = choices[0].get("delta") or {}
                    reasoning = delta.get("reasoning_content")
                    if reasoning:
                        yield ("reasoning", reasoning)
                    content = delta.get("content")
                    if content:
                        yield ("content", content)
    except httpx.HTTPError as exc:
        raise _connect_error(exc, url, "deepseek") from exc


async def stream_ollama(
    base_url: str,
    model: str,
    messages: list[dict],
    temperature: float | None = None,
) -> AsyncIterator[tuple[str, str]]:
    """Ollama /api/chat 流式（NDJSON）。"""
    if not model:
        raise ProviderError(
            "尚未选择 Ollama 模型。请先在「设置 → 本地 Ollama」中点击刷新并选择模型。"
        )
    base = (base_url or "http://localhost:11434").strip().rstrip("/")
    url = base + "/api/chat"
    options: dict = {}
    if temperature is not None:
        options["temperature"] = temperature
    payload: dict = {
        "model": model,
        "messages": messages,
        "stream": True,
        "options": options,
    }

    try:
        async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
            async with client.stream("POST", url, json=payload) as resp:
                if resp.status_code != 200:
                    body = (await resp.aread()).decode("utf-8", "replace")
                    raise ProviderError(_parse_http_error(resp.status_code, body))
                async for line in resp.aiter_lines():
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        obj = json.loads(line)
                    except ValueError:
                        continue
                    if obj.get("error"):
                        raise ProviderError(f"Ollama 返回错误：{obj['error']}")
                    msg = obj.get("message") or {}
                    thinking = msg.get("thinking")
                    if thinking:
                        yield ("reasoning", thinking)
                    content = msg.get("content")
                    if content:
                        yield ("content", content)
                    if obj.get("done"):
                        if obj.get("prompt_eval_count") or obj.get("eval_count"):
                            yield ("usage", json.dumps({
                                "prompt_tokens": obj.get("prompt_eval_count"),
                                "completion_tokens": obj.get("eval_count"),
                            }))
                        break
    except httpx.HTTPError as exc:
        raise _connect_error(exc, url, "ollama") from exc


# ------------------------------------------------------------- models & test


async def list_deepseek_models(api_key: str, base_url: str) -> list[str]:
    base = (base_url or "https://api.deepseek.com").strip().rstrip("/")
    url = base + "/models"
    headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(15.0)) as client:
            resp = await client.get(url, headers=headers)
    except httpx.HTTPError as exc:
        raise _connect_error(exc, url, "deepseek") from exc
    if resp.status_code != 200:
        raise ProviderError(_parse_http_error(resp.status_code, resp.text))
    try:
        data = resp.json().get("data") or []
        ids = [m.get("id") for m in data if isinstance(m, dict) and m.get("id")]
    except ValueError:
        ids = []
    return ids or ["deepseek-chat", "deepseek-reasoner"]


async def list_ollama_models(base_url: str) -> list[str]:
    base = (base_url or "http://localhost:11434").strip().rstrip("/")
    url = base + "/api/tags"
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(10.0)) as client:
            resp = await client.get(url)
    except httpx.HTTPError as exc:
        raise _connect_error(exc, url, "ollama") from exc
    if resp.status_code != 200:
        raise ProviderError(_parse_http_error(resp.status_code, resp.text))
    try:
        models = resp.json().get("models") or []
        return [m.get("name") for m in models if isinstance(m, dict) and m.get("name")]
    except ValueError:
        return []


async def test_connection(provider: str, cfg: dict) -> dict:
    """返回 {"ok": bool, "message": str, "models": list[str]}。"""
    try:
        if provider == "deepseek":
            models = await list_deepseek_models(
                cfg.get("api_key", ""), cfg.get("base_url", "")
            )
            return {
                "ok": True,
                "message": f"连接成功，可用模型 {len(models)} 个",
                "models": models,
            }
        if provider == "ollama":
            models = await list_ollama_models(cfg.get("base_url", ""))
            if not models:
                return {
                    "ok": False,
                    "message": "已连接到 Ollama，但还没有下载任何模型。可执行 `ollama pull deepseek-r1:7b` 后重试。",
                    "models": [],
                }
            return {
                "ok": True,
                "message": f"连接成功，本地已安装 {len(models)} 个模型",
                "models": models,
            }
        raise ProviderError(f"未知的模型服务：{provider}")
    except ProviderError as exc:
        return {"ok": False, "message": str(exc), "models": []}
