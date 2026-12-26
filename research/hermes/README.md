# דוח לוח הדירות מתוך Hermes

פרופיל `yael` כבר שולח לטלגרם במחשב המקומי. הריפו הזה לא יוצר בוט נוסף.

החיפוש היומי נשאר ריצה נפרדת. ב־08:00 Asia/Jerusalem הסקריפט קורא את הלוח החי, משווה לצילום המצב האחרון שנמסר, ומדפיס דוח בעברית רק כשיש שינוי. פלט ריק אומר ל־Hermes לא לשלוח כלום.

הפקודות כאן רצות במחשב שבו `yael` פעיל. סשן הענן לא יכול להתקין קבצים או משימות cron שם.

## התקנה

יש לשמור עותק עדכני של הריפו במחשב.

```bash
# החליפו בנתיב של העותק במחשב
REPO="/absolute/path/to/dirot-agent"
PROFILE_HOME="$HOME/.hermes/profiles/yael"
mkdir -p "$PROFILE_HOME/scripts" "$PROFILE_HOME/data"
cp "$REPO/research/hermes/board-report.py" "$PROFILE_HOME/scripts/board-report.py"
printf '%s\n' "$REPO" > "$PROFILE_HOME/scripts/board-report.repo"
```

Hermes מריץ רק סקריפטים מתוך תיקיית `scripts` של הפרופיל. הקובץ `board-report.repo` מצביע על העותק של הריפו.

## משימת cron

```bash
hermes --profile yael cron create "0 8 * * *" \
  --timezone Asia/Jerusalem \
  --no-agent \
  --script board-report.py \
  --deliver telegram \
  --name "Apartment board report"
```

`--deliver telegram` שולח ליעד הבית של הפרופיל. אם הקבוצה אינה יעד הבית:

```bash
hermes --profile yael cron create "0 8 * * *" \
  --timezone Asia/Jerusalem \
  --no-agent \
  --script board-report.py \
  --deliver telegram:<chat_id> \
  --name "Apartment board report"
```

ה־gateway של הפרופיל צריך לרוץ כדי שהמשימה תישלח.

## התנהגות

- קריאה ראשונה: דוח בסיס, ואז נשמר הצילום ב־`$PROFILE_HOME/data/apartment-board-snapshot.json`.
- בלי שינוי בלוח: הסקריפט לא מדפיס כלום, ו־Hermes לא שולח הודעה.
- מודעה חדשה, שינוי מחיר או פרטים, או מודעה שירדה מהלוח: הדוח העברי נשלח כמו שהוא.
- כשל בקריאת הלוח: הסקריפט נכשל, ו־Hermes יכול לשלוח התראת שגיאה.
- `--dry-run` מדפיס ואינו מעדכן את הצילום.

בדיקה ידנית בלי שליחה לטלגרם:

```bash
cd "$REPO/research"
PYTHONPATH=. python3 -m rentwatch report --from-board --dry-run --local-snapshot \
  --snapshot /tmp/apartment-board-snapshot.json
```

הדוח משקף את הלוח החי בזמן הריצה. חיפוש שעדיין לא עדכן את הלוח לא יופיע בהודעה.
