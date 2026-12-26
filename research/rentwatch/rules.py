from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RULES_PATH = ROOT / "rules.json"


@dataclass(frozen=True)
class Decision:
    accepted: bool
    rule: str
    reason: str
    neighborhood: str = ""
    price_missing: bool = False


def load_rules(path: Path = RULES_PATH) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def canonical_neighborhood(raw: str, rules: dict) -> str:
    text = (raw or "").strip().lower()
    if not text:
        return ""
    for canonical, aliases in rules["neighborhoods"].items():
        for alias in aliases:
            alias_text = alias.lower()
            if alias_text in text or text == alias_text:
                return canonical
    return ""


def _price(card: dict) -> int | None:
    raw = card.get("price")
    if raw in (None, "", "price missing"):
        return None
    try:
        return int(raw)
    except (TypeError, ValueError):
        return None


def decide(card: dict, rules: dict | None = None) -> Decision:
    rules = rules or load_rules()
    source = str(card.get("source") or "").strip()
    if not source:
        return Decision(False, "R2", "source is missing")
    if rules.get("restrict_sources") and source not in rules.get("sources", []):
        return Decision(False, "R2", "source is not allowed")

    rooms = card.get("rooms")
    try:
        rooms_value = float(rooms)
    except (TypeError, ValueError):
        return Decision(False, "R5", "rooms are missing")
    if rooms_value not in rules["rooms"]:
        return Decision(False, "R5", "rooms are not 4 or 4.5")

    price = _price(card)
    price_missing = price is None
    if price_missing and rules.get("missing_price") != "keep_flag":
        return Decision(False, "R5", "price is missing")
    if price is not None and price <= 0:
        return Decision(False, "R5", "price is missing")
    if price is not None and price > rules["max_price"]:
        return Decision(False, "R5", "price is over 12,500")
    min_price = rules.get("min_price")
    if price is not None and min_price is not None and price < min_price:
        return Decision(False, "R5", "price is under the minimum")

    raw_neighborhood = str(card.get("neighborhood") or "").strip()
    neighborhood = canonical_neighborhood(raw_neighborhood, rules)
    page_scope = str(card.get("page_scope") or "neighborhood")

    if card.get("project_teaser"):
        if not neighborhood:
            return Decision(False, "R7", "project is outside the allowlist")
        if price_missing:
            return Decision(False, "R7", "project has no starting price")
        return Decision(True, "R7", "accepted project", neighborhood, price_missing)

    if page_scope != "neighborhood" and not neighborhood:
        return Decision(False, "R6", "neighborhood is outside the allowlist")

    street = str(card.get("street") or "").strip()
    if not street:
        return Decision(False, "R4", "street is missing")

    label = neighborhood or raw_neighborhood
    reason = "accepted, price missing" if price_missing else "accepted"
    return Decision(True, "R5" if price_missing else "R6", reason, label, price_missing)


def identity(card: dict, rules: dict | None = None) -> str:
    rules = rules or load_rules()
    listing_id = str(card.get("listing_id") or "").strip()
    source = str(card.get("source") or "").strip()
    if listing_id:
        return f"{source}|{listing_id}"
    neighborhood = canonical_neighborhood(str(card.get("neighborhood") or ""), rules) or str(
        card.get("neighborhood") or ""
    ).strip()
    return "|".join(
        [
            source,
            neighborhood,
            str(card.get("street") or "").strip(),
            str(card.get("rooms") or ""),
            str(card.get("floor") or ""),
            str(card.get("size_sqm") or ""),
        ]
    )


def apartment_key(card: dict, rules: dict | None = None) -> str | None:
    rules = rules or load_rules()
    floor = str(card.get("floor") or "").strip()
    size = card.get("size_sqm")
    if not floor or size in (None, ""):
        return None
    neighborhood = canonical_neighborhood(str(card.get("neighborhood") or ""), rules) or str(
        card.get("neighborhood") or ""
    ).strip()
    return "|".join(
        [
            neighborhood,
            str(card.get("street") or "").strip(),
            str(card.get("rooms") or ""),
            floor,
            str(size),
        ]
    )
