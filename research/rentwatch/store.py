from __future__ import annotations

import json
from pathlib import Path

from rentwatch.models import Listing

ROOT = Path(__file__).resolve().parent.parent
STATE_PATH = ROOT / "data" / "state.json"


def load_state(path: Path = STATE_PATH) -> dict[str, Listing]:
    if not path.exists():
        return {}
    raw = json.loads(path.read_text(encoding="utf-8"))
    return {key: Listing.from_dict(value) for key, value in raw.get("listings", {}).items()}


def save_state(listings: dict[str, Listing], path: Path = STATE_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {"listings": {key: listing.to_dict() for key, listing in listings.items()}}
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
