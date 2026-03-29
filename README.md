# ArchiToday — מדריך דיפלוי ל-Vercel

## מה צריך לפני שמתחילים
- חשבון GitHub (חינמי) — github.com
- חשבון Vercel (חינמי) — vercel.com
- מפתח Google Gemini API (חינמי) — aistudio.google.com

---

## שלב 1 — קבלת מפתח Gemini

1. כנס ל: https://aistudio.google.com/app/apikey
2. לחץ **"Create API Key"**
3. העתק את המפתח — תצטרך אותו בהמשך

---

## שלב 2 — העלאה ל-GitHub

1. כנס ל-github.com ולחץ **"New repository"**
2. שם: `architoday` — לחץ **"Create repository"**
3. גרור את כל הקבצים (index.html, api/, vercel.json, package.json) לתוך הריפוזיטורי
4. לחץ **"Commit changes"**

---

## שלב 3 — חיבור ל-Vercel

1. כנס ל-vercel.com ולחץ **"Add New Project"**
2. בחר את ה-repository `architoday`
3. לחץ **"Deploy"**

---

## שלב 4 — הוספת Vercel KV (מסד נתונים)

1. בדשבורד של הפרויקט ב-Vercel לחץ **"Storage"**
2. לחץ **"Create Database"** → בחר **"KV"**
3. שם: `architoday-kv` → לחץ **"Create"**
4. לחץ **"Connect Project"** → בחר את הפרויקט שלך

---

## שלב 5 — הגדרת משתני סביבה

בדשבורד של הפרויקט ב-Vercel → **Settings** → **Environment Variables**

הוסף את המשתנים הבאים:

| Name | Value |
|------|-------|
| `GEMINI_API_KEY` | המפתח שקיבלת בשלב 1 |
| `UNSPLASH_ACCESS_KEY` | `Jd9OSyfX0VeFi4Ee8qj8AbgtM1lMUkLhuK2SsqNZh3E` |
| `CRON_SECRET` | כל מחרוזת אקראית, למשל: `my-secret-123` |

לחץ **"Save"** ואז **"Redeploy"** כדי שהמשתנים ייכנסו לתוקף.

---

## שלב 6 — הרצה ראשונה ידנית

כדי לראות שהכל עובד, בצע בקשה ידנית:

```
https://YOUR-SITE.vercel.app/api/daily-update
```

עם header:
```
Authorization: Bearer my-secret-123
```

(החלף את `my-secret-123` ב-CRON_SECRET שהגדרת)

אפשר גם פשוט לפתוח את הכתובת בדפדפן לאחר שמוסיפים ב-daily-update.js שורה זמנית:
```js
// בתחילת הפונקציה handler, בפיתוח בלבד:
if (req.method === 'GET') { /* allow */ }
```

---

## שלב 7 — עדכון index.html לטעון מה-API

פתח את `index.html` ובחלק ה-JS הוסף בפונקציית `window.onload`:

```js
// טעינת פרויקטי היום מה-API
async function loadTodayProjects() {
  try {
    const res = await fetch('/api/projects?type=today');
    const data = await res.json();
    // data = { contemporary: {...}, classic: {...}, israel: {...}, art: {...} }
    Object.assign(TODAY_PROJECTS, data);
    refreshTexts();
    setTimeout(loadAllImgs, 0);
  } catch(e) {
    console.warn('Using fallback data', e);
  }
}
loadTodayProjects();
```

---

## תוצאה סופית

- כל יום ב-07:00 (שעון ישראל) — Vercel מפעיל את ה-Cron
- Gemini בוחר 4 פרויקטים חדשים (אחד לכל קטגוריה)
- הפרויקטים נשמרים ב-KV
- כל מי שפותח את האתר רואה אותם
- הפרויקטים הישנים נשמרים בארכיון (עד 90 יום)

## עלות כוללת: $0 ✓
