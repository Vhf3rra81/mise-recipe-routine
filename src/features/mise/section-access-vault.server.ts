const VERSION = "v1";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function encryptionKey(secret: string): Promise<CryptoKey> {
  if (!secret) throw new Error("Missing credential encryption secret");
  const material = await crypto.subtle.digest("SHA-256", encoder.encode(`mise-team-access-v1:${secret}`));
  return crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

function binding(groupId: string, section: string): Uint8Array<ArrayBuffer> {
  return encoder.encode(`${groupId}\n${section}`);
}

/** AES-GCM keeps the stored password confidential and detects altered or swapped records. */
export async function sealTeamPassword(secret: string, groupId: string, section: string, password: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: binding(groupId, section), tagLength: 128 },
    await encryptionKey(secret),
    encoder.encode(password),
  );
  return `${VERSION}.${encodeBase64Url(iv)}.${encodeBase64Url(new Uint8Array(encrypted))}`;
}

export async function openTeamPassword(secret: string, groupId: string, section: string, envelope: string): Promise<string> {
  const [version, encodedIv, encodedEncrypted, ...extra] = envelope.split(".");
  if (version !== VERSION || !encodedIv || !encodedEncrypted || extra.length > 0) throw new Error("Invalid credential envelope");
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decodeBase64Url(encodedIv), additionalData: binding(groupId, section), tagLength: 128 },
    await encryptionKey(secret),
    decodeBase64Url(encodedEncrypted),
  );
  return decoder.decode(decrypted);
}
