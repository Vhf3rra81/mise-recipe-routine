import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: (n: string) => ({ "x-forwarded-for": "1.2.3.4" } as Record<string, string>)[n] }));
import { clientIp, recordFailure } from "./login-limit.server";
import { ACCOUNT_RULE, isBlocked, registerFailure, type AttemptRow } from "./login-limit";

/** Fake database whose record_login_failure is one atomic step, like the row-locked SQL function. */
function fakeAdmin() {
  const rows = new Map<string, AttemptRow>();
  let reads = 0;
  const admin = {
    rpc: async (_: string, a: { _key: string; _max: number; _window_ms: number }) => {
      await new Promise((r) => setTimeout(r, Math.random() * 5));
      const next = registerFailure(rows.get(a._key), Date.now(), { max: a._max, windowMs: a._window_ms });
      rows.set(a._key, next);
      return { data: next.blockedUntil ? new Date(next.blockedUntil).toISOString() : null };
    },
    from: () => ({ select: () => { reads++; return { in: async () => ({ data: [] }) }; }, upsert: async () => ({}), delete: () => ({ lt: async () => ({}) }) }),
  };
  return { admin: admin as never, rows, reads: () => reads };
}
describe("parallel failures", () => {
  it("counts 20 parallel failures and blocks the key", async () => {
    const { admin, rows, reads } = fakeAdmin();
    const key = { key: "section:x", rule: ACCOUNT_RULE };
    let total = 0;
    const origRpc = (admin as { rpc: (...a: never[]) => unknown }).rpc;
    (admin as { rpc: unknown }).rpc = (...a: never[]) => { total++; return origRpc(...a); };
    await Promise.all(Array.from({ length: 20 }, () => recordFailure(admin, [key])));
    expect(total).toBe(20);
    expect(reads()).toBe(0);
    expect(isBlocked(rows.get("section:x"), Date.now())).toBe(true);
  });
});
describe("client address", () => {
  it("ignores a browser-sent X-Forwarded-For", () => {
    expect(clientIp()).toBe("unknown");
  });
});
