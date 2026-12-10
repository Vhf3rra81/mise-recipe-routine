import { describe, expect, it } from "vitest";
import { IP_RULE, ACCOUNT_RULE, isBlocked, registerFailure, type AttemptRow } from "./login-limit";

const fail = (n: number, rule = IP_RULE, start: AttemptRow | null = null, now = 0) => {
  let row = start;
  for (let i = 0; i < n; i++) row = registerFailure(row, now, rule);
  return row;
};
describe("login attempt limit", () => {
  it("blocks an address after 5 failures in 10 minutes, for 1 minute", () => {
    expect(isBlocked(fail(4), 0)).toBe(false);
    const row = fail(5);
    expect(isBlocked(row, 59_000)).toBe(true);
    expect(isBlocked(row, 60_000)).toBe(false);
  });
  it("blocks a section only after 20 failures in an hour", () => {
    expect(isBlocked(fail(19, ACCOUNT_RULE), 0)).toBe(false);
    expect(isBlocked(fail(20, ACCOUNT_RULE), 0)).toBe(true);
  });
  it("forgets failures once the window passes", () => {
    const row = registerFailure(fail(4), 10 * 60_000, IP_RULE);
    expect(row.failures).toBe(1);
  });
  it("grows the block to 5 and then 15 minutes", () => {
    const first = fail(5);
    const second = fail(5, IP_RULE, first, 120_000);
    expect(second?.blockedUntil).toBe(120_000 + 5 * 60_000);
    const third = fail(5, IP_RULE, second, 1_000_000);
    expect(third?.blockedUntil).toBe(1_000_000 + 15 * 60_000);
  });
  it("keys are independent: a blocked address does not block another", () => {
    const blocked = fail(5);
    expect(isBlocked(blocked, 0)).toBe(true);
    expect(isBlocked(null, 0)).toBe(false);
  });
});

describe("strike decay", () => {
  it("resets strikes after 24 hours without failures", () => {
    const blocked = fail(5);
    expect(blocked?.strikes).toBe(1);
    const later = registerFailure(blocked, 24 * 60 * 60_000, IP_RULE);
    expect(later.strikes).toBe(0);
    const soon = registerFailure(blocked, 60 * 60_000, IP_RULE);
    expect(soon.strikes).toBe(1);
  });
});

describe("account block only stops addresses that failed", () => {
  it("lets a clean address through and stops one with recent failures", async () => {
    const { accountBlockApplies } = await import("./login-limit");
    expect(accountBlockApplies(null, true, 0)).toBe(false);
    expect(accountBlockApplies(fail(1), true, 0)).toBe(true);
    expect(accountBlockApplies(null, false, 0)).toBe(true);
  });
});
