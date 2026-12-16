import { teamProfiles, ACCESS_DAYS } from "./domain";

export type Section = (typeof teamProfiles)[number];
export const sectionSlug = (section: string) =>
  section.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Section logins are scoped per team: the team code plus the section name form the credential. */
export function sectionEmail(section: string, teamCode: string) {
  return `${sectionSlug(section)}.${sectionSlug(teamCode)}@seccoes.mise.app`;
}
export function generatePassword(length = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const values = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(values, (v) => chars[v % chars.length]).join("");
}

export type SectionSession = { userId: string; access_token: string; refresh_token: string };
/** Only a unique password-verified membership can identify a team without its code. */
export async function authenticateSection(
  userIds: readonly string[],
  password: string,
  authenticate: (userId: string, password: string) => Promise<SectionSession | null>,
): Promise<SectionSession | null> {
  let match: SectionSession | null = null;
  for (const userId of new Set(userIds)) {
    const session = await authenticate(userId, password);
    if (!session || session.userId !== userId) continue;
    if (match) return null;
    match = session;
  }
  return match;
}
/** A generated team password is valid for ACCESS_DAYS from the moment the admin issues it. */
export const accessExpiry = (issuedAt: number) => new Date(issuedAt + ACCESS_DAYS * 86_400_000).toISOString();
/** Accounts without an expiry (the admin and ordinary e-mail accounts) never expire. */
export const accessExpired = (expiresAt: string | null | undefined, now = Date.now()) => !!expiresAt && Date.parse(expiresAt) <= now;
