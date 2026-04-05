import { buildInsights, getDashboardKpis, totals } from "./analytics.js";
import { logoMarkHtml, SITE_NAME, SITE_TAGLINE } from "./brand.js";
import { CATEGORIES } from "./db.js";
import { formatINR } from "./format.js";
import { updateCharts } from "./charts.js";
import { roundMoney } from "./mathUtils.js";
import {
  addTransaction,
  exportCsv,
  exportJson,
  getState,
  removeTransaction,
  setFilters,
  setRole,
  toggleTheme,
  updateTransaction,
} from "./state.js";

/** @typedef {import('./db.js').Transaction} Transaction */

const INTRO_KEY = "trackalytics_intro_v1";

const money = (n) => formatINR(n);

function introDone() {
  return sessionStorage.getItem(INTRO_KEY) === "1";
}

function markIntroDone() {
  sessionStorage.setItem(INTRO_KEY, "1");
}

/** @param {number | null} pct */
function momBadge(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) {
    return `<span class="stat-badge stat-badge--muted">— vs prior month</span>`;
  }
  const up = pct >= 0;
  const cls = up ? "stat-badge--up" : "stat-badge--down";
  const sign = pct > 0 ? "+" : "";
  const abs = roundMoney(Math.abs(pct), 1);
  return `<span class="stat-badge ${cls}">${sign}${abs}% vs prior month</span>`;
}

/** @param {Transaction[]} txs @param {{ type: string; category: string; search: string; sort: string }} filters */
function applyFilters(txs, filters) {
  let out = txs.slice();
  if (filters.type) {
    out = out.filter((t) => t.type === filters.type);
  }
  if (filters.category) {
    out = out.filter((t) => t.category === filters.category);
  }
  if (filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    out = out.filter(
      (t) =>
        t.note?.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.amount.toString().includes(q)
    );
  }
  const mul = (t) => t.date + t.id;
  out.sort((a, b) => {
    switch (filters.sort) {
      case "date-asc":
        return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
      case "amount-desc":
        return b.amount - a.amount || mul(a).localeCompare(mul(b));
      case "amount-asc":
        return a.amount - b.amount || mul(a).localeCompare(mul(b));
      case "date-desc":
      default:
        return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
    }
  });
  return out;
}

function uid() {
  return `t_${crypto.randomUUID?.() ?? Date.now()}_${Math.random().toString(16).slice(2)}`;
}

/** @param {{ balance: number; balanceMomPct: number | null }} kpis */
function introLayerHtml(kpis) {
  const bal = money(kpis.balance);
  return `
    <div id="intro-layer" class="intro-layer" role="dialog" aria-modal="true" aria-labelledby="intro-title" aria-describedby="intro-desc">
      <div class="intro-vignette" aria-hidden="true"></div>
      <div class="intro-center">
        <div class="intro-balance-card">
          <div class="mb-6 flex justify-center">
            ${logoMarkHtml("intro-logo scale-110")}
          </div>
          <div class="flex items-start justify-between gap-4">
            <h2 id="intro-title" class="text-sm font-semibold text-white">Your Balance · ${SITE_NAME}</h2>
            <span class="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-medium text-slate-300">INR (₹)</span>
          </div>
          <p id="intro-desc" class="mt-1 text-xs text-slate-500">Balance</p>
          <p class="intro-balance-amount font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">${bal}</p>
          <div class="mt-3 flex flex-wrap items-center gap-2">
            ${momBadge(kpis.balanceMomPct)}
          </div>
          <div class="intro-health mt-8 rounded-2xl border border-white/10 bg-slate-950/60 p-5">
            <p class="text-center text-xs font-semibold text-slate-200">Finance health</p>
            <div class="mt-3 flex items-center justify-center gap-2 text-xs text-slate-400">
              <span class="intro-spinner" aria-hidden="true"></span>
              <span>Updating health status…</span>
            </div>
            <div class="intro-globe mt-5" aria-hidden="true">
              <div class="intro-globe-sphere"></div>
            </div>
          </div>
        </div>
        <button type="button" id="intro-skip" class="intro-skip mt-8 text-sm font-medium text-slate-400 underline decoration-slate-600 underline-offset-4 hover:text-white">
          Skip intro
        </button>
      </div>
    </div>
  `;
}

