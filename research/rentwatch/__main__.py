from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from rentwatch.diff import diff_listings
from rentwatch.filters import load_config
from rentwatch.ingest import ingest_inbox
from rentwatch.report import render_report
from rentwatch.rules import apartment_key, decide, identity, load_rules
from rentwatch.store import load_state, save_state
from rentwatch.telegram import TelegramError, latest_chat_id, send_message


def cmd_ingest() -> int:
    config = load_config()
    listings = ingest_inbox(config)
    print(f"נקלטו {len(listings)} מודעות מתאימות")
    return 0


def cmd_report(dry_run: bool) -> int:
    config = load_config()
    previous = load_state()
    current_list = ingest_inbox(config)
    current = {item.key: item for item in current_list}
    baseline = not previous
    diff = diff_listings(previous, current)
    text = render_report(diff, config, baseline=baseline)
    if dry_run or not _telegram_ready():
        sys.stdout.write(text)
        if not dry_run:
            sys.stdout.write("\nטלגרם לא הוגדר, הדוח הודפס כאן.\n")
    else:
        send_message(text)
        print("הדוח נשלח לטלגרם")
    save_state(current)
    return 0


def cmd_apply(path: str) -> int:
    rules = load_rules()
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    cards = raw["cards"] if isinstance(raw, dict) else raw
    accepted = []
    rejected = []
    seen: set[str] = set()
    for card in cards:
        decision = decide(card, rules)
        key = identity(card, rules)
        if decision.accepted and key in seen:
            rejected.append((card, "R5", "duplicate card on the same pass"))
            continue
        if decision.accepted:
            seen.add(key)
            accepted.append(card)
        else:
            rejected.append((card, decision.rule, decision.reason))
    def sort_price(card: dict) -> int:
        raw = card.get("price")
        try:
            return int(raw)
        except (TypeError, ValueError):
            return 10**9

    accepted.sort(
        key=lambda card: (
            sort_price(card),
            str(card.get("neighborhood") or ""),
            str(card.get("street") or ""),
            str(card.get("floor") or ""),
        )
    )
    print(f"accepted {len(accepted)}")
    print(f"rejected {len(rejected)}")
    for card in accepted:
        group = apartment_key(card, rules) or ""
        price = card.get("price")
        price_text = "price missing" if price in (None, "") else str(price)
        print(
            f"KEEP {price_text} | {card.get('street')} | {card.get('neighborhood')} | "
            f"{card.get('rooms')} | {card.get('source')} | {group}"
        )
    for card, rule, reason in rejected:
        print(
            f"DROP {rule} | {reason} | {card.get('street')} | {card.get('neighborhood')} | "
            f"{card.get('rooms')} | {card.get('price')}"
        )
    return 0


def cmd_chat_id() -> int:
    print(latest_chat_id())
    return 0


def _telegram_ready() -> bool:
    import os

    return bool(os.environ.get("TELEGRAM_BOT_TOKEN") and os.environ.get("TELEGRAM_CHAT_ID"))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Daily rental report")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("ingest")
    report = sub.add_parser("report")
    report.add_argument("--dry-run", action="store_true")
    apply_cmd = sub.add_parser("apply")
    apply_cmd.add_argument("path")
    sub.add_parser("chat-id")
    args = parser.parse_args(argv)
    try:
        if args.command == "ingest":
            return cmd_ingest()
        if args.command == "report":
            return cmd_report(args.dry_run)
        if args.command == "apply":
            return cmd_apply(args.path)
        if args.command == "chat-id":
            return cmd_chat_id()
    except TelegramError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
