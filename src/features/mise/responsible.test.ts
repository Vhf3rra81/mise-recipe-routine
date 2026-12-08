import { describe, it, expect, beforeEach } from "vitest";
import { withResponsible, splitResponsible, loadLastResponsible, rememberResponsible } from "./responsible";

describe("Responsável em movimentos manuais", () => {
  beforeEach(() => { try { localStorage.clear(); } catch { /* none */ } });
  it("guarda e recupera o nome junto ao motivo", () => {
    const n = withResponsible("Queimado", "  Ana  Silva ");
    expect(splitResponsible(n)).toEqual({ note: "Queimado", byName: "Ana Silva" });
  });
  it("sem nome, a nota fica igual", () => {
    expect(withResponsible("Contagem física", "  ")).toBe("Contagem física");
    expect(splitResponsible("Contagem física")).toEqual({ note: "Contagem física" });
  });
  it("memoriza o último nome no aparelho", () => {
    if (typeof localStorage === "undefined") return;
    rememberResponsible("Rui");
    expect(loadLastResponsible()).toBe("Rui");
  });
});
