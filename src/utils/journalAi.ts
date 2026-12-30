import type { ExpenseItem, StoredJournalLine } from '../data/studioData';
import {
  COA_MAP,
  PPN_KELUARAN_CODE,
  PPN_MASUKAN_CODE,
  getAccount,
} from './accounting';

export interface JournalAiSuggestion {
  date?: string;
  description: string;
  lines: StoredJournalLine[];
  explanation: string;
  taxInvoiceNumber?: string;
  taxCounterparty?: string;
  source: 'gemini' | 'smart-engine';
  needsVisionApiKey?: boolean;
  error?: string;
}

/**
 * Menentukan jenis transaksi (income/expense) dan kategori ringkas secara otomatis
 * murni dari akun-akun Debit & Kredit yang dipilih user (tanpa tab pemisah manual).
 */
export function inferJournalClassification(lines: StoredJournalLine[]): {
  type: 'income' | 'expense';
  category: ExpenseItem['category'];
  badgeLabel: string;
  hasBookingIncomeAccount: boolean;
  hasInventoryAccount: boolean;
  hasPpnAccount: boolean;
} {
  const debitLines = lines.filter((l) => (Number(l.debit) || 0) > 0);
  const creditLines = lines.filter((l) => (Number(l.credit) || 0) > 0);
  const allCodes = lines.map((l) => l.accountCode);

  const hasPpnAccount = allCodes.some(
    (c) => c === PPN_MASUKAN_CODE || c === PPN_KELUARAN_CODE
  );

  const hasRevenueCredit =
    creditLines.some((l) => l.accountCode.startsWith('4-')) ||
    (debitLines.length === 0 &&
      creditLines.length === 0 &&
      allCodes.some((c) => c.startsWith('4-')));

  const hasDpCredit =
    creditLines.some((l) => l.accountCode === '2-101') ||
    (debitLines.length === 0 &&
      creditLines.length === 0 &&
      allCodes.includes('2-101'));

  const hasCapitalCredit = creditLines.some((l) => l.accountCode === '3-101');
  const hasExpenseDebit =
    debitLines.some((l) => l.accountCode.startsWith('5-')) ||
    allCodes.some((c) => c.startsWith('5-'));

  const hasBookingIncomeAccount = hasRevenueCredit || hasDpCredit;

  const hasInventoryAccount = allCodes.some((c) =>
    ['5-101', '1-104', '5-102', '1-201'].includes(c)
  );

  // Tentukan income vs expense dari akun
  const isIncome =
    (hasRevenueCredit || hasDpCredit || hasCapitalCredit) && !hasExpenseDebit;
  const type: 'income' | 'expense' = isIncome ? 'income' : 'expense';

  // Tentukan kategori ringkas dari akun Debit utama
  let category: ExpenseItem['category'] = 'Lainnya';
  if (isIncome) {
    category = 'Pemasukan Lainnya';
  } else if (allCodes.some((c) => c === '5-101' || c === '1-104')) {
    category = 'Restock Kosmetik';
  } else if (allCodes.some((c) => c === '5-102' || c === '1-201' || c === '1-105')) {
    category = 'Studio & Peralatan';
  } else if (allCodes.includes('5-103')) {
    category = 'Transport & Akomodasi';
  } else if (allCodes.includes('5-104')) {
    category = 'Marketing';
  }

  // Label informatif yang tampil di UI berdasarkan akun yang dipakai
  let badgeLabel = 'Jurnal Umum';
  const onlyCashBank =
    allCodes.length >= 2 &&
    allCodes.every((c) => c === '1-101' || c === '1-102');
  if (onlyCashBank) {
    badgeLabel = 'Mutasi Kas & Bank';
  } else if (hasRevenueCredit) {
    badgeLabel = 'Pendapatan / Pemasukan';
  } else if (hasDpCredit) {
    badgeLabel = 'Uang Muka / DP Klien';
  } else if (hasCapitalCredit) {
    badgeLabel = 'Setoran Modal Pemilik';
  } else if (allCodes.includes('3-102')) {
    badgeLabel = 'Prive / Penarikan Pemilik';
  } else if (hasExpenseDebit) {
    badgeLabel = 'Beban / Pengeluaran';
  } else if (allCodes.some((c) => c.startsWith('1-2'))) {
    badgeLabel = 'Pembelian Aset Tetap';
  } else if (allCodes.some((c) => c.startsWith('2-'))) {
    badgeLabel = 'Transaksi Utang / Kewajiban';
  }

  if (hasPpnAccount) {
    badgeLabel = `${badgeLabel} · PPN (Coretax)`;
  }

  return {
    type,
    category,
    badgeLabel,
    hasBookingIncomeAccount,
    hasInventoryAccount,
    hasPpnAccount,
  };
}

