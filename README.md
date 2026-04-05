# Trackalytics — Finance Dashboard
Trackalytics is the product name (like “Track” + “Analytics”): track cash flow, spending, and trends in one place.

# Trackalytics — Finance Dashboard

A **static, frontend-only** personal finance dashboard: summary metrics, trend and category charts, filterable transactions, **simulated role-based UI** (viewer vs admin), insights from mock data, **~18 months** of seeded INR transactions (non-linear trends on charts), and **local state** with optional persistence.

## How to run (terminal)

From the project folder, start a simple HTTP server (ES modules need `http://`, not `file://`):

```bash
cd /Users/jayaveer/Required_Assignments/zorvyn-finance-dashboard
python3 -m http.server 8080
```

Then open **http://localhost:8080** in your browser.

**Alternative** (if you use Node’s `npx`):

```bash
cd /Users/jayaveer/Required_Assignments/zorvyn-finance-dashboard
npx --yes serve -l 8080
```

No `npm install` or build step is required for the Python option.

## Branding & logo

- **Name**: Trackalytics (`js/brand.js`) — tagline: *Track money. See the story.*
- **Logo**: SVG mark (gradient + chart path + pulse dot) in the **sidebar**, **header**, and **intro** screen. Click the logo to **smooth-scroll** to Overview.

## Approach overview

| Area | Choice |
|------|--------|
| Stack | Vanilla **JavaScript (ES modules)** |
| Styling | **Tailwind CSS** via CDN + `styles.css` |
| Charts | **Chart.js** — mixed bar + line (monthly net + cumulative balance), doughnut, crosshair plugin |
| State | **`js/state.js`** + **localStorage** (`trackalytics_finance_v1`) |
| Data | **~18 months** (Jan 2025 → Jun 2026) generated in **`js/db.js`** with varied salary, freelance spikes, rent waves, and one-off expenses so the **cumulative line is not visually linear** |

## Features (assignment)

1. **Dashboard** — KPIs with MoM badges, hero balance, analytics charts (₹).
2. **Transactions** — Filter, search, sort; Admin can add/edit/delete.
3. **Roles** — Viewer vs Admin (demo).
4. **Insights** — Automated lines from data.
5. **Intro animation** — First visit per tab session: hero zoom-out (skipped if `prefers-reduced-motion` or **Skip intro**). Session key: `trackalytics_intro_v1`.

## Project structure

```
zorvyn-finance-dashboard/
├── index.html
├── styles.css
├── README.md
└── js/
    ├── main.js
    ├── state.js
    ├── brand.js        # Trackalytics name + SVG logo HTML
    ├── db.js           # Seed (~18 months), persistence key
    ├── format.js
    ├── mathUtils.js
    ├── analytics.js
    ├── charts.js
    └── ui.js
```

## Reset / re-test intro

- Clear **localStorage** key `trackalytics_finance_v1` to reload the full **18-month seed**.
- Clear **sessionStorage** key `trackalytics_intro_v1` (or open a **new tab**) to see the intro again.

## Submission

Zip this folder or push to a repository and share the link as required by the assignment form.
