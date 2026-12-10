/** Failed-login limiter rules (pure): a window of failures then progressive blocks of 1, 5 and 15 minutes. */
export type AttemptRow = { failures: number; windowStart: number; strikes: number; blockedUntil: number | null; lastFailure?: number };
/** Strikes reset after this long without failures. */
export const STRIKE_DECAY_MS = 24 * 60 * 60_000;
export type LimitRule = { max: number; windowMs: number };
export const IP_RULE: LimitRule = { max: 5, windowMs: 10 * 60_000 };
export const ACCOUNT_RULE: LimitRule = { max: 20, windowMs: 60 * 60_000 };
export const BLOCK_STEPS_MS = [60_000, 5 * 60_000, 15 * 60_000] as const;
/** Most password checks one section sign-in may make. */
export const MAX_SECTION_CHECKS = 3;

export const isBlocked = (row: AttemptRow | null | undefined, now: number) => !!row?.blockedUntil && row.blockedUntil > now;

export function registerFailure(row: AttemptRow | null | undefined, now: number, rule: LimitRule): AttemptRow {
  const fresh = !row || now - row.windowStart >= rule.windowMs;
  const next: AttemptRow = {
    failures: (fresh ? 0 : row.failures) + 1,
    windowStart: fresh ? now : row.windowStart,
    strikes: row && row.lastFailure !== undefined && now - row.lastFailure >= STRIKE_DECAY_MS ? 0 : (row?.strikes ?? 0),
    lastFailure: now,
    blockedUntil: row?.blockedUntil && row.blockedUntil > now ? row.blockedUntil : null,
  };
  if (next.failures >= rule.max) {
    const step = BLOCK_STEPS_MS[Math.min(next.strikes, BLOCK_STEPS_MS.length - 1)];
    return { failures: 0, windowStart: now, lastFailure: now, strikes: next.strikes + 1, blockedUntil: now + (step ?? BLOCK_STEPS_MS[0]) };
  }
  return next;
}

/** A section/username block only stops addresses that failed recently; an address with no record still gets in. Unknown address: the block applies. */
export function accountBlockApplies(ipRow: AttemptRow | null | undefined, ipKnown: boolean, now: number) {
  if (!ipKnown) return true;
  if (!ipRow) return false;
  return ipRow.failures > 0 || isBlocked(ipRow, now) || (ipRow.strikes > 0 && (ipRow.lastFailure === undefined || now - ipRow.lastFailure < STRIKE_DECAY_MS));
}
