import type { AppState, Project } from '../types';
import { hydrateState } from './defaults';

const DB_NAME = 'riazi-smart-board-db';
const DB_VERSION = 1;
const PROJECTS = 'projects';
const KV = 'kv';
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
