import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CURRENCIES } from '../data/defaults';
import {
  AppSettings,
  Category,
  Expense,
  ExpenseType,
  ParticipantSplit,
  Person,
  RepaymentRecord,
  SplitMode,
} from '../types';
import {
  formatCurrency,
  formatShortCurrency,
  getParticipantOutstanding,
  getParticipantPaid,
  getParticipantStatus,
  getStatusLabel,
  roundMoney,
  toLocalDateTimeInput,
} from '../utils/finance';
import { CategoryIcon } from './CategoryIcon';

interface ExpenseFormModalProps {
  isOpen: boolean;
  initialQuickMode?: boolean;
  editingExpense: Expense | null;
  categories: Category[];
  people: Person[];
  settings: AppSettings;
  onClose: () => void;
  onSave: (payload: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>, editingId?: string) => void;
  onDelete?: (id: string) => void;
  onAddPerson: (name: string) => Person | null;
  onAddCategory: (payload: Omit<Category, 'id'>) => Category;
}

export function ExpenseFormModal({
  isOpen,
  initialQuickMode = false,
  editingExpense,
  categories,
  people,
  settings,
  onClose,
  onSave,
  onDelete,
  onAddPerson,
  onAddCategory,
}: ExpenseFormModalProps) {
  const isEditing = Boolean(editingExpense);
  const currencySymbol = CURRENCIES[settings.currency]?.symbol || '₹';

  const [quickMode, setQuickMode] = useState(initialQuickMode && !isEditing);
  const [amountStr, setAmountStr] = useState('');
  const [type, setType] = useState<ExpenseType>('personal');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-food');
  const [dateTimeStr, setDateTimeStr] = useState(toLocalDateTimeInput(new Date().toISOString()));
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');

  // Shared fields
  const [includeSelf, setIncludeSelf] = useState(true);
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>([]);
  const [manualMyShareStr, setManualMyShareStr] = useState('');
  const [manualShares, setManualShares] = useState<Record<string, string>>({});
  const [repaymentsByPerson, setRepaymentsByPerson] = useState<Record<string, RepaymentRecord[]>>({});

  // Inline creation helpers
  const [newPersonName, setNewPersonName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Inline repayment adder per participant
  const [repayOpenFor, setRepayOpenFor] = useState<string | null>(null);
  const [repayAmountStr, setRepayAmountStr] = useState('');
  const [repayDateStr, setRepayDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [repayNote, setRepayNote] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Sync form state whenever opened or editingExpense changes
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setConfirmDelete(false);
    setRepayOpenFor(null);
    setShowNewCat(false);
    setNewCatName('');
    setNewPersonName('');

    if (editingExpense) {
      setQuickMode(false);
      setAmountStr(String(editingExpense.amount));
      setType(editingExpense.type);
      setCategoryId(editingExpense.categoryId);
      setDateTimeStr(toLocalDateTimeInput(editingExpense.dateTime));
      setDescription(editingExpense.description);
      setLocation(editingExpense.location);
      setIncludeSelf(editingExpense.includeSelf);
      setSplitMode(editingExpense.splitMode);
      setSelectedPersonIds(editingExpense.participants.map((p) => p.personId));
      setManualMyShareStr(String(editingExpense.myShare));
      const mShares: Record<string, string> = {};
      const mRepays: Record<string, RepaymentRecord[]> = {};
      for (const p of editingExpense.participants) {
        mShares[p.personId] = String(p.shareAmount);
        mRepays[p.personId] = [...p.repayments];
      }
      setManualShares(mShares);
      setRepaymentsByPerson(mRepays);
    } else {
      setQuickMode(initialQuickMode);
      setAmountStr('');
      setType('personal');
      setCategoryId(categories[0]?.id || 'cat-food');
      setDateTimeStr(toLocalDateTimeInput(new Date().toISOString()));
      setDescription('');
      setLocation('');
      setIncludeSelf(true);
      setSplitMode('equal');
      setSelectedPersonIds([]);
      setManualMyShareStr('');
      setManualShares({});
      setRepaymentsByPerson({});
    }
  }, [isOpen, editingExpense, initialQuickMode]);

  const numericAmount = useMemo(() => {
    const n = parseFloat(amountStr);
    return Number.isFinite(n) && n > 0 ? roundMoney(n) : 0;
  }, [amountStr]);

  // Compute live split preview
  const computedSplits = useMemo(() => {
    if (type === 'personal' || selectedPersonIds.length === 0) {
      return {
        myShare: numericAmount,
        participantSplits: [] as ParticipantSplit[],
        sumMatches: true,
        diff: 0,
      };
    }

    if (splitMode === 'equal') {
      const headcount = selectedPersonIds.length + (includeSelf ? 1 : 0);
      const baseShare = headcount > 0 ? roundMoney(numericAmount / headcount) : 0;
      // Assign any 0.01 rounding remainder cleanly
      const othersTotal = roundMoney(baseShare * selectedPersonIds.length);
      const myShare = includeSelf ? roundMoney(Math.max(0, numericAmount - othersTotal)) : 0;
      const participantSplits: ParticipantSplit[] = selectedPersonIds.map((pid, idx) => {
        let share = baseShare;
        if (!includeSelf && idx === 0 && selectedPersonIds.length > 0) {
          share = roundMoney(numericAmount - baseShare * (selectedPersonIds.length - 1));
        }
        return {
          personId: pid,
          shareAmount: share,
          repayments: repaymentsByPerson[pid] || [],
        };
      });
      return { myShare, participantSplits, sumMatches: true, diff: 0 };
    }

    // Manual split
    const myShare = includeSelf ? roundMoney(Math.max(0, parseFloat(manualMyShareStr) || 0)) : 0;
    const participantSplits: ParticipantSplit[] = selectedPersonIds.map((pid) => ({
      personId: pid,
      shareAmount: roundMoney(Math.max(0, parseFloat(manualShares[pid] || '0') || 0)),
      repayments: repaymentsByPerson[pid] || [],
    }));
    const allocated = roundMoney(
      myShare + participantSplits.reduce((s, p) => s + p.shareAmount, 0)
    );
    const diff = roundMoney(numericAmount - allocated);
    return {
      myShare,
      participantSplits,
      sumMatches: Math.abs(diff) <= 0.02,
      diff,
    };
  }, [
    type,
    numericAmount,
    splitMode,
    includeSelf,
    selectedPersonIds,
    manualMyShareStr,
    manualShares,
    repaymentsByPerson,
  ]);

  if (!isOpen) return null;

  const togglePerson = (personId: string) => {
    setSelectedPersonIds((prev) =>
      prev.includes(personId) ? prev.filter((id) => id !== personId) : [...prev, personId]
    );
  };

  const handleSwitchSplitMode = (mode: SplitMode) => {
    if (mode === 'manual' && splitMode === 'equal') {
      // Pre-fill manual inputs from current equal split
      setManualMyShareStr(includeSelf ? String(computedSplits.myShare) : '0');
      const next: Record<string, string> = {};
      for (const part of computedSplits.participantSplits) {
        next[part.personId] = String(part.shareAmount);
      }
      setManualShares(next);
    }
    setSplitMode(mode);
  };

  const handleAutoBalanceManual = () => {
    if (selectedPersonIds.length === 0 || numericAmount <= 0) return;
    if (includeSelf) {
      const othersSum = selectedPersonIds.reduce(
        (s, pid) => s + (parseFloat(manualShares[pid] || '0') || 0),
        0
      );
      const rem = roundMoney(Math.max(0, numericAmount - othersSum));
      setManualMyShareStr(String(rem));
    } else {
      const lastId = selectedPersonIds[selectedPersonIds.length - 1];
      const prevSum = selectedPersonIds
        .slice(0, -1)
        .reduce((s, pid) => s + (parseFloat(manualShares[pid] || '0') || 0), 0);
      const rem = roundMoney(Math.max(0, numericAmount - prevSum));
      setManualShares((prev) => ({ ...prev, [lastId]: String(rem) }));
    }
  };

  const handleInlineAddPerson = () => {
    const created = onAddPerson(newPersonName);
    if (created) {
      setSelectedPersonIds((prev) => [...prev, created.id]);
      setNewPersonName('');
    }
  };

  const handleInlineAddCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const created = onAddCategory({
      name: trimmed,
      icon: 'tag',
      color: '#525252',
    });
    setCategoryId(created.id);
    setNewCatName('');
    setShowNewCat(false);
  };

  const handleAddRepaymentRecord = (personId: string) => {
    const amt = roundMoney(parseFloat(repayAmountStr) || 0);
    if (amt <= 0) return;
    const rec: RepaymentRecord = {
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      amount: amt,
      date: repayDateStr ? new Date(`${repayDateStr}T12:00:00`).toISOString() : new Date().toISOString(),
      note: repayNote.trim() || undefined,
    };
    setRepaymentsByPerson((prev) => ({
      ...prev,
      [personId]: [...(prev[personId] || []), rec],
    }));
    setRepayAmountStr('');
    setRepayNote('');
    setRepayOpenFor(null);
  };

  const handleMarkPaidFull = (part: ParticipantSplit) => {
    const remaining = getParticipantOutstanding(part);
    if (remaining <= 0) return;
    const rec: RepaymentRecord = {
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      amount: remaining,
      date: new Date().toISOString(),
      note: 'Paid back in full',
    };
    setRepaymentsByPerson((prev) => ({
      ...prev,
      [part.personId]: [...(prev[part.personId] || []), rec],
    }));
  };

  const handleRemoveRepayment = (personId: string, repaymentId: string) => {
    setRepaymentsByPerson((prev) => ({
      ...prev,
      [personId]: (prev[personId] || []).filter((r) => r.id !== repaymentId),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (numericAmount <= 0) {
      setErrorMsg('Please enter an amount greater than zero.');
      return;
    }

    if (!quickMode && type === 'shared') {
      if (selectedPersonIds.length === 0) {
        setErrorMsg('Select at least one person for a shared expense.');
        return;
      }
      if (splitMode === 'manual' && !computedSplits.sumMatches) {
        setErrorMsg(
          `Split amounts must equal ${formatCurrency(numericAmount, settings.currency)} (difference: ${formatCurrency(Math.abs(computedSplits.diff), settings.currency)}).`
        );
        return;
      }
    }

    const parsedDate = dateTimeStr ? new Date(dateTimeStr) : new Date();
    const isoDate = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const effectiveType: ExpenseType = quickMode ? 'personal' : type;

    onSave(
      {
        amount: numericAmount,
        categoryId,
        description: description.trim(),
        location: quickMode ? '' : location.trim(),
        dateTime: isoDate,
        type: effectiveType,
        includeSelf: effectiveType === 'personal' ? true : includeSelf,
        myShare: effectiveType === 'personal' ? numericAmount : computedSplits.myShare,
        splitMode: effectiveType === 'personal' ? 'equal' : splitMode,
        participants: effectiveType === 'personal' ? [] : computedSplits.participantSplits,
      },
      editingExpense?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#141416] border-t sm:border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-neutral-100 dark:border-neutral-800/80 shrink-0">
          <div className="flex items-center gap-3">
            <h2 className="text-[18px] font-bold text-[#141414] dark:text-white">
              {isEditing ? 'Edit expense' : quickMode ? 'Quick add' : 'Add expense'}
            </h2>
            {!isEditing && (
              <button
                type="button"
                onClick={() => setQuickMode((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  quickMode
                    ? 'bg-[#141414] dark:bg-white text-white dark:text-[#141414]'
                    : 'bg-[#F2F2F2] dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                <Zap className="w-3 h-3" />
                {quickMode ? 'Full form' : 'Quick add'}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-[#F3F3F3] dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center justify-center hover:text-[#141414] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Amount Input — Big, crisp, fast */}
          <div>
            <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-2">
              Amount paid
            </label>
            <div className="relative flex items-center rounded-2xl bg-[#F6F6F6] dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 focus-within:border-[#141414] dark:focus-within:border-white px-4 h-16 transition-colors">
              <span className="text-2xl font-bold text-neutral-400 mr-2 select-none">
                {currencySymbol}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                autoFocus
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full bg-transparent text-3xl font-bold text-[#141414] dark:text-white placeholder:text-neutral-300 dark:placeholder:text-neutral-700 outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Quick Add Mode vs Full Mode */}
          {!quickMode && (
            <div>
              <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-2">
                Who was this expense for?
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F2F2F2] dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setType('personal')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    type === 'personal'
                      ? 'bg-white dark:bg-neutral-800 text-[#141414] dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  Just me (Personal)
                </button>
                <button
                  type="button"
                  onClick={() => setType('shared')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    type === 'shared'
                      ? 'bg-white dark:bg-neutral-800 text-[#141414] dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Shared with others
                </button>
              </div>
            </div>
          )}

          {/* Category Picker */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Category
              </label>
              <button
                type="button"
                onClick={() => setShowNewCat((v) => !v)}
                className="text-xs font-semibold text-[#141414] dark:text-white hover:underline cursor-pointer"
              >
                {showNewCat ? 'Cancel' : '+ New category'}
              </button>
            </div>

            {showNewCat && (
              <div className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category name (e.g. Gym, Pets)"
                  className="flex-1 h-10 px-3 rounded-xl bg-[#F6F6F6] dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs text-[#141414] dark:text-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleInlineAddCategory}
                  className="px-3.5 h-10 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {categories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border text-center transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#141414] dark:bg-white text-white dark:text-[#141414] border-transparent'
                        : 'bg-[#F8F8F8] dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200/70 dark:border-neutral-800 hover:border-neutral-400'
                    }`}
                  >
                    <CategoryIcon icon={cat.icon} className="w-4 h-4" />
                    <span className="text-[11px] font-semibold truncate w-full">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description (shown in both quick and full mode, optional) */}
          <div>
            <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
              Description <span className="font-normal text-neutral-400">(optional)</span>
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What was this for?"
              className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F6] dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-sm text-[#141414] dark:text-white placeholder:text-neutral-400 focus:border-[#141414] dark:focus:border-white outline-none"
            />
          </div>

          {!quickMode && (
            <>
              {/* Date & Time + Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                    Date & time
                  </label>
                  <input
                    type="datetime-local"
                    value={dateTimeStr}
                    onChange={(e) => setDateTimeStr(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F6] dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-sm text-[#141414] dark:text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                    Location <span className="font-normal text-neutral-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Store, restaurant, city..."
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F6] dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-sm text-[#141414] dark:text-white placeholder:text-neutral-400 outline-none"
                  />
                </div>
              </div>

              {/* Shared Expense Controls */}
              {type === 'shared' && (
                <div className="space-y-4 pt-2 border-t border-neutral-200/70 dark:border-neutral-800">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#141414] dark:text-white">
                      People & Split
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-neutral-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={includeSelf}
                        onChange={(e) => setIncludeSelf(e.target.checked)}
                        className="w-4 h-4 accent-[#141414] dark:accent-white rounded cursor-pointer"
                      />
                      Include myself in split
                    </label>
                  </div>

                  {/* Select People */}
                  <div>
                    <div className="flex flex-wrap gap-2">
                      {people.map((person) => {
                        const active = selectedPersonIds.includes(person.id);
                        return (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => togglePerson(person.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#141414] dark:bg-white text-white dark:text-[#141414] border-transparent'
                                : 'bg-[#F6F6F6] dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                            {person.name}
                          </button>
                        );
                      })}
                    </div>

                    {/* Inline Add New Person */}
                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={newPersonName}
                        onChange={(e) => setNewPersonName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleInlineAddPerson();
                          }
                        }}
                        placeholder="Add a new friend by name..."
                        className="flex-1 h-10 px-3 rounded-xl bg-[#F6F6F6] dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 text-xs text-[#141414] dark:text-white placeholder:text-neutral-400 outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleInlineAddPerson}
                        className="inline-flex items-center gap-1 px-3.5 h-10 rounded-xl bg-[#EFEFEF] dark:bg-neutral-800 text-xs font-semibold text-[#141414] dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Equal vs Manual Split Toggle */}
                  {selectedPersonIds.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex p-1 rounded-xl bg-[#F2F2F2] dark:bg-neutral-900">
                          <button
                            type="button"
                            onClick={() => handleSwitchSplitMode('equal')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              splitMode === 'equal'
                                ? 'bg-white dark:bg-neutral-800 text-[#141414] dark:text-white shadow-xs'
                                : 'text-neutral-500'
                            }`}
                          >
                            Equal split
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSwitchSplitMode('manual')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              splitMode === 'manual'
                                ? 'bg-white dark:bg-neutral-800 text-[#141414] dark:text-white shadow-xs'
                                : 'text-neutral-500'
                            }`}
                          >
                            Manual split
                          </button>
                        </div>

                        {splitMode === 'manual' && !computedSplits.sumMatches && (
                          <button
                            type="button"
                            onClick={handleAutoBalanceManual}
                            className="text-xs font-semibold text-[#141414] dark:text-white underline underline-offset-4 cursor-pointer"
                          >
                            Auto-balance
                          </button>
                        )}
                      </div>

                      {/* Split Allocation Rows + Reimbursement Tracking */}
                      <div className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 overflow-hidden">
                        {/* Self row */}
                        <div className="p-3.5 flex items-center justify-between gap-3 bg-[#FAFAFA] dark:bg-neutral-900/60">
                          <div>
                            <p className="text-xs font-semibold text-[#141414] dark:text-white">
                              You (Your actual share)
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              {includeSelf
                                ? 'Counted in your personal spending'
                                : 'Excluded — paid purely on behalf of others'}
                            </p>
                          </div>
                          {splitMode === 'manual' && includeSelf ? (
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={manualMyShareStr}
                              onChange={(e) => setManualMyShareStr(e.target.value)}
                              className="w-28 h-9 px-2.5 text-right rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-[#141414] dark:text-white tabular-nums outline-none"
                            />
                          ) : (
                            <span className="text-sm font-bold text-[#141414] dark:text-white tabular-nums">
                              {formatCurrency(computedSplits.myShare, settings.currency)}
                            </span>
                          )}
                        </div>

                        {/* Other participants */}
                        {computedSplits.participantSplits.map((part) => {
                          const person = people.find((p) => p.id === part.personId);
                          const paid = getParticipantPaid(part);
                          const remaining = getParticipantOutstanding(part);
                          const status = getParticipantStatus(part);

                          return (
                            <div key={part.personId} className="p-3.5 space-y-2.5">
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#141414] dark:text-white truncate">
                                    {person?.name || 'Friend'}
                                  </p>
                                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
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
                                    {paid > 0 && (
                                      <>
                                        {' '}
                                        · Repaid {formatShortCurrency(paid, settings.currency)}
                                      </>
                                    )}
                                    {remaining > 0 && paid > 0 && (
                                      <> · Left {formatShortCurrency(remaining, settings.currency)}</>
                                    )}
                                  </p>
                                </div>

                                {splitMode === 'manual' ? (
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={manualShares[part.personId] ?? ''}
                                    onChange={(e) =>
                                      setManualShares((prev) => ({
                                        ...prev,
                                        [part.personId]: e.target.value,
                                      }))
                                    }
                                    placeholder="0.00"
                                    className="w-28 h-9 px-2.5 text-right rounded-lg bg-[#F6F6F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-[#141414] dark:text-white tabular-nums outline-none"
                                  />
                                ) : (
                                  <span className="text-sm font-bold text-[#141414] dark:text-white tabular-nums">
                                    {formatCurrency(part.shareAmount, settings.currency)}
                                  </span>
                                )}
                              </div>

                              {/* Existing Repayments List */}
                              {part.repayments.length > 0 && (
                                <div className="space-y-1 pl-3 border-l border-neutral-200 dark:border-neutral-700">
                                  {part.repayments.map((rep) => (
                                    <div
                                      key={rep.id}
                                      className="flex items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-300"
                                    >
                                      <span className="truncate tabular-nums">
                                        +{formatShortCurrency(rep.amount, settings.currency)} on{' '}
                                        {new Date(rep.date).toLocaleDateString('en-US', {
                                          day: 'numeric',
                                          month: 'short',
                                        })}
                                        {rep.note ? ` · ${rep.note}` : ''}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveRepayment(part.personId, rep.id)}
                                        aria-label="Remove repayment"
                                        className="text-neutral-400 hover:text-rose-600 cursor-pointer shrink-0"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Record Reimbursement Controls */}
                              {remaining > 0 && (
                                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (repayOpenFor === part.personId) {
                                        setRepayOpenFor(null);
                                      } else {
                                        setRepayOpenFor(part.personId);
                                        setRepayAmountStr(String(remaining));
                                        setRepayDateStr(new Date().toISOString().slice(0, 10));
                                        setRepayNote('');
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#141414] dark:text-white px-2.5 py-1 rounded-lg bg-[#F2F2F2] dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    Record repayment
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMarkPaidFull(part)}
                                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                  >
                                    Mark paid in full
                                  </button>
                                </div>
                              )}

                              {repayOpenFor === part.personId && (
                                <div className="p-3 rounded-xl bg-[#F6F6F6] dark:bg-neutral-900 space-y-2">
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={repayAmountStr}
                                      onChange={(e) => setRepayAmountStr(e.target.value)}
                                      placeholder="Amount"
                                      className="h-9 px-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-[#141414] dark:text-white tabular-nums outline-none"
                                    />
                                    <input
                                      type="date"
                                      value={repayDateStr}
                                      onChange={(e) => setRepayDateStr(e.target.value)}
                                      className="h-9 px-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-[#141414] dark:text-white outline-none"
                                    />
                                  </div>
                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      value={repayNote}
                                      onChange={(e) => setRepayNote(e.target.value)}
                                      placeholder="Note (e.g. UPI, cash)"
                                      className="flex-1 h-9 px-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-[#141414] dark:text-white outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleAddRepaymentRecord(part.personId)}
                                      className="px-3 h-9 rounded-lg bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold cursor-pointer"
                                    >
                                      Add
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Split Validation Warning */}
                      {splitMode === 'manual' && !computedSplits.sumMatches && (
                        <p className="text-xs font-medium text-rose-600 dark:text-rose-400 tabular-nums">
                          {computedSplits.diff > 0
                            ? `${formatCurrency(computedSplits.diff, settings.currency)} left unallocated.`
                            : `Allocated exceeds total by ${formatCurrency(Math.abs(computedSplits.diff), settings.currency)}.`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {errorMsg && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 rounded-xl">
              {errorMsg}
            </p>
          )}
        </form>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#141416]">
          {isEditing && onDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(editingExpense!.id);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-neutral-500 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )
          ) : (
            <span className="text-[11px] text-neutral-400">
              {quickMode ? 'Saves with current time' : 'All totals update live'}
            </span>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2.5 rounded-xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              {isEditing ? 'Save changes' : 'Save expense'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
