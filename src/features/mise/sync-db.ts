import type { SyncState } from './sync-model';
export function openSyncDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('mise-local', 2);
    req.onupgradeneeded = () => {
      for (const name of ['records','files','sync']) if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error('Não foi possível abrir o armazenamento local.'));
  });
}
export async function readSync(scope: string): Promise<SyncState | null> {
  const db = await openSyncDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sync', 'readonly');
    const req = tx.objectStore('sync').get(scope);
    req.onsuccess = () => resolve(req.result ?? null);
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export async function writeSync(scope: string, state: SyncState, files: { id: string; file: File }[] = []): Promise<void> {
  const db = await openSyncDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['sync','files'], 'readwrite');
    tx.objectStore('sync').put(state, scope);
    files.forEach(f => tx.objectStore('files').put(f.file, `${scope}:${f.id}`));
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = tx.onerror;
  });
}
