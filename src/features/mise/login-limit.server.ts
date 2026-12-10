import { getRequestHeader } from "@tanstack/react-start/server";
import { isBlocked, registerFailure, type AttemptRow, type LimitRule } from "./login-limit";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];
export type LimitKey = { key: string; rule: LimitRule };

/** Client address set by the hosting edge; a browser-sent X-Forwarded-For is only a fallback. */
export function clientIp() {
  return getRequestHeader("cf-connecting-ip")?.trim() || getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
/** Keys are stored hashed so no address, section or username is kept in clear text. */
export async function limitKey(kind: string, value: string, rule: LimitRule): Promise<LimitKey> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`mise-login:${kind}:${value.toLowerCase()}`)));
  return { key: `${kind}:${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`, rule };
}
const toRow = (r: { failures: number; window_start: string; strikes: number; blocked_until: string | null }): AttemptRow => ({
  failures: r.failures, windowStart: Date.parse(r.window_start), strikes: r.strikes, blockedUntil: r.blocked_until ? Date.parse(r.blocked_until) : null,
});
async function read(admin: Admin, keys: LimitKey[]) {
  const { data } = await admin.from("login_attempts").select("key, failures, window_start, strikes, blocked_until").in("key", keys.map((k) => k.key));
  return new Map((data ?? []).map((r) => [r.key, toRow(r)]));
}
/** Returns which of the keys are blocked now. */
export async function blockedKeys(admin: Admin, keys: LimitKey[]) {
  const rows = await read(admin, keys);
  const now = Date.now();
  return keys.filter((k) => isBlocked(rows.get(k.key), now)).map((k) => k.key);
}
export async function recordFailure(admin: Admin, keys: LimitKey[]) {
  const rows = await read(admin, keys);
  const now = Date.now();
  const upserts = keys.map((k) => {
    const r = registerFailure(rows.get(k.key), now, k.rule);
    return { key: k.key, failures: r.failures, window_start: new Date(r.windowStart).toISOString(), strikes: r.strikes, blocked_until: r.blockedUntil ? new Date(r.blockedUntil).toISOString() : null, updated_at: new Date(now).toISOString() };
  });
  await admin.from("login_attempts").upsert(upserts);
  const blocked = upserts.filter((u) => u.blocked_until && Date.parse(u.blocked_until) > now).length;
  if (blocked) console.warn("login limit: blocked keys", blocked);
  await admin.from("login_attempts").delete().lt("updated_at", new Date(now - 7 * 86_400_000).toISOString());
}
export async function recordSuccess(admin: Admin, keys: LimitKey[]) {
  await admin.from("login_attempts").delete().in("key", keys.map((k) => k.key));
}
