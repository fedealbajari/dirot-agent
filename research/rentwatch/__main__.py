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
from rentwatch.store import (
    BOARD_PATH,
    HERMES_STATE_PATH,
    STATE_PATH,
    BoardError,
    fetch_board_payload,
    listings_from_payload,
    load_board,
    load_file_snapshot,
    load_snapshot,
    marks_from_payload,
    save_file_snapshot,
    save_snapshot,
)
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
    if not isinstance(payload, dict):
        return {}
    return marks_from_payload(payload)


def _with_marks(listings: dict[str, Listing], marks: dict[str, list[str]]) -> dict[str, Listing]:
    if not marks:
        return listings
    return {
        key: replace(listing, marks=tuple(marks.get(listing.listing_id, ())))
        for key, listing in listings.items()
    }


def _reported_snapshot(current: dict[str, Listing], carried: list[Listing]) -> dict[str, Listing]:
    snapshot = dict(current)
    for listing in carried:
        snapshot[listing.key] = listing
    return snapshot


def cmd_report(
    dry_run: bool,
    send: bool,
    listings_path: Path,
    snapshot_path: Path,
    checked_sources: list[str],
    unchecked: list[str],
    board_url: str,
    local_snapshot: bool,
    from_board: bool = False,
    deliver_stdout: bool = False,
) -> int:
    config = load_config()
    if from_board:
        payload = fetch_board_payload(board_url)
        current = _with_marks(listings_from_payload(payload), marks_from_payload(payload))
        previous = load_file_snapshot(snapshot_path)
        checked = {item.source for item in current.values()} | {item.source for item in previous.values()}
    else:
        current = _with_marks(load_board(listings_path), _load_marks(board_url))
        previous = load_file_snapshot(snapshot_path) if local_snapshot else load_snapshot(snapshot_path)
        checked = set(checked_sources) if checked_sources else {item.source for item in current.values()}
    baseline = not previous
    diff = diff_listings(previous, current, checked)
    text = render_report(diff, config, baseline=baseline, unchecked=unchecked)
    snapshot = _reported_snapshot(current, diff.carried)
    if deliver_stdout:
        if dry_run:
            if text:
                sys.stdout.write(text)
            return 0
        if text:
            sys.stdout.write(text)
            save_file_snapshot(snapshot, snapshot_path)
        return 0
    if not text:
        return 0
    if dry_run or not send:
        sys.stdout.write(text)
        return 0
    send_message(text)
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
    report.add_argument("--from-board", action="store_true")
    report.add_argument(
        "--deliver-stdout",
        action="store_true",
        help="Print the report for an external deliverer and record the local snapshot",
    )
    apply_cmd = sub.add_parser("apply")
    apply_cmd.add_argument("path")
    sub.add_parser("chat-id")
    args = parser.parse_args(argv)
    try:
        if args.command == "ingest":
            return cmd_ingest()
        if args.command == "report":
            if args.deliver_stdout and not args.from_board:
                print("--deliver-stdout requires --from-board", file=sys.stderr)
                return 2
            if args.deliver_stdout and args.send:
                print("--deliver-stdout cannot be combined with --send", file=sys.stderr)
                return 2
            snapshot_path = args.snapshot
            if args.from_board and args.snapshot == STATE_PATH:
                snapshot_path = HERMES_STATE_PATH
            local_snapshot = args.local_snapshot or args.from_board or snapshot_path != STATE_PATH
            dry_run = args.dry_run or (not args.send and not args.deliver_stdout)
            return cmd_report(
                dry_run=dry_run,
                send=args.send,
                listings_path=args.listings,
                snapshot_path=snapshot_path,
                checked_sources=_split(args.checked_sources),
                unchecked=_split(args.unchecked),
                board_url=args.board_url,
                local_snapshot=local_snapshot,
                from_board=args.from_board,
                deliver_stdout=args.deliver_stdout,
            )
        if args.command == "apply":
            return cmd_apply(args.path)
        if args.command == "chat-id":
            return cmd_chat_id()
    except (TelegramError, BoardError) as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
