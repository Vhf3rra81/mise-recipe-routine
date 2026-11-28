import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VoiceInput } from "./voice-input";

class MockRecognition {
  static latest: MockRecognition | null = null;
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((event: { results: { transcript: string }[][] }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(() => {
    MockRecognition.latest = this;
  });
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn(() => this.onend?.());
}
function Form({ numeric = false, textarea = false }) {
  const [value, setValue] = useState("");
  return (
    <VoiceInput label="Conteúdo">
      {textarea ? (
        <textarea
          aria-label="Conteúdo"
          id="content"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      ) : (
        <input
          aria-label="Conteúdo"
          id="content"
          inputMode={numeric ? "decimal" : "text"}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      )}
    </VoiceInput>
  );
}
function dictate(text: string) {
  act(() => {
    MockRecognition.latest?.onresult?.({ results: [[{ transcript: text }]] });
    MockRecognition.latest?.onend?.();
  });
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  MockRecognition.latest = null;
});
describe("Ditado nos formulários", () => {
  it("atualiza o campo controlado e permite revisão manual", () => {
    vi.stubGlobal("SpeechRecognition", MockRecognition);
    render(<Form />);
    fireEvent.click(screen.getByRole("button"));
    dictate("Preparar sopa");
    expect(screen.getByRole("textbox")).toHaveValue("Preparar sopa");
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Preparar sopa de legumes" },
    });
    expect(screen.getByRole("textbox")).toHaveValue("Preparar sopa de legumes");
  });
  it("converte quantidades e preserva o valor quando não entende", () => {
    vi.stubGlobal("SpeechRecognition", MockRecognition);
    render(<Form numeric />);
    fireEvent.click(screen.getByRole("button"));
    dictate("dois vírgula cinco");
    expect(screen.getByRole("textbox")).toHaveValue("2,5");
    fireEvent.click(screen.getByRole("button"));
    dictate("não sei");
    expect(screen.getByRole("textbox")).toHaveValue("2,5");
  });
  it("acrescenta ditado às notas existentes", () => {
    vi.stubGlobal("SpeechRecognition", MockRecognition);
    render(<Form textarea />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Sem sal." } });
    fireEvent.click(screen.getByRole("button"));
    dictate("Servir quente.");
    expect(screen.getByRole("textbox")).toHaveValue("Sem sal.\nServir quente.");
  });
  it("mantém a escrita quando não há suporte ou permissão", () => {
    vi.stubGlobal("SpeechRecognition", undefined);
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    const view = render(<Form />);
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("status")).toHaveTextContent("não suporta voz");
    view.unmount();
    vi.stubGlobal("SpeechRecognition", MockRecognition);
    render(<Form />);
    fireEvent.click(screen.getByRole("button"));
    act(() => MockRecognition.latest?.onerror?.({ error: "not-allowed" }));
    expect(screen.getByRole("status")).toHaveTextContent("Permissão do microfone recusada");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Escrito" } });
    expect(screen.getByRole("textbox")).toHaveValue("Escrito");
  });
  it("termina a gravação quando o campo é fechado", () => {
    vi.stubGlobal("SpeechRecognition", MockRecognition);
    const view = render(<Form />);
    fireEvent.click(screen.getByRole("button"));
    const current = MockRecognition.latest;
    view.unmount();
    expect(current?.abort).toHaveBeenCalledOnce();
    expect(current?.onresult).toBeNull();
  });
});
