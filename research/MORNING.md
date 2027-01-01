# Morning apartment search

This is the run a daily automation starts at 08:00 Asia/Jerusalem on `fedealbajari/dirot-agent`, branch `main`.

## Schedule

- Local time: 08:00 Asia/Jerusalem
- Cron when a timezone prefix is accepted: `CRON_TZ=Asia/Jerusalem 0 8 * * *`
- Cron when schedules run only in UTC: `0 6 * * *` while Israel is UTC+2. Change that UTC hour when daylight saving starts.
- A run may start after 08:00. It must not be treated as due before 08:00.

## Run

1. Start from the latest `main`.
2. Follow `research/RULES.md`. Open the required search pages. Record a failed or unopened page as not checked. Do not treat it as zero listings.
3. Keep only listings with 4 or 4.5 rooms, rent at most 12,500 ILS, and an allowed neighborhood.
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
