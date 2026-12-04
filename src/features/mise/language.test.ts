import { describe, expect, it } from "vitest";
import { detectLanguage, translate } from "./language";
import { parseVoiceCommand } from "./voice-command";
import { spokenNumber, spokenDate } from "./voice-values";

describe("device language", () => {
  it("uses Portuguese for Portuguese devices", () => {
    expect(detectLanguage(["pt-BR", "en-US"])).toBe("pt-PT");
  });
  it("uses English for English devices", () => {
    expect(detectLanguage(["en-GB", "pt-PT"])).toBe("en");
  });
  it("uses Spanish for Spanish devices", () => {
    expect(detectLanguage(["es-MX", "en-US"])).toBe("es");
  });
  it("falls back to Portuguese when no device language is supported", () => {
    expect(detectLanguage(["fr-FR", "de-DE"])).toBe("pt-PT");
  });
  it("honours the first supported device language", () => {
    expect(detectLanguage(["fr-FR", "es-ES", "en-US"])).toBe("es");
  });
  it("preserves interpolated recipe and task content verbatim", () => {
    expect(translate("Concluída: {0}", "es", ["Preparar sopa"])).toBe("Completada: Preparar sopa");
    expect(translate("Concluída: {0}", "en", ["Preparar sopa"])).toBe("Completed: Preparar sopa");
  });
  it("recognises new tasks in English and Spanish without changing field values", () => {
    expect(parseVoiceCommand("open new task").page?.to).toBe("/tarefas");
    expect(parseVoiceCommand("abrir nueva tarea").create).toBe(true);
    expect(parseVoiceCommand('open tasks and insert "prepare soup" in the description').field?.label).toBe("Nome da tarefa");
    expect(parseVoiceCommand('abrir tareas e insertar "preparar sopa" en la descripcion').value).toBe("preparar sopa");
  });
  it("recognises quantities in both additional languages", () => {
    expect(spokenNumber("three point five")).toBe("3,5");
    expect(spokenNumber("tres coma cinco")).toBe("3,5");
    expect(spokenDate("4 de diciembre de 2026")).toBe("2026-12-04");
    expect(spokenDate("December 4, 2026")).toBe("2026-12-04");
  });
});