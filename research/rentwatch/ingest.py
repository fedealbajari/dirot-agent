from __future__ import annotations

import json
import re
from pathlib import Path

from rentwatch.filters import matches
from rentwatch.models import Listing

ROOT = Path(__file__).resolve().parent.parent
INBOX = ROOT / "inbox"

PRICE_RE = re.compile(r"(\d{1,3}(?:,\d{3})+|\d{4,6})\s*₪|₪\s*(\d{1,3}(?:,\d{3})+|\d{4,6})")
ROOMS_RE = re.compile(r"(\d(?:\.\d)?)\s*חדרים")
URL_RE = re.compile(r"https?://[^\s]+")


def load_json_listings(path: Path) -> list[Listing]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    rows = raw["listings"] if isinstance(raw, dict) else raw
    return [Listing.from_dict(row) for row in rows]


def parse_alert_text(text: str, source: str) -> list[Listing]:
    """Best-effort parse of a saved alert email the user pasted into inbox/."""
    listings: list[Listing] = []
    blocks = re.split(r"\n\s*\n", text)
    for index, block in enumerate(blocks, start=1):
        price_match = PRICE_RE.search(block)
        rooms_match = ROOMS_RE.search(block)
        if not price_match or not rooms_match:
            continue
        price_raw = price_match.group(1) or price_match.group(2)
        url_match = URL_RE.search(block)
        street = block.strip().splitlines()[0][:80]
        listings.append(
            Listing(
                source=source,
                listing_id=f"alert-{index}",
                neighborhood=_guess_neighborhood(block),
                street=street,
                rooms=float(rooms_match.group(1)),
                price=int(price_raw.replace(",", "")),
                url=url_match.group(0) if url_match else "",
            )
        )
    return listings


def _guess_neighborhood(text: str) -> str:
    for name in (
        "יד אליהו",
        "ביצרון ורמת ישראל",
        "ביצרון",
        "תל חיים",
        "נווה אליעזר",
        "כפר שלם",
        "נווה חן",
        "נווה ברבור",
    ):
        if name in text:
            return name
    return ""


def ingest_inbox(config: dict, inbox: Path = INBOX) -> list[Listing]:
    found: list[Listing] = []
    if not inbox.exists():
        return found
    for path in sorted(inbox.iterdir()):
        if path.name.startswith("."):
            continue
        if path.suffix == ".json":
            found.extend(load_json_listings(path))
        elif path.suffix in {".txt", ".eml"}:
            source = path.stem.split("-")[0]
            found.extend(parse_alert_text(path.read_text(encoding="utf-8", errors="replace"), source))
    return [listing for listing in found if matches(listing, config)]
