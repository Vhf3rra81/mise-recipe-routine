import { expect, it } from "vitest";
import { installedMode } from "./installed-mode";

it("recognizes iOS installation even when display-mode is not reported", () => {
  expect(installedMode(true, false)).toBe(true);
});
it("recognizes Android standalone, fullscreen or minimal-ui installation", () => {
  expect(installedMode(false, true)).toBe(true);
});
it("keeps the browser's normal navigation when not installed", () => {
  expect(installedMode(false, false)).toBe(false);
});
