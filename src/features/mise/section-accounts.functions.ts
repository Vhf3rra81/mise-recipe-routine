import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { teamProfiles, managerProfiles } from "./domain";
import { accessExpiry, generatePassword, sectionEmail } from "./section-accounts";

export const issueSectionAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ section: z.enum(teamProfiles).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "no-store");
    const encryptionSecret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!encryptionSecret) return { error: "Não foi possível criar os acessos.", accounts: [] };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: role } = await supabaseAdmin
      .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (!role) return { error: "Só o administrador pode criar acessos da equipa.", accounts: [] };
    const { data: group } = await supabaseAdmin
      .from("kitchen_groups").select("id, code").eq("owner_id", context.userId).maybeSingle();
    if (!group) return { error: "Só a conta principal da equipa pode criar acessos.", accounts: [] };
    const { data: members } = await supabaseAdmin
      .from("kitchen_members").select("user_id, email, access_expires_at").eq("group_id", group.id);
    const accounts: { section: string; username: string; password: string; expires: string }[] = [];
    let credentialFailure = false;
    for (const section of data.section ? [data.section] : teamProfiles) {
      const password = generatePassword();
      const expires = accessExpiry(Date.now());
      const email = sectionEmail(section, group.code);
      const existing = members?.find((m) => m.email === section);
      let passwordCiphertext: string;
      try {
        const { sealTeamPassword } = await import("./section-access-vault.server");
        passwordCiphertext = await sealTeamPassword(encryptionSecret, group.id, section, password);
      } catch {
        credentialFailure = true;
        continue;
      }
      let userId = existing?.user_id ?? "";
      if (existing) {
        // Move the validity first: a failed vault write then differs from the old credential and cannot present it as current.
        const { error: expiryError } = await supabaseAdmin.from("kitchen_members").update({ access_expires_at: expires }).eq("group_id", group.id).eq("user_id", existing.user_id);
        if (expiryError) { credentialFailure = true; console.error("section expiry", expiryError.message); continue; }
        const { error } = await supabaseAdmin.auth.admin.updateUserById(existing.user_id, { password });
        if (error) {
          credentialFailure = true;
          console.error("section reset", error.message);
          const { error: restoreError } = await supabaseAdmin.from("kitchen_members").update({ access_expires_at: existing.access_expires_at }).eq("group_id", group.id).eq("user_id", existing.user_id);
          if (restoreError) console.error("section expiry restore", restoreError.message);
          continue;
        }
      } else {
        const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
          email, password, email_confirm: true,
          user_metadata: { first_name: section, last_name: "", username: section, section_account: true },
        });
        if (error || !created.user) { credentialFailure = true; console.error("section create", error?.message); continue; }
        userId = created.user.id;
        const { error: memberError } = await supabaseAdmin
          .from("kitchen_members").insert({ group_id: group.id, user_id: userId, email: section, access_expires_at: expires });
        if (memberError) { credentialFailure = true; await supabaseAdmin.auth.admin.deleteUser(created.user.id); continue; }
      }
      let username: string = section;
      // Managers sign in through the username login, so make sure they have one.
      if ((managerProfiles as readonly string[]).includes(section)) {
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
      const { error: credentialError } = await supabaseAdmin.from("team_access_credentials").upsert({
        group_id: group.id,
        user_id: userId,
        section,
        username,
        password_ciphertext: passwordCiphertext,
        expires_at: expires,
        updated_at: new Date().toISOString(),
      }, { onConflict: "group_id,section" });
      if (credentialError) {
        credentialFailure = true;
        console.error("section credential save", credentialError.message);
        // Return the working new password once; expiry reconciliation prevents the previous vault row from being listed.
      }
      accounts.push({ section, username, password, expires });
    }
    return { error: credentialFailure ? "Alguns acessos não foram guardados. Tente renovar novamente." : accounts.length ? "" : "Não foi possível criar os acessos.", accounts };
  });
/** Only the admin owner can recover current credentials; expired records are removed. */
export const listSectionAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "no-store");
    const empty = { accounts: [] as { section: string; username: string; password: string; expires: string }[], error: "" };
    const encryptionSecret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!encryptionSecret) return empty;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: role } = await supabaseAdmin
      .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (!role) return empty;
    const { data: group } = await supabaseAdmin
      .from("kitchen_groups").select("id").eq("owner_id", context.userId).maybeSingle();
    if (!group) return empty;
    const now = new Date().toISOString();
    await supabaseAdmin.from("team_access_credentials").delete().eq("group_id", group.id).lte("expires_at", now);
    const { data: rows, error } = await supabaseAdmin.from("team_access_credentials")
      .select("user_id, section, username, password_ciphertext, expires_at")
      .eq("group_id", group.id).gt("expires_at", now).order("section");
    if (error || !rows || rows.length === 0) return empty;
    const [{ data: members }, { data: names }] = await Promise.all([
      supabaseAdmin.from("kitchen_members").select("user_id, access_expires_at").eq("group_id", group.id),
      supabaseAdmin.from("usernames").select("user_id, username").in("user_id", rows.flatMap((row) => row.user_id ? [row.user_id] : [])),
    ]);
    const memberById = new Map((members ?? []).map((member) => [member.user_id, member]));
    const currentNames = new Map((names ?? []).map((name) => [name.user_id, name.username]));
    const { openTeamPassword } = await import("./section-access-vault.server");
    const accounts: typeof empty.accounts = [];
    for (const row of rows) {
      if (!(teamProfiles as readonly string[]).includes(row.section)) continue;
      const member = row.user_id ? memberById.get(row.user_id) : null;
      // A partial renewal must not expose the previous password as though it were current.
      if (!member || member.access_expires_at !== row.expires_at) continue;
      try {
        const password = await openTeamPassword(encryptionSecret, group.id, row.section, row.password_ciphertext);
        const currentName = row.user_id ? currentNames.get(row.user_id) : null;
        const username = (managerProfiles as readonly string[]).includes(row.section) ? currentName ?? row.username : row.section;
        accounts.push({ section: row.section, username, password, expires: row.expires_at });
      } catch {
        console.error("section credential read failed");
      }
    }
    return { accounts, error: "" };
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
