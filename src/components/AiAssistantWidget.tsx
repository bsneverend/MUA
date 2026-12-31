import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Mic,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { formatIDR, type ServicePackage } from '../data/studioData';
import { compressFileToDataUrl } from '../utils/cloudSync';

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

interface PendingAttachment {
  name: string;
  mimeType: string;
  kind: 'image' | 'file' | 'audio';
  dataUrl?: string;
  textContent?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachment?: {
    name: string;
    kind: 'image' | 'file' | 'audio';
    previewUrl?: string;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSmartFallbackReply(
  question: string,
  props: AiAssistantProps,
  attachment?: PendingAttachment | null
): string {
  const q = question.toLowerCase();
  const isEn = props.lang === 'en';
  const brand = props.brandName || 'Make Up Artist Byagnayu';

  if (attachment && !question.trim()) {
    if (props.mode === 'studio') {
      if (attachment.kind === 'image') {
        return isEn
          ? `Photo "${attachment.name}" received! If this is a receipt/transfer proof, you can upload it directly in Finance → New Journal Entry to auto-fill your journal. Or type your question about this screenshot and I'll guide you.`
          : `Foto "${attachment.name}" sudah diterima! Jika ini bukti transaksi/struk, Anda juga bisa langsung unggah di Keuangan → Entri Jurnal untuk posting otomatis. Atau ketik kendala pada foto ini agar saya bantu.`;
      }
      if (attachment.kind === 'audio') {
        return isEn
          ? `Voice note "${attachment.name}" received! For instant voice-to-text, try Chrome or Safari dictation, or type a short keyword about your question.`
          : `Pesan suara "${attachment.name}" sudah diterima! Anda juga bisa mengetik singkat kendala Anda agar langsung saya pandu.`;
      }
      return isEn
        ? `File "${attachment.name}" received! Tell me what you'd like to check or do with this file (e.g. Restore JSON backup in Profile, or Journal import in Finance).`
        : `File "${attachment.name}" sudah diterima! Beri tahu apa yang ingin dibantu dengan file ini (mis. Restore backup .json di menu Profile, atau pencatatan jurnal di Keuangan).`;
    }
    return isEn
      ? `Thank you for sharing "${attachment.name}"! For personalized makeup look consultation or direct booking with ${brand}, feel free to ask your question here or contact us via WhatsApp in the Profile section.`
      : `Terima kasih sudah melampirkan "${attachment.name}"! Untuk konsultasi look makeup atau reservasi langsung dengan ${brand}, silakan tulis pertanyaan Anda atau hubungi WhatsApp kami di bagian Profile.`;
  }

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
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [mediaNotice, setMediaNotice] = useState('');
  const [recording, setRecording] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text:
        mode === 'studio'
          ? isEn
            ? `Hi! I'm your ${brandName} Studio AI Assistant. Type, upload a photo/file, or use voice if you need help.`
            : `Halo! Saya Asisten AI Studio ${brandName}. Ketik pesan, unggah foto/file, atau gunakan suara (voice) jika ada kendala.`
          : isEn
          ? `Hello! Welcome to ${brandName}. Type, share a look photo/file, or use voice to ask about packages, availability, or booking.`
          : `Halo! Selamat datang di ${brandName}. Ketik pesan, unggah foto/file inspirasi, atau gunakan suara untuk tanya paket, jadwal, atau reservasi.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore
      }
    };
  }, []);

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
                  ? `Hi! I'm your ${brandName} Studio AI Assistant. Type, upload a photo/file, or use voice if you need help.`
                  : `Halo! Saya Asisten AI Studio ${brandName}. Ketik pesan, unggah foto/file, atau gunakan suara (voice) jika ada kendala.`
                : isEn
                ? `Hello! Welcome to ${brandName}. Type, share a look photo/file, or use voice to ask about packages, availability, or booking.`
                : `Halo! Selamat datang di ${brandName}. Ketik pesan, unggah foto/file inspirasi, atau gunakan suara untuk tanya paket, jadwal, atau reservasi.`,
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

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMediaNotice('');

    if (file.size > 4_200_000) {
      setMediaNotice(
        isEn
          ? 'File is larger than 4 MB. Please choose a smaller file.'
          : 'Ukuran file melebihi 4 MB. Silakan pilih file yang lebih kecil.'
      );
      return;
    }

    const mime = file.type || 'application/octet-stream';
    if (mime.startsWith('image/')) {
      try {
        const dataUrl = await compressFileToDataUrl(file, 900, 0.78);
        setAttachment({
          name: file.name,
          mimeType: 'image/jpeg',
          kind: 'image',
          dataUrl,
        });
      } catch {
        setMediaNotice(
          isEn ? 'Unable to read image file.' : 'Gagal membaca file foto.'
        );
      }
      return;
    }

    if (
      mime === 'application/pdf' ||
      mime.startsWith('audio/')
    ) {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachment({
          name: file.name,
          mimeType: mime,
          kind: mime.startsWith('audio/') ? 'audio' : 'file',
          dataUrl: String(reader.result || ''),
        });
      };
      reader.onerror = () => {
        setMediaNotice(isEn ? 'Unable to read file.' : 'Gagal membaca file.');
      };
      reader.readAsDataURL(file);
      return;
    }

    // Plain text / CSV / JSON / Markdown
    try {
      const textContent = (await file.text()).slice(0, 12000);
      setAttachment({
        name: file.name,
        mimeType: mime,
        kind: 'file',
        textContent,
      });
    } catch {
      setMediaNotice(
        isEn
          ? 'Supported files: Photos (JPG/PNG), PDF, TXT, CSV, JSON, or Audio.'
          : 'File yang didukung: Foto (JPG/PNG), PDF, TXT, CSV, JSON, atau Audio.'
      );
    }
  };

