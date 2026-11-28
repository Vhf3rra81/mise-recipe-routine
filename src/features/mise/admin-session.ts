/** The deadline comes from Cloud's verified password authentication timestamp. */
export const ADMIN_SESSION_MS = 60 * 60 * 1000;

export function adminSessionActive(expiresAt: number | null, now = Date.now()): boolean {
  return expiresAt !== null && Number.isFinite(expiresAt) && expiresAt > now;
}

export function passwordSessionDeadline(passwordTimestampSeconds: number): number {
  return passwordTimestampSeconds * 1000 + ADMIN_SESSION_MS;
}
