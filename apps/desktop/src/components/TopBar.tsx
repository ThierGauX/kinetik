import { nativePython } from "../services/pythonRuntime";
import { Studio } from "./Studio";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Mic, Presentation, Sparkles } from "lucide-react";
import { tr, useLanguage } from "../services/i18n";

export type SaveStatus = "idle" | "saving" | "saved" | "local";
export type ExportFormat = "pdf" | "html" | "markdown" | "ipynb";

interface TopBarProps {
  onCommands: () => void;
  onFocusMode: () => void;
  onSaveTemplate: () => void;
  onPresent: () => void;
  onVoice: () => void;
  onOpenDocs: () => void;
  onOpenNews: () => void;
  sound: boolean;
  toggleSound: () => void;
  readonly readMode: boolean;
  readonly showHub: boolean;
  readonly saveStatus: SaveStatus;
  readonly onSetReadMode: (read: boolean) => void;
  readonly onInsert: () => void;
  readonly onNewBlankDocument: () => void;
  readonly onOpenHub: () => void;
  readonly onRunAllCells: () => void;
  readonly onExport: (format: ExportFormat) => void;
  readonly onReplayGreeting: () => void;
}

export function TopBar({
  onCommands,
  sound,
  toggleSound,
  onSaveTemplate,
  onFocusMode,
  onPresent,
  onVoice,
  onOpenDocs,
  onOpenNews,
  readMode,
  showHub,
  saveStatus,
  onSetReadMode,
  onInsert,
  onNewBlankDocument,
  onOpenHub,
  onRunAllCells,
  onExport,
  onReplayGreeting,
}: TopBarProps) {
  const [lang] = useLanguage();
  const [exportOpen, setExportOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportOpen) return undefined;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, [exportOpen]);

  const handleChooseExport = (format: ExportFormat) => {
    setExportOpen(false);
    onExport(format);
  };

  return (
    <header
      role="banner"
      className="kinetik-no-print sticky top-0 z-30 bg-desk/90 backdrop-blur-sm"
    >
      <div className="topbar-shell mx-auto max-w-[1360px] px-4 py-3 sm:px-8">
        {/* Top utility row: balanced 3-column grid so center stays centered */}
        <div className="topbar-row">
          <div className="topbar-left">
            <button
              type="button"
              onClick={onReplayGreeting}
              title={tr(
                lang,
                "Rejouer l’ouverture et modifier mon prénom",
                "Replay welcome screen and change my name",
              )}
              className="text-sm font-bold tracking-[-0.03em] text-ink transition hover:opacity-70"
            >
              kinetik<span className="font-normal">®</span>
            </button>

            <button
              type="button"
              onClick={onOpenDocs}
              className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:bg-subtle hover:text-ink"
              title={tr(lang, "Guide complet Kinetik", "Complete Kinetik documentation")}
            >
              <BookOpen size={13} />
              <span>{tr(lang, "Documentation", "Docs")}</span>
            </button>

            <button
              type="button"
              onClick={onOpenNews}
              className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:bg-subtle hover:text-ink"
              title={tr(lang, "Voir les nouveautés", "See what’s new")}
            >
              <Sparkles size={13} />
              <span>{tr(lang, "Nouveautés", "What’s New")}</span>
            </button>

            {!showHub && (
              <span
                key={saveStatus}
                className="save-badge hidden font-mono text-[10px] tracking-[0.08em] text-ink-muted uppercase xl:inline"
              >
                {saveStatus === "saving"
                  ? tr(lang, "SYNCHRO…", "SYNCING…")
                  : saveStatus === "saved"
                    ? tr(lang, "✓ ENREGISTRÉ", "✓ SAVED")
                    : saveStatus === "local"
                      ? "✓ LOCAL"
                      : ""}
              </span>
            )}
          </div>

          <div className="topbar-center">
            {!showHub && (
              <nav
                aria-label={tr(lang, "Actions du document", "Document actions")}
                className="flex flex-wrap items-center justify-center gap-1 rounded-full border border-rule bg-paper px-2 py-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
              >
                <button
                  type="button"
                  onClick={() => onSetReadMode(false)}
                  aria-pressed={!readMode && !showHub}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    !readMode && !showHub
                      ? "font-semibold text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {tr(lang, "Édition", "Edit")}
                </button>

                <button
                  type="button"
                  onClick={() => onSetReadMode(true)}
                  aria-pressed={readMode && !showHub}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    readMode && !showHub
                      ? "font-semibold text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {tr(lang, "Lecture", "Read")}
                </button>

                <button
                  type="button"
                  onClick={onPresent}
                  className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:bg-volt hover:text-volt-ink"
                  title={tr(lang, "Lancer le diaporama plein écran", "Launch fullscreen presentation")}
                >
                  <Presentation size={13} />
                  <span>{tr(lang, "Présenter", "Present")}</span>
                </button>

                {!readMode && (
                  <button
                    type="button"
                    onClick={onVoice}
                    className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:bg-volt hover:text-volt-ink"
                    title={tr(lang, "Saisie vocale (FR / EN)", "Voice input (FR / EN)")}
                  >
                    <Mic size={13} />
                    <span>{tr(lang, "Voix", "Voice")}</span>
                  </button>
                )}

                <button
                  onClick={onFocusMode}
                  className="rounded-full px-2 py-1 text-xs hover:bg-volt hover:text-volt-ink"
                >
                  Focus
                </button>
                <span aria-hidden="true" className="mx-1 h-3.5 w-px bg-rule" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onInsert}
                  className="rounded-full bg-volt text-volt-ink px-3 py-1 text-xs font-semibold"
                  title={tr(lang, "Ajouter un élément (Ctrl ou Cmd + /)", "Insert a block (Ctrl / Cmd + /)")}
                >
                  {tr(lang, "+ Insérer", "+ Insert")}
                </button>
                <button
                  type="button"
                  onClick={onOpenHub}
                  aria-pressed={showHub}
                  className={`rounded-full px-2.5 py-1 text-xs transition ${
                    showHub
                      ? "font-semibold text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {tr(lang, "Docs", "Files")}
                </button>

                <button
                  type="button"
                  onClick={onNewBlankDocument}
                  className="hidden rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:text-ink xl:inline-block"
                >
                  {tr(lang, "Vierge", "Blank")}
                </button>

                <div ref={exportMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setExportOpen((v) => !v)}
                    aria-expanded={exportOpen}
                    className="rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:text-ink"
                  >
                    {tr(lang, "Exporter ▾", "Export ▾")}
                  </button>

                  {exportOpen && (
                    <div
                      role="menu"
                      aria-label={tr(lang, "Formats d'export", "Export formats")}
                      className="absolute right-0 mt-2 w-52 border border-rule-strong bg-paper p-1 shadow-[4px_4px_0_0_#111111]"
                    >
                      <button
                        role="menuitem"
                        className="w-full p-2 text-left text-xs hover:bg-volt"
                        onClick={() => {
                          setExportOpen(false);
                          onSaveTemplate();
                        }}
                      >
                        {tr(lang, "Enregistrer comme modèle", "Save as template")}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleChooseExport("pdf")}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                      >
                        <span>{tr(lang, "PDF / Imprimer", "PDF / Print")}</span>
                        <kbd className="font-mono text-[10px] text-ink-muted">
                          .pdf
                        </kbd>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleChooseExport("markdown")}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                      >
                        <span>Markdown</span>
                        <kbd className="font-mono text-[10px] text-ink-muted">
                          .md
                        </kbd>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleChooseExport("html")}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                      >
                        <span>{tr(lang, "HTML autonome", "Standalone HTML")}</span>
                        <kbd className="font-mono text-[10px] text-ink-muted">
                          .html
                        </kbd>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleChooseExport("ipynb")}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                      >
                        <span>Jupyter Notebook</span>
                        <kbd className="font-mono text-[10px] text-ink-muted">
                          .ipynb
                        </kbd>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onRunAllCells}
                  className="ml-1 rounded-full bg-ink px-3.5 py-1 text-xs font-medium text-paper transition hover:bg-volt hover:text-ink"
                >
                  {tr(lang, "Exécuter ›", "Run ›")}
                </button>
              </nav>
            )}
          </div>

          <div className="topbar-right">
            {!showHub && !readMode && (
              <button
                className="text-xs whitespace-nowrap"
                title="Ctrl / Cmd + K"
                onClick={onCommands}
              >
                {tr(lang, "Commandes ⌘", "Commands ⌘")}
              </button>
            )}
            <button
              aria-pressed={sound}
              onClick={toggleSound}
              className="flex items-center gap-1.5 text-xs whitespace-nowrap"
              title={tr(lang, "Sons de frappe", "Typing sounds")}
            >
              <span className="key-meter" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="hidden sm:inline">
                {sound
                  ? tr(lang, "Son", "Sound")
                  : tr(lang, "Muet", "Muted")}
              </span>
            </button>
            <Studio sound={sound} toggleSound={toggleSound} />
            <span
              className="hidden text-xs text-ink-muted 2xl:inline"
              title={
                nativePython
                  ? tr(lang, "Moteur Python externe", "External Python engine")
                  : "Python 3.12 · NumPy · Matplotlib · Turtle · Pandas"
              }
            >
              {nativePython
                ? tr(lang, "Python natif", "Native Python")
                : tr(lang, "Python intégré", "Embedded Python")}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
