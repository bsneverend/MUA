import { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { Lock, ArrowLeft } from 'lucide-react';
import { auth, db, googleProvider } from './firebase';
import { clearAccessToken, setAccessToken } from './services/googleAuth';
import { PublicWebsite } from './components/PublicWebsite';
import { AdminDashboard } from './components/AdminDashboard';
import {
  buildPublicBookedSlots,
  type PublicBookedSlot,
} from './utils/scheduleConflict';
import {
  DEFAULT_PRINT_SETTINGS,
  DEFAULT_SITE_CONTENT,
  INITIAL_BOOKINGS,
  INITIAL_EXPENSES,
  type BookingItem,
  type ExpenseItem,
  type InventoryItem,
  type PrintSettings,
  type RestockEntry,
  type SiteContent,
} from './data/studioData';
import { detectBookingRevenueAccount } from './utils/accounting';
import {
  sanitizeBookingForCloud,
  sanitizeExpenseForCloud,
  sanitizeInventoryForCloud,
  sanitizePrintSettingsForCloud,
  sanitizeSiteContentForCloud,
} from './utils/cloudSync';

const STORAGE_KEYS = {
  bookings: 'makeupartist_byagnayu_bookings_v1',
  inventory: 'makeupartist_byagnayu_inventory_v3',
  expenses: 'makeupartist_byagnayu_expenses_v1',
  siteContent: 'makeupartist_byagnayu_cms_v1',
  printSettings: 'makeupartist_byagnayu_print_settings_v1',
};

function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getInitialView(): 'public' | 'admin' {
  if (typeof window === 'undefined') return 'public';
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true;
  if (
    path.startsWith('/admin') ||
    path.startsWith('/studio') ||
    params.get('mode') === 'admin' ||
    isStandalone
  ) {
    return 'admin';
  }
  return 'public';
}

export function App() {
  const [view, setView] = useState<'public' | 'admin'>(getInitialView);

  const navigateView = (next: 'public' | 'admin') => {
    setView(next);
    const targetPath = next === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(null, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [siteContent, setSiteContent] = useState<SiteContent>(() =>
    loadState(STORAGE_KEYS.siteContent, DEFAULT_SITE_CONTENT)
  );
  const [printSettings, setPrintSettings] = useState<PrintSettings>(() =>
    loadState(STORAGE_KEYS.printSettings, DEFAULT_PRINT_SETTINGS)
  );
  const [bookings, setBookings] = useState<BookingItem[]>(() =>
    loadState(STORAGE_KEYS.bookings, INITIAL_BOOKINGS)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadState<InventoryItem[]>(STORAGE_KEYS.inventory, [])
  );
  const [expenses, setExpenses] = useState<ExpenseItem[]>(() =>
    loadState(STORAGE_KEYS.expenses, INITIAL_EXPENSES)
  );
  const [publicBookedSlots, setPublicBookedSlots] = useState<PublicBookedSlot[]>(() =>
    buildPublicBookedSlots(
      loadState(STORAGE_KEYS.bookings, INITIAL_BOOKINGS),
      loadState(STORAGE_KEYS.siteContent, DEFAULT_SITE_CONTENT).packages
    )
  );
  const lastPublishedSlotsRef = useRef<string>('');

  const ALLOWED_ADMIN_EMAILS = ['makeupartistbyagungayu@gmail.com'];

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const email = (currentUser.email || '').toLowerCase();
        if (!currentUser.emailVerified || !ALLOWED_ADMIN_EMAILS.includes(email)) {
          clearAccessToken();
          await signOut(auth);
          setUser(null);
          setAuthError(
            !ALLOWED_ADMIN_EMAILS.includes(email)
              ? `Akses ditolak (${currentUser.email || 'akun tidak dikenal'}). Hanya akun admin terdaftar yang dapat masuk ke Studio Admin.`
              : `Email ${currentUser.email || ''} belum terverifikasi. Silakan verifikasi email Google Anda terlebih dahulu.`
          );
          setAuthLoading(false);
          return;
        }
      } else {
        clearAccessToken();
      }
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Local backup cache
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.siteContent, JSON.stringify(siteContent));
  }, [siteContent]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.printSettings, JSON.stringify(printSettings));
  }, [printSettings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
  }, [bookings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(inventory));
  }, [inventory]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  }, [expenses]);

  // Auto-publish privacy-safe booked slots (date, time, duration only — zero PII)
  // to siteContent/availability whenever the signed-in admin's bookings change
  useEffect(() => {
    if (!user) return;
    const slots = buildPublicBookedSlots(bookings, siteContent.packages);
    const serialized = JSON.stringify(slots);
    if (serialized === lastPublishedSlotsRef.current) return;
    lastPublishedSlotsRef.current = serialized;
    setPublicBookedSlots(slots);
    setDoc(doc(db, 'siteContent', 'availability'), {
      slots,
      updatedAt: Date.now(),
    }).catch((err) => console.warn('availability publish error:', err?.message || err));
  }, [user, bookings, siteContent.packages]);

  // Real-time Firestore sync: public siteContent & availability always; private collections after auth resolves
  useEffect(() => {
    const unsubContent = onSnapshot(
      doc(db, 'siteContent', 'main'),
      (snap) => {
        if (snap.exists()) {
          setSiteContent({ ...DEFAULT_SITE_CONTENT, ...(snap.data() as Partial<SiteContent>) });
        }
      },
      (err) => console.warn('siteContent sync error:', err.message)
    );

    const unsubAvailability = onSnapshot(
      doc(db, 'siteContent', 'availability'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { slots?: PublicBookedSlot[] };
          if (Array.isArray(data.slots)) {
            setPublicBookedSlots(data.slots);
          }
        }
      },
      (err) => console.warn('availability sync error:', err.message)
    );

    if (!user) {
      return () => {
        unsubContent();
        unsubAvailability();
      };
    }

    const unsubBookings = onSnapshot(
      collection(db, 'bookings'),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as BookingItem), id: d.id }));
        setBookings(items.sort((a, b) => b.id.localeCompare(a.id)));
      },
      (err) => console.warn('bookings sync error:', err.message)
    );

    const unsubInventory = onSnapshot(
      collection(db, 'inventory'),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as InventoryItem), id: d.id }));
        setInventory(items.sort((a, b) => a.id.localeCompare(b.id)));
      },
      (err) => console.warn('inventory sync error:', err.message)
    );

    const unsubExpenses = onSnapshot(
      collection(db, 'expenses'),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as ExpenseItem), id: d.id }));
        setExpenses(items.sort((a, b) => b.date.localeCompare(a.date)));
      },
      (err) => console.warn('expenses sync error:', err.message)
    );

    const unsubPrintSettings = onSnapshot(
      doc(db, 'studioSettings', 'print'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PrintSettings>;
          setPrintSettings({
            invoice: { ...DEFAULT_PRINT_SETTINGS.invoice, ...(data.invoice || {}) },
            finance: { ...DEFAULT_PRINT_SETTINGS.finance, ...(data.finance || {}) },
          });
        }
      },
      (err) => console.warn('studioSettings sync error:', err.message)
    );

    return () => {
      unsubContent();
      unsubAvailability();
      unsubBookings();
      unsubInventory();
      unsubExpenses();
      unsubPrintSettings();
    };
  }, [user]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (cred?.accessToken) {
        setAccessToken(cred.accessToken);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Silakan coba lagi.'
      );
    }
  };

  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const handleLogout = async () => {
    await signOut(auth);
    navigateView('public');
  };

  const handleSyncAllToCloud = async () => {
    if (!user) {
      setSyncStatus('Gagal sinkron: Anda belum login dengan akun Google.');
      return;
    }

    setSyncStatus('Memverifikasi sesi & menyinkronkan semua data ke Firestore...');

    let claimEmail = (user.email || '').toLowerCase();
    let claimVerified = Boolean(user.emailVerified);
    try {
      const tokenResult = await user.getIdTokenResult(true);
      if (typeof tokenResult.claims.email === 'string') {
        claimEmail = tokenResult.claims.email.toLowerCase();
      }
      if (typeof tokenResult.claims.email_verified === 'boolean') {
        claimVerified = tokenResult.claims.email_verified;
      }
    } catch (tokenErr) {
      setSyncStatus(
        `Gagal sinkron (sesi login): ${
          tokenErr instanceof Error ? tokenErr.message : 'Token login tidak valid.'
        }. Silakan Keluar (Logout) lalu masuk kembali.`
      );
      return;
    }

    if (!ALLOWED_ADMIN_EMAILS.includes(claimEmail.toLowerCase())) {
      setSyncStatus(
        `Gagal sinkron: Anda sedang login dengan ${claimEmail || user.email}, sedangkan database cloud hanya mengizinkan pemilik studio (makeupartistbyagungayu@gmail.com). Silakan Keluar (Logout) lalu masuk kembali menggunakan makeupartistbyagungayu@gmail.com.`
      );
      return;
    }

    if (!claimVerified) {
      setSyncStatus(
        `Gagal sinkron: Email ${claimEmail} belum terverifikasi di token Google. Silakan Keluar (Logout) lalu login kembali.`
      );
      return;
    }

    const okParts: string[] = [];
    const errors: string[] = [];

    // 1. siteContent/main
    try {
      const cleanContent = await sanitizeSiteContentForCloud(siteContent);
      const sizeKb = Math.round(JSON.stringify(cleanContent).length / 1024);
      try {
        await setDoc(doc(db, 'siteContent', 'main'), cleanContent);
        okParts.push('Konten');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`siteContent (${sizeKb}KB): ${msg}`);
      }
    } catch (err) {
      errors.push(
        `siteContent (proses data): ${err instanceof Error ? err.message : String(err)}`
      );
    }

    // 2. studioSettings/print
    try {
      await setDoc(
        doc(db, 'studioSettings', 'print'),
        sanitizePrintSettingsForCloud(printSettings)
      );
      okParts.push('Format Cetak');
    } catch (err) {
      errors.push(
        `studioSettings/print: ${err instanceof Error ? err.message : String(err)}`
      );
    }

    // 3. bookings
    try {
      await Promise.all(
        bookings.map((b) => {
          const clean = sanitizeBookingForCloud(b);
          return setDoc(doc(db, 'bookings', String(clean.id)), clean);
        })
      );
      okParts.push(`${bookings.length} Booking`);
    } catch (err) {
      errors.push(`bookings: ${err instanceof Error ? err.message : String(err)}`);
    }

    // 4. inventory
    try {
      await Promise.all(
        inventory.map((i) => {
          const clean = sanitizeInventoryForCloud(i);
          return setDoc(doc(db, 'inventory', String(clean.id)), clean);
        })
      );
      okParts.push(`${inventory.length} Inventory`);
    } catch (err) {
      errors.push(`inventory: ${err instanceof Error ? err.message : String(err)}`);
    }

    // 5. expenses
    try {
      const cleanExpenses = await Promise.all(
        expenses.map((e) => sanitizeExpenseForCloud(e))
      );
      await Promise.all(
        cleanExpenses.map((clean) =>
          setDoc(doc(db, 'expenses', String(clean.id)), clean)
        )
      );
      okParts.push(`${expenses.length} Jurnal`);
    } catch (err) {
      errors.push(`expenses: ${err instanceof Error ? err.message : String(err)}`);
    }

    if (errors.length === 0) {
      setSyncStatus(
        `✓ Berhasil! Semua data sudah tersimpan di cloud & siap di semua perangkat (${okParts.join(', ')}).`
      );
    } else {
      const okPrefix = okParts.length > 0 ? `Tersimpan: ${okParts.join(', ')}. ` : '';
      setSyncStatus(
        `Gagal sinkron: ${okPrefix}${errors.join(' | ')} [akun: ${claimEmail}, verified: ${claimVerified}]`
      );
    }
  };

  const handleRestoreBackup = async (payload: {
    bookings?: BookingItem[];
    inventory?: InventoryItem[];
    expenses?: ExpenseItem[];
    siteContent?: Partial<SiteContent>;
    printSettings?: Partial<PrintSettings>;
  }): Promise<{ ok: boolean; message: string }> => {
    const currentEmail = (user?.email || '').toLowerCase();
    if (!user || !ALLOWED_ADMIN_EMAILS.includes(currentEmail)) {
      const msg = `Gagal restore: Anda sedang login dengan ${user?.email || 'tamu'}. Silakan login menggunakan makeupartistbyagungayu@gmail.com.`;
      setSyncStatus(msg);
      return { ok: false, message: msg };
    }
    try {
      await user.getIdToken(true);
      const nextBookings = Array.isArray(payload.bookings)
        ? payload.bookings.filter((b) => b && typeof b.id === 'string' && b.id.trim())
        : null;
      const nextInventory = Array.isArray(payload.inventory)
        ? payload.inventory.filter((i) => i && typeof i.id === 'string' && i.id.trim())
        : null;
      const nextExpenses = Array.isArray(payload.expenses)
        ? payload.expenses.filter((e) => e && typeof e.id === 'string' && e.id.trim())
        : null;
      const nextSiteContent: SiteContent | null =
        payload.siteContent && typeof payload.siteContent === 'object'
          ? { ...DEFAULT_SITE_CONTENT, ...payload.siteContent }
          : null;
      const nextPrintSettings: PrintSettings | null =
        payload.printSettings && typeof payload.printSettings === 'object'
          ? sanitizePrintSettingsForCloud(payload.printSettings as PrintSettings)
          : null;

      const ops: Promise<unknown>[] = [];

      if (nextSiteContent) {
        setSiteContent(nextSiteContent);
        const cleanSite = await sanitizeSiteContentForCloud(nextSiteContent);
        ops.push(setDoc(doc(db, 'siteContent', 'main'), cleanSite));
      }
      if (nextPrintSettings) {
        setPrintSettings(nextPrintSettings);
        ops.push(setDoc(doc(db, 'studioSettings', 'print'), nextPrintSettings));
      }
      if (nextBookings) {
        setBookings((prev) => {
          const map = new Map(prev.map((item) => [item.id, item]));
          nextBookings.forEach((b) => map.set(b.id, b));
          return Array.from(map.values()).sort((a, b) => b.id.localeCompare(a.id));
        });
        nextBookings.forEach((b) => {
          const clean = sanitizeBookingForCloud(b);
          ops.push(setDoc(doc(db, 'bookings', String(clean.id)), clean));
        });
      }
      if (nextInventory) {
        setInventory((prev) => {
          const map = new Map(prev.map((item) => [item.id, item]));
          nextInventory.forEach((i) => map.set(i.id, i));
          return Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id));
        });
        nextInventory.forEach((i) => {
          const clean = sanitizeInventoryForCloud(i);
          ops.push(setDoc(doc(db, 'inventory', String(clean.id)), clean));
        });
      }
      if (nextExpenses) {
        setExpenses((prev) => {
          const map = new Map(prev.map((item) => [item.id, item]));
          nextExpenses.forEach((e) => map.set(e.id, e));
          return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
        });
        const cleanExpenses = await Promise.all(
          nextExpenses.map((e) => sanitizeExpenseForCloud(e))
        );
        cleanExpenses.forEach((clean) => {
          ops.push(setDoc(doc(db, 'expenses', String(clean.id)), clean));
        });
      }

      await Promise.all(ops);
      const summary = [
        nextBookings ? `${nextBookings.length} booking` : null,
        nextInventory ? `${nextInventory.length} inventory` : null,
        nextExpenses ? `${nextExpenses.length} jurnal` : null,
      ]
        .filter(Boolean)
        .join(', ');
      const msg = `✓ Restore berhasil & tersinkron ke cloud (${summary || 'pengaturan & konten'}).`;
      setSyncStatus(msg);
      return { ok: true, message: msg };
    } catch (err) {
      const msg =
        err instanceof Error
          ? `Gagal restore ke cloud: ${err.message}`
          : 'Gagal memulihkan data dari file backup.';
      return { ok: false, message: msg };
    }
  };

  const handleSaveSiteContent = (next: SiteContent) => {
    setSiteContent(next);
    void sanitizeSiteContentForCloud(next)
      .then((clean) => setDoc(doc(db, 'siteContent', 'main'), clean))
      .catch((err) => {
        console.error('Gagal menyimpan siteContent:', err);
        setSyncStatus(
          `Gagal sinkron (siteContent): ${
            err instanceof Error ? err.message : 'Periksa koneksi / login Anda.'
          }`
        );
      });
  };

  const handleSavePrintSettings = (next: PrintSettings) => {
    const clean = sanitizePrintSettingsForCloud(next);
    setPrintSettings(clean);
    setDoc(doc(db, 'studioSettings', 'print'), clean).catch((err) => {
      console.error('Gagal menyimpan pengaturan format cetak:', err);
      alert(
        `Gagal menyimpan pengaturan format cetak ke cloud: ${
          err instanceof Error ? err.message : 'Periksa koneksi / login Anda.'
        }`
      );
    });
  };

  const handleResetSiteContent = () => {
    setSiteContent(DEFAULT_SITE_CONTENT);
    void sanitizeSiteContentForCloud(DEFAULT_SITE_CONTENT)
      .then((clean) => setDoc(doc(db, 'siteContent', 'main'), clean))
      .catch(() => {});
  };

  const handleAddBooking = (booking: Omit<BookingItem, 'id' | 'reminderSent'>) => {
    const now = Date.now();
    const nextId = `BK-${String(now).slice(-6)}`;
    const today = new Date().toISOString().slice(0, 10);
    const maxSeq = bookings.reduce((max, b) => Math.max(max, b.bookingSeq ?? 0), 0);
    const nextSeq = Math.max(maxSeq, bookings.length) + 1;
    const newItem: BookingItem = {
      ...booking,
      id: nextId,
      bookingDate: booking.bookingDate || today,
      createdAt: booking.createdAt ?? now,
      bookingSeq: booking.bookingSeq ?? nextSeq,
      reminderSent: false,
    };
    setBookings((prev) => [newItem, ...prev]);
    setDoc(doc(db, 'bookings', nextId), sanitizeBookingForCloud(newItem)).catch((err) => {
      console.error('Gagal menyimpan booking ke Firestore:', err);
    });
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

  const handleUpdateBooking = (id: string, updated: Partial<BookingItem>) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...updated } : b))
    );
    updateDoc(doc(db, 'bookings', id), updated).catch(() => {});
  };

  const handleDeleteBooking = (id: string) => {
    const target = bookings.find((b) => b.id === id);
    const linkedExpenseIds = expenses
      .filter((e) => {
        if (e.bookingId === id) return true;
        if (!e.bookingId && target && e.type === 'income') {
          const legacyMatch = `— ${target.clientName} (${target.service})`;
          return (
            e.description.includes(legacyMatch) ||
            e.description === `Transfer klien ${target.clientName}`
          );
        }
        return false;
      })
      .map((e) => e.id);

    setBookings((prev) => prev.filter((b) => b.id !== id));
    deleteDoc(doc(db, 'bookings', id)).catch((err) => {
      console.error('Gagal menghapus booking dari Firestore:', err);
    });

    if (linkedExpenseIds.length > 0) {
      const idSet = new Set(linkedExpenseIds);
      setExpenses((prev) => prev.filter((e) => !idSet.has(e.id)));
      linkedExpenseIds.forEach((expId) => {
        deleteDoc(doc(db, 'expenses', expId)).catch((err) => {
          console.error('Gagal menghapus jurnal terkait booking:', err);
        });
      });
    }
  };

  const handlePostPayment = (id: string, stage: 'dp' | 'settlement', paidDate?: string) => {
    const target = bookings.find((b) => b.id === id);
    if (!target) return;
    const halfAmount = Math.round(target.totalPrice * 0.5);
    const paymentDate =
      paidDate ||
      (stage === 'dp' ? target.dpPaidDate : target.settlementPaidDate) ||
      new Date().toISOString().slice(0, 10);

    const nextDpPosted = stage === 'dp' ? true : Boolean(target.dpPosted);
    const nextSettlementPosted =
      stage === 'settlement' ? true : Boolean(target.settlementPosted);
    const nextDpPaid =
      (nextDpPosted ? halfAmount : 0) +
      (nextSettlementPosted ? target.totalPrice - halfAmount : 0);
    const nextStatus: BookingItem['status'] =
      nextDpPosted && nextSettlementPosted ? 'Selesai' : 'On Process';

    const now = new Date();
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const bookingPatch: Partial<BookingItem> = {
      dpPosted: nextDpPosted,
      settlementPosted: nextSettlementPosted,
      dpPaid: nextDpPaid,
      status: nextStatus,
      ...(stage === 'dp'
        ? {
            dpLunas: true,
            dpPaidDate: paymentDate,
            dpPaidTime: currentTime,
          }
        : {
            settlementLunas: true,
            settlementPaidDate: paymentDate,
          }),
    };

    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...bookingPatch } : b))
    );
    updateDoc(doc(db, 'bookings', id), bookingPatch).catch(() => {});

    const expId = `PAY-${Date.now().toString().slice(-6)}`;
    const settlementAmount = target.totalPrice - halfAmount;
    const revCode = detectBookingRevenueAccount(target.service);

    let journalLines: ExpenseItem['journalLines'];
    let creditCode: string;

    if (stage === 'dp') {
      if (target.settlementPosted) {
        // Jika pelunasan sudah diposting lebih dulu, akui DP langsung sebagai pendapatan jasa
        creditCode = revCode;
        journalLines = [
          { accountCode: '1-102', debit: halfAmount, credit: 0 },
          { accountCode: revCode, debit: 0, credit: halfAmount },
        ];
      } else {
        creditCode = '2-101';
        journalLines = [
          { accountCode: '1-102', debit: halfAmount, credit: 0 },
          { accountCode: '2-101', debit: 0, credit: halfAmount },
        ];
      }
    } else if (target.dpPosted) {
      // Pelunasan 50% dengan DP 50% yang sebelumnya dicatat di 2-101:
      // Debit Bank Mandiri (50%) + Debit 2-101 DP Klien (50%) / Kredit 4-1xx Pendapatan Jasa (100%)
      creditCode = revCode;
      journalLines = [
        { accountCode: '1-102', debit: settlementAmount, credit: 0 },
        { accountCode: '2-101', debit: halfAmount, credit: 0 },
        { accountCode: revCode, debit: 0, credit: target.totalPrice },
      ];
    } else {
      creditCode = revCode;
      journalLines = [
        { accountCode: '1-102', debit: settlementAmount, credit: 0 },
        { accountCode: revCode, debit: 0, credit: settlementAmount },
      ];
    }

    const journalEntry: ExpenseItem = {
      id: expId,
      date: paymentDate,
      type: 'income',
      category: 'Pemasukan Lainnya',
      description:
        stage === 'dp'
          ? `DP 50% — ${target.clientName} (${target.service})`
          : `Pelunasan 50% — ${target.clientName} (${target.service})`,
      amount: stage === 'dp' ? halfAmount : settlementAmount,
      bookingId: id,
      debitAccountCode: '1-102',
      creditAccountCode: creditCode,
      journalLines,
    };
    setExpenses((prev) => [journalEntry, ...prev]);
    setDoc(doc(db, 'expenses', expId), journalEntry).catch(() => {});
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

  const stripUndefined = <T extends Record<string, unknown>>(obj: T): T =>
    Object.fromEntries(
      Object.entries(obj).filter(([, v]) => v !== undefined)
    ) as T;

  const handleAddInventory = (
    item: Omit<InventoryItem, 'id'>,
    expenseMeta?: {
      category?: ExpenseItem['category'];
      description?: string;
      receiptImage?: string;
      debitAccountCode?: string;
      creditAccountCode?: string;
      journalLines?: ExpenseItem['journalLines'];
      taxInvoiceNumber?: string;
      taxCounterparty?: string;
      amountOverride?: number;
    }
  ) => {
    const nextId = `INV-${Date.now().toString().slice(-6)}`;
    const newItem: InventoryItem = { ...item, id: nextId };
    setInventory((prev) => [newItem, ...prev]);
    setDoc(doc(db, 'inventory', nextId), sanitizeInventoryForCloud(newItem)).catch((err) => {
      console.error('Gagal menyimpan inventory ke Firestore:', err);
    });

    // Auto-connect new inventory purchase to Laporan Keuangan (Expenses)
    const expAmount =
      expenseMeta?.amountOverride && expenseMeta.amountOverride > 0
        ? expenseMeta.amountOverride
        : item.stock * item.unitPrice;
    if (item.stock > 0 && expAmount > 0) {
      const expId = `EXP-${Date.now().toString().slice(-6)}`;
      const autoExpense: ExpenseItem = stripUndefined({
        id: expId,
        date: item.lastRestocked || new Date().toISOString().slice(0, 10),
        type: 'expense' as const,
        category: expenseMeta?.category || 'Restock Kosmetik',
        description:
          expenseMeta?.description ||
          `Pembelian ${item.brand} ${item.name} (${item.stock} ${item.unit})`,
        amount: expAmount,
        receiptImage: expenseMeta?.receiptImage || undefined,
        debitAccountCode: expenseMeta?.debitAccountCode || undefined,
        creditAccountCode: expenseMeta?.creditAccountCode || undefined,
        journalLines: expenseMeta?.journalLines,
        taxInvoiceNumber: expenseMeta?.taxInvoiceNumber || undefined,
        taxCounterparty: expenseMeta?.taxCounterparty || undefined,
      });
      setExpenses((prev) => [autoExpense, ...prev]);
      void sanitizeExpenseForCloud(autoExpense)
        .then((clean) => setDoc(doc(db, 'expenses', expId), clean))
        .catch((err) => {
          console.error('Gagal menyimpan jurnal pembelian ke Firestore:', err);
        });
    }
  };

  const handleDeleteInventory = (id: string) => {
    setInventory((prev) => prev.filter((item) => item.id !== id));
    deleteDoc(doc(db, 'inventory', id)).catch((err) => {
      console.error('Gagal menghapus inventory dari Firestore:', err);
      alert(
        `Gagal menghapus item dari cloud: ${
          err instanceof Error ? err.message : 'Periksa koneksi / login Anda.'
        }`
      );
    });
  };

  const handleUpdateInventory = (id: string, updated: Partial<InventoryItem>) => {
    const target = inventory.find((item) => item.id === id);
    const stockDelta =
      target && typeof updated.stock === 'number' ? updated.stock - target.stock : 0;

    let patch: Partial<InventoryItem> = { ...updated };

    if (target && stockDelta > 0) {
      const today = new Date().toISOString().slice(0, 10);
      const price = updated.unitPrice ?? target.unitPrice;
      const supplier = updated.supplier ?? target.supplier;
      const entry: RestockEntry = {
        date: today,
        qty: stockDelta,
        unitPrice: price,
        supplier: supplier || 'Edit Stok',
        note: 'Penambahan stok via Edit Produk',
      };
      patch = {
        ...patch,
        lastRestocked: today,
        restockHistory: [entry, ...(target.restockHistory || [])],
      };

      const expId = `EXP-${Date.now().toString().slice(-6)}`;
      const autoExpense: ExpenseItem = {
        id: expId,
        date: today,
        category: 'Restock Kosmetik',
        description: `Restock ${updated.brand ?? target.brand} ${updated.name ?? target.name} (+${stockDelta} ${updated.unit ?? target.unit})`,
        amount: stockDelta * price,
      };
      setExpenses((prev) => [autoExpense, ...prev]);
      void sanitizeExpenseForCloud(autoExpense)
        .then((clean) => setDoc(doc(db, 'expenses', expId), clean))
        .catch(() => {});
    }

    setInventory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
    updateDoc(doc(db, 'inventory', id), patch).catch(() => {});
  };

  const handleRecordRestock = (
    id: string,
    entry: { date: string; qty: number; unitPrice: number; supplier: string; note?: string },
    expenseMeta?: {
      category?: ExpenseItem['category'];
      description?: string;
      receiptImage?: string;
      debitAccountCode?: string;
      creditAccountCode?: string;
      journalLines?: ExpenseItem['journalLines'];
      taxInvoiceNumber?: string;
      taxCounterparty?: string;
      amountOverride?: number;
    }
  ) => {
    const target = inventory.find((i) => i.id === id);
    if (!target) return;
    const nextStock = target.stock + entry.qty;
    const nextHistory = [entry, ...(target.restockHistory || [])];
    const patch = {
      stock: nextStock,
      unitPrice: entry.unitPrice,
      supplier: entry.supplier,
      lastRestocked: entry.date,
      restockHistory: nextHistory,
    };
    setInventory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
    updateDoc(doc(db, 'inventory', id), patch).catch(() => {});

    // Auto-connect restock to Laporan Keuangan (Expenses)
    const expId = `EXP-${Date.now().toString().slice(-6)}`;
    const autoExpense: ExpenseItem = stripUndefined({
      id: expId,
      date: entry.date,
      type: 'expense' as const,
      category: expenseMeta?.category || 'Restock Kosmetik',
      description:
        expenseMeta?.description ||
        `Restock ${target.brand} ${target.name} (+${entry.qty} ${target.unit})${
          entry.note ? ` · ${entry.note}` : ''
        }`,
      amount:
        expenseMeta?.amountOverride && expenseMeta.amountOverride > 0
          ? expenseMeta.amountOverride
          : entry.qty * entry.unitPrice,
      receiptImage: expenseMeta?.receiptImage || undefined,
      debitAccountCode: expenseMeta?.debitAccountCode || undefined,
      creditAccountCode: expenseMeta?.creditAccountCode || undefined,
      journalLines: expenseMeta?.journalLines,
      taxInvoiceNumber: expenseMeta?.taxInvoiceNumber || undefined,
      taxCounterparty: expenseMeta?.taxCounterparty || undefined,
    });
    setExpenses((prev) => [autoExpense, ...prev]);
    void sanitizeExpenseForCloud(autoExpense)
      .then((clean) => setDoc(doc(db, 'expenses', expId), clean))
      .catch(() => {});
  };

  const handleAddExpense = (expense: Omit<ExpenseItem, 'id'>) => {
    const nextId = `EXP-${Date.now().toString().slice(-6)}`;
    const newItem: ExpenseItem = stripUndefined({ ...expense, id: nextId });
    setExpenses((prev) => [newItem, ...prev]);
    void sanitizeExpenseForCloud(newItem)
      .then((clean) => setDoc(doc(db, 'expenses', nextId), clean))
      .catch((err) => {
        console.error('Gagal menyimpan jurnal ke Firestore:', err);
      });
  };

  const handleUpdateExpense = (id: string, updated: Partial<ExpenseItem>) => {
    const cleanPatch = stripUndefined(updated as Record<string, unknown>) as Partial<ExpenseItem>;
    setExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...cleanPatch } : e))
    );
    updateDoc(doc(db, 'expenses', id), cleanPatch).catch((err) => {
      console.error('Gagal memperbarui jurnal di Firestore:', err);
    });
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    deleteDoc(doc(db, 'expenses', id)).catch(() => {});
  };

  if (view === 'admin') {
    if (authLoading) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-ivory)',
            color: 'var(--text-secondary)',
          }}
        >
          Memeriksa sesi login...
        </div>
      );
    }

    if (!user) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-ivory)',
            padding: 20,
          }}
        >
          <div
            className="panel"
            style={{
              maxWidth: 420,
              width: '100%',
              padding: '38px 32px',
              textAlign: 'center',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: 'var(--accent-gold-light)',
                color: 'var(--accent-gold-dark)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 18,
              }}
            >
              <Lock size={22} />
            </div>
            <h1 className="font-serif" style={{ fontSize: '2rem', marginBottom: 8 }}>
              Studio Admin Login
            </h1>
            <p
              style={{
                fontSize: '0.88rem',
                color: 'var(--text-secondary)',
                marginBottom: 26,
              }}
            >
              Masuk dengan akun Google untuk mengelola jadwal klien, inventory
              pro-kit, keuangan, dan konten website{' '}
              <strong>{siteContent.brandName}</strong>.
            </p>

            {authError && (
              <div
                style={{
                  background: 'var(--status-danger-bg)',
                  color: 'var(--status-danger)',
                  fontSize: '0.8rem',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: 16,
                }}
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              id="btn-google-login"
              className="btn-primary"
              style={{ width: '100%', marginBottom: 12 }}
              onClick={handleGoogleSignIn}
            >
              Masuk dengan Google
            </button>
            <button
              type="button"
              className="btn-outline btn-sm"
              style={{ width: '100%' }}
              onClick={() => navigateView('public')}
            >
              <ArrowLeft size={14} /> Kembali ke Website Publik
            </button>
          </div>
        </div>
      );
    }

    return (
      <AdminDashboard
        bookings={bookings}
        inventory={inventory}
        expenses={expenses}
        siteContent={siteContent}
        printSettings={printSettings}
        onSavePrintSettings={handleSavePrintSettings}
        userEmail={user.email}
        syncStatus={syncStatus}
        onSyncToCloud={handleSyncAllToCloud}
        onRestoreBackup={handleRestoreBackup}
        onLogout={handleLogout}
        onSaveSiteContent={handleSaveSiteContent}
        onResetSiteContent={handleResetSiteContent}
        onBackToSite={() => navigateView('public')}
        onUpdateBookingStatus={handleUpdateBookingStatus}
        onToggleReminder={handleToggleReminder}
        onAddBooking={handleAddBooking}
        onUpdateBooking={handleUpdateBooking}
        onDeleteBooking={handleDeleteBooking}
        onPostPayment={handlePostPayment}
        onAdjustStock={handleAdjustStock}
        onAddInventory={handleAddInventory}
        onUpdateInventory={handleUpdateInventory}
        onRecordRestock={handleRecordRestock}
        onDeleteInventory={handleDeleteInventory}
        onAddExpense={handleAddExpense}
        onUpdateExpense={handleUpdateExpense}
        onDeleteExpense={handleDeleteExpense}
      />
    );
  }

  return (
    <PublicWebsite
      content={siteContent}
      bookedSlots={
        user
          ? buildPublicBookedSlots(bookings, siteContent.packages)
          : publicBookedSlots
      }
      onOpenAdmin={() => navigateView('admin')}
    />
  );
}

export default App;
