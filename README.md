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
- [ ] iOS-style layout (large titles, rounded cards, blurred bottom tab bar, system fonts)
- [ ] Tabs: Home · Expenses · Split · Reports · Settings
- [ ] Automatic dark mode
- [ ] Mobile first, also works on desktop

### Phase 2: Owner and family (no OTP for now)
- [ ] Owner signs up with first name, last name, mobile number
- [ ] Owner adds family members (first name, last name, mobile)
- [ ] Initials avatar in a coloured circle (Ramesh Patel → RP)
- [ ] Edit / remove members
- [ ] Member joins by entering a mobile number the owner already added

### Phase 3: Expenses
- [ ] Add expense: amount, category, date, note, paid by, payment mode (UPI/Cash/Card)
- [ ] Categories entered manually and saved; suggested ones can be deleted
- [ ] Manage categories (add, rename, delete)
- [ ] Edit / delete expenses
- [ ] Search and filter (member, category, date, payment mode)

### Phase 4: Split
- [ ] Split each expense: equal, by amount, by %
- [ ] Balances: who owes whom
- [ ] Simplify debts
- [ ] Settle up
- [ ] WhatsApp reminder (wa.me link)

### Phase 5: Reports
- [ ] Home summary: month total, my share, owe/owed, recent entries
- [ ] Category pie chart
- [ ] Daily/monthly trend chart
- [ ] Spend by member and payment mode
- [ ] This month vs last month
- [ ] Yearly summary
- [ ] Export PDF / Excel

### Phase 6: Install app (PWA)
- [ ] Manifest and app icons
- [ ] Install popup on first visit (Android one-tap, iPhone "Add to Home Screen" steps)
- [ ] Hide popup once installed; ask again later if skipped
- [ ] Offline support (service worker)

### Phase 7: Sync and backup
- [ ] Firebase sync for the whole family
- [ ] Backup / restore as JSON

> Note: add OTP or a 4-digit PIN before real families use the app.
