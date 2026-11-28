import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadRecipeFile, fileURL } from "./import-file";

afterEach(() => vi.unstubAllGlobals());

describe("Importação de ficheiros web", () => {
  it("aceita endereços de documentos HTTP e HTTPS", () => {
    expect(fileURL(" https://example.com/ficha.pdf ").href).toBe("https://example.com/ficha.pdf");
    expect(fileURL("http://example.com/ficha.pdf").protocol).toBe("http:");
    expect(() => fileURL("file:///tmp/ficha.pdf")).toThrow();
    expect(() => fileURL("https://utilizador:senha@example.com/ficha.pdf")).toThrow();
  });
  it("importa o conteúdo real do documento sem enviar credenciais", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("Ficha de sopa", { headers: { "Content-Type": "text/plain" } }));
    vi.stubGlobal("fetch", fetcher);
    const file = await downloadRecipeFile("https://example.com/sopa.txt");
    expect(file.name).toBe("sopa.txt");
    expect(file.size).toBe(13);
    expect(file.type).toBe("text/plain");
    expect(fetcher).toHaveBeenCalledWith("https://example.com/sopa.txt", expect.objectContaining({ credentials: "omit", referrerPolicy: "no-referrer" }));
  });
  it("não confirma uma importação quando o site bloqueia o pedido", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(downloadRecipeFile("https://example.com/sopa.pdf")).rejects.toThrow("Não foi possível obter o ficheiro");
  });
  it("não importa páginas HTML como documentos", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<h1>Receita</h1>", { headers: { "Content-Type": "text/html" } })));
    await expect(downloadRecipeFile("https://example.com/receita")).rejects.toThrow("uma página web");
  });
});