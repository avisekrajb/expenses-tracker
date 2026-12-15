# Kharcha – Kathmandu Expense Tracker

Mobile-first expense tracker (React + Vite) with a Node/Express + MongoDB Atlas API,
Cloudinary image storage, budgets, friend loans (give & take), receipt photos, insights,
search/filters, CSV export, tags, recurring expenses, bill splitting, JSON backup and
bar / line / pie charts (daily to 10-year reports, month navigation, dark mode, profile photo).

**v2.0** adds a responsive public marketing website with full SEO, an installable PWA,
donation details (eSewa + bank), admin controls and real Web Push device
notifications. Visitors see the public site until they log in; the five-tab dashboard
is unchanged and still uses hash routing (`#/home`, `#/expenses`, `#/budget`, `#/loans`,
`#/total`, with Profile in the avatar menu).

**v2.4** makes admin accounts open `/admin` from the same shared login form and
adds five quick wins: adjustable budget alerts, cloud-synced savings goals, an
expense calendar, CSV/PDF export and a 7-day spending streak. Each has its own
admin feature switch.

## Features

### Core
- Email/password accounts (JWT), profile photo, light/dark mode.
- 10 categories: Travel, Eating, Hostel Rent, Water, Clothes, Medicine, Hair Cut, Recharge, Home, Others.
- Add / edit / delete expenses (delete requires the account password).
- Reports from daily up to 10 years, month navigation, bar / line / pie charts.
- Mobile app layout with bottom navigation.

### Added in v1.1
1. **Monthly budgets** – overall + per-category limits, progress bars and over-budget alerts.
2. **Receipt photos** – attach a receipt to any expense, stored on Cloudinary and viewable full-screen.
3. **Search & filters** – search descriptions/categories, filter by category, date range and amount.
4. **CSV export** – download the currently filtered expenses as a spreadsheet-ready CSV.
5. **Insights** – month-over-month change, daily average, projected month spend, biggest expense, active days, add streak.

### Added in v1.2
6. **Give & Take** – track money you lend to or borrow from friends: friend name, amount, date, optional return-by date and note, with settle / undo, edit, delete, search, filters and a "to receive / to pay / net" summary on Home and the new tab.

### Added in v1.3
7. **Detailed profile** – account info, member-since date, spending stats, monthly budget and friend balance, opened from the avatar dropdown.
8. **Five bottom-nav buttons** – Profile moved into the avatar menu (with theme toggle and logout).
9. **Hash routing** – the selected section is in the URL (`#/home`, `#/expenses`, `#/budget`, `#/loans`, `#/total`, `#/profile`), so refreshing or sharing a link keeps the same page.

### Added in v1.4
10. **Fixed money math** – (the requested calculation fix) all amounts are summed in integer paisa with symmetric rounding, safe percentages/averages and exact bill splits; a "math check" card cross-verifies day, category and loan totals.
11. **Tags** – add up to five tags per expense, filter by tag, search tags and include them in CSV export.
12. **Split a bill** – split any expense with friends; each share is created as a "they owe you" loan, with equal-split help and a "your share" remainder.
13. **Recurring expenses** – mark an expense as monthly and add all due repeats for the month in one tap.
14. **Custom date-range reports** – pick any from/to range in Total.
15. **Six-month comparison** – month-by-month totals with month-over-month deltas, and the correct "avg / month" figure in month view.
16. **Daily budget pace** – Home shows how much you can spend per remaining day and whether you are ahead of or under pace.
17. **Overdue loan alerts** – overdue count in the API summary, Home banner and Give/Take filter.
18. **Quick-add favourites** – one-tap buttons for your three most-used categories with their last amount.
19. **JSON backup** – download expenses, loans, current budget and the math-check result as one file.
20. **Toast feedback** – inline success/error messages replace browser alerts.

### Added in v2.0
21. **Public website** – responsive Home, About, Services, Contact and Donate pages with a Login link. Unauthenticated visitors always land here; logging in opens the private dashboard.
22. **SEO** – per-route titles, descriptions, keywords, canonical URLs, Open Graph / Twitter cards, JSON-LD structured data, `robots.txt`, `sitemap.xml`, a static social cover and a PWA manifest. The dashboard is `noindex`.
23. **Installable app** – full PWA manifest (192/512 icons, maskable icons, shortcuts), service worker with offline app shell, and an “Install app” button that uses the native `beforeinstallprompt` flow.
24. **Donations** – a public Donate page with copy-to-clipboard eSewa ID/account name and bank details (bank, account, branch, SWIFT/IFSC), plus optional QR and a signed-in pledge tracker. Details come from environment variables; placeholders are clearly flagged until replaced.
25. **Device notifications** – real Web Push with VAPID keys, subscription stored per device, a Test button, and a secured daily cron that sends deduplicated alerts for budget limits, overdue friend loans and recurring expenses due.

### Added in v2.4
26. **Shared admin login** – sign in once from `/login`; admin accounts open `/admin`, everyone else opens the dashboard.
27. **Budget alerts** – choose a 70/80/90/100% warning level, see near-limit categories and a month-end forecast.
28. **Savings goals** – cloud-synced targets with saved amounts, deadlines, progress bars and contributions.
29. **Expense calendar** – tap any date to review that day's spending, with month navigation.
30. **CSV & PDF export** – download the current report as a spreadsheet or open a print-ready PDF view.
31. **7-day spending streak** – a simple daily logging habit tracker on Home.

> No SEO tool can guarantee a #1 ranking. This site implements the technical and content
> groundwork (crawlability, metadata, structured data, fast static assets); search engines
> decide rankings from relevance, links and freshness.

## Run locally

