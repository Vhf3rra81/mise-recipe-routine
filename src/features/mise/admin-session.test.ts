import { describe, expect, it } from "vitest";
import { adminSessionActive, passwordSessionDeadline } from "./admin-session";

describe("Administrator password session", () => {
  const login = 1_795_902_000_000;
  const deadline = passwordSessionDeadline(login / 1000);

  it("lasts exactly one hour from password authentication", () => {
    expect(deadline).toBe(login + 3_600_000);
    expect(adminSessionActive(deadline, login + 3_599_999)).toBe(true);
  });

  it("requires a password again at one hour and afterwards", () => {
    expect(adminSessionActive(deadline, login + 3_600_000)).toBe(false);
    expect(adminSessionActive(deadline, login + 3_600_001)).toBe(false);
  });

  it("fails closed without a verified deadline", () => {
    expect(adminSessionActive(null, login)).toBe(false);
    expect(adminSessionActive(Number.NaN, login)).toBe(false);
  });
});
