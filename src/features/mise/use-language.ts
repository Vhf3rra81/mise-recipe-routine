import { useEffect, useSyncExternalStore } from "react";
import { getLanguage, serverLanguage, subscribeLanguage, updateDeviceLanguage, translate } from "./language";

export function useLanguage() {
  return useSyncExternalStore(subscribeLanguage, getLanguage, serverLanguage);
}
/** Use the render's snapshot, not the live locale, while lazy routes hydrate. */
export function useTranslation() {
  const language = useLanguage();
  return (text: string | undefined, values: readonly (string | number | undefined)[] = []) => translate(text, language, values);
}
export function useDeviceLanguage() {
  const language = useLanguage();
  useEffect(() => {
    updateDeviceLanguage();
    window.addEventListener("languagechange", updateDeviceLanguage);
    return () => window.removeEventListener("languagechange", updateDeviceLanguage);
  }, []);
  return language;
}