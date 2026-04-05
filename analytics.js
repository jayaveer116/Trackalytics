import { formatINR } from "./format.js";
import {
  groupSum,
  maxEntry,
  monthKey,
  percentChange,
  roundMoney,
} from "./mathUtils.js";

/** @typedef {import('./db.js').Transaction} Transaction */

/** @param {Transaction[]} txs */
export function totals(txs) {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (t.type === "income") income += t.amount;
    else expense += t.amount;
  }
  return {
    income: roundMoney(income),
    expense: roundMoney(expense),
    balance: roundMoney(income - expense),
  };
}

/** Monthly net (income - expense) keyed yyyy-mm */
/** @param {Transaction[]} txs */
export function monthlyNetSeries(txs) {
  const nets = {};
  for (const t of txs) {
    const mk = monthKey(t.date);
    const signed = t.type === "income" ? t.amount : -t.amount;
    nets[mk] = roundMoney((nets[mk] ?? 0) + signed);
  }
  const keys = Object.keys(nets).sort();
  return keys.map((k) => ({ month: k, net: nets[k] }));
}

/** Cumulative balance over sorted months */
/** @param {{ month: string; net: number }[]} series */
export function cumulativeFromNet(series) {
  let run = 0;
  return series.map(({ month, net }) => {
    run = roundMoney(run + net);
    return { month, balance: run };
  });
}

/** Expense totals by category */
/** @param {Transaction[]} txs */
export function expenseByCategory(txs) {
  const expenses = txs.filter((t) => t.type === "expense");
  return groupSum(
    expenses,
    (t) => t.category,
    (t) => t.amount
  );
}

/** @param {Transaction[]} txs */
export function highestExpenseCategory(txs) {
  const m = expenseByCategory(txs);
  return maxEntry(m);
}

/** Compare current calendar month expenses vs previous month (by data present) */
/** @param {Transaction[]} txs */
export function monthlyExpenseComparison(txs) {
  const byMonth = groupSum(
    txs.filter((t) => t.type === "expense"),
    (t) => monthKey(t.date),
    (t) => t.amount
  );
  const months = Object.keys(byMonth).sort();
  if (months.length === 0) {
    return { current: 0, previous: 0, changePct: null, label: "No expense data" };
  }
  const last = months[months.length - 1];
  const prev = months[months.length - 2] ?? null;
  const current = byMonth[last];
  const previous = prev ? byMonth[prev] : 0;
  return {
    current: roundMoney(current),
    previous: roundMoney(previous),
    changePct: percentChange(current, previous),
    label: `${last} vs ${prev ?? "—"}`,
  };
}

/** Snapshot KPIs for header cards, hero, and MoM badges */
/** @param {Transaction[]} txs */
export function getDashboardKpis(txs) {
  const totalCount = txs.length;
  const incomeCount = txs.filter((t) => t.type === "income").length;
  const expenseCount = txs.filter((t) => t.type === "expense").length;
  const t = totals(txs);
  const series = monthlyNetSeries(txs);
  const cum = cumulativeFromNet(series);

  let balanceMomPct = null;
  if (cum.length >= 2) {
    const prevBal = cum[cum.length - 2].balance;
    const curBal = cum[cum.length - 1].balance;
    balanceMomPct = percentChange(curBal, prevBal);
  }

  const incomeByMonth = groupSum(
    txs.filter((x) => x.type === "income"),
    (x) => monthKey(x.date),
    (x) => x.amount
  );
  const expenseByMonth = groupSum(
    txs.filter((x) => x.type === "expense"),
    (x) => monthKey(x.date),
    (x) => x.amount
  );
  const monthKeys = [
    ...new Set([...Object.keys(incomeByMonth), ...Object.keys(expenseByMonth)]),
  ].sort();

  let incomeMomPct = null;
  let expenseMomPct = null;
  if (monthKeys.length >= 2) {
    const m1 = monthKeys[monthKeys.length - 1];
    const m0 = monthKeys[monthKeys.length - 2];
    incomeMomPct = percentChange(incomeByMonth[m1] ?? 0, incomeByMonth[m0] ?? 0);
    expenseMomPct = percentChange(expenseByMonth[m1] ?? 0, expenseByMonth[m0] ?? 0);
  }

  const flowVolume = roundMoney(t.income + t.expense);
  const avgTicket = totalCount > 0 ? roundMoney(flowVolume / totalCount) : 0;

  return {
    income: t.income,
    expense: t.expense,
    balance: t.balance,
    totalCount,
    incomeCount,
    expenseCount,
    balanceMomPct,
    incomeMomPct,
    expenseMomPct,
    avgTicket,
    flowVolume,
    lastMonthLabel: monthKeys.length ? monthKeys[monthKeys.length - 1] : null,
  };
}

/** @param {Transaction[]} txs */
export function buildInsights(txs) {
  const hi = highestExpenseCategory(txs);
  const cmp = monthlyExpenseComparison(txs);
  const { income, expense } = totals(txs);
  const savingsRate = income > 0 ? roundMoney(((income - expense) / income) * 100) : null;

  const lines = [];
  if (hi) {
    lines.push({
      title: "Top spend category",
      body: `${hi.key} leads at ${formatINR(hi.value, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} in total expenses.`,
    });
  }
  if (cmp.changePct !== null && cmp.previous !== undefined) {
    const dir = cmp.changePct > 0 ? "up" : cmp.changePct < 0 ? "down" : "flat";
    lines.push({
      title: "Month-over-month spend",
      body: `Latest month expenses vs prior: ${dir} (${Math.abs(roundMoney(cmp.changePct, 1))}% ${cmp.changePct >= 0 ? "higher" : "lower"}).`,
    });
  } else {
    lines.push({
      title: "Month-over-month spend",
      body: "Add more months of expenses to compare trends.",
    });
  }
  if (savingsRate !== null) {
    lines.push({
      title: "Savings rate",
      body: `Rough savings rate on record: ${savingsRate}% of income not spent.`,
    });
  }
  return lines;
}
