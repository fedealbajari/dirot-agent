from __future__ import annotations

from dataclasses import dataclass

from rentwatch.models import Listing


@dataclass(frozen=True)
class PriceDrop:
    listing: Listing
    previous_price: int


@dataclass(frozen=True)
class Diff:
    new: list[Listing]
    price_drops: list[PriceDrop]
    removed: list[Listing]
    unchanged: list[Listing]


def diff_listings(previous: dict[str, Listing], current: dict[str, Listing]) -> Diff:
    new: list[Listing] = []
    drops: list[PriceDrop] = []
    unchanged: list[Listing] = []
    for key, listing in current.items():
        old = previous.get(key)
        if old is None:
            new.append(listing)
        elif listing.price < old.price:
            drops.append(PriceDrop(listing=listing, previous_price=old.price))
        else:
            unchanged.append(listing)
    removed = [listing for key, listing in previous.items() if key not in current]
    new.sort(key=lambda item: (item.neighborhood, item.price, item.street))
    drops.sort(key=lambda item: item.listing.price)
    removed.sort(key=lambda item: (item.neighborhood, item.street))
    return Diff(new=new, price_drops=drops, removed=removed, unchanged=unchanged)
