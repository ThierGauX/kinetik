import { useEffect, useState } from "react";
import { type AppLanguage, getLanguage, setLanguage } from "./preferences";

export function useLanguage(): [AppLanguage, (next: AppLanguage) => void] {
  const [lang, setLangState] = useState<AppLanguage>(getLanguage);

  useEffect(() => {
    const onLang = (event: Event) => {
      const detail = (event as CustomEvent<AppLanguage>).detail;
      setLangState(detail === "en" ? "en" : "fr");
    };
    window.addEventListener("kinetik:lang", onLang);
    return () => window.removeEventListener("kinetik:lang", onLang);
  }, []);

  return [lang, setLanguage];
}

export function tr<T>(lang: AppLanguage, fr: T, en: T): T {
  return lang === "en" ? en : fr;
}
