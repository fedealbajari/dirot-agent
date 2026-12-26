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
    price: int
    floor: str = ""
    size_sqm: int | None = None
    url: str = ""
    notes: str = ""
    page_scope: str = "neighborhood"

    @property
    def key(self) -> str:
        return f"{self.source}:{self.listing_id}"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, raw: dict[str, Any]) -> Listing:
        size = raw.get("size_sqm")
        return cls(
            source=str(raw["source"]),
            listing_id=str(raw["listing_id"]),
            neighborhood=str(raw.get("neighborhood") or ""),
            street=str(raw.get("street") or ""),
            rooms=float(raw["rooms"]),
            price=int(raw["price"]),
            floor=str(raw.get("floor") or ""),
            size_sqm=int(size) if size not in (None, "") else None,
            url=str(raw.get("url") or ""),
            notes=str(raw.get("notes") or ""),
            page_scope=str(raw.get("page_scope") or "neighborhood"),
        )
