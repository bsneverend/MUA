import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Film,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  LogOut,
  Pin,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  clearAccessToken,
  getAccessToken,
  getConfiguredClientId,
  hasValidAccessToken,
  initGoogleAuth,
  revokeAccessToken,
  saveRuntimeClientId,
} from '../services/googleAuth';
import {
  DRIVE_FOLDER_MIME,
  createDriveFolder,
  formatDriveFileSize,
  getDriveUserInfo,
  listDriveFolderContents,
  listDriveFolders,
  trashDriveFile,
  uploadFileToDrive,
  type DriveItem,
  type DriveUserInfo,
} from '../services/googleDrive';
import type { AdminLang } from '../utils/adminI18n';

interface GoogleDriveArchivePanelProps {
  adminLang?: AdminLang;
  userEmail?: string;
}

type ArchiveCategoryKey = 'contentMuse' | 'contentProduct' | 'financialReports' | 'makeUpClass';

interface PinnedFolderMap {
  contentMuse?: { id: string; name: string };
  contentProduct?: { id: string; name: string };
  financialReports?: { id: string; name: string };
  makeUpClass?: { id: string; name: string };
}

const PINNED_FOLDERS_STORAGE_KEY = 'byagnayu_drive_pinned_folders_v2';

const CATEGORY_META: Array<{
  key: ArchiveCategoryKey;
  defaultFolderName: string;
  labelId: string;
  labelEn: string;
}> = [
  { key: 'contentMuse', defaultFolderName: 'Content Muse', labelId: 'Content Muse', labelEn: 'Content Muse' },
  { key: 'contentProduct', defaultFolderName: 'Content Product', labelId: 'Content Product', labelEn: 'Content Product' },
  { key: 'financialReports', defaultFolderName: 'Financial Reports', labelId: 'Financial Reports', labelEn: 'Financial Reports' },
  { key: 'makeUpClass', defaultFolderName: 'Make Up Class', labelId: 'Make Up Class', labelEn: 'Make Up Class' },
];

function loadPinnedFolders(): PinnedFolderMap {
  try {
    const raw = localStorage.getItem(PINNED_FOLDERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as PinnedFolderMap) : {};
  } catch {
    return {};
  }
}

function getFileIcon(mimeType: string) {
  if (mimeType === DRIVE_FOLDER_MIME) return <Folder size={16} />;
  if (mimeType.startsWith('image/')) return <ImageIcon size={16} />;
  if (mimeType.startsWith('video/')) return <Film size={16} />;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType.includes('csv')) {
    return <FileSpreadsheet size={16} />;
  }
  if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text')) {
    return <FileText size={16} />;
  }
  return <File size={16} />;
}

