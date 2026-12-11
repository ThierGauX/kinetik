import { useState } from "react";
import {
  parseRichInlineTokens,
  type AiDebugFixResult,
  type AsyncState,
  type BlockComment,
  type KinetikBlock,
  type KinetikBlockType,
  type KinetikDocument,
  type LanCollaboratorPresence,
  type SlashMenuItem,
  type VariableSummary,
} from "@kinetik/shared";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Code2,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  FileText,
  GitBranch,
  Heading2,
  Info,
  MessageCircle,
  Play,
  Plus,
  Quote,
  RotateCcw,
  Send,
  Sigma,
  Sparkles,
  Table,
  Trash2,
  Wand2,
} from "lucide-react";
import { LatexRenderer } from "./LatexRenderer";
import { MermaidRenderer } from "./MermaidRenderer";
import { SpringBlock } from "./motionPrimitives";
import { PythonOutputView } from "./PythonOutputView";
import { getFilteredSlashItems, SlashMenuPopover } from "./SlashMenuPopover";

interface BlockCanvasProps {
  readonly documentState: AsyncState<KinetikDocument>;
  readonly variables: Record<string, VariableSummary>;
  readonly collaborators: readonly LanCollaboratorPresence[];
  readonly selfPeerId?: string;
  readonly executingBlockId: string | null;
  readonly installingPackage: string | null;
  readonly focusMode: boolean;
  readonly reportMode: boolean;
  readonly onFocusBlock: (blockId: string) => void;
  readonly onUpdateTitle: (title: string) => void;
  readonly onUpdateBlock: (blockId: string, updater: (prev: KinetikBlock) => KinetikBlock) => void;
  readonly onReplaceBlockWithSlash: (blockId: string, item: SlashMenuItem) => void;
  readonly onMoveBlock: (blockId: string, direction: -1 | 1) => void;
  readonly onDuplicateBlock: (blockId: string) => void;
  readonly onDeleteBlock: (blockId: string) => void;
  readonly onAddBlock: (kind: KinetikBlockType, headingLevel?: 1 | 2 | 3) => void;
  readonly onRunPythonBlock: (blockId: string, code: string) => void;
  readonly onInstallMissingPackage: (pkg: string) => void;
  readonly ghostSuggestions: Record<string, string>;
  readonly onOpenAiForBlock: (blockId: string) => void;
  readonly onRequestAiDebugFix: (
    code: string,
    errorText: string
  ) => Promise<AiDebugFixResult>;
  readonly onApplyAiFixedCode: (blockId: string, fixedCode: string) => void;
  readonly onAddComment: (blockId: string, text: string) => void;
  readonly onLoadWelcomeSample: () => void;
  readonly onClearDocument: () => void;
}

