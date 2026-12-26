from __future__ import annotations

import json
import os
import subprocess
import urllib.error
import urllib.request
from pathlib import Path

from rentwatch.models import Listing

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parent
STATE_PATH = ROOT / "data" / "report-snapshot.json"
HERMES_STATE_PATH = ROOT / "data" / "hermes-report-snapshot.json"
BOARD_PATH = REPO / "data" / "listings.json"


class BoardError(RuntimeError):
    pass


def load_board(path: Path = BOARD_PATH) -> dict[str, Listing]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    rows = raw["listings"] if isinstance(raw, dict) else raw
    listings = [Listing.from_dict(row) for row in rows]
    return {item.key: item for item in listings}


def fetch_board_payload(board_url: str) -> dict:
    if not board_url:
        raise BoardError("board URL is empty")
    try:
        with urllib.request.urlopen(board_url, timeout=20) as response:
            raw = response.read().decode()
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise BoardError(f"could not read the live board: {exc}") from exc
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise BoardError("live board returned invalid JSON") from exc
    if not isinstance(payload, dict) or not isinstance(payload.get("listings"), list):
        raise BoardError("live board response is missing listings")
    return payload


def listings_from_payload(payload: dict) -> dict[str, Listing]:
    listings = [Listing.from_dict(row) for row in payload.get("listings") or []]
    return {item.key: item for item in listings}


def marks_from_payload(payload: dict) -> dict[str, list[str]]:
    marks: dict[str, list[str]] = {}
    for row in payload.get("marks") or []:
        listing_id = str(row.get("listing_id") or "")
        person = str(row.get("person") or "").strip()
        tag = str(row.get("tag") or "").strip()
        if not listing_id or not person or not tag:
            continue
        marks.setdefault(listing_id, []).append(f"{person} · {tag}")
    return marks


def _payload(listings: dict[str, Listing]) -> dict:
    return {"listings": {key: listing.to_dict() for key, listing in listings.items()}}


def _from_payload(raw: dict | None) -> dict[str, Listing]:
    if not raw:
        return {}
    return {key: Listing.from_dict(value) for key, value in raw.get("listings", {}).items()}


def load_file_snapshot(path: Path = STATE_PATH) -> dict[str, Listing]:
    if not path.exists():
        return {}
    return _from_payload(json.loads(path.read_text(encoding="utf-8")))


def save_file_snapshot(listings: dict[str, Listing], path: Path = STATE_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(_payload(listings), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _database_url() -> str:
    return os.environ.get("DATABASE_URL", "").strip()


def load_snapshot(path: Path = STATE_PATH) -> dict[str, Listing]:
    if _database_url():
        result = subprocess.run(
            ["node", str(REPO / "scripts" / "report-snapshot.mjs"), "load"],
            check=True,
            capture_output=True,
            text=True,
            cwd=REPO,
        )
        payload = json.loads(result.stdout or "null")
        if payload:
            return _from_payload(payload)
    return load_file_snapshot(path)


def save_snapshot(listings: dict[str, Listing], path: Path = STATE_PATH) -> None:
    save_file_snapshot(listings, path)
    if _database_url():
        subprocess.run(
            ["node", str(REPO / "scripts" / "report-snapshot.mjs"), "save"],
            input=json.dumps(_payload(listings), ensure_ascii=False),
            check=True,
            text=True,
            cwd=REPO,
        )
