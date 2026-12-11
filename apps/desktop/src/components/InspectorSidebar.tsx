import {
  KINETIK_THEMES,
  type AiChatMessage,
  type AiProviderConfig,
  type AiProviderId,
  type AsyncState,
  type EngineHealthStatus,
  type KinetikBlock,
  type LanSessionStatus,
  type ThemeId,
  type VariableSummary,
} from "@kinetik/shared";
import {
  Bot,
  Box,
  Cpu,
  Palette,
  RefreshCw,
  RotateCcw,
  Sliders,
  Wifi,
} from "lucide-react";
import { AiAssistantPanel } from "./AiAssistantPanel";
import { LanDuoPanel } from "./LanDuoPanel";

export type InspectorTab = "python" | "ai" | "lan";

interface InspectorSidebarProps {
  readonly activeTab: InspectorTab;
  readonly onChangeTab: (tab: InspectorTab) => void;
  readonly activeThemeId: string;
  readonly onSelectTheme: (themeId: ThemeId) => void;
  readonly onOpenStudio: () => void;
  readonly engineState: AsyncState<EngineHealthStatus>;
  readonly variables: Record<string, VariableSummary>;
  readonly onRetryEngine: () => void;
  readonly onResetKernel: () => void;
  readonly lanState: AsyncState<LanSessionStatus>;
  readonly followingPeerId: string | null;
  readonly onFollowPeer: (peerId: string | null, blockId?: string | null) => void;
  readonly onRefreshLan: () => void;
  readonly onRegeneratePin: () => void;
  readonly onSimulateAubin: () => void;
  readonly onPairWithPin: (pin: string, displayName: string) => void;
  readonly onSendChat: (text: string) => void;
  readonly onUploadSharedFile: (file: File) => void;
  readonly getDownloadUrl: (fileId: string) => string;
  readonly aiConfig: AiProviderConfig;
  readonly aiMessages: readonly AiChatMessage[];
  readonly aiSending: boolean;
  readonly onUpdateAiConfig: (patch: {
    provider?: AiProviderId;
    model?: string;
    apiKey?: string;
    mentorMode?: boolean;
    lanShareEnabled?: boolean;
  }) => void;
  readonly onSendAiMessage: (prompt: string, createBlocks: boolean) => void;
  readonly onInsertAiBlocks: (blocks: readonly KinetikBlock[]) => void;
}