export function render() {
  const { transactions, role, filters, theme } = getState();
  const app = document.getElementById("app");
  if (!app) return;

  const showIntro = !introDone();
  const kpis = getDashboardKpis(transactions);
  const allTotals = totals(transactions);
  const filtered = applyFilters(transactions, filters);
  const insights = buildInsights(transactions);

  app.innerHTML = `
    <a href="#main" class="skip-link">Skip to content</a>
    ${showIntro ? introLayerHtml(kpis) : ""}

    <div id="dashboard-root" class="dashboard-root ${showIntro ? "dashboard-root--prep" : "dashboard-root--ready"}">
    <div class="ambient-wrap relative flex min-h-screen flex-row overflow-x-hidden">
      <div class="orb orb-a" aria-hidden="true"></div>
      <div class="orb orb-b" aria-hidden="true"></div>
      <div class="orb orb-c" aria-hidden="true"></div>

      <aside class="sidebar hidden shrink-0 lg:flex" aria-label="Main navigation">
        <div class="sidebar-brand items-center gap-3">
          ${logoMarkHtml("shrink-0")}
          <div class="min-w-0">
            <p class="truncate font-display text-sm font-semibold">${SITE_NAME}</p>
            <p class="text-[10px] text-slate-500 dark:text-slate-400">${SITE_TAGLINE}</p>
          </div>
        </div>
        <nav class="sidebar-nav mt-8 flex flex-col gap-1">
          ${navItem("#section-overview", "Overview", true)}
          ${navItem("#section-charts", "Analytics", false)}
          ${navItem("#section-insights", "Insights", false)}
          ${navItem("#section-transactions", "Transactions", false)}
        </nav>
        <div class="sidebar-spacer"></div>
        <div class="sidebar-footer rounded-2xl border border-slate-200/60 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-4 dark:border-slate-700/60">
          <p class="text-xs font-semibold text-slate-800 dark:text-slate-100">Pro tips</p>
          <p class="mt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-400">Hover charts for crosshairs &amp; tooltips. Use Admin to edit data.</p>
        </div>
      </aside>

      <div class="main-area relative z-10 flex min-h-screen min-w-0 flex-1 flex-col">
        <header class="top-bar sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 px-4 py-3 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/75 sm:px-6">
          <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div class="flex items-start gap-3 sm:items-center">
              ${logoMarkHtml("shrink-0")}
              <div>
              <h1 class="font-display text-xl font-semibold tracking-tight sm:text-2xl">Hello, welcome back</h1>
              <p class="text-sm text-slate-500 dark:text-slate-400">${SITE_NAME} · ₹ INR · ~18 months of demo data</p>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 sm:gap-3">
              <label class="search-pill flex min-w-[12rem] flex-1 items-center gap-2 sm:max-w-md lg:max-w-lg">
                <svg class="h-4 w-4 shrink-0 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                <input type="search" id="header-search" placeholder="Search transactions, categories…" value="${escapeAttr(filters.search)}" class="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none placeholder:text-slate-400 dark:text-slate-100" autocomplete="off" />
              </label>
              <label class="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900/60">
                <span class="hidden sm:inline text-slate-400">Role</span>
                <select id="role-select" class="border-0 bg-transparent text-sm font-medium focus:ring-0 dark:text-slate-100">
                  <option value="viewer" ${role === "viewer" ? "selected" : ""}>Viewer</option>
                  <option value="admin" ${role === "admin" ? "selected" : ""}>Admin</option>
                </select>
              </label>
              <button type="button" id="theme-toggle" class="btn-icon rounded-xl border border-slate-200/80 bg-white/80 p-2 dark:border-slate-700 dark:bg-slate-900/60" title="Theme" aria-label="Toggle theme">
                ${theme === "dark" ? "☀️" : "🌙"}
              </button>
              <div class="profile-chip hidden items-center gap-2 rounded-full border border-slate-200/80 bg-white/80 py-1 pl-1 pr-3 dark:border-slate-700 dark:bg-slate-900/60 sm:flex">
                <span class="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-xs font-bold text-white">Y</span>
                <span class="text-xs font-medium text-slate-700 dark:text-slate-200">You</span>
              </div>
            </div>
          </div>
        </header>

        <nav class="mobile-section-nav flex gap-2 overflow-x-auto border-b border-slate-200/60 bg-white/50 px-4 py-2.5 dark:border-slate-800/60 dark:bg-slate-950/40 lg:hidden" aria-label="Sections">
          ${mobileNavLink("#section-overview", "Overview")}
          ${mobileNavLink("#section-charts", "Analytics")}
          ${mobileNavLink("#section-insights", "Insights")}
          ${mobileNavLink("#section-transactions", "Transactions")}
        </nav>

        <main id="main" class="flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <section id="section-overview" class="scroll-mt-28 space-y-6">
            <div class="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p class="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">This period</p>
                <h2 class="font-display mt-1 text-lg font-semibold sm:text-xl">Activity overview</h2>
              </div>
              <div class="flex flex-wrap gap-2">
                <button type="button" id="btn-export-json" class="btn-secondary rounded-xl px-4 py-2 text-xs font-medium sm:text-sm">Export JSON</button>
                <button type="button" id="btn-export-csv" class="btn-secondary rounded-xl px-4 py-2 text-xs font-medium sm:text-sm">Export CSV</button>
                ${
                  role === "admin"
                    ? `<button type="button" id="btn-add-tx" class="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-500/25 sm:text-sm">+ Add transaction</button>`
                    : `<span class="rounded-xl border border-slate-200/80 px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">Viewer mode</span>`
                }
              </div>
            </div>

            <div class="grid gap-4 sm:grid-cols-3">
              ${metricPill(`${kpis.totalCount}`, "Transactions", `${kpis.incomeCount} in · ${kpis.expenseCount} out`)}
              ${metricPill(money(kpis.income), "Total income", momBadge(kpis.incomeMomPct))}
              ${metricPill(money(kpis.expense), "Total expenses", momBadge(kpis.expenseMomPct))}
            </div>

            <div class="grid gap-6 lg:grid-cols-12">
              <div class="hero-balance panel-3d lg:col-span-7">
                <div class="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Your balance</p>
                    <p class="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">${money(allTotals.balance)}</p>
                    <div class="mt-3">${momBadge(kpis.balanceMomPct)}</div>
                    <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">Income minus expenses · all history</p>
                  </div>
                  <div class="rounded-2xl border border-slate-200/60 bg-slate-50/80 px-4 py-3 text-right dark:border-slate-700/60 dark:bg-slate-900/40">
                    <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Avg / txn</p>
                    <p class="mt-1 font-display text-lg font-semibold tabular-nums">${money(kpis.avgTicket)}</p>
                    <p class="mt-1 text-[10px] text-slate-500">Flow ${money(kpis.flowVolume)}</p>
                  </div>
                </div>
                <div class="hero-health mt-6 rounded-2xl border border-slate-200/50 bg-slate-900/[0.03] p-4 dark:border-slate-700/50 dark:bg-black/25">
                  <div class="flex items-center justify-between gap-2">
                    <p class="text-xs font-semibold text-slate-700 dark:text-slate-200">Finance health</p>
                    <span class="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Synced</span>
                  </div>
                  <div class="relative mt-4 h-24 overflow-hidden rounded-xl bg-gradient-to-b from-slate-100/80 to-transparent dark:from-slate-800/50">
                    <div class="hero-mini-globe absolute inset-0 opacity-60 dark:opacity-40"></div>
                    <p class="relative z-[1] px-3 py-2 text-[11px] text-slate-600 dark:text-slate-400">Charts below reflect your latest categorization${kpis.lastMonthLabel ? ` · last data month <strong class="text-slate-800 dark:text-slate-200">${escapeHtml(kpis.lastMonthLabel)}</strong>` : ""}.</p>
                  </div>
                </div>
              </div>
              <div class="panel-3d flex flex-col justify-between rounded-3xl p-6 lg:col-span-5">
                <div>
                  <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Quick actions</p>
                  <p class="mt-2 font-display text-lg font-semibold">Move money</p>
                  <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Shortcuts mirror your role — Admin unlocks edits.</p>
                </div>
                <div class="mt-6 grid gap-3 sm:grid-cols-2">
                  <button type="button" class="quick-action rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-3 text-left text-sm font-medium transition hover:border-emerald-300/80 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-emerald-500/40" data-scroll="#section-transactions">
                    <span class="block text-xs text-slate-400">Jump to</span>
                    Transactions
                  </button>
                  <button type="button" class="quick-action rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-3 text-left text-sm font-medium transition hover:border-emerald-300/80 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-emerald-500/40" data-scroll="#section-charts">
                    <span class="block text-xs text-slate-400">View</span>
                    Analytics
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section id="section-charts" class="scroll-mt-28 mt-10 grid gap-6 lg:grid-cols-2" aria-label="Charts">
            <div class="panel-3d chart-panel rounded-3xl p-6 sm:p-7">
              <div class="flex items-start justify-between gap-4">
                <div>
                  <h2 class="font-display text-lg font-semibold tracking-tight">Balance trend</h2>
                  <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Monthly net bars + smooth cumulative line. Hover for crosshair &amp; tooltip.</p>
                </div>
                <span class="shrink-0 rounded-full bg-cyan-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-800 dark:text-cyan-300">Interactive</span>
              </div>
              <div class="relative mt-6 h-80 w-full">
                <canvas id="chart-trend" aria-label="Balance trend chart"></canvas>
              </div>
            </div>
            <div class="panel-3d chart-panel rounded-3xl p-6 sm:p-7">
              <h2 class="font-display text-lg font-semibold tracking-tight">Spending by category</h2>
              <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Donut with center total — hover segments.</p>
              <div class="relative mt-6 h-80 w-full">
                <canvas id="chart-categories" aria-label="Spending categories chart"></canvas>
              </div>
            </div>
          </section>

          <section id="section-insights" class="panel-3d scroll-mt-28 mt-10 rounded-3xl p-6 sm:p-7" aria-label="Insights">
            <h2 class="font-display text-lg font-semibold tracking-tight">Insights</h2>
            <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Automated observations from your data.</p>
            ${
              transactions.length === 0
                ? `<p class="mt-8 rounded-2xl border border-dashed border-slate-200/80 py-10 text-center text-sm text-slate-500 dark:border-slate-700">No transactions yet — switch to Admin to add data.</p>`
                : `<ul class="mt-6 grid gap-4 sm:grid-cols-3">${insights
                    .map(
                      (i) => `
                  <li class="insight-tile rounded-2xl border border-slate-200/60 bg-gradient-to-br from-white/80 to-slate-50/80 p-5 dark:border-slate-700/60 dark:from-slate-900/40 dark:to-slate-950/60">
                    <p class="text-[10px] font-bold uppercase tracking-[0.15em] text-emerald-600 dark:text-emerald-400">${escapeHtml(i.title)}</p>
                    <p class="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">${escapeHtml(i.body)}</p>
                  </li>`
                    )
                    .join("")}</ul>`
            }
          </section>

          <section id="section-transactions" class="panel-3d scroll-mt-28 mt-10 rounded-3xl p-6 sm:p-7" aria-label="Transactions">
            <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 class="font-display text-lg font-semibold tracking-tight">Transactions</h2>
                <p class="text-sm text-slate-500 dark:text-slate-400">${filtered.length} shown · ${transactions.length} total</p>
              </div>
              <div class="flex flex-wrap gap-2">
                <select id="filter-type" class="input-fancy w-auto">
                  <option value="" ${filters.type === "" ? "selected" : ""}>All types</option>
                  <option value="income" ${filters.type === "income" ? "selected" : ""}>Income</option>
                  <option value="expense" ${filters.type === "expense" ? "selected" : ""}>Expense</option>
                </select>
                <select id="filter-category" class="input-fancy min-w-[8rem] w-auto">
                  <option value="" ${filters.category === "" ? "selected" : ""}>All categories</option>
                  ${CATEGORIES.map(
                    (c) =>
                      `<option value="${escapeAttr(c)}" ${filters.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`
                  ).join("")}
                </select>
                <select id="sort-tx" class="input-fancy w-auto">
                  <option value="date-desc" ${filters.sort === "date-desc" ? "selected" : ""}>Date ↓</option>
                  <option value="date-asc" ${filters.sort === "date-asc" ? "selected" : ""}>Date ↑</option>
                  <option value="amount-desc" ${filters.sort === "amount-desc" ? "selected" : ""}>Amount ↓</option>
                  <option value="amount-asc" ${filters.sort === "amount-asc" ? "selected" : ""}>Amount ↑</option>
                </select>
              </div>
            </div>

            <div class="mt-5 overflow-x-auto rounded-2xl border border-slate-200/50 dark:border-slate-700/50">
              ${
                filtered.length === 0
                  ? `<div class="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                    <p class="text-sm font-medium text-slate-600 dark:text-slate-300">No rows match filters.</p>
                    <p class="text-xs text-slate-500">Clear search or widen filters.</p>
                   </div>`
                  : `<table class="min-w-full text-left text-sm">
                    <thead class="table-head text-xs uppercase tracking-wide">
                      <tr>
                        <th class="px-5 py-3.5 font-semibold">Date</th>
                        <th class="px-5 py-3.5 font-semibold">Category</th>
                        <th class="px-5 py-3.5 font-semibold">Type</th>
                        <th class="px-5 py-3.5 font-semibold text-right">Amount</th>
                        <th class="px-5 py-3.5 font-semibold">Note</th>
                        ${
                          role === "admin"
                            ? `<th class="px-5 py-3.5 font-semibold text-right">Actions</th>`
                            : ""
                        }
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100/80 dark:divide-slate-800/80">
                      ${filtered
                        .map(
                          (t) => `
                        <tr class="table-row-hover transition-colors" data-id="${escapeAttr(t.id)}">
                          <td class="whitespace-nowrap px-5 py-3.5 text-slate-600 dark:text-slate-300">${escapeHtml(t.date)}</td>
                          <td class="px-5 py-3.5 font-medium text-slate-800 dark:text-slate-100">${escapeHtml(t.category)}</td>
                          <td class="px-5 py-3.5">
                            <span class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              t.type === "income"
                                ? "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                                : "bg-orange-500/15 text-orange-900 dark:bg-orange-500/20 dark:text-orange-200"
                            }">${t.type}</span>
                          </td>
                          <td class="px-5 py-3.5 text-right font-mono text-sm tabular-nums ${
                            t.type === "income"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-800 dark:text-slate-200"
                          }">${t.type === "income" ? "+" : "−"}${money(t.amount)}</td>
                          <td class="max-w-[14rem] truncate px-5 py-3.5 text-slate-500 dark:text-slate-400" title="${escapeAttr(t.note ?? "")}">${escapeHtml(t.note ?? "—")}</td>
                          ${
                            role === "admin"
                              ? `<td class="whitespace-nowrap px-5 py-3.5 text-right">
                                  <button type="button" class="font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 btn-edit" data-id="${escapeAttr(t.id)}">Edit</button>
                                  <button type="button" class="ml-3 font-medium text-rose-600 hover:text-rose-500 dark:text-rose-400 btn-del" data-id="${escapeAttr(t.id)}">Delete</button>
                                </td>`
                              : ""
                          }
                        </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>`
              }
            </div>
          </section>

          <footer class="mt-12 pb-8 text-center text-xs text-slate-500 dark:text-slate-500">
            ${SITE_NAME} · assignment demo · ₹ INR · intro once per session
          </footer>
        </main>
      </div>
    </div>
    </div>

    <div id="modal-root" class="modal-backdrop hidden fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-sheet w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/95 p-8 shadow-2xl dark:border-slate-700/80 dark:bg-slate-900/95">
        <h3 id="modal-title" class="font-display text-xl font-semibold tracking-tight">Transaction</h3>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Amounts in Indian Rupees (₹).</p>
        <form id="tx-form" class="mt-6 grid gap-4">
          <input type="hidden" id="f-id" value="" />
          <label class="grid gap-1.5 text-sm">
            <span class="font-medium text-slate-600 dark:text-slate-400">Date</span>
            <input required id="f-date" type="date" class="input-fancy" />
          </label>
          <label class="grid gap-1.5 text-sm">
            <span class="font-medium text-slate-600 dark:text-slate-400">Amount (₹)</span>
            <input required id="f-amount" type="number" min="0" step="0.01" placeholder="0.00" class="input-fancy" />
          </label>
          <label class="grid gap-1.5 text-sm">
            <span class="font-medium text-slate-600 dark:text-slate-400">Category</span>
            <select id="f-category" class="input-fancy">
              ${CATEGORIES.map((c) => `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`).join("")}
            </select>
          </label>
          <label class="grid gap-1.5 text-sm">
            <span class="font-medium text-slate-600 dark:text-slate-400">Type</span>
            <select id="f-type" class="input-fancy">
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>
          <label class="grid gap-1.5 text-sm">
            <span class="font-medium text-slate-600 dark:text-slate-400">Note (optional)</span>
            <input id="f-note" type="text" class="input-fancy" placeholder="What was this for?" />
          </label>
          <div class="mt-2 flex justify-end gap-3">
            <button type="button" id="modal-cancel" class="btn-secondary rounded-xl px-5 py-2.5 text-sm font-medium">Cancel</button>
            <button type="submit" class="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-500/20 hover:brightness-105">Save</button>
          </div>
        </form>
      </div>
    </div>
  `;

  bindEvents(role);
  bindSidebarNav();
  bindQuickScroll();
  requestAnimationFrame(() => updateCharts(transactions));

  if (showIntro) {
    bindIntroAnimation();
  }
}

function navItem(href, label, active) {
  return `<a href="${href}" class="nav-item ${active ? "nav-item--active" : ""}" data-nav>${escapeHtml(label)}</a>`;
}

function mobileNavLink(href, label) {
  return `<a href="${href}" class="nav-chip shrink-0" data-nav>${escapeHtml(label)}</a>`;
}

function metricPill(primary, title, subHtml) {
  return `
    <article class="metric-strip panel-3d rounded-2xl p-5">
      <p class="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">${escapeHtml(title)}</p>
      <p class="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">${primary}</p>
      <div class="mt-2 text-xs">${subHtml}</div>
    </article>
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/'/g, "&#39;");
}

function bindIntroAnimation() {
  const layer = document.getElementById("intro-layer");
  const root = document.getElementById("dashboard-root");
  if (!layer || !root) return;

  let stage = "hold";
  /** @type {ReturnType<typeof setTimeout> | null} */
  let finishTimer = null;

  const finish = () => {
    if (stage === "done") return;
    stage = "done";
    if (finishTimer) clearTimeout(finishTimer);
    markIntroDone();
    layer.remove();
    root.classList.remove("dashboard-root--prep");
    root.classList.add("dashboard-root--ready");
  };

  const startExit = () => {
    if (stage !== "hold") return;
    stage = "exit";
    layer.classList.add("intro-layer--exit");
    root.classList.add("dashboard-root--enter");
    finishTimer = setTimeout(finish, 1050);
  };

  const holdTimer = setTimeout(startExit, 1900);
  document.getElementById("intro-skip")?.addEventListener("click", () => {
    clearTimeout(holdTimer);
    if (stage === "hold") startExit();
  });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => layer.classList.add("intro-layer--visible"));
  });

  setTimeout(() => {
    if (stage !== "done") finish();
  }, 8000);
}

