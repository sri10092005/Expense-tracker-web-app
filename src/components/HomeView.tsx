import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  PencilLine,
  Plus,
  Users,
  Zap,
} from 'lucide-react';
import { AppSettings, Category, Expense, NavTab, Person } from '../types';
import {
  computeCategoryBreakdown,
  computeDashboardMetrics,
  computeSmartInsights,
  filterExpensesByMonth,
  formatCurrency,
  formatRelativeDate,
  formatShortCurrency,
  getExpenseActualSpending,
  getExpenseOutstanding,
  getExpenseReimbursementStatus,
  getStatusLabel,
} from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';

interface HomeViewProps {
  expenses: Expense[];
  categories: Category[];
  people: Person[];
  settings: AppSettings;
  onOpenAddExpense: (quickMode?: boolean) => void;
  onEditExpense: (expense: Expense) => void;
  onNavigate: (tab: NavTab) => void;
}

export function HomeView({
  expenses,
  categories,
  people,
  settings,
  onOpenAddExpense,
  onEditExpense,
  onNavigate,
}: HomeViewProps) {
  const now = new Date();
  const [selectedMonthOffset, setSelectedMonthOffset] = useState(0);
  const [monthMenuOpen, setMonthMenuOpen] = useState(false);

  const monthOptions = useMemo(() => {
    const list: Array<{ offset: number; year: number; month: number; label: string; resetLabel: string }> = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      list.push({
        offset: i,
        year: d.getFullYear(),
        month: d.getMonth(),
        label: d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        resetLabel: `Resets ${next.toLocaleDateString('en-US', { month: 'short' })} 1`,
      });
    }
    return list;
  }, [now.getFullYear(), now.getMonth()]);

  const activeMonth = monthOptions[selectedMonthOffset] || monthOptions[0];

  const monthExpenses = useMemo(
    () => filterExpensesByMonth(expenses, activeMonth.year, activeMonth.month),
    [expenses, activeMonth.year, activeMonth.month]
  );

  const monthMetrics = useMemo(() => computeDashboardMetrics(monthExpenses), [monthExpenses]);
  const allMetrics = useMemo(() => computeDashboardMetrics(expenses), [expenses]);
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(monthExpenses, categories),
    [monthExpenses, categories]
  );
  const insights = useMemo(
    () => computeSmartInsights(expenses, categories, people, settings),
    [expenses, categories, people, settings]
  );

  // Top 4 categories + grouped "Other" for clean screenshot bar symmetry if > 5
  const displayCategories = useMemo(() => {
    if (categoryBreakdown.length <= 4) return categoryBreakdown;
    const top3 = categoryBreakdown.slice(0, 3);
    const rest = categoryBreakdown.slice(3);
    const restAmount = rest.reduce((s, i) => s + i.amount, 0);
    const restPct = rest.reduce((s, i) => s + i.percentage, 0);
    const restCount = rest.reduce((s, i) => s + i.count, 0);
    return [
      ...top3,
      {
        categoryId: '__rest__',
        name: 'Other',
        icon: 'tag',
        color: '#C7C7CC',
        amount: restAmount,
        percentage: Math.round(restPct * 10) / 10,
        count: restCount,
      },
    ];
  }, [categoryBreakdown]);

  const sortedRecent = useMemo(
    () =>
      [...expenses]
        .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime())
        .slice(0, 5),
    [expenses]
  );

  const budget = settings.monthlyBudget;
  const spent = monthMetrics.actualSpending;
  const leftToSpend = budget - spent;
  const pctUsed = budget > 0 ? Math.round((spent / budget) * 100) : 0;
  const barWidth = budget > 0 ? Math.min(100, Math.max(0, (spent / budget) * 100)) : 0;
  const isOverBudget = budget > 0 && spent > budget;
  const isNearBudget = budget > 0 && pctUsed >= 85 && !isOverBudget;

  // Monochrome tonal segments matching the uploaded Figma screenshot
  const figmaTones = ['#171717', '#5C5C5C', '#9E9E9E', '#D1D1D6'];
  const figmaTonesDark = ['#F5F5F5', '#A3A3A3', '#666666', '#3A3A3C'];

  return (
    <div className="space-y-8">
      {/* Header matching Figma screenshot: Kicker + "Overview" + circular "+" CTA */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-neutral-500 dark:text-neutral-400 uppercase">
            A little clarity, every day
          </p>
          <h1 className="mt-1 text-[32px] sm:text-[36px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white leading-tight">
            Overview
          </h1>
        </div>
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onOpenAddExpense(true)}
            title="Quick Add Expense"
            className="hidden sm:inline-flex items-center gap-1.5 h-11 px-4 rounded-full border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            Quick add
          </button>
          <button
            type="button"
            onClick={() => onOpenAddExpense(false)}
            aria-label="Add Expense"
            className="w-12 h-12 rounded-full bg-[#141414] dark:bg-white text-white dark:text-[#141414] flex items-center justify-center shadow-sm hover:scale-[1.03] active:scale-[0.97] transition-transform cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
          >
            <Plus className="w-5 h-5" strokeWidth={2.2} />
          </button>
        </div>
      </header>

      {/* Responsive 2-column layout on desktop, faithful single-column flow on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left / Primary Column (Hero Card + 3 Primary Actions + Where it went) */}
        <div className="lg:col-span-7 space-y-7">
          {/* Obsidian Hero Budget Card — faithful to Figma screenshot */}
          <section className="relative rounded-[24px] bg-[#141414] dark:bg-[#17171A] text-white p-6 sm:p-7 border border-neutral-900/10 dark:border-neutral-800">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[14px] font-medium text-neutral-400">
                Spent this month
              </span>

              {/* Interactive Month Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMonthMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-neutral-300 hover:text-white transition-colors py-1 px-2 -mr-2 rounded-lg hover:bg-white/5 cursor-pointer"
                >
                  <span>{activeMonth.label}</span>
                  <ChevronDown className="w-4 h-4 text-neutral-400" />
                </button>
                {monthMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setMonthMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-1.5 w-40 rounded-2xl bg-[#1F1F22] border border-neutral-800 shadow-xl py-1.5 z-20">
                      {monthOptions.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            setSelectedMonthOffset(opt.offset);
                            setMonthMenuOpen(false);
                          }}
                          className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                            opt.offset === selectedMonthOffset
                              ? 'bg-white/10 text-white'
                              : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="mt-3">
              <div className="text-[40px] sm:text-[46px] font-semibold tracking-[-0.03em] leading-none tabular-nums">
                {formatCurrency(spent, settings.currency)}
              </div>
              <p className="mt-2.5 text-[14px] text-neutral-400 tabular-nums">
                {budget > 0 ? (
                  <>of {formatCurrency(budget, settings.currency)} monthly budget</>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('settings')}
                    className="underline underline-offset-4 hover:text-white cursor-pointer"
                  >
                    Set a monthly budget
                  </button>
                )}
              </p>
            </div>

            <div className="my-5 border-t border-white/10" />

            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[14px] text-neutral-400">
                {isOverBudget ? 'Over budget by' : 'Left to spend'}
              </span>
              <span
                className={`text-[19px] font-semibold tabular-nums ${
                  isOverBudget ? 'text-rose-400' : 'text-white'
                }`}
              >
                {budget > 0
                  ? formatCurrency(Math.abs(leftToSpend), settings.currency)
                  : '—'}
              </span>
            </div>

            {/* Progress track */}
            <div className="mt-3.5 h-[7px] w-full rounded-full bg-neutral-700/70 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOverBudget
                    ? 'bg-rose-400'
                    : isNearBudget
                    ? 'bg-amber-300'
                    : 'bg-white'
                }`}
                style={{ width: `${barWidth}%` }}
              />
            </div>

            <div className="mt-3 flex items-center justify-between text-[12px] text-neutral-400 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                {(isOverBudget || isNearBudget) && (
                  <AlertTriangle
                    className={`w-3.5 h-3.5 ${
                      isOverBudget ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  />
                )}
                {budget > 0 ? `${pctUsed}% of budget used` : 'Budget tracking off'}
              </span>
              <span>{activeMonth.resetLabel}</span>
            </div>

            {/* Subtle clarity reconciliation line inside card when shared expenses exist */}
            {monthMetrics.totalPaid !== monthMetrics.actualSpending && (
              <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[12px] text-neutral-400">
                <span>
                  Paid out of pocket:{' '}
                  <strong className="font-medium text-neutral-200 tabular-nums">
                    {formatShortCurrency(monthMetrics.totalPaid, settings.currency)}
                  </strong>
                </span>
                <span>
                  Owed by others:{' '}
                  <strong className="font-medium text-neutral-200 tabular-nums">
                    {formatShortCurrency(monthMetrics.outstandingOwed, settings.currency)}
                  </strong>
                </span>
              </div>
            )}
          </section>

          {/* 3 Primary Home Options (Add Expense, View Spending Dashboard, Edit Previous Expenses) */}
          <section aria-label="Primary actions" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onOpenAddExpense(false)}
              className="group flex items-center sm:flex-col sm:items-start justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center sm:w-full justify-between gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] flex items-center justify-center shrink-0">
                  <Plus className="w-5 h-5" />
                </span>
                <ArrowUpRight className="hidden sm:block w-4 h-4 text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors" />
              </div>
              <div className="flex-1 sm:flex-none">
                <div className="text-[14px] font-semibold text-[#141414] dark:text-white">
                  Add Expense
                </div>
                <div className="text-[12px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Personal or shared split
                </div>
              </div>
              <ArrowUpRight className="sm:hidden w-4 h-4 text-neutral-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="group flex items-center sm:flex-col sm:items-start justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center sm:w-full justify-between gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#F3F3F3] dark:bg-neutral-800 text-[#141414] dark:text-white flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" strokeWidth={1.85} />
                </span>
                <ArrowUpRight className="hidden sm:block w-4 h-4 text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors" />
              </div>
              <div className="flex-1 sm:flex-none">
                <div className="text-[14px] font-semibold text-[#141414] dark:text-white">
                  Spending Dashboard
                </div>
                <div className="text-[12px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Charts, trends & insights
                </div>
              </div>
              <ArrowUpRight className="sm:hidden w-4 h-4 text-neutral-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="group flex items-center sm:flex-col sm:items-start justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center sm:w-full justify-between gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#F3F3F3] dark:bg-neutral-800 text-[#141414] dark:text-white flex items-center justify-center shrink-0">
                  <PencilLine className="w-5 h-5" strokeWidth={1.85} />
                </span>
                <ArrowUpRight className="hidden sm:block w-4 h-4 text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors" />
              </div>
              <div className="flex-1 sm:flex-none">
                <div className="text-[14px] font-semibold text-[#141414] dark:text-white">
                  Edit Expenses
                </div>
                <div className="text-[12px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  History & repayments
                </div>
              </div>
              <ArrowUpRight className="sm:hidden w-4 h-4 text-neutral-400 shrink-0" />
            </button>
          </section>

          {/* "Where it went" — matching Figma screenshot segmented bar + 2x2 swatch grid */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#141414] dark:text-white">
                Where it went
              </h2>
              <span className="text-[13px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                {categoryBreakdown.length}{' '}
                {categoryBreakdown.length === 1 ? 'category' : 'categories'}
              </span>
            </div>

            {displayCategories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 p-6 text-center">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  No personal spending recorded for {activeMonth.label} yet.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAddExpense(true)}
                  className="mt-3 text-xs font-semibold text-[#141414] dark:text-white underline underline-offset-4 cursor-pointer"
                >
                  Log your first expense
                </button>
              </div>
            ) : (
              <>
                {/* Segmented Horizontal Bar */}
                <div className="flex w-full gap-1.5 h-[22px]">
                  {displayCategories.map((cat, idx) => {
                    const tone =
                      settings.theme === 'dark'
                        ? figmaTonesDark[idx % figmaTonesDark.length]
                        : figmaTones[idx % figmaTones.length];
                    return (
                      <div
                        key={cat.categoryId}
                        title={`${cat.name}: ${formatCurrency(cat.amount, settings.currency)} (${cat.percentage}%)`}
                        style={{
                          width: `${Math.max(4, cat.percentage)}%`,
                          backgroundColor: tone,
                        }}
                        className="h-full rounded-[6px] transition-all duration-300"
                      />
                    );
                  })}
                </div>

                {/* 2-Column Swatch Grid */}
                <div className="grid grid-cols-2 gap-x-6 gap-y-4 pt-1">
                  {displayCategories.map((cat, idx) => {
                    const tone =
                      settings.theme === 'dark'
                        ? figmaTonesDark[idx % figmaTonesDark.length]
                        : figmaTones[idx % figmaTones.length];
                    return (
                      <button
                        key={cat.categoryId}
                        type="button"
                        onClick={() => onNavigate('dashboard')}
                        className="text-left group cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                            style={{ backgroundColor: tone }}
                          />
                          <span className="text-[13px] font-medium text-neutral-500 dark:text-neutral-400 group-hover:text-[#141414] dark:group-hover:text-white transition-colors truncate">
                            {cat.name}
                          </span>
                        </div>
                        <div className="mt-1 pl-[18px] text-[16px] font-bold text-[#141414] dark:text-white tabular-nums">
                          {formatCurrency(cat.amount, settings.currency)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>

        {/* Right / Secondary Column (Recent Transactions + Pending Reimbursements + Real Insights) */}
        <div className="lg:col-span-5 space-y-7">
          {/* "Recent transactions" — faithful to Figma screenshot */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#141414] dark:text-white">
                Recent transactions
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="text-[13px] font-medium text-neutral-500 dark:text-neutral-400 hover:text-[#141414] dark:hover:text-white transition-colors cursor-pointer"
              >
                See all
              </button>
            </div>

            {sortedRecent.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 p-8 text-center">
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  Your recent expenses will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-200/70 dark:divide-neutral-800/80">
                {sortedRecent.map((exp) => {
                  const cat = categories.find((c) => c.id === exp.categoryId) || {
                    name: 'Other',
                    icon: 'tag',
                  };
                  const status = getExpenseReimbursementStatus(exp);
                  const outstanding = getExpenseOutstanding(exp);
                  const actual = getExpenseActualSpending(exp);
                  return (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => onEditExpense(exp)}
                      className="w-full flex items-center justify-between gap-3.5 py-3.5 hover:bg-neutral-100/70 dark:hover:bg-neutral-800/50 -mx-2 px-2 rounded-2xl transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-[14px] bg-[#F2F2F2] dark:bg-neutral-800/90 text-[#141414] dark:text-neutral-100 flex items-center justify-center shrink-0">
                          <CategoryIcon icon={cat.icon} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#141414] dark:text-white truncate">
                            {exp.description || cat.name}
                          </p>
                          <p className="text-[13px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                            {cat.name} · {formatRelativeDate(exp.dateTime)}
                            {exp.type === 'shared' && (
                              <>
                                {' '}
                                · {getStatusLabel(status)}
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[15px] font-bold text-[#141414] dark:text-white tabular-nums">
                          -{formatCurrency(exp.amount, settings.currency)}
                        </p>
                        {exp.type === 'shared' && (
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5">
                            Your share {formatShortCurrency(actual, settings.currency)}
                            {outstanding > 0
                              ? ` · ${formatShortCurrency(outstanding, settings.currency)} due`
                              : ''}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Friends & Pending Reimbursements Compact Card */}
          <section className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
                <h3 className="text-[15px] font-semibold text-[#141414] dark:text-white">
                  Shared & Reimbursements
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('people')}
                className="text-[12px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-[#141414] dark:hover:text-white transition-colors cursor-pointer"
              >
                Manage people
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <p className="text-[12px] text-neutral-500 dark:text-neutral-400">
                  Owed to you
                </p>
                <p className="mt-1 text-[20px] font-bold text-[#141414] dark:text-white tabular-nums">
                  {formatShortCurrency(allMetrics.outstandingOwed, settings.currency)}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-neutral-500 dark:text-neutral-400">
                  Reimbursed so far
                </p>
                <p className="mt-1 text-[20px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatShortCurrency(allMetrics.totalReimbursed, settings.currency)}
                </p>
              </div>
            </div>
          </section>

          {/* Smart Real Insights */}
          {insights.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-[15px] font-semibold text-[#141414] dark:text-white">
                Spending insights
              </h3>
              <div className="divide-y divide-neutral-200/70 dark:divide-neutral-800 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 px-5">
                {insights.slice(0, 3).map((item) => (
                  <div key={item.id} className="py-3.5">
                    <p className="text-[13.5px] font-semibold text-[#141414] dark:text-white leading-snug">
                      {item.headline}
                    </p>
                    <p className="text-[12px] text-neutral-500 dark:text-neutral-400 mt-1">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
