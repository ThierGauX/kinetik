import { useId, useState } from "react";
import {
  computeWcagContrastRatio,
  KEYMAP_PRESETS,
  type KeymapPresetId,
  type KinetikPluginManifest,
  type KinetikTheme,
  type ShortcutBinding,
} from "@kinetik/shared";
import {
  CheckCircle2,
  Download,
  Keyboard,
  Palette,
  Play,
  Plug,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { SpringModal } from "./motionPrimitives";

interface CustomizationStudioModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly activeTheme: KinetikTheme;
  readonly onSaveCustomTheme: (theme: KinetikTheme) => void;
  readonly customCss: string;
  readonly onChangeCustomCss: (css: string) => void;
  readonly shortcuts: readonly ShortcutBinding[];
  readonly onApplyKeymapPreset: (preset: KeymapPresetId) => void;
  readonly onUpdateShortcut: (id: string, combo: string) => void;
  readonly plugins: readonly KinetikPluginManifest[];
  readonly onTogglePlugin: (pluginId: string) => void;
  readonly onRunPlugin: (plugin: KinetikPluginManifest) => void;
  readonly onRegisterPlugin: (plugin: KinetikPluginManifest) => void;
}

export function CustomizationStudioModal({
  isOpen,
  onClose,
  activeTheme,
  onSaveCustomTheme,
  customCss,
  onChangeCustomCss,
  shortcuts,
  onApplyKeymapPreset,
  onUpdateShortcut,
  plugins,
  onTogglePlugin,
  onRunPlugin,
  onRegisterPlugin,
}: CustomizationStudioModalProps) {
  const [tab, setTab] = useState<"theme" | "shortcuts" | "plugins">("theme");

  // Éditeur de thème personnalisé
  const [themeName, setThemeName] = useState("Mon Thème Kinetik");
  const [bgHex, setBgHex] = useState(activeTheme.tokens.surfaceBg);
  const [panelHex, setPanelHex] = useState(activeTheme.tokens.surfacePanel);
  const [textHex, setTextHex] = useState(activeTheme.tokens.textPrimary);
  const [accentHex, setAccentHex] = useState(activeTheme.tokens.accent);
  const [accentFgHex, setAccentFgHex] = useState(
    activeTheme.tokens.accentForeground
  );

  // Créateur de plugin rapide
  const [newPluginName, setNewPluginName] = useState("");
  const [newPluginCode, setNewPluginCode] = useState(
    "# Plugin Python personnalisé\nprint('Plugin Kinetik exécuté !')"
  );

  const cssInputId = useId();
  const themeNameId = useId();

  const textContrast = computeWcagContrastRatio(panelHex, textHex);
  const accentContrast = computeWcagContrastRatio(accentHex, accentFgHex);
  const wcagValid = textContrast >= 4.5 && accentContrast >= 4.5;

  const buildThemeObject = (): KinetikTheme => ({
    id: "obsidian-oled",
    name: themeName.trim() || "Thème Personnalisé",
    tagline: `Personnalisé (Contraste WCAG ${textContrast}:1)`,
    colorScheme: computeWcagContrastRatio(bgHex, "#FFFFFF") >= 4.5 ? "dark" : "light",
    tokens: {
      ...activeTheme.tokens,
      surfaceBg: bgHex,
      surfacePanel: panelHex,
      textPrimary: textHex,
      accent: accentHex,
      accentForeground: accentFgHex,
    },
  });

  const exportThemeJson = () => {
    const themeObj = buildThemeObject();
    const blob = new Blob([JSON.stringify(themeObj, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kinetik-theme.json";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <SpringModal isOpen={isOpen} onBackdropClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Studio de Personnalisation Kinetik (Phase 5)"
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border-subtle bg-panel shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-border-subtle bg-elevated/70 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-text-primary">
            <Palette className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Studio Kinetik — Thèmes, Custom CSS, Raccourcis &amp; Plugins</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le Studio"
            className="rounded-lg p-1 text-text-muted hover:bg-elevated hover:text-text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Onglets */}
        <div
          role="tablist"
          className="grid grid-cols-3 border-b border-border-subtle bg-elevated/40 p-1.5 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "theme"}
            onClick={() => setTab("theme")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-semibold ${
              tab === "theme"
                ? "bg-accent text-accent-fg"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thèmes &amp; CSS</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "shortcuts"}
            onClick={() => setTab("shortcuts")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-semibold ${
              tab === "shortcuts"
                ? "bg-accent text-accent-fg"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Raccourcis</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "plugins"}
            onClick={() => setTab("plugins")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 font-semibold ${
              tab === "plugins"
                ? "bg-accent text-accent-fg"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Plug className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Plugins ({plugins.length})</span>
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-5 text-xs">
          {/* ONGLET 1 : STUDIO DE THÈMES + WCAG AA + CUSTOM CSS */}
          {tab === "theme" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={themeNameId} className="block text-text-secondary">
                    Nom du thème
                  </label>
                  <input
                    id={themeNameId}
                    type="text"
                    value={themeName}
                    onChange={(e) => setThemeName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border-subtle bg-elevated px-3 py-1.5 text-text-primary"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={exportThemeJson}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-3 py-1.5 text-text-primary hover:border-accent"
                  >
                    <Download className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Exporter .json</span>
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-3 py-1.5 text-text-primary hover:border-accent">
                    <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Importer .json</span>
                    <input
                      type="file"
                      accept=".json"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        void file.text().then((raw) => {
                          try {
                            const parsed = JSON.parse(raw) as KinetikTheme;
                            if (parsed.tokens) {
                              onSaveCustomTheme(parsed);
                            }
                          } catch {
                            // Ignore JSON malformé
                          }
                        });
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  { label: "Fond général", val: bgHex, set: setBgHex },
                  { label: "Surface bloc", val: panelHex, set: setPanelHex },
                  { label: "Texte principal", val: textHex, set: setTextHex },
                  { label: "Accentuation", val: accentHex, set: setAccentHex },
                  { label: "Texte sur accent", val: accentFgHex, set: setAccentFgHex },
                ].map((c) => (
                  <label
                    key={c.label}
                    className="flex flex-col gap-1 rounded-xl border border-border-subtle bg-elevated p-2.5"
                  >
                    <span className="text-[11px] text-text-secondary">{c.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={c.val}
                        onChange={(e) => c.set(e.target.value)}
                        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <span className="font-mono text-[11px]">{c.val}</span>
                    </div>
                  </label>
                ))}
              </div>

              {/* Vérificateur WCAG AA en temps réel */}
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                  wcagValid
                    ? "border-status-ok/40 bg-elevated text-text-primary"
                    : "border-status-err/50 bg-elevated text-status-err"
                }`}
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className={`h-4 w-4 ${wcagValid ? "text-status-ok" : "text-status-err"}`}
                    aria-hidden="true"
                  />
                  <span>
                    Contraste Texte/Bloc : <strong>{textContrast}:1</strong> •
                    Bouton Accent : <strong>{accentContrast}:1</strong> (Cible WCAG AA
                    ≥ 4.5:1)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSaveCustomTheme(buildThemeObject())}
                  className="rounded-lg bg-accent px-3.5 py-1.5 font-semibold text-accent-fg"
                >
                  Appliquer ce thème
                </button>
              </div>

              {/* Feuille Custom CSS */}
              <div>
                <label
                  htmlFor={cssInputId}
                  className="mb-1 block font-semibold text-text-secondary"
                >
                  Custom CSS en direct (Power-Users)
                </label>
                <textarea
                  id={cssInputId}
                  rows={4}
                  value={customCss}
                  onChange={(e) => onChangeCustomCss(e.target.value)}
                  placeholder="/* Exemple : article { letter-spacing: 0.01em; } */"
                  className="w-full rounded-xl border border-border-subtle bg-code p-3 font-mono text-xs text-text-primary"
                />
              </div>
            </div>
          )}

          {/* ONGLET 2 : RACCOURCIS CLAVIER REMAPPABLES */}
          {tab === "shortcuts" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-text-secondary">Presets :</span>
                {(Object.keys(KEYMAP_PRESETS) as KeymapPresetId[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onApplyKeymapPreset(preset)}
                    className="rounded-lg border border-border-subtle bg-elevated px-3 py-1 font-medium text-text-primary uppercase hover:border-accent"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {shortcuts.map((sc) => (
                  <div
                    key={sc.id}
                    className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated px-3.5 py-2.5"
                  >
                    <label
                      htmlFor={`sc-${sc.id}`}
                      className="font-medium text-text-primary"
                    >
                      {sc.label}
                    </label>
                    <input
                      id={`sc-${sc.id}`}
                      type="text"
                      value={sc.combo}
                      onChange={(e) => onUpdateShortcut(sc.id, e.target.value)}
                      className="w-36 rounded-lg border border-border-subtle bg-panel px-2.5 py-1 text-right font-mono text-xs text-accent"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ONGLET 3 : SYSTÈME DE PLUGINS V1 */}
          {tab === "plugins" && (
            <div className="space-y-4">
              <div className="space-y-2">
                {plugins.map((plg) => (
                  <div
                    key={plg.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated p-3"
                  >
                    <div className="max-w-md">
                      <div className="flex items-center gap-2">
                        <strong className="text-text-primary">{plg.name}</strong>
                        <span className="rounded bg-panel px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                          v{plg.version} • {plg.author}
                        </span>
                      </div>
                      <p className="mt-0.5 text-text-secondary">{plg.description}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onRunPlugin(plg);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 font-semibold text-accent-fg"
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                        <span>Exécuter</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={plg.enabled}
                        onClick={() => onTogglePlugin(plg.id)}
                        className="rounded-lg border border-border-subtle bg-panel px-2.5 py-1 text-text-secondary"
                      >
                        {plg.enabled ? "Actif ✓" : "Désactivé"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Créateur rapide d'extension Kinetik */}
              <div className="space-y-2.5 rounded-xl border border-dashed border-accent/50 bg-elevated/40 p-3.5">
                <p className="font-semibold text-text-primary">
                  + Créer un nouveau Plugin Python/Bloc Kinetik
                </p>
                <label htmlFor="new-plugin-name" className="sr-only">
                  Nom du nouveau plugin
                </label>
                <input
                  id="new-plugin-name"
                  type="text"
                  value={newPluginName}
                  onChange={(e) => setNewPluginName(e.target.value)}
                  placeholder="Nom du plugin (ex. Analyseur Spectral Aubin)"
                  className="w-full rounded-lg border border-border-subtle bg-panel px-3 py-1.5 text-text-primary"
                />
                <label htmlFor="new-plugin-code" className="sr-only">
                  Code Python injecté par le plugin
                </label>
                <textarea
                  id="new-plugin-code"
                  rows={3}
                  value={newPluginCode}
                  onChange={(e) => setNewPluginCode(e.target.value)}
                  className="w-full rounded-lg border border-border-subtle bg-code p-2.5 font-mono text-xs text-text-primary"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newPluginName.trim()) return;
                    const id = `plugin-${Date.now()}`;
                    onRegisterPlugin({
                      id,
                      name: newPluginName.trim(),
                      author: "Gauthier & Aubin",
                      version: "1.0.0",
                      description: "Extension locale personnalisée ajoutée à Ctrl+K",
                      enabled: true,
                      commandLabel: `Plugin : ${newPluginName.trim()}`,
                      insertBlocks: [
                        {
                          id: `blk-${id}`,
                          type: "python",
                          code: newPluginCode,
                        },
                      ],
                    });
                    setNewPluginName("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-fg"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enregistrer dans Kinetik &amp; Ctrl+K</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </SpringModal>
  );
}
