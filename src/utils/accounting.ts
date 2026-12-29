import type { BookingItem, ExpenseItem } from '../data/studioData';

export type AccountGroup = 'Aset' | 'Liabilitas' | 'Ekuitas' | 'Pendapatan' | 'Beban';
export type NormalBalance = 'debit' | 'credit';

export interface AccountDef {
  code: string;
  name: string;
  group: AccountGroup;
  normalBalance: NormalBalance;
}

export const PPN_MASUKAN_CODE = '1-107';
export const PPN_KELUARAN_CODE = '2-105';

/**
 * Bagan Akun (Chart of Accounts) standar akuntansi Indonesia (SAK EMKM)
 * disesuaikan untuk bisnis jasa Make-Up Artist.
 */
export const INDONESIAN_COA: AccountDef[] = [
  // ASET (1-xxxx)
  { code: '1-101', name: 'Kas Tunai Studio', group: 'Aset', normalBalance: 'debit' },
  { code: '1-102', name: 'Bank Mandiri (Rekening Usaha)', group: 'Aset', normalBalance: 'debit' },
  { code: '1-103', name: 'Piutang Usaha (Klien)', group: 'Aset', normalBalance: 'debit' },
  { code: '1-104', name: 'Persediaan Kosmetik & Pro-Kit', group: 'Aset', normalBalance: 'debit' },
  { code: '1-105', name: 'Perlengkapan Studio (Habis Pakai)', group: 'Aset', normalBalance: 'debit' },
  { code: '1-106', name: 'Sewa Dibayar Dimuka', group: 'Aset', normalBalance: 'debit' },
  { code: '1-107', name: 'PPN Masukan (Pajak Dibayar Dimuka)', group: 'Aset', normalBalance: 'debit' },
  { code: '1-201', name: 'Peralatan Makeup & Studio', group: 'Aset', normalBalance: 'debit' },
  { code: '1-202', name: 'Akumulasi Penyusutan Peralatan', group: 'Aset', normalBalance: 'credit' },
  { code: '1-203', name: 'Kendaraan / Operasional', group: 'Aset', normalBalance: 'debit' },

  // LIABILITAS (2-xxxx)
  { code: '2-101', name: 'Pendapatan Diterima Dimuka (DP Klien)', group: 'Liabilitas', normalBalance: 'credit' },
  { code: '2-102', name: 'Utang Usaha (Supplier)', group: 'Liabilitas', normalBalance: 'credit' },
  { code: '2-103', name: 'Utang Gaji / Fee Asisten', group: 'Liabilitas', normalBalance: 'credit' },
  { code: '2-104', name: 'Utang Pajak (PPh)', group: 'Liabilitas', normalBalance: 'credit' },
  { code: '2-105', name: 'PPN Keluaran (Utang PPN)', group: 'Liabilitas', normalBalance: 'credit' },
  { code: '2-201', name: 'Utang Bank / Pinjaman Jangka Panjang', group: 'Liabilitas', normalBalance: 'credit' },

  // EKUITAS (3-xxxx)
  { code: '3-101', name: 'Modal Pemilik', group: 'Ekuitas', normalBalance: 'credit' },
  { code: '3-102', name: 'Prive Pemilik (Penarikan Pribadi)', group: 'Ekuitas', normalBalance: 'debit' },
  { code: '3-103', name: 'Laba Ditahan', group: 'Ekuitas', normalBalance: 'credit' },

  // PENDAPATAN (4-xxxx)
  { code: '4-101', name: 'Pendapatan Jasa Bridal Makeup', group: 'Pendapatan', normalBalance: 'credit' },
  { code: '4-102', name: 'Pendapatan Jasa Editorial / Event / Party', group: 'Pendapatan', normalBalance: 'credit' },
  { code: '4-103', name: 'Pendapatan Jasa Home Service & Transport', group: 'Pendapatan', normalBalance: 'credit' },
  { code: '4-104', name: 'Pendapatan Lain-lain', group: 'Pendapatan', normalBalance: 'credit' },

  // BEBAN (5-xxxx)
  { code: '5-101', name: 'Beban Restock Kosmetik & Produk', group: 'Beban', normalBalance: 'debit' },
  { code: '5-102', name: 'Beban Peralatan & Perawatan Alat', group: 'Beban', normalBalance: 'debit' },
  { code: '5-103', name: 'Beban Transportasi & Akomodasi', group: 'Beban', normalBalance: 'debit' },
  { code: '5-104', name: 'Beban Pemasaran, Iklan & Endorsement', group: 'Beban', normalBalance: 'debit' },
  { code: '5-105', name: 'Beban Sewa Studio', group: 'Beban', normalBalance: 'debit' },
  { code: '5-106', name: 'Beban Listrik, Air & Internet', group: 'Beban', normalBalance: 'debit' },
  { code: '5-107', name: 'Beban Gaji / Fee Asisten MUA', group: 'Beban', normalBalance: 'debit' },
  { code: '5-108', name: 'Beban Administrasi Bank', group: 'Beban', normalBalance: 'debit' },
  { code: '5-109', name: 'Beban Penyusutan Peralatan', group: 'Beban', normalBalance: 'debit' },
  { code: '5-110', name: 'Beban Operasional Lain-lain', group: 'Beban', normalBalance: 'debit' },
];

