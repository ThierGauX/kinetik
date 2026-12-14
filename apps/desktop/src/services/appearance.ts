import { displayTheme, preference, remember, THEMES } from "./preferences";
import { fonts } from "./fonts";

export const defaults = {
  font: "",
  scene: "Uni",
  glass: false,
  schedule: false,
  day: "Fjord",
  night: "Boréal",
  smooth: false,
  typing: "Standard",
  custom: false,
  surface: "#19212e",
  ink: "#f7f9ff",
  accent: "#93ffcf",
  desk: "#0c111b",
  border: "#475871",
  radius: 16,
  shadow: 24,
};
export type Appearance = typeof defaults;
export const scenes = ["Uni", "Aurore", "Particules", "Vagues", "Dégradé"];
export const effects = ["Standard", "Encre", "Rebond", "Machine", "Fondu"];
export function parseAppearance(raw: string) {
  const input = JSON.parse(raw);
  if (input?.format !== "kinetik-style/1")
    throw Error("Fichier de thème incompatible");
  const result = { ...defaults };
  for (const [key, base] of Object.entries(defaults)) {
    const value = input.style?.[key];
    if (typeof value !== typeof base)
      throw Error("Réglage manquant ou invalide");
    if (
      ["surface", "ink", "desk", "accent", "border"].includes(key) &&
      !/^#[0-9a-f]{6}$/i.test(value)
    )
      throw Error("Couleur invalide");
    if (typeof base === "number" && !(value >= 0 && value <= 50))
      throw Error("Dimension invalide");
    Object.assign(result, { [key]: value });
  }
  if (
    (result.font && !fonts.includes(result.font)) ||
    !scenes.includes(result.scene) ||
    !effects.includes(result.typing) ||
    ![result.day, result.night].every((id) => THEMES.some((t) => t.id === id))
  )
    throw Error("Style inconnu");
  return result;
}
function read() {
  try {
    return parseAppearance(preference("appearance") || "");
  } catch {
    return { ...defaults };
  }
}
let current = read();
export const appearance = () => current;
export function encodeStyle(style: Appearance) {
  return JSON.stringify({ format: "kinetik-style/1", style }, null, 2);
}
export function scheduledTheme(style: Appearance, hour: number) {
  return hour >= 7 && hour < 19 ? style.day : style.night;
}
export function contrastInk(hex: string) {
  const linear = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]! > 0.179
    ? "#101010"
    : "#ffffff";
}
export function applyAppearance(style = current) {
  current = style;
  const root = document.documentElement;
  const d = root.dataset;
  d.scene = style.scene;
  d.glass = String(style.glass);
  d.typing = style.typing;
  d.smooth = String(style.smooth);
  d.custom = String(style.custom);
  if (style.custom)
    root.style.colorScheme =
      contrastInk(style.surface) === "#ffffff" ? "dark" : "light";
  else root.style.removeProperty("color-scheme");
  if (style.schedule)
    displayTheme(scheduledTheme(style, new Date().getHours()));
  for (const key of ["surface", "ink", "accent", "desk", "border"] as const)
    root.style.setProperty("--studio-" + key, style[key]);
  root.style.setProperty("--studio-action", contrastInk(style.accent));
  root.style.setProperty("--studio-radius", style.radius + "px");
  root.style.setProperty("--studio-shadow", style.shadow + "px");
  if (style.font)
    root.style.setProperty("--font-sans", '"' + style.font + '", sans-serif');
  else root.style.removeProperty("--font-sans");
}
export function saveAppearance(style: Appearance, theme = preference("theme")) {
  if (!style.schedule && !style.custom) displayTheme(theme);
  applyAppearance(style);
  return remember("appearance", encodeStyle(style));
}
export function startSchedule() {
  applyAppearance();
  const timer = setInterval(() => {
    if (current.schedule) applyAppearance();
  }, 60000);
  if (import.meta.hot) import.meta.hot.dispose(() => clearInterval(timer));
}
