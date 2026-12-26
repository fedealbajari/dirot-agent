from __future__ import annotations

from dataclasses import dataclass

from rentwatch.models import Listing

DETAIL_FIELDS = ("street", "neighborhood", "rooms", "floor", "size_sqm")


@dataclass(frozen=True)
class PriceChange:
    listing: Listing
    previous_price: int | None
    previous_missing: bool


@dataclass(frozen=True)
class DetailChange:
    listing: Listing
    previous: Listing
    fields: tuple[str, ...]


@dataclass(frozen=True)
class Diff:
    new: list[Listing]
    price_changes: list[PriceChange]
    detail_changes: list[DetailChange]
    removed: list[Listing]
    unchanged: list[Listing]
    carried: list[Listing]

    @property
    def changed(self) -> bool:
        return bool(self.new or self.price_changes or self.detail_changes or self.removed)


def _price_tuple(listing: Listing) -> tuple[bool, int | None]:
    return (listing.price_missing or listing.price is None, listing.price)


def _detail_fields(previous: Listing, listing: Listing) -> tuple[str, ...]:
    changed = []
    for field in DETAIL_FIELDS:
        if getattr(previous, field) != getattr(listing, field):
            changed.append(field)
    return tuple(changed)


def _sort_price(listing: Listing) -> tuple[int, int, str, str, str]:
    missing = 1 if listing.price is None else 0
    price = listing.price if listing.price is not None else 0
    return (missing, price, listing.neighborhood, listing.street, listing.floor)


def diff_listings(
    previous: dict[str, Listing],
    current: dict[str, Listing],
    checked_sources: set[str] | None = None,
) -> Diff:
    new: list[Listing] = []
    prices: list[PriceChange] = []
    details: list[DetailChange] = []
    unchanged: list[Listing] = []
    for key, listing in current.items():
        old = previous.get(key)
        if old is None:
            new.append(listing)
            continue
        price_changed = _price_tuple(old) != _price_tuple(listing)
        fields = _detail_fields(old, listing)
        if price_changed:
            prices.append(
                PriceChange(
                    listing=listing,
                    previous_price=old.price,
                    previous_missing=old.price_missing or old.price is None,
                )
            )
        if fields:
            details.append(DetailChange(listing=listing, previous=old, fields=fields))
        if not price_changed and not fields:
            unchanged.append(listing)

    removed: list[Listing] = []
    carried: list[Listing] = []
    for key, listing in previous.items():
        if key in current:
            continue
        if checked_sources is None or listing.source in checked_sources:
            removed.append(listing)
        else:
            carried.append(listing)

    new.sort(key=_sort_price)
    prices.sort(key=lambda item: _sort_price(item.listing))
    details.sort(key=lambda item: _sort_price(item.listing))
    removed.sort(key=lambda item: (item.neighborhood, item.street, item.listing_id))
    carried.sort(key=lambda item: item.key)
    return Diff(
        new=new,
        price_changes=prices,
        detail_changes=details,
        removed=removed,
        unchanged=unchanged,
        carried=carried,
    )
