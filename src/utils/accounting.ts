import type { BookingItem, ExpenseItem } from '../data/studioData';

export type AccountGroup = 'Aset' | 'Liabilitas' | 'Ekuitas' | 'Pendapatan' | 'Beban';
export type NormalBalance = 'debit' | 'credit';

export interface AccountDef {
  code: string;
  name: string;
  group: AccountGroup;
  normalBalance: NormalBalance;
}

/**
 * Bagan Akun (Chart of Accounts) standar akuntansi Indonesia (SAK EMKM)
 * disesuaikan untuk bisnis jasa Make-Up Artist.
 */
export const INDONESIAN_COA: AccountDef[] = [
  // ASET (1-xxxx)
  { code: '1-101', name: 'Kas & Bank Mandiri', group: 'Aset', normalBalance: 'debit' },
  { code: '1-102', name: 'Piutang Usaha (Klien)', group: 'Aset', normalBalance: 'debit' },
  { code: '1-103', name: 'Persediaan Kosmetik & Pro-Kit', group: 'Aset', normalBalance: 'debit' },
  { code: '1-201', name: 'Peralatan & Perlengkapan Studio', group: 'Aset', normalBalance: 'debit' },

  // LIABILITAS (2-xxxx)
  { code: '2-101', name: 'Pendapatan Diterima Dimuka (DP Klien)', group: 'Liabilitas', normalBalance: 'credit' },
  { code: '2-102', name: 'Utang Usaha', group: 'Liabilitas', normalBalance: 'credit' },

  // EKUITAS (3-xxxx)
  { code: '3-101', name: 'Modal Pemilik', group: 'Ekuitas', normalBalance: 'credit' },

  // PENDAPATAN (4-xxxx)
  { code: '4-101', name: 'Pendapatan Jasa Makeup', group: 'Pendapatan', normalBalance: 'credit' },
  { code: '4-102', name: 'Pendapatan Lain-lain', group: 'Pendapatan', normalBalance: 'credit' },

  // BEBAN (5-xxxx)
  { code: '5-101', name: 'Beban Restock Kosmetik & Perlengkapan', group: 'Beban', normalBalance: 'debit' },
  { code: '5-102', name: 'Beban Peralatan & Studio', group: 'Beban', normalBalance: 'debit' },
  { code: '5-103', name: 'Beban Transportasi & Akomodasi', group: 'Beban', normalBalance: 'debit' },
  { code: '5-104', name: 'Beban Pemasaran & Promosi', group: 'Beban', normalBalance: 'debit' },
  { code: '5-105', name: 'Beban Operasional Lain-lain', group: 'Beban', normalBalance: 'debit' },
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
 * Memetakan transaksi kas masuk/keluar ke akun Debit & Kredit standar SAK EMKM.
 */
export function mapEntryToAccounts(entry: SimpleLedgerSource): {
  debitCode: string;
  creditCode: string;
} {
  const cashCode = '1-101'; // Kas & Bank Mandiri
  const descLower = (entry.description || '').toLowerCase();

  if (entry.type === 'income') {
    const isBookingIncome =
      Boolean(entry.expenseRef?.bookingId) ||
      descLower.includes('dp ') ||
      descLower.includes('pelunasan') ||
      descLower.includes('transfer klien');

    if (descLower.includes('dp 50%') && !descLower.includes('pelunasan')) {
      // DP klien diakui sebagai Pendapatan Diterima Dimuka (2-101)
      return { debitCode: cashCode, creditCode: '2-101' };
    }
    return {
      debitCode: cashCode,
      creditCode: isBookingIncome ? '4-101' : '4-102',
    };
  }

  // Pengeluaran / Beban
  switch (entry.category) {
    case 'Restock Kosmetik':
      return { debitCode: '5-101', creditCode: cashCode };
    case 'Studio & Peralatan':
      return { debitCode: '5-102', creditCode: cashCode };
    case 'Transport & Akomodasi':
      return { debitCode: '5-103', creditCode: cashCode };
    case 'Marketing':
      return { debitCode: '5-104', creditCode: cashCode };
    default:
      return { debitCode: '5-105', creditCode: cashCode };
  }
}

export function buildGeneralJournal(
  entries: SimpleLedgerSource[]
): GeneralJournalTransaction[] {
  return [...entries]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .map((entry) => {
      const { debitCode, creditCode } = mapEntryToAccounts(entry);
      const debitAcc = getAccount(debitCode);
      const creditAcc = getAccount(creditCode);
      return {
        id: entry.id,
        sourceId: entry.sourceId,
        date: entry.date,
        description: entry.description,
        category: entry.category,
        type: entry.type,
        amount: entry.amount,
        receiptImage: entry.receiptImage,
        expenseRef: entry.expenseRef,
        lines: [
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
        ],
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
