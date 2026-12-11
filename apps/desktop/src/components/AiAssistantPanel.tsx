import { useId, useState } from "react";
import type {
  AiChatMessage,
  AiProviderConfig,
  AiProviderId,
  KinetikBlock,
} from "@kinetik/shared";
import {
  BookOpen,
  Bot,
  GraduationCap,
  KeyRound,
  PlusCircle,
  Send,
  Sparkles,
} from "lucide-react";

interface AiAssistantPanelProps {
  readonly config: AiProviderConfig;
  readonly messages: readonly AiChatMessage[];
  readonly isSending: boolean;
  readonly onUpdateConfig: (patch: {
    provider?: AiProviderId;
    model?: string;
    apiKey?: string;
    mentorMode?: boolean;
    lanShareEnabled?: boolean;
  }) => void;
  readonly onSendMessage: (prompt: string, createBlocks: boolean) => void;
  readonly onInsertGeneratedBlocks: (blocks: readonly KinetikBlock[]) => void;
}

export function AiAssistantPanel({
  config,
  messages,
  isSending,
  onUpdateConfig,
  onSendMessage,
  onInsertGeneratedBlocks,
}: AiAssistantPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [createBlocks, setCreateBlocks] = useState(true);
  const [apiKeyDraft, setApiKeyDraft] = useState("");

  const providerSelectId = useId();
  const modelInputId = useId();
  const apiKeyInputId = useId();
  const promptInputId = useId();

  const needsApiKey =
    config.provider === "gemini-cloud" ||
    config.provider === "openai-cloud" ||
    config.provider === "anthropic-cloud";

  return (
    <div className="space-y-4 text-xs">
      {/* Configuration Moteur Hybride (Local Ollama / Builtin / Cloud BYOK) */}
      <section
        aria-labelledby="ai-router-heading"
        className="space-y-2.5 rounded-xl border border-border-subtle bg-elevated p-3"
      >
        <div className="flex items-center justify-between">
          <h3
            id="ai-router-heading"
            className="flex items-center gap-1.5 font-semibold text-text-primary"
          >
            <Bot className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Moteur IA Hybride</span>
          </h3>
          <button
            type="button"
            aria-pressed={config.mentorMode}
            onClick={() => onUpdateConfig({ mentorMode: !config.mentorMode })}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium transition ${
              config.mentorMode
                ? "bg-accent text-accent-fg"
                : "border border-border-subtle bg-panel text-text-muted hover:text-text-primary"
            }`}
            title="Le Mode Mentor guide par indices pédagogiques"
          >
            <GraduationCap className="h-3 w-3" aria-hidden="true" />
            <span>Mentor</span>
          </button>
        </div>

        <div>
          <label htmlFor={providerSelectId} className="block text-[11px] text-text-muted">
            Fournisseur actif
          </label>
          <select
            id={providerSelectId}
            value={config.provider}
            onChange={(e) =>
              onUpdateConfig({ provider: e.target.value as AiProviderId })
            }
            className="mt-1 w-full rounded-lg border border-border-subtle bg-panel px-2.5 py-1.5 text-xs text-text-primary"
          >
            <option value="kinetik-builtin">
              ⚡ Kinetik Local Smart (AST + RAG Hors-ligne)
            </option>
            <option value="ollama-local">🦙 Ollama Local (127.0.0.1:11434)</option>
            <option value="gemini-cloud">✨ Google Gemini (API Cloud)</option>
            <option value="anthropic-cloud">🧠 Anthropic Claude (API Cloud)</option>
            <option value="openai-cloud">🌐 OpenAI / Compatible (API Cloud)</option>
          </select>
        </div>

        {config.provider !== "kinetik-builtin" && (
          <div>
            <label htmlFor={modelInputId} className="block text-[11px] text-text-muted">
              Modèle ({config.availableOllamaModels.length > 0 ? "détecté" : "nom"})
            </label>
            <input
              id={modelInputId}
              type="text"
              value={config.model}
              onChange={(e) => onUpdateConfig({ model: e.target.value })}
              placeholder="ex. llama3.2, gemini-2.5-flash, gpt-4o-mini"
              className="mt-1 w-full rounded-lg border border-border-subtle bg-panel px-2.5 py-1 font-mono text-xs text-text-primary"
            />
          </div>
        )}

        {needsApiKey && (
          <div className="flex gap-1.5">
            <label htmlFor={apiKeyInputId} className="sr-only">
              Clé API Cloud
            </label>
            <input
              id={apiKeyInputId}
              type="password"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder={
                config.apiKeySet ? "Clé API configurée ✓" : "Coller votre clé API…"
              }
              className="w-full rounded-lg border border-border-subtle bg-panel px-2.5 py-1 text-xs text-text-primary"
            />
            <button
              type="button"
              onClick={() => {
                if (apiKeyDraft.trim()) {
                  onUpdateConfig({ apiKey: apiKeyDraft.trim() });
                  setApiKeyDraft("");
                }
              }}
              aria-label="Enregistrer la clé API"
              className="rounded-lg bg-accent px-2.5 py-1 text-accent-fg"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Fil de discussion contextuel + Citations RAG + Blocs générés */}
      <section aria-label="Conversation IA contextuelle" className="space-y-2.5">
        <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-border-subtle bg-elevated/55 p-3">
          {messages.length === 0 ? (
            <div className="py-4 text-center text-text-muted">
              <Sparkles
                className="mx-auto mb-1.5 h-5 w-5 text-accent"
                aria-hidden="true"
              />
              <p className="font-medium text-text-primary">
                Assistant conscient du document &amp; du Python
              </p>
              <p className="mt-1 text-[11px]">
                Demandez par ex. « Trace une courbe Python » ou « Cherche dans mes
                notes ».
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`space-y-2 rounded-xl p-2.5 ${
                  msg.role === "user"
                    ? "bg-accent-soft text-text-primary"
                    : "border border-border-subtle bg-panel text-text-primary"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-text-muted">
                  <span className="font-semibold uppercase">
                    {msg.role === "user" ? "Gauthier" : "Kinetik IA"}
                  </span>
                  {msg.providerUsed && (
                    <span className="font-mono">{msg.providerUsed}</span>
                  )}
                </div>

                <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>

                {/* Citations RAG locales */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="space-y-1 border-t border-border-subtle pt-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-accent">
                      <BookOpen className="h-3 w-3" aria-hidden="true" />
                      <span>Sources RAG locales :</span>
                    </span>
                    {msg.citations.map((cit, i) => (
                      <div
                        key={i}
                        className="rounded bg-elevated px-2 py-1 text-[10px] text-text-secondary"
                      >
                        <strong>{cit.sourceTitle}</strong> ({cit.filename}) :{" "}
                        {cit.excerpt}
                      </div>
                    ))}
                  </div>
                )}

                {/* Insertion en 1 clic des blocs générés */}
                {msg.generatedBlocks && msg.generatedBlocks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onInsertGeneratedBlocks(msg.generatedBlocks!)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-fg transition hover:opacity-90"
                  >
                    <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Insérer {msg.generatedBlocks.length} bloc(s) dans le document
                    </span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (prompt.trim() && !isSending) {
              onSendMessage(prompt.trim(), createBlocks);
              setPrompt("");
            }
          }}
          className="space-y-2"
        >
          <div className="flex items-center gap-2">
            <input
              id="ai-gen-blocks-toggle"
              type="checkbox"
              checked={createBlocks}
              onChange={(e) => setCreateBlocks(e.target.checked)}
              className="rounded accent-sky-400"
            />
            <label htmlFor="ai-gen-blocks-toggle" className="text-[11px] text-text-secondary">
              Générer des blocs exécutables prêts à insérer
            </label>
          </div>

          <div className="flex gap-1.5">
            <label htmlFor={promptInputId} className="sr-only">
              Question ou instruction pour Kinetik IA
            </label>
            <input
              id={promptInputId}
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Demander une analyse Python, un schéma…"
              className="w-full rounded-xl border border-border-subtle bg-elevated px-3 py-2 text-xs text-text-primary placeholder:text-text-muted"
            />
            <button
              type="submit"
              disabled={isSending}
              aria-label="Envoyer à Kinetik IA"
              className="rounded-xl bg-accent px-3 py-2 text-accent-fg transition hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