/**
 * Parse angka nominal bahasa Indonesia (mis. "2,5jt", "1.500.000", "500rb", "150k", "Rp 750.000")
 */
function extractAmounts(text: string): Array<{ value: number; index: number; raw: string }> {
  const results: Array<{ value: number; index: number; raw: string }> = [];
  // Abaikan pola nomor faktur pajak & persen agar tidak dianggap nominal uang
  const sanitized = text
    .replace(/\b\d{3}\.\d{3}-\d{2}\.\d{6,9}\b/g, (m) => ' '.repeat(m.length))
    .replace(/\b\d+(?:[.,]\d+)?\s*%/g, (m) => ' '.repeat(m.length))
    .replace(/\b[1-5]-\d{3}\b/g, (m) => ' '.repeat(m.length));

  const regex =
    /(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(juta|jt|ribu|rb|k|miliar|m)?\b/gi;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(sanitized)) !== null) {
    const rawNum = match[1];
    const unit = (match[2] || '').toLowerCase();

    // Lewati angka kecil tanpa satuan (mis. "2 botol", "11", "1 tahun")
    if (!unit && !rawNum.includes('.') && !rawNum.includes(',') && Number(rawNum) < 1000) {
      continue;
    }

    let num = 0;
    if (unit === 'jt' || unit === 'juta') {
      num = parseFloat(rawNum.replace(/\./g, '').replace(',', '.')) * 1_000_000;
    } else if (unit === 'rb' || unit === 'ribu' || unit === 'k') {
      num = parseFloat(rawNum.replace(/\./g, '').replace(',', '.')) * 1_000;
    } else if (unit === 'miliar' || unit === 'm') {
      num = parseFloat(rawNum.replace(/\./g, '').replace(',', '.')) * 1_000_000_000;
    } else {
      // Format ribuan Indonesia: 1.500.000 atau 1,500,000
      const clean = rawNum.replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.');
      num = parseFloat(clean);
    }

    if (Number.isFinite(num) && num >= 100) {
      results.push({ value: Math.round(num), index: match.index, raw: match[0] });
    }
  }
  return results;
}

function detectPaymentAccount(text: string): string {
  const t = text.toLowerCase();
  if (/(utang|hutang|tempo|belum bayar|belum lunas|kredit supplier|ngutang|paylater)/i.test(t)) {
    return '2-102';
  }
  if (/(tunai|cash|uang kas|kas kecil|kas studio|petty cash)/i.test(t)) {
    return '1-101';
  }
  return '1-102'; // Default: Bank Mandiri (Rekening Usaha)
}

