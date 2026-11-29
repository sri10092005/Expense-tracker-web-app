import { useMemo, useState } from 'react';
import {
  MapPin,
  PencilLine,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Category,
  DateRangePreset,
  Expense,
  Person,
  ReimbursementStatus,
} from '../types';
import {
  computeDashboardMetrics,
  filterExpensesByRange,
  formatCurrency,
  formatRelativeDate,
  formatShortCurrency,
  formatTime,
  getExpenseActualSpending,
  getExpenseOutstanding,
  getExpenseReimbursementStatus,
  getStatusLabel,
} from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';

interface ExpensesViewProps {
  expenses: Expense[];
  categories: Category[];
  people: Person[];
  settings: AppSettings;
  onOpenAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
}

export function ExpensesView({
  expenses,
  categories,
  people,
  settings,
  onOpenAddExpense,
  onEditExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | DateRangePreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'personal' | 'shared'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [personFilter, setPersonFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReimbursementStatus>('all');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list =
      dateFilter === 'all'
        ? expenses
        : filterExpensesByRange(expenses, dateFilter, customStart, customEnd);

    if (typeFilter !== 'all') {
      list = list.filter((e) => e.type === typeFilter);
    }
    if (categoryFilter !== 'all') {
      list = list.filter((e) => e.categoryId === categoryFilter);
    }
    if (personFilter !== 'all') {
      list = list.filter(
        (e) => e.type === 'shared' && e.participants.some((p) => p.personId === personFilter)
      );
    }
    if (statusFilter !== 'all') {
      list = list.filter((e) => getExpenseReimbursementStatus(e) === statusFilter);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((e) => {
        const catName = categories.find((c) => c.id === e.categoryId)?.name.toLowerCase() || '';
        const involved = e.participants
          .map((p) => people.find((person) => person.id === p.personId)?.name.toLowerCase() || '')
          .join(' ');
        return (
          e.description.toLowerCase().includes(q) ||
          e.location.toLowerCase().includes(q) ||
          catName.includes(q) ||
          involved.includes(q)
        );
      });
    }

    return [...list].sort(
      (a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
    );
  }, [
    expenses,
    dateFilter,
    customStart,
    customEnd,
    typeFilter,
    categoryFilter,
    personFilter,
    statusFilter,
    search,
    categories,
    people,
  ]);

  const metrics = useMemo(() => computeDashboardMetrics(filtered), [filtered]);

  const activeFilterCount =
    (dateFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (personFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0);

  const clearFilters = () => {
    setSearch('');
    setDateFilter('all');
    setTypeFilter('all');
    setCategoryFilter('all');
    setPersonFilter('all');
    setStatusFilter('all');
  };

  const expenseToDelete = confirmDeleteId
    ? expenses.find((e) => e.id === confirmDeleteId) || null
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-neutral-500 dark:text-neutral-400 uppercase">
            History & Edits
          </p>
          <h1 className="mt-1 text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white leading-tight">
            Expenses
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAddExpense}
          className="inline-flex items-center gap-2 h-11 px-4 rounded-full bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add expense
        </button>
      </header>

      {/* Search + Type Segmented Control + Filters Toggle */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, location, category, or person..."
              className="w-full h-11 pl-10 pr-9 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-sm text-[#141414] dark:text-white placeholder:text-neutral-400 focus:border-neutral-400 dark:focus:border-neutral-600 outline-none transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-2xl bg-[#EFEFEF] dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
              {(['all', 'personal', 'shared'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? 'bg-white dark:bg-neutral-800 text-[#141414] dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-[#141414] dark:hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFiltersExpanded((v) => !v)}
              className={`inline-flex items-center gap-1.5 h-11 px-3.5 rounded-2xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filtersExpanded || activeFilterCount > 0
                  ? 'bg-[#141414] dark:bg-white text-white dark:text-[#141414] border-transparent'
                  : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-400'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          </div>
        </div>

        {/* Expandable Filter Grid */}
        {filtersExpanded && (
          <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Date period
                </label>
                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value as 'all' | DateRangePreset)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-xs font-medium text-[#141414] dark:text-white outline-none"
                >
                  <option value="all">All time</option>
                  <option value="today">Today</option>
                  <option value="week">This week</option>
                  <option value="month">This month</option>
                  <option value="year">This year</option>
                  <option value="custom">Custom range</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Category
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-xs font-medium text-[#141414] dark:text-white outline-none"
                >
                  <option value="all">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Person involved
                </label>
                <select
                  value={personFilter}
                  onChange={(e) => setPersonFilter(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-xs font-medium text-[#141414] dark:text-white outline-none"
                >
                  <option value="all">Anyone</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Reimbursement status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | ReimbursementStatus)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-xs font-medium text-[#141414] dark:text-white outline-none"
                >
                  <option value="all">All statuses</option>
                  <option value="yet_to_pay">Yet to pay</option>
                  <option value="partially_paid">Partially paid</option>
                  <option value="paid_in_full">Paid back in full</option>
                </select>
              </div>
            </div>

            {dateFilter === 'custom' && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-xs text-[#141414] dark:text-white outline-none"
                />
                <span className="text-xs text-neutral-400">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-xs text-[#141414] dark:text-white outline-none"
                />
              </div>
            )}

            {activeFilterCount > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-semibold text-neutral-500 hover:text-[#141414] dark:hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Reset all filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Filtered Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-xs">
        <span className="text-neutral-500 dark:text-neutral-400 tabular-nums">
          Showing <strong className="font-semibold text-[#141414] dark:text-white">{metrics.expenseCount}</strong>{' '}
          {metrics.expenseCount === 1 ? 'expense' : 'expenses'}
        </span>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 tabular-nums">
          <span className="text-neutral-500 dark:text-neutral-400">
            Paid out:{' '}
            <strong className="font-semibold text-[#141414] dark:text-white">
              {formatShortCurrency(metrics.totalPaid, settings.currency)}
            </strong>
          </span>
          <span className="text-neutral-500 dark:text-neutral-400">
            Your spending:{' '}
            <strong className="font-semibold text-[#141414] dark:text-white">
              {formatShortCurrency(metrics.actualSpending, settings.currency)}
            </strong>
          </span>
          {metrics.outstandingOwed > 0 && (
            <span className="text-neutral-500 dark:text-neutral-400">
              Pending:{' '}
              <strong className="font-semibold text-amber-700 dark:text-amber-400">
                {formatShortCurrency(metrics.outstandingOwed, settings.currency)}
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* Expense List */}
      {filtered.length === 0 ? (
        <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-dashed border-neutral-200 dark:border-neutral-800 p-12 text-center">
          <p className="text-sm font-medium text-[#141414] dark:text-white">
            No matching expenses found
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {expenses.length === 0
              ? 'Start tracking by adding your first expense.'
              : 'Try adjusting your search or filter selections.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {activeFilterCount > 0 || search ? (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-[#141414] dark:text-white cursor-pointer"
              >
                Clear filters
              </button>
            ) : null}
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="px-4 py-2 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold cursor-pointer"
            >
              Add expense
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800/80 overflow-hidden">
          {filtered.map((exp) => {
            const cat = categories.find((c) => c.id === exp.categoryId) || {
              name: 'Other',
              icon: 'tag',
              color: '#9A9A9A',
            };
            const actual = getExpenseActualSpending(exp);
            const outstanding = getExpenseOutstanding(exp);
            const status = getExpenseReimbursementStatus(exp);
            const involvedNames = exp.participants
              .map((p) => people.find((person) => person.id === p.personId)?.name || 'Unknown')
              .join(', ');

            return (
              <div
                key={exp.id}
                className="group p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/90 dark:hover:bg-neutral-800/40 transition-colors"
              >
                {/* Left: Clickable main details */}
                <button
                  type="button"
                  onClick={() => onEditExpense(exp)}
                  className="flex items-start gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-[14px] bg-[#F2F2F2] dark:bg-neutral-800 text-[#141414] dark:text-white flex items-center justify-center shrink-0 mt-0.5">
                    <CategoryIcon icon={cat.icon} className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-[15px] font-semibold text-[#141414] dark:text-white truncate">
                        {exp.description || cat.name}
                      </span>
                      <span className="text-[12px] text-neutral-500 dark:text-neutral-400">
                        {cat.name} · {exp.type === 'shared' ? 'Shared' : 'Personal'}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-neutral-500 dark:text-neutral-400">
                      <span className="tabular-nums">
                        {formatRelativeDate(exp.dateTime)} at {formatTime(exp.dateTime)}
                      </span>
                      {exp.location && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {exp.location}
                        </span>
                      )}
                    </div>

                    {exp.type === 'shared' && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px]">
                        <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
                          <Users className="w-3 h-3 text-neutral-400" />
                          {involvedNames || 'Shared'}
                        </span>
                        <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                          ·
                        </span>
                        <span
                          className={`font-semibold ${
                            status === 'paid_in_full'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : status === 'partially_paid'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {getStatusLabel(status)}
                        </span>
                        {outstanding > 0 && (
                          <span className="text-neutral-500 dark:text-neutral-400 tabular-nums">
                            ({formatShortCurrency(outstanding, settings.currency)} left)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>

                {/* Right: Amount + Edit / Delete Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-4 pl-[58px] sm:pl-0 shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-[16px] font-bold text-[#141414] dark:text-white tabular-nums">
                      -{formatCurrency(exp.amount, settings.currency)}
                    </p>
                    {exp.type === 'shared' && (
                      <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                        Your share: {formatShortCurrency(actual, settings.currency)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditExpense(exp)}
                      aria-label={`Edit ${exp.description || cat.name}`}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-500 hover:text-[#141414] dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-700/60 transition-colors cursor-pointer"
                    >
                      <PencilLine className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(exp.id)}
                      aria-label={`Delete ${exp.description || cat.name}`}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {expenseToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#141414] dark:text-white">
              Delete this expense?
            </h3>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              This will permanently remove{' '}
              <strong className="text-[#141414] dark:text-white">
                {expenseToDelete.description || 'this expense'}
              </strong>{' '}
              ({formatCurrency(expenseToDelete.amount, settings.currency)}) and recalculate all balances and dashboard charts.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteExpense(expenseToDelete.id);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Delete expense
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
