import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { usernamePattern } from "./username";
import { IP_RULE, ACCOUNT_RULE } from "./login-limit";
import { accessExpired } from "./section-accounts";

// Public by design: it only returns a session when the password matches, and the same
// generic failure for unknown usernames and wrong passwords, so no e-mail is ever exposed.
export const signInWithUsername = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ username: z.string().trim().regex(usernamePattern), password: z.string().min(1).max(72) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createClient } = await import("@supabase/supabase-js");
    const failed = { ok: false as const, access_token: "", refresh_token: "", retryLater: false, expired: false };
    const { clientIp, limitKey, loginBlock, recordFailure, recordSuccess } = await import("./login-limit.server");
    const ip = clientIp();
      const ipKey = await limitKey("ip", ip, IP_RULE);
    const accountKey = await limitKey("user", data.username, ACCOUNT_RULE);
    const keys = [...(ip === "unknown" ? [] : [ipKey]), accountKey];
    const block = await loginBlock(supabaseAdmin, ip === "unknown" ? null : ipKey, accountKey);
    if (block.blocked) return { ...failed, retryLater: block.ipBlocked };
    const fail = async () => { await recordFailure(supabaseAdmin, keys); return failed; };
    const { data: row } = await supabaseAdmin
      .from("usernames").select("user_id").ilike("username", data.username.replace(/[%_\\]/g, "\\$&")).maybeSingle();
    if (!row) return await fail();
    const { data: found } = await supabaseAdmin.auth.admin.getUserById(row.user_id);
    const email = found.user?.email;
    if (!email) return await fail();
    const anon = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: session, error } = await anon.auth.signInWithPassword({ email, password: data.password });
    if (error || !session.session) return await fail();
    await recordSuccess(supabaseAdmin, keys);
    // Team passwords expire; say so only after the password itself was correct.
    const { data: member } = await supabaseAdmin.from("kitchen_members").select("access_expires_at").eq("user_id", row.user_id).maybeSingle();
    if (accessExpired(member?.access_expires_at)) return { ...failed, expired: true };
    return { ok: true as const, access_token: session.session.access_token, refresh_token: session.session.refresh_token };
  });