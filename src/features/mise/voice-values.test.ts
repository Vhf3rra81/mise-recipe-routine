import { describe, expect, it } from "vitest";
import { voiceValue } from "./voice-values";

describe("Introdução por voz", () => {
  it("preserva nomes, instruções e notas", () => {
    expect(voiceValue("Saltear os legumes durante cinco minutos.", "text")).toBe(
      "Saltear os legumes durante cinco minutos.",
    );
  });
  it("converte pessoas e quantidades ditadas em português", () => {
    expect(voiceValue("vinte e quatro", "numeric")).toBe("24");
    expect(voiceValue("dois vírgula cinco", "decimal")).toBe("2,5");
    expect(voiceValue("quinhentos", "decimal")).toBe("500");
    expect(voiceValue("0,25", "decimal")).toBe("0,25");
    expect(voiceValue("um vírgula zero cinco", "decimal")).toBe("1,05");
    expect(voiceValue("muitas pessoas", "numeric")).toBeNull();
  });
  it("converte datas sem aceitar dias inexistentes", () => {
    expect(voiceValue("vinte e oito de novembro de dois mil e vinte e seis", "date")).toBe(
      "2026-11-28",
    );
    expect(voiceValue("28/11/2026", "date")).toBe("2026-11-28");
    expect(voiceValue("31 de fevereiro de 2026", "date")).toBeNull();
  });
  it("converte horários e rejeita horas inválidas", () => {
    expect(voiceValue("nove horas e trinta", "time")).toBe("09:30");
    expect(voiceValue("dezoito e meia", "time")).toBe("18:30");
    expect(voiceValue("14:25", "time")).toBe("14:25");
    expect(voiceValue("vinte e cinco horas", "time")).toBeNull();
  });
  it("seleciona apenas opções existentes e inequívocas", () => {
    expect(
      voiceValue("manhã", "select", [
        { label: "Manhã", value: "Manhã" },
        { label: "Noite", value: "Noite" },
      ]),
    ).toBe("Manhã");
    expect(voiceValue("segunda", "select", [{ label: "Segunda-feira", value: "0" }])).toBe("0");
    expect(voiceValue("Sopa", "select", [{ label: "Sopa", value: "recipe-id" }])).toBe("recipe-id");
    expect(
      voiceValue("Outra receita", "select", [{ label: "Sopa", value: "recipe-id" }]),
    ).toBeNull();
  });
});
