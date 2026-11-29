import { useCallback, useEffect, useState } from 'react';
import {
  createSampleExpenses,
  DEFAULT_CATEGORIES,
  DEFAULT_SETTINGS,
  INITIAL_PEOPLE,
} from '../data/defaults';
import { AppSettings, Category, Expense, Person, RepaymentRecord } from '../types';
import { roundMoney } from '../utils/finance';

const KEYS = {
  expenses: 'clarity_v1_expenses',
  categories: 'clarity_v1_categories',
  people: 'clarity_v1_people',
  settings: 'clarity_v1_settings',
};

function readStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export function useSpendingStore() {
  const [expenses, setExpenses] = useState<Expense[]>(() =>
    readStorage(KEYS.expenses, createSampleExpenses)
  );
  const [categories, setCategories] = useState<Category[]>(() =>
    readStorage(KEYS.categories, () => DEFAULT_CATEGORIES)
  );
  const [people, setPeople] = useState<Person[]>(() =>
    readStorage(KEYS.people, () => INITIAL_PEOPLE)
  );
  const [settings, setSettings] = useState<AppSettings>(() =>
    readStorage(KEYS.settings, () => DEFAULT_SETTINGS)
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.expenses, JSON.stringify(expenses));
    } catch {
      // Ignore quota errors
    }
  }, [expenses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.categories, JSON.stringify(categories));
    } catch {
      // Ignore quota errors
    }
  }, [categories]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.people, JSON.stringify(people));
    } catch {
      // Ignore quota errors
    }
  }, [people]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings]);

  const addExpense = useCallback(
    (payload: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Expense => {
      const nowIso = new Date().toISOString();
      const newExpense: Expense = {
        ...payload,
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setExpenses((prev) => [newExpense, ...prev]);
      return newExpense;
    },
    []
  );

  const updateExpense = useCallback(
    (id: string, updates: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>) => {
      const nowIso = new Date().toISOString();
      setExpenses((prev) =>
        prev.map((exp) =>
          exp.id === id
            ? {
                ...updates,
                id: exp.id,
                createdAt: exp.createdAt,
                updatedAt: nowIso,
              }
            : exp
        )
      );
    },
    []
  );

  const deleteExpense = useCallback((id: string) => {
    setExpenses((prev) => prev.filter((exp) => exp.id !== id));
  }, []);

  const addRepayment = useCallback(
    (expenseId: string, personId: string, amount: number, date?: string, note?: string) => {
      const cleanAmount = roundMoney(Math.max(0, amount));
      if (cleanAmount <= 0) return;
      const record: RepaymentRecord = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        amount: cleanAmount,
        date: date || new Date().toISOString(),
        note: note?.trim() || undefined,
      };
      const nowIso = new Date().toISOString();
      setExpenses((prev) =>
        prev.map((exp) => {
          if (exp.id !== expenseId) return exp;
          return {
            ...exp,
            updatedAt: nowIso,
            participants: exp.participants.map((part) =>
              part.personId === personId
                ? { ...part, repayments: [...part.repayments, record] }
                : part
            ),
          };
        })
      );
    },
    []
  );

  const deleteRepayment = useCallback(
    (expenseId: string, personId: string, repaymentId: string) => {
      const nowIso = new Date().toISOString();
      setExpenses((prev) =>
        prev.map((exp) => {
          if (exp.id !== expenseId) return exp;
          return {
            ...exp,
            updatedAt: nowIso,
            participants: exp.participants.map((part) =>
              part.personId === personId
                ? {
                    ...part,
                    repayments: part.repayments.filter((r) => r.id !== repaymentId),
                  }
                : part
            ),
          };
        })
      );
    },
    []
  );

  const addPerson = useCallback((name: string): Person | null => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const person: Person = {
      id: `person-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      createdAt: new Date().toISOString(),
    };
    setPeople((prev) => [...prev, person]);
    return person;
  }, []);

  const updatePerson = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setPeople((prev) => prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p)));
  }, []);

  const deletePerson = useCallback((id: string) => {
    setPeople((prev) => prev.filter((p) => p.id !== id));
    // Also remove from participant lists and recalculate myShare cleanly if needed
    setExpenses((prev) =>
      prev.map((exp) => {
        if (exp.type !== 'shared') return exp;
        const hadPerson = exp.participants.some((part) => part.personId === id);
        if (!hadPerson) return exp;
        const remaining = exp.participants.filter((part) => part.personId !== id);
        if (remaining.length === 0) {
          return {
            ...exp,
            type: 'personal',
            includeSelf: true,
            myShare: exp.amount,
            participants: [],
            updatedAt: new Date().toISOString(),
          };
        }
        return {
          ...exp,
          participants: remaining,
          updatedAt: new Date().toISOString(),
        };
      })
    );
  }, []);

  const addCategory = useCallback(
    (payload: Omit<Category, 'id'>): Category => {
      const cat: Category = {
        ...payload,
        id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: payload.name.trim() || 'Untitled',
      };
      setCategories((prev) => [...prev, cat]);
      return cat;
    },
    []
  );

  const updateCategory = useCallback((id: string, updates: Partial<Omit<Category, 'id'>>) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.id === id ? { ...cat, ...updates } : cat))
    );
  }, []);

  const deleteCategory = useCallback((id: string) => {
    setCategories((prev) => {
      if (prev.length <= 1) return prev;
      const remaining = prev.filter((c) => c.id !== id);
      const fallbackId = remaining.find((c) => c.id === 'cat-other')?.id || remaining[0].id;
      setExpenses((exps) =>
        exps.map((e) => (e.categoryId === id ? { ...e, categoryId: fallbackId } : e))
      );
      return remaining;
    });
  }, []);

  const updateSettings = useCallback((updates: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  }, []);

  const resetToSampleData = useCallback(() => {
    setExpenses(createSampleExpenses());
    setCategories(DEFAULT_CATEGORIES);
    setPeople(INITIAL_PEOPLE);
    setSettings((prev) => ({ ...DEFAULT_SETTINGS, theme: prev.theme }));
  }, []);

  const clearAllExpenses = useCallback(() => {
    setExpenses([]);
  }, []);

  return {
    expenses,
    categories,
    people,
    settings,
    addExpense,
    updateExpense,
    deleteExpense,
    addRepayment,
    deleteRepayment,
    addPerson,
    updatePerson,
    deletePerson,
    addCategory,
    updateCategory,
    deleteCategory,
    updateSettings,
    resetToSampleData,
    clearAllExpenses,
  };
}