export const COA_MAP = new Map<string, AccountDef>(
  INDONESIAN_COA.map((acc) => [acc.code, acc])
);

export function getAccount(code: string): AccountDef {
  return (
    COA_MAP.get(code) || {
      code,
      name: 'Akun Lain-lain',
      group: 'Beban',
      normalBalance: 'debit',
    }
  );
}

export interface SimpleLedgerSource {
  id: string;
  sourceId: string;
  date: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
  receiptImage?: string;
  expenseRef?: ExpenseItem;
}

export interface JournalEntryLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
}

export interface GeneralJournalTransaction {
  id: string;
  sourceId: string;
  date: string;
  description: string;
  category: string;
  type: 'income' | 'expense';
  amount: number;
  receiptImage?: string;
  expenseRef?: ExpenseItem;
  lines: JournalEntryLine[];
}

export interface GeneralLedgerRow {
  txId: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface GeneralLedgerAccount {
  account: AccountDef;
  rows: GeneralLedgerRow[];
  totalDebit: number;
  totalCredit: number;
  endingBalance: number;
}

export interface TrialBalanceRow {
  account: AccountDef;
  debit: number;
  credit: number;
}

export interface ClientLedgerRow {
  booking: BookingItem;
  bookingCode: string;
  totalContract: number;
  paidAmount: number;
  receivable: number;
  dpStatus: 'Lunas' | 'Belum';
  settlementStatus: 'Lunas' | 'Belum';
  statusLabel: string;
}

/**
 * Menentukan akun Pendapatan Jasa (4-1xx) yang tepat berdasarkan nama paket / deskripsi layanan.
 */
export function detectBookingRevenueAccount(text: string): string {
  const t = (text || '').toLowerCase();
  if (/(home service|transport klien|ongkos jalan)/i.test(t)) return '4-103';
  if (
    /(graduation|wisuda|party|pesta|editorial|engagement|lamaran|event|photoshoot|prewed|bridesmaid|regular)/i.test(
      t
    )
  ) {
    return '4-102';
  }
  return '4-101';
}

/**
 * Memetakan transaksi kas masuk/keluar ke akun Debit & Kredit standar SAK EMKM.
 */
export function mapEntryToAccounts(entry: SimpleLedgerSource): {
  debitCode: string;
  creditCode: string;
} {
  if (
    entry.expenseRef?.debitAccountCode &&
    entry.expenseRef?.creditAccountCode &&
    COA_MAP.has(entry.expenseRef.debitAccountCode) &&
    COA_MAP.has(entry.expenseRef.creditAccountCode)
  ) {
    return {
      debitCode: entry.expenseRef.debitAccountCode,
      creditCode: entry.expenseRef.creditAccountCode,
    };
  }

  const bankCode = '1-102'; // Bank Mandiri (Rekening Usaha)
  const descLower = (entry.description || '').toLowerCase();

  if (entry.type === 'income') {
    const isBookingIncome =
      Boolean(entry.expenseRef?.bookingId) ||
      descLower.includes('dp ') ||
      descLower.includes('pelunasan') ||
      descLower.includes('transfer klien');

    if (descLower.includes('dp 50%') && !descLower.includes('pelunasan')) {
      return { debitCode: bankCode, creditCode: '2-101' };
    }
    return {
      debitCode: bankCode,
      creditCode: isBookingIncome
        ? detectBookingRevenueAccount(entry.description)
        : '4-104',
    };
  }

  // Pengeluaran / Beban (mapping default untuk transaksi lama)
  switch (entry.category) {
    case 'Restock Kosmetik':
      return { debitCode: '5-101', creditCode: bankCode };
    case 'Studio & Peralatan':
      return { debitCode: '5-102', creditCode: bankCode };
    case 'Transport & Akomodasi':
      return { debitCode: '5-103', creditCode: bankCode };
    case 'Marketing':
      return { debitCode: '5-104', creditCode: bankCode };
    default:
      return { debitCode: '5-110', creditCode: bankCode };
  }
}

export function buildGeneralJournal(
  entries: SimpleLedgerSource[]
): GeneralJournalTransaction[] {
  // Indeks entri DP 50% (yang masuk ke 2-101) agar entri Pelunasan 50% lama
  // otomatis mereklasifikasi 2-101 Pendapatan Diterima Dimuka -> 4-1xx Pendapatan Jasa (SAK EMKM).
  const dpByBookingId = new Map<string, number>();
  const dpBySuffix = new Map<string, number>();

  const extractBookingSuffix = (desc: string): string => {
    const parts = (desc || '').split(/[—-]/);
    return parts.length > 1 ? parts.slice(1).join('-').trim().toLowerCase() : '';
  };

  for (const e of entries) {
    const dl = (e.description || '').toLowerCase();
    const isDpStage = dl.includes('dp 50%') && !dl.includes('pelunasan');
    if (!isDpStage || e.type !== 'income') continue;
    const storedLines = e.expenseRef?.journalLines;
    const dpCreditedTo2101 =
      !storedLines ||
      storedLines.some((l) => l.accountCode === '2-101' && Number(l.credit) > 0);
    if (!dpCreditedTo2101) continue;

    if (e.expenseRef?.bookingId) {
      dpByBookingId.set(
        e.expenseRef.bookingId,
        (dpByBookingId.get(e.expenseRef.bookingId) || 0) + e.amount
      );
    }
    const suffix = extractBookingSuffix(e.description);
    if (suffix) {
      dpBySuffix.set(suffix, (dpBySuffix.get(suffix) || 0) + e.amount);
    }
  }

  return [...entries]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .map((entry) => {
      const stored = entry.expenseRef?.journalLines;
      let lines: JournalEntryLine[];

      if (Array.isArray(stored) && stored.length >= 2) {
        const mapped = stored
          .filter(
            (l) =>
              l &&
              typeof l.accountCode === 'string' &&
              l.accountCode.trim().length > 0 &&
              (Number(l.debit) > 0 || Number(l.credit) > 0)
          )
          .map((l) => {
            const acc = getAccount(l.accountCode);
            return {
              accountCode: acc.code,
              accountName: acc.name,
              debit: Math.max(0, Number(l.debit) || 0),
              credit: Math.max(0, Number(l.credit) || 0),
            };
          });

        if (mapped.length >= 2) {
          // Urutkan akun Debit dulu lalu akun Kredit (standar Jurnal Umum)
          lines = [
            ...mapped.filter((l) => l.debit > 0 && l.credit === 0),
            ...mapped.filter((l) => l.credit > 0 || l.debit === 0),
          ];
        } else {
          const { debitCode, creditCode } = mapEntryToAccounts(entry);
          const debitAcc = getAccount(debitCode);
          const creditAcc = getAccount(creditCode);
          lines = [
            { accountCode: debitAcc.code, accountName: debitAcc.name, debit: entry.amount, credit: 0 },
            { accountCode: creditAcc.code, accountName: creditAcc.name, debit: 0, credit: entry.amount },
          ];
        }
      } else {
        const dl = (entry.description || '').toLowerCase();
        const isSettlementStage =
          entry.type === 'income' &&
          dl.includes('pelunasan') &&
          !entry.expenseRef?.debitAccountCode &&
          !entry.expenseRef?.creditAccountCode;

        const matchedDpAmount = isSettlementStage
          ? (entry.expenseRef?.bookingId
              ? dpByBookingId.get(entry.expenseRef.bookingId)
              : undefined) ??
            dpBySuffix.get(extractBookingSuffix(entry.description)) ??
            0
          : 0;

        if (isSettlementStage && matchedDpAmount > 0) {
          const bankAcc = getAccount('1-102');
          const dpLiabAcc = getAccount('2-101');
          const revAcc = getAccount(detectBookingRevenueAccount(entry.description));
          lines = [
            {
              accountCode: bankAcc.code,
              accountName: bankAcc.name,
              debit: entry.amount,
              credit: 0,
            },
            {
              accountCode: dpLiabAcc.code,
              accountName: dpLiabAcc.name,
              debit: matchedDpAmount,
              credit: 0,
            },
            {
              accountCode: revAcc.code,
              accountName: revAcc.name,
              debit: 0,
              credit: entry.amount + matchedDpAmount,
            },
          ];
        } else {
          const { debitCode, creditCode } = mapEntryToAccounts(entry);
          const debitAcc = getAccount(debitCode);
          const creditAcc = getAccount(creditCode);
          lines = [
            {
              accountCode: debitAcc.code,
              accountName: debitAcc.name,
              debit: entry.amount,
              credit: 0,
            },
            {
              accountCode: creditAcc.code,
              accountName: creditAcc.name,
              debit: 0,
              credit: entry.amount,
            },
          ];
        }
      }

      const txDebitTotal = lines.reduce((s, l) => s + l.debit, 0);

      return {
        id: entry.id,
        sourceId: entry.sourceId,
        date: entry.date,
        description: entry.description,
        category: entry.category,
        type: entry.type,
        amount: txDebitTotal > 0 ? txDebitTotal : entry.amount,
        receiptImage: entry.receiptImage,
        expenseRef: entry.expenseRef,
        lines,
      };
    });
}

export function buildGeneralLedger(
  journal: GeneralJournalTransaction[]
): GeneralLedgerAccount[] {
  // Urutkan kronologis naik agar saldo berjalan akurat
  const ascending = [...journal].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
  );

