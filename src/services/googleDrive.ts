import { clearAccessToken, fetchWorkspaceApi, getAccessToken } from './googleAuth';

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  iconLink?: string;
  parents?: string[];
}

export interface DriveUserInfo {
  displayName?: string;
  emailAddress?: string;
  photoLink?: string;
}

export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

function escapeDriveQuery(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function getDriveUserInfo(interactive = false): Promise<DriveUserInfo | null> {
  const data = await fetchWorkspaceApi<{ user?: DriveUserInfo }>(
    'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)',
    {},
    { interactive }
  );
  return data.user || null;
}

export async function listDriveFolders(
  options: { parentId?: string; search?: string; pageSize?: number; interactive?: boolean } = {}
): Promise<DriveItem[]> {
  const parts: string[] = [`mimeType = '${DRIVE_FOLDER_MIME}'`, 'trashed = false'];
  if (options.parentId) {
    parts.push(`'${escapeDriveQuery(options.parentId)}' in parents`);
  }
  if (options.search?.trim()) {
    parts.push(`name contains '${escapeDriveQuery(options.search.trim())}'`);
  }
  const params = new URLSearchParams({
    q: parts.join(' and '),
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink,parents)',
    orderBy: 'modifiedTime desc',
    pageSize: String(options.pageSize ?? 50),
  });
  const data = await fetchWorkspaceApi<{ files?: DriveItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {},
    { interactive: options.interactive ?? false }
  );
  return data.files || [];
}

export async function listDriveFolderContents(
  folderId: string,
  options: { search?: string; pageSize?: number; interactive?: boolean } = {}
): Promise<DriveItem[]> {
  const parts: string[] = [
    `'${escapeDriveQuery(folderId)}' in parents`,
    'trashed = false',
  ];
  if (options.search?.trim()) {
    parts.push(`name contains '${escapeDriveQuery(options.search.trim())}'`);
  }
  const params = new URLSearchParams({
    q: parts.join(' and '),
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,iconLink,parents)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: String(options.pageSize ?? 60),
  });
  const data = await fetchWorkspaceApi<{ files?: DriveItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {},
    { interactive: options.interactive ?? false }
  );
  return data.files || [];
}

export async function createDriveFolder(
  name: string,
  parentId?: string
): Promise<DriveItem> {
  const metadata: Record<string, unknown> = {
    name: name.trim(),
    mimeType: DRIVE_FOLDER_MIME,
  };
  if (parentId) metadata.parents = [parentId];

  return fetchWorkspaceApi<DriveItem>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,webViewLink,parents',
    {
      method: 'POST',
      body: JSON.stringify(metadata),
    },
    { interactive: true }
  );
}

export async function uploadFileToDrive(
  file: File | Blob,
  options: { fileName: string; mimeType?: string; parentFolderId?: string }
): Promise<DriveItem> {
  const token = await getAccessToken({ interactive: true });

  const metadata: Record<string, unknown> = {
    name: options.fileName,
    mimeType: options.mimeType || file.type || 'application/octet-stream',
  };
  if (options.parentFolderId) {
    metadata.parents = [options.parentFolderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' })
  );
  form.append('file', file, options.fileName);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,parents',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    }
  );

  if (res.status === 401) {
    clearAccessToken();
    throw new Error('401 Unauthorized: Sesi Google Drive berakhir. Silakan hubungkan ulang.');
  }
  if (!res.ok) {
    throw new Error(`Upload Google Drive gagal (${res.status}): ${(await res.text()) || res.statusText}`);
  }
  return (await res.json()) as DriveItem;
}

export async function trashDriveFile(fileId: string): Promise<void> {
  await fetchWorkspaceApi(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ trashed: true }),
    },
    { interactive: true }
  );
}

export function formatDriveFileSize(sizeStr?: string): string {
  const bytes = Number(sizeStr || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const STUDIO_DRIVE_FOLDERS = {
  contentMuse: 'Content Muse',
  contentProduct: 'Content Product',
  financialReports: 'Financial Reports',
  makeUpClass: 'Make Up Class',
} as const;

export type StudioDriveFolderKey = keyof typeof STUDIO_DRIVE_FOLDERS;

/**
 * Finds an existing folder in My Drive matching folderName (case-insensitive),
 * or creates it if it does not exist yet.
 */
export async function findOrCreateDriveFolder(folderName: string): Promise<DriveItem> {
  const target = folderName.trim().toLowerCase();
  const folders = await listDriveFolders({ pageSize: 100, interactive: true });
  const exact = folders.find((f) => f.name.trim().toLowerCase() === target);
  if (exact) return exact;
  return createDriveFolder(folderName.trim());
}

/**
 * Archives any Blob or File (PDF report, photo, video, etc.) directly into
 * a named folder in the user's Google Drive (e.g. "Financial Reports").
 */
export async function archiveBlobToStudioFolder(params: {
  blob: Blob | File;
  fileName: string;
  folderName: string;
  mimeType?: string;
  userHint?: string;
}): Promise<{ file: DriveItem; folder: DriveItem }> {
  await getAccessToken({
    interactive: true,
    hint: params.userHint || 'makeupartistbyagungayu@gmail.com',
  });
  const folder = await findOrCreateDriveFolder(params.folderName);
  const file = await uploadFileToDrive(params.blob, {
    fileName: params.fileName,
    mimeType: params.mimeType || params.blob.type || 'application/octet-stream',
    parentFolderId: folder.id,
  });
  return { file, folder };
}
