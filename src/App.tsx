import { useEffect, useState } from 'react';
import { PublicWebsite } from './components/PublicWebsite';
import { AdminDashboard } from './components/AdminDashboard';
import {
  INITIAL_BOOKINGS,
  INITIAL_EXPENSES,
  INITIAL_INVENTORY,
  type BookingItem,
  type ExpenseItem,
  type InventoryItem,
} from './data/studioData';

const STORAGE_KEYS = {
  bookings: 'atelier_lumiere_bookings_v1',
  inventory: 'atelier_lumiere_inventory_v1',
  expenses: 'atelier_lumiere_expenses_v1',
};

function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function App() {
  const [view, setView] = useState<'public' | 'admin'>('public');

  const [bookings, setBookings] = useState<BookingItem[]>(() =>
    loadState(STORAGE_KEYS.bookings, INITIAL_BOOKINGS)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadState(STORAGE_KEYS.inventory, INITIAL_INVENTORY)
  );
  const [expenses, setExpenses] = useState<ExpenseItem[]>(() =>
    loadState(STORAGE_KEYS.expenses, INITIAL_EXPENSES)
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
  }, [bookings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(inventory));
  }, [inventory]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  }, [expenses]);

  const handleAddBooking = (booking: Omit<BookingItem, 'id' | 'reminderSent'>) => {
    const nextId = `BK-2026-${String(bookings.length + 18).padStart(3, '0')}`;
    setBookings((prev) => [{ ...booking, id: nextId, reminderSent: false }, ...prev]);
  };

  const handleUpdateBookingStatus = (id: string, status: BookingItem['status']) => {
    setBookings((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...b,
              status,
              dpPaid:
                status === 'Lunas' || status === 'Selesai' ? b.totalPrice : b.dpPaid,
            }
          : b
      )
    );
  };

  const handleToggleReminder = (id: string) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, reminderSent: !b.reminderSent } : b))
    );
  };

  const handleAdjustStock = (id: string, delta: number) => {
    setInventory((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextStock = Math.max(0, item.stock + delta);
        return {
          ...item,
          stock: nextStock,
          lastRestocked: delta > 0 ? new Date().toISOString().slice(0, 10) : item.lastRestocked,
        };
      })
    );
  };

  const handleAddInventory = (item: Omit<InventoryItem, 'id'>) => {
    const nextId = `INV-${String(inventory.length + 1).padStart(3, '0')}`;
    setInventory((prev) => [{ ...item, id: nextId }, ...prev]);
  };

  const handleAddExpense = (expense: Omit<ExpenseItem, 'id'>) => {
    const nextId = `EXP-${String(expenses.length + 1).padStart(2, '0')}`;
    setExpenses((prev) => [{ ...expense, id: nextId }, ...prev]);
  };

  if (view === 'admin') {
    return (
      <AdminDashboard
        bookings={bookings}
        inventory={inventory}
        expenses={expenses}
        onBackToSite={() => {
          setView('public');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onUpdateBookingStatus={handleUpdateBookingStatus}
        onToggleReminder={handleToggleReminder}
        onAddBooking={handleAddBooking}
        onAdjustStock={handleAdjustStock}
        onAddInventory={handleAddInventory}
        onAddExpense={handleAddExpense}
      />
    );
  }

  return (
    <PublicWebsite
      onOpenAdmin={() => {
        setView('admin');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
      onAddBooking={handleAddBooking}
    />
  );
}

export default App;
