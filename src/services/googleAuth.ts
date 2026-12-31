declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (res: {
              access_token?: string;
              expires_in?: number;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => { requestAccessToken: (cfg?: { prompt?: string; hint?: string }) => void };
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

// Explicit user-requested scope: browse pre-existing MUA Drive folders
// (Arsip Konten, Foto, Video, Laporan, Class Make Up) and upload/manage files inside them.
export const SCOPES: string[] = ['https://www.googleapis.com/auth/drive'];

const CLIENT_ID_STORAGE_KEY = 'byagnayu_google_oauth_client_id_v1';
const DEFAULT_EXPIRY_S = 3599;
const EXPIRY_BUFFER_S = 300;
const AUTH_TIMEOUT_MS = 60_000;

let tokenClient: { requestAccessToken: (cfg?: { prompt?: string; hint?: string }) => void } | null = null;
let initializedClientId: string | null = null;
let inFlightRequest: Promise<string> | null = null;
let authInitialized = false;

// In-memory only: NEVER localStorage, sessionStorage, or IndexedDB for access tokens.
let cachedAccessToken: string | null = null;
let tokenExpiryTime: number | null = null;
let pendingResolve: ((token: string) => void) | null = null;
let pendingReject: ((err: Error) => void) | null = null;

function isPlaceholderClientId(val: string): boolean {
  const trimmed = val.trim();
  return (
    !trimmed ||
    trimmed.startsWith('YOUR_CLIENT_ID') ||
    !trimmed.endsWith('.apps.googleusercontent.com')
  );
}

export function getConfiguredClientId(): string {
  const envId = (import.meta.env?.VITE_GOOGLE_CLIENT_ID || '').trim();
  if (!isPlaceholderClientId(envId)) return envId;

  if (typeof window !== 'undefined') {
    try {
      const saved = (localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '').trim();
      if (!isPlaceholderClientId(saved)) return saved;
    } catch {
      // ignore storage errors
    }
  }
  return '';
}

export function saveRuntimeClientId(clientId: string): void {
  const trimmed = clientId.trim();
  if (typeof window !== 'undefined') {
    try {
      if (trimmed) {
        localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
      } else {
        localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  // Reset GSI client so next auth uses the newly saved public Client ID
  authInitialized = false;
  tokenClient = null;
  initializedClientId = null;
  clearAccessToken();
}

export function setAccessToken(token: string, expiresInSeconds = DEFAULT_EXPIRY_S): void {
  cachedAccessToken = token;
  tokenExpiryTime = Date.now() + (expiresInSeconds - EXPIRY_BUFFER_S) * 1000;
}

export function initGoogleAuth(clientId = getConfiguredClientId()): void {
  if (typeof window === 'undefined' || !window.google?.accounts?.oauth2) return;
  if (isPlaceholderClientId(clientId)) {
    console.warn('VITE_GOOGLE_CLIENT_ID is not configured.');
    return;
  }
  if (authInitialized && initializedClientId === clientId && tokenClient) return;

  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES.join(' '),
    callback: (res) => {
      const [resolve, reject] = [pendingResolve, pendingReject];
      pendingResolve = pendingReject = null;
      if (res.error) return reject?.(new Error(res.error_description || res.error));
      if (!res.access_token) return reject?.(new Error('No access_token returned by GSI.'));
      if (!resolve) return;
      setAccessToken(res.access_token, res.expires_in || DEFAULT_EXPIRY_S);
      resolve(res.access_token);
    },
    error_callback: (err) => {
      const reject = pendingReject;
      pendingResolve = pendingReject = null;
      reject?.(new Error(err.message || err.type || 'popup_closed_or_blocked'));
    },
  });
  initializedClientId = clientId;
  authInitialized = true;
}

export function hasValidAccessToken(): boolean {
  return Boolean(cachedAccessToken && tokenExpiryTime && Date.now() < tokenExpiryTime);
}

export function clearAccessToken(): void {
  cachedAccessToken = tokenExpiryTime = null;
  const reject = pendingReject;
  pendingResolve = pendingReject = inFlightRequest = null;
  reject?.(new Error('Authentication cleared'));
}

export function revokeAccessToken(): void {
  const token = cachedAccessToken;
  clearAccessToken();
  if (token && typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token, () => {});
  }
}

export async function getAccessToken(
  options: { interactive?: boolean; prompt?: string; hint?: string } = { interactive: true }
): Promise<string> {
  if (hasValidAccessToken() && cachedAccessToken) return cachedAccessToken;
  if (!options.interactive) throw new Error('Not authenticated');

  const clientId = getConfiguredClientId();
  if (clientId) {
    if (!authInitialized || initializedClientId !== clientId) initGoogleAuth(clientId);
    if (tokenClient) {
      if (inFlightRequest) return inFlightRequest;

      const client = tokenClient;
      inFlightRequest = new Promise<string>((resolve, reject) => {
        const tid = window.setTimeout(() => {
          if (!pendingReject) return;
          pendingResolve = pendingReject = inFlightRequest = null;
          reject(new Error('timeout: Popup otorisasi Google Drive melebihi batas waktu.'));
        }, AUTH_TIMEOUT_MS);

        pendingResolve = (t) => {
          window.clearTimeout(tid);
          inFlightRequest = null;
          resolve(t);
        };
        pendingReject = (e) => {
          window.clearTimeout(tid);
          inFlightRequest = null;
          reject(e);
        };
        try {
          const reqCfg: { prompt?: string; hint?: string } = {};
          if (options.prompt !== undefined) reqCfg.prompt = options.prompt;
          if (options.hint) reqCfg.hint = options.hint;
          client.requestAccessToken(reqCfg);
        } catch (err) {
          window.clearTimeout(tid);
          pendingResolve = pendingReject = inFlightRequest = null;
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      });
      return inFlightRequest;
    }
  }

  // Fallback: seed Drive access token directly via Firebase Google Sign-In popup
  // (works out-of-the-box with zero manual OAuth Client ID setup)
  const [{ GoogleAuthProvider, signInWithPopup }, { auth, googleProvider }] = await Promise.all([
    import('firebase/auth'),
    import('../firebase'),
  ]);
  const result = await signInWithPopup(auth, googleProvider);
  const cred = GoogleAuthProvider.credentialFromResult(result);
  if (!cred?.accessToken) {
    throw new Error(
      'Izin akses Google Drive tidak diterima. Silakan pilih akun makeupartistbyagungayu@gmail.com dan izinkan akses Google Drive.'
    );
  }
  setAccessToken(cred.accessToken);
  return cred.accessToken;
}

export async function fetchWorkspaceApi<T = unknown>(
  url: string,
  init: RequestInit = {},
  options: { interactive?: boolean } = { interactive: true }
): Promise<T> {
  const token = await getAccessToken({ interactive: options.interactive });
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    clearAccessToken();
    throw new Error('401 Unauthorized: Sesi Google Drive berakhir. Silakan hubungkan ulang.');
  }
  if (!res.ok) {
    throw new Error(`Google Drive API Error (${res.status}): ${(await res.text()) || res.statusText}`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
