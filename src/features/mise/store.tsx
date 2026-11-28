import { useAuth } from "./auth";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { emptyData, type Data } from "./domain";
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
        const next = update(current.current);
        await persist(next, files);
        current.current = next;
        setData(next);
        setError("");
        setNotice("Alterações guardadas neste navegador.");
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
    <Context.Provider value={{ data, ready, error, notice, save, notify: setNotice }}>
      {children}
    </Context.Provider>
  );
}
export function useMise() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("Armazenamento indisponível");
  return ctx;
}
