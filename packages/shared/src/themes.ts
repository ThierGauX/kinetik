export type ThemeId =
  | "obsidian-oled"
  | "glass-modern"
  | "editorial-paper"
  | "neon-cyber";

export interface ThemeTokens {
  readonly surfaceBg: string;
  readonly surfacePanel: string;
  readonly surfaceElevated: string;
  readonly surfaceBorder: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly textMuted: string;
  readonly accent: string;
  readonly accentForeground: string;
  readonly accentSoft: string;
  readonly statusSuccess: string;
  readonly statusWarning: string;
  readonly statusDanger: string;
  readonly codeBg: string;
}

export interface KinetikTheme {
  readonly id: ThemeId;
  readonly name: string;
  readonly tagline: string;
  readonly colorScheme: "dark" | "light";
  readonly tokens: ThemeTokens;
}

/**
 * Tous les couples (fond, texte) respectent un ratio de contraste >= 4.5:1 (WCAG AA).
 */
export const KINETIK_THEMES: readonly KinetikTheme[] = [
  {
    id: "obsidian-oled",
    name: "Obsidian OLED",
    tagline: "Noir profond haute précision & accents cyan électriques",
    colorScheme: "dark",
    tokens: {
      surfaceBg: "#090B10",
      surfacePanel: "#111520",
      surfaceElevated: "#181E2E",
      surfaceBorder: "#263048",
      textPrimary: "#F4F7FB",
      textSecondary: "#B8C4D9",
      textMuted: "#8B9BB4",
      accent: "#38BDF8",
      accentForeground: "#06131F",
      accentSoft: "rgba(56, 189, 248, 0.14)",
      statusSuccess: "#34D399",
      statusWarning: "#FBBF24",
      statusDanger: "#FB7185",
      codeBg: "#0D1018",
    },
  },
  {
    id: "glass-modern",
    name: "Glass Moderne",
    tagline: "Ardoise nocturne translucide & lueur violette",
    colorScheme: "dark",
    tokens: {
      surfaceBg: "#0B1120",
      surfacePanel: "#131C31",
      surfaceElevated: "#1C2844",
      surfaceBorder: "#2E3F66",
      textPrimary: "#F8FAFC",
      textSecondary: "#C6D2E6",
      textMuted: "#94A3B8",
      accent: "#C084FC",
      accentForeground: "#140624",
      accentSoft: "rgba(192, 132, 252, 0.15)",
      statusSuccess: "#4ADE80",
      statusWarning: "#FACC15",
      statusDanger: "#F87171",
      codeBg: "#0E1527",
    },
  },
  {
    id: "editorial-paper",
    name: "Papier Éditorial",
    tagline: "Ivoire chaud typographique pour écrire et publier au calme",
    colorScheme: "light",
    tokens: {
      surfaceBg: "#FAF8F5",
      surfacePanel: "#FFFFFF",
      surfaceElevated: "#F2EFE9",
      surfaceBorder: "#DCD6CC",
      textPrimary: "#18181B",
      textSecondary: "#3F3F46",
      textMuted: "#52525B",
      accent: "#0369A1",
      accentForeground: "#FFFFFF",
      accentSoft: "rgba(3, 105, 161, 0.10)",
      statusSuccess: "#15803D",
      statusWarning: "#B45309",
      statusDanger: "#BE123C",
      codeBg: "#F4F1EA",
    },
  },
  {
    id: "neon-cyber",
    name: "Néon Cyber",
    tagline: "Contraste futuriste haute vélocité pour sessions nocturnes",
    colorScheme: "dark",
    tokens: {
      surfaceBg: "#070711",
      surfacePanel: "#101022",
      surfaceElevated: "#191936",
      surfaceBorder: "#2D2D5E",
      textPrimary: "#ECFEFF",
      textSecondary: "#BAE6FD",
      textMuted: "#8CA2C0",
      accent: "#22D3EE",
      accentForeground: "#041519",
      accentSoft: "rgba(34, 211, 238, 0.14)",
      statusSuccess: "#2DD4BF",
      statusWarning: "#FBBF24",
      statusDanger: "#FB7185",
      codeBg: "#0A0A1A",
    },
  },
] as const;

export function getThemeById(
  id: string,
  customThemes: readonly KinetikTheme[] = []
): KinetikTheme {
  const all = [...KINETIK_THEMES, ...customThemes];
  return all.find((theme) => theme.id === id) ?? KINETIK_THEMES[0]!;
}

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Calcule le ratio de contraste WCAG 2.1 entre deux couleurs HEX (#RRGGBB).
 * Un couple (fond, texte) valide doit atteindre >= 4.5:1 (WCAG AA).
 */
export function computeWcagContrastRatio(bgHex: string, fgHex: string): number {
  const l1 = hexToRelativeLuminance(bgHex);
  const l2 = hexToRelativeLuminance(fgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function themeToCssVariables(theme: KinetikTheme): Record<string, string> {
  const { tokens } = theme;
  return {
    "--surface": tokens.surfaceBg,
    "--surface-panel": tokens.surfacePanel,
    "--surface-elevated": tokens.surfaceElevated,
    "--surface-border": tokens.surfaceBorder,
    "--text-primary": tokens.textPrimary,
    "--text-secondary": tokens.textSecondary,
    "--text-muted": tokens.textMuted,
    "--accent": tokens.accent,
    "--accent-foreground": tokens.accentForeground,
    "--accent-soft": tokens.accentSoft,
    "--status-success": tokens.statusSuccess,
    "--status-warning": tokens.statusWarning,
    "--status-danger": tokens.statusDanger,
    "--code-bg": tokens.codeBg,
  };
}
