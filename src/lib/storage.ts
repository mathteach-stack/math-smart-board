import type { AppState, Grade, Project } from '../types';
import { hydrateState } from './defaults';

const DB_NAME = 'riazi-smart-board-db';
const DB_VERSION = 3;
const PROJECTS = 'projects';
const KV = 'kv';
const LIBRARY = 'library';
const BOARD_PDFS = 'boardPdfs';
const FALLBACK_PROJECTS = 'riazi.projects.fallback';
const FALLBACK_CURRENT = 'riazi.current.fallback';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB در این محیط در دسترس نیست.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV, { keyPath: 'key' });
      if (!db.objectStoreNames.contains(LIBRARY)) db.createObjectStore(LIBRARY, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(BOARD_PDFS)) db.createObjectStore(BOARD_PDFS, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('باز کردن پایگاه داده ممکن نشد.'));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('عملیات پایگاه داده ناموفق بود.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('ذخیره‌سازی ناموفق بود.'));
    tx.onabort = () => reject(tx.error ?? new Error('ذخیره‌سازی لغو شد.'));
  });
}

function readFallbackProjects(): Project[] {
  try {
    const raw = localStorage.getItem(FALLBACK_PROJECTS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map((p: Project) => ({ ...p, data: hydrateState(p.data) })) : [];
  } catch {
    return [];
  }
}

function writeFallbackProjects(projects: Project[]): void {
  try {
    localStorage.setItem(FALLBACK_PROJECTS, JSON.stringify(projects));
  } catch {
    // Storage may be full or blocked; the UI reports the failure to the user.
    throw new Error('فضای ذخیره‌سازی محلی کافی نیست یا اجازه دسترسی داده نشده است.');
  }
}

export async function listProjects(): Promise<Project[]> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(PROJECTS, 'readonly');
    const items = await requestToPromise(tx.objectStore(PROJECTS).getAll() as IDBRequest<Project[]>);
    db.close();
    return items
      .map((p) => ({ ...p, data: hydrateState(p.data) }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return readFallbackProjects().sort((a, b) => b.updatedAt - a.updatedAt);
  }
}

export async function saveProject(project: Project): Promise<void> {
  const clean: Project = { ...project, updatedAt: Date.now(), data: hydrateState(project.data) };
  try {
    const db = await openDatabase();
    const tx = db.transaction(PROJECTS, 'readwrite');
    tx.objectStore(PROJECTS).put(clean);
    await txDone(tx);
    db.close();
  } catch (error) {
    // Only fall back when IndexedDB itself cannot be opened.
    if (error instanceof DOMException || /IndexedDB|base|database|پایگاه/i.test(String((error as Error).message))) {
      const projects = readFallbackProjects().filter((p) => p.id !== clean.id);
      projects.push(clean);
      writeFallbackProjects(projects);
      return;
    }
    throw error;
  }
}

export async function deleteProject(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(PROJECTS, 'readwrite');
    tx.objectStore(PROJECTS).delete(id);
    await txDone(tx);
    db.close();
  } catch {
    writeFallbackProjects(readFallbackProjects().filter((p) => p.id !== id));
  }
}

export async function saveCurrentState(data: AppState): Promise<void> {
  const payload = JSON.parse(JSON.stringify(hydrateState(data))) as AppState;
  try {
    const db = await openDatabase();
    const tx = db.transaction(KV, 'readwrite');
    tx.objectStore(KV).put({ key: 'current', value: payload });
    await txDone(tx);
    db.close();
  } catch {
    try {
      localStorage.setItem(FALLBACK_CURRENT, JSON.stringify(payload));
    } catch {
      // Autosave is best-effort and must not break the working board.
    }
  }
}

