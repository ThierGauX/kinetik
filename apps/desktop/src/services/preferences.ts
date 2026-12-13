export type AppLanguage = "fr" | "en" | "de";

export const LANGUAGES: { id: AppLanguage; label: string; short: string }[] = [
  { id: "fr", label: "Français", short: "FR" },
  { id: "en", label: "English", short: "EN" },
  { id: "de", label: "Deutsch", short: "DE" },
];

export const DEFAULT_LANG: AppLanguage = "fr";

export const THEMES = [
  { id: "Obsidian", label: "Obsidian", bg: "#171817", accent: "#c8ff3d", desc: "Sombre contrasté (par défaut)" },
  { id: "Volt", label: "Volt", bg: "#f4f5ef", accent: "#c8ff3d", desc: "Feuille claire & accent citron" },
  { id: "Paper", label: "Paper", bg: "#fff9e9", accent: "#f4cd82", desc: "Papier chaud & police serif" },
  { id: "Matcha", label: "Matcha", bg: "#fcfff6", accent: "#ace696", desc: "Vert doux apaisant" },
  { id: "Lavender", label: "Lavender", bg: "#fffcff", accent: "#cfbaff", desc: "Lavande lumineux" },
  { id: "Midnight", label: "Midnight", bg: "#141f36", accent: "#7ae8ff", desc: "Nuit profonde & cyan" },
  { id: "Sunset", label: "Sunset", bg: "#fffbf6", accent: "#ffa085", desc: "Chaleureux & corail" },
  { id: "Monochrome", label: "Monochrome", bg: "#ffffff", accent: "#222222", desc: "Noir et blanc pur" },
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
  if (raw === "en" || raw === "de" || raw === "fr") return raw;
  return DEFAULT_LANG;
}