function bindSidebarNav() {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      const a = /** @type {HTMLAnchorElement} */ (e.currentTarget);
      e.preventDefault();
      const id = a.getAttribute("href");
      const target = id ? document.querySelector(id) : null;
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      document.querySelectorAll("[data-nav]").forEach((n) => n.classList.remove("nav-item--active"));
      a.classList.add("nav-item--active");
    });
  });
}

function bindQuickScroll() {
  document.querySelectorAll(".quick-action[data-scroll]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sel = btn.getAttribute("data-scroll");
      const target = sel ? document.querySelector(sel) : null;
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function bindEvents(role) {
  document.getElementById("role-select")?.addEventListener("change", (e) => {
    const v = /** @type {HTMLSelectElement} */ (e.target).value;
    if (v === "admin" || v === "viewer") setRole(v);
  });

  document.getElementById("theme-toggle")?.addEventListener("click", () => toggleTheme());

  const q = (id) => document.getElementById(id);

  q("btn-export-json")?.addEventListener("click", () =>
    exportJson(getState().transactions)
  );
  q("btn-export-csv")?.addEventListener("click", () =>
    exportCsv(getState().transactions)
  );

  const modal = q("modal-root");
  const form = q("tx-form");

  const openModal = (tx) => {
    if (!modal || !form || role !== "admin") return;
    modal.classList.remove("hidden");
    q("modal-title").textContent = tx ? "Edit transaction" : "Add transaction";
    q("f-id").value = tx?.id ?? "";
    q("f-date").value = tx?.date ?? new Date().toISOString().slice(0, 10);
    q("f-amount").value = tx ? String(tx.amount) : "";
    q("f-category").value = tx?.category ?? CATEGORIES[0];
    q("f-type").value = tx?.type ?? "expense";
    q("f-note").value = tx?.note ?? "";
  };

  const closeModal = () => modal?.classList.add("hidden");

  q("btn-add-tx")?.addEventListener("click", () => openModal(null));
  q("modal-cancel")?.addEventListener("click", closeModal);
  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (role !== "admin") return;
    const id = q("f-id").value;
    const payload = {
      date: q("f-date").value,
      amount: Number(q("f-amount").value),
      category: q("f-category").value,
      type: /** @type {'income'|'expense'} */ (q("f-type").value),
      note: q("f-note").value.trim() || undefined,
    };
    if (!payload.date || Number.isNaN(payload.amount)) return;
    if (id) {
      updateTransaction(id, payload);
    } else {
      addTransaction({
        id: uid(),
        ...payload,
      });
    }
    closeModal();
  });

  document.querySelectorAll(".btn-edit").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const tx = getState().transactions.find((t) => t.id === id);
      if (tx) openModal(tx);
    });
  });

  document.querySelectorAll(".btn-del").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      if (id && confirm("Delete this transaction?")) removeTransaction(id);
    });
  });

  const onFilter = () => {
    setFilters({
      search: /** @type {HTMLInputElement} */ (q("header-search")).value,
      type: /** @type {any} */ (q("filter-type").value),
      category: q("filter-category").value,
      sort: /** @type {any} */ (q("sort-tx").value),
    });
  };

  q("header-search")?.addEventListener("input", onFilter);
  q("filter-type")?.addEventListener("change", onFilter);
  q("filter-category")?.addEventListener("change", onFilter);
  q("sort-tx")?.addEventListener("change", onFilter);

  document.querySelectorAll(".logo-home-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .getElementById("section-overview")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}
