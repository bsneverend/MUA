import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  Plus,
  Repeat,
  Send,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  SocialContentPost,
  StudioTaskCategory,
  StudioTaskItem,
} from '../data/studioData';
import type { AdminLang } from '../utils/adminI18n';
import { compressFileToDataUrl } from '../utils/cloudSync';
import { GoogleDriveArchivePanel } from './GoogleDriveArchivePanel';

interface StudioTasksTabProps {
  adminLang?: AdminLang;
  userEmail?: string;
  instagramHandle?: string;
  tasks: StudioTaskItem[];
  posts: SocialContentPost[];
  onSaveTasks: (next: StudioTaskItem[]) => void;
  onSavePosts: (next: SocialContentPost[]) => void;
}

const IG_CREDS_STORAGE_KEY = 'byagnayu_ig_creds_v1';

const TASK_CATEGORIES: StudioTaskCategory[] = [
  'Konten Muse',
  'Foto Produk',
  'Reels / Video',
  'Persiapan Klien',
  'Admin & Lainnya',
];

const TASK_CATEGORY_EN_MAP: Record<StudioTaskCategory, string> = {
  'Konten Muse': 'Muse Content',
  'Foto Produk': 'Product Photo',
  'Reels / Video': 'Reels / Video',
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
  instagramHandle = '@makeupartist.byagnayu',
  tasks,
  posts,
  onSaveTasks,
  onSavePosts,
}) => {
  const isEn = adminLang === 'en';

  // --- Sub-tab view (Tasks vs Instagram Content) ---
  const [taskFilter, setTaskFilter] = useState<'all' | 'weekly' | 'open' | 'done'>('all');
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
          ? '✓ Instagram Graph API credentials saved on this device.'
          : '✓ Koneksi Instagram Graph API tersimpan di perangkat ini.'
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
      igError: data?.error || 'Gagal posting ke Instagram.',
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
        (postDraft.mediaType === 'REELS' ? 'Reels / Video Studio' : 'Feed Foto Studio'),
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

    // If linked to a Studio Task and published, mark task done automatically
    if (newPost.linkedTaskId && newPost.igStatus === 'published') {
      onSaveTasks(
        tasks.map((t) =>
          t.id === newPost.linkedTaskId ? { ...t, status: 'Selesai' } : t
        )
      );
    }

    if (newPost.igStatus === 'published') {
      setPublishNotice({
        ok: true,
        text: isEn
          ? '✓ Content saved & published directly to Instagram!'
          : '✓ Konten berhasil disimpan & langsung terposting ke Instagram!',
      });
    } else if (postDraft.autoPostIg && newPost.igError) {
      setPublishNotice({
        ok: false,
        text: isEn
          ? `Saved in Studio archive. Instagram note: ${newPost.igError}`
          : `Tersimpan di arsip Studio. Catatan Instagram: ${newPost.igError}`,
      });
    } else {
      setPublishNotice({
        ok: true,
        text: isEn
          ? '✓ Content saved to Studio archive.'
          : '✓ Konten berhasil disimpan ke arsip Studio.',
      });
    }

    setPostDraft({
      title: '',
      mediaType: postDraft.mediaType,
      mediaUrl: '',
      caption: '',
      linkedTaskId: '',
      autoPostIg: postDraft.autoPostIg,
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
            ? '✓ Published to Instagram!'
            : '✓ Berhasil terposting ke Instagram!'
          : updated.igError || 'Gagal memposting ke Instagram.',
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

  return (
    <div className="tasks-layout-grid">
      {/* LEFT COLUMN: JADWAL TUGAS & KERJA MINGGUAN */}
      <div className="tasks-col">
        <div className="panel">
          <div className="panel-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 className="panel-title">
                {isEn ? 'Tasks & Work Schedule' : 'Jadwal Tugas & Pekerjaan'}
              </h2>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {isEn
                  ? `${openCount} active tasks · ${weeklyCount} weekly recurring`
                  : `${openCount} tugas aktif · ${weeklyCount} rutin mingguan`}
              </p>
            </div>
            <div className="portfolio-filters">
              {(
                [
                  ['all', isEn ? 'All' : 'Semua'],
                  ['weekly', isEn ? 'Weekly' : 'Mingguan'],
                  ['open', isEn ? 'Active' : 'Aktif'],
                  ['done', isEn ? 'Done' : 'Selesai'],
                ] as const
              ).map(([key, lbl]) => (
                <button
                  key={key}
                  type="button"
                  className={`filter-btn ${taskFilter === key ? 'active' : ''}`}
                  onClick={() => setTaskFilter(key)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="panel-body">
            {/* Add Task Form */}
            <form onSubmit={handleAddTask} className="task-add-box">
              <div className="form-group" style={{ marginBottom: 10 }}>
                <label className="form-label">
                  {isEn ? 'Task / Content Plan Title' : 'Judul Tugas / Rencana Konten'}
                </label>
                <input
                  className="form-input"
                  required
                  placeholder={
                    isEn
                      ? 'e.g. Weekly Muse Shoot · Bridal Soft Glam / Product Photo'
                      : 'mis. Buat Konten dengan Muse / Foto Produk Pro-Kit'
                  }
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                />
              </div>

              <div className="form-grid" style={{ gap: 10, marginBottom: 10 }}>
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
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{isEn ? 'Date & Time' : 'Tanggal & Jam'}</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="date"
                      className="form-input"
                      value={newTask.dueDate}
                      onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                    />
                    <input
                      type="time"
                      className="form-input"
                      style={{ width: 106, flexShrink: 0 }}
                      value={newTask.dueTime}
                      onChange={(e) => setNewTask({ ...newTask, dueTime: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 10 }}>
                <input
                  className="form-input"
                  placeholder={
                    isEn
                      ? 'Notes (muse name, outfit, lighting, product props...)'
                      : 'Catatan (nama muse, konsep look, properti produk...)'
                  }
                  value={newTask.notes}
                  onChange={(e) => setNewTask({ ...newTask, notes: e.target.value })}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={newTask.repeatWeekly}
                    onChange={(e) =>
                      setNewTask({ ...newTask, repeatWeekly: e.target.checked })
                    }
                    style={{ accentColor: '#141414' }}
                  />
                  <Repeat size={13} />
                  {isEn ? 'Repeat every week' : 'Jadwal rutin setiap minggu'}
                </label>

                <button type="submit" className="btn-primary btn-sm">
                  <Plus size={14} />
                  {isEn ? 'Add Task' : 'Tambah Tugas'}
                </button>
              </div>
            </form>

            {/* Task List */}
            <div className="task-list">
              {filteredTasks.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '24px 12px',
                    color: 'var(--text-muted)',
                    fontSize: '0.84rem',
                  }}
                >
                  {isEn
                    ? 'No studio tasks yet. Add your weekly muse or product shoot schedule above.'
                    : 'Belum ada jadwal tugas. Tambahkan jadwal konten muse atau foto produk mingguan di atas.'}
                </div>
              ) : (
                filteredTasks.map((t) => {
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
                        <CheckCircle2 size={17} />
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
      </div>

      {/* RIGHT COLUMN: UPLOAD KONTEN & AUTO-POST INSTAGRAM */}
      <div className="tasks-col">
        <div className="panel">
          <div className="panel-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Camera size={16} />
                {isEn ? 'Upload & Auto-Post Instagram' : 'Upload & Auto-Post Instagram'}
              </h2>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {instagramHandle} · {isEn ? 'Feed Photos, Videos & Reels' : 'Feed Foto, Video & Reels'}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
            </div>
          </div>

          <div className="panel-body">
            {/* Collapsible Instagram Meta Graph API Connection Setup */}
            {showIgConfig && (
              <form onSubmit={handleSaveIgCreds} className="ig-connect-box">
                <div style={{ fontWeight: 600, fontSize: '0.84rem', marginBottom: 4 }}>
                  <Link2 size={13} style={{ display: 'inline', marginRight: 6 }} />
                  {isEn
                    ? 'Connect Instagram Business Account (Meta Graph API)'
                    : 'Hubungkan Akun Instagram Business (Meta Graph API)'}
                </div>
                <p style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginBottom: 10, lineHeight: 1.5 }}>
                  {isEn
                    ? 'To auto-publish Feed Photos, Videos & Reels directly to Instagram, connect your Instagram Business Account ID and Meta Graph Access Token (permissions: instagram_basic, instagram_content_publish).'
                    : 'Agar foto Feed, Video & Reels langsung terposting otomatis ke Instagram, masukkan Instagram Business Account ID dan Meta Access Token (izin: instagram_basic, instagram_content_publish).'}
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
              <div className="admin-profile-alert is-ok" style={{ marginBottom: 12 }}>
                {igSavedNotice}
              </div>
            )}

            {/* Upload Content Form */}
            <form onSubmit={handleSaveAndPublishPost} className="task-add-box">
              <div className="form-grid" style={{ gap: 10, marginBottom: 10 }}>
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

              <div className="form-group" style={{ marginBottom: 10 }}>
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

              <div className="form-group" style={{ marginBottom: 10 }}>
                <label className="form-label">
                  {postDraft.mediaType === 'REELS'
                    ? isEn
                      ? 'Upload Video (.mp4) or Paste Public Video URL'
                      : 'Upload Video (.mp4) atau Tempel Link Video Publik'
                    : isEn
                    ? 'Upload Photo (.jpg/.png) or Paste Public Image URL'
                    : 'Upload Foto (.jpg/.png) atau Tempel Link Foto Publik'}
                </label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label
                    className="btn-outline btn-sm"
                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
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
                    style={{ flex: 1, minWidth: 160 }}
                    placeholder="https://..."
                    value={postDraft.mediaUrl.startsWith('data:') ? '' : postDraft.mediaUrl}
                    onChange={(e) =>
                      setPostDraft({ ...postDraft, mediaUrl: e.target.value })
                    }
                  />
                </div>

                {postDraft.mediaUrl && (
                  <div className="ig-media-preview">
                    {postDraft.mediaType === 'REELS' ? (
                      <video
                        src={postDraft.mediaUrl}
                        controls
                        playsInline
                        style={{ maxHeight: 180, width: '100%', borderRadius: 6 }}
                      />
                    ) : (
                      <img
                        src={postDraft.mediaUrl}
                        alt="Preview"
                        style={{
                          maxHeight: 180,
                          width: '100%',
                          objectFit: 'cover',
                          borderRadius: 6,
                        }}
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: 10 }}>
                <label className="form-label">Caption &amp; Hashtags</label>
                <textarea
                  className="form-textarea"
                  rows={3}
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
                  style={{ marginBottom: 10 }}
                >
                  {publishNotice.text}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={postDraft.autoPostIg}
                    onChange={(e) =>
                      setPostDraft({ ...postDraft, autoPostIg: e.target.checked })
                    }
                    style={{ accentColor: '#141414' }}
                  />
                  {isEn
                    ? 'Auto-post to Instagram on save'
                    : 'Otomatis posting ke Instagram saat disimpan'}
                </label>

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

            {/* Saved / Published Content Archive */}
            <div className="ig-post-list">
              {posts.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '20px 12px',
                    color: 'var(--text-muted)',
                    fontSize: '0.82rem',
                  }}
                >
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
                      {p.caption && (
                        <p className="ig-post-caption">{p.caption}</p>
                      )}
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
        </div>
      </div>

      <GoogleDriveArchivePanel adminLang={adminLang} userEmail={userEmail} />
    </div>
  );
};