export function BlockCanvas({
  documentState,
  variables,
  collaborators,
  selfPeerId,
  executingBlockId,
  installingPackage,
  focusMode,
  reportMode,
  onFocusBlock,
  onUpdateTitle,
  onUpdateBlock,
  onReplaceBlockWithSlash,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
  onAddBlock,
  onRunPythonBlock,
  onInstallMissingPackage,
  ghostSuggestions,
  onOpenAiForBlock,
  onRequestAiDebugFix,
  onApplyAiFixedCode,
  onAddComment,
  onLoadWelcomeSample,
  onClearDocument,
}: BlockCanvasProps) {
  const [slashIndex, setSlashIndex] = useState(0);
  const [openCommentsBlockId, setOpenCommentsBlockId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState("");

  /* 1. État de chargement (Skeleton) */
  if (documentState.status === "loading" || documentState.status === "idle") {
    return (
      <main
        className="mx-auto w-full max-w-4xl flex-1 px-6 py-10"
        aria-busy="true"
        aria-label="Chargement du document"
      >
        <div className="space-y-6">
          <div className="h-10 w-2/3 animate-pulse rounded-xl bg-elevated" />
          <div className="h-5 w-1/2 animate-pulse rounded-lg bg-elevated" />
          <div className="h-28 w-full animate-pulse rounded-2xl bg-elevated" />
          <div className="h-44 w-full animate-pulse rounded-2xl bg-elevated" />
        </div>
      </main>
    );
  }

  /* 2. État d'erreur actionnable */
  if (documentState.status === "error") {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center px-6 py-16">
        <section
          role="alert"
          className="w-full rounded-2xl border border-status-err/50 bg-panel p-8 text-center shadow-lg"
        >
          <AlertTriangle
            className="mx-auto mb-3 h-10 w-10 text-status-err"
            aria-hidden="true"
          />
          <h1 className="text-lg font-semibold text-text-primary">
            {documentState.title}
          </h1>
          <p className="mt-2 text-sm text-text-secondary">{documentState.message}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={onLoadWelcomeSample}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-fg transition hover:opacity-90"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{documentState.actionLabel ?? "Recharger le document"}</span>
            </button>
          </div>
        </section>
      </main>
    );
  }

  const doc = documentState.data;
  const allComments: readonly BlockComment[] = doc.comments ?? [];

  const renderRichInline = (content: string) =>
    parseRichInlineTokens(content, variables).map((tok, i) => {
      switch (tok.kind) {
        case "bold":
          return (
            <strong key={i} className="font-semibold text-text-primary">
              {tok.text}
            </strong>
          );
        case "italic":
          return (
            <em key={i} className="italic text-text-secondary">
              {tok.text}
            </em>
          );
        case "code":
          return (
            <code
              key={i}
              className="mx-0.5 rounded bg-elevated px-1.5 py-0.5 font-mono text-[0.88em] text-accent"
            >
              {tok.text}
            </code>
          );
        case "math":
          return <LatexRenderer key={i} expression={tok.expression} />;
        case "variable":
          return (
            <span
              key={i}
              title={
                tok.isResolved
                  ? `Variable Python live : ${tok.varName}`
                  : `Exécutez une cellule Python définissant '${tok.varName}'`
              }
              className={`mx-1 inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${
                tok.isResolved
                  ? "bg-accent-soft text-accent ring-1 ring-accent/40"
                  : "bg-elevated text-text-muted ring-1 ring-border-subtle"
              }`}
            >
              {tok.isResolved ? tok.resolvedValue : tok.raw}
            </span>
          );
        default:
          return <span key={i}>{tok.text}</span>;
      }
    });

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8">
      <article aria-label={doc.title} className="space-y-6">
        {/* En-tête éditorial du document */}
        <header className="border-b border-border-subtle pb-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
            <span className="font-mono">
              .kntk v{doc.schemaVersion} • rev #{doc.revision} • {doc.blocks.length}{" "}
              bloc(s)
            </span>
            <div className="flex items-center gap-2">
              {doc.blocks.length > 0 && (
                <button
                  type="button"
                  onClick={onClearDocument}
                  className="rounded-lg border border-border-subtle bg-elevated px-2.5 py-1 text-xs text-text-secondary transition hover:border-accent hover:text-text-primary"
                >
                  Vider la page
                </button>
              )}
            </div>
          </div>

          <label htmlFor="document-title-input" className="sr-only">
            Titre du document
          </label>
          <input
            id="document-title-input"
            type="text"
            value={doc.title}
            onChange={(e) => onUpdateTitle(e.target.value)}
            className="w-full bg-transparent text-3xl font-bold tracking-tight text-text-primary focus:outline-none sm:text-4xl"
          />
          <p className="mt-2 text-sm text-text-secondary">{doc.subtitle}</p>
        </header>

        {/* 3. État Vide (Empty State actionnable) */}
        {doc.blocks.length === 0 ? (
          <SpringBlock
            ariaLabel="Document vide"
            className="rounded-2xl border border-dashed border-border-subtle bg-panel/70 p-10 text-center"
          >
            <FilePlus2
              className="mx-auto mb-3 h-10 w-10 text-accent"
              aria-hidden="true"
            />
            <h2 className="text-lg font-semibold text-text-primary">
              Nouveau Document Vivant Kinetik
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-text-secondary">
              Insérez un paragraphe (tapez <code>/</code> pour le menu Slash), une
              cellule Python, une équation LaTeX ou un schéma Mermaid.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onAddBlock("paragraph")}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-accent-fg transition hover:opacity-90"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>+ Paragraphe (/)</span>
              </button>
              <button
                type="button"
                onClick={() => onAddBlock("python")}
                className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-elevated px-4 py-2 text-sm font-medium text-text-primary transition hover:border-accent"
              >
                <Code2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>+ Cellule Python</span>
              </button>
              <button
                type="button"
                onClick={() => onAddBlock("latex")}
                className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-elevated px-4 py-2 text-sm font-medium text-text-primary transition hover:border-accent"
              >
                <Sigma className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>+ Équation LaTeX</span>
              </button>
              <button
                type="button"
                onClick={onLoadWelcomeSample}
                className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-panel px-4 py-2 text-sm text-text-secondary transition hover:border-accent hover:text-text-primary"
              >
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Charger la démo complète</span>
              </button>
            </div>
          </SpringBlock>
        ) : (
          /* 4. État Succès : Liste de blocs hybrides */
          <div className="space-y-4">
            {doc.blocks.map((block, blockIdx) => {
              const isRunning = executingBlockId === block.id;
              const peerCursors = collaborators.filter(
                (c) => c.activeBlockId === block.id && c.peerId !== selfPeerId
              );
              const blockComments = allComments.filter((c) => c.blockId === block.id);
              const commentsOpen = openCommentsBlockId === block.id;

              return (
                <div
                  key={block.id}
                  id={`kinetik-block-${block.id}`}
                  onFocusCapture={() => onFocusBlock(block.id)}
                >
                  <SpringBlock
                    ariaLabel={`Bloc ${block.type}`}
                    className={`group relative rounded-2xl border bg-panel p-5 transition ${
                      peerCursors.length > 0
                        ? "border-accent/70 shadow-md"
                        : "border-border-subtle"
                    } ${focusMode ? "kinetik-zen-dimmed" : ""} ${
                      isRunning ? "kinetik-executing-cell" : ""
                    }`}
                  >
                    {/* Curseurs colorés temps réel des pairs LAN (ex. Aubin) */}
                    {peerCursors.length > 0 && (
                      <div className="absolute -top-3 right-4 flex items-center gap-1.5">
                        {peerCursors.map((peer) => (
                          <span
                            key={peer.peerId}
                            style={{ backgroundColor: peer.color }}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-slate-950 shadow"
                          >
                            <span>● {peer.displayName}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Barre supérieure du bloc : Type + Réorganisation + Commentaires + Supprimer */}
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] tracking-wider text-text-muted uppercase">
                        {block.type === "python"
                          ? `🐍 Python [${block.executionCount ?? " "}]`
                          : block.type === "heading"
                            ? `Titre H${block.level}`
                            : block.type === "latex"
                              ? "∑ Équation LaTeX"
                              : block.type === "mermaid"
                                ? "◇ Diagramme Mermaid"
                                : block.type === "checklist"
                                  ? "☑ Checklist"
                                  : block.type === "table"
                                    ? "⊞ Tableau"
                                    : block.type === "quote"
                                      ? "❝ Citation"
                                      : block.type === "callout"
                                        ? "💡 Encadré"
                                        : block.type === "divider"
                                          ? "— Séparateur"
                                          : "Paragraphe vivant"}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={blockIdx === 0}
                          onClick={() => onMoveBlock(block.id, -1)}
                          aria-label="Monter ce bloc"
                          className="rounded-lg p-1 text-text-muted transition hover:bg-elevated hover:text-text-primary disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={blockIdx === doc.blocks.length - 1}
                          onClick={() => onMoveBlock(block.id, 1)}
                          aria-label="Descendre ce bloc"
                          className="rounded-lg p-1 text-text-muted transition hover:bg-elevated hover:text-text-primary disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAiForBlock(block.id)}
                          aria-label="Actions IA sur ce bloc (Ctrl+J)"
                          title="Actions IA sur ce bloc (Ctrl+J)"
                          className="rounded-lg p-1 text-accent transition hover:bg-accent-soft"
                        >
                          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateBlock(block.id)}
                          aria-label="Dupliquer ce bloc"
                          className="rounded-lg p-1 text-text-muted transition hover:bg-elevated hover:text-text-primary"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenCommentsBlockId(commentsOpen ? null : block.id)
                          }
                          aria-label="Commentaires sur ce bloc"
                          className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs transition ${
                            blockComments.length > 0 || commentsOpen
                              ? "bg-accent-soft text-accent"
                              : "text-text-muted hover:bg-elevated hover:text-text-primary"
                          }`}
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {blockComments.length > 0 && (
                            <span className="font-mono text-[10px]">
                              {blockComments.length}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBlock(block.id)}
                          aria-label="Supprimer ce bloc"
                          className="rounded-lg p-1 text-text-muted transition hover:bg-elevated hover:text-status-err"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* === RENDU PAR TYPE DE BLOC === */}

                    {/* 1. HEADING */}
                    {block.type === "heading" && (
                      <div>
                        <label htmlFor={`heading-${block.id}`} className="sr-only">
                          Texte du titre
                        </label>
                        <input
                          id={`heading-${block.id}`}
                          type="text"
                          value={block.content}
                          onChange={(e) =>
                            onUpdateBlock(block.id, (b) =>
                              b.type === "heading"
                                ? { ...b, content: e.target.value }
                                : b
                            )
                          }
                          className={`w-full bg-transparent font-bold text-text-primary focus:outline-none ${
                            block.level === 1
                              ? "text-2xl sm:text-3xl"
                              : block.level === 2
                                ? "text-xl sm:text-2xl"
                                : "text-lg"
                          }`}
                        />
                      </div>
                    )}

                    {/* 2. PARAGRAPH + MENU SLASH '/' */}
                    {block.type === "paragraph" && (() => {
                      const isSlashActive = block.content.trimStart().startsWith("/");
                      const slashFilter = isSlashActive ? block.content.trim() : "";
                      const slashItems = isSlashActive
                        ? getFilteredSlashItems(slashFilter)
                        : [];

                      return (
                        <div className="space-y-3">
                          {!isSlashActive && (
                            <p className="leading-relaxed text-text-primary">
                              {renderRichInline(block.content)}
                            </p>
                          )}

                          <div>
                            <label htmlFor={`para-${block.id}`} className="sr-only">
                              Texte Markdown du paragraphe (tapez / pour le menu Slash)
                            </label>
                            <textarea
                              id={`para-${block.id}`}
                              rows={isSlashActive ? 2 : 2}
                              value={block.content}
                              placeholder="Écrivez en Markdown (**gras**, $math$, {{var}}) ou tapez / pour insérer un bloc…"
                              onChange={(e) => {
                                setSlashIndex(0);
                                onUpdateBlock(block.id, (b) =>
                                  b.type === "paragraph"
                                    ? { ...b, content: e.target.value }
                                    : b
                                );
                              }}
                              onKeyDown={(e) => {
                                if (
                                  e.key === "Tab" &&
                                  !isSlashActive &&
                                  ghostSuggestions[block.id]
                                ) {
                                  e.preventDefault();
                                  const sug = ghostSuggestions[block.id]!;
                                  onUpdateBlock(block.id, (b) =>
                                    b.type === "paragraph"
                                      ? { ...b, content: b.content + sug }
                                      : b
                                  );
                                  return;
                                }
                                if (!isSlashActive || slashItems.length === 0) return;
                                if (e.key === "ArrowDown") {
                                  e.preventDefault();
                                  setSlashIndex((i) => (i + 1) % slashItems.length);
                                } else if (e.key === "ArrowUp") {
                                  e.preventDefault();
                                  setSlashIndex(
                                    (i) =>
                                      (i - 1 + slashItems.length) % slashItems.length
                                  );
                                } else if (e.key === "Enter" && !e.shiftKey) {
                                  e.preventDefault();
                                  const chosen =
                                    slashItems[slashIndex % slashItems.length];
                                  if (chosen) {
                                    onReplaceBlockWithSlash(block.id, chosen);
                                  }
                                } else if (e.key === "Escape") {
                                  e.preventDefault();
                                  onUpdateBlock(block.id, (b) =>
                                    b.type === "paragraph" ? { ...b, content: "" } : b
                                  );
                                }
                              }}
                              className="w-full resize-y rounded-xl border border-border-subtle bg-elevated/60 px-3 py-2 font-sans text-xs text-text-secondary focus:text-text-primary"
                            />

                            {ghostSuggestions[block.id] && !isSlashActive && (
                              <p className="mt-1 font-mono text-[11px] text-text-muted">
                                👻 Ghost Text (<kbd className="text-accent">Tab</kbd>) :{" "}
                                <span className="italic opacity-80">
                                  {ghostSuggestions[block.id]}
                                </span>
                              </p>
                            )}

                            {isSlashActive && (
                              <SlashMenuPopover
                                filterText={slashFilter}
                                activeIndex={slashIndex}
                                onSelect={(item) =>
                                  onReplaceBlockWithSlash(block.id, item)
                                }
                              />
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* 3. CALLOUT */}
                    {block.type === "callout" && (
                      <div className="flex gap-3 rounded-xl border border-accent/35 bg-accent-soft p-4">
                        <Info
                          className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <div className="w-full space-y-1.5">
                          <label htmlFor={`callout-t-${block.id}`} className="sr-only">
                            Titre de l&apos;encadré
                          </label>
                          <input
                            id={`callout-t-${block.id}`}
                            type="text"
                            value={block.title}
                            onChange={(e) =>
                              onUpdateBlock(block.id, (b) =>
                                b.type === "callout"
                                  ? { ...b, title: e.target.value }
                                  : b
                              )
                            }
                            className="w-full bg-transparent text-sm font-semibold text-text-primary focus:outline-none"
                          />
                          <div className="text-sm text-text-secondary">
                            {renderRichInline(block.content)}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 4. QUOTE */}
                    {block.type === "quote" && (
                      <blockquote className="border-l-4 border-accent pl-4 italic">
                        <label htmlFor={`quote-${block.id}`} className="sr-only">
                          Citation
                        </label>
                        <textarea
                          id={`quote-${block.id}`}
                          rows={2}
                          value={block.content}
                          onChange={(e) =>
                            onUpdateBlock(block.id, (b) =>
                              b.type === "quote"
                                ? { ...b, content: e.target.value }
                                : b
                            )
                          }
                          className="w-full resize-y bg-transparent font-serif text-lg text-text-primary focus:outline-none"
                        />
                        {block.author && (
                          <footer className="mt-1 text-xs not-italic text-text-muted">
                            — {block.author}
                          </footer>
                        )}
                      </blockquote>
                    )}

                    {/* 5. CHECKLIST */}
                    {block.type === "checklist" && (
                      <div className="space-y-2">
                        {block.items.map((item) => (
                          <div key={item.id} className="flex items-center gap-2.5">
                            <input
                              id={`chk-${item.id}`}
                              type="checkbox"
                              checked={item.checked}
                              onChange={() =>
                                onUpdateBlock(block.id, (b) =>
                                  b.type === "checklist"
                                    ? {
                                        ...b,
                                        items: b.items.map((it) =>
                                          it.id === item.id
                                            ? { ...it, checked: !it.checked }
                                            : it
                                        ),
                                      }
                                    : b
                                )
                              }
                              className="h-4 w-4 rounded accent-sky-400"
                            />
                            <label
                              htmlFor={`chk-${item.id}`}
                              className={`w-full text-sm ${
                                item.checked
                                  ? "line-through text-text-muted"
                                  : "text-text-primary"
                              }`}
                            >
                              {item.text}
                            </label>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBlock(block.id, (b) =>
                              b.type === "checklist"
                                ? {
                                    ...b,
                                    items: [
                                      ...b.items,
                                      {
                                        id: `chk-${Date.now()}`,
                                        text: "Nouvelle tâche",
                                        checked: false,
                                      },
                                    ],
                                  }
                                : b
                            )
                          }
                          className="inline-flex items-center gap-1 pt-1 text-xs text-accent hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ajouter une tâche</span>
                        </button>
                      </div>
                    )}

                    {/* 6. LATEX */}
                    {block.type === "latex" && (
                      <div className="space-y-2.5">
                        <LatexRenderer expression={block.expression} displayMode />
                        {block.caption && (
                          <p className="text-center text-xs text-text-muted">
                            {block.caption}
                          </p>
                        )}
                        <details className="text-xs text-text-muted">
                          <summary className="cursor-pointer hover:text-text-secondary">
                            Modifier l&apos;expression LaTeX
                          </summary>
                          <label htmlFor={`latex-${block.id}`} className="sr-only">
                            Code LaTeX
                          </label>
                          <input
                            id={`latex-${block.id}`}
                            type="text"
                            value={block.expression}
                            onChange={(e) =>
                              onUpdateBlock(block.id, (b) =>
                                b.type === "latex"
                                  ? { ...b, expression: e.target.value }
                                  : b
                              )
                            }
                            className="mt-2 w-full rounded-xl border border-border-subtle bg-elevated px-3 py-2 font-mono text-xs text-text-primary"
                          />
                        </details>
                      </div>
                    )}

                    {/* 7. MERMAID */}
                    {block.type === "mermaid" && (
                      <div className="space-y-2.5">
                        <MermaidRenderer diagram={block.diagram} />
                        {block.caption && (
                          <p className="text-center text-xs text-text-muted">
                            {block.caption}
                          </p>
                        )}
                        <details className="text-xs text-text-muted">
                          <summary className="cursor-pointer hover:text-text-secondary">
                            Modifier le code Mermaid
                          </summary>
                          <label htmlFor={`mermaid-${block.id}`} className="sr-only">
                            Source du diagramme Mermaid
                          </label>
                          <textarea
                            id={`mermaid-${block.id}`}
                            rows={4}
                            value={block.diagram}
                            onChange={(e) =>
                              onUpdateBlock(block.id, (b) =>
                                b.type === "mermaid"
                                  ? { ...b, diagram: e.target.value }
                                  : b
                              )
                            }
                            className="mt-2 w-full rounded-xl border border-border-subtle bg-elevated p-3 font-mono text-xs text-text-primary"
                          />
                        </details>
                      </div>
                    )}

                    {/* 8. TABLE */}
                    {block.type === "table" && (
                      <div className="space-y-2 overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-border-subtle bg-elevated">
                              {block.headers.map((h, hIdx) => (
                                <th key={hIdx} className="px-3 py-2 font-semibold">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className="border-b border-border-subtle/50"
                              >
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="px-2 py-1.5">
                                    <label
                                      htmlFor={`tbl-${block.id}-${rIdx}-${cIdx}`}
                                      className="sr-only"
                                    >
                                      Cellule {rIdx + 1}-{cIdx + 1}
                                    </label>
                                    <input
                                      id={`tbl-${block.id}-${rIdx}-${cIdx}`}
                                      type="text"
                                      value={cell}
                                      onChange={(e) =>
                                        onUpdateBlock(block.id, (b) => {
                                          if (b.type !== "table") return b;
                                          const nextRows = b.rows.map((r, ri) =>
                                            ri === rIdx
                                              ? r.map((c, ci) =>
                                                  ci === cIdx ? e.target.value : c
                                                )
                                              : r
                                          );
                                          return { ...b, rows: nextRows };
                                        })
                                      }
                                      className="w-full bg-transparent text-text-primary focus:outline-none"
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* 9. DIVIDER */}
                    {block.type === "divider" && (
                      <hr className="my-2 border-border-subtle" />
                    )}

                    {/* 10. PYTHON / JUPYTER */}
                    {block.type === "python" && (() => {
                      const codeHidden =
                        reportMode || Boolean(block.hideCodeInReport);
                      const lineCount = Math.max(1, block.code.split("\n").length);

                      return (
                        <div className="space-y-3">
                          {!codeHidden ? (
                            <div className="overflow-hidden rounded-xl border border-border-subtle bg-code">
                              <div className="flex items-center justify-between border-b border-border-subtle bg-elevated/60 px-3.5 py-2">
                                <span className="font-mono text-xs text-text-secondary">
                                  In [{block.executionCount ?? " "}] • Shift+Entrée
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateBlock(block.id, (b) =>
                                        b.type === "python"
                                          ? {
                                              ...b,
                                              hideCodeInReport: !b.hideCodeInReport,
                                            }
                                          : b
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-text-muted hover:bg-panel hover:text-text-primary"
                                    title="Masquer le code source et garder les graphiques/résultats"
                                  >
                                    <EyeOff className="h-3 w-3" aria-hidden="true" />
                                    <span>Masquer code</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isRunning}
                                    onClick={() =>
                                      onRunPythonBlock(block.id, block.code)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-50"
                                  >
                                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{isRunning ? "Exécution…" : "Exécuter"}</span>
                                  </button>
                                </div>
                              </div>

                              <div className="flex">
                                {/* Numéros de lignes */}
                                <div
                                  aria-hidden="true"
                                  className="border-r border-border-subtle/50 bg-elevated/30 px-2.5 py-3.5 text-right font-mono text-xs leading-relaxed text-text-muted select-none"
                                >
                                  {Array.from({ length: lineCount }).map((_, idx) => (
                                    <div key={idx}>{idx + 1}</div>
                                  ))}
                                </div>

                                <label htmlFor={`py-${block.id}`} className="sr-only">
                                  Code Python de la cellule
                                </label>
                                <textarea
                                  id={`py-${block.id}`}
                                  rows={Math.max(3, lineCount)}
                                  value={block.code}
                                  onChange={(e) =>
                                    onUpdateBlock(block.id, (b) =>
                                      b.type === "python"
                                        ? { ...b, code: e.target.value }
                                        : b
                                    )
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Tab" && ghostSuggestions[block.id]) {
                                      e.preventDefault();
                                      const sug = ghostSuggestions[block.id]!;
                                      onUpdateBlock(block.id, (b) =>
                                        b.type === "python"
                                          ? { ...b, code: b.code + sug }
                                          : b
                                      );
                                      return;
                                    }
                                    if (e.key === "Enter" && e.shiftKey) {
                                      e.preventDefault();
                                      onRunPythonBlock(block.id, block.code);
                                    }
                                  }}
                                  spellCheck={false}
                                  className="w-full resize-y bg-transparent p-3.5 font-mono text-sm leading-relaxed text-text-primary focus:outline-none"
                                />
                              </div>
                              {ghostSuggestions[block.id] && (
                                <div className="border-t border-border-subtle/50 bg-elevated/40 px-3.5 py-1.5 font-mono text-[11px] text-text-muted">
                                  👻 Ghost Text (<kbd className="text-accent">Tab</kbd>) :{" "}
                                  <span className="italic opacity-85">
                                    {ghostSuggestions[block.id]}
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center justify-between rounded-xl border border-dashed border-border-subtle bg-elevated/40 px-3.5 py-2 text-xs text-text-muted">
                              <span>Code source Python masqué (Mode Rapport Propre)</span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateBlock(block.id, (b) =>
                                    b.type === "python"
                                      ? { ...b, hideCodeInReport: false }
                                      : b
                                  )
                                }
                                className="inline-flex items-center gap-1 text-accent hover:underline"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Afficher le code</span>
                              </button>
                            </div>
                          )}

                          <PythonOutputView
                            code={block.code}
                            stdout={block.lastStdout}
                            result={block.lastResult}
                            error={block.lastError}
                            missingModule={block.missingModule}
                            figures={block.lastFigures}
                            table={block.lastTable}
                            durationMs={block.lastDurationMs}
                            installingPackage={installingPackage}
                            onInstallMissingPackage={onInstallMissingPackage}
                            onRequestAiDebugFix={onRequestAiDebugFix}
                            onApplyAiFixedCode={(fixed) =>
                              onApplyAiFixedCode(block.id, fixed)
                            }
                          />
                        </div>
                      );
                    })()}

                    {/* Tiroir de Commentaires Ancrés LAN (Phase 3) */}
                    {commentsOpen && (
                      <div className="mt-4 space-y-2.5 border-t border-border-subtle pt-3 text-xs">
                        <p className="font-semibold text-text-secondary">
                          Commentaires sur ce bloc ({blockComments.length})
                        </p>
                        {blockComments.map((cmt) => (
                          <div
                            key={cmt.id}
                            className="rounded-xl border border-border-subtle bg-elevated px-3 py-2"
                          >
                            <span
                              className="font-semibold"
                              style={{ color: cmt.authorColor }}
                            >
                              {cmt.author} :{" "}
                            </span>
                            <span className="text-text-primary">{cmt.text}</span>
                          </div>
                        ))}
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (commentDraft.trim()) {
                              onAddComment(block.id, commentDraft.trim());
                              setCommentDraft("");
                            }
                          }}
                          className="flex gap-1.5"
                        >
                          <label
                            htmlFor={`cmt-input-${block.id}`}
                            className="sr-only"
                          >
                            Ajouter un commentaire sur ce bloc
                          </label>
                          <input
                            id={`cmt-input-${block.id}`}
                            type="text"
                            value={commentDraft}
                            onChange={(e) => setCommentDraft(e.target.value)}
                            placeholder="Annoter ce bloc pour Aubin…"
                            className="w-full rounded-lg border border-border-subtle bg-elevated px-3 py-1.5 text-xs text-text-primary"
                          />
                          <button
                            type="submit"
                            aria-label="Publier le commentaire"
                            className="rounded-lg bg-accent px-3 py-1.5 text-accent-fg"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </form>
                      </div>
                    )}
                  </SpringBlock>
                </div>
              );
            })}
          </div>
        )}

        {/* Barre d'insertion rapide de blocs */}
        <footer className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => onAddBlock("paragraph")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <FileText className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>+ Paragraphe (/)</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBlock("heading", 2)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <Heading2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>+ Titre</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBlock("python")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <Code2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>+ Python</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBlock("latex")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <Sigma className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>+ LaTeX</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBlock("mermaid")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <GitBranch className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>+ Mermaid</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBlock("checklist")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <CheckSquare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>+ Checklist</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBlock("table")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <Table className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>+ Tableau</span>
          </button>
          <button
            type="button"
            onClick={() => onAddBlock("quote")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:border-accent hover:text-text-primary"
          >
            <Quote className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>+ Citation</span>
          </button>
        </footer>
      </article>
    </main>
  );
}
