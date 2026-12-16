import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { teamProfiles, managerProfiles } from "./domain";
import { accessExpiry, generatePassword, sectionEmail } from "./section-accounts";

export const issueSectionAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ section: z.enum(teamProfiles).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: role } = await supabaseAdmin
      .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (!role) return { error: "Só o administrador pode criar acessos da equipa.", accounts: [] };
    const { data: group } = await supabaseAdmin
      .from("kitchen_groups").select("id, code").eq("owner_id", context.userId).maybeSingle();
    if (!group) return { error: "Só a conta principal da equipa pode criar acessos.", accounts: [] };
    const { data: members } = await supabaseAdmin
      .from("kitchen_members").select("user_id, email").eq("group_id", group.id);
    const accounts: { section: string; username: string; password: string; expires: string }[] = [];
    for (const section of data.section ? [data.section] : teamProfiles) {
      const password = generatePassword();
      const expires = accessExpiry(Date.now());
      const email = sectionEmail(section, group.code);
      const existing = members?.find((m) => m.email === section);
      if (existing) {
        const { error } = await supabaseAdmin.auth.admin.updateUserById(existing.user_id, { password });
        if (error) { console.error("section reset", error.message); continue; }
        const { error: expiryError } = await supabaseAdmin.from("kitchen_members").update({ access_expires_at: expires }).eq("group_id", group.id).eq("user_id", existing.user_id);
        if (expiryError) { console.error("section expiry", expiryError.message); continue; }
      } else {
        const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
          email, password, email_confirm: true,
          user_metadata: { first_name: section, last_name: "", username: section, section_account: true },
        });
        if (error || !created.user) { console.error("section create", error?.message); continue; }
        const { error: memberError } = await supabaseAdmin
          .from("kitchen_members").insert({ group_id: group.id, user_id: created.user.id, email: section, access_expires_at: expires });
        if (memberError) { await supabaseAdmin.auth.admin.deleteUser(created.user.id); continue; }
      }
      let username: string = section;
      // Managers sign in through the username login, so make sure they have one.
      if ((managerProfiles as readonly string[]).includes(section)) {
        const userId = existing?.user_id ?? (await supabaseAdmin.from("kitchen_members").select("user_id").eq("group_id", group.id).eq("email", section).maybeSingle()).data?.user_id;
        if (userId) {
          const { data: own } = await supabaseAdmin.from("usernames").select("username").eq("user_id", userId).maybeSingle();
          if (own) username = own.username;
          else {
            const base = section.replace(/\s+/g, "-");
            for (const candidate of [base, `${base}-${group.code.slice(-4)}`, `${base}-${generatePassword(4)}`]) {
              const { error: nameError } = await supabaseAdmin.from("usernames").insert({ user_id: userId, username: candidate });
              if (!nameError) { username = candidate; break; }
            }
          }
        }
      }
      accounts.push({ section, username, password, expires });
    }
    return { error: accounts.length ? "" : "Não foi possível criar os acessos.", accounts };
  });
/** Owner's view of recent failed logins on the team accesses, and unlocking them. */
async function teamKeys(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { ACCOUNT_RULE } = await import("./login-limit");
  const { limitKey } = await import("./login-limit.server");
  const { data: role } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  const { data: group } = await supabaseAdmin.from("kitchen_groups").select("id").eq("owner_id", userId).maybeSingle();
  if (!role || !group) return null;
  const { data: members } = await supabaseAdmin.from("kitchen_members").select("user_id, email").eq("group_id", group.id);
  const team = (members ?? []).filter((m) => (teamProfiles as readonly string[]).includes(m.email));
  const keys: { label: string; key: Awaited<ReturnType<typeof limitKey>> }[] = [];
  for (const m of team) {
    keys.push({ label: m.email, key: await limitKey("section", m.email, ACCOUNT_RULE) });
    const { data: own } = await supabaseAdmin.from("usernames").select("username").eq("user_id", m.user_id).maybeSingle();
    if (own) keys.push({ label: own.username, key: await limitKey("user", own.username, ACCOUNT_RULE) });
  }
  return { supabaseAdmin, keys };
}
export const teamLoginStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const t = await teamKeys(context.userId);
    if (!t) return { items: [] as { label: string; blocked: boolean }[] };
    const { attemptStatus } = await import("./login-limit.server");
    const status = await attemptStatus(t.supabaseAdmin, t.keys.map((k) => k.key));
    return { items: t.keys.flatMap((k, i) => (status[i]?.recent ? [{ label: k.label, blocked: !!status[i]?.blocked }] : [])) };
  });
export const unlockTeamAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const t = await teamKeys(context.userId);
    if (!t) return { ok: false };
    await t.supabaseAdmin.from("login_attempts").delete().in("key", t.keys.map((k) => k.key.key));
    return { ok: true };
  });
