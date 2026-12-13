export type AppLanguage = "fr" | "en";

export const LANGUAGES: { id: AppLanguage; label: string; short: string }[] = [
  { id: "fr", label: "Français", short: "FR" },
  { id: "en", label: "English", short: "EN" },
];

export const DEFAULT_LANG: AppLanguage = "fr";

export const THEMES = [
  { id: "Obsidian", label: "Obsidian", bg: "#171817", accent: "#c8ff3d", desc: "Sombre contrasté (par défaut)", descEn: "High-contrast dark (default)" },
  { id: "Volt", label: "Volt", bg: "#f4f5ef", accent: "#c8ff3d", desc: "Feuille claire & accent citron", descEn: "Light sheet & volt accent" },
  { id: "Paper", label: "Paper", bg: "#fff9e9", accent: "#f4cd82", desc: "Papier chaud & police serif", descEn: "Warm paper & serif font" },
  { id: "Matcha", label: "Matcha", bg: "#fcfff6", accent: "#ace696", desc: "Vert doux apaisant", descEn: "Calm soft green" },
  { id: "Lavender", label: "Lavender", bg: "#fffcff", accent: "#cfbaff", desc: "Lavande lumineux", descEn: "Bright lavender" },
  { id: "Midnight", label: "Midnight", bg: "#141f36", accent: "#7ae8ff", desc: "Nuit profonde & cyan", descEn: "Deep night & cyan" },
  { id: "Sunset", label: "Sunset", bg: "#fffbf6", accent: "#ffa085", desc: "Chaleureux & corail", descEn: "Warm coral tones" },
  { id: "Monochrome", label: "Monochrome", bg: "#ffffff", accent: "#222222", desc: "Noir et blanc pur", descEn: "Pure black & white" },
] as const;

export const DEFAULT_THEME = "Obsidian";

export function preference(key: string) {
  try {
    return localStorage.getItem("kinetik." + key);
  } catch {
    return null;
  }
}

export function remember(key: string, value: string) {
  try {
    localStorage.setItem("kinetik." + key, value);
    return true;
  } catch {
    return false;
  }
}

export function getLanguage(): AppLanguage {
  const raw = preference("lang");
  if (raw === "en" || raw === "fr") return raw;
  return DEFAULT_LANG;
}

export function setLanguage(lang: AppLanguage) {
  remember("lang", lang);
  document.documentElement.lang = lang;
  window.dispatchEvent(new CustomEvent("kinetik:lang", { detail: lang }));
}
