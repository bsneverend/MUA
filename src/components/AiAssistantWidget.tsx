import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { formatIDR, type ServicePackage } from '../data/studioData';

export interface AiAssistantProps {
  mode: 'public' | 'studio';
  lang: 'id' | 'en';
  brandName: string;
  phone?: string;
  instagram?: string;
  address?: string;
  hours?: string;
  packages?: ServicePackage[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

function getSmartFallbackReply(
  question: string,
  props: AiAssistantProps
): string {
  const q = question.toLowerCase();
  const isEn = props.lang === 'en';
  const brand = props.brandName || 'Make Up Artist Byagnayu';

  if (props.mode === 'studio') {
    if (/(lagu|musik|music|youtube|audio|suara)/i.test(q)) {
      return isEn
        ? 'To change the background music: go to Edit → select "Music & Song" → choose a built-in instrument or "Custom Song (YouTube Link)", paste a public YouTube URL, click "Tes Lagu" to preview, then click Save. You can also toggle music anytime using the sound button next to ID | EN.'
        : 'Untuk mengganti musik latar: buka menu Edit → pilih bagian "Musik & Lagu" → pilih instrumen bawaan atau "Lagu Custom (Link YouTube)", tempel link YouTube publik, klik "Tes Lagu" untuk mencoba, lalu klik Simpan. Musik juga bisa dinyalakan/dimatikan kapan saja lewat tombol speaker di sebelah ID | EN.';
    }
    if (/(grafik|laba rugi|profit|loss|beda|selisih|2-101|dp)/i.test(q)) {
      return isEn
        ? 'Why Cash Flow Chart and Profit & Loss can differ: under SAK EMKM accounting, a client\'s 50% DP is recorded as Cash Inflow (Bank Mandiri 1-102) and Liability (2-101 Unearned Revenue). It moves to Revenue (4-1xx) in Profit & Loss automatically once Final Payment (Pelunasan) is posted.'
        : 'Kenapa Grafik Arus Kas dan Laba Rugi bisa berbeda: sesuai SAK EMKM, DP 50% klien masuk ke Kas Bank Mandiri (1-102) dan dicatat di akun Liabilitas 2-101 (Pendapatan Diterima Dimuka). Begitu Pelunasan diposting, seluruh nilai kontrak otomatis berpindah ke Pendapatan Usaha (4-1xx) di Laba Rugi.';
    }
    if (/(jurnal|posting|keuangan|finance|akuntansi|pdf|cetak|pajak|ppn)/i.test(q)) {
      return isEn
        ? 'In Finance: 1) Choose Period (Daily, Weekly, Monthly, Quarterly, Semester, Yearly, Custom, or All). 2) Use "New Journal Entry" to record balanced Debit/Credit entries (you can also use the AI journal helper or upload a receipt). 3) Switch views between General Journal, Balance Sheet, P&L, Cash Flow, Ledgers, Trial Balance, and Tax. 4) Use the bottom Print panel to export a complete PDF.'
        : 'Di menu Keuangan: 1) Pilih Periode (Harian, Mingguan, Bulanan, Kuartalan, Semester, Tahunan, Custom, atau Semua). 2) Klik "Entri Jurnal" untuk mencatat Debit & Kredit seimbang (bisa pakai bantuan AI / upload foto bukti). 3) Pilih jenis laporan di dropdown (Jurnal Umum, Neraca, Laba Rugi, Arus Kas, Buku Besar, Neraca Saldo, Pajak). 4) Cetak PDF di panel paling bawah.';
    }
    if (/(booking|jadwal|bentrok|invoice|wa|whatsapp|klien|client)/i.test(q)) {
      return isEn
        ? 'In Bookings: the system automatically prevents overlapping date/time slots based on package duration. Update DP or Final Payment status directly in the table, print/send the English PDF Invoice to the client\'s WhatsApp, and click "Posting" manually once paid to record it into Finance.'
        : 'Di menu Booking: sistem otomatis mencegah jadwal bentrok sesuai tanggal, jam, dan durasi paket. Anda bisa ubah status DP/Pelunasan langsung di tabel, cetak atau kirim Invoice PDF ke WhatsApp klien, lalu klik tombol "Posting" secara manual saat sudah lunas agar masuk ke Jurnal Keuangan.';
    }
    if (/(inventory|stok|restock|kosmetik|kit)/i.test(q)) {
      return isEn
        ? 'In Inventory: items are flagged as Restock only when stock reaches 0 (minimum threshold is 1 pcs). You can also sync restock purchases directly from Journal Entries and print the Inventory PDF report.'
        : 'Di menu Inventory: produk otomatis berstatus Restock saat stok habis (0 pcs, batas minimal 1 pcs). Pembelian restock bisa langsung disinkronkan dari Entri Jurnal, dan laporan stok dapat dicetak ke PDF.';
    }
    if (/(backup|sinkron|sync|cloud|restore|json|profile|login)/i.test(q)) {
      return isEn
        ? 'In Profile: click "Sync Cloud" to push/verify data with Firestore (byagnayu-mua-db), or use "Download .json" to save a full offline backup and "Restore .json" to recover anytime. Only your authorized Google account can sign in to Studio Admin.'
        : 'Di menu Profile: klik "Sinkron Cloud" untuk menyinkronkan data dengan Firestore (byagnayu-mua-db), atau gunakan "Unduh .json" untuk backup data lengkap dan "Restore .json" untuk memulihkan kapan saja. Akses login Studio Admin hanya dibuka untuk akun Google resmi Anda.';
    }
    return isEn
      ? `I'm the ${brand} Studio AI Assistant. Ask me about Bookings & Invoices, Double-Booking rules, Finance & SAK EMKM Journals, Inventory, YouTube Music, or Cloud Backup.`
      : `Halo! Saya Asisten AI Studio ${brand}. Tanyakan kendala apa saja seputar Booking & Invoice WA, Jadwal Bentrok, Jurnal & Laporan Keuangan, Inventory, Ganti Lagu YouTube, atau Backup Cloud.`;
  }

  // Public Website concierge fallback
  if (/(harga|paket|price|pricelist|biaya|tarif|layanan|service)/i.test(q)) {
    const list = (props.packages || [])
      .slice(0, 6)
      .map((p) => `• ${p.name}: ${formatIDR(p.price)}${p.duration ? ` (${p.duration})` : ''}`)
      .join('\n');
    return isEn
      ? `Here are our signature makeup packages:\n${list || 'Please check the Services section on this page.'}\n\nTo lock your date, a 50% Down Payment (DP) is required. Tap "Book Now" to reserve!`
      : `Berikut daftar paket makeup kami:\n${list || 'Silakan lihat bagian Layanan pada halaman ini.'}\n\nUntuk mengunci slot tanggal, diperlukan DP 50%. Klik tombol "Reservasi" untuk memesan jadwal Anda!`;
  }
  if (/(dp|bayar|transfer|rekening|pelunasan|payment|cancel|refund)/i.test(q)) {
    return isEn
      ? 'Booking Payment Policy:\n• 50% Down Payment (DP) is required to lock your slot (non-refundable upon cancellation).\n• Final settlement is due H-1 before 17:00 WIB.\n• Official transfer: Bank Mandiri · I Gusti Agung Ayu Iswara · 1450015803519.'
      : 'Ketentuan Pembayaran Reservasi:\n• Wajib DP 50% untuk mengunci slot jadwal (DP hangus / tidak dapat direfund jika dicancel).\n• Pelunasan wajib H-1 sebelum acara maks. pukul 17.00 WIB.\n• Transfer resmi: Bank Mandiri · I Gusti Agung Ayu Iswara · 1450015803519.';
  }
  if (/(bentrok|jadwal|slot|tanggal|jam|book|reservasi|pesan|cara)/i.test(q)) {
    return isEn
      ? 'How to book:\n1. Click "Reserve / Book Now" and choose your preferred package, date, and time.\n2. Our system automatically checks for schedule conflicts — if a time slot is already taken, you\'ll be notified right away to choose another available time.\n3. Confirm your booking via WhatsApp.'
      : 'Cara reservasi:\n1. Klik tombol "Reservasi" lalu pilih paket, tanggal, dan jam acara.\n2. Sistem otomatis mengecek ketersediaan jadwal — jika tanggal & jam sudah terisi klien lain, akan muncul pemberitahuan agar Anda memilih jam lain yang tersedia.\n3. Lanjutkan konfirmasi melalui WhatsApp.';
  }
  if (/(lokasi|alamat|maps|wa|whatsapp|kontak|ig|instagram|jam|buka|contact|location)/i.test(q)) {
    const lines = [
      props.address ? `${isEn ? 'Location' : 'Lokasi'}: ${props.address}` : '',
      props.hours ? `${isEn ? 'Hours' : 'Jam Operasional'}: ${props.hours}` : '',
      props.phone ? `WhatsApp: ${props.phone}` : '',
      props.instagram ? `Instagram: ${props.instagram}` : '',
    ].filter(Boolean);
    return isEn
      ? `You can reach ${brand} directly via the Profile section at the bottom of the page:\n${lines.join('\n')}`
      : `Anda dapat menghubungi ${brand} langsung melalui bagian Profile di bawah halaman:\n${lines.join('\n')}`;
  }
  if (/(musik|lagu|audio|suara|bahasa|language|music)/i.test(q)) {
    return isEn
      ? 'You can toggle background music using the speaker icon at the top right, and switch between Indonesian (ID) and English (EN) right beside it.'
      : 'Anda bisa menyalakan/mematikan musik latar lewat tombol ikon suara di pojok kanan atas, serta mengganti bahasa Indonesia (ID) / Inggris (EN) tepat di sebelahnya.';
  }

  return isEn
    ? `Hello! Welcome to ${brand}. I can help you with makeup packages & prices, booking steps, DP/payment policy, or studio location & WhatsApp contact. How may I assist you?`
    : `Halo! Selamat datang di ${brand}. Saya siap membantu seputar paket & harga makeup, cara reservasi, ketentuan DP/pembayaran, atau lokasi & kontak WhatsApp studio. Ada yang bisa saya bantu?`;
}

export const AiAssistantWidget: React.FC<AiAssistantProps> = (props) => {
  const { mode, lang, brandName } = props;
  const isEn = lang === 'en';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text:
        mode === 'studio'
          ? isEn
            ? `Hi! I'm your ${brandName} Studio AI Assistant. Need help with Bookings, Finance, Music, or Settings?`
            : `Halo! Saya Asisten AI Studio ${brandName}. Ada kendala di Booking, Keuangan, Musik, atau Pengaturan? Tanyakan di sini.`
          : isEn
          ? `Hello! Welcome to ${brandName}. Ask me about packages, availability, DP policy, or studio contact.`
          : `Halo! Selamat datang di ${brandName}. Tanyakan seputar paket & harga, jadwal reservasi, ketentuan DP, atau lokasi studio.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  // Update welcome greeting if language changes and only welcome message exists
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [
          {
            id: 'welcome',
            role: 'assistant',
            text:
              mode === 'studio'
                ? isEn
                  ? `Hi! I'm your ${brandName} Studio AI Assistant. Need help with Bookings, Finance, Music, or Settings?`
                  : `Halo! Saya Asisten AI Studio ${brandName}. Ada kendala di Booking, Keuangan, Musik, atau Pengaturan? Tanyakan di sini.`
                : isEn
                ? `Hello! Welcome to ${brandName}. Ask me about packages, availability, DP policy, or studio contact.`
                : `Halo! Selamat datang di ${brandName}. Tanyakan seputar paket & harga, jadwal reservasi, ketentuan DP, atau lokasi studio.`,
          },
        ];
      }
      return prev;
    });
  }, [isEn, mode, brandName]);

  const quickPrompts =
    mode === 'studio'
      ? isEn
        ? [
            'How to post a journal?',
            'Why is Chart different from P&L?',
            'How to add YouTube music?',
            'How to backup database?',
          ]
        : [
            'Cara posting jurnal?',
            'Kenapa grafik beda dgn Laba Rugi?',
            'Cara ganti lagu YouTube?',
            'Cara backup & sinkron cloud?',
          ]
      : isEn
      ? [
          'Packages & Pricing',
          'How to book & DP policy',
          'Location & WhatsApp',
          'Schedule conflict check',
        ]
      : [
          'Paket & Harga',
          'Cara reservasi & DP',
          'Lokasi & WhatsApp',
          'Cek jadwal bentrok',
        ];

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!rawText) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          lang,
          message: text,
          history: nextHistory
            .filter((m) => m.id !== 'welcome')
            .slice(-8)
            .map((m) => ({ role: m.role, text: m.text })),
          context: {
            brandName: props.brandName,
            phone: props.phone,
            instagram: props.instagram,
            address: props.address,
            hours: props.hours,
            packages: (props.packages || []).map((p) => ({
              name: p.name,
              price: formatIDR(p.price),
              duration: p.duration,
            })),
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data.reply === 'string' && data.reply.trim()) {
          setMessages((prev) => [
            ...prev,
            { id: `a-${Date.now()}`, role: 'assistant', text: data.reply.trim() },
          ]);
          setLoading(false);
          return;
        }
      }
    } catch {
      // Fallback below
    }

    const fallbackText = getSmartFallbackReply(text, props);
    setMessages((prev) => [
      ...prev,
      { id: `a-${Date.now()}`, role: 'assistant', text: fallbackText },
    ]);
    setLoading(false);
  };

  const handleReset = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text:
          mode === 'studio'
            ? isEn
              ? `Hi! I'm your ${brandName} Studio AI Assistant. Need help with Bookings, Finance, Music, or Settings?`
              : `Halo! Saya Asisten AI Studio ${brandName}. Ada kendala di Booking, Keuangan, Musik, atau Pengaturan? Tanyakan di sini.`
            : isEn
            ? `Hello! Welcome to ${brandName}. Ask me about packages, availability, DP policy, or studio contact.`
            : `Halo! Selamat datang di ${brandName}. Tanyakan seputar paket & harga, jadwal reservasi, ketentuan DP, atau lokasi studio.`,
      },
    ]);
  };

  return (
    <div className={`ai-assistant-root ${mode === 'studio' ? 'is-studio' : 'is-public'}`}>
      {open && (
        <div
          className="ai-chat-panel"
          role="dialog"
          aria-label={isEn ? 'AI Assistant' : 'Asisten AI'}
        >
          <div className="ai-chat-header">
            <div className="ai-chat-title-wrap">
              <span className="ai-chat-badge-icon">
                <Sparkles size={14} />
              </span>
              <div>
                <div className="ai-chat-title">
                  {isEn ? 'AI Assistant' : 'Asisten AI'}
                </div>
                <div className="ai-chat-subtitle">
                  {mode === 'studio'
                    ? isEn
                      ? 'Studio Help & Guide'
                      : 'Bantuan & Panduan Studio'
                    : isEn
                    ? 'Concierge & Booking Help'
                    : 'Bantuan Layanan & Reservasi'}
                </div>
              </div>
            </div>
            <div className="ai-chat-header-actions">
              <button
                type="button"
                className="ai-chat-icon-btn"
                onClick={handleReset}
                title={isEn ? 'Reset chat' : 'Ulangi percakapan'}
                aria-label={isEn ? 'Reset chat' : 'Ulangi percakapan'}
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                className="ai-chat-icon-btn"
                onClick={() => setOpen(false)}
                title={isEn ? 'Close' : 'Tutup'}
                aria-label={isEn ? 'Close AI Assistant' : 'Tutup Asisten AI'}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="ai-chat-body" ref={scrollRef}>
            {messages.map((m) => (
              <div key={m.id} className={`ai-chat-msg is-${m.role}`}>
                <div className="ai-chat-bubble">{m.text}</div>
              </div>
            ))}
            {loading && (
              <div className="ai-chat-msg is-assistant">
                <div className="ai-chat-bubble is-typing">
                  {isEn ? 'Thinking...' : 'Mengetik...'}
                </div>
              </div>
            )}
          </div>

          <div className="ai-chat-chips">
            {quickPrompts.map((chip) => (
              <button
                key={chip}
                type="button"
                className="ai-chat-chip"
                onClick={() => void handleSend(chip)}
                disabled={loading}
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            className="ai-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
          >
            <input
              type="text"
              className="ai-chat-input"
              placeholder={
                isEn ? 'Ask any question...' : 'Tulis pertanyaan atau kendala...'
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              className="ai-chat-send-btn"
              disabled={loading || !input.trim()}
              aria-label={isEn ? 'Send message' : 'Kirim pesan'}
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        className={`ai-fab-btn ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={isEn ? 'Open AI Assistant' : 'Buka Asisten AI'}
        title={isEn ? 'AI Assistant' : 'Asisten AI'}
      >
        {open ? <X size={18} /> : <Sparkles size={16} />}
        <span className="ai-fab-label">{open ? (isEn ? 'Close' : 'Tutup') : 'AI Help'}</span>
        {!open && <MessageCircle size={13} className="ai-fab-subicon" />}
      </button>
    </div>
  );
};