  const handleToggleVoice = async () => {
    setMediaNotice('');

    if (recording) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore
      }
      setRecording(false);
      return;
    }

    // Primary: Browser Speech-to-Text (instant dictation in ID / EN)
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = isEn ? 'en-US' : 'id-ID';
        rec.interimResults = true;
        rec.continuous = false;
        const baseInput = input.trim();

        rec.onresult = (ev) => {
          let transcript = '';
          for (let i = 0; i < ev.results.length; i++) {
            transcript += ev.results[i][0].transcript;
          }
          const combined = baseInput ? `${baseInput} ${transcript.trim()}` : transcript.trim();
          setInput(combined);
        };
        rec.onerror = (ev) => {
          setRecording(false);
          if (ev.error === 'not-allowed') {
            setMediaNotice(
              isEn
                ? 'Microphone permission denied. Please allow mic access in browser settings.'
                : 'Izin mikrofon ditolak. Aktifkan akses mikrofon di pengaturan browser.'
            );
          }
        };
        rec.onend = () => {
          setRecording(false);
        };

        recognitionRef.current = rec;
        rec.start();
        setRecording(true);
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

    // Fallback: Audio clip recording via MediaRecorder
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(audioChunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          const reader = new FileReader();
          reader.onload = () => {
            setAttachment({
              name: isEn ? 'Voice message.webm' : 'Pesan suara.webm',
              mimeType: blob.type || 'audio/webm',
              kind: 'audio',
              dataUrl: String(reader.result || ''),
            });
          };
          reader.readAsDataURL(blob);
          setRecording(false);
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
        setRecording(true);
        return;
      } catch {
        setMediaNotice(
          isEn
            ? 'Microphone permission denied or unavailable.'
            : 'Izin mikrofon ditolak atau tidak tersedia di perangkat ini.'
        );
        return;
      }
    }

    setMediaNotice(
      isEn
        ? 'Voice input is not supported on this browser.'
        : 'Input suara tidak didukung di browser ini.'
    );
  };

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    const currentAttachment = rawText ? null : attachment;
    if ((!text && !currentAttachment) || loading) return;

    if (recording) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setRecording(false);
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text:
        text ||
        (currentAttachment
          ? isEn
            ? `Sent ${currentAttachment.name}`
            : `Mengirim ${currentAttachment.name}`
          : ''),
      ...(currentAttachment
        ? {
            attachment: {
              name: currentAttachment.name,
              kind: currentAttachment.kind,
              previewUrl:
                currentAttachment.kind === 'image' ? currentAttachment.dataUrl : undefined,
            },
          }
        : {}),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!rawText) {
      setInput('');
      setAttachment(null);
      setMediaNotice('');
    }
    setLoading(true);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          lang,
          message: text,
          attachment: currentAttachment
            ? {
                name: currentAttachment.name,
                mimeType: currentAttachment.mimeType,
                dataUrl: currentAttachment.dataUrl,
                textContent: currentAttachment.textContent,
              }
            : undefined,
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

    const fallbackText = getSmartFallbackReply(text, props, currentAttachment);
    setMessages((prev) => [
      ...prev,
      { id: `a-${Date.now()}`, role: 'assistant', text: fallbackText },
    ]);
    setLoading(false);
  };

  const handleReset = () => {
    setAttachment(null);
    setMediaNotice('');
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text:
          mode === 'studio'
            ? isEn
              ? `Hi! I'm your ${brandName} Studio AI Assistant. Type, upload a photo/file, or use voice if you need help.`
              : `Halo! Saya Asisten AI Studio ${brandName}. Ketik pesan, unggah foto/file, atau gunakan suara (voice) jika ada kendala.`
            : isEn
            ? `Hello! Welcome to ${brandName}. Type, share a look photo/file, or use voice to ask about packages, availability, or booking.`
            : `Halo! Selamat datang di ${brandName}. Ketik pesan, unggah foto/file inspirasi, atau gunakan suara untuk tanya paket, jadwal, atau reservasi.`,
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
                      ? 'Studio Help · Photo, File & Voice'
                      : 'Bantuan Studio · Foto, File & Suara'
                    : isEn
                    ? 'Concierge · Photo, File & Voice'
                    : 'Bantuan · Foto, File & Suara'}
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
                <div className="ai-chat-bubble">
                  {m.attachment && (
                    <div className="ai-msg-attach">
                      {m.attachment.previewUrl ? (
                        <img
                          src={m.attachment.previewUrl}
                          alt={m.attachment.name}
                          className="ai-msg-thumb"
                        />
                      ) : (
                        <span className="ai-msg-file-pill">
                          {m.attachment.kind === 'audio' ? (
                            <Mic size={12} />
                          ) : (
                            <FileText size={12} />
                          )}
                          <span>{m.attachment.name}</span>
                        </span>
                      )}
                    </div>
                  )}
                  {m.text}
                </div>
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

          {(attachment || recording || mediaNotice) && (
            <div className="ai-chat-attach-bar">
              {recording && (
                <span className="ai-voice-recording-pill">
                  <span className="ai-voice-dot" />
                  {isEn ? 'Listening... tap mic to stop' : 'Mendengarkan... klik mikrofon untuk berhenti'}
                </span>
              )}
              {attachment && (
                <div className="ai-pending-chip">
                  {attachment.kind === 'image' && attachment.dataUrl ? (
                    <img
                      src={attachment.dataUrl}
                      alt={attachment.name}
                      className="ai-pending-thumb"
                    />
                  ) : attachment.kind === 'audio' ? (
                    <Mic size={13} />
                  ) : attachment.kind === 'image' ? (
                    <ImageIcon size={13} />
                  ) : (
                    <FileText size={13} />
                  )}
                  <span className="ai-pending-name">{attachment.name}</span>
                  <button
                    type="button"
                    className="ai-pending-remove"
                    onClick={() => setAttachment(null)}
                    aria-label={isEn ? 'Remove attachment' : 'Hapus lampiran'}
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
              {mediaNotice && <div className="ai-media-notice">{mediaNotice}</div>}
            </div>
          )}

          <form
            className="ai-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,.txt,.csv,.json,.md,audio/*"
              onChange={(e) => void handleFileSelected(e)}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              className="ai-chat-tool-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              title={isEn ? 'Upload photo or file' : 'Unggah foto atau file'}
              aria-label={isEn ? 'Upload photo or file' : 'Unggah foto atau file'}
            >
              <Paperclip size={15} />
            </button>
            <button
              type="button"
              className={`ai-chat-tool-btn ${recording ? 'is-recording' : ''}`}
              onClick={() => void handleToggleVoice()}
              disabled={loading}
              title={
                recording
                  ? isEn
                    ? 'Stop voice input'
                    : 'Hentikan suara'
                  : isEn
                  ? 'Voice input'
                  : 'Input suara (Voice)'
              }
              aria-label={isEn ? 'Voice input' : 'Input suara'}
            >
              {recording ? <Square size={13} /> : <Mic size={15} />}
            </button>
            <input
              type="text"
              className="ai-chat-input"
              placeholder={
                recording
                  ? isEn
                    ? 'Speak now...'
                    : 'Silakan bicara...'
                  : isEn
                  ? 'Ask, attach photo/file, or speak...'
                  : 'Tanya, unggah foto/file, atau bicara...'
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              className="ai-chat-send-btn"
              disabled={loading || (!input.trim() && !attachment)}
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
        <span className="ai-fab-label">{open ? (isEn ? 'Close' : 'Tutup') : isEn ? 'AI Help' : 'Bantuan AI'}</span>
        {!open && <MessageCircle size={13} className="ai-fab-subicon" />}
      </button>
    </div>
  );
};