  const grouped = new Map<string, GeneralLedgerRow[]>();
  const totals = new Map<string, { debit: number; credit: number }>();

  for (const tx of ascending) {
    for (const line of tx.lines) {
      const acc = getAccount(line.accountCode);
      if (!grouped.has(acc.code)) {
        grouped.set(acc.code, []);
        totals.set(acc.code, { debit: 0, credit: 0 });
      }
      const list = grouped.get(acc.code)!;
      const prevBal = list.length > 0 ? list[list.length - 1].balance : 0;
      const delta =
        acc.normalBalance === 'debit'
          ? line.debit - line.credit
          : line.credit - line.debit;
      const nextBal = prevBal + delta;

      list.push({
        txId: tx.id,
        date: tx.date,
        description: tx.description,
        debit: line.debit,
        credit: line.credit,
        balance: nextBal,
      });

      const t = totals.get(acc.code)!;
      t.debit += line.debit;
      t.credit += line.credit;
    }
  }

  return INDONESIAN_COA.filter((acc) => grouped.has(acc.code)).map((acc) => {
    const rows = grouped.get(acc.code) || [];
    const t = totals.get(acc.code) || { debit: 0, credit: 0 };
    const endingBalance = rows.length > 0 ? rows[rows.length - 1].balance : 0;
    return {
      account: acc,
      rows,
      totalDebit: t.debit,
      totalCredit: t.credit,
      endingBalance,
    };
  });
}

