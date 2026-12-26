from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

from rentwatch.diff import DETAIL_FIELDS, DetailChange, Diff, PriceChange
from rentwatch.models import Listing

BOARD_URL = "https://apartment-board.apps.grok.bot"
SOURCE_NAMES = {
    "yad2": "יד2",
    "madlan": "מדלן",
    "homeless": "הומלס",
    "onmap": "OnMap",
    "facebook": "פייסבוק",
}
FIELD_NAMES = {
    "street": "רחוב",
    "neighborhood": "שכונה",
    "rooms": "חדרים",
    "floor": "קומה",
    "size_sqm": "שטח",
}


def _rooms(rooms: float) -> str:
    return str(int(rooms)) if rooms == int(rooms) else str(rooms)


def _price_text(listing: Listing) -> str:
    if listing.price_missing or listing.price is None:
        return "מחיר חסר"
    return f"{listing.price:,} ₪"


def _previous_price_text(change: PriceChange) -> str:
    if change.previous_missing or change.previous_price is None:
        return "מחיר חסר"
    return f"{change.previous_price:,} ₪"


def _price_note(price: int, benchmark: int) -> str:
    if benchmark <= 0:
        return "אין מדד מחיר להשוואה"
    delta = price - benchmark
    pct = round(abs(delta) / benchmark * 100)
    if delta > 0:
        return f"המחיר המבוקש גבוה ב־{pct}% מממוצע השכירות החתומה ל־4 חדרים ביד אליהו ({benchmark:,} ₪)"
    if delta < 0:
        return f"המחיר המבוקש נמוך ב־{pct}% מממוצע השכירות החתומה ל־4 חדרים ביד אליהו ({benchmark:,} ₪)"
    return f"המחיר המבוקש תואם את ממוצע השכירות החתומה ל־4 חדרים ביד אליהו ({benchmark:,} ₪)"


def _line(listing: Listing, benchmark: int) -> str:
    size = f", {listing.size_sqm} מ״ר" if listing.size_sqm else ""
    floor = f", קומה {listing.floor}" if listing.floor else ""
    source = SOURCE_NAMES.get(listing.source, listing.source)
    lines = [
        f"• {listing.street or 'כתובת לא צוינה'}, {listing.neighborhood}",
        f"  {_rooms(listing.rooms)} חדרים{size}{floor} · {_price_text(listing)} · {source}",
    ]
    if listing.price is not None and not listing.price_missing:
        lines.append(f"  {_price_note(listing.price, benchmark)}")
    if listing.url:
        lines.append(f"  {listing.url}")
    else:
        lines.append("  אין קישור למודעה")
    if listing.marks:
        lines.append("  סימון: " + "; ".join(listing.marks))
    return "\n".join(lines)


def _field_value(listing: Listing, field: str) -> str:
    value = getattr(listing, field)
    if value in (None, ""):
        return "לא צוין"
    if field == "rooms":
        return _rooms(float(value))
    return str(value)


def _detail_line(change: DetailChange, benchmark: int) -> str:
    parts = []
    for field in change.fields:
        if field not in DETAIL_FIELDS:
            continue
        parts.append(
            f"{FIELD_NAMES[field]}: {_field_value(change.previous, field)} ← {_field_value(change.listing, field)}"
        )
    return _line(change.listing, benchmark) + "\n  " + " · ".join(parts)


def _header(config: dict, checked_at: str) -> list[str]:
    benchmark = int(config["price_benchmarks"]["yad_eliyahu_4_room_signed"])
    city = int(config["price_benchmarks"]["tel_aviv_4_room_median"])
    return [
        "דוח דירות להשכרה",
        checked_at,
        "יד אליהו, ביצרון, תל חיים, נווה אליעזר וכפר שלם",
        "4 ו־4.5 חדרים · עד 12,500 ₪",
        BOARD_URL,
        "",
        f"להשוואה: ממוצע שכירות חתומה ל־4 חדרים ביד אליהו כ־{benchmark:,} ₪; חציון תל אביב כ־{city:,} ₪.",
        "",
    ]


def render_report(
    diff: Diff,
    config: dict,
    *,
    baseline: bool = False,
    checked_at: str | None = None,
    unchecked: list[str] | None = None,
) -> str:
    if not baseline and not diff.changed:
        return ""
    benchmark = int(config["price_benchmarks"]["yad_eliyahu_4_room_signed"])
    when = checked_at or datetime.now(ZoneInfo(config.get("timezone") or "Asia/Jerusalem")).strftime(
        "%Y-%m-%d %H:%M Asia/Jerusalem"
    )
    lines = _header(config, when)
    if baseline:
        lines.append("זה דוח בסיס. מהיום הבא יופיעו רק שינויים.")
        lines.append("")
        lines.append(f"מודעות שמתאימות עכשיו ({len(diff.new)})")
        if not diff.new:
            lines.append("לא נמצאו מודעות מתאימות בלוח.")
        for listing in diff.new:
            lines.append(_line(listing, benchmark))
        _append_unchecked(lines, unchecked)
        return "\n".join(lines).strip() + "\n"

    if diff.new:
        lines.append(f"חדשות ({len(diff.new)})")
        lines.extend(_line(item, benchmark) for item in diff.new)
        lines.append("")
    if diff.price_changes:
        lines.append(f"שינויי מחיר ({len(diff.price_changes)})")
        for change in diff.price_changes:
            lines.append(_line(change.listing, benchmark))
            lines.append(f"  קודם: {_previous_price_text(change)}")
        lines.append("")
    if diff.detail_changes:
        lines.append(f"שינויים אחרים ({len(diff.detail_changes)})")
        lines.extend(_detail_line(change, benchmark) for change in diff.detail_changes)
        lines.append("")
    if diff.removed:
        lines.append(f"ירדו מהלוח ({len(diff.removed)})")
        for listing in diff.removed:
            lines.append(
                f"• {listing.street or 'כתובת לא צוינה'}, {listing.neighborhood} · {_price_text(listing)}"
            )
        lines.append("")
    _append_unchecked(lines, unchecked)
    return "\n".join(lines).strip() + "\n"


def _append_unchecked(lines: list[str], unchecked: list[str] | None) -> None:
    if not unchecked:
        return
    lines.append(f"מקורות שלא נבדקו ({len(unchecked)})")
    for name in unchecked:
        lines.append(f"• {SOURCE_NAMES.get(name, name)}")
