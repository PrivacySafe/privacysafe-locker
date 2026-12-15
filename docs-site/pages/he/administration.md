<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: ניהול
description: נהלו הזמנות, גישה, תוכניות, מגבלות וניקוי בעזרת כלי הניהול דרך SSH.

אין ממשק ניהול בווב. התחברו ב־SSH והריצו את כלי הניהול בחשבון השירות:

```bash
privacysafe-locker-admin COMMAND [options]
```

פקודות הגישה מתקשרות עם השרת הפועל. הן מבקשות מכם להזין את קוד הגישה במקום לקבל אותו בשורת הפקודה. `revoke` מבקש אישור. פקודות מחיקה מציגות תצוגה מקדימה בלבד עד שמוסיפים `--execute`. השתמשו ב־`--offline` רק כשהשרת עצור. הפקודות משנות את המצב הנוכחי בלי לתעד או לשמור היסטוריה.

## הזמנות וגישה

| פקודה | מה היא עושה |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | יוצרת הזמנה לשימוש חד־פעמי. היא מוצגת פעם אחת ורק ה־hash שלה נשמר. לגישה שנוצרת אין תפוגה. |
| `invite-cancel` | מבטלת הזמנה שלא נוצלה |
| `access-status` | האם היא קיימת ומה התוכנית שלה |
| `tier-set --tier T` | משנה תוכנית בלי לאפס את השימוש |
| `revoke` | מסיימת גישה לתמיד ומוחקת את הרשומות שלה. הקלידו REVOKE לאישור אחרי בדיקת הרכישה. |
| `maintenance` | מנקה הזמנות שפגו ופעולות שנתקעו |

## מגבלות

| פקודה | מה היא עושה |
|---|---|
| `limits-policy` | מציגה את ארבע התוכניות ואת מגבלות השרת |
| `limits-show` | המגבלות בתוקף ומה שנותר |
| `limits-set --uploads N --bytes N --max-file N` | מגבלות מותאמות לגישה אחת |
| `limits-clear` | חוזרת למגבלות התוכנית |
| `allowance-reset` | ממלאת את המכסה מיד |

## Lockers ודיווחים

Locker מוחק פריטים שפגו באופן אוטומטי. השתמשו בכלי כדי למחוק Lockers ישנים ממספר ימים מסוים. אפשר גם לעצור Locker שדווח (`disable` עם הקוד שלו). הכלי לא יכול לדעת מי יצר אותו, כי המידע הזה לא נשמר.

## תוסף WordPress

השתמשו ב־`provision-token` כדי ליצור את האסימון עבור [תוסף WordPress](wordpress-plugin.html). Locker מציג אותו פעם אחת. בקשות מתקבלות רק לכמה דקות ולא נשמרות.

## מחירי שוק לקריפטו ולתשלומים

המרות מטבע בכרטיסי איש קשר משתמשות במחירים ציבוריים. המתקין מגדיר שירות מחירים נפרד, שכבוי כברירת מחדל. כדי להפעיל אותו:

1. שמרו את מפתח ה־API של CoinGecko ב־`/etc/privacysafe-locker/coingecko.key` עם הרשאת קריאה ל־root בלבד. השתמשו ב־`sudo install -m 0400 /dev/null` כדי ליצור את הקובץ, ואז ב־`sudoedit` כדי לערוך אותו. כך המפתח נשאר מחוץ להיסטוריית המעטפת.
2. הריצו פעם אחת: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. הוא בודק את התוכנית, את היתרה ואת המידע הציבורי על האסימונים CIA ו־AUDD.
3. הגדירו `MD_TRANSPORT=subscription` ב־`/etc/privacysafe-locker/market-data.env`. הוסיפו `MD_PUBLISH_CONFIRMED=yes` רק אם CoinGecko אישרה בכתב שמותר לכם לפרסם את הפיד הזה. אחר כך הריצו `sudo systemctl enable --now privacysafe-locker-market-data`.

השירות מבקש רשימה קבועה של נכסים לפי לוח זמנים קבוע, כ־108,000 בקשות בחודש. תקציב חודשי קשיח מגביל את השימוש. הוא לא שולח ל־CoinGecko שום מידע על החברים שלכם. כל שאר התכונות של Locker עובדות בלעדיו. ראו `tools/market-data/README.md` לפרטים.

## תחזוקה ובדיקות

| פקודה | מה היא עושה |
|---|---|
| `doctor` | בדיקות לקריאה בלבד של הרשאות תיקיות, אינדקסים וקובצי רשומות; בלי נתוני לקוחות |
| `privacy-audit` | בדיקה לקריאה בלבד של הגדרות הפרטיות. לא בודקת את המארח, את ה־proxy או את הגיבויים. |
| `defense-audit` | מציגה מגבלות קצב ושטח פנוי להעלאות |
| `temp-cleanup` | מוחקת העלאות לא גמורות שישנות מ־24 שעות |
| `purge-older DAYS` | מציגה תצוגה מקדימה של מחיקת כל Locker שישן מ־DAYS; הוסיפו `--execute --confirm-all` כדי למחוק |

הריצו `privacysafe-locker-admin help` לרשימה המלאה של הפקודות והאפשרויות.
