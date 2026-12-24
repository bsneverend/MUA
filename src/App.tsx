import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';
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
  bookings: 'makeupartist_byagnayu_bookings_v1',
  inventory: 'makeupartist_byagnayu_inventory_v1',
  expenses: 'makeupartist_byagnayu_expenses_v1',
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

  // Local backup cache
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
  }, [bookings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(inventory));
  }, [inventory]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  }, [expenses]);

  // Real-time Firestore sync (gracefully falls back to local state if rules deny access)
  useEffect(() => {
    const unsubBookings = onSnapshot(
      collection(db, 'bookings'),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => d.data() as BookingItem);
          setBookings(items.sort((a, b) => b.id.localeCompare(a.id)));
        }
      },
      () => {}
    );

    const unsubInventory = onSnapshot(
      collection(db, 'inventory'),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => d.data() as InventoryItem);
          setInventory(items.sort((a, b) => a.id.localeCompare(b.id)));
        }
      },
      () => {}
    );

    const unsubExpenses = onSnapshot(
      collection(db, 'expenses'),
      (snap) => {
        if (!snap.empty) {
          const items = snap.docs.map((d) => d.data() as ExpenseItem);
          setExpenses(items.sort((a, b) => b.date.localeCompare(a.date)));
        }
      },
      () => {}
    );

    return () => {
      unsubBookings();
      unsubInventory();
      unsubExpenses();
    };
  }, []);

  const handleAddBooking = (booking: Omit<BookingItem, 'id' | 'reminderSent'>) => {
    const nextId = `BK-2026-${String(bookings.length + 18).padStart(3, '0')}`;
    const newItem: BookingItem = { ...booking, id: nextId, reminderSent: false };
    setBookings((prev) => [newItem, ...prev]);
    setDoc(doc(db, 'bookings', nextId), newItem).catch(() => {});
  };

  const handleUpdateBookingStatus = (id: string, status: BookingItem['status']) => {
    const target = bookings.find((b) => b.id === id);
    const nextDp =
      status === 'Lunas' || status === 'Selesai'
        ? target?.totalPrice ?? 0
        : target?.dpPaid ?? 0;
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status, dpPaid: nextDp } : b))
    );
    updateDoc(doc(db, 'bookings', id), { status, dpPaid: nextDp }).catch(() => {});
  };

  const handleToggleReminder = (id: string) => {
    const target = bookings.find((b) => b.id === id);
    const nextVal = !(target?.reminderSent ?? false);
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, reminderSent: nextVal } : b))
    );
    updateDoc(doc(db, 'bookings', id), { reminderSent: nextVal }).catch(() => {});
  };

  const handleAdjustStock = (id: string, delta: number) => {
    const target = inventory.find((i) => i.id === id);
    if (!target) return;
    const nextStock = Math.max(0, target.stock + delta);
    const lastRestocked =
      delta > 0 ? new Date().toISOString().slice(0, 10) : target.lastRestocked;
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, stock: nextStock, lastRestocked } : item
      )
    );
    updateDoc(doc(db, 'inventory', id), { stock: nextStock, lastRestocked }).catch(() => {});
  };

  const handleAddInventory = (item: Omit<InventoryItem, 'id'>) => {
    const nextId = `INV-${String(inventory.length + 1).padStart(3, '0')}`;
    const newItem: InventoryItem = { ...item, id: nextId };
    setInventory((prev) => [newItem, ...prev]);
    setDoc(doc(db, 'inventory', nextId), newItem).catch(() => {});
  };

  const handleAddExpense = (expense: Omit<ExpenseItem, 'id'>) => {
    const nextId = `EXP-${String(expenses.length + 1).padStart(2, '0')}`;
    const newItem: ExpenseItem = { ...expense, id: nextId };
    setExpenses((prev) => [newItem, ...prev]);
    setDoc(doc(db, 'expenses', nextId), newItem).catch(() => {});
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
