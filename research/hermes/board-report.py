#!/usr/bin/env python3
"""Print the live apartment-board report for a Hermes no-agent cron job.

Empty stdout means the board matches the last delivered snapshot, so Hermes
sends nothing. A failed board read exits non-zero so Hermes can alert.
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path


def find_repo(script: Path) -> Path:
    for parent in (script.parent, *script.parents):
        if (parent / "research" / "rentwatch" / "__main__.py").is_file():
            return parent
    marker = script.with_name("board-report.repo")
    if marker.is_file():
        repo = Path(marker.read_text(encoding="utf-8").strip()).expanduser()
        if (repo / "research" / "rentwatch" / "__main__.py").is_file():
            return repo
    raise SystemExit(
        "dirot-agent checkout not found. Write the checkout path into "
        f"{script.with_name('board-report.repo')}"
    )


def snapshot_path(script: Path, repo: Path) -> Path:
    if script.parent.name == "scripts":
        return script.parent.parent / "data" / "apartment-board-snapshot.json"
    return repo / "research" / "data" / "hermes-report-snapshot.json"


def main() -> int:
    script = Path(__file__).resolve()
    repo = find_repo(script)
    snapshot = snapshot_path(script, repo)
    env = os.environ.copy()
    env["PYTHONPATH"] = str(repo / "research")
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "rentwatch",
            "report",
            "--from-board",
            "--deliver-stdout",
            "--local-snapshot",
            "--snapshot",
            str(snapshot),
        ],
        cwd=repo / "research",
        env=env,
        check=False,
    )
    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