export async function loadCurrentState(): Promise<AppState | null> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(KV, 'readonly');
    const item = await requestToPromise(tx.objectStore(KV).get('current') as IDBRequest<{ key: string; value: unknown } | undefined>);
    db.close();
    if (item?.value) return hydrateState(item.value);
  } catch {
    // Try the fallback below.
  }
  try {
    const raw = localStorage.getItem(FALLBACK_CURRENT);
    if (raw) return hydrateState(JSON.parse(raw));
  } catch {
    // Ignore corrupted autosave data.
  }
  return null;
}

/** A PDF book uploaded by the teacher for the smart math library. */
export interface LibraryFileRecord {
  id: string;
  name: string;
  grade: Grade;
  chapter: string;
  size: number;
  pages: number | null;
  addedAt: number;
  data: ArrayBuffer;
}

export type LibraryFileMeta = Omit<LibraryFileRecord, 'data'>;

export async function listLibraryFiles(): Promise<LibraryFileMeta[]> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(LIBRARY, 'readonly');
    const items = await requestToPromise(tx.objectStore(LIBRARY).getAll() as IDBRequest<LibraryFileRecord[]>);
    db.close();
    return items
      .map(({ data: _data, ...meta }) => meta)
      .sort((a, b) => b.addedAt - a.addedAt);
  } catch {
    return [];
  }
}

export async function getLibraryFile(id: string): Promise<LibraryFileRecord | null> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(LIBRARY, 'readonly');
    const item = await requestToPromise(tx.objectStore(LIBRARY).get(id) as IDBRequest<LibraryFileRecord | undefined>);
    db.close();
    return item ?? null;
  } catch {
    return null;
  }
}

export async function saveLibraryFile(record: LibraryFileRecord): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(LIBRARY, 'readwrite');
    tx.objectStore(LIBRARY).put(record);
    await txDone(tx);
    db.close();
  } catch {
    throw new Error('ذخیره فایل PDF در حافظه مرورگر ممکن نشد. ممکن است فایل بزرگ باشد یا حافظه کافی نباشد.');
  }
}

export async function deleteLibraryFile(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(LIBRARY, 'readwrite');
    tx.objectStore(LIBRARY).delete(id);
    await txDone(tx);
    db.close();
  } catch {
    throw new Error('حذف فایل از کتابخانه ممکن نشد.');
  }
}

/** A PDF uploaded to the board so its pages can be shown and changed later. */
export interface BoardPdfRecord {
  id: string;
  name: string;
  size: number;
  addedAt: number;
  data: ArrayBuffer;
}

export async function getBoardPdf(id: string): Promise<BoardPdfRecord | null> {
  if (!id) return null;
  try {
    const db = await openDatabase();
    const tx = db.transaction(BOARD_PDFS, 'readonly');
    const item = await requestToPromise(tx.objectStore(BOARD_PDFS).get(id) as IDBRequest<BoardPdfRecord | undefined>);
    db.close();
    return item ?? null;
  } catch {
    return null;
  }
}

export async function saveBoardPdf(record: BoardPdfRecord): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(BOARD_PDFS, 'readwrite');
    tx.objectStore(BOARD_PDFS).put(record);
    await txDone(tx);
    db.close();
  } catch {
    throw new Error('ذخیره فایل PDF در حافظه مرورگر ممکن نشد. ممکن است فایل بزرگ باشد یا حافظه کافی نباشد.');
  }
}

export async function deleteBoardPdf(id: string): Promise<void> {
  if (!id) return;
  try {
    const db = await openDatabase();
    const tx = db.transaction(BOARD_PDFS, 'readwrite');
    tx.objectStore(BOARD_PDFS).delete(id);
    await txDone(tx);
    db.close();
  } catch {
    // Deleting a stored PDF is best effort.
  }
}

export async function clearCurrentState(): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(KV, 'readwrite');
    tx.objectStore(KV).delete('current');
    await txDone(tx);
    db.close();
  } catch {
    // Ignore.
  }
  try {
    localStorage.removeItem(FALLBACK_CURRENT);
  } catch {
    // Ignore.
  }
}
