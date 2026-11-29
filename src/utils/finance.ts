import * as XLSX from 'xlsx';
import { CURRENCIES } from '../data/defaults';
import {
  AppSettings,
  Category,
  CategoryBreakdownItem,
  CurrencyCode,
  DashboardMetrics,
  DateRangePreset,
  Expense,
  ParticipantSplit,
  Person,
  PersonBalanceSummary,
  ReimbursementStatus,
  SpendingInsight,
} from '../types';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, currency: CurrencyCode, compact = false): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const absVal = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact && absVal >= 100000) {
    return `${sign}${cfg.symbol}${(absVal / 1000).toFixed(1)}k`;
  }
  const formatted = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  }).format(absVal);
  return `${sign}${cfg.symbol}${formatted}`;
}

export function formatShortCurrency(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const absVal = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  const hasDecimals = Math.abs(absVal - Math.round(absVal)) > 0.005;
  const formatted = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: hasDecimals ? cfg.decimals : 0,
    maximumFractionDigits: cfg.decimals,
  }).format(absVal);
  return `${sign}${cfg.symbol}${formatted}`;
}

export function getParticipantPaid(p: ParticipantSplit): number {
  return roundMoney(p.repayments.reduce((sum, r) => sum + (Number(r.amount) || 0), 0));
}

export function getParticipantOutstanding(p: ParticipantSplit): number {
  return roundMoney(Math.max(0, p.shareAmount - getParticipantPaid(p)));
}

export function getParticipantStatus(p: ParticipantSplit): ReimbursementStatus {
  const paid = getParticipantPaid(p);
  if (p.shareAmount <= 0 || paid >= p.shareAmount - 0.01) return 'paid_in_full';
  if (paid > 0) return 'partially_paid';
  return 'yet_to_pay';
}

export function getExpenseActualSpending(expense: Expense): number {
  if (expense.type === 'personal') return roundMoney(expense.amount);
  return roundMoney(expense.myShare);
}

export function getExpenseOthersOwed(expense: Expense): number {
  if (expense.type === 'personal') return 0;
  return roundMoney(expense.participants.reduce((sum, p) => sum + p.shareAmount, 0));
}

export function getExpenseReimbursed(expense: Expense): number {
  if (expense.type === 'personal') return 0;
  return roundMoney(expense.participants.reduce((sum, p) => sum + getParticipantPaid(p), 0));
}

export function getExpenseOutstanding(expense: Expense): number {
  if (expense.type === 'personal') return 0;
  return roundMoney(Math.max(0, getExpenseOthersOwed(expense) - getExpenseReimbursed(expense)));
}

export function getExpenseReimbursementStatus(expense: Expense): ReimbursementStatus | 'na' {
  if (expense.type === 'personal' || expense.participants.length === 0) return 'na';
  const owed = getExpenseOthersOwed(expense);
  const repaid = getExpenseReimbursed(expense);
  if (owed <= 0 || repaid >= owed - 0.01) return 'paid_in_full';
  if (repaid > 0) return 'partially_paid';
  return 'yet_to_pay';
}

export function getStatusLabel(status: ReimbursementStatus | 'na'): string {
  switch (status) {
    case 'yet_to_pay':
      return 'Yet to pay';
    case 'partially_paid':
      return 'Partially paid';
    case 'paid_in_full':
      return 'Paid back in full';
    default:
      return 'Personal';
  }
}

export function computeDashboardMetrics(expenses: Expense[]): DashboardMetrics {
  let totalPaid = 0;
  let actualSpending = 0;
  let sharedForOthers = 0;
  let totalReimbursed = 0;

  for (const exp of expenses) {
    totalPaid += exp.amount;
    actualSpending += getExpenseActualSpending(exp);
    sharedForOthers += getExpenseOthersOwed(exp);
    totalReimbursed += getExpenseReimbursed(exp);
  }

  totalPaid = roundMoney(totalPaid);
  actualSpending = roundMoney(actualSpending);
  sharedForOthers = roundMoney(sharedForOthers);
  totalReimbursed = roundMoney(totalReimbursed);
  const outstandingOwed = roundMoney(Math.max(0, sharedForOthers - totalReimbursed));
  const netCashOutflow = roundMoney(Math.max(0, totalPaid - totalReimbursed));

  return {
    totalPaid,
    actualSpending,
    sharedForOthers,
    totalReimbursed,
    outstandingOwed,
    netCashOutflow,
    expenseCount: expenses.length,
  };
}

