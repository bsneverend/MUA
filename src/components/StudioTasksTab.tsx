import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Film,
  HardDrive,
  Image as ImageIcon,
  Link2,
  ListTodo,
  MessageCircle,
  Plus,
  Repeat,
  Send,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  SiteContent,
  SocialContentPost,
  StudioTaskCategory,
  StudioTaskItem,
} from '../data/studioData';
import type { AdminLang } from '../utils/adminI18n';
import { compressFileToDataUrl } from '../utils/cloudSync';
import {
  STUDIO_DRIVE_FOLDERS,
  archiveBlobToStudioFolder,
} from '../services/googleDrive';
import { GoogleDriveArchivePanel } from './GoogleDriveArchivePanel';
import { WhatsAppAutoReplyPanel } from './WhatsAppAutoReplyPanel';

interface StudioTasksTabProps {
  adminLang?: AdminLang;
  userEmail?: string;
  siteContent: SiteContent;
  instagramHandle?: string;
  tasks: StudioTaskItem[];
  posts: SocialContentPost[];
  onSaveTasks: (next: StudioTaskItem[]) => void;
  onSavePosts: (next: SocialContentPost[]) => void;
}

type WorkSection = 'schedule' | 'instagram' | 'drive' | 'whatsapp';

const IG_CREDS_STORAGE_KEY = 'byagnayu_ig_creds_v1';

const TASK_CATEGORIES: StudioTaskCategory[] = [
  'Konten Muse',
  'Foto Produk',
  'Reels / Video',
  'Class Make Up',
  'Persiapan Klien',
  'Admin & Lainnya',
];

const TASK_CATEGORY_EN_MAP: Record<StudioTaskCategory, string> = {
  'Konten Muse': 'Muse Content',
  'Foto Produk': 'Product Photo',
  'Reels / Video': 'Reels / Video',
  'Class Make Up': 'Makeup Class',
  'Persiapan Klien': 'Client Preparation',
  'Admin & Lainnya': 'Admin & Others',
};