export function InspectorSidebar({
  activeTab,
  onChangeTab,
  activeThemeId,
  onSelectTheme,
  onOpenStudio,
  engineState,
  variables,
  onRetryEngine,
  onResetKernel,
  lanState,
  followingPeerId,
  onFollowPeer,
  onRefreshLan,
  onRegeneratePin,
  onSimulateAubin,
  onPairWithPin,
  onSendChat,
  onUploadSharedFile,
  getDownloadUrl,
  aiConfig,
  aiMessages,
  aiSending,
  onUpdateAiConfig,
  onSendAiMessage,
  onInsertAiBlocks,
}: InspectorSidebarProps) {
  const variableList = Object.values(variables);

  return (
    <aside
      aria-label="Inspecteur Kinetik : Python, IA Hybride et Duo LAN"
      className="hidden w-80 shrink-0 border-l border-border-subtle bg-panel/75 p-4 xl:block"
    >
      <div className="sticky top-20 space-y-5">
        {/* 3 Onglets : Python | IA | LAN */}
        <div
          role="tablist"
          aria-label="Sections de l'inspecteur"
          className="grid grid-cols-3 gap-1 rounded-xl border border-border-subtle bg-elevated p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "python"}
            onClick={() => onChangeTab("python")}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              activeTab === "python"
                ? "bg-accent text-accent-fg shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Python</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ai"}
            onClick={() => onChangeTab("ai")}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              activeTab === "ai"
                ? "bg-accent text-accent-fg shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span>IA</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "lan"}
            onClick={() => onChangeTab("lan")}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              activeTab === "lan"
                ? "bg-accent text-accent-fg shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            <span>LAN</span>
          </button>
        </div>

        {activeTab === "lan" && (
          <LanDuoPanel
            lanState={lanState}
            followingPeerId={followingPeerId}
            onFollowPeer={onFollowPeer}
            onRefreshLan={onRefreshLan}
            onRegeneratePin={onRegeneratePin}
            onSimulateAubin={onSimulateAubin}
            onPairWithPin={onPairWithPin}
            onSendChat={onSendChat}
            onUploadSharedFile={onUploadSharedFile}
            getDownloadUrl={getDownloadUrl}
          />
        )}

        {activeTab === "ai" && (
          <AiAssistantPanel
            config={aiConfig}
            messages={aiMessages}
            isSending={aiSending}
            onUpdateConfig={onUpdateAiConfig}
            onSendMessage={onSendAiMessage}
            onInsertGeneratedBlocks={onInsertAiBlocks}
          />
        )}

        {activeTab === "python" && (
          <div className="space-y-6">
            <section aria-labelledby="inspector-vars-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2
                  id="inspector-vars-heading"
                  className="flex items-center gap-2 text-xs font-semibold tracking-wider text-text-secondary uppercase"
                >
                  <Box className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Variables Vivantes ({variableList.length})</span>
                </h2>
                {engineState.status === "success" && variableList.length > 0 && (
                  <button
                    type="button"
                    onClick={onResetKernel}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs text-text-muted transition hover:bg-elevated hover:text-text-primary"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {engineState.status === "loading" && (
                <div className="space-y-2" aria-busy="true">
                  <div className="h-10 animate-pulse rounded-xl bg-elevated" />
                  <div className="h-10 animate-pulse rounded-xl bg-elevated" />
                </div>
              )}

              {engineState.status === "error" && (
                <div
                  role="alert"
                  className="rounded-xl border border-status-err/40 bg-elevated p-3 text-xs"
                >
                  <p className="font-semibold text-status-err">{engineState.title}</p>
                  <p className="mt-1 text-text-secondary">{engineState.message}</p>
                  <button
                    type="button"
                    onClick={onRetryEngine}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1 font-medium text-accent-fg transition hover:opacity-90"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>{engineState.actionLabel ?? "Réessayer"}</span>
                  </button>
                </div>
              )}

              {engineState.status === "success" && variableList.length === 0 && (
                <div className="rounded-xl border border-dashed border-border-subtle bg-elevated/50 p-4 text-center text-xs text-text-muted">
                  Aucune variable active. Lancez une cellule Python pour alimenter{" "}
                  <code className="text-accent">{"{{var}}"}</code>.
                </div>
              )}

              {engineState.status === "success" && variableList.length > 0 && (
                <ul className="max-h-56 space-y-1.5 overflow-y-auto">
                  {variableList.map((item) => (
                    <li
                      key={item.name}
                      className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-mono font-semibold text-accent">
                            {item.name}
                          </span>
                          <span className="rounded bg-panel px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                            {item.typeName}
                          </span>
                        </div>
                        {item.shape && (
                          <span className="font-mono text-[10px] text-text-muted">
                            {item.shape}
                          </span>
                        )}
                      </div>
                      <span
                        className="max-w-[115px] truncate font-mono text-text-primary"
                        title={item.preview}
                      >
                        {item.preview}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Thèmes & Bouton Studio Complet */}
            <section aria-labelledby="inspector-themes-heading" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2
                  id="inspector-themes-heading"
                  className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-text-secondary uppercase"
                >
                  <Palette className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Thèmes WCAG AA</span>
                </h2>
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-accent hover:bg-elevated"
                >
                  <Sliders className="h-3 w-3" aria-hidden="true" />
                  <span>Studio &amp; Plugins</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {KINETIK_THEMES.map((theme) => {
                  const selected = theme.id === activeThemeId;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onSelectTheme(theme.id)}
                      aria-pressed={selected}
                      className={`flex items-center justify-between rounded-xl border p-2.5 text-left transition ${
                        selected
                          ? "border-accent bg-accent-soft"
                          : "border-border-subtle bg-elevated hover:border-accent/50"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-text-primary">
                          {theme.name}
                        </p>
                        <p className="text-[11px] text-text-muted">{theme.tagline}</p>
                      </div>
                      <span
                        className="h-5 w-5 shrink-0 rounded-full border border-white/20"
                        style={{ backgroundColor: theme.tokens.accent }}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}
