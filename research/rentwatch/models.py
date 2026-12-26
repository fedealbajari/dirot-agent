from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any


@dataclass(frozen=True)
class Listing:
    source: str
    listing_id: str
    neighborhood: str
    street: str
    rooms: float
    price: int | None
    floor: str = ""
    size_sqm: int | None = None
    url: str = ""
    notes: str = ""
    page_scope: str = "neighborhood"
    price_missing: bool = False
    marks: tuple[str, ...] = ()

    @property
    def key(self) -> str:
        return self.listing_id or f"{self.source}:{self.listing_id}"

    def to_dict(self) -> dict[str, Any]:
        payload = asdict(self)
        payload["marks"] = list(self.marks)
        return payload

    @classmethod
    def from_dict(cls, raw: dict[str, Any]) -> Listing:
        size = raw.get("size_sqm")
        price_missing = bool(raw.get("price_missing")) or raw.get("price") in (None, "", "price missing")
        price = None if price_missing else int(raw["price"])
        listing_id = str(raw.get("id") or raw.get("listing_id") or "")
        marks = raw.get("marks") or []
        return cls(
            source=str(raw["source"]),
            listing_id=listing_id,
            neighborhood=str(raw.get("neighborhood") or ""),
            street=str(raw.get("street") or ""),
            rooms=float(raw["rooms"]),
            price=price,
            floor=str(raw.get("floor") or ""),
            size_sqm=int(size) if size not in (None, "") else None,
            url=str(raw.get("listing_url") or raw.get("url") or ""),
            notes=str(raw.get("notes") or ""),
            page_scope=str(raw.get("page_scope") or "neighborhood"),
            price_missing=price_missing,
            marks=tuple(str(mark) for mark in marks),
        )
