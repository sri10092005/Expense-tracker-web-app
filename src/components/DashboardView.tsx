import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, AlertTriangle, ArrowUpRight, Info, Plus } from 'lucide-react';
import {
  AppSettings,
  Category,
  DateRangePreset,
  Expense,
  NavTab,
  Person,
} from '../types';
import {
  computeCategoryBreakdown,
  computeDashboardMetrics,
  computePeopleBalances,
  computeSmartInsights,
  computeTimeSeries,
  filterExpensesByRange,
  formatCurrency,
  formatShortCurrency,
} from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';

interface DashboardViewProps {
  expenses: Expense[];
  categories: Category[];
  people: Person[];
  settings: AppSettings;
  onOpenAddExpense: () => void;
  onNavigate: (tab: NavTab) => void;
  onSelectPerson: (personId: string) => void;
}

const PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'This year' },
  { id: 'custom', label: 'Custom' },
];

export function DashboardView({
  expenses,
  categories,
  people,
  settings,
  onOpenAddExpense,
  onNavigate,
  onSelectPerson,
}: DashboardViewProps) {
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const defaultEnd = now.toISOString().slice(0, 10);

  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [customStart, setCustomStart] = useState(defaultStart);
  const [customEnd, setCustomEnd] = useState(defaultEnd);
  const [comparePaidInBar, setComparePaidInBar] = useState(true);

  const filteredExpenses = useMemo(
    () => filterExpensesByRange(expenses, preset, customStart, customEnd),
    [expenses, preset, customStart, customEnd]
  );

  const metrics = useMemo(() => computeDashboardMetrics(filteredExpenses), [filteredExpenses]);
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(filteredExpenses, categories),
    [filteredExpenses, categories]
  );
  const timeSeries = useMemo(
    () => computeTimeSeries(filteredExpenses, preset, customStart, customEnd),
    [filteredExpenses, preset, customStart, customEnd]
  );
  const peopleBreakdown = useMemo(
    () => computePeopleBalances(filteredExpenses, people).filter((p) => p.sharedCount > 0),
    [filteredExpenses, people]
  );
  const insights = useMemo(
    () => computeSmartInsights(expenses, categories, people, settings),
    [expenses, categories, people, settings]
  );

  const isDark = settings.theme === 'dark';
  const gridColor = isDark ? '#262629' : '#ECECEC';
  const axisColor = isDark ? '#8E8E93' : '#737373';
  const primaryBarColor = isDark ? '#F5F5F5' : '#141414';
  const secondaryBarColor = isDark ? '#52525B' : '#D4D4D4';

  const tooltipStyle = {
    backgroundColor: isDark ? '#18181B' : '#141414',
    border: 'none',
    borderRadius: '12px',
    color: '#FFFFFF',
    fontSize: '12px',
    padding: '8px 12px',
  };

  return (
    <div className="space-y-7">
      {/* Header & Period Filter */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-neutral-500 dark:text-neutral-400 uppercase">
            Spending Analytics
          </p>
          <h1 className="mt-1 text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white leading-tight">
            Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#EFEFEF] dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
          {PRESETS.map((item) => {
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreset(item.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-neutral-800 text-[#141414] dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-[#141414] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Custom Date Range Pickers */}
      {preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800">
          <label className="flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-neutral-400">
            <span>From</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-[#141414] dark:text-white text-xs font-medium border border-transparent focus:border-neutral-400 outline-none"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-neutral-400">
            <span>To</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-[#141414] dark:text-white text-xs font-medium border border-transparent focus:border-neutral-400 outline-none"
            />
          </label>
        </div>
      )}

      {/* Cash Paid vs. Actual Personal Spending Clarity Callout */}
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-[13px] text-neutral-600 dark:text-neutral-300">
        <Info className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-[#141414] dark:text-white">
            Actual personal spending
          </strong>{' '}
          counts only your personal expenses and your own share of shared bills—never the portion paid on behalf of friends. Reimbursements recover out-of-pocket cash and are never counted as income.
        </p>
      </div>

      {/* 6 Summary Metric Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {/* Highlight Card: Actual Personal Spending */}
        <div className="col-span-2 sm:col-span-1 rounded-[22px] bg-[#141414] dark:bg-[#17171A] text-white p-5 border border-neutral-900/10 dark:border-neutral-800">
          <p className="text-[12px] font-medium text-neutral-400">Actual personal spending</p>
          <p className="mt-2 text-[28px] font-bold tracking-[-0.03em] tabular-nums leading-none">
            {formatCurrency(metrics.actualSpending, settings.currency)}
          </p>
          <p className="mt-2.5 text-[12px] text-neutral-400">
            Your true cost after splitting shared bills
          </p>
        </div>

        <div className="rounded-[22px] bg-white dark:bg-neutral-900 p-5 border border-neutral-200/80 dark:border-neutral-800">
          <p className="text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
            Total paid out
          </p>
          <p className="mt-2 text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white tabular-nums leading-none">
            {formatCurrency(metrics.totalPaid, settings.currency)}
          </p>
          <p className="mt-2.5 text-[12px] text-neutral-500 dark:text-neutral-400 tabular-nums">
            Net cash out: {formatShortCurrency(metrics.netCashOutflow, settings.currency)}
          </p>
        </div>

        <div className="rounded-[22px] bg-white dark:bg-neutral-900 p-5 border border-neutral-200/80 dark:border-neutral-800">
          <p className="text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
            Shared for others
          </p>
          <p className="mt-2 text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white tabular-nums leading-none">
            {formatCurrency(metrics.sharedForOthers, settings.currency)}
          </p>
          <p className="mt-2.5 text-[12px] text-neutral-500 dark:text-neutral-400">
            Paid on behalf of friends
          </p>
        </div>

        <div className="rounded-[22px] bg-white dark:bg-neutral-900 p-5 border border-neutral-200/80 dark:border-neutral-800">
          <p className="text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
            Total reimbursed
          </p>
          <p className="mt-2 text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-emerald-700 dark:text-emerald-400 tabular-nums leading-none">
            {formatCurrency(metrics.totalReimbursed, settings.currency)}
          </p>
          <p className="mt-2.5 text-[12px] text-neutral-500 dark:text-neutral-400">
            Recovered from shared expenses
          </p>
        </div>

        <div className="rounded-[22px] bg-white dark:bg-neutral-900 p-5 border border-neutral-200/80 dark:border-neutral-800">
          <p className="text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
            Outstanding owed
          </p>
          <p className="mt-2 text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white tabular-nums leading-none">
            {formatCurrency(metrics.outstandingOwed, settings.currency)}
          </p>
          <p className="mt-2.5 text-[12px] text-neutral-500 dark:text-neutral-400">
            Yet to be repaid to you
          </p>
        </div>

        <div className="rounded-[22px] bg-white dark:bg-neutral-900 p-5 border border-neutral-200/80 dark:border-neutral-800">
          <p className="text-[12px] font-medium text-neutral-500 dark:text-neutral-400">
            Number of expenses
          </p>
          <p className="mt-2 text-[24px] sm:text-[26px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white tabular-nums leading-none">
            {metrics.expenseCount}
          </p>
          <p className="mt-2.5 text-[12px] text-neutral-500 dark:text-neutral-400">
            In selected time period
          </p>
        </div>
      </section>

      {/* Pie Chart — Positioned directly below dashboard summary statistics */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
                Spending by category
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Distribution of actual personal spending
              </p>
            </div>
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tabular-nums">
              {categoryBreakdown.length} active
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                No personal spending in this period.
              </p>
              <button
                type="button"
                onClick={onOpenAddExpense}
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add expense
              </button>
            </div>
          ) : (
            <div className="mt-4 flex-1 flex flex-col justify-center">
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={98}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.categoryId} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      itemStyle={{ color: '#FFFFFF' }}
                      formatter={(value) => formatCurrency(Number(value ?? 0), settings.currency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 justify-center">
                {categoryBreakdown.slice(0, 6).map((cat) => (
                  <div key={cat.categoryId} className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                    <span
                      className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span>{cat.name}</span>
                    <span className="text-neutral-400 tabular-nums">{cat.percentage}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Category Breakdown with Budget Tracking */}
        <div className="lg:col-span-7 rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
                Category breakdown
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Amounts, shares, and monthly budget status
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-[#141414] dark:hover:text-white transition-colors cursor-pointer"
            >
              Edit budgets
            </button>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-sm text-neutral-500 dark:text-neutral-400">
              Add expenses to see your category breakdown.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {categoryBreakdown.map((cat) => {
                const showBudget = preset === 'month' && cat.monthlyBudget && cat.monthlyBudget > 0;
                const budgetPct = showBudget
                  ? Math.round((cat.amount / (cat.monthlyBudget || 1)) * 100)
                  : 0;
                const over = showBudget && cat.amount > (cat.monthlyBudget || 0);
                const near = showBudget && budgetPct >= 80 && !over;

                return (
                  <div key={cat.categoryId} className="py-3 first:pt-1 last:pb-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-[#F3F3F3] dark:bg-neutral-800 text-[#141414] dark:text-neutral-100 flex items-center justify-center shrink-0">
                          <CategoryIcon icon={cat.icon} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-semibold text-[#141414] dark:text-white truncate">
                              {cat.name}
                            </span>
                            <span className="text-[12px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                              {cat.percentage}%
                            </span>
                          </div>
                          <p className="text-[12px] text-neutral-500 dark:text-neutral-400">
                            {cat.count} {cat.count === 1 ? 'expense' : 'expenses'}
                            {showBudget && (
                              <>
                                {' '}
                                · Budget {formatShortCurrency(cat.monthlyBudget || 0, settings.currency)}
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[14px] font-bold text-[#141414] dark:text-white tabular-nums">
                          {formatCurrency(cat.amount, settings.currency)}
                        </p>
                        {showBudget && (over || near) && (
                          <p
                            className={`text-[11px] font-semibold inline-flex items-center gap-1 mt-0.5 ${
                              over
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            <AlertCircle className="w-3 h-3" />
                            {over ? `${budgetPct}% (Over)` : `${budgetPct}% used`}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Proportional share or budget bar */}
                    <div className="mt-2 h-1.5 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, showBudget ? budgetPct : cat.percentage)}%`,
                          backgroundColor: over
                            ? '#DC2626'
                            : near
                            ? '#D97706'
                            : cat.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Bar Chart & Trend Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart */}
        <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
                Spending comparison
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Actual personal spending vs. total paid out
              </p>
            </div>
            <button
              type="button"
              onClick={() => setComparePaidInBar((v) => !v)}
              className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:text-[#141414] dark:hover:text-white px-2.5 py-1 rounded-lg bg-[#F3F3F3] dark:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {comparePaidInBar ? 'Hide total paid' : 'Compare total paid'}
            </button>
          </div>

          <div className="mt-5 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatShortCurrency(v, settings.currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{ color: '#FFFFFF' }}
                  labelStyle={{ color: '#A3A3A3', marginBottom: 4 }}
                  formatter={(value, name) => [
                    formatCurrency(Number(value ?? 0), settings.currency),
                    name === 'actualSpending' ? 'Actual personal' : 'Total paid out',
                  ]}
                />
                <Bar
                  dataKey="actualSpending"
                  fill={primaryBarColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                {comparePaidInBar && (
                  <Bar
                    dataKey="totalPaid"
                    fill={secondaryBarColor}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Trend Chart */}
        <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6">
          <div>
            <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
              Spending trend
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Cumulative personal spending over the selected period
            </p>
          </div>

          <div className="mt-5 h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="clarityTrendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryBarColor} stopOpacity={0.18} />
                    <stop offset="95%" stopColor={primaryBarColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatShortCurrency(v, settings.currency)}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{ color: '#FFFFFF' }}
                  labelStyle={{ color: '#A3A3A3', marginBottom: 4 }}
                  formatter={(value, name) => [
                    formatCurrency(Number(value ?? 0), settings.currency),
                    name === 'cumulative' ? 'Cumulative personal' : 'Period spending',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke={primaryBarColor}
                  strokeWidth={2.2}
                  fill="url(#clarityTrendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Shared Spending Breakdown & Smart Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Shared Spending Breakdown by Person */}
        <div className="lg:col-span-6 rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
                Shared spending by person
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                How much you shared with each person in this period
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('people')}
              className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-[#141414] dark:hover:text-white cursor-pointer"
            >
              View all
            </button>
          </div>

          {peopleBreakdown.length === 0 ? (
            <p className="mt-6 text-sm text-neutral-500 dark:text-neutral-400">
              No shared expenses recorded during this period.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800">
              {peopleBreakdown.map((item) => (
                <button
                  key={item.person.id}
                  type="button"
                  onClick={() => onSelectPerson(item.person.id)}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/50 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#F2F2F2] dark:bg-neutral-800 text-[#141414] dark:text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {item.person.name
                        .split(' ')
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#141414] dark:text-white truncate">
                        {item.person.name}
                      </p>
                      <p className="text-[12px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {item.sharedCount} shared · Repaid{' '}
                        {formatShortCurrency(item.totalRepaid, settings.currency)} of{' '}
                        {formatShortCurrency(item.totalOwed, settings.currency)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p
                        className={`text-[14px] font-bold tabular-nums ${
                          item.outstanding > 0
                            ? 'text-[#141414] dark:text-white'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {item.outstanding > 0
                          ? formatShortCurrency(item.outstanding, settings.currency)
                          : 'Settled'}
                      </p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {item.outstanding > 0 ? 'Outstanding' : 'Paid back'}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-neutral-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Smart Spending Insights */}
        <div className="lg:col-span-6 rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6">
          <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
            Smart spending insights
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Automatically calculated from your recorded expenses
          </p>

          {insights.length === 0 ? (
            <p className="mt-6 text-sm text-neutral-500 dark:text-neutral-400">
              Record a few expenses to unlock personalized spending insights.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800">
              {insights.map((ins) => (
                <div key={ins.id} className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3">
                  {ins.type === 'warning' && (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-[14px] font-semibold text-[#141414] dark:text-white leading-snug">
                      {ins.headline}
                    </p>
                    <p className="text-[12px] text-neutral-500 dark:text-neutral-400 mt-1">
                      {ins.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
