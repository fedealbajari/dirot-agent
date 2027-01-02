# לוח דירות

לוח מחקר משותף לחיפוש דירה להשכרה ביד אליהו והסביבה.

## האתר

```bash
npm install
npm run dev
```

כל אחד בוחר שם, מסמן דירות, כותב הערות, ושולח הודעה לסוכן.

## כללי החילוץ

הכללים נמצאים ב־`research/RULES.md`.

## חיפוש בוקר

הסריקה נבדקת כל שעה, ורצה לפי ההגדרות בלוח. ברירת המחדל היא כל יום ב־08:00 Asia/Jerusalem. הפרטים ב־`research/MORNING.md`.

## דוח טלגרם

אחרי בדיקת המקורות ועדכון הלוח:

```bash
cd research
PYTHONPATH=. python3 -m rentwatch report --dry-run
PYTHONPATH=. python3 -m rentwatch report --send --checked-sources yad2,madlan,onmap --unchecked facebook
```

הדוח נשלח רק כשיש מודעה חדשה או שינוי. בלי שינוי לא נשלחת הודעה.

מסירה מתוך Hermes בפרופיל `yael` מתוארת ב־`research/hermes/README.md`. הסקריפט קורא את הלוח החי ושולח רק כשיש שינוי.