function getTaskCategoryLabel(cat: StudioTaskCategory, isEn: boolean): string {
  return isEn ? TASK_CATEGORY_EN_MAP[cat] || cat : cat;
}

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const StudioTasksTab: React.FC<StudioTasksTabProps> = ({
  adminLang = 'id',
  userEmail,
  siteContent,
  instagramHandle = '@makeupartist.byagnayu',
  tasks,
  posts,
  onSaveTasks,
  onSavePosts,
}) => {
  const isEn = adminLang === 'en';

  // Clean 3-section workspace switcher
  const [activeSection, setActiveSection] = useState<WorkSection>('schedule');

  // --- Schedule / Tasks State ---
  const [taskFilter, setTaskFilter] = useState<'all' | 'weekly' | 'open' | 'done'>('all');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [calYear, setCalYear] = useState<number>(() => new Date().getFullYear());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [newTask, setNewTask] = useState({
    title: '',
    category: 'Konten Muse' as StudioTaskCategory,
    dueDate: getTodayIso(),
    dueTime: '10:00',
    repeatWeekly: true,
    notes: '',
  });

  // --- Instagram Connection State ---
  const [serverIgConfigured, setServerIgConfigured] = useState(false);
  const [showIgConfig, setShowIgConfig] = useState(false);
  const [showPostForm, setShowPostForm] = useState(true);
  const [igUserId, setIgUserId] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(IG_CREDS_STORAGE_KEY) || '{}');
      return saved.igUserId || '';
    } catch {
      return '';
    }
  });
  const [igAccessToken, setIgAccessToken] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(IG_CREDS_STORAGE_KEY) || '{}');
      return saved.igAccessToken || '';
    } catch {
      return '';
    }
  });
  const [igSavedNotice, setIgSavedNotice] = useState('');

  useEffect(() => {
    fetch('/api/ig-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.serverConfigured) setServerIgConfigured(true);
      })
      .catch(() => {});
  }, []);

  const isIgConnected = serverIgConfigured || Boolean(igUserId.trim() && igAccessToken.trim());

  // --- Content Upload & Auto-Post State ---
  const [postDraft, setPostDraft] = useState({
    title: '',
    mediaType: 'IMAGE' as 'IMAGE' | 'REELS',
    mediaUrl: '',
    caption: '',
    linkedTaskId: '',
    autoPostIg: true,
    archiveToDrive: false,
    driveFolder: STUDIO_DRIVE_FOLDERS.contentMuse as string,
  });
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredTasks = useMemo(() => {
    return [...tasks]
      .filter((t) => {
        if (taskFilter === 'weekly') return Boolean(t.repeatWeekly);
        if (taskFilter === 'open') return t.status !== 'Selesai';
        if (taskFilter === 'done') return t.status === 'Selesai';
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Selesai' && b.status !== 'Selesai') return 1;
        if (a.status !== 'Selesai' && b.status === 'Selesai') return -1;
        return (a.dueDate || '').localeCompare(b.dueDate || '');
      });
  }, [tasks, taskFilter]);

  const todayIso = getTodayIso();

  const yearCalendar = useMemo(() => {
    const getWeekday = (iso: string): number => {
      const [y, m, d] = iso.split('-').map(Number);
      if (!y || !m || !d) return -1;
      return new Date(y, m - 1, d).getDay();
    };

    const tasksByDate: Record<string, StudioTaskItem[]> = {};
    const yearTaskIds = new Set<string>();
    const months: Array<{
      monthIndex: number;
      name: string;
      cells: Array<{ day: number | null; iso: string | null; isSunday: boolean }>;
      monthTaskCount: number;
    }> = [];

    for (let m = 0; m < 12; m++) {
      const firstDayWeekday = new Date(calYear, m, 1).getDay();
      const daysInMonth = new Date(calYear, m + 1, 0).getDate();
      const monthName = new Date(calYear, m, 1).toLocaleDateString(
        isEn ? 'en-US' : 'id-ID',
        { month: 'long' }
      );
      const monthIds = new Set<string>();
      const cells: Array<{ day: number | null; iso: string | null; isSunday: boolean }> = [];

      for (let i = 0; i < firstDayWeekday; i++) {
        cells.push({ day: null, iso: null, isSunday: i === 0 });
      }
      for (let day = 1; day <= daysInMonth; day++) {
        const iso = `${calYear}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dow = new Date(calYear, m, day).getDay();
        const dayItems: StudioTaskItem[] = [];

        for (const t of filteredTasks) {
          if (t.dueDate === iso) {
            dayItems.push(t);
            monthIds.add(t.id);
            yearTaskIds.add(t.id);
          } else if (
            t.repeatWeekly &&
            t.dueDate &&
            iso >= t.dueDate &&
            getWeekday(t.dueDate) === dow
          ) {
            dayItems.push(t);
            monthIds.add(t.id);
            yearTaskIds.add(t.id);
          }
        }
        if (dayItems.length > 0) {
          tasksByDate[iso] = dayItems;
        }
        cells.push({ day, iso, isSunday: dow === 0 });
      }
      while (cells.length % 7 !== 0) {
        cells.push({ day: null, iso: null, isSunday: cells.length % 7 === 0 });
      }

      months.push({
        monthIndex: m,
        name: monthName,
        cells,
        monthTaskCount: monthIds.size,
      });
    }

    return { months, tasksByDate, yearTaskCount: yearTaskIds.size };
  }, [calYear, filteredTasks, isEn]);

  const displayedTasks = useMemo(() => {
    if (selectedDate) {
      return yearCalendar.tasksByDate[selectedDate] || [];
    }
    return filteredTasks;
  }, [selectedDate, yearCalendar.tasksByDate, filteredTasks]);

  const weekdays = isEn
    ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
    : ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;
    const item: StudioTaskItem = {
      id: `TSK-${Date.now()}`,
      title: newTask.title.trim(),
      category: newTask.category,
      dueDate: newTask.dueDate || getTodayIso(),
      dueTime: newTask.dueTime || '10:00',
      repeatWeekly: newTask.repeatWeekly,
      status: 'Belum',
      notes: newTask.notes.trim(),
      createdAt: Date.now(),
    };
    onSaveTasks([item, ...tasks]);
    setNewTask({
      title: '',
      category: newTask.category,
      dueDate: getTodayIso(),
      dueTime: '10:00',
      repeatWeekly: true,
      notes: '',
    });
    setShowTaskForm(false);
  };

  const handleCycleTaskStatus = (id: string) => {
    const nextOrder: Record<StudioTaskItem['status'], StudioTaskItem['status']> = {
      Belum: 'Proses',
      Proses: 'Selesai',
      Selesai: 'Belum',
    };
    onSaveTasks(
      tasks.map((t) => (t.id === id ? { ...t, status: nextOrder[t.status] } : t))
    );
  };

  const handleDeleteTask = (id: string) => {
    onSaveTasks(tasks.filter((t) => t.id !== id));
  };

  const handleSaveIgCreds = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(
        IG_CREDS_STORAGE_KEY,
        JSON.stringify({
          igUserId: igUserId.trim(),
          igAccessToken: igAccessToken.trim(),
        })
      );
      setIgSavedNotice(
        isEn
          ? 'Instagram Graph API connection saved on this device.'
          : 'Koneksi Instagram Graph API tersimpan di perangkat ini.'
      );
      setTimeout(() => setIgSavedNotice(''), 3500);
      setShowIgConfig(false);
    } catch {
      // Ignore storage quota
    }
  };

  const handleMediaFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPublishNotice(null);

    if (file.type.startsWith('image/')) {
      try {
        const dataUrl = await compressFileToDataUrl(file, 1080, 0.86);
        setPostDraft((prev) => ({
          ...prev,
          mediaType: 'IMAGE',
          mediaUrl: dataUrl,
          title: prev.title || file.name.replace(/\.[^.]+$/, ''),
        }));
      } catch {
        setPublishNotice({
          ok: false,
          text: isEn ? 'Failed to process photo.' : 'Gagal memproses file foto.',
        });
      }
      return;
    }

    if (file.type.startsWith('video/')) {
      if (file.size > 18 * 1024 * 1024) {
        setPublishNotice({
          ok: false,
          text: isEn
            ? 'Video exceeds 18 MB for direct upload. Please compress under 18 MB or paste a public .mp4 URL.'
            : 'Ukuran video melebihi 18 MB. Kompres video di bawah 18 MB atau tempel link URL .mp4 publik.',
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setPostDraft((prev) => ({
          ...prev,
          mediaType: 'REELS',
          mediaUrl: String(reader.result || ''),
          title: prev.title || file.name.replace(/\.[^.]+$/, ''),
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const publishToInstagramApi = async (post: SocialContentPost): Promise<SocialContentPost> => {
    const res = await fetch('/api/instagram/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mediaType: post.mediaType,
        mediaUrl: post.mediaUrl,
        caption: post.caption,
        igUserId: igUserId.trim() || undefined,
        igAccessToken: igAccessToken.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (data?.ok) {
      return {
        ...post,
        igStatus: 'published',
        igMediaId: data.igMediaId,
        igPermalink: data.igPermalink,
        igError: undefined,
      };
    }
    return {
      ...post,
      igStatus: data?.needsConnection ? 'draft' : 'failed',
      igError: data?.error || (isEn ? 'Failed to post to Instagram.' : 'Gagal posting ke Instagram.'),
    };
  };

  const handleSaveAndPublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postDraft.mediaUrl.trim()) {
      setPublishNotice({
        ok: false,
        text: isEn
          ? 'Please upload a photo/video or paste a media URL first.'
          : 'Unggah foto/video atau tempel link media terlebih dahulu.',
      });
      return;
    }

    setPublishing(true);
    setPublishNotice(null);

    let newPost: SocialContentPost = {
      id: `POST-${Date.now()}`,
      title:
        postDraft.title.trim() ||
        (postDraft.mediaType === 'REELS'
          ? isEn
            ? 'Studio Reels / Video'
            : 'Reels / Video Studio'
          : isEn
          ? 'Studio Feed Photo'
          : 'Feed Foto Studio'),
      mediaType: postDraft.mediaType,
      mediaUrl: postDraft.mediaUrl.trim(),
      caption: postDraft.caption.trim(),
      linkedTaskId: postDraft.linkedTaskId || undefined,
      igStatus: 'draft',
      createdAt: Date.now(),
    };

    if (postDraft.autoPostIg) {
      try {
        newPost = await publishToInstagramApi(newPost);
      } catch {
        newPost = {
          ...newPost,
          igStatus: 'failed',
          igError: isEn
            ? 'Failed to reach Instagram publish endpoint.'
            : 'Gagal terhubung ke server posting Instagram.',
        };
      }
    }

    onSavePosts([newPost, ...posts]);

    if (newPost.linkedTaskId && newPost.igStatus === 'published') {
      onSaveTasks(
        tasks.map((t) =>
          t.id === newPost.linkedTaskId ? { ...t, status: 'Selesai' } : t
        )
      );
    }

    let driveArchiveNote = '';
    if (postDraft.archiveToDrive && postDraft.mediaUrl.startsWith('data:')) {
      try {
        const res = await fetch(postDraft.mediaUrl);
        const blob = await res.blob();
        const ext = postDraft.mediaType === 'REELS' ? 'mp4' : 'jpg';
        const safeName = (newPost.title || 'studio-content')
          .replace(/[^a-zA-Z0-9-_ ]/g, '')
          .trim()
          .replace(/\s+/g, '-')
          .slice(0, 60);
        const { folder } = await archiveBlobToStudioFolder({
          blob,
          fileName: `${safeName || 'content'}-${Date.now()}.${ext}`,
          folderName: postDraft.driveFolder || STUDIO_DRIVE_FOLDERS.contentMuse,
          mimeType: blob.type || (postDraft.mediaType === 'REELS' ? 'video/mp4' : 'image/jpeg'),
          userHint: userEmail || 'makeupartistbyagungayu@gmail.com',
        });
        driveArchiveNote = isEn
          ? ` Archived to Drive → ${folder.name}.`
          : ` Diarsipkan ke Drive → ${folder.name}.`;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        driveArchiveNote = isEn
          ? ` Drive archive note: ${msg}`
          : ` Catatan Drive: ${msg}`;
      }
    }

    if (newPost.igStatus === 'published') {
      setPublishNotice({
        ok: true,
        text:
          (isEn
            ? 'Content saved & published directly to Instagram.'
            : 'Konten berhasil disimpan & langsung terposting ke Instagram.') +
          driveArchiveNote,
      });
    } else if (postDraft.autoPostIg && newPost.igError) {
      setPublishNotice({
        ok: false,
        text:
          (isEn
            ? `Saved in Studio archive. Instagram note: ${newPost.igError}`
            : `Tersimpan di arsip Studio. Catatan Instagram: ${newPost.igError}`) +
          driveArchiveNote,
      });
    } else {
      setPublishNotice({
        ok: true,
        text:
          (isEn
            ? 'Content saved to Studio archive.'
            : 'Konten berhasil disimpan ke arsip Studio.') + driveArchiveNote,
      });
    }

    setPostDraft({
      title: '',
      mediaType: postDraft.mediaType,
      mediaUrl: '',
      caption: '',
      linkedTaskId: '',
      autoPostIg: postDraft.autoPostIg,
      archiveToDrive: postDraft.archiveToDrive,
      driveFolder: postDraft.driveFolder,
    });
    setPublishing(false);
  };

  const handleRetryPublishPost = async (post: SocialContentPost) => {
    setPublishing(true);
    setPublishNotice(null);
    const updated = await publishToInstagramApi(post);
    onSavePosts(posts.map((p) => (p.id === post.id ? updated : p)));
    setPublishNotice({
      ok: updated.igStatus === 'published',
      text:
        updated.igStatus === 'published'
          ? isEn
            ? 'Published to Instagram.'
            : 'Berhasil terposting ke Instagram.'
          : updated.igError || (isEn ? 'Failed to post to Instagram.' : 'Gagal memposting ke Instagram.'),
    });
    setPublishing(false);
  };

  const handleDeletePost = (id: string) => {
    onSavePosts(posts.filter((p) => p.id !== id));
  };

  const handleCopyCaption = (post: SocialContentPost) => {
    navigator.clipboard?.writeText(post.caption || post.title).catch(() => {});
    setCopiedId(post.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const openCount = tasks.filter((t) => t.status !== 'Selesai').length;
  const weeklyCount = tasks.filter((t) => t.repeatWeekly).length;
  const publishedIgCount = posts.filter((p) => p.igStatus === 'published').length;

  return (
    <div className="work-hub-shell">
      {/* Clean Top Workspace Switcher Bar */}
      <div className="work-switcher-bar">
        <div className="work-segmented" role="tablist" aria-label={isEn ? 'Tasks & Work sections' : 'Bagian Tugas & Pekerjaan'}>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'schedule'}
            className={`work-seg-btn ${activeSection === 'schedule' ? 'is-active' : ''}`}
            onClick={() => setActiveSection('schedule')}
          >
            <ListTodo size={15} />
            <span>{isEn ? 'Work Schedule' : 'Jadwal Tugas'}</span>
            {openCount > 0 && <span className="work-seg-pill">{openCount}</span>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'instagram'}
            className={`work-seg-btn ${activeSection === 'instagram' ? 'is-active' : ''}`}
            onClick={() => setActiveSection('instagram')}
          >
            <Camera size={15} />
            <span>{isEn ? 'Content & Instagram' : 'Konten & Instagram'}</span>
            {posts.length > 0 && <span className="work-seg-pill">{posts.length}</span>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'drive'}
            className={`work-seg-btn ${activeSection === 'drive' ? 'is-active' : ''}`}
            onClick={() => setActiveSection('drive')}
          >
            <HardDrive size={15} />
            <span>{isEn ? 'Google Drive Archive' : 'Arsip Google Drive'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'whatsapp'}
            className={`work-seg-btn ${activeSection === 'whatsapp' ? 'is-active' : ''}`}
            onClick={() => setActiveSection('whatsapp')}
          >
            <MessageCircle size={15} />
            <span>{isEn ? 'WA Auto-Reply' : 'Auto-Reply WA'}</span>
          </button>
        </div>

        <div className="work-summary-strip">
          <span>
            <strong>{openCount}</strong> {isEn ? 'active' : 'aktif'}
          </span>
          <span className="work-dot">·</span>
          <span>
            <strong>{weeklyCount}</strong> {isEn ? 'weekly' : 'mingguan'}
          </span>
          <span className="work-dot">·</span>
          <span>
            <strong>{publishedIgCount}</strong> {isEn ? 'IG live' : 'IG tayang'}
          </span>
        </div>
      </div>

      {/* SECTION 1: JADWAL TUGAS & PEKERJAAN */}
      {activeSection === 'schedule' && (
        <section className="panel work-section-panel">
          <div className="panel-header work-panel-header">
            <div>
              <h2 className="panel-title">
                {isEn ? 'Work & Content Schedule' : 'Jadwal Tugas & Pekerjaan'}
              </h2>
              <p className="work-panel-sub">
                {isEn
                  ? 'Weekly muse shoots, product photography, makeup classes & studio tasks.'
                  : 'Jadwal rutin konten muse, foto produk, Class Make Up, dan pekerjaan studio.'}
              </p>
            </div>

            <div className="work-header-controls">
              <select
                className="form-select work-filter-select"
                aria-label={isEn ? 'Filter tasks' : 'Filter tugas'}
                value={taskFilter}
                onChange={(e) =>
                  setTaskFilter(e.target.value as 'all' | 'weekly' | 'open' | 'done')
                }
              >
                <option value="all">{isEn ? 'Filter: All' : 'Filter: Semua'}</option>
                <option value="weekly">{isEn ? 'Filter: Weekly' : 'Filter: Mingguan'}</option>
                <option value="open">{isEn ? 'Filter: Active' : 'Filter: Aktif'}</option>
                <option value="done">{isEn ? 'Filter: Done' : 'Filter: Selesai'}</option>
              </select>

              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => setShowTaskForm((v) => !v)}
              >
                {showTaskForm ? <X size={14} /> : <Plus size={14} />}
                {showTaskForm
                  ? isEn
                    ? 'Close'
                    : 'Tutup'
                  : isEn
                  ? 'Add Task'
                  : 'Tambah Tugas'}
              </button>
            </div>
          </div>

          <div className="panel-body">
            {showTaskForm && (
              <form onSubmit={handleAddTask} className="work-composer-card">
                <div className="form-grid" style={{ gap: 12, marginBottom: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">
                      {isEn ? 'Task / Content Title' : 'Judul Tugas / Rencana Konten'}
                    </label>
                    <input
                      className="form-input"
                      required
                      autoFocus
                      placeholder={
                        isEn
                          ? 'e.g. Weekly Muse Shoot · Bridal Soft Glam'
                          : 'mis. Buat Konten dengan Muse / Foto Produk'
                      }
                      value={newTask.title}
                      onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">{isEn ? 'Category' : 'Kategori'}</label>
                    <select
                      className="form-select"
                      value={newTask.category}
                      onChange={(e) =>
                        setNewTask({ ...newTask, category: e.target.value as StudioTaskCategory })
                      }
                    >
                      {TASK_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {getTaskCategoryLabel(cat, isEn)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-grid" style={{ gap: 12, marginBottom: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">{isEn ? 'Date & Time' : 'Tanggal & Jam'}</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="date"
                        className="form-input"
                        value={newTask.dueDate}
                        onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                      />
                      <input
                        type="time"
                        className="form-input"
                        style={{ width: 112, flexShrink: 0 }}
                        value={newTask.dueTime}
                        onChange={(e) => setNewTask({ ...newTask, dueTime: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">{isEn ? 'Notes (Optional)' : 'Catatan (Opsional)'}</label>
                    <input
                      className="form-input"
                      placeholder={
                        isEn
                          ? 'Muse name, concept, props, class topic...'
                          : 'Nama muse, konsep look, properti, materi class...'
                      }
                      value={newTask.notes}
                      onChange={(e) => setNewTask({ ...newTask, notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="work-composer-footer">
                  <label className="work-checkbox-label">
                    <input
                      type="checkbox"
                      checked={newTask.repeatWeekly}
                      onChange={(e) =>
                        setNewTask({ ...newTask, repeatWeekly: e.target.checked })
                      }
                    />
                    <Repeat size={13} />
                    <span>{isEn ? 'Repeat every week' : 'Jadwal rutin mingguan'}</span>
                  </label>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => setShowTaskForm(false)}
                    >
                      {isEn ? 'Cancel' : 'Batal'}
                    </button>
                    <button type="submit" className="btn-primary btn-sm">
                      <Check size={14} />
                      {isEn ? 'Save Task' : 'Simpan Tugas'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* 12-Month Full-Year Calendar Grid (Januari - Desember) */}
            <div className="work-year-shell">
              <div className="work-year-head">
                <div className="work-cal-title-wrap">
                  <Calendar size={16} />
                  <h3 className="work-year-title">
                    {isEn ? `Calendar ${calYear}` : `Kalender ${calYear}`}
                  </h3>
                  <span className="work-cal-count">
                    {yearCalendar.yearTaskCount} {isEn ? 'activities' : 'aktivitas'}
                  </span>
                </div>
                <div className="work-cal-nav">
                  <button
                    type="button"
                    className="work-cal-nav-btn"
                    aria-label={isEn ? 'Previous year' : 'Tahun sebelumnya'}
                    onClick={() => setCalYear((y) => y - 1)}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    className="work-cal-today-btn"
                    onClick={() => {
                      setCalYear(new Date().getFullYear());
                      setSelectedDate(todayIso);
                    }}
                  >
                    {isEn ? 'Today' : 'Hari Ini'}
                  </button>
                  <button
                    type="button"
                    className="work-cal-nav-btn"
                    aria-label={isEn ? 'Next year' : 'Tahun berikutnya'}
                    onClick={() => setCalYear((y) => y + 1)}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

              <div className="work-year-grid">
                {yearCalendar.months.map((m) => (
                  <div key={m.monthIndex} className="work-year-month-card">
                    <div className="work-year-month-bar">
                      <span>{m.name}</span>
                      {m.monthTaskCount > 0 && (
                        <span className="work-year-month-badge">{m.monthTaskCount}</span>
                      )}
                    </div>
                    <div className="work-year-weekdays">
                      {weekdays.map((wd, i) => (
                        <div
                          key={wd}
                          className={`work-year-wd ${i === 0 ? 'is-sun' : ''}`}
                        >
                          {wd}
                        </div>
                      ))}
                    </div>
                    <div className="work-year-days">
                      {m.cells.map((cell, idx) => {
                        if (!cell.iso || cell.day === null) {
                          return <div key={`e-${m.monthIndex}-${idx}`} className="work-year-day is-empty" />;
                        }
                        const dayTasks = yearCalendar.tasksByDate[cell.iso] || [];
                        const isToday = cell.iso === todayIso;
                        const isSelected = cell.iso === selectedDate;
                        const primaryStatus = dayTasks[0]?.status;
                        return (
                          <button
                            key={cell.iso}
                            type="button"
                            title={
                              dayTasks.length > 0
                                ? dayTasks.map((dt) => dt.title).join(' · ')
                                : undefined
                            }
                            className={`work-year-day ${cell.isSunday ? 'is-sun' : ''} ${
                              isToday ? 'is-today' : ''
                            } ${isSelected ? 'is-selected' : ''} ${
                              dayTasks.length > 0 ? 'has-items' : ''
                            }`}
                            onClick={() =>
                              setSelectedDate((prev) => (prev === cell.iso ? null : cell.iso))
                            }
                          >
                            <span className="work-year-day-num">{cell.day}</span>
                            {dayTasks.length > 0 && (
                              <span
                                className={`work-year-dot ${
                                  primaryStatus === 'Selesai'
                                    ? 'is-done'
                                    : primaryStatus === 'Proses'
                                    ? 'is-progress'
                                    : ''
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="work-agenda-col" style={{ marginTop: 18 }}>
              <div className="work-agenda-bar">
                  <div className="work-agenda-title">
                    {selectedDate
                      ? isEn
                        ? `Activities · ${selectedDate}`
                        : `Aktivitas · ${selectedDate}`
                      : isEn
                      ? 'All Scheduled Activities'
                      : 'Semua Jadwal Aktivitas'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {selectedDate && (
                      <>
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={() => {
                            setNewTask((prev) => ({ ...prev, dueDate: selectedDate }));
                            setShowTaskForm(true);
                          }}
                        >
                          <Plus size={13} />
                          {isEn ? 'Add' : 'Tambah'}
                        </button>
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={() => setSelectedDate(null)}
                        >
                          {isEn ? 'Show All' : 'Semua'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="task-list">
                  {displayedTasks.length === 0 ? (
                    <div className="work-empty-box">
                      <p style={{ margin: '0 0 10px' }}>
                        {selectedDate
                          ? isEn
                            ? `No activities scheduled on ${selectedDate}.`
                            : `Belum ada aktivitas pada ${selectedDate}.`
                          : isEn
                          ? 'No scheduled tasks in this view.'
                          : 'Belum ada jadwal tugas pada tampilan ini.'}
                      </p>
                      {!showTaskForm && (
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={() => {
                            if (selectedDate) {
                              setNewTask((prev) => ({ ...prev, dueDate: selectedDate }));
                            }
                            setShowTaskForm(true);
                          }}
                        >
                          <Plus size={14} />
                          {selectedDate
                            ? isEn
                              ? 'Add on This Date'
                              : 'Tambah di Tanggal Ini'
                            : isEn
                            ? 'Add First Task'
                            : 'Tambah Tugas Pertama'}
                        </button>
                      )}
                    </div>
                  ) : (
                    displayedTasks.map((t) => {
                      const isDone = t.status === 'Selesai';
                      return (
                        <div
                          key={t.id}
                          className={`task-row-card ${isDone ? 'is-done' : ''}`}
                        >
                          <button
                            type="button"
                            className={`task-check-btn ${
                              isDone ? 'is-done' : t.status === 'Proses' ? 'is-progress' : ''
                            }`}
                            onClick={() => handleCycleTaskStatus(t.id)}
                            title={
                              isEn
                                ? 'Click to change status (Pending → In Progress → Done)'
                                : 'Klik untuk ubah status (Belum → Proses → Selesai)'
                            }
                          >
                            <CheckCircle2 size={18} />
                          </button>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="task-row-title">{t.title}</div>
                            <div className="task-row-meta">
                              <span className="badge badge-neutral">
                                {getTaskCategoryLabel(t.category, isEn)}
                              </span>
                              {t.repeatWeekly && (
                                <span className="badge badge-gold">
                                  <Repeat size={10} /> {isEn ? 'Weekly' : 'Mingguan'}
                                </span>
                              )}
                              <span className="task-date-meta">
                                <Calendar size={11} /> {t.dueDate}
                                {t.dueTime ? (
                                  <>
                                    {' '}
                                    · <Clock size={11} /> {t.dueTime}
                                  </>
                                ) : null}
                              </span>
                            </div>
                            {t.notes && <div className="task-row-notes">{t.notes}</div>}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <button
                              type="button"
                              className={`badge ${
                                isDone
                                  ? 'badge-ok'
                                  : t.status === 'Proses'
                                  ? 'badge-gold'
                                  : 'badge-warn'
                              }`}
                              style={{ cursor: 'pointer' }}
                              onClick={() => handleCycleTaskStatus(t.id)}
                            >
                              {isEn
                                ? isDone
                                  ? 'Done'
                                  : t.status === 'Proses'
                                  ? 'In Progress'
                                  : 'Pending'
                                : t.status}
                            </button>
                            <button
                              type="button"
                              className="btn-icon-subtle"
                              onClick={() => handleDeleteTask(t.id)}
                              aria-label={isEn ? 'Delete task' : 'Hapus tugas'}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
          </div>
        </section>
      )}

      {/* SECTION 2: KONTEN & AUTO-POST INSTAGRAM */}
      {activeSection === 'instagram' && (
        <section className="panel work-section-panel">
          <div className="panel-header work-panel-header">
            <div>
              <h2 className="panel-title">
                {isEn ? 'Content & Instagram Publishing' : 'Konten & Auto-Post Instagram'}
              </h2>
              <p className="work-panel-sub">
                {instagramHandle} · {isEn ? 'Feed Photos, Videos & Reels' : 'Feed Foto, Video & Reels'}
              </p>
            </div>

            <div className="work-header-controls">
              <span className={`badge ${isIgConnected ? 'badge-ok' : 'badge-warn'}`}>
                {isIgConnected
                  ? isEn
                    ? 'IG Connected'
                    : 'IG Terhubung'
                  : isEn
                  ? 'IG Not Connected'
                  : 'IG Belum Terhubung'}
              </span>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => setShowIgConfig((v) => !v)}
              >
                <Settings size={13} />
                {isEn ? 'IG Connection' : 'Koneksi IG'}
              </button>
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => setShowPostForm((v) => !v)}
              >
                {showPostForm ? <X size={14} /> : <Upload size={14} />}
                {showPostForm
                  ? isEn
                    ? 'Hide Form'
                    : 'Tutup Form'
                  : isEn
                  ? 'Upload Content'
                  : 'Upload Konten'}
              </button>
            </div>
          </div>

          <div className="panel-body">
            {showIgConfig && (
              <form onSubmit={handleSaveIgCreds} className="ig-connect-box" style={{ marginBottom: 14 }}>
                <div style={{ fontWeight: 600, fontSize: '0.84rem', marginBottom: 4 }}>
                  <Link2 size={13} style={{ display: 'inline', marginRight: 6 }} />
                  {isEn
                    ? 'Connect Instagram Business Account (Meta Graph API)'
                    : 'Hubungkan Akun Instagram Business (Meta Graph API)'}
                </div>
                <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginBottom: 10, lineHeight: 1.5 }}>
                  {isEn
                    ? 'Enter your Instagram Business Account ID and Meta Access Token (permissions: instagram_basic, instagram_content_publish) to auto-publish directly on save.'
                    : 'Masukkan Instagram Business Account ID dan Meta Access Token (izin: instagram_basic, instagram_content_publish) agar konten langsung terposting otomatis saat disimpan.'}
                </p>
                <div className="form-grid" style={{ gap: 10, marginBottom: 10 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Instagram Business ID</label>
                    <input
                      className="form-input"
                      placeholder="17841400..."
                      value={igUserId}
                      onChange={(e) => setIgUserId(e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Meta Access Token</label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="EAAG..."
                      value={igAccessToken}
                      onChange={(e) => setIgAccessToken(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => setShowIgConfig(false)}
                  >
                    {isEn ? 'Cancel' : 'Batal'}
                  </button>
                  <button type="submit" className="btn-primary btn-sm">
                    <Check size={13} /> {isEn ? 'Save Connection' : 'Simpan Koneksi'}
                  </button>
                </div>
              </form>
            )}

            {igSavedNotice && (
              <div className="admin-profile-alert is-ok" style={{ marginBottom: 14 }}>
                {igSavedNotice}
              </div>
            )}

            {showPostForm && (
              <form onSubmit={handleSaveAndPublishPost} className="work-composer-card">
                <div className="form-grid" style={{ gap: 12, marginBottom: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">
                      {isEn ? 'Content Format' : 'Format Konten'}
                    </label>
                    <select
                      className="form-select"
                      value={postDraft.mediaType}
                      onChange={(e) =>
                        setPostDraft({
                          ...postDraft,
                          mediaType: e.target.value as 'IMAGE' | 'REELS',
                        })
                      }
                    >
                      <option value="IMAGE">
                        {isEn ? 'Instagram Feed Photo' : 'Feed Foto Instagram'}
                      </option>
                      <option value="REELS">
                        {isEn ? 'Instagram Reels / Video' : 'Reels / Video Instagram'}
                      </option>
                    </select>
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">
                      {isEn ? 'Link to Schedule Task (Optional)' : 'Hubungkan ke Jadwal (Opsional)'}
                    </label>
                    <select
                      className="form-select"
                      value={postDraft.linkedTaskId}
                      onChange={(e) =>
                        setPostDraft({ ...postDraft, linkedTaskId: e.target.value })
                      }
                    >
                      <option value="">{isEn ? '— None —' : '— Tidak ada —'}</option>
                      {tasks
                        .filter((t) => t.status !== 'Selesai')
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title} ({t.dueDate})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="form-grid" style={{ gap: 12, marginBottom: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">
                      {isEn ? 'Content Title' : 'Judul Konten'}
                    </label>
                    <input
                      className="form-input"
                      placeholder={
                        isEn
                          ? 'e.g. Muse Bridal Soft Glam Look'
                          : 'mis. Konten Muse Bridal Soft Glam'
                      }
                      value={postDraft.title}
                      onChange={(e) => setPostDraft({ ...postDraft, title: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">
                      {postDraft.mediaType === 'REELS'
                        ? isEn
                          ? 'Video File (.mp4) or Public URL'
                          : 'File Video (.mp4) atau Link Publik'
                        : isEn
                        ? 'Photo File (.jpg/.png) or Public URL'
                        : 'File Foto (.jpg/.png) atau Link Publik'}
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <label
                        className="btn-outline btn-sm"
                        style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}
                      >
                        <Upload size={13} />
                        {postDraft.mediaType === 'REELS'
                          ? isEn
                            ? 'Choose Video'
                            : 'Pilih Video'
                          : isEn
                          ? 'Choose Photo'
                          : 'Pilih Foto'}
                        <input
                          type="file"
                          accept={postDraft.mediaType === 'REELS' ? 'video/*' : 'image/*'}
                          style={{ display: 'none' }}
                          onChange={(e) => void handleMediaFileUpload(e)}
                        />
                      </label>
                      <input
                        className="form-input"
                        style={{ flex: 1, minWidth: 0 }}
                        placeholder="https://..."
                        value={postDraft.mediaUrl.startsWith('data:') ? '' : postDraft.mediaUrl}
                        onChange={(e) =>
                          setPostDraft({ ...postDraft, mediaUrl: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                {postDraft.mediaUrl && (
                  <div className="ig-media-preview" style={{ marginBottom: 12 }}>
                    {postDraft.mediaType === 'REELS' ? (
                      <video
                        src={postDraft.mediaUrl}
                        controls
                        playsInline
                        style={{ maxHeight: 200, width: '100%', borderRadius: 6 }}
                      />
                    ) : (
                      <img
                        src={postDraft.mediaUrl}
                        alt="Preview"
                        style={{
                          maxHeight: 200,
                          width: '100%',
                          objectFit: 'cover',
                          borderRadius: 6,
                        }}
                      />
                    )}
                  </div>
                )}

                <div className="form-group" style={{ marginBottom: 12 }}>
                  <label className="form-label">Caption &amp; Hashtags</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    placeholder={
                      isEn
                        ? 'Write your Instagram caption & hashtags...'
                        : 'Tulis caption & hashtag Instagram di sini...'
                    }
                    value={postDraft.caption}
                    onChange={(e) => setPostDraft({ ...postDraft, caption: e.target.value })}
                  />
                </div>

                {publishNotice && (
                  <div
                    className={`admin-profile-alert ${publishNotice.ok ? 'is-ok' : 'is-err'}`}
                    style={{ marginBottom: 12 }}
                  >
                    {publishNotice.text}
                  </div>
                )}

                <div className="work-composer-footer">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label className="work-checkbox-label">
                      <input
                        type="checkbox"
                        checked={postDraft.autoPostIg}
                        onChange={(e) =>
                          setPostDraft({ ...postDraft, autoPostIg: e.target.checked })
                        }
                      />
                      <span>
                        {isEn
                          ? 'Auto-post to Instagram on save'
                          : 'Otomatis posting ke Instagram saat disimpan'}
                      </span>
                    </label>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <label className="work-checkbox-label">
                        <input
                          type="checkbox"
                          checked={postDraft.archiveToDrive}
                          onChange={(e) =>
                            setPostDraft({ ...postDraft, archiveToDrive: e.target.checked })
                          }
                        />
                        <span>
                          {isEn
                            ? 'Also archive to Google Drive:'
                            : 'Arsipkan juga ke Google Drive:'}
                        </span>
                      </label>
                      {postDraft.archiveToDrive && (
                        <select
                          className="form-select"
                          style={{ width: 'auto', padding: '4px 26px 4px 8px', fontSize: '0.76rem' }}
                          value={postDraft.driveFolder}
                          onChange={(e) =>
                            setPostDraft({ ...postDraft, driveFolder: e.target.value })
                          }
                        >
                          <option value={STUDIO_DRIVE_FOLDERS.contentMuse}>Content Muse</option>
                          <option value={STUDIO_DRIVE_FOLDERS.contentProduct}>Content Product</option>
                          <option value={STUDIO_DRIVE_FOLDERS.makeUpClass}>Make Up Class</option>
                        </select>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn-primary btn-sm"
                    disabled={publishing}
                  >
                    <Send size={13} />
                    {publishing
                      ? isEn
                        ? 'Publishing...'
                        : 'Memproses...'
                      : postDraft.autoPostIg
                      ? isEn
                        ? 'Save & Post to IG'
                        : 'Simpan & Post ke IG'
                      : isEn
                      ? 'Save Content'
                      : 'Simpan Konten'}
                  </button>
                </div>
              </form>
            )}

            <div className="work-ig-archive-grid">
              {posts.length === 0 ? (
                <div className="work-empty-box" style={{ gridColumn: '1 / -1' }}>
                  {isEn
                    ? 'No uploaded content yet.'
                    : 'Belum ada konten yang diunggah.'}
                </div>
              ) : (
                posts.map((p) => (
                  <div key={p.id} className="ig-post-card">
                    <div className="ig-post-thumb">
                      {p.mediaType === 'REELS' ? (
                        <div className="ig-video-badge">
                          <Film size={20} />
                          <span>REELS</span>
                        </div>
                      ) : p.mediaUrl ? (
                        <img src={p.mediaUrl} alt={p.title} />
                      ) : (
                        <ImageIcon size={20} />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <strong style={{ fontSize: '0.84rem' }}>{p.title}</strong>
                        <span
                          className={`badge ${
                            p.igStatus === 'published'
                              ? 'badge-ok'
                              : p.igStatus === 'failed'
                              ? 'badge-danger'
                              : 'badge-neutral'
                          }`}
                        >
                          {p.igStatus === 'published'
                            ? isEn
                              ? 'Posted to IG'
                              : 'Terposting di IG'
                            : p.igStatus === 'failed'
                            ? isEn
                              ? 'IG Failed'
                              : 'Gagal ke IG'
                            : isEn
                            ? 'Studio Draft'
                            : 'Draft Studio'}
                        </span>
                      </div>
                      {p.caption && <p className="ig-post-caption">{p.caption}</p>}
                      {p.igError && p.igStatus !== 'published' && (
                        <div style={{ fontSize: '0.72rem', color: '#8c2f2f', marginTop: 4 }}>
                          {p.igError}
                        </div>
                      )}
                      <div className="ig-post-actions">
                        {p.igPermalink && (
                          <a
                            href={p.igPermalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-outline btn-sm"
                          >
                            <ExternalLink size={12} /> {isEn ? 'View on IG' : 'Lihat di IG'}
                          </a>
                        )}
                        {p.igStatus !== 'published' && (
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            disabled={publishing}
                            onClick={() => void handleRetryPublishPost(p)}
                          >
                            <Send size={12} /> {isEn ? 'Post to IG' : 'Post ke IG'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={() => handleCopyCaption(p)}
                        >
                          <Copy size={12} />{' '}
                          {copiedId === p.id
                            ? isEn
                              ? 'Copied'
                              : 'Tersalin'
                            : isEn
                            ? 'Copy Caption'
                            : 'Salin Caption'}
                        </button>
                        <button
                          type="button"
                          className="btn-icon-subtle"
                          onClick={() => handleDeletePost(p.id)}
                          aria-label={isEn ? 'Delete post' : 'Hapus konten'}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 3: ARSIP GOOGLE DRIVE STUDIO */}
      {activeSection === 'drive' && (
        <GoogleDriveArchivePanel adminLang={adminLang} userEmail={userEmail} />
      )}

      {/* SECTION 4: AUTO-REPLY WHATSAPP (ID & EN) */}
      {activeSection === 'whatsapp' && (
        <WhatsAppAutoReplyPanel adminLang={adminLang} siteContent={siteContent} />
      )}
    </div>
  );
};