export function buildTrialBalance(
  ledger: GeneralLedgerAccount[],
  totalReceivables = 0
): {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
} {
  const rowMap = new Map<string, { debit: number; credit: number }>();

  for (const item of ledger) {
    if (item.endingBalance === 0) continue;
    const isDebitNormal = item.account.normalBalance === 'debit';
    const amount = Math.abs(item.endingBalance);
    const goesDebit =
      (isDebitNormal && item.endingBalance >= 0) ||
      (!isDebitNormal && item.endingBalance < 0);
    rowMap.set(item.account.code, {
      debit: goesDebit ? amount : 0,
      credit: goesDebit ? 0 : amount,
    });
  }

  // Note: Piutang usaha dicatat informatif pada Buku Besar Klien & Laporan Keuangan.
  // Agar Neraca Saldo tetap seimbang 100% (Total Debit = Total Kredit) berdasarkan jurnal aktual,
  // hanya saldo dari Jurnal Umum yang dihitung dalam keseimbangan Neraca Saldo.
  void totalReceivables;

  const rows: TrialBalanceRow[] = INDONESIAN_COA.filter((acc) =>
    rowMap.has(acc.code)
  ).map((acc) => {
    const val = rowMap.get(acc.code)!;
    return {
      account: acc,
      debit: val.debit,
      credit: val.credit,
    };
  });

  const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
  const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);

  return {
    rows,
    totalDebit,
    totalCredit,
    isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
  };
}

