import { describe, expect, it } from "vitest";
import { parseVoiceCommand } from "./voice-command";

describe("comandos de voz", () => {
  it("identifica página, campo e texto do exemplo", () => {
    const c = parseVoiceCommand("Abrir tarefas diárias e inserir preparar sopa na descrição");
    expect(c.page?.to).toBe("/tarefas");
    expect(c.field?.label).toBe("Nome da tarefa");
    expect(c.value).toBe("preparar sopa");
    expect(c.fieldAmbiguous).toBe(false);
  });
  it("aceita texto entre aspas", () => {
    const c = parseVoiceCommand("Abrir fichas e escrever «cozer lentamente» nas instruções");
    expect(c.page?.to).toBe("/fichas");
    expect(c.field?.label).toBe("Instruções de preparação");
    expect(c.value).toBe("cozer lentamente");
  });
  it("pede o campo quando não o reconhece", () => {
    const c = parseVoiceCommand("Abrir tarefas e inserir limpar bancada no sítio certo");
    expect(c.field).toBeNull();
    expect(c.fieldAmbiguous).toBe(true);
  });
  it("pede a página quando não a reconhece", () => {
    const c = parseVoiceCommand("inserir arroz no nome");
    expect(c.page).toBeNull();
    expect(c.pageAmbiguous).toBe(true);
  });
  it("navega apenas, sem texto", () => {
    const c = parseVoiceCommand("Abrir compras");
    expect(c.page?.to).toBe("/compras");
    expect(c.value).toBe("");
    expect(c.fieldAmbiguous).toBe(false);
  });
});

import { test as t2, expect as e2 } from "vitest";
t2("«nova tarefa» pede para abrir a janela", () => {
  const c = parseVoiceCommand("nova tarefa");
  e2(c.page?.to).toBe("/tarefas");
  e2(c.create).toBe(true);
});
