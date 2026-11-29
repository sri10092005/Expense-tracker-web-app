import { useMemo, useState } from 'react';
import {
  Check,
  PencilLine,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { AppSettings, Category, Expense, Person } from '../types';
import {
  computePeopleBalances,
  formatCurrency,
  formatRelativeDate,
  formatShortCurrency,
  getParticipantOutstanding,
  getParticipantPaid,
  getParticipantStatus,
  getStatusLabel,
} from '../utils/finance';

interface PeopleViewProps {
  expenses: Expense[];
  categories: Category[];
  people: Person[];
  settings: AppSettings;
  initialSelectedPersonId?: string | null;
  onAddPerson: (name: string) => Person | null;
  onUpdatePerson: (id: string, name: string) => void;
  onDeletePerson: (id: string) => void;
  onAddRepayment: (
    expenseId: string,
    personId: string,
    amount: number,
    date?: string,
    note?: string
  ) => void;
  onDeleteRepayment: (expenseId: string, personId: string, repaymentId: string) => void;
  onEditExpense: (expense: Expense) => void;
}

export function PeopleView({
  expenses,
  categories,
  people,
  settings,
  initialSelectedPersonId,
  onAddPerson,
  onUpdatePerson,
  onDeletePerson,
  onAddRepayment,
  onDeleteRepayment,
  onEditExpense,
}: PeopleViewProps) {
  const [newName, setNewName] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(
    initialSelectedPersonId || people[0]?.id || null
  );
  const [editingName, setEditingName] = useState(false);
  const [editNameDraft, setEditNameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Quick repayment modal/inline state
  const [repayingExpenseId, setRepayingExpenseId] = useState<string | null>(null);
  const [repayAmountStr, setRepayAmountStr] = useState('');
  const [repayDateStr, setRepayDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [repayNote, setRepayNote] = useState('');

  const balances = useMemo(() => computePeopleBalances(expenses, people), [expenses, people]);

  const totals = useMemo(() => {
    return balances.reduce(
      (acc, b) => ({
        owed: acc.owed + b.totalOwed,
        repaid: acc.repaid + b.totalRepaid,
        outstanding: acc.outstanding + b.outstanding,
      }),
      { owed: 0, repaid: 0, outstanding: 0 }
    );
  }, [balances]);

  const activeSummary = useMemo(() => {
    if (!selectedPersonId) return null;
    return balances.find((b) => b.person.id === selectedPersonId) || null;
  }, [balances, selectedPersonId]);

  const personSharedExpenses = useMemo(() => {
    if (!activeSummary) return [];
    return expenses
      .filter(
        (exp) =>
          exp.type === 'shared' &&
          exp.participants.some((p) => p.personId === activeSummary.person.id)
      )
      .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
  }, [expenses, activeSummary]);

  const timeline = useMemo(() => {
    if (!activeSummary) return [];
    const items: Array<{
      id: string;
      kind: 'expense' | 'repayment';
      date: string;
      title: string;
      subtitle: string;
      amount: number;
      expenseId: string;
      repaymentId?: string;
    }> = [];

    for (const exp of personSharedExpenses) {
      const part = exp.participants.find((p) => p.personId === activeSummary.person.id);
      if (!part) continue;
      const cat = categories.find((c) => c.id === exp.categoryId)?.name || 'Other';
      items.push({
        id: `exp-${exp.id}`,
        kind: 'expense',
        date: exp.dateTime,
        title: exp.description || cat,
        subtitle: `Shared expense (${cat}) · Total bill ${formatShortCurrency(exp.amount, settings.currency)}`,
        amount: part.shareAmount,
        expenseId: exp.id,
      });

      for (const rep of part.repayments) {
        items.push({
          id: `rep-${rep.id}`,
          kind: 'repayment',
          date: rep.date,
          title: `Repayment for ${exp.description || cat}`,
          subtitle: rep.note || 'Reimbursement received',
          amount: rep.amount,
          expenseId: exp.id,
          repaymentId: rep.id,
        });
      }
    }

    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [personSharedExpenses, activeSummary, categories, settings.currency]);

  const handleAddPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const created = onAddPerson(newName);
    if (created) {
      setNewName('');
      setSelectedPersonId(created.id);
    }
  };

  const handleSaveName = () => {
    if (!activeSummary) return;
    onUpdatePerson(activeSummary.person.id, editNameDraft);
    setEditingName(false);
  };

  const handleRecordRepayment = (expenseId: string) => {
    if (!activeSummary) return;
    const amt = parseFloat(repayAmountStr);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const isoDate = repayDateStr
      ? new Date(`${repayDateStr}T12:00:00`).toISOString()
      : new Date().toISOString();
    onAddRepayment(expenseId, activeSummary.person.id, amt, isoDate, repayNote);
    setRepayingExpenseId(null);
    setRepayAmountStr('');
    setRepayNote('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-neutral-500 dark:text-neutral-400 uppercase">
            Shared Splits & Reimbursements
          </p>
          <h1 className="mt-1 text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] text-[#141414] dark:text-white leading-tight">
            People
          </h1>
        </div>

        {/* Add Person Form */}
        <form onSubmit={handleAddPerson} className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Add friend by name..."
            className="flex-1 sm:w-56 h-11 px-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-sm text-[#141414] dark:text-white placeholder:text-neutral-400 outline-none focus:border-[#141414] dark:focus:border-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-11 px-4 rounded-2xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Add
          </button>
        </form>
      </header>

      {/* Overall People Summary */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-4 sm:p-5">
          <p className="text-[11.5px] font-medium text-neutral-500 dark:text-neutral-400">
            Total owed to you
          </p>
          <p className="mt-1.5 text-[18px] sm:text-[22px] font-bold text-[#141414] dark:text-white tabular-nums">
            {formatShortCurrency(totals.owed, settings.currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-4 sm:p-5">
          <p className="text-[11.5px] font-medium text-neutral-500 dark:text-neutral-400">
            Total repaid
          </p>
          <p className="mt-1.5 text-[18px] sm:text-[22px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatShortCurrency(totals.repaid, settings.currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141414] dark:bg-[#17171A] text-white border border-neutral-900/10 dark:border-neutral-800 p-4 sm:p-5">
          <p className="text-[11.5px] font-medium text-neutral-400">Outstanding</p>
          <p className="mt-1.5 text-[18px] sm:text-[22px] font-bold tabular-nums">
            {formatShortCurrency(totals.outstanding, settings.currency)}
          </p>
        </div>
      </section>

      {/* Two-Column Directory + Detail Panel */}
      {people.length === 0 ? (
        <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-dashed border-neutral-200 dark:border-neutral-800 p-12 text-center">
          <p className="text-sm font-semibold text-[#141414] dark:text-white">No people added yet</p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Add friends above to split shared expenses and track reimbursements.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: People List */}
          <div className="lg:col-span-5 rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800/80 overflow-hidden">
            {balances.map((item) => {
              const selected = activeSummary?.person.id === item.person.id;
              return (
                <button
                  key={item.person.id}
                  type="button"
                  onClick={() => {
                    setSelectedPersonId(item.person.id);
                    setEditingName(false);
                    setRepayingExpenseId(null);
                  }}
                  className={`w-full p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#F3F3F3] dark:bg-neutral-800/80'
                      : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#141414] dark:bg-white text-white dark:text-[#141414]'
                          : 'bg-[#F0F0F0] dark:bg-neutral-800 text-[#141414] dark:text-white'
                      }`}
                    >
                      {item.person.name
                        .split(' ')
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-semibold text-[#141414] dark:text-white truncate">
                        {item.person.name}
                      </p>
                      <p className="text-[12px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {item.sharedCount} shared · Repaid{' '}
                        {formatShortCurrency(item.totalRepaid, settings.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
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
                      {item.outstanding > 0 ? 'Owes you' : 'All paid'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Person Detail & Transaction History */}
          <div className="lg:col-span-7">
            {!activeSummary ? (
              <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-10 text-center text-sm text-neutral-500">
                Select a person to view their shared expenses and repayment history.
              </div>
            ) : (
              <div className="rounded-[24px] bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-5 sm:p-6 space-y-6">
                {/* Person Header with Edit & Delete */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-12 h-12 rounded-2xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-sm font-bold flex items-center justify-center shrink-0">
                      {activeSummary.person.name
                        .split(' ')
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>

                    {editingName ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          value={editNameDraft}
                          onChange={(e) => setEditNameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveName();
                            if (e.key === 'Escape') setEditingName(false);
                          }}
                          className="h-9 px-3 rounded-xl bg-[#F5F5F5] dark:bg-neutral-800 text-sm font-semibold text-[#141414] dark:text-white outline-none border border-neutral-300 dark:border-neutral-700"
                        />
                        <button
                          type="button"
                          onClick={handleSaveName}
                          aria-label="Save name"
                          className="w-9 h-9 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] flex items-center justify-center cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingName(false)}
                          aria-label="Cancel edit"
                          className="w-9 h-9 rounded-xl bg-[#F2F2F2] dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <h2 className="text-[20px] font-bold text-[#141414] dark:text-white truncate">
                          {activeSummary.person.name}
                        </h2>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {activeSummary.sharedCount}{' '}
                          {activeSummary.sharedCount === 1 ? 'shared expense' : 'shared expenses'}
                        </p>
                      </div>
                    )}
                  </div>

                  {!editingName && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditNameDraft(activeSummary.person.name);
                          setEditingName(true);
                        }}
                        aria-label="Edit person name"
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-500 hover:text-[#141414] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <PencilLine className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeSummary.person.id)}
                        aria-label="Delete person"
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Per-Person Balance Metrics */}
                <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-[#F7F7F7] dark:bg-neutral-800/60">
                  <div>
                    <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      Their total share
                    </p>
                    <p className="mt-1 text-[16px] font-bold text-[#141414] dark:text-white tabular-nums">
                      {formatShortCurrency(activeSummary.totalOwed, settings.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      Repaid
                    </p>
                    <p className="mt-1 text-[16px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatShortCurrency(activeSummary.totalRepaid, settings.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      Outstanding
                    </p>
                    <p className="mt-1 text-[16px] font-bold text-[#141414] dark:text-white tabular-nums">
                      {formatShortCurrency(activeSummary.outstanding, settings.currency)}
                    </p>
                  </div>
                </div>

                {/* Shared Expenses With Quick Repayment */}
                <div className="space-y-3">
                  <h3 className="text-[14px] font-bold text-[#141414] dark:text-white">
                    Shared expenses
                  </h3>
                  {personSharedExpenses.length === 0 ? (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      No shared expenses with {activeSummary.person.name} yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200/70 dark:border-neutral-800 rounded-2xl overflow-hidden">
                      {personSharedExpenses.map((exp) => {
                        const part = exp.participants.find(
                          (p) => p.personId === activeSummary.person.id
                        )!;
                        const paid = getParticipantPaid(part);
                        const remaining = getParticipantOutstanding(part);
                        const status = getParticipantStatus(part);
                        const catName =
                          categories.find((c) => c.id === exp.categoryId)?.name || 'Other';

                        return (
                          <div key={exp.id} className="p-4 space-y-2.5">
                            <div className="flex items-start justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => onEditExpense(exp)}
                                className="text-left min-w-0 cursor-pointer group"
                              >
                                <p className="text-[14px] font-semibold text-[#141414] dark:text-white group-hover:underline truncate">
                                  {exp.description || catName}
                                </p>
                                <p className="text-[12px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                                  {formatRelativeDate(exp.dateTime)} · {catName} ·{' '}
                                  <span
                                    className={
                                      status === 'paid_in_full'
                                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                        : status === 'partially_paid'
                                        ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                        : 'text-rose-600 dark:text-rose-400 font-semibold'
                                    }
                                  >
                                    {getStatusLabel(status)}
                                  </span>
                                </p>
                              </button>

                              <div className="text-right shrink-0 tabular-nums">
                                <p className="text-[14px] font-bold text-[#141414] dark:text-white">
                                  {formatCurrency(part.shareAmount, settings.currency)}
                                </p>
                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {remaining > 0
                                    ? `${formatShortCurrency(remaining, settings.currency)} left`
                                    : `Repaid ${formatShortCurrency(paid, settings.currency)}`}
                                </p>
                              </div>
                            </div>

                            {remaining > 0 && (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (repayingExpenseId === exp.id) {
                                      setRepayingExpenseId(null);
                                    } else {
                                      setRepayingExpenseId(exp.id);
                                      setRepayAmountStr(String(remaining));
                                      setRepayDateStr(new Date().toISOString().slice(0, 10));
                                      setRepayNote('');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F2F2F2] dark:bg-neutral-800 text-[11.5px] font-semibold text-[#141414] dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  Record repayment
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAddRepayment(
                                      exp.id,
                                      activeSummary.person.id,
                                      remaining,
                                      new Date().toISOString(),
                                      'Paid back in full'
                                    )
                                  }
                                  className="text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  Mark paid in full
                                </button>
                              </div>
                            )}

                            {repayingExpenseId === exp.id && (
                              <div className="p-3 rounded-xl bg-[#F6F6F6] dark:bg-neutral-800/70 space-y-2">
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={repayAmountStr}
                                    onChange={(e) => setRepayAmountStr(e.target.value)}
                                    placeholder="Amount"
                                    className="h-9 px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-[#141414] dark:text-white tabular-nums outline-none"
                                  />
                                  <input
                                    type="date"
                                    value={repayDateStr}
                                    onChange={(e) => setRepayDateStr(e.target.value)}
                                    className="h-9 px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs text-[#141414] dark:text-white outline-none"
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    value={repayNote}
                                    onChange={(e) => setRepayNote(e.target.value)}
                                    placeholder="Note (e.g. UPI transfer, cash)"
                                    className="flex-1 h-9 px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs text-[#141414] dark:text-white outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRecordRepayment(exp.id)}
                                    className="px-3.5 h-9 rounded-lg bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Full Transaction & Repayment Timeline */}
                {timeline.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-[14px] font-bold text-[#141414] dark:text-white">
                      Transaction history
                    </h3>
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {timeline.map((item) => (
                        <div
                          key={item.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#141414] dark:text-white truncate">
                              {item.title}
                            </p>
                            <p className="text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                              {formatRelativeDate(item.date)} · {item.subtitle}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-bold tabular-nums ${
                                item.kind === 'repayment'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-[#141414] dark:text-white'
                              }`}
                            >
                              {item.kind === 'repayment' ? '+' : ''}
                              {formatShortCurrency(item.amount, settings.currency)}
                            </span>
                            {item.kind === 'repayment' && item.repaymentId && (
                              <button
                                type="button"
                                onClick={() =>
                                  onDeleteRepayment(
                                    item.expenseId,
                                    activeSummary.person.id,
                                    item.repaymentId!
                                  )
                                }
                                aria-label="Delete repayment record"
                                className="text-neutral-400 hover:text-rose-600 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Delete Person Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#141414] dark:text-white">Remove person?</h3>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Deleting{' '}
              <strong className="text-[#141414] dark:text-white">
                {people.find((p) => p.id === confirmDeleteId)?.name}
              </strong>{' '}
              will remove them from your directory and unlink their splits from shared expenses.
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
                  const idToDel = confirmDeleteId;
                  onDeletePerson(idToDel);
                  setConfirmDeleteId(null);
                  if (selectedPersonId === idToDel) {
                    const next = people.find((p) => p.id !== idToDel);
                    setSelectedPersonId(next?.id || null);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
