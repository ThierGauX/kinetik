import {
  type AsyncState,
  type EngineHealthStatus,
  type KinetikTheme,
  type WorkspaceProfile,
} from "@kinetik/shared";
import {
  BookOpenCheck,
  Bot,
  Command,
  Cpu,
  Eye,
  EyeOff,
  Play,
  RefreshCw,
  Sliders,
  Sparkles,
  Wifi,
  Zap,
} from "lucide-react";

interface TopBarProps {
  readonly activeTheme: KinetikTheme;
  readonly profile: WorkspaceProfile;
  readonly onSelectProfile: (profile: WorkspaceProfile) => void;
  readonly focusMode: boolean;
  readonly onToggleFocusMode: () => void;
  readonly reportMode: boolean;
  readonly onToggleReportMode: () => void;
  readonly onRunAllPython: () => void;
  readonly onOpenCommandPalette: () => void;
  readonly onOpenAiModal: () => void;
  readonly onOpenStudio: () => void;
  readonly onReplayGreeting: () => void;
  readonly onOpenLanTab: () => void;
  readonly lanCollaboratorCount: number;
  readonly engineState: AsyncState<EngineHealthStatus>;
  readonly onRetryEngine: () => void;
}

export function TopBar({
  profile,
  onSelectProfile,
  focusMode,
  onToggleFocusMode,
  reportMode,
  onToggleReportMode,
  onRunAllPython,
  onOpenCommandPalette,
  onOpenAiModal,
  onOpenStudio,
  onReplayGreeting,
  onOpenLanTab,
  lanCollaboratorCount,
  engineState,
  onRetryEngine,
}: TopBarProps) {
  return (
    <header
      className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border-subtle bg-panel/90 px-4 backdrop-blur-md"
      role="banner"
    >
      {/* Marque + Bouton Hi Gauthier + Sélecteur de Profil Workspace */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2 font-semibold tracking-tight text-text-primary">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-fg shadow-sm"
            aria-hidden="true"
          >
            <Zap className="h-4 w-4" />
          </span>
          <span>KINETIK</span>
          <span className="hidden rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-accent sm:inline">
            v1.0
          </span>
        </div>

        <button
          type="button"
          onClick={onReplayGreeting}
          title="Rejouer l'animation d'accueil Hi Gauthier."
          className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent transition hover:scale-[1.03]"
        >
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          <span>Hi Gauthier.</span>
        </button>

        {/* Profils de Workspace en 1 clic (Phase 5) */}
        <div className="hidden items-center gap-1 lg:flex">
          <label htmlFor="workspace-profile-select" className="sr-only">
            Profil d&apos;espace de travail
          </label>
          <select
            id="workspace-profile-select"
            value={profile}
            onChange={(e) => onSelectProfile(e.target.value as WorkspaceProfile)}
            className="rounded-lg border border-border-subtle bg-elevated px-2 py-1 text-xs text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <option value="writing">Profil : Écriture</option>
            <option value="python-lab">Profil : Data &amp; Python</option>
            <option value="lan-duo">Profil : Duo LAN</option>
          </select>
        </div>
      </div>

      {/* Palette de commandes Ctrl+K */}
      <button
        type="button"
        onClick={onOpenCommandPalette}
        className="flex items-center gap-3 rounded-xl border border-border-subtle bg-elevated px-3.5 py-1.5 text-sm text-text-secondary transition hover:border-accent hover:text-text-primary"
        aria-label="Ouvrir la palette de commandes (Ctrl+K)"
      >
        <Command className="h-4 w-4 text-accent" aria-hidden="true" />
        <span className="hidden md:inline">
          Commandes, Slash /, Python, IA, Plugins…
        </span>
        <span className="md:hidden">Actions</span>
        <kbd className="rounded border border-border-subtle bg-panel px-1.5 py-0.5 font-mono text-xs text-text-primary">
          Ctrl+K
        </kbd>
      </button>

      {/* Actions rapides droite */}
      <nav
        className="flex items-center gap-1.5"
        aria-label="Contrôles d'exécution, IA, LAN et Studio"
      >
        <button
          type="button"
          onClick={onRunAllPython}
          className="hidden items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg transition hover:opacity-90 sm:inline-flex"
          title="Exécuter toutes les cellules Python"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Run</span>
        </button>

        <button
          type="button"
          onClick={onOpenAiModal}
          className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2.5 py-1 text-xs text-text-primary transition hover:border-accent"
          title="Ouvrir la barre d'actions IA sur le bloc actif (Ctrl+J)"
        >
          <Bot className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span className="hidden sm:inline">IA</span>
        </button>

        <button
          type="button"
          onClick={onOpenLanTab}
          className="hidden items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2.5 py-1 text-xs text-text-secondary transition hover:border-accent hover:text-text-primary md:inline-flex"
          title="Panneau Duo LAN Gauthier & Aubin"
        >
          <Wifi className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>{lanCollaboratorCount}</span>
        </button>

        <button
          type="button"
          onClick={onToggleReportMode}
          aria-pressed={reportMode}
          className={`hidden items-center gap-1 rounded-lg border px-2 py-1 text-xs transition xl:inline-flex ${
            reportMode
              ? "border-accent bg-accent-soft text-accent"
              : "border-border-subtle bg-elevated text-text-secondary hover:border-accent"
          }`}
          title="Mode Rapport Propre (masque le code source)"
        >
          <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {/* Statut Sidecar Python */}
        {engineState.status === "loading" && (
          <span
            className="flex items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-2 py-1 text-xs text-text-secondary"
            role="status"
            aria-live="polite"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
          </span>
        )}

        {engineState.status === "success" && (
          <span
            className="hidden items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2 py-1 text-xs text-text-primary lg:flex"
            role="status"
            title={`${engineState.data.engine} — ${engineState.data.platform}`}
          >
            <Cpu className="h-3.5 w-3.5 text-status-ok" aria-hidden="true" />
            <span>{engineState.data.pythonVersion}</span>
          </span>
        )}

        {engineState.status === "error" && (
          <button
            type="button"
            onClick={onRetryEngine}
            className="flex items-center gap-1 rounded-lg border border-status-err/50 bg-elevated px-2 py-1 text-xs text-status-err transition hover:bg-panel"
            title={engineState.message}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenStudio}
          className="flex items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2.5 py-1 text-xs text-text-primary transition hover:border-accent"
          title="Ouvrir le Studio Thèmes, Custom CSS, Raccourcis & Plugins"
        >
          <Sliders className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span className="hidden lg:inline">Studio</span>
        </button>

        <button
          type="button"
          onClick={onToggleFocusMode}
          aria-pressed={focusMode}
          className="flex items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2.5 py-1 text-xs text-text-primary transition hover:border-accent"
          title="Mode Focus Zen"
        >
          {focusMode ? (
            <EyeOff className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
          )}
        </button>
      </nav>
    </header>
  );
}
