import { profileKey } from "./profile";
export type AppLanguage = "fr" | "en";

export const LANGUAGES: { id: AppLanguage; label: string; short: string }[] = [
  { id: "fr", label: "Français", short: "FR" },
  { id: "en", label: "English", short: "EN" },
];

export const DEFAULT_LANG: AppLanguage = "fr";

export const THEMES = [
  {
    id: "Obsidian",
    label: "Obsidian",
    bg: "#171817",
    accent: "#c8ff3d",
    desc: "Sombre contrasté (par défaut)",
    descEn: "High-contrast dark (default)",
  },
  {
    id: "Volt",
    label: "Volt",
    bg: "#f4f5ef",
    accent: "#c8ff3d",
    desc: "Feuille claire & accent citron",
    descEn: "Light sheet & volt accent",
  },
  {
    id: "Paper",
    label: "Paper",
    bg: "#fff9e9",
    accent: "#f4cd82",
    desc: "Papier chaud & police serif",
    descEn: "Warm paper & serif font",
  },
  {
    id: "Matcha",
    label: "Matcha",
    bg: "#fcfff6",
    accent: "#ace696",
    desc: "Vert doux apaisant",
    descEn: "Calm soft green",
  },
  {
    id: "Lavender",
    label: "Lavender",
    bg: "#fffcff",
    accent: "#cfbaff",
    desc: "Lavande lumineux",
    descEn: "Bright lavender",
  },
  {
    id: "Midnight",
    label: "Midnight",
    bg: "#141f36",
    accent: "#7ae8ff",
    desc: "Nuit profonde & cyan",
    descEn: "Deep night & cyan",
  },
  {
    id: "Sunset",
    label: "Sunset",
    bg: "#fffbf6",
    accent: "#ffa085",
    desc: "Chaleureux & corail",
    descEn: "Warm coral tones",
  },
  {
    id: "Monochrome",
    label: "Monochrome",
    bg: "#ffffff",
    accent: "#dddddd",
    desc: "Noir et blanc pur",
    descEn: "Pure black & white",
  },
  {
    id: "Fjord",
    label: "Fjord",
    bg: "#eff9ff",
    accent: "#86d7ff",
    ink: "#14314b",
    dark: false,
    desc: "Brume et bleu glacier",
    descEn: "Mist and glacier blue",
  },
  {
    id: "Sakura",
    label: "Sakura",
    bg: "#fff6f8",
    accent: "#ffacc6",
    ink: "#482039",
    dark: false,
    desc: "Pétales de cerisier",
    descEn: "Cherry blossom",
  },
  {
    id: "Dune",
    label: "Dune",
    bg: "#fff6df",
    accent: "#ffbd69",
    ink: "#452914",
    dark: false,
    desc: "Sable et ambre",
    descEn: "Sand and amber",
  },
  {
    id: "Lagune",
    label: "Lagune",
    bg: "#edfffb",
    accent: "#70e4d3",
    ink: "#063b40",
    dark: false,
    desc: "Écume et turquoise",
    descEn: "Sea foam and turquoise",
  },
  {
    id: "Perle",
    label: "Perle",
    bg: "#f6f7ff",
    accent: "#adbfff",
    ink: "#212542",
    dark: false,
    desc: "Porcelaine et pervenche",
    descEn: "Porcelain and periwinkle",
  },
  {
    id: "Atlas",
    label: "Atlas",
    bg: "#f5faeb",
    accent: "#d1e977",
    ink: "#25351e",
    dark: false,
    desc: "Lichen et olive",
    descEn: "Lichen and olive",
  },
  {
    id: "Boréal",
    label: "Boréal",
    bg: "#102927",
    accent: "#65f5c2",
    ink: "#e9fff7",
    dark: true,
    desc: "Pin et menthe",
    descEn: "Pine and mint",
  },
  {
    id: "Orbite",
    label: "Orbite",
    bg: "#201937",
    accent: "#c6a5ff",
    ink: "#f9f4ff",
    dark: true,
    desc: "Violet cosmique",
    descEn: "Cosmic violet",
  },
  {
    id: "Braise",
    label: "Braise",
    bg: "#2d1d1b",
    accent: "#ff996e",
    ink: "#fff2e8",
    dark: true,
    desc: "Cuivre incandescent",
    descEn: "Glowing copper",
  },
  {
    id: "Velours",
    label: "Velours",
    bg: "#301a2a",
    accent: "#ff95cb",
    ink: "#fff0f8",
    dark: true,
    desc: "Prune et framboise",
    descEn: "Plum and raspberry",
  },
  {
    id: "Encre",
    label: "Encre",
    bg: "#101823",
    accent: "#8cabff",
    ink: "#eef6ff",
    dark: true,
    desc: "Bleu de Chine",
    descEn: "China blue",
  },
  {
    id: "Graphite",
    label: "Graphite",
    bg: "#191a1e",
    accent: "#ffdc70",
    ink: "#f6f5f2",
    dark: true,
    desc: "Carbone et or",
    descEn: "Carbon and gold",
  },
] as const;

export const DEFAULT_THEME = "Obsidian";

export function preference(key: string) {
  try {
    return localStorage.getItem(profileKey("kinetik." + key));
  } catch {
    return null;
  }
}

export function remember(key: string, value: string) {
  try {
    localStorage.setItem(profileKey("kinetik." + key), value);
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

export function displayTheme(id: string | null) {
  const theme = THEMES.find((item) => item.id === id) ?? THEMES[0];
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  if ("ink" in theme) {
    root.dataset.palette = theme.dark ? "dark" : "light";
    root.style.setProperty("--palette-bg", theme.bg);
    root.style.setProperty("--palette-ink", theme.ink);
    root.style.setProperty("--palette-accent", theme.accent);
  } else {
    delete root.dataset.palette;
  }
  return theme.id;
}

export function reducedMotion() {
  return (
    document.documentElement.dataset.motion === "Minimal" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
