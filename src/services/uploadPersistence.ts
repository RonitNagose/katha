export interface MultipartPartRecord {
  partNumber: number;
  etag: string;
}

export interface PersistedMultipartSession {
  fingerprint: string; // `${weddingId}:${folderId}:${filename}:${sizeBytes}`
  weddingId: string;
  folderId: string;
  filename: string;
  sizeBytes: number;
  uploadId: string;
  objectKey: string;
  thumbKey: string;
  displayKey: string;
  publicUrl: string;
  thumbPublicUrl: string;
  displayPublicUrl: string;
  totalParts: number;
  completedParts: MultipartPartRecord[];
  updatedAt: string;
}

const DB_NAME = 'katha_uploads_db';
const STORE_NAME = 'multipart_sessions';
const DB_VERSION = 1;

function openUploadsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'fingerprint' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function buildUploadFingerprint(
  weddingId: string,
  folderId: string,
  filename: string,
  sizeBytes: number,
): string {
  return `${weddingId}:${folderId}:${filename}:${sizeBytes}`;
}

export async function getMultipartSession(
  fingerprint: string,
): Promise<PersistedMultipartSession | null> {
  const db = await openUploadsDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(fingerprint);
    req.onsuccess = () => resolve((req.result as PersistedMultipartSession) ?? null);
    req.onerror = () => resolve(null);
  });
}

export async function saveMultipartSession(
  session: PersistedMultipartSession,
): Promise<void> {
  const db = await openUploadsDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(session);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function deleteMultipartSession(fingerprint: string): Promise<void> {
  const db = await openUploadsDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(fingerprint);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function listPendingMultipartSessions(
  weddingId?: string,
): Promise<PersistedMultipartSession[]> {
  const db = await openUploadsDb();
  if (!db) return [];
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const all = (req.result as PersistedMultipartSession[]) ?? [];
      resolve(weddingId ? all.filter((s) => s.weddingId === weddingId) : all);
    };
    req.onerror = () => resolve([]);
  });
}
