/**
 * "Responsável" on manual stock movements. The schema keeps only `note`, so the name rides inside it
 * after a fixed marker and is split back out for display. Informative only: login is per profile.
 */
export const BY_MARKER = "\n— Responsável: ";
const STORAGE_KEY = "mise:last-responsible";

export function cleanName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, 40);
}
export function withResponsible(note: string | undefined, name: string): string | undefined {
  const by = cleanName(name);
  if (!by) return note;
  return `${note ?? ""}${BY_MARKER}${by}`;
}
export function splitResponsible(note: string | undefined): { note?: string; byName?: string } {
  if (!note) return {};
  const i = note.lastIndexOf(BY_MARKER);
  if (i < 0) return { note };
  const rest = note.slice(0, i);
  return { note: rest || undefined, byName: note.slice(i + BY_MARKER.length) || undefined };
}
export function loadLastResponsible(): string {
  try { return typeof localStorage === "undefined" ? "" : localStorage.getItem(STORAGE_KEY) ?? ""; } catch { return ""; }
}
export function rememberResponsible(name: string): void {
  try { const v = cleanName(name); if (v) localStorage.setItem(STORAGE_KEY, v); } catch { /* storage unavailable */ }
}
