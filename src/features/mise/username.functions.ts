import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { usernamePattern } from "./username";

// Public by design: it only returns a session when the password matches, and the same
// generic failure for unknown usernames and wrong passwords, so no e-mail is ever exposed.
export const signInWithUsername = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ username: z.string().trim().regex(usernamePattern), password: z.string().min(1).max(72) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createClient } = await import("@supabase/supabase-js");
    const failed = { ok: false as const, access_token: "", refresh_token: "" };
    const { data: row } = await supabaseAdmin
      .from("usernames").select("user_id").ilike("username", data.username.replace(/[%_\\]/g, "\\$&")).maybeSingle();
    if (!row) return failed;
    const { data: found } = await supabaseAdmin.auth.admin.getUserById(row.user_id);
    const email = found.user?.email;
    if (!email) return failed;
    const anon = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: session, error } = await anon.auth.signInWithPassword({ email, password: data.password });
    if (error || !session.session) return failed;
    return { ok: true as const, access_token: session.session.access_token, refresh_token: session.session.refresh_token };
  });