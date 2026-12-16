import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { sections } from "./domain";
import { IP_RULE, ACCOUNT_RULE, MAX_SECTION_CHECKS } from "./login-limit";
import { accessExpired, authenticateSection } from "./section-accounts";

// Public credential exchange: membership identities never leave the server.
export const signInWithSection = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({
    section: z.enum(sections),
    password: z.string().min(6).max(72),
  }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const failed = { ok: false as const, access_token: "", refresh_token: "", retryLater: false, expired: false };
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return failed;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { createClient } = await import("@supabase/supabase-js");
      const { clientIp, limitKey, loginBlock, recordFailure, recordSuccess } = await import("./login-limit.server");
      const ip = clientIp();
      const ipKey = await limitKey("ip", ip, IP_RULE);
      const accountKey = await limitKey("section", data.section, ACCOUNT_RULE);
    const keys = [...(ip === "unknown" ? [] : [ipKey]), accountKey];
    const block = await loginBlock(supabaseAdmin, ip === "unknown" ? null : ipKey, accountKey);
    if (block.blocked) return { ...failed, retryLater: block.ipBlocked };
    const fail = async () => { await recordFailure(supabaseAdmin, keys); return failed; };
      const { data: members, error } = await supabaseAdmin
        .from("kitchen_members").select("user_id").eq("email", data.section);
      if (error || !members?.length) return await fail();
      const session = await authenticateSection(members.map((m) => m.user_id).slice(0, MAX_SECTION_CHECKS), data.password, async (userId, password) => {
        const { data: account, error: accountError } = await supabaseAdmin.auth.admin.getUserById(userId);
        const email = account.user?.email;
        if (accountError || !email) return null;
        const client = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { data: signedIn, error: signInError } = await client.auth.signInWithPassword({ email, password });
        if (signInError || !signedIn.session || signedIn.user?.id !== userId) return null;
        return { userId, access_token: signedIn.session.access_token, refresh_token: signedIn.session.refresh_token };
      });
      if (!session) return await fail();
      // Recheck membership after password verification, including concurrent removals.
      const { data: member, error: memberError } = await supabaseAdmin
        .from("kitchen_members").select("user_id, access_expires_at").eq("user_id", session.userId).eq("email", data.section).maybeSingle();
      if (memberError || !member) return await fail();
      await recordSuccess(supabaseAdmin, keys);
      if (accessExpired(member.access_expires_at)) return { ...failed, expired: true };
      return { ok: true as const, access_token: session.access_token, refresh_token: session.refresh_token };
    } catch { return failed; }
  });