export function buildClientLedger(
  bookings: BookingItem[],
  formatBookingCode: (b: BookingItem) => string
): {
  rows: ClientLedgerRow[];
  totalContract: number;
  totalPaid: number;
  totalReceivables: number;
  totalDpHeld: number;
} {
  const rows: ClientLedgerRow[] = [...bookings]
    .sort((a, b) => (b.bookingDate || b.eventDate).localeCompare(a.bookingDate || a.eventDate))
    .map((b) => {
      const totalContract = b.totalPrice || 0;
      const paidAmount = b.dpPaid || 0;
      const receivable = Math.max(0, totalContract - paidAmount);
      const dpStatus: 'Lunas' | 'Belum' = b.dpLunas || b.dpPosted ? 'Lunas' : 'Belum';
      const settlementStatus: 'Lunas' | 'Belum' =
        b.settlementLunas || b.settlementPosted ? 'Lunas' : 'Belum';

      let statusLabel = 'Belum DP';
      if (receivable === 0 && totalContract > 0) statusLabel = 'Lunas';
      else if (paidAmount > 0) statusLabel = 'Menunggu Pelunasan';

      return {
        booking: b,
        bookingCode: formatBookingCode(b),
        totalContract,
        paidAmount,
        receivable,
        dpStatus,
        settlementStatus,
        statusLabel,
      };
    });

  const totalContract = rows.reduce((s, r) => s + r.totalContract, 0);
  const totalPaid = rows.reduce((s, r) => s + r.paidAmount, 0);
  const totalReceivables = rows.reduce((s, r) => s + r.receivable, 0);
  const totalDpHeld = rows
    .filter((r) => r.receivable > 0 && r.paidAmount > 0)
    .reduce((s, r) => s + r.paidAmount, 0);

  return {
    rows,
    totalContract,
    totalPaid,
    totalReceivables,
    totalDpHeld,
  };
}

export interface StatementLine {
  code: string;
  name: string;
  amount: number;
}

export interface FinancialStatementsData {
  incomeStatement: {
    revenues: StatementLine[];
    totalRevenue: number;
    expenses: StatementLine[];
    totalExpenses: number;
    netProfit: number;
    profitMargin: number;
  };
  balanceSheet: {
    currentAssets: StatementLine[];
    fixedAssets: StatementLine[];
    totalAssets: number;
    liabilities: StatementLine[];
    totalLiabilities: number;
    equity: StatementLine[];
    totalEquity: number;
    totalLiabilitiesAndEquity: number;
  };
  cashFlow: {
    operatingInflows: number;
    operatingOutflows: number;
    netOperating: number;
    investingNet: number;
    financingNet: number;
    netCashChange: number;
    cashTunaiBalance: number;
    bankMandiriBalance: number;
    totalCashAndBank: number;
  };
}

