import { describe, expect, it } from "vitest";
import { openTeamPassword, sealTeamPassword } from "./section-access-vault.server";

describe("persistent team access encryption", () => {
  it("restores the generated password only with the same secret, kitchen and section", async () => {
    const envelope = await sealTeamPassword("test-secret", "kitchen-1", "Patisserie", "CorrectHorse7");
    expect(envelope).not.toContain("CorrectHorse7");
    await expect(openTeamPassword("test-secret", "kitchen-1", "Patisserie", envelope)).resolves.toBe("CorrectHorse7");
    await expect(openTeamPassword("other-secret", "kitchen-1", "Patisserie", envelope)).rejects.toThrow();
    await expect(openTeamPassword("test-secret", "kitchen-2", "Patisserie", envelope)).rejects.toThrow();
    await expect(openTeamPassword("test-secret", "kitchen-1", "Staff", envelope)).rejects.toThrow();
  });

  it("uses a fresh nonce and rejects altered ciphertext", async () => {
    const first = await sealTeamPassword("test-secret", "kitchen-1", "Staff", "SamePassword7");
    const second = await sealTeamPassword("test-secret", "kitchen-1", "Staff", "SamePassword7");
    expect(first).not.toBe(second);
    const parts = first.split(".");
    const encrypted = parts[2] ?? "";
    parts[2] = `${encrypted.slice(0, -2)}${encrypted.endsWith("AA") ? "BB" : "AA"}`;
    await expect(openTeamPassword("test-secret", "kitchen-1", "Staff", parts.join("."))).rejects.toThrow();
  });
});
