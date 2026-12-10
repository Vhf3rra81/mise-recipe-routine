import { getRequestHeader } from "@tanstack/react-start/server";
import { BLOCK_STEPS_MS, accountBlockApplies, isBlocked, type AttemptRow, type LimitRule } from "./login-limit";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];
export type LimitKey = { key: string; rule: LimitRule };

/** Client address set by the hosting edge (Cloudflare overwrites cf-connecting-ip); X-Forwarded-For is never trusted because the browser can send it. */
export function clientIp() {
  return getRequestHeader("cf-connecting-ip")?.trim() || "unknown";
}
/** Keys are stored hashed so no address, section or username is kept in clear text. */
export async function limitKey(kind: string, value: string, rule: LimitRule): Promise<LimitKey> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`mise-login:${kind}:${value.toLowerCase()}`)));
  return { key: `${kind}:${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`, rule };
}
const toRow = (r: { failures: number; window_start: string; strikes: number; blocked_until: string | null; updated_at: string }): AttemptRow => ({
  lastFailure: Date.parse(r.updated_at), failures: r.failures, windowStart: Date.parse(r.window_start), strikes: r.strikes, blockedUntil: r.blocked_until ? Date.parse(r.blocked_until) : null,
});
async function read(admin: Admin, keys: LimitKey[]) {
  const { data } = await admin.from("login_attempts").select("key, failures, window_start, strikes, blocked_until, updated_at").in("key", keys.map((k) => k.key));
  return new Map((data ?? []).map((r) => [r.key, toRow(r)]));
}
/** Checks the address and account keys; the account block only stops addresses with recent failures. */
export async function loginBlock(admin: Admin, ipKey: LimitKey | null, accountKey: LimitKey) {
  const rows = await read(admin, ipKey ? [ipKey, accountKey] : [accountKey]);
  const now = Date.now();
  const ipRow = ipKey ? rows.get(ipKey.key) : undefined;
  const ipBlocked = isBlocked(ipRow, now);
  const accountBlocked = isBlocked(rows.get(accountKey.key), now) && accountBlockApplies(ipRow, !!ipKey, now);
  return { blocked: ipBlocked || accountBlocked, ipBlocked };
}
/** Recent failures per key, for the owner's team panel. */
export async function attemptStatus(admin: Admin, keys: LimitKey[]) {
  const rows = await read(admin, keys);
  const now = Date.now();
  return keys.map((k) => { const r = rows.get(k.key); return { key: k.key, recent: !!r && (r.failures > 0 || isBlocked(r, now)), blocked: isBlocked(r, now) }; });
}
/** One atomic database call per key (row lock), so parallel failures are all counted. */
export async function recordFailure(admin: Admin, keys: LimitKey[]) {
  const now = Date.now();
  const results = await Promise.all(keys.map((k) => admin.rpc("record_login_failure", { _key: k.key, _max: k.rule.max, _window_ms: k.rule.windowMs, _steps_ms: [...BLOCK_STEPS_MS] })));
  const blocked = results.filter((r) => r.data && Date.parse(r.data) > now).length;
  if (blocked) console.warn("login limit: blocked keys", blocked);
  await admin.from("login_attempts").delete().lt("updated_at", new Date(now - 7 * 86_400_000).toISOString());
}
export async function recordSuccess(admin: Admin, keys: LimitKey[]) {
  await admin.from("login_attempts").delete().in("key", keys.map((k) => k.key));
}