```bash
# 1) API
cd server
cp .env.example .env        # fill in MongoDB Atlas + Cloudinary values
npm install
npm run dev                 # http://localhost:5000

# 2) Client (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Docker alternative: `docker compose up`.

## Environment (`server/.env`)

| Name | Meaning |
|---|---|
| `MONGO_URI` | MongoDB connection string (`mongodb+srv://...`) |
| `MONGODB_DB` | Database name (e.g. `expensetracker`) |
| `JWT_SECRET` | Long random string used to sign login tokens |
| `PORT` | API port (default 5000) |
| `CLIENT_URL` | Allowed browser origin(s), comma-separated |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Web Push keys (`npx web-push generate-vapid-keys`) |
| `VAPID_SUBJECT` | Contact URI for push, e.g. `mailto:hello@kharcha.app` |
| `CRON_SECRET` | Secret required by `GET /api/cron/notify` |
| `ADMIN_EMAILS` | Comma-separated admin emails; the bootstrap password creates the first admin account |
| `ADMIN_BOOTSTRAP_PASSWORD` | Password for the bootstrap admin account |
| `DONATION_ESEWA_ID` / `DONATION_ESEWA_NAME` | eSewa ID and account name shown on Donate |
| `DONATION_BANK_NAME` / `DONATION_BANK_ACCOUNT` / `DONATION_BANK_BRANCH` / `DONATION_BANK_SWIFT` | Bank transfer details |
| `DONATION_QR_URL` | Optional public URL of a donation QR image |
| `DONATION_NOTE` | Short note shown on the Donate page (replace the placeholder warning with real details) |

`client/.env`:

| Name | Meaning |
|---|---|
| `VITE_API_URL` | API base URL, e.g. `https://kharcha-api.vercel.app/api` |

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/signup` | Create account |
| POST | `/api/auth/login` | Log in; returns JWT and goes straight to the dashboard |
| GET | `/api/auth/me` | Current user |
| GET | `/api/expenses` | List expenses |
| POST | `/api/expenses` | Create expense (`tags`, `recurring`, `receipt`, `receiptPublicId` optional) |
| PUT | `/api/expenses/:id` | Update expense |
| DELETE | `/api/expenses/:id` | Delete (body `{ password }`) |
| GET | `/api/expenses/summary?from=&to=` | Totals plus `byTag` and `recurring` counts |
| GET / PUT / DELETE | `/api/budgets/:month` | Monthly budget (`YYYY-MM`) |
| GET / POST | `/api/loans` | List friend loans (`?type=given\|taken&settled=true\|false&q=name`) / create |
| GET | `/api/loans/summary` | Money to receive, to pay, net, overdue count/amount and record counts |
| PUT | `/api/loans/:id` | Edit a friend loan (`settled` accepted) |
| PUT | `/api/loans/:id/settle` | Settle a loan or reopen it with `{ "settled": false }` |
| DELETE | `/api/loans/:id` | Delete a friend loan |
| POST | `/api/uploads/receipt` | Upload receipt image (multipart `receipt`) |
| PUT | `/api/users/me` | Update name / profile photo |
| DELETE | `/api/users/me/photo` | Remove profile photo |
| GET | `/api/config` | Public app info, push key and donation details |
| GET | `/api/notifications/config` | Push enabled flag + VAPID public key |
| POST | `/api/notifications/subscribe` | Save a device subscription (`{ subscription, device }`) |
| GET | `/api/notifications/subscriptions` | List this user's devices |
| DELETE | `/api/notifications/unsubscribe` | Remove a device subscription |
| POST | `/api/notifications/test` | Send a test push to this user's devices |
| POST | `/api/notifications/check` | Run alert checks for this user |
| GET | `/api/cron/notify` | Daily alert cron (Bearer `CRON_SECRET`) |
| GET / POST | `/api/donations/stats`, `/api/donations` | Public totals / record a signed-in pledge |
| GET | `/api/donations/me` | Your pledge history and total |
| GET | `/api/health` | Health + Cloudinary status |

## Deploy on Vercel (two projects, one repo)

**Backend – project root `server`**
- Framework preset: Other
- Environment variables: `NODE_ENV=production`, `MONGO_URI`, `MONGODB_DB`,
  `JWT_SECRET`, `CLIENT_URL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
  `CLOUDINARY_API_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`,
  `CRON_SECRET`, `ADMIN_EMAILS`, `ADMIN_BOOTSTRAP_PASSWORD` and all the `DONATION_*` values listed above.
- `server/vercel.json` routes every request to `api/index.js` (Express) and schedules
  `GET /api/cron/notify` daily at 06:00 UTC. Vercel sends `Authorization: Bearer $CRON_SECRET`
  automatically when a `CRON_SECRET` environment variable exists.

**Frontend – project root `client`**
- Framework preset: Vite, build `npm run build`, output `dist`
- Environment variable: `VITE_API_URL=https://<backend-project>.vercel.app/api`

In MongoDB Atlas → Network Access allow `0.0.0.0/0` so Vercel can connect.

## Tests

```bash
cd server
MONGO_URI="mongodb+srv://..." MONGODB_DB=expensetracker_test JWT_SECRET=test \
  node test/e2e.mjs
```

The suite covers money math (rounding, exact splits, safe percentages), auth, validation,
CRUD, summaries, budgets, tags, recurring expenses, friend loans (give/take, settle,
filters, overdue and summary), Cloudinary uploads, receipts, profile photos, CORS and
password-protected deletes, plus v2.0 config, donations, push subscription validation,
cron auth and the complete TOTP/backup-code lifecycle.

## Notes
- Never commit `.env` files (they are in `.gitignore`).
- Receipts and avatars are stored on Cloudinary; when Cloudinary is not configured the API
  falls back to inline data URLs for local development.
- Deleting an expense or replacing a receipt removes the old Cloudinary asset.
