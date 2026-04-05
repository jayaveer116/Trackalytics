/** Seed + persistence keys for mock transactions */

export const STORAGE_KEY = "trackalytics_finance_v1";

export const CATEGORIES = [
  "Salary",
  "Freelance",
  "Food",
  "Transport",
  "Housing",
  "Utilities",
  "Entertainment",
  "Health",
  "Shopping",
  "Other",
];

/** @typedef {{ id: string; date: string; amount: number; category: string; type: 'income' | 'expense'; note?: string }} Transaction */

function iso(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
}

/**
 * ~18 months (Jan 2025 → Jun 2026): varied income/expense so cumulative balance is clearly non-linear.
 * @returns {Transaction[]}
 */
export function seedTransactions() {
  /** @type {Omit<Transaction, 'id'>[]} */
  const raw = [];
  let n = 0;

  // 18 months index 0..17
  for (let mi = 0; mi < 18; mi++) {
    const y = 2025 + Math.floor(mi / 12);
    const m = (mi % 12) + 1;

    // Salary: wave + raise mid-period
    let salary = 4850 + Math.round(380 * Math.sin(mi * 0.52) + (mi % 4) * 90);
    if (mi >= 8) salary += 350;
    raw.push({
      date: iso(y, m, 4),
      amount: salary,
      category: "Salary",
      type: "income",
      note: "Payroll",
    });

    // Housing (seasonal utility overlap)
    const rent = 1080 + Math.round(140 * Math.sin(mi * 0.38 + 0.8));
    raw.push({
      date: iso(y, m, 7),
      amount: rent,
      category: "Housing",
      type: "expense",
      note: "Rent",
    });

    // Food — two entries, uneven
    const groceries = 320 + Math.round(180 * Math.abs(Math.sin(mi * 0.73)));
    raw.push({
      date: iso(y, m, 9),
      amount: groceries,
      category: "Food",
      type: "expense",
    });
    raw.push({
      date: iso(y, m, 12),
      amount: 95 + (mi % 6) * 22,
      category: "Food",
      type: "expense",
      note: "Dining",
    });

    raw.push({
      date: iso(y, m, 15),
      amount: 55 + (mi % 5) * 12,
      category: "Transport",
      type: "expense",
    });

    // Freelance bursts (creates sharp net swings)
    if (mi % 4 === 1) {
      raw.push({
        date: iso(y, m, 16),
        amount: 620 + mi * 35,
        category: "Freelance",
        type: "income",
        note: "Client sprint",
      });
    }
    if (mi % 6 === 2) {
      raw.push({
        date: iso(y, m, 18),
        amount: 380 + mi * 28,
        category: "Freelance",
        type: "income",
        note: "Side project",
      });
    }

    raw.push({
      date: iso(y, m, 19),
      amount: 88 + Math.round(35 * Math.sin(mi * 0.61)),
      category: "Utilities",
      type: "expense",
    });

    // Occasional large spends
    if (mi % 5 === 0) {
      raw.push({
        date: iso(y, m, 21),
        amount: 920 + mi * 45,
        category: "Shopping",
        type: "expense",
      });
    }
    if (mi % 7 === 4) {
      raw.push({
        date: iso(y, m, 22),
        amount: 240 + mi * 12,
        category: "Entertainment",
        type: "expense",
      });
    }

    if (mi === 5 || mi === 14) {
      raw.push({
        date: iso(y, m, 23),
        amount: 1650,
        category: "Health",
        type: "expense",
        note: "Premium / check-up",
      });
    }

    // Year-end bonus lump (strong curve on cumulative line)
    if (mi === 11) {
      raw.push({
        date: iso(y, m, 26),
        amount: 4200,
        category: "Freelance",
        type: "income",
        note: "Year-end bonus",
      });
    }

    // Mid-2026 tax prep expense
    if (mi === 16) {
      raw.push({
        date: iso(y, m, 24),
        amount: 2100,
        category: "Other",
        type: "expense",
        note: "Tax prep",
      });
    }
  }

  raw.sort((a, b) => a.date.localeCompare(b.date));
  return raw.map((t, i) => ({
    id: `t_${String(i + 1).padStart(4, "0")}`,
    ...t,
  }));
}

/** @param {Transaction[]} list */
export function loadStoredOrSeed() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedTransactions();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.transactions)) return parsed.transactions;
  } catch {
    /* ignore */
  }
  return seedTransactions();
}

/** @param {Transaction[]} transactions */
export function persist(transactions) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ transactions }));
  } catch {
    /* quota / private mode */
  }
}
