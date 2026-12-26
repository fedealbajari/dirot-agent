from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request


class TelegramError(RuntimeError):
    pass


def _token() -> str:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if not token:
        raise TelegramError("TELEGRAM_BOT_TOKEN is not set")
    return token


def _call(method: str, payload: dict | None = None) -> dict:
    url = f"https://api.telegram.org/bot{_token()}/{method}"
    data = None if payload is None else urllib.parse.urlencode(payload).encode()
    request = urllib.request.Request(url, data=data, method="GET" if data is None else "POST")
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            body = json.loads(response.read().decode())
    except urllib.error.HTTPError as exc:
        raise TelegramError(f"Telegram {method} failed with HTTP {exc.code}") from exc
    if not body.get("ok"):
        raise TelegramError(f"Telegram {method} returned an error")
    return body


def latest_chat_id() -> str:
    body = _call("getUpdates")
    for update in reversed(body.get("result") or []):
        message = update.get("message") or update.get("channel_post") or {}
        chat = message.get("chat") or {}
        if "id" in chat:
            return str(chat["id"])
    raise TelegramError("No chat found. Open the bot in Telegram and send it a message first.")


def send_message(text: str) -> None:
    chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if not chat_id:
        raise TelegramError("TELEGRAM_CHAT_ID is not set")
    # Telegram caps a message at 4096 characters.
    chunks = [text[i : i + 3900] for i in range(0, len(text), 3900)] or [text]
    for chunk in chunks:
        _call("sendMessage", {"chat_id": chat_id, "text": chunk})
