import { useEffect, useRef, useState } from "react";
import type { AsyncState, EngineHealthStatus } from "@kinetik/shared";

export type SaveStatus = "idle" | "saving" | "saved" | "local";
export type ExportFormat = "pdf" | "html" | "markdown" | "ipynb";

interface TopBarProps {
  readonly readMode: boolean;
  readonly showHub: boolean;
  readonly saveStatus: SaveStatus;
  readonly onSetReadMode: (read: boolean) => void;
  readonly onAddParagraph: () => void;
  readonly onAddPythonCell: () => void;
  readonly onNewBlankDocument: () => void;
  readonly onOpenHub: () => void;
  readonly onRunAllCells: () => void;
  readonly onExport: (format: ExportFormat) => void;
  readonly onReplayGreeting: () => void;
  readonly engineState: AsyncState<EngineHealthStatus>;
  readonly onRetryEngine: () => void;
}

/**
 * Navigation haute minimaliste inspirée de la pilule flottante de forge® :
 * Zéro icône superflue, hiérarchie typographique pure, bouton d'action noir franc.
 */
export function TopBar({
  readMode,
  showHub,
  saveStatus,
  onSetReadMode,
  onAddParagraph,
  onAddPythonCell,
  onNewBlankDocument,
  onOpenHub,
  onRunAllCells,
  onExport,
  onReplayGreeting,
  engineState,
  onRetryEngine,
}: TopBarProps) {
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
      <div className="mx-auto flex max-w-[1120px] items-center justify-between px-4 py-3.5 sm:px-8">
        {/* Marque sobre à gauche */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onReplayGreeting}
            title="Rejouer l'ouverture Hi Gauthier."
            className="text-sm font-bold tracking-[-0.03em] text-ink transition hover:opacity-70"
          >
            kinetik<span className="font-normal">®</span>
          </button>

          {!showHub && (
            <span className="hidden font-mono text-[10px] tracking-[0.08em] text-ink-muted uppercase sm:inline">
              {saveStatus === "saving"
                ? "SYNCHRO…"
                : saveStatus === "saved"
                  ? "ENREGISTRÉ"
                  : saveStatus === "local"
                    ? "LOCAL"
                    : ""}
            </span>
          )}
        </div>

        {/* Pilule centrale flottante (silhouette forge®) */}
        <nav
          aria-label="Actions du document"
          className="flex items-center gap-1 rounded-full border border-rule bg-paper px-2 py-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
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
            Édition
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
            Lecture
          </button>

          <span aria-hidden="true" className="mx-1 h-3.5 w-px bg-rule" />

          <button
            type="button"
            onClick={onAddParagraph}
            className="hidden rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:text-ink sm:inline-block"
          >
            + Texte
          </button>

          <button
            type="button"
            onClick={onAddPythonCell}
            className="rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:text-ink"
          >
            + Cellule
          </button>

          <button
            type="button"
            onClick={onOpenHub}
            aria-pressed={showHub}
            className={`hidden rounded-full px-2.5 py-1 text-xs transition sm:inline-block ${
              showHub
                ? "font-semibold text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Docs
          </button>

          <button
            type="button"
            onClick={onNewBlankDocument}
            className="hidden rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:text-ink md:inline-block"
          >
            Vierge
          </button>

          {/* Menu Export */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              aria-expanded={exportOpen}
              className="hidden rounded-full px-2.5 py-1 text-xs text-ink-muted transition hover:text-ink sm:inline-block"
            >
              Exporter ▾
            </button>

            {exportOpen && (
              <div
                role="menu"
                aria-label="Formats d'export"
                className="absolute right-0 mt-2 w-52 border border-rule-strong bg-paper p-1 shadow-[4px_4px_0_0_#111111]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleChooseExport("pdf")}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                >
                  <span>PDF / Imprimer</span>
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
                  <span>HTML autonome</span>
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
            Exécuter &nbsp;›
          </button>
        </nav>

        {/* Statut technique minimaliste à droite */}
        <div className="flex items-center font-mono text-[11px] tracking-[0.08em] uppercase">
          {engineState.status === "loading" && (
            <span className="text-ink-muted" role="status">
              KERNEL…
            </span>
          )}

          {engineState.status === "success" && (
            <span
              className="flex items-center gap-2 text-ink"
              role="status"
              title={`Python ${engineState.data.pythonVersion}`}
            >
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 border border-rule-strong bg-volt"
              />
              <span className="hidden sm:inline">
                PY {engineState.data.pythonVersion}
              </span>
            </span>
          )}

          {engineState.status === "error" && (
            <button
              type="button"
              onClick={onRetryEngine}
              className="flex items-center gap-2 text-ink-muted transition hover:text-ink"
              title="Cliquer pour reconnecter le sidecar Python"
            >
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 border border-rule-strong bg-paper"
              />
              <span className="hidden sm:inline">HORS-LIGNE</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
