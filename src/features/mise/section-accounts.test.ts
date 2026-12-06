import { expect, it } from "vitest";
import { generatePassword, sectionEmail } from "./section-accounts";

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