from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from dataclasses import replace
from pathlib import Path

from rentwatch.diff import diff_listings
from rentwatch.filters import load_config
from rentwatch.ingest import ingest_inbox
from rentwatch.models import Listing
from rentwatch.report import render_report
from rentwatch.rules import apartment_key, decide, identity, load_rules
from rentwatch.store import BOARD_PATH, STATE_PATH, load_board, load_file_snapshot, load_snapshot, save_snapshot
from rentwatch.telegram import TelegramError, latest_chat_id, send_message

DEFAULT_BOARD_URL = "https://apartment-board.apps.grok.bot/api/board"


def cmd_ingest() -> int:
    config = load_config()
    listings = ingest_inbox(config)
    print(f"נקלטו {len(listings)} מודעות מתאימות")
    return 0


def _split(value: str | None) -> list[str]:
    if not value:
        return []
    return [part.strip() for part in value.split(",") if part.strip()]


def _load_marks(board_url: str) -> dict[str, list[str]]:
    if not board_url:
        return {}
    try:
        with urllib.request.urlopen(board_url, timeout=20) as response:
            payload = json.loads(response.read().decode())
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        return {}
    marks: dict[str, list[str]] = {}
    for row in payload.get("marks") or []:
        listing_id = str(row.get("listing_id") or "")
        person = str(row.get("person") or "").strip()
        tag = str(row.get("tag") or "").strip()
        if not listing_id or not person or not tag:
            continue
        marks.setdefault(listing_id, []).append(f"{person} · {tag}")
    return marks


def _with_marks(listings: dict[str, Listing], marks: dict[str, list[str]]) -> dict[str, Listing]:
    if not marks:
        return listings
    return {
        key: replace(listing, marks=tuple(marks.get(listing.listing_id, ())))
        for key, listing in listings.items()
    }


def cmd_report(
    dry_run: bool,
    send: bool,
    listings_path: Path,
    snapshot_path: Path,
    checked_sources: list[str],
    unchecked: list[str],
    board_url: str,
    local_snapshot: bool,
) -> int:
    config = load_config()
    current = _with_marks(load_board(listings_path), _load_marks(board_url))
    previous = load_file_snapshot(snapshot_path) if local_snapshot else load_snapshot(snapshot_path)
    checked = set(checked_sources) if checked_sources else {item.source for item in current.values()}
    baseline = not previous
    diff = diff_listings(previous, current, checked)
    text = render_report(diff, config, baseline=baseline, unchecked=unchecked)
    if not text:
        return 0
    if dry_run or not send:
        sys.stdout.write(text)
        return 0
    send_message(text)
    snapshot = dict(current)
    for listing in diff.carried:
        snapshot[listing.key] = listing
    save_snapshot(snapshot, snapshot_path)
    print("הדוח נשלח לטלגרם")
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
        raw_price = card.get("price")
        try:
            return int(raw_price)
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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Daily rental report")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("ingest")
    report = sub.add_parser("report")
    report.add_argument("--dry-run", action="store_true")
    report.add_argument("--send", action="store_true")
    report.add_argument("--listings", type=Path, default=BOARD_PATH)
    report.add_argument("--snapshot", type=Path, default=STATE_PATH)
    report.add_argument("--local-snapshot", action="store_true")
    report.add_argument("--checked-sources", default="")
    report.add_argument("--unchecked", default="")
    report.add_argument("--board-url", default=DEFAULT_BOARD_URL)
    apply_cmd = sub.add_parser("apply")
    apply_cmd.add_argument("path")
    sub.add_parser("chat-id")
    args = parser.parse_args(argv)
    try:
        if args.command == "ingest":
            return cmd_ingest()
        if args.command == "report":
            return cmd_report(
                dry_run=args.dry_run or not args.send,
                send=args.send,
                listings_path=args.listings,
                snapshot_path=args.snapshot,
                checked_sources=_split(args.checked_sources),
                unchecked=_split(args.unchecked),
                board_url=args.board_url,
                local_snapshot=args.local_snapshot or args.snapshot != STATE_PATH,
            )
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
