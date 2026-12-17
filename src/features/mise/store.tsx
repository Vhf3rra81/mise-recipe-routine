import { useTranslation } from './use-language';
import { t as translateText } from './language';
import { useAuth } from './auth';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { emptyData, sectionView, stampSection, creatorProfiles, type Data } from './domain';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { getChanges, sendOperations } from './sync-api';
import { applyRows, resyncRows, diff, hydrate, project, profileAllows, rebase, rowKey, type Snapshot, type SyncState } from './sync-model';
import { openSyncDB, readSync, writeSync } from './sync-db';
import { migrationMovements, needsMovementMigration } from './movements';
import { today } from './domain';
const SECTION_RESYNC_MS = 3 * 60_000;
async function fetchAccount(_userId: string): Promise<Data> { return hydrate(applyRows({}, (await getChanges(null)).rows)); }
const openDB = openSyncDB;
/** The stored attachment, only for the signed-in kitchen that references it. */
export async function readFile(id: string): Promise<Blob> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error(translateText("Entre na conta para abrir anexos."));
  const { data: ownerId, error } = await supabase.rpc("my_kitchen_owner");
  if (error) throw new Error(translateText("Não foi possível verificar o acesso ao anexo."));
  const kitchen = (ownerId as string | null) ?? user.id;
  const account = await fetchAccount(kitchen);
  // Legacy blobs remain usable only when the authorised kitchen references them.
  if (!account?.recipes.some((recipe) => recipe.attachments.some((file) => file.id === id)))
    throw new Error(translateText("Anexo indisponível nesta conta."));
  const db = await openDB();
  const blob = await new Promise<Blob>((resolve, reject) => {
    const store = db.transaction("files", "readonly").objectStore("files");
    const req = store.get(`${user.id}:${kitchen}:${id}`);
    req.onsuccess = () => {
      if (req.result) return resolve(req.result);
      const legacy = store.get(id);
      legacy.onsuccess = () => legacy.result
        ? resolve(legacy.result)
        : reject(new Error(translateText("Ficheiro indisponível neste navegador.")));
      legacy.onerror = () => reject(new Error(translateText("Não foi possível abrir o ficheiro.")));
    };
    req.onerror = () => reject(new Error(translateText("Não foi possível abrir o ficheiro.")));
  });
  db.close();
  return blob;
}
export async function openFile(id: string, name: string, download: boolean) {
  const blob = await readFile(id);
  const url = URL.createObjectURL(blob);
  if (download) {
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
  } else window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
type Store = {
  data: Data; ready: boolean; error: string; notice: string;
  scope: string | null;
  capture: () => Snapshot;
  resync: () => void;
  /** False for a section until its first full sync of this session. */
  fullSynced: boolean;
  save: (update: (d: Data) => Data, files?: { id: string; file: File }[], base?: Snapshot) => Promise<boolean>;
  notify: (s: string) => void;
};
const Context = createContext<Store | null>(null);
export function MiseProvider({ children }: { children: ReactNode }) {
  const tr = useTranslation();
  const auth = useAuth();
  const sectionRef = useRef(auth.section); sectionRef.current = auth.section;
  const fullAt = useRef(0);
  const [fullSynced, setFullSynced] = useState(false);
  const userId = auth.user?.id ?? null;
  const activeUser = useRef(userId); activeUser.current = userId;
  const canWrite = useRef(auth.canWrite); canWrite.current = auth.canWrite;
  const state = useRef<SyncState | null>(null);
  const [data, setData] = useState<Data>(structuredClone(emptyData));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const blocked = useRef<string | null>(null);
  const serial = useRef<Promise<unknown>>(Promise.resolve());
  const waiters = useRef(new Map<string, (ok: boolean) => void>());
  const [revision, setRevision] = useState(0);
  function run<T>(work: () => Promise<T>): Promise<T> {
    const task = serial.current.then(work);
    serial.current = task.catch(() => undefined);
    return task;
  }
  async function publish(uid: string, next: SyncState, files: { id: string; file: File }[] = []) {
    if (activeUser.current !== uid) return;
    await writeSync(`${uid}:${next.owner}`, next, files);
    await writeSync(`active:${uid}`, next);
    if (activeUser.current !== uid) return;
    state.current = next;
    setData(hydrate(project(next))); setLoadedFor(uid); setReady(true);
  }
  async function drain(uid: string) {
    while (activeUser.current === uid && state.current?.pending.length && !blocked.current && canWrite.current()) {
      const current = state.current;
      const batch = current.pending[0];
      if (!batch) return;
      const result = await sendOperations(batch.operations, current.owner, batch.id);
      if (activeUser.current !== uid) return;
      if (result.conflicts.length) {
        let rows = applyRows(current.rows, result.conflicts.flatMap(c => c.row ? [c.row] : []));
        for (const c of result.conflicts) if (!c.row) { rows = { ...rows }; delete rows[rowKey(c.table,c.key)]; }
        blocked.current = batch.id;
        await publish(uid, { ...current, rows });
        setConflict(batch.id); return;
      }
      await publish(uid, { ...current, rows: applyRows(current.rows,result.rows), pending: current.pending.slice(1) });
      waiters.current.get(batch.id)?.(true); waiters.current.delete(batch.id);
      setError('');
    }
  }
  async function synchronize(uid: string) {
    if (activeUser.current !== uid) return;
    try {
      const change = await getChanges(state.current?.cursor ?? null);
      if (activeUser.current !== uid) return;
      if (state.current?.owner !== change.owner) {
        for (const resolve of waiters.current.values()) resolve(false);
        waiters.current.clear(); blocked.current = null; setConflict(null);
        const cache = await readSync(`${uid}:${change.owner}`);
        const full = await getChanges(null);
        await publish(uid, { owner: full.owner, rows: applyRows(cache?.rows ?? {},full.rows), pending: cache?.pending ?? [], cursor: full.cursor });
        fullAt.current = Date.now(); setFullSynced(true);
      } else if (sectionRef.current && Date.now() - fullAt.current > SECTION_RESYNC_MS) {
        // Sections lose rows silently when a task moves away; a full fetch purges what the server no longer returns.
        const full = await getChanges(null);
        if (activeUser.current !== uid) return;
        fullAt.current = Date.now();
        await publish(uid, { ...state.current, rows: resyncRows(full.rows), cursor: full.cursor });
        setFullSynced(true);
      } else {
        await publish(uid, { ...state.current, rows: applyRows(state.current.rows, change.rows), cursor: change.cursor });
      }
      await drain(uid); setError('');
    } catch (e) {
      if (activeUser.current === uid) { setError(e instanceof Error ? e.message : tr('Sem ligação à conta.')); setReady(true); }
    }
  }
  useEffect(() => {
    state.current = null; blocked.current = null; fullAt.current = 0; setFullSynced(false);
    setConflict(null); setData(structuredClone(emptyData)); setLoadedFor(null); setError(''); setNotice(''); setReady(!userId);
    for (const resolve of waiters.current.values()) resolve(false);
    waiters.current.clear();
    if (!userId) return;
    const uid = userId;
    let alive = true;
    void run(async () => {
      const cache = await readSync(`active:${uid}`);
      if (!alive || activeUser.current !== uid) return;
      if (cache) { state.current = cache; setData(hydrate(project(cache))); setLoadedFor(uid); setReady(true); }
      await synchronize(uid);
    });
    const refresh = () => { if (alive && document.visibilityState === 'visible') void run(() => synchronize(uid)); };
    const interval = window.setInterval(refresh,30000);
    window.addEventListener('focus',refresh); window.addEventListener('online',refresh); document.addEventListener('visibilitychange',refresh);
    return () => { alive=false; window.clearInterval(interval); window.removeEventListener('focus',refresh); window.removeEventListener('online',refresh); document.removeEventListener('visibilitychange',refresh); };
  }, [userId]);
  useEffect(() => { if (userId && revision) void run(() => synchronize(userId)); }, [revision]);
  async function save(update: (d: Data) => Data, files: { id: string; file: File }[] = [], base?: Snapshot): Promise<boolean> {
    if (!userId || !canWrite.current()) { setNotice(tr(auth.section ? 'Este perfil só pode consultar.' : 'Versão de experiência: crie conta para gravar alterações.')); return false; }
    const uid = userId;
    let awaiting: Promise<boolean> | undefined;
    const ok = await run(async () => {
      if (activeUser.current !== uid || !canWrite.current() || !state.current) return false;
      const original = base ?? project(state.current);
      if (Object.values(original).some(row => row.kitchen_owner !== state.current?.owner)) {
        setError(tr('Entre novamente para guardar alterações.'));
        return false;
      }
      const operations = diff(original,stampSection(hydrate(original),update(hydrate(original)),sectionRef.current));
      if (!operations.length) return true;
      if (!profileAllows(sectionRef.current,operations)) { setNotice(tr(creatorProfiles.includes(sectionRef.current ?? '') ? 'Este perfil só pode gerir as tarefas e fichas técnicas ao seu alcance.' : 'Este perfil só pode consultar.')); return false; }
      const batch = { id: crypto.randomUUID(), operations };
      await publish(uid,{ ...state.current, pending: [...state.current.pending,batch] },files);
      try {
        await drain(uid);
        if (blocked.current) awaiting = new Promise<boolean>(resolve => waiters.current.set(batch.id,resolve));
        else setNotice(tr('Alterações guardadas na sua conta.'));
      } catch (e) { setError(e instanceof Error ? e.message : tr('Não foi possível guardar.')); }
      return true;
    }).catch(e => {
      setError(e instanceof Error ? e.message : tr('Não foi possível guardar.'));
      return false;
    });
    return awaiting ? awaiting : ok;
  }
  const migrated = useRef<string | null>(null);
  useEffect(() => {
    // One-off conversion of the legacy stock into entry movements (deterministic ids keep it idempotent).
    if (!userId || !ready || loadedFor !== userId || migrated.current === userId || auth.section || !auth.canWrite() || !needsMovementMigration(data)) return;
    migrated.current = userId;
    void save(d => needsMovementMigration(d) ? { ...d, movements: migrationMovements(d, today()) } : d);
  }, [data, ready, loadedFor, userId]); // eslint-disable-line react-hooks/exhaustive-deps
  async function resolveConflict(reapply: boolean) {
    if (!userId) return;
    const uid = userId;
    await run(async () => {
      if (!state.current || activeUser.current !== uid || !canWrite.current()) return;
      const batch = state.current.pending[0];
      if (!batch || batch.id !== blocked.current) return;
      // Refresh every row before a deliberate reapplication; a second race is checked again by CAS.
      const change = await getChanges(null);
      if (change.owner !== state.current.owner || activeUser.current !== uid) return;
      const rows = applyRows(state.current.rows,change.rows);
      const remaining = reapply ? [rebase(batch,rows), ...state.current.pending.slice(1)] : state.current.pending.slice(1);
      // Rebase dependent local operations in order onto the chosen result.
      let next: SyncState = { ...state.current, rows, pending: [], cursor: change.cursor };
      const resolvedKeys = new Set(batch.operations.map(op => rowKey(op.table,op.key)));
      for (const item of remaining) {
        const rebased = rebase(item,project(next));
        const operations = item.operations.map((op,index) => resolvedKeys.has(rowKey(op.table,op.key)) ? rebased.operations[index] ?? op : op);
        next = { ...next, pending: [...next.pending,{ ...item, operations }] };
      }
      blocked.current=null; setConflict(null);
      await publish(uid,next);
      if (!reapply) { waiters.current.get(batch.id)?.(true); waiters.current.delete(batch.id); }
      await drain(uid);
    }).catch(e => setError(e instanceof Error ? e.message : tr('Não foi possível guardar.')));
  }
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''),5000); return () => window.clearTimeout(timer); }, [notice]);
  const visible = userId && loadedFor === userId;
  const view = useMemo(() => sectionView(data, auth.section), [data, auth.section]);
  return <Context.Provider value={{ data: visible ? view : emptyData, scope: visible && state.current ? `${userId}:${state.current.owner}` : null, ready, error, notice, save, capture: () => state.current ? structuredClone(project(state.current)) : {}, notify: setNotice, resync: () => setRevision(v=>v+1), fullSynced: !auth.section || fullSynced }}>
    {children}
    <Dialog open={Boolean(visible && conflict)} onOpenChange={() => undefined}>
      <DialogContent className="mise-modal z-[100]" closeLabel={tr('Fechar')} onEscapeKeyDown={e=>e.preventDefault()} onInteractOutside={e=>e.preventDefault()}>
        <DialogTitle>{tr('Esta alteração foi feita por outra pessoa')}</DialogTitle>
        <DialogDescription>{tr('Esta alteração foi feita por outra pessoa')}</DialogDescription>
        <div className="form-actions">
          <Button variant="outline" onClick={()=>void resolveConflict(false)}>{tr('Manter a dela')}</Button>
          <Button onClick={()=>void resolveConflict(true)}>{tr('Reaplicar a minha')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </Context.Provider>;
}
export function useMise() {
  const ctx=useContext(Context);
  if (!ctx) throw new Error(translateText('Armazenamento indisponível'));
  return ctx;
}
