# Family Expense App — Detailed Tasks

Each task has: what to build, details, and when it is **done**.
Stack (all free): HTML + CSS + vanilla JavaScript, Chart.js, jsPDF, SheetJS, Firebase Firestore (Spark free plan), GitHub Pages.

Legend: 🟢 easy · 🟡 medium · 🔴 harder

---

## Phase 1 — Project setup & design system

### 1.1 Folder structure 🟢
```
/index.html
/css/style.css
/js/app.js        (router, startup)
/js/db.js         (storage layer)
/js/members.js
/js/expenses.js
/js/split.js
/js/reports.js
/js/install.js
/manifest.json
/sw.js
/icons/           (192, 512, apple-touch-icon 180)
```
**Done when:** `index.html` opens and loads all files with no console errors.

### 1.2 Apple-style design tokens 🟢
- Font: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif`
- Colours (iOS system): blue `#007AFF`, green `#34C759`, red `#FF3B30`, orange `#FF9500`, grey background `#F2F2F7`, card `#FFFFFF`, label `#000`, secondary label `#8E8E93`, separator `#C6C6C8`
- Dark: background `#000`, card `#1C1C1E`, secondary card `#2C2C2E`, separator `#38383A`
- Radius: cards 12px, buttons 10px, sheets 16px
- Spacing scale: 4, 8, 12, 16, 20, 24
- Font sizes: large title 34 bold, title 22 semibold, body 17, footnote 13
**Done when:** all colours/sizes are CSS variables in `:root`, nothing hard-coded elsewhere.

### 1.3 Dark mode 🟢
- Use `@media (prefers-color-scheme: dark)` to swap the variables.
- Optional setting later: Light / Dark / System.
**Done when:** switching the phone theme changes the app instantly.

### 1.4 App shell & navigation 🟡
- Large title at the top that shrinks into a small centered title on scroll (iOS style).
- Bottom tab bar, 5 tabs with icons + labels: Home, Expenses, Split, Reports, Settings.
- Tab bar: fixed, translucent with `backdrop-filter: blur(20px)`, respects `env(safe-area-inset-bottom)`.
- Hash routing: `#home`, `#expenses`, `#split`, `#reports`, `#settings`.
- Floating or top-right "+" button to add an expense from any tab.
**Done when:** tabs switch without page reload and the back button works.

### 1.5 Reusable UI components 🟡
- Grouped list (inset rounded list, rows with chevron `›`)
- Bottom sheet (slides up, drag handle, tap outside to close)
- Segmented control (e.g. Equal / Amount / %)
- Toast message ("Expense saved")
- Confirm dialog (custom, not `alert()`)
- Empty state (icon + text + button)
- Swipe-left on a row to show Edit / Delete
**Done when:** each component works on a 360px wide phone screen.

### 1.6 Responsive layout 🟢
- Mobile first; on screens > 768px, center content at max 600px width (like an iPad app).
- All tap targets min 44×44px, inputs 16px font (prevents iOS zoom).
**Done when:** no horizontal scroll at 320px, 375px, 768px, 1280px.

---

## Phase 2 — Owner & family members (no OTP)

### 2.1 Data model 🟢
```js
family  = { id, name, ownerId, createdAt }
member  = { id, familyId, firstName, lastName, mobile, role: "owner"|"member", color, createdAt }
```
**Done when:** `db.js` has `addMember`, `updateMember`, `deleteMember`, `getMembers`.

### 2.2 Welcome / owner setup screen 🟢
- Shown only when no family exists.
- Fields: First name*, Last name*, Mobile number* (10 digits, Indian), Family name (default "Patel Family" style: "<Last name> Family").
- Validation: names letters only, auto-capitalise first letter; mobile `^[6-9]\d{9}$`.
- Save → creates family + owner member → go to Home.
**Done when:** after setup, reopening the app goes straight to Home.

### 2.3 Initials avatar 🟢
- Initials = first letter of first name + first letter of last name, uppercase (Ramesh Patel → **RP**).
- Circle with gradient background picked from a fixed palette using a hash of the member id (same person = same colour always).
- Sizes: 28px (lists), 40px (rows), 72px (profile).
**Done when:** every place showing a person uses this avatar.

### 2.4 Add family member 🟢
- Settings → Family → "Add Member" sheet.
- Fields: First name*, Last name*, Mobile*.
- Block duplicate mobile numbers in the same family.
**Done when:** new member appears in the list and in "Paid by" / split pickers.

