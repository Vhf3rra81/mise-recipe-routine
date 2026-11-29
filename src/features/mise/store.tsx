import { useAuth } from "./auth";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { emptyData, mergeData, type Data } from "./domain";
import { supabase } from "@/integrations/supabase/client";
async function readFlag(key: string): Promise<boolean> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction("records", "readonly");
    const req = tx.objectStore("records").get(key);
    req.onsuccess = () => resolve(!!req.result);
    req.onerror = () => resolve(false);
    tx.oncomplete = () => db.close();
  });
}
async function writeFlag(key: string) {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("records", "readwrite");
    tx.objectStore("records").put(true, key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(new Error("Não foi possível guardar.")); };
  });
}
async function fetchAccount(userId: string): Promise<Data | null> {
  const { data, error } = await supabase
    .from("kitchen_data").select("data").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Não foi possível ler os dados da conta. Verifique a ligação à internet.");
  return data ? mergeData(data.data as Partial<Data>, {}) : null;
}
async function pushAccount(userId: string, next: Data) {
  const { error } = await supabase.from("kitchen_data").upsert({
    user_id: userId,
    data: next as never,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Não foi possível guardar na conta. Verifique a ligação à internet.");
}
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("mise-local", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("records");
      req.result.createObjectStore("files");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error("Não foi possível abrir o armazenamento local."));
  });
}
async function readData(): Promise<Data> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("records", "readonly");
    const req = tx.objectStore("records").get("data");
    req.onsuccess = () => resolve(req.result ?? structuredClone(emptyData));
    tx.oncomplete = () => db.close();
    req.onerror = () => reject(new Error("Não foi possível ler os dados."));
  });
}
async function persist(data: Data, files: { id: string; file: File }[] = []) {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["records", "files"], "readwrite");
    tx.objectStore("records").put(data, "data");
    files.forEach((f) => tx.objectStore("files").put(f.file, f.id));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(
        new Error(
          "Não foi possível guardar. Verifique o espaço livre e as permissões do navegador.",
        ),
      );
    };
    tx.onabort = tx.onerror;
  });
}
export async function openFile(id: string, name: string, download: boolean) {
  const db = await openDB();
  const blob = await new Promise<Blob>((resolve, reject) => {
    const req = db.transaction("files", "readonly").objectStore("files").get(id);
    req.onsuccess = () =>
      req.result
        ? resolve(req.result)
        : reject(new Error("Ficheiro indisponível neste navegador."));
    req.onerror = () => reject(new Error("Não foi possível abrir o ficheiro."));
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
  const [data, setData] = useState<Data>(structuredClone(emptyData));
  const current = useRef(data);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const owner = useRef<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    async function sync(first: boolean) {
      const task = queue.current.then(async () => {
        try {
          const { data: ownerId } = await supabase.rpc("my_kitchen_owner");
          const kitchen = (ownerId as string | null) ?? userId!;
          owner.current = kitchen;
          const account = await fetchAccount(kitchen);
          const linkKey = `linked:${userId}`;
          let next: Data;
          if (kitchen !== userId) {
            next = account ?? structuredClone(emptyData);
          } else if (first && !(await readFlag(linkKey))) {
            next = mergeData(account ?? {}, await readData());
            await pushAccount(kitchen, next);
            await writeFlag(linkKey);
          } else {
            next = account ?? current.current;
            if (!account) await pushAccount(kitchen, next);
          }
          await persist(next);
          if (!alive) return;
          current.current = next;
          setData(next);
          setError("");
        } catch (e) {
          if (alive) setError(e instanceof Error ? e.message : "Sem ligação à conta.");
        }
      });
      queue.current = task;
      await task;
    }
    void sync(true);
    const refresh = () => {
      if (document.visibilityState === "visible") void sync(false);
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
  useEffect(() => {
    readData()
      .then((d) => {
        current.current = d;
        setData(d);
        setReady(true);
      })
      .catch((e) => {
        setError(String(e.message));
        setReady(true);
      });
  }, []);
  async function save(update: (d: Data) => Data, files: { id: string; file: File }[] = []) {
    if (!auth.canWrite()) {
      setNotice("Versão de experiência: crie conta para gravar alterações.");
      return false;
    }
    let ok = false;
    const task = queue.current.then(async () => {
      try {
        if (!auth.canWrite()) {
          setNotice("Entre novamente para guardar alterações.");
          return;
        }
        const uid = auth.user?.id ? (owner.current ?? auth.user.id) : undefined;
        const latest = uid ? ((await fetchAccount(uid)) ?? current.current) : current.current;
        const next = update(latest);
        if (uid) await pushAccount(uid, next);
        await persist(next, files);
        current.current = next;
        setData(next);
        setError("");
        setNotice("Alterações guardadas na sua conta.");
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
    <Context.Provider value={{ data, ready, error, notice, save, notify: setNotice, resync: () => setVersion((v) => v + 1) }}>
      {children}
    </Context.Provider>
  );
}
export function useMise() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("Armazenamento indisponível");
  return ctx;
}
