export function fileURL(value: string): URL {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Introduza um endereço web completo (https://…).");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Use um endereço HTTP ou HTTPS sem credenciais.");
  }
  return url;
}

export async function downloadRecipeFile(value: string): Promise<File> {
  const url = fileURL(value);
  let response: Response;
  try {
    response = await fetch(url.href, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new Error("Não foi possível obter o ficheiro. O site pode bloquear a transferência ou estar indisponível. Descarregue-o e use Escolher ficheiros.");
  }
  if (!response.ok) throw new Error(`O site respondeu com o erro ${response.status}. Verifique o endereço ou importe o ficheiro localmente.`);
  const blob = await response.blob();
  if (!blob.size) throw new Error("O ficheiro recebido está vazio.");
  if (blob.type.includes("text/html")) {
    throw new Error("Este endereço devolve uma página web, não um ficheiro. Use o endereço direto do documento ou descarregue-o para importar localmente.");
  }
  const finalURL = new URL(response.url || url.href);
  let name = finalURL.pathname.split("/").pop() || "ficha-importada";
  try { name = decodeURIComponent(name); } catch { /* Preserve malformed names. */ }
  name = name.replace(/[\\/\u0000-\u001f]/g, "_");
  return new File([blob], name, { type: blob.type });
}