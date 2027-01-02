# Morning apartment search

This is the run an hourly automation starts on `fedealbajari/dirot-agent`, branch `main`. The board settings decide whether that hour is due.

## Schedule

- The automation checks every hour.
- Read `scanSettings` from `https://apartment-board.apps.grok.bot/api/board`. If that field is missing, use the defaults below.
- Stop with no changes when the scan is off, today in Asia/Jerusalem is not a selected day, the local time is still before the configured time, or a scan already finished today or is already open in a pull request.
- A run may start after the configured time. It must not start a scan before that time.
- The default settings are every day at 08:00 Asia/Jerusalem.

## Run

1. Start from the latest `main`.
2. Follow `research/RULES.md`. Open the search pages for the sources selected on the board. Record a failed, unopened, or turned-off source as not checked. Do not treat it as zero listings.
3. Keep only listings whose rooms, rent, and neighborhood match the board scan settings.
4. Update `data/listings.json` and cover photos only from pages opened in this run. Keep existing listing ids stable so marks stay attached. Open each kept listing page and record ממ״ד, מקלט, מרפסת, מעלית, חניה, and מחסן as `yes`, `no`, or `unknown`.
5. Commit the listing update, open a pull request, and after it lands on `main`, publish the apartment board so the live site matches the search.
6. Send the Telegram report only after the board data for this run is ready:

```bash
cd research
PYTHONPATH=. python3 -m rentwatch report --send --checked-sources yad2,madlan,onmap --unchecked facebook
```

Put only sources actually opened in this run in `--checked-sources`. Put every unopened source in `--unchecked`.
7. After a successful send, commit `research/data/report-snapshot.json`. A dry run must not replace that snapshot.
8. If `TELEGRAM_BOT_TOKEN` or `TELEGRAM_CHAT_ID` is missing, do not invent or print a secret. Finish the board update and leave the report unsent.
9. If the report finds no new listing and no change, send nothing.

## Automation

Create one enabled automation named `Apartment scan` on `fedealbajari/dirot-agent`, branch `main`, with an hourly schedule. Its prompt is:

```text
Check whether an apartment scan is due, and run it only when it is due.

1. Start from the latest main of fedealbajari/dirot-agent.
2. Read https://apartment-board.apps.grok.bot/api/board and follow research/MORNING.md.
3. If scanSettings is missing, use the defaults in research/MORNING.md.
4. Stop with no file changes, no pull request, and no message when the scan is off, today in Asia/Jerusalem is not a selected day, the local time is still before the configured time, or a scan already finished today or is already open in a pull request.
5. When the scan is due, follow research/RULES.md and research/MORNING.md. Use the board scan settings for rooms, maximum rent, neighborhoods, and sources.
6. Write the scan record under research/inbox with checked_at in Asia/Jerusalem, update data/listings.json, open a pull request, and after it lands on main publish the apartment board.
7. Send the Telegram report only when the report finds a new listing or a change. If there is no change, send nothing.
```
