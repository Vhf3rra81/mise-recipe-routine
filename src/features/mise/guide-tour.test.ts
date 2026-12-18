import { expect, it } from "vitest";
import { areaStart, guideAreas, guidePending, guideSteps, pathStart } from "./guide-tour";

const ids = (section: string | null, admin: boolean) => guideSteps(section, admin).map((step) => step.id);

it("walks the admin through every area, ending with the team", () => {
  expect(ids(null, true)).toEqual(["plano", "pessoas", "tarefas", "fichas", "anexos", "mise", "compras", "imprimir", "stock", "equipa"]);
  expect(guideAreas(guideSteps(null, true))).toEqual(["Plano de hoje", "Tarefas diárias", "Fichas técnicas", "Mise-en-place", "Compras", "Stock", "Equipa e acesso"]);
});
it("never sends a section profile to shopping, stock, people planning or team access", () => {
  for (const section of ["Garde-manger", "Saucier", "Entremetier", "Staff", "Patisserie", "Sous-Chef"]) {
    const steps = guideSteps(section, false);
    expect(steps.map((step) => step.to)).not.toContain("/compras");
    expect(steps.map((step) => step.to)).not.toContain("/inventario");
    expect(steps.map((step) => step.id)).not.toContain("pessoas");
    expect(steps.map((step) => step.id)).not.toContain("equipa");
  }
});
it("explains filling a recipe from a file only to profiles that can create recipes", () => {
  expect(ids("Garde-manger", false)).toEqual(["plano", "tarefas-consulta", "fichas-consulta", "mise"]);
  expect(guideSteps("Staff", false).some((step) => step.tryIt)).toBe(false);
  expect(ids("Patisserie", false)).toContain("tarefas");
  expect(ids(null, false)).not.toContain("tarefas-consulta");
  expect(ids("Staff", false)).not.toContain("anexos");
  expect(ids("Patisserie", false)).toContain("anexos");
  expect(ids("Sous-Chef", false)).toContain("anexos");
});
it("shows team access to the admin only", () => {
  expect(ids(null, false)).not.toContain("equipa");
});
it("starts at the chosen area and follows the tab the user opens", () => {
  const steps = guideSteps(null, true);
  expect(steps[areaStart(steps, "Compras")]?.id).toBe("compras");
  expect(steps[pathStart(steps, "/inventario")]?.id).toBe("stock");
  expect(steps[pathStart(steps, "/fichas")]?.id).toBe("fichas");
  expect(pathStart(guideSteps("Staff", false), "/compras")).toBe(-1);
  expect(pathStart(steps, "/")).toBe(-1);
});
it("opens automatically on first entry until the account completes the guide", () => {
  expect(guidePending(undefined)).toBe(true);
  expect(guidePending({})).toBe(true);
  expect(guidePending({ mise_guide_pending: true })).toBe(true);
  expect(guidePending({ mise_guide_pending: false })).toBe(false);
});