function detectExpenseOrAssetAccount(text: string): string {
  const t = text.toLowerCase();
  if (/(penyusutan|depresiasi)/i.test(t)) return '5-109';
  if (/(admin bank|biaya transfer|biaya admin|biaya bank|materai)/i.test(t)) return '5-108';
  if (/(gaji|fee asisten|asisten|hairdo|hijabdo|kru|tim mua|upah|honor)/i.test(t)) return '5-107';
  if (/(listrik|pln|token|air|pdam|wifi|internet|indihome|pulsa|kuota)/i.test(t)) return '5-106';
  if (/(sewa dibayar dimuka|sewa 1 tahun|sewa tahunan|kontrak setahun)/i.test(t)) return '1-106';
  if (/(sewa studio|sewa tempat|sewa ruang|sewa ruko|kost studio)/i.test(t)) return '5-105';
  if (/(iklan|ads|meta ads|ig ads|tiktok ads|endorse|marketing|promosi|brosur|konten)/i.test(t)) return '5-104';
  if (/(transport|bensin|bbm|pertamax|tol|parkir|grab|gojek|taxi|taksi|tiket|pesawat|hotel|akomodasi|ongkir|kurir|pengiriman)/i.test(t)) {
    return '5-103';
  }
  if (/(ring light|lampu studio|meja rias|kursi|cermin|koper mua|kamera|ac studio|renovasi|beli peralatan|aset peralatan|laptop|ipad|hp studio)/i.test(t)) {
    return /(servis|service|perbaikan|perawatan|cuci brush|maintenance)/i.test(t)
      ? '5-102'
      : '1-201';
  }
  if (/(servis|perbaikan|perawatan alat|cuci alat|alat makeup|brush|kuas|hair dryer|catokan)/i.test(t)) {
    return '5-102';
  }
  if (/(kapas|tisu|tissue|spons|sponge|cotton bud|micellar|habis pakai|perlengkapan studio)/i.test(t)) {
    return '1-105';
  }
  if (/(persediaan kosmetik|stok persediaan|aset persediaan)/i.test(t)) {
    return '1-104';
  }
  if (/(kosmetik|makeup|make up|restock|foundation|lipstik|lip|bedak|powder|blush|eyeshadow|mascara|primer|setting spray|skincare|bulu mata|eyelash|dior|chanel|armani|charlotte|nars|mac|sephora|sociolla)/i.test(t)) {
    return '5-101';
  }
  return '5-110';
}

function detectRevenueAccount(text: string): string {
  const t = text.toLowerCase();
  if (/(dp|down payment|uang muka|booking fee|tanda jadi)/i.test(t)) {
    return '2-101';
  }
  if (/(home service|transport klien|biaya transport klien|ongkos jalan)/i.test(t)) {
    return '4-103';
  }
  if (/(wisuda|graduation|party|pesta|lamaran|engagement|editorial|photoshoot|prewed|prewedding|event|bridesmaid|regular)/i.test(t)) {
    return '4-102';
  }
  if (/(bridal|pengantin|akad|resepsi|wedding|nikah|makeup|jasa mua|klien|pelunasan)/i.test(t)) {
    return '4-101';
  }
  return '4-104';
}

/**
 * Mesin Asisten Akuntansi SAK EMKM lokal (instan & selalu tersedia sebagai fallback maupun mode cepat).
 */
