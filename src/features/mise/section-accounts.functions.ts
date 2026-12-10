import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { teamProfiles, managerProfiles } from "./domain";
import { generatePassword, sectionEmail } from "./section-accounts";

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
    const accounts: { section: string; username: string; password: string }[] = [];
    for (const section of data.section ? [data.section] : teamProfiles) {
      const password = generatePassword();
      const email = sectionEmail(section, group.code);
      const existing = members?.find((m) => m.email === section);
      if (existing) {
        const { error } = await supabaseAdmin.auth.admin.updateUserById(existing.user_id, { password });
        if (error) { console.error("section reset", error.message); continue; }
      } else {
        const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
          email, password, email_confirm: true,
          user_metadata: { first_name: section, last_name: "", username: section, section_account: true },
        });
        if (error || !created.user) { console.error("section create", error?.message); continue; }
        const { error: memberError } = await supabaseAdmin
          .from("kitchen_members").insert({ group_id: group.id, user_id: created.user.id, email: section });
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
      accounts.push({ section, username, password });
    }
    return { error: accounts.length ? "" : "Não foi possível criar os acessos.", accounts };
  });