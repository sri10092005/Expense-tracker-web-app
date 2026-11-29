import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  Moon,
  PencilLine,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  AVAILABLE_CATEGORY_ICONS,
  CATEGORY_COLOR_SWATCHES,
  CURRENCIES,
} from '../data/defaults';
import { AppSettings, Category, CurrencyCode, Expense, Person } from '../types';
import {
  computeCategoryBreakdown,
  exportToCSV,
  exportToExcel,
  filterExpensesByMonth,
  formatShortCurrency,
} from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';

interface SettingsViewProps {
  expenses: Expense[];
  categories: Category[];
  people: Person[];
  settings: AppSettings;
  onUpdateSettings: (updates: Partial<AppSettings>) => void;
  onAddCategory: (payload: Omit<Category, 'id'>) => Category;
  onUpdateCategory: (id: string, updates: Partial<Omit<Category, 'id'>>) => void;
  onDeleteCategory: (id: string) => void;
  onResetSampleData: () => void;
  onClearAllExpenses: () => void;
}

export function SettingsView({
  expenses,
  categories,
  people,
  settings,
  onUpdateSettings,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onResetSampleData,
  onClearAllExpenses,
}: SettingsViewProps) {
  const [monthlyBudgetInput, setMonthlyBudgetInput] = useState(String(settings.monthlyBudget));
  const [budgetSavedFlash, setBudgetSavedFlash] = useState(false);

  // New Category form state
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('tag');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLOR_SWATCHES[0]);
  const [newCatBudget, setNewCatBudget] = useState('');

  // Editing Category state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatIcon, setEditCatIcon] = useState('tag');
  const [editCatColor, setEditCatColor] = useState('#171717');
  const [editCatBudget, setEditCatBudget] = useState('');

  // Confirmations
  const [confirmAction, setConfirmAction] = useState<'clear' | 'reset' | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const now = new Date();
  const thisMonthExpenses = useMemo(
    () => filterExpensesByMonth(expenses, now.getFullYear(), now.getMonth()),
    [expenses, now.getFullYear(), now.getMonth()]
  );
  const monthBreakdown = useMemo(
    () => computeCategoryBreakdown(thisMonthExpenses, categories),
    [thisMonthExpenses, categories]
  );

  const handleSaveMonthlyBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, parseFloat(monthlyBudgetInput) || 0);
    onUpdateSettings({ monthlyBudget: val });
    setBudgetSavedFlash(true);
    setTimeout(() => setBudgetSavedFlash(false), 1800);
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const budgetVal = parseFloat(newCatBudget);
    onAddCategory({
      name: newCatName.trim(),
      icon: newCatIcon,
      color: newCatColor,
      monthlyBudget: Number.isFinite(budgetVal) && budgetVal > 0 ? budgetVal : undefined,
    });
    setNewCatName('');
    setNewCatBudget('');
    setShowNewCat(false);
  };

  const startEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
    setEditCatIcon(cat.icon);
    setEditCatColor(cat.color);
    setEditCatBudget(cat.monthlyBudget ? String(cat.monthlyBudget) : '');
  };

  const saveEditCategory = () => {
    if (!editingCatId || !editCatName.trim()) return;
    const budgetVal = parseFloat(editCatBudget);
    onUpdateCategory(editingCatId, {
      name: editCatName.trim(),
      icon: editCatIcon,
      color: editCatColor,
      monthlyBudget: Number.isFinite(budgetVal) && budgetVal > 0 ? budgetVal : undefined,
    });
    setEditingCatId(null);
  };

  const handleExportCSV = () => {
    exportToCSV(expenses, categories, people);
    setExportFeedback('CSV exported');
    setTimeout(() => setExportFeedback(null), 2200);
  };

  const handleExportExcel = () => {
    exportToExcel(expenses, categories, people, settings);
    setExportFeedback('Excel workbook exported');
    setTimeout(() => setExportFeedback(null), 2200);
  };

  const currencySymbol = CURRENCIES[settings.currency]?.symbol || '₹';

  return (
    <div className="space-y-7 max-w-4xl">
      <header>
        <p className="text-[11px] font-semibold tracking-[0.14em] text-neutral-500 dark:text-neutral-400 uppercase">
          Budgets, Categories & Backup
        </p>
        <h1 className="mt-1 text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white leading-tight">
          Settings
        </h1>
      </header>

      {/* Preferences: Appearance & Currency */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-bold text-[#141414] dark:text-white">Appearance</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Switch between light and dark theme
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#F2F2F2] dark:bg-neutral-800">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-white text-[#141414] shadow-xs'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                settings.theme === 'dark'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>
        </div>

        <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-bold text-[#141414] dark:text-white">Currency</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Formatting across dashboard and exports
            </p>
          </div>
          <select
            value={settings.currency}
            onChange={(e) => onUpdateSettings({ currency: e.target.value as CurrencyCode })}
            className="h-10 px-3 rounded-xl bg-[#F2F2F2] dark:bg-neutral-800 text-xs font-semibold text-[#141414] dark:text-white outline-none cursor-pointer"
          >
            {Object.values(CURRENCIES).map((cur) => (
              <option key={cur.code} value={cur.code}>
                {cur.symbol} {cur.code} — {cur.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Overall Monthly Budget */}
      <section className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
              Overall monthly budget
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Tracked against your actual personal spending each month
            </p>
          </div>

          <form onSubmit={handleSaveMonthlyBudget} className="flex items-center gap-2">
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-sm font-bold text-neutral-400">
                {currencySymbol}
              </span>
              <input
                type="number"
                min="0"
                step="100"
                value={monthlyBudgetInput}
                onChange={(e) => setMonthlyBudgetInput(e.target.value)}
                className="w-40 h-11 pl-8 pr-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700 text-sm font-bold text-[#141414] dark:text-white tabular-nums outline-none focus:border-[#141414] dark:focus:border-white"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-4 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
            >
              {budgetSavedFlash ? 'Saved' : 'Update'}
            </button>
          </form>
        </div>
      </section>

      {/* Categories & Individual Category Budgets */}
      <section className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
              Categories & category budgets
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Create, rename, customize, or set monthly limits per category
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewCat((v) => !v)}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New category
          </button>
        </div>

        {/* Create New Category Form */}
        {showNewCat && (
          <form
            onSubmit={handleCreateCategory}
            className="p-4 rounded-2xl bg-[#F7F7F7] dark:bg-neutral-800/60 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-500 mb-1">
                  Category name
                </label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. Subscriptions, Fitness"
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-[#141414] dark:text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-neutral-500 mb-1">
                  Monthly budget (optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={newCatBudget}
                  onChange={(e) => setNewCatBudget(e.target.value)}
                  placeholder="e.g. 3000"
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-[#141414] dark:text-white tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-[11px] font-semibold text-neutral-500 mb-1.5">Icon</span>
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_CATEGORY_ICONS.map((ic) => (
                    <button
                      key={ic.id}
                      type="button"
                      onClick={() => setNewCatIcon(ic.id)}
                      title={ic.label}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                        newCatIcon === ic.id
                          ? 'bg-[#141414] dark:bg-white text-white dark:text-[#141414]'
                          : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700'
                      }`}
                    >
                      <CategoryIcon icon={ic.id} className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-neutral-500 mb-1.5">
                  Chart color
                </span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setNewCatColor(swatch)}
                      style={{ backgroundColor: swatch }}
                      aria-label={`Color ${swatch}`}
                      className={`w-7 h-7 rounded-lg cursor-pointer flex items-center justify-center ${
                        newCatColor === swatch ? 'ring-2 ring-offset-2 ring-[#141414] dark:ring-white dark:ring-offset-neutral-900' : ''
                      }`}
                    >
                      {newCatColor === swatch && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewCat(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold cursor-pointer"
              >
                Add category
              </button>
            </div>
          </form>
        )}

        {/* Existing Categories List */}
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {categories.map((cat) => {
            const isEditing = editingCatId === cat.id;
            const spentThisMonth =
              monthBreakdown.find((b) => b.categoryId === cat.id)?.amount || 0;
            const pct =
              cat.monthlyBudget && cat.monthlyBudget > 0
                ? Math.round((spentThisMonth / cat.monthlyBudget) * 100)
                : 0;

            if (isEditing) {
              return (
                <div key={cat.id} className="py-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={editCatName}
                      onChange={(e) => setEditCatName(e.target.value)}
                      className="h-10 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-xs font-semibold text-[#141414] dark:text-white outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={editCatBudget}
                      onChange={(e) => setEditCatBudget(e.target.value)}
                      placeholder="Monthly budget (optional)"
                      className="h-10 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-xs font-semibold text-[#141414] dark:text-white tabular-nums outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {AVAILABLE_CATEGORY_ICONS.slice(0, 10).map((ic) => (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() => setEditCatIcon(ic.id)}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                            editCatIcon === ic.id
                              ? 'bg-[#141414] dark:bg-white text-white dark:text-[#141414]'
                              : 'bg-[#F2F2F2] dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          <CategoryIcon icon={ic.id} className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-neutral-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={saveEditCategory}
                        className="px-3.5 py-1.5 rounded-lg bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={cat.id}
                className="py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#F2F2F2] dark:bg-neutral-800 text-[#141414] dark:text-white flex items-center justify-center shrink-0">
                    <CategoryIcon icon={cat.icon} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-[14px] font-semibold text-[#141414] dark:text-white truncate">
                        {cat.name}
                      </span>
                    </div>
                    <p className="text-[12px] text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5">
                      {cat.monthlyBudget && cat.monthlyBudget > 0 ? (
                        <>
                          {formatShortCurrency(spentThisMonth, settings.currency)} of{' '}
                          {formatShortCurrency(cat.monthlyBudget, settings.currency)} ({pct}%)
                        </>
                      ) : (
                        <>No monthly limit · {formatShortCurrency(spentThisMonth, settings.currency)} this month</>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditCategory(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-500 hover:text-[#141414] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <PencilLine className="w-4 h-4" />
                  </button>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(cat.id)}
                      aria-label={`Delete ${cat.name}`}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Export & Backup */}
      <section className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold text-[#141414] dark:text-white">
              Export & backup
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Download all expenses, category summaries, and people balances
            </p>
          </div>
          {exportFeedback && (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {exportFeedback}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={expenses.length === 0}
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export to CSV
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold text-[#141414] dark:text-white hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export to Excel (.xlsx)
          </button>
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-bold text-[#141414] dark:text-white">Data management</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Restore sample records or clear all expenses to start fresh
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmAction('reset')}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore sample data
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction('clear')}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear all expenses
          </button>
        </div>
      </section>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#141414] dark:text-white">
              {confirmAction === 'clear' ? 'Clear all expenses?' : 'Restore sample data?'}
            </h3>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {confirmAction === 'clear'
                ? 'This will remove all recorded expenses so you can start with a clean ledger. Your people and categories will stay intact.'
                : 'This will replace your current expenses, categories, and people with the default sample dataset.'}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction === 'clear') onClearAllExpenses();
                  else onResetSampleData();
                  setConfirmAction(null);
                }}
                className={`px-4 py-2.5 rounded-xl text-white text-xs font-semibold cursor-pointer ${
                  confirmAction === 'clear'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#141414] dark:bg-white dark:text-[#141414]'
                }`}
              >
                {confirmAction === 'clear' ? 'Clear expenses' : 'Restore sample'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