export function buildFinancialStatements(
  journal: GeneralJournalTransaction[],
  ledger: GeneralLedgerAccount[],
  clientReceivables: number,
  inventoryKitValue: number
): FinancialStatementsData {
  const byCode = new Map<string, GeneralLedgerAccount>(
    ledger.map((l) => [l.account.code, l])
  );
  const bal = (code: string) => byCode.get(code)?.endingBalance ?? 0;

  // 1. LABA DAN RUGI (4-xxxx & 5-xxxx)
  const revenues: StatementLine[] = ledger
    .filter((l) => l.account.group === 'Pendapatan' && l.endingBalance !== 0)
    .map((l) => ({ code: l.account.code, name: l.account.name, amount: l.endingBalance }));
  const totalRevenue = revenues.reduce((s, r) => s + r.amount, 0);

  const expenses: StatementLine[] = ledger
    .filter((l) => l.account.group === 'Beban' && l.endingBalance !== 0)
    .map((l) => ({ code: l.account.code, name: l.account.name, amount: l.endingBalance }));
  const totalExpenses = expenses.reduce((s, r) => s + r.amount, 0);

  const netProfit = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;

  // 2. NERACA KEUANGAN (Laporan Posisi Keuangan SAK EMKM)
  const currentAssets: StatementLine[] = [];
  const fixedAssets: StatementLine[] = [];

  const kasTunai = bal('1-101');
  const bankMandiri = bal('1-102');
  const piutangLedger = bal('1-103');
  const piutangTotal = piutangLedger !== 0 ? piutangLedger : clientReceivables;
  const persediaanLedger = bal('1-104');
  const persediaanTotal = persediaanLedger !== 0 ? persediaanLedger : inventoryKitValue;

  if (kasTunai !== 0) currentAssets.push({ code: '1-101', name: 'Kas Tunai Studio', amount: kasTunai });
  if (bankMandiri !== 0) currentAssets.push({ code: '1-102', name: 'Bank Mandiri (Rekening Usaha)', amount: bankMandiri });
  if (piutangTotal !== 0) currentAssets.push({ code: '1-103', name: 'Piutang Usaha (Klien)', amount: piutangTotal });
  if (persediaanTotal !== 0) currentAssets.push({ code: '1-104', name: 'Persediaan Kosmetik & Pro-Kit', amount: persediaanTotal });

  ledger
    .filter(
      (l) =>
        l.account.group === 'Aset' &&
        !['1-101', '1-102', '1-103', '1-104'].includes(l.account.code) &&
        l.endingBalance !== 0
    )
    .forEach((l) => {
      const signed = l.account.normalBalance === 'credit' ? -l.endingBalance : l.endingBalance;
      if (l.account.code.startsWith('1-2')) {
        fixedAssets.push({ code: l.account.code, name: l.account.name, amount: signed });
      } else {
        currentAssets.push({ code: l.account.code, name: l.account.name, amount: signed });
      }
    });

  const totalAssets =
    currentAssets.reduce((s, r) => s + r.amount, 0) +
    fixedAssets.reduce((s, r) => s + r.amount, 0);

  const liabilities: StatementLine[] = ledger
    .filter((l) => l.account.group === 'Liabilitas' && l.endingBalance !== 0)
    .map((l) => ({ code: l.account.code, name: l.account.name, amount: l.endingBalance }));
  const totalLiabilities = liabilities.reduce((s, r) => s + r.amount, 0);

  const equity: StatementLine[] = [];
  ledger
    .filter((l) => l.account.group === 'Ekuitas' && l.endingBalance !== 0)
    .forEach((l) => {
      const signed = l.account.normalBalance === 'debit' ? -l.endingBalance : l.endingBalance;
      equity.push({ code: l.account.code, name: l.account.name, amount: signed });
    });
  equity.push({ code: '3-900', name: 'Laba / (Rugi) Periode Berjalan', amount: netProfit });

  const recordedEquity = equity.reduce((s, r) => s + r.amount, 0);
  const openingEquityBalance = totalAssets - totalLiabilities - recordedEquity;
  if (Math.abs(openingEquityBalance) >= 1) {
    equity.unshift({
      code: '3-100',
      name: 'Ekuitas Awal / Aset & Piutang Belum Dijurnal',
      amount: openingEquityBalance,
    });
  }
  const totalEquity = equity.reduce((s, r) => s + r.amount, 0);
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;

  // 3. LAPORAN ALUR KAS (Aktivitas Operasi, Investasi, Pendanaan)
  let operatingInflows = 0;
  let operatingOutflows = 0;
  let investingNet = 0;
  let financingNet = 0;

  for (const tx of journal) {
    const cashLines = tx.lines.filter(
      (l) => l.accountCode === '1-101' || l.accountCode === '1-102'
    );
    const otherLines = tx.lines.filter(
      (l) => l.accountCode !== '1-101' && l.accountCode !== '1-102'
    );
    if (cashLines.length === 0 || otherLines.length === 0) continue;

    const delta = cashLines.reduce((sum, l) => sum + (l.debit - l.credit), 0);
    if (delta === 0) continue;

    const isInvesting = otherLines.some((l) => l.accountCode.startsWith('1-2'));
    const isFinancing =
      !isInvesting &&
      otherLines.some((l) => l.accountCode.startsWith('3-') || l.accountCode === '2-201');

    if (isInvesting) {
      investingNet += delta;
    } else if (isFinancing) {
      financingNet += delta;
    } else {
      if (delta >= 0) operatingInflows += delta;
      else operatingOutflows += Math.abs(delta);
    }
  }

  const netOperating = operatingInflows - operatingOutflows;
  const netCashChange = netOperating + investingNet + financingNet;

  return {
    incomeStatement: {
      revenues,
      totalRevenue,
      expenses,
      totalExpenses,
      netProfit,
      profitMargin,
    },
    balanceSheet: {
      currentAssets,
      fixedAssets,
      totalAssets,
      liabilities,
      totalLiabilities,
      equity,
      totalEquity,
      totalLiabilitiesAndEquity,
    },
    cashFlow: {
      operatingInflows,
      operatingOutflows,
      netOperating,
      investingNet,
      financingNet,
      netCashChange,
      cashTunaiBalance: kasTunai,
      bankMandiriBalance: bankMandiri,
      totalCashAndBank: kasTunai + bankMandiri,
    },
  };
}

