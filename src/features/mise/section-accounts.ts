import { teamProfiles } from "./domain";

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