import { translations } from "./translations";
import { landingTranslations } from "./translations-landing";

const dictionary: Record<string, readonly [string, string]> = { ...translations, ...landingTranslations };

export type Language = "pt-PT" | "en" | "es";
export function detectLanguage(languages: readonly string[]): Language {
  for (const locale of languages) {
    const language = locale.toLowerCase().split(/[-_]/)[0];
    if (language === "pt") return "pt-PT";
    if (language === "en" || language === "es") return language;
  }
  return "pt-PT";
}
let language: Language = "pt-PT";
const listeners = new Set<() => void>();
export const getLanguage = () => language;
export const serverLanguage = (): Language => "pt-PT";
export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function updateDeviceLanguage() {
  const next = detectLanguage(navigator.languages.length ? navigator.languages : [navigator.language]);
  if (language === next) return;
  language = next;
  for (const listener of listeners) listener();
}
export function translate(text: string | undefined, locale: Language = language, values: readonly (string | number | undefined)[] = []): string {
  if (!text) return "";
  const key = text.trim();
  const entry = dictionary[key];
  const translated = locale === "pt-PT" ? key : entry?.[locale === "en" ? 0 : 1] ?? key;
  const result = translated.replace(/\{(\d+)\}/g, (placeholder, index: string) => String(values[Number(index)] ?? placeholder));
  return `${text.match(/^\s*/)?.[0] ?? ""}${result}${text.match(/\s*$/)?.[0] ?? ""}`;
}
export const t = (text: string | undefined, values: readonly (string | number | undefined)[] = []) => translate(text, language, values);