export function getDateRangeBounds(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): { start: Date; end: Date } {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  let start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  if (preset === 'today') {
    return { start, end };
  }
  if (preset === 'week') {
    start.setDate(start.getDate() - 6);
    return { start, end };
  }
  if (preset === 'month') {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    return { start, end };
  }
  if (preset === 'year') {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    return { start, end };
  }
  // Custom
  const s = customStart ? new Date(`${customStart}T00:00:00`) : new Date(now.getFullYear(), now.getMonth(), 1);
  const e = customEnd ? new Date(`${customEnd}T23:59:59.999`) : end;
  return {
    start: Number.isNaN(s.getTime()) ? start : s,
    end: Number.isNaN(e.getTime()) ? end : e,
  };
}

export function filterExpensesByRange(
  expenses: Expense[],
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): Expense[] {
  const { start, end } = getDateRangeBounds(preset, customStart, customEnd);
  return expenses.filter((exp) => {
    const t = new Date(exp.dateTime).getTime();
    return t >= start.getTime() && t <= end.getTime();
  });
}

export function filterExpensesByMonth(expenses: Expense[], year: number, monthIndex: number): Expense[] {
  return expenses.filter((exp) => {
    const d = new Date(exp.dateTime);
    return d.getFullYear() === year && d.getMonth() === monthIndex;
  });
}

export function computeCategoryBreakdown(
  expenses: Expense[],
  categories: Category[]
): CategoryBreakdownItem[] {
  const map = new Map<string, { amount: number; count: number }>();

  for (const exp of expenses) {
    const spend = getExpenseActualSpending(exp);
    if (spend <= 0) continue;
    const prev = map.get(exp.categoryId) || { amount: 0, count: 0 };
    map.set(exp.categoryId, {
      amount: roundMoney(prev.amount + spend),
      count: prev.count + 1,
    });
  }

  const totalActual = Array.from(map.values()).reduce((sum, v) => sum + v.amount, 0);

  const items: CategoryBreakdownItem[] = [];
  for (const [categoryId, stats] of map.entries()) {
    const cat = categories.find((c) => c.id === categoryId) || {
      id: categoryId,
      name: 'Other',
      icon: 'tag',
      color: '#9A9A9A',
    };
    items.push({
      categoryId: cat.id,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      amount: stats.amount,
      percentage: totalActual > 0 ? Math.round((stats.amount / totalActual) * 1000) / 10 : 0,
      count: stats.count,
      monthlyBudget: cat.monthlyBudget,
    });
  }

  return items.sort((a, b) => b.amount - a.amount);
}

export function computePeopleBalances(expenses: Expense[], people: Person[]): PersonBalanceSummary[] {
  return people
    .map((person) => {
      let totalSharedExpenseVolume = 0;
      let totalOwed = 0;
      let totalRepaid = 0;
      let sharedCount = 0;

      for (const exp of expenses) {
        if (exp.type !== 'shared') continue;
        const part = exp.participants.find((p) => p.personId === person.id);
        if (!part) continue;
        sharedCount += 1;
        totalSharedExpenseVolume += exp.amount;
        totalOwed += part.shareAmount;
        totalRepaid += getParticipantPaid(part);
      }

      totalSharedExpenseVolume = roundMoney(totalSharedExpenseVolume);
      totalOwed = roundMoney(totalOwed);
      totalRepaid = roundMoney(totalRepaid);
      const outstanding = roundMoney(Math.max(0, totalOwed - totalRepaid));

      return {
        person,
        totalSharedExpenseVolume,
        totalOwed,
        totalRepaid,
        outstanding,
        sharedCount,
      };
    })
    .sort((a, b) => b.outstanding - a.outstanding || b.totalOwed - a.totalOwed);
}

export interface TimeSeriesPoint {
  label: string;
  actualSpending: number;
  totalPaid: number;
  cumulative: number;
}