export const GoogleDriveArchivePanel: React.FC<GoogleDriveArchivePanelProps> = ({
  adminLang = 'id',
  userEmail,
}) => {
  const isEn = adminLang === 'en';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [connected, setConnected] = useState<boolean>(() => hasValidAccessToken());
  const [driveUser, setDriveUser] = useState<DriveUserInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Public OAuth Client ID optional runtime configuration
  const [showClientConfig, setShowClientConfig] = useState<boolean>(() => !getConfiguredClientId());
  const [clientIdInput, setClientIdInput] = useState<string>(() => getConfiguredClientId());
  const [clientIdSaved, setClientIdSaved] = useState(false);

  // Folders & Files
  const [allFolders, setAllFolders] = useState<DriveItem[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<{ id: string; name: string } | null>(null);
  const [folderTrail, setFolderTrail] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<DriveItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Category shortcuts
  const [pinnedFolders, setPinnedFolders] = useState<PinnedFolderMap>(loadPinnedFolders);

  // Upload & Create subfolder
  const [uploading, setUploading] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  // Confirmation modal before destructive Drive trash
  const [confirmTrashItem, setConfirmTrashItem] = useState<DriveItem | null>(null);
  const [trashing, setTrashing] = useState(false);

  const savePins = useCallback((next: PinnedFolderMap) => {
    setPinnedFolders(next);
    try {
      localStorage.setItem(PINNED_FOLDERS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleApiError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('401')) {
      clearAccessToken();
      setConnected(false);
      setDriveUser(null);
      setItems([]);
    }
    setErrorMsg(msg);
  }, []);

  const loadFolderList = useCallback(async () => {
    setLoadingFolders(true);
    try {
      const folders = await listDriveFolders({ pageSize: 80, interactive: false });
      setAllFolders(folders);
      // Auto-match the 4 MUA folders (Content Muse, Content Product, Financial Reports, Make Up Class)
      setPinnedFolders((prev) => {
        const next: PinnedFolderMap = { ...prev };
        let changed = false;
        for (const cat of CATEGORY_META) {
          if (!next[cat.key]) {
            const match = folders.find(
              (f) => f.name.trim().toLowerCase() === cat.defaultFolderName.toLowerCase()
            );
            if (match) {
              next[cat.key] = { id: match.id, name: match.name };
              changed = true;
            }
          }
        }
        if (changed) {
          try {
            localStorage.setItem(PINNED_FOLDERS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return changed ? next : prev;
      });
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingFolders(false);
    }
  }, [handleApiError]);

  const openFolder = useCallback(
    async (folder: { id: string; name: string }, resetTrail = false) => {
      setSelectedFolder(folder);
      setFolderTrail((prev) => {
        if (resetTrail) return [folder];
        const existingIdx = prev.findIndex((f) => f.id === folder.id);
        if (existingIdx >= 0) return prev.slice(0, existingIdx + 1);
        return [...prev, folder];
      });
      setLoadingItems(true);
      setErrorMsg('');
      try {
        const list = await listDriveFolderContents(folder.id, { pageSize: 80, interactive: false });
        setItems(list);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingItems(false);
      }
    },
    [handleApiError]
  );

  // On mount, initialize GSI silently; never show mock data if unauthenticated
  useEffect(() => {
    initGoogleAuth();
    if (!hasValidAccessToken()) return;

    let active = true;
    (async () => {
      try {
        const info = await getDriveUserInfo(false);
        if (!active) return;
        setDriveUser(info);
        setConnected(true);
        await loadFolderList();
      } catch {
        if (!active) return;
        setConnected(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadFolderList]);

  const handleConnectDrive = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setAuthLoading(true);
    try {
      await getAccessToken({
        interactive: true,
        hint: userEmail || 'makeupartistbyagungayu@gmail.com',
      });
      const info = await getDriveUserInfo(false);
      setDriveUser(info);
      setConnected(true);
      setShowClientConfig(false);
      await loadFolderList();
      setStatusMsg(
        isEn
          ? 'Connected to Google Drive. Select one of your folders below.'
          : 'Berhasil terhubung ke Google Drive. Pilih folder arsip Anda di bawah.'
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleDisconnectDrive = () => {
    revokeAccessToken();
    setConnected(false);
    setDriveUser(null);
    setAllFolders([]);
    setSelectedFolder(null);
    setFolderTrail([]);
    setItems([]);
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleSaveClientId = (e: React.FormEvent) => {
    e.preventDefault();
    saveRuntimeClientId(clientIdInput);
    setClientIdSaved(true);
    setErrorMsg('');
    window.setTimeout(() => setClientIdSaved(false), 2400);
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    if (!selectedFolder) {
      setErrorMsg(
        isEn
          ? 'Please select a target Google Drive folder first.'
          : 'Pilih folder tujuan Google Drive terlebih dahulu sebelum mengunggah.'
      );
      e.target.value = '';
      return;
    }

    setUploading(true);
    setErrorMsg('');
    setStatusMsg('');
    let uploadedCount = 0;
    try {
      for (const file of Array.from(fileList)) {
        await uploadFileToDrive(file, {
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          parentFolderId: selectedFolder.id,
        });
        uploadedCount += 1;
      }
      await openFolder(selectedFolder, false);
      setStatusMsg(
        isEn
          ? `${uploadedCount} file(s) uploaded to "${selectedFolder.name}".`
          : `${uploadedCount} file berhasil diunggah ke folder "${selectedFolder.name}".`
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCreateSubFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newFolderName.trim();
    if (!cleanName) return;
    setCreatingFolder(true);
    setErrorMsg('');
    try {
      const created = await createDriveFolder(cleanName, selectedFolder?.id);
      setNewFolderName('');
      setShowNewFolder(false);
      await loadFolderList();
      if (selectedFolder) {
        await openFolder(selectedFolder, false);
      } else {
        await openFolder({ id: created.id, name: created.name }, true);
      }
      setStatusMsg(
        isEn
          ? `Folder "${created.name}" created in Google Drive.`
          : `Folder "${created.name}" berhasil dibuat di Google Drive.`
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleConfirmTrash = async () => {
    if (!confirmTrashItem) return;
    setTrashing(true);
    setErrorMsg('');
    try {
      await trashDriveFile(confirmTrashItem.id);
      const deletedName = confirmTrashItem.name;
      setConfirmTrashItem(null);
      if (selectedFolder) {
        await openFolder(selectedFolder, false);
      }
      setStatusMsg(
        isEn
          ? `"${deletedName}" moved to Google Drive Trash.`
          : `"${deletedName}" dipindahkan ke Sampah Google Drive.`
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setTrashing(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.name.toLowerCase().includes(q));
  }, [items, searchTerm]);

  const hasClientId = Boolean(getConfiguredClientId());

  return (
    <section className="panel drive-archive-card">
      <div className="drive-archive-header">
        <div>
          <h3 className="admin-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HardDrive size={17} />
            {isEn ? 'Google Drive Studio Archive' : 'Arsip Google Drive Studio'}
          </h3>
          <p className="admin-card-sub" style={{ marginBottom: 0 }}>
            {isEn
              ? 'Connect your MUA Google Drive to archive content, photos, videos, financial reports & Makeup Class materials directly into your folders.'
              : 'Hubungkan Google Drive email MUA Anda untuk menyimpan & mengakses arsip konten, foto, video, laporan, serta materi Class Make Up langsung di folder Drive Anda.'}
          </p>
        </div>

        <div className="drive-header-actions">
          {connected && driveUser?.emailAddress && (
            <span className="task-badge-status done" title={driveUser.emailAddress}>
              <Check size={12} /> {driveUser.emailAddress}
            </span>
          )}
          <button
            type="button"
            className="btn-admin-outline"
            onClick={() => setShowClientConfig((v) => !v)}
          >
            <Settings size={14} />
            {isEn ? 'OAuth Settings' : 'Pengaturan OAuth'}
          </button>
          {connected && (
            <button
              type="button"
              className="btn-admin-outline"
              onClick={handleDisconnectDrive}
            >
              <LogOut size={14} />
              {isEn ? 'Disconnect' : 'Putuskan'}
            </button>
          )}
        </div>
      </div>

      {showClientConfig && (
        <form onSubmit={handleSaveClientId} className="ig-config-box" style={{ marginTop: 14 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#111', marginBottom: 6 }}>
            {isEn ? 'Google OAuth 2.0 Web Client ID (Public)' : 'Google OAuth 2.0 Web Client ID (Publik)'}
          </div>
          <p style={{ fontSize: '0.74rem', color: '#555', margin: '0 0 10px', lineHeight: 1.5 }}>
            {isEn
              ? 'Paste your Web Client ID (*.apps.googleusercontent.com) from Google Cloud Console → Auth → Clients. No Client Secret is needed.'
              : 'Masukkan Web Client ID (*.apps.googleusercontent.com) dari Google Cloud Console → Auth → Clients. Tidak perlu Client Secret.'}{' '}
            <a
              href="https://console.cloud.google.com/auth/clients?project=adept-shelter-1vg3r&utm_source=antigravity"
              target="_blank"
              rel="noreferrer"
              style={{ color: '#111', textDecoration: 'underline', fontWeight: 600 }}
            >
              {isEn ? 'Open Console Clients' : 'Buka Console Clients'}
            </a>
          </p>
          <div className="drive-config-row">
            <input
              className="admin-input"
              placeholder="xxxxxxxxxxxx-xxxxxxxxxxxxxxxx.apps.googleusercontent.com"
              value={clientIdInput}
              onChange={(e) => setClientIdInput(e.target.value)}
            />
            <button type="submit" className="btn-admin-primary">
              {clientIdSaved ? <Check size={14} /> : null}
              {clientIdSaved
                ? isEn
                  ? 'Saved'
                  : 'Tersimpan'
                : isEn
                  ? 'Save Client ID'
                  : 'Simpan Client ID'}
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div role="alert" className="drive-alert error" style={{ marginTop: 14 }}>
          <span>{errorMsg}</span>
          <button
            type="button"
            className="btn-admin-outline"
            style={{ padding: '4px 10px', fontSize: '0.72rem' }}
            onClick={() => setErrorMsg('')}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="drive-alert success" style={{ marginTop: 14 }}>
          <span>{statusMsg}</span>
          <button
            type="button"
            className="btn-admin-outline"
            style={{ padding: '4px 10px', fontSize: '0.72rem' }}
            onClick={() => setStatusMsg('')}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {!connected ? (
        <div className="drive-connect-box" style={{ marginTop: 16 }}>
          <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: '#444', maxWidth: 560, lineHeight: 1.6 }}>
            {isEn
              ? 'Sign in with your MUA Google account to access your existing Drive folders (Content, Photos, Videos, Reports, Makeup Class) and upload files directly from Studio Admin.'
              : 'Masuk dengan akun Google MUA Anda (makeupartistbyagungayu@gmail.com) untuk membuka folder yang sudah Anda buat di Google Drive dan mengunggah arsip konten, foto, video, laporan, maupun Class Make Up langsung dari Studio Admin.'}
          </p>
          <button
            type="button"
            onClick={handleConnectDrive}
            disabled={authLoading}
            className="gsi-material-button"
          >
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              width="18"
              height="18"
              aria-hidden="true"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>
              {authLoading
                ? isEn
                  ? 'Connecting...'
                  : 'Menghubungkan...'
                : isEn
                  ? 'Connect Google Drive'
                  : 'Hubungkan Google Drive'}
            </span>
          </button>
          {!hasClientId && (
            <p style={{ margin: '10px 0 0', fontSize: '0.73rem', color: '#7a5c36' }}>
              {isEn
                ? 'Tip: Enter your Google OAuth Web Client ID in the settings box above first.'
                : 'Catatan: Masukkan Google OAuth Web Client ID di kotak pengaturan di atas terlebih dahulu.'}
            </p>
          )}
        </div>
      ) : (
        <div style={{ marginTop: 16 }}>
          {/* Quick Category Folder Shortcuts */}
          <div className="drive-category-pins">
            {CATEGORY_META.map((cat) => {
              const pinned = pinnedFolders[cat.key];
              const isActive = Boolean(pinned && selectedFolder?.id === pinned.id);
              return (
                <div
                  key={cat.key}
                  className={`drive-pin-chip ${isActive ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="drive-pin-open"
                    onClick={() => {
                      if (pinned) {
                        openFolder(pinned, true);
                      } else if (selectedFolder) {
                        savePins({ ...pinnedFolders, [cat.key]: selectedFolder });
                        setStatusMsg(
                          isEn
                            ? `Pinned "${selectedFolder.name}" to ${cat.labelEn}.`
                            : `Folder "${selectedFolder.name}" disematkan ke ${cat.labelId}.`
                        );
                      } else {
                        setErrorMsg(
                          isEn
                            ? 'Select a Drive folder below first, then pin it to this category.'
                            : 'Pilih folder Drive di bawah terlebih dahulu, lalu sematkan ke kategori ini.'
                        );
                      }
                    }}
                  >
                    <Pin size={12} />
                    <span>{isEn ? cat.labelEn : cat.labelId}</span>
                    {pinned && <small>· {pinned.name}</small>}
                  </button>
                  {selectedFolder && (!pinned || pinned.id !== selectedFolder.id) && (
                    <button
                      type="button"
                      className="drive-pin-set"
                      title={
                        isEn
                          ? `Set "${selectedFolder.name}" as ${cat.labelEn}`
                          : `Jadikan "${selectedFolder.name}" sebagai folder ${cat.labelId}`
                      }
                      onClick={() => {
                        savePins({ ...pinnedFolders, [cat.key]: selectedFolder });
                        setStatusMsg(
                          isEn
                            ? `Pinned "${selectedFolder.name}" to ${cat.labelEn}.`
                            : `Folder "${selectedFolder.name}" disematkan ke ${cat.labelId}.`
                        );
                      }}
                    >
                      {isEn ? 'Set' : 'Atur'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Folder selector & toolbar */}
          <div className="drive-toolbar" style={{ marginTop: 14 }}>
            <div className="drive-folder-select-wrap">
              <FolderOpen size={15} style={{ flexShrink: 0, color: '#444' }} />
              <select
                className="admin-select"
                value={selectedFolder?.id || ''}
                onChange={(e) => {
                  const found = allFolders.find((f) => f.id === e.target.value);
                  if (found) openFolder({ id: found.id, name: found.name }, true);
                }}
              >
                <option value="">
                  {loadingFolders
                    ? isEn
                      ? 'Loading Drive folders...'
                      : 'Memuat folder Google Drive...'
                    : isEn
                      ? '-- Select Existing Drive Folder --'
                      : '-- Pilih Folder Google Drive Anda --'}
                </option>
                {allFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="drive-toolbar-btns">
              <button
                type="button"
                className="btn-admin-outline"
                onClick={() => {
                  loadFolderList();
                  if (selectedFolder) openFolder(selectedFolder, false);
                }}
                disabled={loadingFolders || loadingItems}
              >
                <RefreshCw size={14} />
                {isEn ? 'Refresh' : 'Muat Ulang'}
              </button>

              <button
                type="button"
                className="btn-admin-outline"
                onClick={() => setShowNewFolder((v) => !v)}
              >
                <FolderPlus size={14} />
                {isEn ? 'New Folder' : 'Folder Baru'}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                style={{ display: 'none' }}
                onChange={handleUploadFiles}
              />
              <button
                type="button"
                className="btn-admin-primary"
                disabled={!selectedFolder || uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                {uploading
                  ? isEn
                    ? 'Uploading...'
                    : 'Mengunggah...'
                  : isEn
                    ? 'Upload File'
                    : 'Upload File'}
              </button>
            </div>
          </div>

          {showNewFolder && (
            <form onSubmit={handleCreateSubFolder} className="drive-newfolder-row" style={{ marginTop: 10 }}>
              <input
                className="admin-input"
                placeholder={
                  selectedFolder
                    ? isEn
                      ? `New subfolder inside "${selectedFolder.name}"...`
                      : `Nama sub-folder baru di dalam "${selectedFolder.name}"...`
                    : isEn
                      ? 'New folder name in My Drive...'
                      : 'Nama folder baru di Drive Saya...'
                }
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                required
              />
              <button type="submit" className="btn-admin-primary" disabled={creatingFolder}>
                {creatingFolder
                  ? isEn
                    ? 'Creating...'
                    : 'Membuat...'
                  : isEn
                    ? 'Create'
                    : 'Buat'}
              </button>
              <button
                type="button"
                className="btn-admin-outline"
                onClick={() => setShowNewFolder(false)}
              >
                {isEn ? 'Cancel' : 'Batal'}
              </button>
            </form>
          )}

          {/* Breadcrumb & search inside active folder */}
          {selectedFolder && (
            <div className="drive-subbar" style={{ marginTop: 12 }}>
              <div className="drive-breadcrumbs">
                {folderTrail.map((crumb, idx) => (
                  <React.Fragment key={crumb.id}>
                    {idx > 0 && <span style={{ color: '#999' }}>/</span>}
                    <button
                      type="button"
                      className={`drive-crumb-btn ${idx === folderTrail.length - 1 ? 'current' : ''}`}
                      onClick={() => openFolder(crumb, false)}
                    >
                      {crumb.name}
                    </button>
                  </React.Fragment>
                ))}
              </div>
              <div className="drive-search-box">
                <Search size={13} style={{ color: '#777' }} />
                <input
                  type="text"
                  placeholder={isEn ? 'Filter files...' : 'Cari file di folder ini...'}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* File & Subfolder List */}
          <div className="drive-files-list" style={{ marginTop: 12 }}>
            {!selectedFolder ? (
              <div className="drive-empty-state">
                {isEn
                  ? 'Select one of your existing Google Drive folders above to view or upload files.'
                  : 'Pilih salah satu folder Google Drive Anda di atas untuk melihat isi folder atau mengunggah foto, video, laporan, dan materi Class Make Up.'}
              </div>
            ) : loadingItems ? (
              <div className="drive-empty-state">
                {isEn ? 'Loading folder contents...' : 'Memuat isi folder...'}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="drive-empty-state">
                {isEn
                  ? 'This folder is empty. Click "Upload File" to archive photos, videos, PDFs, or class materials here.'
                  : 'Folder ini masih kosong. Klik "Upload File" untuk menyimpan foto, video, laporan PDF, atau materi Class Make Up di sini.'}
              </div>
            ) : (
              filteredItems.map((item) => {
                const isFolder = item.mimeType === DRIVE_FOLDER_MIME;
                const sizeText = formatDriveFileSize(item.size);
                const dateText = item.modifiedTime
                  ? new Date(item.modifiedTime).toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '';

                return (
                  <div key={item.id} className="drive-file-row">
                    <div
                      className="drive-file-main"
                      style={{ cursor: isFolder ? 'pointer' : 'default' }}
                      onClick={() => {
                        if (isFolder) openFolder({ id: item.id, name: item.name }, false);
                      }}
                    >
                      <div className="drive-file-icon">
                        {item.thumbnailLink && !isFolder ? (
                          <img src={item.thumbnailLink} alt={item.name} />
                        ) : (
                          getFileIcon(item.mimeType)
                        )}
                      </div>
                      <div className="drive-file-meta">
                        <div className="drive-file-name">{item.name}</div>
                        <div className="drive-file-sub">
                          {isFolder ? (isEn ? 'Folder' : 'Folder') : sizeText || 'File'}
                          {dateText ? ` · ${dateText}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="drive-file-actions">
                      {isFolder ? (
                        <button
                          type="button"
                          className="btn-admin-outline"
                          style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                          onClick={() => openFolder({ id: item.id, name: item.name }, false)}
                        >
                          {isEn ? 'Open' : 'Buka'}
                        </button>
                      ) : (
                        item.webViewLink && (
                          <a
                            href={item.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-admin-outline"
                            style={{ padding: '5px 10px', fontSize: '0.72rem', textDecoration: 'none' }}
                          >
                            <ExternalLink size={12} />
                            {isEn ? 'View' : 'Lihat'}
                          </a>
                        )
                      )}
                      <button
                        type="button"
                        className="btn-icon-danger"
                        title={isEn ? 'Move to Trash' : 'Pindahkan ke Sampah'}
                        onClick={() => setConfirmTrashItem(item)}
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
      )}

      {/* Confirmation Modal for Destructive Drive Action */}
      {confirmTrashItem && (
        <div
          className="drive-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-trash-title"
        >
          <div className="drive-modal-box">
            <h4 id="drive-trash-title" style={{ margin: '0 0 8px', fontSize: '0.96rem', color: '#111' }}>
              {isEn ? 'Move Item to Google Drive Trash?' : 'Pindahkan ke Sampah Google Drive?'}
            </h4>
            <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: '#444', lineHeight: 1.55 }}>
              {isEn ? (
                <>
                  Action: <strong>Move to Trash</strong> (1 item)
                  <br />
                  Target: <strong>{confirmTrashItem.name}</strong>
                </>
              ) : (
                <>
                  Aksi: <strong>Pindahkan ke Sampah Google Drive</strong> (1 item)
                  <br />
                  Target: <strong>{confirmTrashItem.name}</strong>
                </>
              )}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn-admin-outline"
                disabled={trashing}
                onClick={() => setConfirmTrashItem(null)}
              >
                {isEn ? 'Cancel' : 'Batal'}
              </button>
              <button
                type="button"
                className="btn-admin-primary"
                disabled={trashing}
                onClick={handleConfirmTrash}
              >
                {trashing
                  ? isEn
                    ? 'Moving...'
                    : 'Memproses...'
                  : isEn
                    ? 'Confirm'
                    : 'Konfirmasi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
