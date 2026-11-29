export type ExpenseType = 'personal' | 'shared';
export type SplitMode = 'equal' | 'manual';
export type ReimbursementStatus = 'yet_to_pay' | 'partially_paid' | 'paid_in_full';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'AUD';
export type NavTab = 'home' | 'dashboard' | 'expenses' | 'people' | 'settings';
export type DateRangePreset = 'today' | 'week' | 'month' | 'year' | 'custom';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  monthlyBudget?: number;
}

export interface Person {
  id: string;
  name: string;
  createdAt: string;
}

export interface RepaymentRecord {
  id: string;
  amount: number;
  date: string; // ISO string
  note?: string;
}

export interface ParticipantSplit {
  personId: string;
  shareAmount: number;
  repayments: RepaymentRecord[];
}

export interface Expense {
  id: string;
  amount: number; // Total amount actually paid out of pocket
  categoryId: string;
  description: string;
  location: string;
  dateTime: string; // ISO date-time string
  type: ExpenseType;
  includeSelf: boolean; // Relevant when type === 'shared'
  myShare: number; // For personal: equals amount; for shared: user's allocated share
  splitMode: SplitMode;
  participants: ParticipantSplit[]; // Other people involved in shared expense
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  currency: CurrencyCode;
  monthlyBudget: number;
  theme: 'light' | 'dark';
}

export interface DashboardMetrics {
  totalPaid: number;
  actualSpending: number;
  sharedForOthers: number;
  totalReimbursed: number;
  outstandingOwed: number;
  netCashOutflow: number;
  expenseCount: number;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  percentage: number;
  count: number;
  monthlyBudget?: number;
}

export interface PersonBalanceSummary {
  person: Person;
  totalSharedExpenseVolume: number;
  totalOwed: number;
  totalRepaid: number;
  outstanding: number;
  sharedCount: number;
}

export interface SpendingInsight {
  id: string;
  type: 'info' | 'warning' | 'positive';
  headline: string;
  detail: string;
}
