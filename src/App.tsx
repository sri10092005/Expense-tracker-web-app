import { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  LayoutGrid,
  Moon,
  Plus,
  SlidersHorizontal,
  Sun,
  Users,
} from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ExpensesView } from './components/ExpensesView';
import { HomeView } from './components/HomeView';
import { PeopleView } from './components/PeopleView';
import { SettingsView } from './components/SettingsView';
import { useSpendingStore } from './hooks/useSpendingStore';
import { Expense, NavTab } from './types';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutGrid }> = [
  { id: 'home', label: 'Home', icon: LayoutGrid },
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'expenses', label: 'Expenses', icon: ArrowLeftRight },
  { id: 'people', label: 'People', icon: Users },
  { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
];

export default function App() {
  const store = useSpendingStore();
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalQuickMode, setModalQuickMode] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [focusedPersonId, setFocusedPersonId] = useState<string | null>(null);

  const openAddExpense = (quickMode = false) => {
    setEditingExpense(null);
    setModalQuickMode(quickMode);
    setModalOpen(true);
  };

  const openEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setModalQuickMode(false);
    setModalOpen(true);
  };

  const handleSaveExpense = (
    payload: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>,
    editingId?: string
  ) => {
    if (editingId) {
      store.updateExpense(editingId, payload);
    } else {
      store.addExpense(payload);
    }
  };

  const handleSelectPersonFromDashboard = (personId: string) => {
    setFocusedPersonId(personId);
    setActiveTab('people');
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0D0D0E] text-[#141414] dark:text-[#F5F5F5] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-[#121214] border-r border-neutral-200/80 dark:border-neutral-800/80 px-4 py-6 justify-between z-30">
        <div className="space-y-7">
          {/* Brand Wordmark */}
          <div className="px-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="text-[20px] font-extrabold tracking-[-0.03em] text-[#141414] dark:text-white cursor-pointer"
            >
              Clarity
            </button>
          </div>

          {/* Primary Sidebar CTA */}
          <button
            type="button"
            onClick={() => openAddExpense(false)}
            className="w-full h-11 rounded-2xl bg-[#141414] dark:bg-white text-white dark:text-[#141414] text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.3} />
            Add Expense
          </button>

          {/* Navigation Links matching Figma soft-tile active state */}
          <nav aria-label="Main navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[13.5px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F0F0F0] dark:bg-neutral-800 text-[#141414] dark:text-white'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-[#141414] dark:hover:text-white hover:bg-neutral-100/70 dark:hover:bg-neutral-800/50'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.8} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Quiet Theme Switcher at Sidebar Footer */}
        <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800/80">
          <button
            type="button"
            onClick={() =>
              store.updateSettings({
                theme: store.settings.theme === 'dark' ? 'light' : 'dark',
              })
            }
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-[#141414] dark:hover:text-white hover:bg-neutral-100/70 dark:hover:bg-neutral-800/50 transition-colors cursor-pointer"
          >
            <span>{store.settings.theme === 'dark' ? 'Dark mode' : 'Light mode'}</span>
            {store.settings.theme === 'dark' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4" />
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main className="flex-1 lg:pl-[248px] pb-24 lg:pb-12">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-8 lg:pt-10">
          {activeTab === 'home' && (
            <HomeView
              expenses={store.expenses}
              categories={store.categories}
              people={store.people}
              settings={store.settings}
              onOpenAddExpense={openAddExpense}
              onEditExpense={openEditExpense}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              expenses={store.expenses}
              categories={store.categories}
              people={store.people}
              settings={store.settings}
              onOpenAddExpense={() => openAddExpense(false)}
              onNavigate={setActiveTab}
              onSelectPerson={handleSelectPersonFromDashboard}
            />
          )}

          {activeTab === 'expenses' && (
            <ExpensesView
              expenses={store.expenses}
              categories={store.categories}
              people={store.people}
              settings={store.settings}
              onOpenAddExpense={() => openAddExpense(false)}
              onEditExpense={openEditExpense}
              onDeleteExpense={store.deleteExpense}
            />
          )}

          {activeTab === 'people' && (
            <PeopleView
              expenses={store.expenses}
              categories={store.categories}
              people={store.people}
              settings={store.settings}
              initialSelectedPersonId={focusedPersonId}
              onAddPerson={store.addPerson}
              onUpdatePerson={store.updatePerson}
              onDeletePerson={store.deletePerson}
              onAddRepayment={store.addRepayment}
              onDeleteRepayment={store.deleteRepayment}
              onEditExpense={openEditExpense}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              expenses={store.expenses}
              categories={store.categories}
              people={store.people}
              settings={store.settings}
              onUpdateSettings={store.updateSettings}
              onAddCategory={store.addCategory}
              onUpdateCategory={store.updateCategory}
              onDeleteCategory={store.deleteCategory}
              onResetSampleData={store.resetToSampleData}
              onClearAllExpenses={store.clearAllExpenses}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar — Faithful to Figma Screenshot */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#121214]/95 backdrop-blur-md border-t border-neutral-200/70 dark:border-neutral-800/80 px-2 pt-1.5 pb-safe"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-[16px] transition-colors cursor-pointer min-h-[52px] ${
                  active
                    ? 'bg-[#F0F0F0] dark:bg-neutral-800 text-[#141414] dark:text-white'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.1 : 1.7} />
                <span
                  className={`mt-1 text-[10px] leading-none tracking-tight ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Add / Quick Add / Edit Expense Modal */}
      <ExpenseFormModal
        isOpen={modalOpen}
        initialQuickMode={modalQuickMode}
        editingExpense={editingExpense}
        categories={store.categories}
        people={store.people}
        settings={store.settings}
        onClose={() => {
          setModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
        onDelete={store.deleteExpense}
        onAddPerson={store.addPerson}
        onAddCategory={store.addCategory}
      />
    </div>
  );
}
