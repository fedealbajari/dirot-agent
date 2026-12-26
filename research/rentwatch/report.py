from __future__ import annotations

from rentwatch.diff import Diff
from rentwatch.models import Listing


def _rooms(rooms: float) -> str:
    return str(int(rooms)) if rooms == int(rooms) else str(rooms)


def _line(listing: Listing, benchmark: int) -> str:
    size = f", {listing.size_sqm} מ״ר" if listing.size_sqm else ""
    floor = f", קומה {listing.floor}" if listing.floor else ""
    price_note = _price_note(listing.price, benchmark)
    link = f"\n{listing.url}" if listing.url else ""
    source = {
        "yad2": "יד2",
        "madlan": "מדלן",
        "homeless": "הומלס",
        "onmap": "OnMap",
        "facebook": "פייסבוק",
    }.get(listing.source, listing.source)
    return (
        f"• {listing.street or 'כתובת לא צוינה'}, {listing.neighborhood}\n"
        f"  {_rooms(listing.rooms)} חדרים{size}{floor} · {listing.price:,} ₪ · {source}\n"
        f"  {price_note}{link}"
    )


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


def render_report(diff: Diff, config: dict, *, baseline: bool = False) -> str:
    benchmark = int(config["price_benchmarks"]["yad_eliyahu_4_room_signed"])
    city = int(config["price_benchmarks"]["tel_aviv_4_room_median"])
    lines = [
        "דוח דירות להשכרה",
        "יד אליהו, ביצרון, תל חיים, נווה אליעזר וכפר שלם",
        "4 ו־4.5 חדרים · עד 12,500 ₪",
        "",
        f"להשוואה: ממוצע שכירות חתומה ל־4 חדרים ביד אליהו כ־{benchmark:,} ₪; חציון תל אביב כ־{city:,} ₪.",
        "",
    ]
    if baseline:
        lines.append("זה דוח בסיס. מהיום הבא יופיעו רק שינויים.")
        lines.append("")
        current = diff.new + [drop.listing for drop in diff.price_drops] + diff.unchanged
        lines.append(f"מודעות שמתאימות עכשיו ({len(current)})")
        if not current:
            lines.append("לא נמצאו מודעות מתאימות בקבצים שנקלטו.")
        for listing in current:
            lines.append(_line(listing, benchmark))
        return "\n".join(lines).strip() + "\n"

    lines.append(f"חדשות ({len(diff.new)})")
    if diff.new:
        lines.extend(_line(item, benchmark) for item in diff.new)
    else:
        lines.append("אין מודעות חדשות מאז הדוח הקודם.")
    lines.append("")
    lines.append(f"ירידות מחיר ({len(diff.price_drops)})")
    if diff.price_drops:
        for drop in diff.price_drops:
            lines.append(_line(drop.listing, benchmark))
            lines.append(f"  קודם: {drop.previous_price:,} ₪")
    else:
        lines.append("אין ירידות מחיר.")
    lines.append("")
    lines.append(f"נעלמו ({len(diff.removed)})")
    if diff.removed:
        for listing in diff.removed:
            lines.append(
                f"• {listing.street or 'כתובת לא צוינה'}, {listing.neighborhood} · {listing.price:,} ₪"
            )
    else:
        lines.append("אין מודעות שנעלמו.")
    return "\n".join(lines).strip() + "\n"
