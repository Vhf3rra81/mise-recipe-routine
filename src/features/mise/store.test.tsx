import { IDBFactory } from "fake-indexeddb";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MiseProvider, useMise } from "./store";
import { emptyData, type Data } from "./domain";

const mocks = vi.hoisted(() => ({ uid: null as string | null, account: null as Data | null, push: vi.fn(async (_row: { user_id: string; data: Data }) => ({ error: null })) }));
vi.mock("./auth", () => ({ useAuth: () => ({ user: mocks.uid ? { id: mocks.uid } : null, canWrite: () => !!mocks.uid }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: async () => ({ data: mocks.uid, error: null }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mocks.account ? { data: mocks.account } : null, error: null }) }) }), upsert: mocks.push }),
} }));
let observed: ReturnType<typeof useMise> | undefined;
function Probe() { observed = useMise(); return null; }
function secretData(): Data { return { ...emptyData, stock: [{ id: "s", product: "Private ingredient", unit: "kg", amount: 20, date: "2026-12-04" }] }; }
async function seed(key: string, data: Data) {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("mise-local", 1);
    request.onupgradeneeded = () => { request.result.createObjectStore("records"); request.result.createObjectStore("files"); };
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("records", "readwrite");
      tx.objectStore("records").put(data, key);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
    request.onerror = () => reject(request.error);
  });
}
beforeEach(() => { vi.stubGlobal("indexedDB", new IDBFactory()); mocks.uid = null; mocks.account = null; mocks.push.mockClear(); observed = undefined; });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("trial never exposes previously saved account or legacy records", async () => {
  await seed("data", secretData());
  await seed("data:alice:alice", secretData());
  render(<MiseProvider><Probe /></MiseProvider>);
  await waitFor(() => expect(observed?.ready).toBe(true));
  expect(observed?.data.stock ?? []).toEqual([]);
  expect(mocks.push).not.toHaveBeenCalled();
});
it("a new account never imports another account's cache or unowned legacy data", async () => {
  await seed("data", secretData());
  await seed("data:alice:alice", secretData());
  mocks.uid = "bob";
  render(<MiseProvider><Probe /></MiseProvider>);
  await waitFor(() => expect(mocks.push).toHaveBeenCalled());
  expect(mocks.push.mock.calls[0]?.[0]).toMatchObject({ user_id: "bob", data: { stock: [] } });
  expect(observed?.data.stock ?? []).toEqual([]);
});
it("sign-out clears visible private data immediately", async () => {
  mocks.uid = "alice"; mocks.account = secretData();
  const view = render(<MiseProvider><Probe /></MiseProvider>);
  await waitFor(() => expect(observed?.data.stock?.[0]?.amount).toBe(20));
  mocks.uid = null;
  await act(async () => view.rerender(<MiseProvider><Probe /></MiseProvider>));
  expect(observed?.data.stock ?? []).toEqual([]);
});