export function computeTimeSeries(
  expenses: Expense[],
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): TimeSeriesPoint[] {
  const { start, end } = getDateRangeBounds(preset, customStart, customEnd);
  const diffDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));

  const buckets = new Map<string, { label: string; actualSpending: number; totalPaid: number }>();

  if (preset === 'today') {
    const blocks = [
      { key: '0', label: '00–06' },
      { key: '1', label: '06–12' },
      { key: '2', label: '12–18' },
      { key: '3', label: '18–24' },
    ];
    for (const b of blocks) buckets.set(b.key, { label: b.label, actualSpending: 0, totalPaid: 0 });
    for (const exp of expenses) {
      const h = new Date(exp.dateTime).getHours();
      const idx = String(Math.floor(h / 6));
      const cur = buckets.get(idx);
      if (cur) {
        cur.actualSpending = roundMoney(cur.actualSpending + getExpenseActualSpending(exp));
        cur.totalPaid = roundMoney(cur.totalPaid + exp.amount);
      }
    }
  } else if (preset === 'year' || diffDays > 65) {
    // Monthly buckets
    const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
    const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
    while (cursor <= endMonth) {
      const key = `${cursor.getFullYear()}-${cursor.getMonth()}`;
      const label = cursor.toLocaleDateString('en-US', { month: 'short' });
      buckets.set(key, { label, actualSpending: 0, totalPaid: 0 });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    for (const exp of expenses) {
      const d = new Date(exp.dateTime);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const cur = buckets.get(key);
      if (cur) {
        cur.actualSpending = roundMoney(cur.actualSpending + getExpenseActualSpending(exp));
        cur.totalPaid = roundMoney(cur.totalPaid + exp.amount);
      }
    }
  } else if (diffDays <= 10) {
    // Daily buckets
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    while (cursor <= last) {
      const key = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
      const label = cursor.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
      buckets.set(key, { label, actualSpending: 0, totalPaid: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
    for (const exp of expenses) {
      const d = new Date(exp.dateTime);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const cur = buckets.get(key);
      if (cur) {
        cur.actualSpending = roundMoney(cur.actualSpending + getExpenseActualSpending(exp));
        cur.totalPaid = roundMoney(cur.totalPaid + exp.amount);
      }
    }
  } else {
    // Weekly buckets for a month or 11-65 day range
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    let weekNum = 1;
    const ranges: Array<{ key: string; startTs: number; endTs: number }> = [];
    while (cursor <= end) {
      const wStart = new Date(cursor);
      const wEnd = new Date(cursor);
      wEnd.setDate(wEnd.getDate() + 6);
      wEnd.setHours(23, 59, 59, 999);
      const label = `${wStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
      const key = `w-${weekNum}`;
      buckets.set(key, { label, actualSpending: 0, totalPaid: 0 });
      ranges.push({ key, startTs: wStart.getTime(), endTs: wEnd.getTime() });
      cursor.setDate(cursor.getDate() + 7);
      weekNum += 1;
    }
    for (const exp of expenses) {
      const ts = new Date(exp.dateTime).getTime();
      const match = ranges.find((r) => ts >= r.startTs && ts <= r.endTs);
      if (match) {
        const cur = buckets.get(match.key);
        if (cur) {
          cur.actualSpending = roundMoney(cur.actualSpending + getExpenseActualSpending(exp));
          cur.totalPaid = roundMoney(cur.totalPaid + exp.amount);
        }
      }
    }
  }

  let running = 0;
  return Array.from(buckets.values()).map((b) => {
    running = roundMoney(running + b.actualSpending);
    return {
      label: b.label,
      actualSpending: b.actualSpending,
      totalPaid: b.totalPaid,
      cumulative: running,
    };
  });
}

export function computeSmartInsights(
  allExpenses: Expense[],
  categories: Category[],
  people: Person[],
  settings: AppSettings
): SpendingInsight[] {
  const insights: SpendingInsight[] = [];
  const now = new Date();
  const thisMonthExpenses = filterExpensesByMonth(allExpenses, now.getFullYear(), now.getMonth());
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthExpenses = filterExpensesByMonth(
    allExpenses,
    prevMonthDate.getFullYear(),
    prevMonthDate.getMonth()
  );

  const thisMetrics = computeDashboardMetrics(thisMonthExpenses);
  const allMetrics = computeDashboardMetrics(allExpenses);

  // 1. Pending reimbursements from friends
  if (allMetrics.outstandingOwed > 0) {
    const balances = computePeopleBalances(allExpenses, people).filter((b) => b.outstanding > 0);
    const friendLabel = balances.length === 1 ? balances[0].person.name : `${balances.length} friends`;
    insights.push({
      id: 'insight-pending',
      type: 'warning',
      headline: `You have ${formatShortCurrency(allMetrics.outstandingOwed, settings.currency)} pending from ${friendLabel}.`,
      detail: `${formatShortCurrency(allMetrics.totalReimbursed, settings.currency)} already reimbursed across shared expenses.`,
    });
  }

  // 2. Average daily spending this month
  const dayOfMonth = Math.max(1, now.getDate());
  if (thisMetrics.actualSpending > 0) {
    const dailyAvg = roundMoney(thisMetrics.actualSpending / dayOfMonth);
    insights.push({
      id: 'insight-daily-avg',
      type: 'info',
      headline: `Your average daily spending is ${formatShortCurrency(dailyAvg, settings.currency)} this month.`,
      detail: `Calculated from ${formatShortCurrency(thisMetrics.actualSpending, settings.currency)} personal spending over ${dayOfMonth} days.`,
    });
  }

  // 3. Top category share this month
  const breakdown = computeCategoryBreakdown(thisMonthExpenses, categories);
  if (breakdown.length > 0 && thisMetrics.actualSpending > 0) {
    const top = breakdown[0];
    insights.push({
      id: 'insight-top-cat',
      type: 'info',
      headline: `${top.name} makes up ${Math.round(top.percentage)}% of your spending this month.`,
      detail: `${formatShortCurrency(top.amount, settings.currency)} across ${top.count} ${top.count === 1 ? 'expense' : 'expenses'}.`,
    });
  }

  // 4. Month-over-Month category change
  const lastBreakdown = computeCategoryBreakdown(lastMonthExpenses, categories);
  let biggestChange: { name: string; pct: number; diff: number } | null = null;
  for (const item of breakdown) {
    const prev = lastBreakdown.find((p) => p.categoryId === item.categoryId);
    if (prev && prev.amount > 0) {
      const pct = Math.round(((item.amount - prev.amount) / prev.amount) * 100);
      if (Math.abs(pct) >= 10 && (!biggestChange || Math.abs(pct) > Math.abs(biggestChange.pct))) {
        biggestChange = { name: item.name, pct, diff: roundMoney(item.amount - prev.amount) };
      }
    }
  }
  if (biggestChange) {
    const direction = biggestChange.pct > 0 ? 'more' : 'less';
    insights.push({
      id: 'insight-mom',
      type: biggestChange.pct > 0 ? 'warning' : 'positive',
      headline: `You spent ${Math.abs(biggestChange.pct)}% ${direction} on ${biggestChange.name.toLowerCase()} this month than last month.`,
      detail: `${biggestChange.pct > 0 ? '+' : '-'}${formatShortCurrency(Math.abs(biggestChange.diff), settings.currency)} compared to ${prevMonthDate.toLocaleDateString('en-US', { month: 'long' })}.`,
    });
  }

  // 5. Highest spending day of the week
  if (thisMonthExpenses.length >= 2) {
    const dayTotals = new Array(7).fill(0);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    for (const exp of thisMonthExpenses) {
      const dow = new Date(exp.dateTime).getDay();
      dayTotals[dow] += getExpenseActualSpending(exp);
    }
    let maxIdx = 0;
    for (let i = 1; i < 7; i++) {
      if (dayTotals[i] > dayTotals[maxIdx]) maxIdx = i;
    }
    if (dayTotals[maxIdx] > 0) {
      insights.push({
        id: 'insight-peak-day',
        type: 'info',
        headline: `Your spending was highest on ${dayNames[maxIdx]}.`,
        detail: `${formatShortCurrency(roundMoney(dayTotals[maxIdx]), settings.currency)} personal spending logged on ${dayNames[maxIdx]}s this month.`,
      });
    }
  }

  // 6. Budget alerts
  if (settings.monthlyBudget > 0) {
    const pctUsed = Math.round((thisMetrics.actualSpending / settings.monthlyBudget) * 100);
    if (pctUsed >= 100) {
      insights.unshift({
        id: 'insight-budget-exceeded',
        type: 'warning',
        headline: `You exceeded your monthly budget by ${formatShortCurrency(thisMetrics.actualSpending - settings.monthlyBudget, settings.currency)}.`,
        detail: `${pctUsed}% of your ${formatShortCurrency(settings.monthlyBudget, settings.currency)} target used.`,
      });
    } else if (pctUsed >= 80) {
      insights.unshift({
        id: 'insight-budget-near',
        type: 'warning',
        headline: `You have used ${pctUsed}% of your monthly budget.`,
        detail: `${formatShortCurrency(settings.monthlyBudget - thisMetrics.actualSpending, settings.currency)} remaining for the rest of the month.`,
      });
    }
  }

  return insights;
}

export function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
}

export function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function toLocalDateTimeInput(isoString: string): string {
  const d = new Date(isoString);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildExportRows(expenses: Expense[], categories: Category[], people: Person[]) {
  return expenses.map((exp) => {
    const cat = categories.find((c) => c.id === exp.categoryId)?.name || 'Other';
    const othersOwed = getExpenseOthersOwed(exp);
    const reimbursed = getExpenseReimbursed(exp);
    const outstanding = getExpenseOutstanding(exp);
    const status = getStatusLabel(getExpenseReimbursementStatus(exp));
    const involvedNames = exp.participants
      .map((p) => people.find((person) => person.id === p.personId)?.name || 'Unknown')
      .join('; ');
    const dt = new Date(exp.dateTime);

    return {
      ID: exp.id,
      Date: dt.toLocaleDateString('en-CA'),
      Time: dt.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
      Type: exp.type === 'shared' ? 'Shared' : 'Personal',
      Category: cat,
      Description: exp.description || '',
      Location: exp.location || '',
      'Total Paid': exp.amount,
      'My Actual Share': getExpenseActualSpending(exp),
      'Owed by Others': othersOwed,
      'Amount Reimbursed': reimbursed,
      'Outstanding Balance': outstanding,
      'People Involved': involvedNames,
      'Reimbursement Status': status,
    };
  });
}

export function exportToCSV(expenses: Expense[], categories: Category[], people: Person[]) {
  const rows = buildExportRows(expenses, categories, people);
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h as keyof typeof row])).join(',')),
  ];

  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `clarity-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToExcel(
  expenses: Expense[],
  categories: Category[],
  people: Person[],
  settings: AppSettings
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Expenses
  const expRows = buildExportRows(expenses, categories, people);
  const expSheet = XLSX.utils.json_to_sheet(expRows.length ? expRows : [{ Message: 'No expenses recorded' }]);
  XLSX.utils.book_append_sheet(wb, expSheet, 'Expenses');

  // Sheet 2: Category Summary
  const catBreakdown = computeCategoryBreakdown(expenses, categories).map((c) => ({
    Category: c.name,
    'Actual Spending': c.amount,
    'Share (%)': c.percentage,
    'Expense Count': c.count,
    'Monthly Budget': c.monthlyBudget ?? '',
    Currency: settings.currency,
  }));
  const catSheet = XLSX.utils.json_to_sheet(catBreakdown.length ? catBreakdown : [{ Message: 'No category data' }]);
  XLSX.utils.book_append_sheet(wb, catSheet, 'Category Summary');

  // Sheet 3: People Balances
  const peopleRows = computePeopleBalances(expenses, people).map((p) => ({
    Person: p.person.name,
    'Shared Expenses': p.sharedCount,
    'Total Owed': p.totalOwed,
    'Total Repaid': p.totalRepaid,
    'Outstanding Balance': p.outstanding,
    Currency: settings.currency,
  }));
  const peopleSheet = XLSX.utils.json_to_sheet(peopleRows.length ? peopleRows : [{ Message: 'No people data' }]);
  XLSX.utils.book_append_sheet(wb, peopleSheet, 'People Balances');

  XLSX.writeFile(wb, `clarity-spending-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
