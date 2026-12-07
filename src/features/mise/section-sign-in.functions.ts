import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { teamProfiles } from "./domain";
import { authenticateSection } from "./section-accounts";

// Public credential exchange: membership identities never leave the server.
export const signInWithSection = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({
    section: z.enum(teamProfiles),
    password: z.string().min(6).max(72),
  }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const failed = { ok: false as const, access_token: "", refresh_token: "" };
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return failed;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { createClient } = await import("@supabase/supabase-js");
      const { data: members, error } = await supabaseAdmin
        .from("kitchen_members").select("user_id").eq("email", data.section);
      if (error || !members?.length) return failed;
      const session = await authenticateSection(members.map((m) => m.user_id), data.password, async (userId, password) => {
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
      if (!session) return failed;
      // Recheck membership after password verification, including concurrent removals.
      const { data: member, error: memberError } = await supabaseAdmin
        .from("kitchen_members").select("user_id").eq("user_id", session.userId).eq("email", data.section).maybeSingle();
      if (memberError || !member) return failed;
      return { ok: true as const, access_token: session.access_token, refresh_token: session.refresh_token };
    } catch { return failed; }
  });