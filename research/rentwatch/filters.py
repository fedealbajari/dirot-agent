from __future__ import annotations

import json
from pathlib import Path

from rentwatch.models import Listing
from rentwatch.rules import decide, load_rules

ROOT = Path(__file__).resolve().parent.parent


def load_config(path: Path | None = None) -> dict:
    config_path = path or ROOT / "config.json"
    return json.loads(config_path.read_text(encoding="utf-8"))


def matches(listing: Listing, config: dict) -> bool:
    card = listing.to_dict()
    return decide(card, load_rules()).accepted
