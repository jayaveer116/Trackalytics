import { persist } from "./db.js";

/** @typedef {'viewer' | 'admin'} Role */

/** @typedef {import('./db.js').Transaction} Transaction */

/**
 * @typedef {Object} Filters
 * @property {'' | 'income' | 'expense'} type
 * @property {string} category
 * @property {string} search
 * @property {'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'} sort
 */

/**
 * @typedef {Object} AppState
 * @property {Transaction[]} transactions
 * @property {Role} role
 * @property {Filters} filters
 * @property {'light' | 'dark'} theme
 */

/** @type {AppState} */
const initial = {
  transactions: [],
  role: "viewer",
  filters: {
    type: "",
    category: "",
    search: "",
    sort: "date-desc",
  },
  theme: "light",
};

const ROLE_KEY = "trackalytics_role";
const THEME_KEY = "trackalytics_theme";

/** @type {Set<() => void>} */
const listeners = new Set();

/** @type {AppState} */
let state = /** @type {AppState} */ (JSON.parse(JSON.stringify(initial)));

export function getState() {
  return state;
}

function notify() {
  listeners.forEach((fn) => fn());
}

/** @param {Partial<AppState>} patch */
export function setState(patch) {
  state = { ...state, ...patch };
  if (patch.transactions) persist(patch.transactions);
  notify();
}

/** @param {() => void} fn */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** @param {Transaction[]} transactions */
export function hydrateTransactions(transactions) {
  state = { ...state, transactions };
  persist(transactions);
  notify();
}

export function loadPreferences() {
  try {
    const r = localStorage.getItem(ROLE_KEY);
    const t = localStorage.getItem(THEME_KEY);
    if (r === "admin" || r === "viewer") state.role = r;
    if (t === "dark" || t === "light") state.theme = t;
  } catch {
    /* ignore */
  }
  applyThemeClass();
  notify();
}

/** @param {Role} role */
export function setRole(role) {
  state = { ...state, role };
  try {
    localStorage.setItem(ROLE_KEY, role);
  } catch {
    /* ignore */
  }
  notify();
}

export function toggleTheme() {
  state = { ...state, theme: state.theme === "dark" ? "light" : "dark" };
  try {
    localStorage.setItem(THEME_KEY, state.theme);
  } catch {
    /* ignore */
  }
  applyThemeClass();
  notify();
}

export function applyThemeClass() {
  const root = document.documentElement;
  root.classList.toggle("dark", state.theme === "dark");
}

/** @param {Partial<Filters>} f */
export function setFilters(f) {
  state = { ...state, filters: { ...state.filters, ...f } };
  notify();
}

/** @param {Transaction} t */
export function addTransaction(t) {
  state = { ...state, transactions: [t, ...state.transactions] };
  persist(state.transactions);
  notify();
}

/** @param {string} id @param {Partial<Transaction>} patch */
export function updateTransaction(id, patch) {
  state = {
    ...state,
    transactions: state.transactions.map((x) =>
      x.id === id ? { ...x, ...patch } : x
    ),
  };
  persist(state.transactions);
  notify();
}

/** @param {string} id */
export function removeTransaction(id) {
  state = {
    ...state,
    transactions: state.transactions.filter((x) => x.id !== id),
  };
  persist(state.transactions);
  notify();
}

/** Export all transactions as JSON file */
export function exportJson(transactions) {
  const blob = new Blob([JSON.stringify({ transactions }, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "trackalytics-transactions.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

/** CSV export */
export function exportCsv(transactions) {
  const header = ["id", "date", "amount", "category", "type", "note"];
  const rows = transactions.map((t) =>
    header.map((h) => JSON.stringify(String(t[h] ?? ""))).join(",")
  );
  const csv = [header.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "trackalytics-transactions.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}
