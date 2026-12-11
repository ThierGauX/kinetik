import type { KinetikBlock } from "./document";

export interface ShortcutBinding {
  readonly id: string;
  readonly label: string;
  readonly combo: string;
}

export type KeymapPresetId = "kinetik" | "vscode" | "notion" | "vim";

export const KEYMAP_PRESETS: Record<KeymapPresetId, readonly ShortcutBinding[]> = {
  kinetik: [
    { id: "openPalette", label: "Palette de commandes", combo: "Ctrl+K" },
    { id: "aiTransform", label: "Barre d'actions IA", combo: "Ctrl+J" },
    { id: "toggleFocus", label: "Mode Focus Zen", combo: "Ctrl+Shift+F" },
    { id: "saveDocument", label: "Sauvegarder .kntk", combo: "Ctrl+S" },
    { id: "startSlides", label: "Mode Présentation Slides", combo: "Ctrl+Shift+P" },
  ],
  vscode: [
    { id: "openPalette", label: "Palette de commandes", combo: "Ctrl+Shift+P" },
    { id: "aiTransform", label: "Barre d'actions IA", combo: "Ctrl+I" },
    { id: "toggleFocus", label: "Mode Zen", combo: "Ctrl+K" },
    { id: "saveDocument", label: "Sauvegarder .kntk", combo: "Ctrl+S" },
    { id: "startSlides", label: "Mode Présentation Slides", combo: "Alt+P" },
  ],
  notion: [
    { id: "openPalette", label: "Recherche & Commandes", combo: "Ctrl+K" },
    { id: "aiTransform", label: "Demander à l'IA", combo: "Ctrl+J" },
    { id: "toggleFocus", label: "Pleine largeur / Zen", combo: "Ctrl+Shift+L" },
    { id: "saveDocument", label: "Sauvegarder .kntk", combo: "Ctrl+S" },
    { id: "startSlides", label: "Mode Présentation", combo: "Ctrl+Shift+P" },
  ],
  vim: [
    { id: "openPalette", label: "Palette de commandes", combo: "Ctrl+P" },
    { id: "aiTransform", label: "Assistant IA", combo: "Ctrl+J" },
    { id: "toggleFocus", label: "Mode Focus Zen", combo: "Ctrl+Shift+Z" },
    { id: "saveDocument", label: "Sauvegarder .kntk", combo: "Ctrl+S" },
    { id: "startSlides", label: "Mode Présentation", combo: "Ctrl+Shift+M" },
  ],
};

export interface KinetikPluginManifest {
  readonly id: string;
  readonly name: string;
  readonly author: string;
  readonly version: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly commandLabel: string;
  readonly insertBlocks: readonly KinetikBlock[];
}

export const BUILTIN_KINETIK_PLUGINS: readonly KinetikPluginManifest[] = [
  {
    id: "plugin-pomodoro-lan",
    name: "Pomodoro Duo Session",
    author: "Gauthier & Aubin",
    version: "1.0.0",
    description: "Insère un bloc de suivi de session Pomodoro 25 min synchronisable sur le LAN.",
    enabled: true,
    commandLabel: "Plugin : Démarrer un bloc Pomodoro Duo 25 min",
    insertBlocks: [
      {
        id: "blk-plugin-pomo",
        type: "callout",
        tone: "tip",
        title: "⏱️ Session Focus Pomodoro — 25 min (Gauthier & Aubin)",
        content:
          "Objectif du sprint : finir la section active sans distraction, puis 5 min de pause synchronisée !",
      },
    ],
  },
  {
    id: "plugin-scientific-template",
    name: "Kit Analyse Scientifique Python",
    author: "Gauthier",
    version: "1.0.0",
    description: "Génère une section complète avec équation LaTeX + simulation Python + courbe SVG.",
    enabled: true,
    commandLabel: "Plugin : Insérer un Kit d'Analyse Scientifique Python",
    insertBlocks: [
      {
        id: "blk-plugin-sci-h",
        type: "heading",
        level: 2,
        content: "Modélisation & Régression Expérimentale",
      },
      {
        id: "blk-plugin-sci-math",
        type: "latex",
        expression: "y(t) = A \\cdot e^{-t / \\tau} \\cdot \\cos(\\omega t)",
        caption: "Oscillateur amorti exponentiellement",
      },
      {
        id: "blk-plugin-sci-py",
        type: "python",
        code: [
          "import math",
          "ts = [round(i * 0.4, 2) for i in range(18)]",
          "signal = [round(10 * math.exp(-t / 3.2) * math.cos(2.0 * t), 3) for t in ts]",
          "amplitude_crete = max(signal)",
          "kinetik_plot(ts, signal, title='Oscillateur amorti y(t)', color='#34D399')",
          "amplitude_crete",
        ].join("\n"),
      },
    ],
  },
];
