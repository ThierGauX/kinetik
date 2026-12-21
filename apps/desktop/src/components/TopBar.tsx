import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  BookOpenText,
  Check,
  Command,
  Download,
  FilePlus2,
  FolderOpen,
  Globe,
  Maximize2,
  Mic,
  Palette,
  PenLine,
  Play,
  Plus,
  Presentation,
  Radio,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  WandSparkles,
} from "lucide-react";
import { Studio } from "./Studio";
import { KinetikLogo } from "./brand";
import { nativePython } from "../services/pythonRuntime";
import { tr, useLanguage } from "../services/i18n";
import { defaultP2PClient } from "../services/p2pClient";
import "../styles/p2p.css";

export type SaveStatus = "idle" | "saving" | "saved" | "local";
export type ExportFormat = "pdf" | "html" | "markdown" | "ipynb";

interface TopBarProps {
  onAssistant: () => void;
  onWikipedia?: () => void;
  onP2P?: () => void;
  onBrandStudio?: () => void;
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
  onAssistant,
  onWikipedia,
  onP2P,
  onBrandStudio,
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
  const [p2pOnline, setP2pOnline] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!onP2P) return undefined;
    let alive = true;
    const check = () => {
      void defaultP2PClient.isReachable().then((ok) => {
        if (alive) setP2pOnline(ok);
      });
    };
    check();
    const timer = setInterval(check, 10_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [onP2P]);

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
      className="kinetik-no-print sticky top-0 z-30 bg-desk/90 backdrop-blur-md"
    >
      <div className="topbar-shell mx-auto max-w-[1360px] px-4 py-1.5 sm:px-6">
        <div className="topbar-row">
          {/* === GAUCHE : Logo officiel Aubin (K) + icônes === */}
          <div className="topbar-left">
            <button
              type="button"
              onClick={onReplayGreeting}
              aria-label={tr(lang, "Kinetik — Rejouer l’ouverture", "Kinetik — Replay welcome")}
              title={tr(
                lang,
                "Rejouer l’ouverture et modifier mon prénom",
                "Replay welcome screen and change my name"
              )}
              className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-[8px] transition hover:scale-105 active:scale-95"
            >
              <KinetikLogo variant="mark" theme="dark" size={32} animated />
            </button>

            <button
              type="button"
              onClick={onOpenDocs}
              aria-label={tr(lang, "Documentation Kinetik", "Kinetik documentation")}
              title={tr(lang, "Guide complet Kinetik", "Complete Kinetik documentation")}
              className="kinetik-icon-btn"
            >
              <BookOpen size={15} strokeWidth={2} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenNews}
              aria-label={tr(lang, "Nouveautés", "What’s New")}
              title={tr(lang, "Voir les nouveautés", "See what’s new")}
              className="kinetik-icon-btn"
            >
              <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
            </button>

            {!showHub && saveStatus !== "idle" && (
              <span
                role="status"
                aria-label={
                  saveStatus === "saving"
                    ? tr(lang, "Synchronisation…", "Syncing…")
                    : tr(lang, "Enregistré", "Saved")
                }
                title={
                  saveStatus === "saving"
                    ? tr(lang, "Synchronisation en cours…", "Syncing…")
                    : saveStatus === "saved"
                      ? tr(lang, "Enregistré", "Saved")
                      : tr(lang, "Enregistré localement", "Saved locally")
                }
                className="inline-grid h-6 w-6 place-items-center rounded-full border border-rule bg-paper text-ink-muted"
              >
                {saveStatus === "saving" ? (
                  <RefreshCw size={12} strokeWidth={2} className="kp2p-spin" aria-hidden="true" />
                ) : (
                  <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                )}
              </span>
            )}
          </div>

          {/* === CENTRE : Pill 100 % icônes uniformes trait 2px (BR-09 / BR-16) === */}
          <div className="topbar-center">
            {!showHub && (
              <nav
                aria-label={tr(lang, "Actions du document", "Document actions")}
                className="flex items-center gap-1 rounded-full border border-rule bg-paper px-1.5 py-1 shadow-[0_2px_12px_rgba(0,0,0,0.05)]"
              >
                <button
                  type="button"
                  onClick={() => onSetReadMode(false)}
                  aria-pressed={!readMode && !showHub}
                  aria-label={tr(lang, "Mode Édition", "Edit mode")}
                  title={tr(lang, "Édition", "Edit")}
                  className="kinetik-icon-btn"
                >
                  <PenLine size={15} strokeWidth={2} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onSetReadMode(true)}
                  aria-pressed={readMode && !showHub}
                  aria-label={tr(lang, "Mode Lecture", "Read mode")}
                  title={tr(lang, "Lecture", "Read")}
                  className="kinetik-icon-btn"
                >
                  <BookOpenText size={15} strokeWidth={2} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onPresent}
                  aria-label={tr(lang, "Présenter en plein écran", "Present fullscreen")}
                  title={tr(lang, "Présenter", "Present")}
                  className="kinetik-icon-btn"
                >
                  <Presentation size={15} strokeWidth={2} aria-hidden="true" />
                </button>

                {!readMode && (
                  <button
                    type="button"
                    onClick={onVoice}
                    aria-label={tr(lang, "Dictée vocale", "Voice dictation")}
                    title={tr(lang, "Dictée vocale (FR / EN)", "Voice input (FR / EN)")}
                    className="kinetik-icon-btn"
                  >
                    <Mic size={15} strokeWidth={2} aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onFocusMode}
                  aria-label={tr(lang, "Mode Focus", "Focus mode")}
                  title={tr(lang, "Focus", "Focus")}
                  className="kinetik-icon-btn"
                >
                  <Maximize2 size={15} strokeWidth={2} aria-hidden="true" />
                </button>

                <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-rule" />

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onInsert}
                  aria-label={tr(lang, "Insérer un bloc", "Insert a block")}
                  title={tr(lang, "Insérer un bloc (Ctrl/Cmd + /)", "Insert a block (Ctrl/Cmd + /)")}
                  className="kinetik-icon-btn is-volt"
                >
                  <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onOpenHub}
                  aria-pressed={showHub}
                  aria-label={tr(lang, "Mes documents", "My documents")}
                  title={tr(lang, "Galerie de documents", "Document hub")}
                  className="kinetik-icon-btn"
                >
                  <FolderOpen size={15} strokeWidth={2} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onNewBlankDocument}
                  aria-label={tr(lang, "Nouveau document vierge", "New blank document")}
                  title={tr(lang, "Nouvelle page vierge", "New blank page")}
                  className="kinetik-icon-btn"
                >
                  <FilePlus2 size={15} strokeWidth={2} aria-hidden="true" />
                </button>

                <div ref={exportMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setExportOpen((v) => !v)}
                    aria-expanded={exportOpen}
                    aria-label={tr(lang, "Exporter", "Export")}
                    title={tr(lang, "Exporter (PDF, HTML, MD, ipynb)", "Export (PDF, HTML, MD, ipynb)")}
                    className="kinetik-icon-btn"
                  >
                    <Download size={15} strokeWidth={2} aria-hidden="true" />
                  </button>

                  {exportOpen && (
                    <div
                      role="menu"
                      aria-label={tr(lang, "Formats d’export", "Export formats")}
                      className="absolute right-0 mt-2 w-52 rounded-xl border border-rule-strong bg-paper p-1 shadow-[4px_4px_0_0_#111111]"
                    >
                      <button
                        role="menuitem"
                        className="w-full rounded-lg p-2 text-left text-xs hover:bg-volt"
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
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                      >
                        <span>{tr(lang, "PDF / Imprimer", "PDF / Print")}</span>
                        <kbd className="font-mono text-[10px] text-ink-muted">.pdf</kbd>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleChooseExport("markdown")}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                      >
                        <span>Markdown</span>
                        <kbd className="font-mono text-[10px] text-ink-muted">.md</kbd>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleChooseExport("html")}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                      >
                        <span>{tr(lang, "HTML autonome", "Standalone HTML")}</span>
                        <kbd className="font-mono text-[10px] text-ink-muted">.html</kbd>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleChooseExport("ipynb")}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-ink transition hover:bg-volt"
                      >
                        <span>Jupyter Notebook</span>
                        <kbd className="font-mono text-[10px] text-ink-muted">.ipynb</kbd>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onRunAllCells}
                  aria-label={tr(lang, "Exécuter toutes les cellules Python", "Run all Python cells")}
                  title={
                    nativePython
                      ? tr(lang, "Exécuter (Python natif)", "Run (Native Python)")
                      : tr(lang, "Exécuter (Python intégré)", "Run (Embedded Python)")
                  }
                  className="kinetik-icon-btn is-ink ml-0.5"
                >
                  <Play size={14} strokeWidth={2.2} fill="currentColor" aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>

          {/* === DROITE : P2P, Assistant IA, Commandes, Son, Studio === */}
          <div className="topbar-right">
            {!showHub && !readMode && onP2P && (
              <button
                type="button"
                className="kinetik-icon-btn"
                onClick={onP2P}
                aria-label={tr(lang, "Réseau P2P & AirDrop", "P2P Network & AirDrop")}
                title={
                  p2pOnline
                    ? tr(lang, "Réseau P2P en ligne (AirDrop · Amis · Souris)", "P2P online (AirDrop · Friends · Cursors)")
                    : tr(lang, "Ouvrir le réseau P2P / Aperçu", "Open P2P network / Preview")
                }
              >
                <Radio size={15} strokeWidth={2} aria-hidden="true" />
                <span
                  aria-hidden="true"
                  className={`kinetik-icon-btn-dot ${p2pOnline ? "is-online" : ""}`}
                />
              </button>
            )}

            {!showHub && !readMode && onWikipedia && (
              <button
                type="button"
                className="kinetik-icon-btn"
                onClick={onWikipedia}
                aria-label={tr(lang, "Wikipédia", "Wikipedia")}
                title={tr(lang, "Recherche Wikipédia", "Wikipedia search")}
              >
                <Globe size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            )}

            {!showHub && !readMode && onBrandStudio && (
              <button
                type="button"
                className="kinetik-icon-btn"
                onClick={onBrandStudio}
                aria-label={tr(lang, "Studio Marque, Accessibilité & Sécurité", "Brand Studio, Accessibility & Safety")}
                title={tr(lang, "Studio Marque, Accessibilité & Sécurité", "Brand Studio, Accessibility & Safety")}
              >
                <Palette size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            )}

            {!showHub && !readMode && (
              <button
                type="button"
                className="kinetik-icon-btn"
                onClick={onAssistant}
                aria-label={tr(lang, "Assistant IA", "AI Assistant")}
                title={tr(lang, "Assistant IA local", "Local AI Assistant")}
              >
                <WandSparkles size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            )}

            {!showHub && !readMode && (
              <button
                type="button"
                className="kinetik-icon-btn"
                onClick={onCommands}
                aria-label={tr(lang, "Palette de commandes (Ctrl/Cmd+K)", "Commands (Ctrl/Cmd+K)")}
                title={tr(lang, "Commandes (Ctrl/Cmd + K)", "Commands (Ctrl/Cmd + K)")}
              >
                <Command size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              aria-pressed={sound}
              onClick={toggleSound}
              className="kinetik-icon-btn"
              aria-label={sound ? tr(lang, "Couper le son", "Mute sound") : tr(lang, "Activer le son", "Enable sound")}
              title={sound ? tr(lang, "Sons de frappe actifs", "Typing sounds on") : tr(lang, "Muet", "Muted")}
            >
              {sound ? (
                <Volume2 size={15} strokeWidth={2} aria-hidden="true" />
              ) : (
                <VolumeX size={15} strokeWidth={2} aria-hidden="true" />
              )}
            </button>

            <Studio sound={sound} toggleSound={toggleSound} />
          </div>
        </div>
      </div>
    </header>
  );
}
