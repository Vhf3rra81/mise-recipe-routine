import { expect, it } from "vitest";
import { authenticateSection, generatePassword, sectionEmail } from "./section-accounts";

it("section logins are unique per team and per section", () => {
  expect(sectionEmail("Garde-manger", "MISE-ABC123")).not.toBe(sectionEmail("Garde-manger", "MISE-XYZ789"));
  expect(sectionEmail("Garde-manger", "MISE-ABC123")).not.toBe(sectionEmail("Saucier", "MISE-ABC123"));
  expect(sectionEmail("Garde-manger", "mise-abc123")).toBe(sectionEmail("Garde-manger", "MISE-ABC123"));
});

it("generated passwords are long and differ each time", () => {
  const a = generatePassword();
  expect(a).toHaveLength(12);
  expect(generatePassword()).not.toBe(a);
});

it("signs into the correct team with its section password alone, without a group code", async () => {
  const result = await authenticateSection(["team-a-section", "team-b-section"], "existing-password", async (id, password) =>
    id === "team-b-section" && password === "existing-password"
      ? { userId: id, access_token: "test-access", refresh_token: "test-refresh" } : null);
  expect(result?.userId).toBe("team-b-section");
});

it("rejects an incorrect section password", async () => {
  expect(await authenticateSection(["section-a"], "wrong-password", async () => null)).toBeNull();
});

it("rejects ambiguous matching credentials across kitchens", async () => {
  expect(await authenticateSection(["section-a", "section-b"], "same-password", async (id) =>
    ({ userId: id, access_token: "test-access", refresh_token: "test-refresh" }))).toBeNull();
});

it("does not accept a session belonging to a different section member", async () => {
  expect(await authenticateSection(["section-a"], "password", async () =>
    ({ userId: "other-account", access_token: "test-access", refresh_token: "test-refresh" }))).toBeNull();
});