# Family Expense App

A family expense tracker with Apple-style design: expenses, splits between family members, and reports. Works as an installable mobile app (PWA).

## Free stack
- HTML, CSS, JavaScript
- Firebase Firestore (free tier) for sync
- Chart.js for charts, jsPDF for PDF export
- Hosting: GitHub Pages

## Tasks

Full detailed breakdown with "done when" checks: [TASKS.md](TASKS.md)

### Phase 1: Setup
- [x] iOS-style layout (large titles, rounded cards, blurred bottom tab bar, system fonts)
- [x] Tabs: Home · Expenses · Split · Reports · Settings
- [x] Automatic dark mode
- [x] Mobile first, also works on desktop

### Phase 2: Owner and family (no OTP for now)
- [x] Owner signs up with first name, last name, mobile number
- [x] Owner adds family members (first name, last name, mobile)
- [x] Initials avatar in a coloured circle (Ramesh Patel → RP)
- [x] Edit / remove members
- [x] Member joins by entering a mobile number the owner already added

### Phase 3: Expenses
- [x] Add expense: amount, category, date, note, paid by, payment mode (UPI/Cash/Card)
- [x] Categories entered manually and saved; suggested ones can be deleted
- [x] Manage categories (add, rename, delete)
- [x] Edit / delete expenses
- [x] Search and filter (member, category, date, payment mode)

### Phase 4: Split
- [x] Split each expense: equal, by amount, by %
- [x] Balances: who owes whom
- [x] Simplify debts
- [x] Settle up
- [x] WhatsApp reminder (wa.me link)

### Phase 5: Reports
- [x] Home summary: month total, my share, owe/owed, recent entries
- [x] Category pie chart
- [x] Daily/monthly trend chart
- [x] Spend by member and payment mode
- [x] This month vs last month
- [x] Yearly summary
- [x] Export PDF / Excel

### Phase 6: Install app (PWA)
- [x] Manifest and app icons
- [x] Install popup on first visit (Android one-tap, iPhone "Add to Home Screen" steps)
- [x] Hide popup once installed; ask again later if skipped
- [x] Offline support (service worker)

### Phase 7: Sync and backup
- [x] Firebase sync for the whole family (optional: add config in js/firebase-config.js)
- [x] Backup / restore as JSON

> Note: add OTP or a 4-digit PIN before real families use the app.

## Run / deploy
- Local: `python3 -m http.server 8000` → open http://localhost:8000
- Deploy: hosted on Cloudflare Pages (project `family-expense-app`), auto-deploys on every push to the production branch.
- Visiting the site link shows only a "Download App" page (Android one-tap install, iPhone Add to Home Screen steps). The app itself opens once installed. For development use `?web=1` to run it in a browser tab.
- Family sync, invite links and the admin console run on Cloudflare Pages Functions + D1 (free tier): see `functions/api` and `schema.sql`. Admin console: `/admin` (phone and password stored as Cloudflare secrets); admins can set any family Active or Inactive (inactive families are locked out).
