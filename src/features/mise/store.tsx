import { useTranslation } from "./use-language";
import { t as translateText } from "./language";
import { useAuth } from "./auth";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { emptyData, mergeData, type Data } from "./domain";
import { supabase } from "@/integrations/supabase/client";
async function fetchAccount(userId: string): Promise<Data | null> {
  const { data, error } = await supabase
    .from("kitchen_data").select("data").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(translateText("Não foi possível ler os dados da conta. Verifique a ligação à internet."));
  return data ? mergeData(data.data as Partial<Data>, {}) : null;
}
async function pushAccount(userId: string, next: Data) {
  const { error } = await supabase.from("kitchen_data").upsert({
    user_id: userId,
    data: next as never,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(translateText("Não foi possível guardar na conta. Verifique a ligação à internet."));
}
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("mise-local", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("records");
      req.result.createObjectStore("files");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error(translateText("Não foi possível abrir o armazenamento local.")));
  });
}
async function readData(scope: string): Promise<Data> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("records", "readonly");
    const req = tx.objectStore("records").get(`data:${scope}`);
    req.onsuccess = () => resolve(req.result ?? structuredClone(emptyData));
    tx.oncomplete = () => db.close();
    req.onerror = () => reject(new Error(translateText("Não foi possível ler os dados.")));
  });
}
async function persist(scope: string, data: Data, files: { id: string; file: File }[] = []) {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["records", "files"], "readwrite");
    tx.objectStore("records").put(data, `data:${scope}`);
    files.forEach((f) => tx.objectStore("files").put(f.file, `${scope}:${f.id}`));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(
        new Error(
          translateText("Não foi possível guardar. Verifique o espaço livre e as permissões do navegador."),
        ),
      );
    };
    tx.onabort = tx.onerror;
  });
}
export async function openFile(id: string, name: string, download: boolean) {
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
  data: Data;
  ready: boolean;
  error: string;
  notice: string;
  resync: () => void;
  save: (update: (d: Data) => Data, files?: { id: string; file: File }[]) => Promise<boolean>;
  notify: (s: string) => void;
};
const Context = createContext<Store | null>(null);
export function MiseProvider({ children }: { children: ReactNode }) {
  const tr = useTranslation();
  const [data, setData] = useState<Data>(structuredClone(emptyData));
  const current = useRef(data);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const activeUser = useRef(userId);
  activeUser.current = userId;
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const owner = useRef<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    owner.current = null;
    current.current = structuredClone(emptyData);
    setData(current.current);
    setLoadedFor(null);
    setError("");
    setNotice("");
    setReady(!userId);
    if (!userId) return;
    const uid = userId;
    let alive = true;
    async function sync() {
      const task = queue.current.then(async () => {
        if (!alive || activeUser.current !== uid) return;
        try {
          const { data: ownerId, error: ownerError } = await supabase.rpc("my_kitchen_owner");
          if (ownerError) throw new Error(tr("Não foi possível verificar a conta."));
          if (!alive || activeUser.current !== uid) return;
          const kitchen = (ownerId as string | null) ?? uid;
          owner.current = kitchen;
          const account = await fetchAccount(kitchen);
          const scope = `${uid}:${kitchen}`;
          // Unowned legacy records are quarantined, never read or merged into an account.
          const next = account ?? await readData(scope);
          if (!alive || activeUser.current !== uid) return;
          if (!account) await pushAccount(kitchen, next);
          await persist(scope, next);
          if (!alive || activeUser.current !== uid) return;
          current.current = next;
          setData(next);
          setLoadedFor(uid);
          setReady(true);
          setError("");
        } catch (e) {
          if (alive && activeUser.current === uid) {
            setError(e instanceof Error ? e.message : "Sem ligação à conta.");
            setReady(true);
          }
        }
      });
      queue.current = task;
      await task;
    }
    void sync();
    const refresh = () => {
      if (document.visibilityState === "visible") void sync();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const poll = window.setInterval(refresh, 30000);
    return () => {
      alive = false;
      window.clearInterval(poll);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId, version]);
  async function save(update: (d: Data) => Data, files: { id: string; file: File }[] = []) {
    if (!auth.canWrite()) {
      setNotice(tr("Versão de experiência: crie conta para gravar alterações."));
      return false;
    }
    let ok = false;
    const task = queue.current.then(async () => {
      try {
        if (!auth.canWrite() || !userId || activeUser.current !== userId) {
          setNotice(tr("Entre novamente para guardar alterações."));
          return;
        }
        const { data: ownerId, error: ownerError } = await supabase.rpc("my_kitchen_owner");
        if (ownerError) throw new Error(tr("Não foi possível verificar a conta."));
        const uid = (ownerId as string | null) ?? userId;
        const latest = (await fetchAccount(uid)) ?? await readData(`${userId}:${uid}`);
        if (!auth.canWrite() || activeUser.current !== userId) return;
        const next = update(latest);
        await pushAccount(uid, next);
        await persist(`${userId}:${uid}`, next, files);
        if (activeUser.current !== userId) return;
        current.current = next;
        setData(next);
        setLoadedFor(userId);
        setError("");
        setNotice(tr("Alterações guardadas na sua conta."));
        ok = true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Não foi possível guardar.");
      }
    });
    queue.current = task;
    await task;
    return ok;
  }
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return (
    <Context.Provider value={{ data: userId && loadedFor === userId ? data : emptyData, ready, error, notice, save, notify: setNotice, resync: () => setVersion((v) => v + 1) }}>
      {children}
    </Context.Provider>
  );
}
export function useMise() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error(translateText("Armazenamento indisponível"));
  return ctx;
}