### 2.5 Edit / remove member 🟡
- Edit name and mobile.
- Remove: not allowed if member has unsettled balance → show "Settle up first".
- Owner cannot be removed.
**Done when:** removing a member with balance is blocked with a clear message.

### 2.6 "Who are you?" on this device 🟡
- On a new phone: enter mobile number → if it matches a member of a family, set that as the current user.
- Store current user id on the device.
- Settings → "Switch user".
**Done when:** Home shows "Hi, Ramesh" and "you owe / you get" for the right person.
> ⚠ No OTP: anyone with the number can join. Add a 4-digit PIN later (Phase 8).

---

## Phase 3 — Expenses

### 3.1 Data model 🟢
```js
expense = {
  id, familyId, amount, categoryId, date, note,
  paidBy, paymentMode: "UPI"|"Cash"|"Card"|"Bank",
  splitType: "none"|"equal"|"amount"|"percent",
  splits: [{ memberId, share }],   // share in ₹
  createdBy, createdAt, updatedAt
}
category = { id, familyId, name, icon?, color, createdAt }
```
**Done when:** CRUD functions exist in `db.js`.

### 3.2 Categories — manual entry 🟢
- Category field is a text input with suggestions from saved categories.
- Typing a new name → "+ Add 'Tuition'" option → saved for next time.
- Starter suggestions (deletable): Grocery, Milk, Vegetables, Electricity, Fuel, School, Medical, Rent, Shopping, Mobile Recharge.
- Case-insensitive duplicate check ("grocery" = "Grocery").
**Done when:** a new category typed once shows as a suggestion next time.

### 3.3 Manage categories 🟢
- Settings → Categories: list with count of expenses in each.
- Rename (updates everywhere), delete (only if unused, or move expenses to "Other").
**Done when:** renaming a category updates old expenses in reports.

### 3.4 Add expense sheet 🟡
- Big amount input at top with ₹ (numeric keypad: `inputmode="decimal"`).
- Category, Date (default today), Note (optional), Paid by (default current user), Payment mode chips.
- "Split this expense" toggle → Phase 4.
- Save button disabled until amount > 0 and category set.
**Done when:** an expense can be added in under 10 seconds.

### 3.5 Expense list 🟢
- Grouped by date: "Today", "Yesterday", "28 Nov 2026".
- Row: category colour dot, category name, note, paid-by avatar, amount right-aligned.
- Day total on each date header.
- Indian number format: `₹1,25,000` (`toLocaleString('en-IN')`).
**Done when:** 500 expenses scroll smoothly.

### 3.6 Edit / delete expense 🟢
- Tap row → detail sheet → Edit / Delete.
- Swipe left → Delete with confirm.
- Undo toast for 5 seconds after delete.
**Done when:** undo restores the deleted expense.

### 3.7 Search & filters 🟡
- Search bar: matches note, category, amount.
- Filter sheet: member, category (multi), payment mode, date range (This month / Last month / Custom).
- Show active filter chips with ✕.
**Done when:** filters combine correctly and the total updates.

---

## Phase 4 — Split between family members

### 4.1 Split options in add sheet 🟡
- Segmented control: **Equal / Amount / %**.
- Member checklist with avatars (who shares this expense).
- Equal: amount ÷ selected members; put leftover paise on the payer.
- Amount: enter ₹ per person; show "₹X left" until it matches total.
- %: enter % per person; must total 100.
**Done when:** save is blocked until the split adds up exactly.

### 4.2 Balance calculation 🟡
- For each expense: payer gets `+amount`, each split member gets `−share`.
- Settlements: payer `+`, receiver `−`.
- Net balance per member = sum.
**Done when:** sum of all balances is always ₹0 (add a unit check).

### 4.3 Simplify debts 🔴
- Greedy: sort debtors and creditors, match the largest of each until all are zero.
- Result: list "Suresh → Ramesh ₹450".
**Done when:** 4 members with mixed balances settle in ≤ 3 payments.

### 4.4 Split screen 🟢
- Top card: "You get ₹1,200" (green) or "You owe ₹300" (red).
- List of members with balance.
- "Suggested payments" list from 4.3.
**Done when:** numbers match manual calculation on sample data.

### 4.5 Settle up 🟢
- Button on each suggested payment → sheet with amount (editable), mode, date.
- Saves a `settlement = { id, from, to, amount, mode, date }`.
- History list of settlements.
**Done when:** after settling, both balances become ₹0.

### 4.6 WhatsApp reminder 🟢
- Button → opens `https://wa.me/91<mobile>?text=...`
- Message: "Hi Suresh, as per our family expenses you owe ₹450 to Ramesh. – Family Expense App"
**Done when:** WhatsApp opens with the right number and text.

