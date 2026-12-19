import { expect, it } from "vitest";
import { areaStart, guideAreas, guidePending, guideSteps, pathStart, tourPlacement, unionBox } from "./guide-tour";

const ids = (section: string | null, admin: boolean) => guideSteps(section, admin).map((step) => step.id);

it("walks the admin through every area, ending with the team", () => {
  expect(ids(null, true)).toEqual(["plano", "pessoas", "tarefas", "voz", "fichas", "anexos", "mise", "mise-ficha", "compras", "imprimir", "stock", "equipa"]);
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
it("keeps the whole presented area bright: joins the visible controls and ignores hidden ones", () => {
  expect(unionBox([{ top: 100, left: 20, width: 200, height: 40 }, { top: 160, left: 50, width: 300, height: 60 }, { top: 0, left: 0, width: 0, height: 0 }], 8)).toEqual({ top: 92, left: 12, width: 346, height: 136 });
  expect(unionBox([{ top: 0, left: 0, width: 0, height: 0 }])).toBeNull();
  expect(unionBox([])).toBeNull();
});
it("explains voice input and linking a recipe only to profiles that can create tasks", () => {
  expect(ids("Staff", false)).not.toContain("voz");
  expect(ids("Staff", false)).not.toContain("mise-ficha");
  expect(ids("Sous-Chef", false)).toEqual(expect.arrayContaining(["voz", "mise-ficha"]));
});

it("anchors beside a desktop target without covering it", () => {
  const p = tourPlacement({ left: 100, top: 100, width: 200, height: 50 }, { width: 360, height: 210 }, { left: 0, top: 0, width: 1280, height: 1800 }, false);
  expect(p.top).toBe(166); expect(p.left).toBeGreaterThanOrEqual(16);
});
it("keeps phone tooltips above the bottom tabs, including installed mode", () => {
  const p = tourPlacement({ left: 16, top: 500, width: 160, height: 44 }, { width: 358, height: 220 }, { left: 0, top: 0, width: 390, height: 680 }, true);
  expect(p.side).toBe("top"); expect(p.top + 220).toBeLessThanOrEqual(664);
  expect(p.left).toBe(16); expect(p.arrow).toBeGreaterThanOrEqual(20);
});

it("uses a side on a short landscape screen instead of covering the target", () => {
 const p = tourPlacement({ left: 12, top: 169, width: 292, height: 144 }, { width: 300, height: 218 }, { left: 0, top: 0, width: 667, height: 302 }, false);
 expect(p.side).toBe("right"); expect(p.left).toBeGreaterThanOrEqual(304); expect(p.top + 218).toBeLessThanOrEqual(286);
});