export interface TaxInvoiceRow {
  fakturNo: string;
  date: string;
  jenis: 'PPN Keluaran' | 'PPN Masukan';
  counterparty: string;
  description: string;
  dpp: number;
  ppnAmount: number;
  total: number;
  status: string;
}

export interface TaxFiscalReportData {
  grossRevenue: number;
  commercialExpenses: number;
  commercialProfit: number;
  pphFinalRatePct: number;
  pphFinalAmount: number;
  netProfitAfterTax: number;
  taxInvoices: TaxInvoiceRow[];
  totalDpp: number;
  totalPpnKeluaran: number;
  totalPpnMasukan: number;
  ppnNetPayable: number;
}

/**
 * Laporan Pajak & Fiskal (PP 55/2022 UMKM) + Arsip Faktur Pajak (Coretax).
 * PENTING: Data Faktur Pajak HANYA terisi dari entri Jurnal Umum yang memiliki
 * akun PPN Masukan (1-107) atau PPN Keluaran (2-105). Jika belum ada entri PPN,
 * daftar Faktur Pajak kosong (tidak membuat faktur fiktif).
 */
export function buildTaxFiscalReport(
  entries: SimpleLedgerSource[],
  bookings: BookingItem[],
  formatBookingCode: (b: BookingItem) => string
): TaxFiscalReportData {
  const journal = buildGeneralJournal(entries);
  const bookingMap = new Map<string, BookingItem>(bookings.map((b) => [b.id, b]));

  const taxInvoices: TaxInvoiceRow[] = [];
  let totalPpnKeluaran = 0;
  let totalPpnMasukan = 0;
  let seqKeluaran = 0;
  let seqMasukan = 0;

  for (const tx of journal) {
    const ppnKeluaranLines = tx.lines.filter((l) => l.accountCode === PPN_KELUARAN_CODE);
    const ppnMasukanLines = tx.lines.filter((l) => l.accountCode === PPN_MASUKAN_CODE);

    const linked = tx.expenseRef?.bookingId
      ? bookingMap.get(tx.expenseRef.bookingId)
      : undefined;
    const txTotalDebit = tx.lines.reduce((s, l) => s + l.debit, 0);
    const txTotalCredit = tx.lines.reduce((s, l) => s + l.credit, 0);

    if (ppnKeluaranLines.length > 0) {
      const ppnAmount = ppnKeluaranLines.reduce(
        (s, l) => s + (l.credit > 0 ? l.credit : l.debit),
        0
      );
      if (ppnAmount > 0) {
        seqKeluaran += 1;
        totalPpnKeluaran += ppnAmount;
        const nonPpnCredits = tx.lines
          .filter((l) => l.accountCode !== PPN_KELUARAN_CODE && l.credit > 0)
          .reduce((s, l) => s + l.credit, 0);
        const dpp = nonPpnCredits > 0 ? nonPpnCredits : Math.max(0, txTotalDebit - ppnAmount);
        const dateCompact = (tx.date || '').replace(/-/g, '') || '00000000';
        const fakturNo =
          tx.expenseRef?.taxInvoiceNumber?.trim() ||
          (linked
            ? `FK-${formatBookingCode(linked)}`
            : `FK-${dateCompact}-${String(seqKeluaran).padStart(3, '0')}`);

        taxInvoices.push({
          fakturNo,
          date: tx.date,
          jenis: 'PPN Keluaran',
          counterparty:
            tx.expenseRef?.taxCounterparty?.trim() ||
            linked?.clientName ||
            'Klien / Pembeli Jasa',
          description: tx.description,
          dpp,
          ppnAmount,
          total: dpp + ppnAmount,
          status: 'Arsip Coretax (Keluaran)',
        });
      }
    }

    if (ppnMasukanLines.length > 0) {
      const ppnAmount = ppnMasukanLines.reduce(
        (s, l) => s + (l.debit > 0 ? l.debit : l.credit),
        0
      );
      if (ppnAmount > 0) {
        seqMasukan += 1;
        totalPpnMasukan += ppnAmount;
        const nonPpnDebits = tx.lines
          .filter((l) => l.accountCode !== PPN_MASUKAN_CODE && l.debit > 0)
          .reduce((s, l) => s + l.debit, 0);
        const dpp = nonPpnDebits > 0 ? nonPpnDebits : Math.max(0, txTotalCredit - ppnAmount);
        const dateCompact = (tx.date || '').replace(/-/g, '') || '00000000';
        const fakturNo =
          tx.expenseRef?.taxInvoiceNumber?.trim() ||
          `FM-${dateCompact}-${String(seqMasukan).padStart(3, '0')}`;

        taxInvoices.push({
          fakturNo,
          date: tx.date,
          jenis: 'PPN Masukan',
          counterparty:
            tx.expenseRef?.taxCounterparty?.trim() || 'Supplier / PKP Penjual',
          description: tx.description,
          dpp,
          ppnAmount,
          total: dpp + ppnAmount,
          status: 'Arsip Coretax (Masukan)',
        });
      }
    }
  }

  // Peredaran bruto (omzet kena PPh Final) tidak memasukkan PPN Keluaran
  const rawIncome = entries
    .filter((e) => e.type === 'income')
    .reduce((s, e) => s + e.amount, 0);
  const grossRevenue = Math.max(0, rawIncome - totalPpnKeluaran);
  const rawExpense = entries
    .filter((e) => e.type === 'expense')
    .reduce((s, e) => s + e.amount, 0);
  const commercialExpenses = Math.max(0, rawExpense - totalPpnMasukan);
  const commercialProfit = grossRevenue - commercialExpenses;
  const pphFinalRate = 0.005; // PP 55/2022 UMKM PPh Final 0,5%
  const pphFinalAmount = Math.round(grossRevenue * pphFinalRate);
  const netProfitAfterTax = commercialProfit - pphFinalAmount;

  return {
    grossRevenue,
    commercialExpenses,
    commercialProfit,
    pphFinalRatePct: 0.5,
    pphFinalAmount,
    netProfitAfterTax,
    taxInvoices,
    totalDpp: taxInvoices.reduce((s, r) => s + r.dpp, 0),
    totalPpnKeluaran,
    totalPpnMasukan,
    ppnNetPayable: totalPpnKeluaran - totalPpnMasukan,
  };
}