---

## Phase 5 — Reports

### 5.1 Home dashboard 🟢
- This month total (big number) + change vs last month (▲12% / ▼5%).
- Cards: My spending, You owe / You get.
- Top 3 categories this month with bars.
- Last 5 expenses + "See all".
**Done when:** Home loads in under 1 second with 1,000 expenses.

### 5.2 Period picker 🟢
- Segmented: Week / Month / Year / Custom, with ‹ › arrows to move periods.
**Done when:** all report cards follow the selected period.

### 5.3 Category report 🟡
- Doughnut chart (Chart.js) + list with amount and %.
- Tap a category → filtered expense list.
**Done when:** list percentages add up to 100%.

### 5.4 Trend report 🟡
- Bar chart: per day (month view) or per month (year view).
- Show average line.
**Done when:** empty days show as 0, not missing.

### 5.5 Member report 🟢
- Paid by each member vs their share, as horizontal bars.
**Done when:** totals match the expense list total.

### 5.6 Payment mode report 🟢
- UPI / Cash / Card / Bank split with amounts and %.

### 5.7 Month vs last month 🟢
- Per category: this month, last month, difference, arrow.

### 5.8 Yearly summary 🟢
- 12-month table: total, top category, highest expense.

### 5.9 Export 🟡
- PDF (jsPDF + autotable): title, period, summary, category table, expense list.
- Excel (SheetJS): sheet of expenses, sheet of category totals.
- Share via `navigator.share` with file, fallback to download.
**Done when:** PDF opens correctly on Android and iPhone.

---

## Phase 6 — Install app (PWA)

### 6.1 Manifest & icons 🟢
- `manifest.json`: name, short_name, `start_url: "./"`, `display: "standalone"`, theme/background colours, icons 192 & 512 (+ maskable).
- `<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">`, `apple-mobile-web-app-capable`, status bar style.
**Done when:** Chrome DevTools → Application → Manifest shows no errors.

### 6.2 Service worker & offline 🟡
- Cache app shell on install; network-first for data, cache-first for static files.
- Version cache name, delete old caches on activate.
**Done when:** app opens in airplane mode after first visit.

### 6.3 Install popup on first open 🟡
- Detect installed: `matchMedia('(display-mode: standalone)').matches` or `navigator.standalone` (iOS) → never show.
- Android/Chrome: catch `beforeinstallprompt`, show own bottom sheet "Install Family Expenses" with app icon + Install button → call `prompt()`.
- iPhone Safari: show steps with icons: Tap Share ⬆ → "Add to Home Screen" → Add.
- "Not now" → store date; show again after 3 days.
- Listen to `appinstalled` → store `installed = true`, hide forever.
**Done when:** popup shows once on first visit, never after install.

### 6.4 Install option in Settings 🟢
- "Install App" row in Settings for users who skipped the popup.

---

## Phase 7 — Sync & backup (Firebase free plan)

### 7.1 Firebase project 🟢
- Create project, enable Firestore, add web app, copy config into `js/firebase-config.js`.
**Done when:** a test document can be written from the app.

### 7.2 Firestore structure 🟡
```
families/{familyId}
families/{familyId}/members/{memberId}
families/{familyId}/expenses/{expenseId}
families/{familyId}/categories/{categoryId}
families/{familyId}/settlements/{id}
phoneIndex/{mobile} → { familyId, memberId }
```

### 7.3 Storage layer switch 🟡
- `db.js` uses localStorage first; then Firestore with offline persistence (`enableIndexedDbPersistence`).
- Real-time listeners update screens when another member adds an expense.
**Done when:** expense added on phone A appears on phone B within 2 seconds.

### 7.4 Security rules 🔴
- Restrict read/write to `families/{familyId}` only; validate field types and amount > 0.
- Without login this is weak → see Phase 8.

### 7.5 Backup / restore 🟢
- Settings → Export backup (JSON file) / Import backup (with preview + confirm).
**Done when:** restore on a new phone shows all old data.

---

## Phase 8 — Later (not now)
- 4-digit PIN per member, or Firebase phone OTP
- Recurring expenses (rent, EMI)
- Monthly budget per category
- Receipt photo
- Hindi / Gujarati language

---

## Phase 9 — Testing & launch
- [ ] Test on Android Chrome, iPhone Safari, desktop Chrome
- [ ] Test with 1, 2 and 6 family members
- [ ] Lighthouse: PWA installable, performance > 90
- [ ] Enable GitHub Pages: Settings → Pages → Branch `main` / root
- [ ] Share link with family