export function suggestJournalLocally(promptText: string): JournalAiSuggestion {
  const raw = promptText.trim();
  const t = raw.toLowerCase();
  const amounts = extractAmounts(raw);
  const primaryAmount = amounts[0]?.value || 0;

  // Ekstrak No. Faktur Pajak jika disebutkan (format 010.000-26.00000001 atau FP-xxx)
  const fakturMatch = raw.match(/\b(\d{3}\.\d{3}-\d{2}\.\d{6,9}|(?:FP|FK|FM)-[A-Z0-9-]+)\b/i);
  const taxInvoiceNumber = fakturMatch ? fakturMatch[1] : undefined;

  // Ekstrak lawan transaksi (PT/CV/Toko/dari/ke ...)
  const cpMatch = raw.match(/\b((?:PT|CV|UD|Toko)\s+[A-Za-z0-9.&' -]{2,40})/i);
  const taxCounterparty = cpMatch ? cpMatch[1].trim() : undefined;

  // Cek PPN & tarif (default 11%, mendukung 12% jika disebut)
  const hasPpn = /\bppn\b|pajak pertambahan nilai|faktur pajak/i.test(t);
  const ppnRateMatch = t.match(/ppn\s*(\d{1,2})\s*%/i);
  const ppnRate = ppnRateMatch ? Number(ppnRateMatch[1]) / 100 : 0.11;
  const isPpnInclusive = /(termasuk ppn|include ppn|incl\.?\s*ppn|sudah termasuk ppn)/i.test(t);

  // 1. Mutasi antar Kas Tunai & Bank Mandiri (Tarik tunai / Setor tunai)
  if (/(tarik tunai|ambil uang di bank|atm|pindah dari bank ke kas)/i.test(t)) {
    return {
      description: raw,
      lines: [
        { accountCode: '1-101', debit: primaryAmount, credit: 0 },
        { accountCode: '1-102', debit: 0, credit: primaryAmount },
      ],
      explanation:
        'Tarik tunai memindahkan dana dari Bank Mandiri (1-102, Kredit) ke Kas Tunai Studio (1-101, Debit).',
      source: 'smart-engine',
    };
  }
  if (/(setor tunai|setor kas ke bank|pindah dari kas ke bank|nabung ke bank)/i.test(t)) {
    return {
      description: raw,
      lines: [
        { accountCode: '1-102', debit: primaryAmount, credit: 0 },
        { accountCode: '1-101', debit: 0, credit: primaryAmount },
      ],
      explanation:
        'Setor tunai menambah saldo Bank Mandiri (1-102, Debit) dan mengurangi Kas Tunai Studio (1-101, Kredit).',
      source: 'smart-engine',
    };
  }

  // 2. Modal Pemilik / Prive
  if (/(setor modal|tambah modal|modal awal|investasi pemilik)/i.test(t)) {
    const dest = /(tunai|cash)/i.test(t) ? '1-101' : '1-102';
    return {
      description: raw,
      lines: [
        { accountCode: dest, debit: primaryAmount, credit: 0 },
        { accountCode: '3-101', debit: 0, credit: primaryAmount },
      ],
      explanation: `Setoran modal menambah ${getAccount(dest).name} (Debit) dan Modal Pemilik 3-101 (Kredit).`,
      source: 'smart-engine',
    };
  }
  if (/(prive|tarik pribadi|keperluan pribadi|ambil pribadi)/i.test(t)) {
    const src = /(tunai|cash)/i.test(t) ? '1-101' : '1-102';
    return {
      description: raw,
      lines: [
        { accountCode: '3-102', debit: primaryAmount, credit: 0 },
        { accountCode: src, debit: 0, credit: primaryAmount },
      ],
      explanation: `Penarikan pribadi pemilik dicatat pada Prive Pemilik 3-102 (Debit) dan mengurangi ${getAccount(src).name} (Kredit).`,
      source: 'smart-engine',
    };
  }

  // 3. Penyusutan Peralatan
  if (/(penyusutan|depresiasi)/i.test(t)) {
    return {
      description: raw,
      lines: [
        { accountCode: '5-109', debit: primaryAmount, credit: 0 },
        { accountCode: '1-202', debit: 0, credit: primaryAmount },
      ],
      explanation:
        'Beban Penyusutan Peralatan (5-109) dicatat di Debit dengan lawan Akumulasi Penyusutan Peralatan (1-202) di Kredit.',
      source: 'smart-engine',
    };
  }

  // 4. Pembayaran Utang / Pajak
  if (/(bayar utang|bayar hutang|lunasi utang|pelunasan utang|bayar supplier)/i.test(t)) {
    const src = detectPaymentAccount(t) === '1-101' ? '1-101' : '1-102';
    const debtAcc = /(bank|cicilan|pinjaman)/i.test(t) ? '2-201' : '2-102';
    return {
      description: raw,
      lines: [
        { accountCode: debtAcc, debit: primaryAmount, credit: 0 },
        { accountCode: src, debit: 0, credit: primaryAmount },
      ],
      explanation: `Pembayaran utang mengurangi ${getAccount(debtAcc).name} (Debit) dan ${getAccount(src).name} (Kredit).`,
      source: 'smart-engine',
    };
  }
  if (/(bayar pajak|setor pajak|bayar pph|setor pph|bayar ppn|setor ppn)/i.test(t)) {
    const src = /(tunai|cash)/i.test(t) ? '1-101' : '1-102';
    const taxAcc = /ppn/i.test(t) ? PPN_KELUARAN_CODE : '2-104';
    return {
      description: raw,
      lines: [
        { accountCode: taxAcc, debit: primaryAmount, credit: 0 },
        { accountCode: src, debit: 0, credit: primaryAmount },
      ],
      explanation: `Setoran pajak mengurangi kewajiban ${getAccount(taxAcc).name} (Debit) dari ${getAccount(src).name} (Kredit).`,
      taxInvoiceNumber,
      taxCounterparty,
      source: 'smart-engine',
    };
  }

  // 5. Pendapatan / Penerimaan Klien (Masuk)
  const isIncomeHint =
    /(terima|diterima|pendapatan|omzet|masuk|transfer klien|transfer dari|bayar dp|dp klien|pelunasan klien|penjualan|jasa bridal|jasa makeup|ppn keluaran)/i.test(
      t
    ) && !/(beli|pembelian|bayar sewa|bayar gaji|bayar listrik|bayar iklan|restock|ppn masukan)/i.test(t);

  if (isIncomeHint) {
    const revAcc = detectRevenueAccount(t);
    const hasBothCashBank =
      /(tunai|cash)/i.test(t) && /(bank|transfer|mandiri|qris)/i.test(t) && amounts.length >= 2;
    const isReceivable = /(piutang|belum dibayar|tempo|tagihan klien)/i.test(t);
    const receiveAcc = isReceivable
      ? '1-103'
      : /(tunai|cash)/i.test(t)
      ? '1-101'
      : '1-102';

    if (hasBothCashBank) {
      const a1 = amounts[0].value;
      const a2 = amounts[1].value;
      const cashFirst = t.indexOf('tunai') >= 0 || t.indexOf('cash') >= 0
        ? Math.min(
            t.indexOf('tunai') >= 0 ? t.indexOf('tunai') : 9999,
            t.indexOf('cash') >= 0 ? t.indexOf('cash') : 9999
          ) <
          Math.min(
            t.indexOf('bank') >= 0 ? t.indexOf('bank') : 9999,
            t.indexOf('transfer') >= 0 ? t.indexOf('transfer') : 9999
          )
        : true;
      const total = a1 + a2;
      return {
        description: raw,
        lines: [
          { accountCode: cashFirst ? '1-101' : '1-102', debit: a1, credit: 0 },
          { accountCode: cashFirst ? '1-102' : '1-101', debit: a2, credit: 0 },
          { accountCode: revAcc, debit: 0, credit: total },
        ],
        explanation: `Penerimaan terbagi ke Kas Tunai (1-101) dan Bank Mandiri (1-102) di sisi Debit, dengan lawan ${getAccount(revAcc).name} (${revAcc}) di sisi Kredit.`,
        source: 'smart-engine',
      };
    }

    if (hasPpn) {
      const dpp = isPpnInclusive
        ? Math.round(primaryAmount / (1 + ppnRate))
        : primaryAmount;
      const ppn = isPpnInclusive
        ? primaryAmount - dpp
        : Math.round(dpp * ppnRate);
      const total = dpp + ppn;
      return {
        description: raw,
        lines: [
          { accountCode: receiveAcc, debit: total, credit: 0 },
          { accountCode: revAcc, debit: 0, credit: dpp },
          { accountCode: PPN_KELUARAN_CODE, debit: 0, credit: ppn },
        ],
        explanation: `Penerimaan dengan PPN ${Math.round(ppnRate * 100)}%: ${getAccount(receiveAcc).name} di Debit sebesar total, sedangkan ${getAccount(revAcc).name} (DPP) dan PPN Keluaran (2-105) di Kredit (otomatis masuk arsip Faktur Pajak Coretax).`,
        taxInvoiceNumber,
        taxCounterparty,
        source: 'smart-engine',
      };
    }

    return {
      description: raw,
      lines: [
        { accountCode: receiveAcc, debit: primaryAmount, credit: 0 },
        { accountCode: revAcc, debit: 0, credit: primaryAmount },
      ],
      explanation: `Penerimaan dicatat pada ${getAccount(receiveAcc).name} (${receiveAcc}) di Debit dan ${getAccount(revAcc).name} (${revAcc}) di Kredit.`,
      source: 'smart-engine',
    };
  }

  // 6. Pengeluaran / Pembelian (termasuk split multi-beban, split kas+bank, dan PPN Masukan)
  const payAcc = detectPaymentAccount(t);
  const expAcc = detectExpenseOrAssetAccount(t);

  // Deteksi pembayaran split Kas Tunai + Bank Mandiri (2 akun Kredit)
  const hasSplitCashBank =
    /(tunai|cash)/i.test(t) && /(bank|transfer|mandiri|qris)/i.test(t) && amounts.length >= 2;

  if (hasSplitCashBank && !hasPpn) {
    const a1 = amounts[0].value;
    const a2 = amounts[1].value;
    const total = a1 + a2;
    return {
      description: raw,
      lines: [
        { accountCode: expAcc, debit: total, credit: 0 },
        { accountCode: '1-101', debit: 0, credit: a1 },
        { accountCode: '1-102', debit: 0, credit: a2 },
      ],
      explanation: `Pembayaran campuran dicatat pada ${getAccount(expAcc).name} (${expAcc}) di Debit, lalu Kas Tunai (1-101) dan Bank Mandiri (1-102) di sisi Kredit.`,
      source: 'smart-engine',
    };
  }

  // Deteksi transaksi gabungan 2 beban dalam 1 kalimat ("... dan ..."), mis. kosmetik 1jt dan transport 200rb
  const splitParts = raw.split(/\s+(?:dan|\+|serta)\s+/i);
  if (splitParts.length >= 2 && !hasPpn && amounts.length >= 2) {
    const acc1 = detectExpenseOrAssetAccount(splitParts[0]);
    const acc2 = detectExpenseOrAssetAccount(splitParts.slice(1).join(' '));
    const amt1 = extractAmounts(splitParts[0])[0]?.value || amounts[0].value;
    const amt2 = extractAmounts(splitParts.slice(1).join(' '))[0]?.value || amounts[1].value;
    if (acc1 !== acc2 && amt1 > 0 && amt2 > 0) {
      return {
        description: raw,
        lines: [
          { accountCode: acc1, debit: amt1, credit: 0 },
          { accountCode: acc2, debit: amt2, credit: 0 },
          { accountCode: payAcc, debit: 0, credit: amt1 + amt2 },
        ],
        explanation: `Jurnal majemuk: ${getAccount(acc1).name} (${acc1}) dan ${getAccount(acc2).name} (${acc2}) di sisi Debit, dibayar melalui ${getAccount(payAcc).name} (${payAcc}) di sisi Kredit.`,
        source: 'smart-engine',
      };
    }
  }

  // Deteksi pembelian dengan PPN Masukan (1-107)
  if (hasPpn) {
    const dpp = isPpnInclusive
      ? Math.round(primaryAmount / (1 + ppnRate))
      : primaryAmount;
    const ppn = isPpnInclusive
      ? primaryAmount - dpp
      : Math.round(dpp * ppnRate);
    const total = dpp + ppn;

    return {
      description: raw,
      lines: [
        { accountCode: expAcc, debit: dpp, credit: 0 },
        { accountCode: PPN_MASUKAN_CODE, debit: ppn, credit: 0 },
        { accountCode: payAcc, debit: 0, credit: total },
      ],
      explanation: `Pembelian dengan PPN Masukan ${Math.round(ppnRate * 100)}%: ${getAccount(expAcc).name} (DPP) dan PPN Masukan (1-107) di Debit, lalu ${getAccount(payAcc).name} (${payAcc}) di Kredit (otomatis masuk arsip Faktur Pajak Coretax).`,
      taxInvoiceNumber,
      taxCounterparty,
      source: 'smart-engine',
    };
  }

  return {
    description: raw,
    lines: [
      { accountCode: expAcc, debit: primaryAmount, credit: 0 },
      { accountCode: payAcc, debit: 0, credit: primaryAmount },
    ],
    explanation: `Transaksi dicatat pada ${getAccount(expAcc).name} (${expAcc}) di Debit dan ${getAccount(payAcc).name} (${payAcc}) di Kredit.`,
    source: 'smart-engine',
  };
}

const ID_MONTH_MAP: Record<string, string> = {
  jan: '01',
  januari: '01',
  feb: '02',
  februari: '02',
  mar: '03',
  maret: '03',
  apr: '04',
  april: '04',
  mei: '05',
  may: '05',
  jun: '06',
  juni: '06',
  jul: '07',
  juli: '07',
  agu: '08',
  agt: '08',
  agustus: '08',
  aug: '08',
  sep: '09',
  sept: '09',
  september: '09',
  okt: '10',
  oktober: '10',
  oct: '10',
  nov: '11',
  november: '11',
  des: '12',
  desember: '12',
  dec: '12',
};

export function extractIsoDateFromText(text: string): string | undefined {
  const iso = text.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (iso) return iso[0];

  const dmy = text.match(/\b(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](20\d{2})\b/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  const named = text.match(
    /\b(0?[1-9]|[12]\d|3[01])\s+(januari|jan|februari|feb|maret|mar|april|apr|mei|may|juni|jun|juli|jul|agustus|agu|agt|aug|september|sept|sep|oktober|okt|oct|november|nov|desember|des|dec)\s+(20\d{2})\b/i
  );
  if (named) {
    const mm = ID_MONTH_MAP[named[2].toLowerCase()];
    if (mm) return `${named[3]}-${mm}-${named[1].padStart(2, '0')}`;
  }

  if (/\bkemarin\b/i.test(text)) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }
  return undefined;
}

/**
 * Meminta saran jurnal ke endpoint AI server (/api/suggest-journal).
 * Jika server menggunakan Gemini Vision API, foto bukti/nota otomatis dibaca
 * (tanggal, keterangan, akun Debit/Kredit, nominal, & PPN).
 * Jika belum dikonfigurasi untuk teks, otomatis fallback ke mesin SAK EMKM lokal.
 */
export async function requestJournalAiSuggestion(
  prompt: string,
  receiptImage?: string
): Promise<JournalAiSuggestion> {
  const cleanPrompt = prompt.trim();
  try {
    const res = await fetch('/api/suggest-journal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: cleanPrompt,
        ...(receiptImage ? { receiptImage } : {}),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.needsVisionApiKey && !cleanPrompt) {
        return {
          description: '',
          lines: [],
          explanation: '',
          source: 'smart-engine',
          needsVisionApiKey: true,
          error:
            data.error ||
            'Scan foto bukti otomatis membutuhkan GEMINI_API_KEY aktif di server.',
        };
      }
      if (data && Array.isArray(data.lines) && data.lines.length >= 2) {
        const validLines: StoredJournalLine[] = data.lines
          .filter(
            (l: unknown): l is StoredJournalLine =>
              Boolean(l) &&
              typeof (l as StoredJournalLine).accountCode === 'string' &&
              COA_MAP.has((l as StoredJournalLine).accountCode)
          )
          .map((l: StoredJournalLine) => ({
            accountCode: l.accountCode,
            debit: Math.max(0, Math.round(Number(l.debit) || 0)),
            credit: Math.max(0, Math.round(Number(l.credit) || 0)),
          }));
        if (validLines.length >= 2) {
          const parsedDate =
            typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date.trim())
              ? data.date.trim()
              : extractIsoDateFromText(cleanPrompt);
          return {
            date: parsedDate,
            description: String(data.description || cleanPrompt).trim() || cleanPrompt,
            lines: validLines,
            explanation: String(data.explanation || 'Saran akun SAK EMKM dari Asisten AI.'),
            taxInvoiceNumber: data.taxInvoiceNumber ? String(data.taxInvoiceNumber) : undefined,
            taxCounterparty: data.taxCounterparty ? String(data.taxCounterparty) : undefined,
            source: data.source === 'gemini' ? 'gemini' : 'smart-engine',
          };
        }
      }
      if (data?.error && !cleanPrompt) {
        return {
          description: '',
          lines: [],
          explanation: '',
          source: 'smart-engine',
          error: String(data.error),
        };
      }
    }
  } catch {
    if (receiptImage && !cleanPrompt) {
      return {
        description: '',
        lines: [],
        explanation: '',
        source: 'smart-engine',
        error: 'Gagal menghubungi server untuk membaca bukti foto. Silakan coba lagi.',
      };
    }
  }

  const local = suggestJournalLocally(cleanPrompt);
  return {
    ...local,
    date: extractIsoDateFromText(cleanPrompt),
  };
}
