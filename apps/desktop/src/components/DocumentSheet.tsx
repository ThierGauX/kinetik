import { useEffect, useMemo, useRef } from "react";
import {
  parseRichInlineTokens,
  type AsyncState,
  type EngineHealthStatus,
  type KinetikBlock,
  type KinetikDocument,
  type VariableSummary,
} from "@kinetik/shared";
import { PythonCellBlock } from "./PythonCellBlock";

interface DocumentSheetProps {
  readonly documentState: AsyncState<KinetikDocument>;
  readonly engineState: AsyncState<EngineHealthStatus>;
  readonly variables: Record<string, VariableSummary>;
  readonly activeBlockId: string | null;
  readonly executingBlockId: string | null;
  readonly readMode: boolean;
  readonly onFocusBlock: (blockId: string | null) => void;
  readonly onUpdateTitle: (title: string) => void;
  readonly onUpdateSubtitle: (subtitle: string) => void;
  readonly onChangeTextBlock: (
    blockId: string,
    nextContent: string,
    convertTo?: { type: "heading"; level: 1 | 2 } | { type: "python" }
  ) => void;
  readonly onSplitParagraphAtCursor: (
    blockId: string,
    beforeText: string,
    afterText: string
  ) => void;
  readonly onMergeWithPreviousBlock: (blockId: string) => void;
  readonly onFocusAdjacentBlock: (blockId: string, delta: -1 | 1) => void;
  readonly onInsertBlockAfter: (
    afterBlockId: string | null,
    kind: "paragraph" | "python" | "heading"
  ) => void;
  readonly onDeleteBlock: (blockId: string) => void;
  readonly onRunPythonBlock: (blockId: string, code: string) => void;
  readonly onRetryEngine: () => void;
  readonly onLoadStarterDocument: () => void;
}

interface InlineProseBlockProps {
  readonly block: Extract<KinetikBlock, { type: "paragraph" | "heading" }>;
  readonly isFocused: boolean;
  readonly readMode: boolean;
  readonly variables: Record<string, VariableSummary>;
  readonly onFocus: () => void;
  readonly onBlur: () => void;
  readonly onChange: (
    nextContent: string,
    convertTo?: { type: "heading"; level: 1 | 2 } | { type: "python" }
  ) => void;
  readonly onSplitAtCursor: (before: string, after: string) => void;
  readonly onMergePrevious: () => void;
  readonly onMoveFocus: (delta: -1 | 1) => void;
  readonly onInsertPythonBelow: () => void;
}

function InlineProseBlock({
  block,
  isFocused,
  readMode,
  variables,
  onFocus,
  onBlur,
  onChange,
  onSplitAtCursor,
  onMergePrevious,
  onMoveFocus,
  onInsertPythonBelow,
}: InlineProseBlockProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [block.content, isFocused, block.type]);

  useEffect(() => {
    if (isFocused && textareaRef.current) {
      const el = textareaRef.current;
      if (document.activeElement !== el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }
  }, [isFocused]);

  const typographyClass =
    block.type === "heading"
      ? block.level === 1
        ? "mt-8 mb-2 text-3xl font-extrabold tracking-[-0.035em] leading-[1.15] text-ink"
        : "mt-7 mb-1.5 text-2xl font-bold tracking-[-0.025em] leading-[1.2] text-ink"
      : "my-2.5 text-[16.5px] leading-[1.76] text-ink";

  /* Rendu typographique riche quand le bloc n'est pas en cours de frappe (ou en Mode Lecture) */
  if (readMode || (!isFocused && block.content.trim().length > 0)) {
    const tokens = parseRichInlineTokens(block.content, variables);
    const inner = tokens.map((tok, idx) => {
      if (tok.kind === "bold") {
        return (
          <strong key={idx} className="font-semibold text-ink">
            {tok.text}
          </strong>
        );
      }
      if (tok.kind === "italic") {
        return (
          <em key={idx} className="italic text-ink-secondary">
            {tok.text}
          </em>
        );
      }
      if (tok.kind === "code") {
        return (
          <code
            key={idx}
            className="border border-rule bg-subtle px-1.5 py-0.5 font-mono text-[0.86em] text-ink"
          >
            {tok.text}
          </code>
        );
      }
      if (tok.kind === "variable") {
        return (
          <span
            key={idx}
            title={
              tok.isResolved
                ? `Variable Python : ${tok.varName}`
                : `Exécutez une cellule Python définissant '${tok.varName}'`
            }
            className={
              tok.isResolved
                ? "mx-0.5 inline-block bg-volt px-1.5 py-0.2 font-mono text-[0.88em] font-semibold text-volt-ink"
                : "mx-0.5 inline-block border border-dashed border-rule-strong px-1.5 font-mono text-[0.85em] text-ink-muted"
            }
          >
            {tok.isResolved ? tok.resolvedValue : tok.raw}
          </span>
        );
      }
      return <span key={idx}>{"text" in tok ? tok.text : ""}</span>;
    });

    return (
      <div className="group relative">
        {!readMode && (
          <div className="kinetik-no-print absolute top-1 -left-14 hidden w-12 items-center justify-end gap-1 pr-2 font-mono text-[10px] text-ink-muted opacity-0 transition group-hover:opacity-100 sm:flex">
            <button
              type="button"
              onClick={onInsertPythonBelow}
              title="Insérer une cellule Python juste en dessous"
              className="border border-rule bg-subtle px-1 py-0.5 hover:border-rule-strong hover:bg-volt hover:text-ink"
            >
              +PY
            </button>
          </div>
        )}

        {block.type === "heading" ? (
          <h2
            tabIndex={readMode ? undefined : 0}
            onClick={() => {
              if (!readMode) onFocus();
            }}
            onFocus={() => {
              if (!readMode) onFocus();
            }}
            className={`${typographyClass} ${readMode ? "" : "cursor-text"}`}
          >
            {inner}
          </h2>
        ) : (
          <p
            tabIndex={readMode ? undefined : 0}
            onClick={() => {
              if (!readMode) onFocus();
            }}
            onFocus={() => {
              if (!readMode) onFocus();
            }}
            className={`${typographyClass} ${readMode ? "" : "cursor-text"}`}
          >
            {inner}
          </p>
        )}
      </div>
    );
  }

  if (readMode) {
    return null;
  }

  /* Édition directe sans aucune bordure ni boîte sur la feuille */
  return (
    <div className="group relative">
      <div className="kinetik-no-print absolute top-1.5 -left-14 hidden w-12 items-center justify-end pr-2 font-mono text-[10px] text-ink-muted sm:flex">
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            onInsertPythonBelow();
          }}
          title="Insérer une cellule Python en dessous"
          className="border border-rule bg-subtle px-1 py-0.5 hover:border-rule-strong hover:bg-volt hover:text-ink"
        >
          +PY
        </button>
      </div>

      <label htmlFor={`prose-${block.id}`} className="sr-only">
        {block.type === "heading" ? "Titre de section" : "Paragraphe du document"}
      </label>
      <textarea
        ref={textareaRef}
        id={`prose-${block.id}`}
        rows={1}
        value={block.content}
        onFocus={onFocus}
        onBlur={onBlur}
        placeholder={
          block.type === "heading"
            ? "Titre de section…"
            : "Écrivez votre texte… (# pour un titre, /py pour une cellule Python)"
        }
        onChange={(e) => {
          const val = e.target.value;
          // Raccourcis Markdown naturels en début de ligne
          if (block.type === "paragraph" && val.startsWith("## ")) {
            onChange(val.slice(3), { type: "heading", level: 2 });
            return;
          }
          if (block.type === "paragraph" && val.startsWith("# ")) {
            onChange(val.slice(2), { type: "heading", level: 1 });
            return;
          }
          if (
            block.type === "paragraph" &&
            (val.trim() === "/py" || val.trim() === "```python" || val.trim() === "```py")
          ) {
            onChange("", { type: "python" });
            return;
          }
          onChange(val);
        }}
        onKeyDown={(e) => {
          const el = e.currentTarget;
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            const pos = el.selectionStart;
            const before = block.content.slice(0, pos);
            const after = block.content.slice(el.selectionEnd);
            onSplitAtCursor(before, after);
            return;
          }
          if (
            e.key === "Backspace" &&
            el.selectionStart === 0 &&
            el.selectionEnd === 0
          ) {
            e.preventDefault();
            if (block.type === "heading") {
              // Rétrograde d'abord un titre en paragraphe normal
              onChange(block.content);
              onMergePrevious();
            } else {
              onMergePrevious();
            }
            return;
          }
          if (e.key === "ArrowUp" && el.selectionStart === 0) {
            e.preventDefault();
            onMoveFocus(-1);
            return;
          }
          if (
            e.key === "ArrowDown" &&
            el.selectionStart === block.content.length
          ) {
            e.preventDefault();
            onMoveFocus(1);
          }
        }}
        className={`kinetik-prose-input block w-full resize-none overflow-hidden border-0 bg-transparent p-0 placeholder:text-ink-muted/55 ${typographyClass}`}
      />
    </div>
  );
}

export function DocumentSheet({
  documentState,
  engineState,
  variables,
  activeBlockId,
  executingBlockId,
  readMode,
  onFocusBlock,
  onUpdateTitle,
  onUpdateSubtitle,
  onChangeTextBlock,
  onSplitParagraphAtCursor,
  onMergeWithPreviousBlock,
  onFocusAdjacentBlock,
  onInsertBlockAfter,
  onDeleteBlock,
  onRunPythonBlock,
  onRetryEngine,
  onLoadStarterDocument,
}: DocumentSheetProps) {
  const titleRef = useRef<HTMLTextAreaElement | null>(null);

  const doc =
    documentState.status === "success" ? documentState.data : undefined;

  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [doc?.title]);

  const stats = useMemo(() => {
    if (!doc) return { words: 0, cells: 0 };
    let words = 0;
    let cells = 0;
    for (const b of doc.blocks) {
      if (b.type === "python") {
        cells += 1;
      } else if ("content" in b) {
        const parts = b.content.trim().split(/\s+/).filter(Boolean);
        words += parts.length;
      }
    }
    return { words, cells };
  }, [doc]);

  /* 1. État de chargement (Skeleton architectural minimal) */
  if (documentState.status === "loading" || documentState.status === "idle") {
    return (
      <main
        aria-busy="true"
        className="mx-auto my-6 w-full max-w-[880px] border border-rule-strong bg-paper px-8 py-14 sm:px-16"
      >
        <div className="space-y-6">
          <div className="h-3 w-40 animate-pulse bg-subtle" />
          <div className="h-px w-full bg-rule-strong" />
          <div className="h-12 w-3/4 animate-pulse bg-subtle" />
          <div className="h-24 w-full animate-pulse bg-subtle" />
        </div>
      </main>
    );
  }

  /* 2. État d'erreur document actionnable */
  if (documentState.status === "error" || !doc) {
    return (
      <main className="mx-auto my-12 w-full max-w-[720px] border border-rule-strong bg-paper p-10">
        <div role="alert" className="space-y-4">
          <p className="font-mono text-xs tracking-wider text-danger uppercase">
            ERREUR DE CHARGEMENT
          </p>
          <h1 className="text-2xl font-bold text-ink">
            {documentState.status === "error"
              ? documentState.title
              : "Document indisponible"}
          </h1>
          <button
            type="button"
            onClick={onLoadStarterDocument}
            className="border border-rule-strong bg-volt px-4 py-2 font-mono text-xs font-semibold text-volt-ink uppercase"
          >
            RECHARGER LA FEUILLE →
          </button>
        </div>
      </main>
    );
  }

  let pythonCounter = 0;
  const lastBlockId = doc.blocks[doc.blocks.length - 1]?.id ?? null;

  return (
    <main className="mx-auto w-full max-w-[900px] px-3 pb-20 sm:px-6">
      <article
        aria-label={doc.title || "Document Kinetik"}
        className="min-h-[calc(100vh-7.5rem)] border border-rule-strong bg-paper px-7 py-10 sm:px-20 sm:py-16"
      >
        {/* Bandeau d'index technique (façon ALGOSPACE : 01 / DOCUMENT) */}
        <header className="mb-10">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 font-mono text-[11px] tracking-[0.1em] text-ink-muted uppercase">
            <span>01 / DOCUMENT</span>
            <span>
              {stats.words} MOTS &nbsp;/&nbsp;{" "}
              {String(stats.cells).padStart(2, "0")} CELLULE(S) PYTHON
            </span>
          </div>
          <div className="h-px w-full bg-rule-strong" />

          {/* Bandeau discret si le kernel Python n'est pas lancé */}
          {engineState.status === "error" && (
            <div
              role="alert"
              className="kinetik-no-print mt-4 flex flex-wrap items-center justify-between gap-2 border border-rule-strong bg-subtle px-4 py-2.5 font-mono text-xs"
            >
              <span className="text-ink">
                KERNEL PYTHON HORS-LIGNE — lancez{" "}
                <code className="bg-paper px-1.5 py-0.5 font-semibold">
                  npm run dev:engine
                </code>{" "}
                pour exécuter les cellules.
              </span>
              <button
                type="button"
                onClick={onRetryEngine}
                className="border border-rule-strong bg-volt px-2.5 py-1 text-[11px] font-semibold text-volt-ink uppercase"
              >
                RÉESSAYER →
              </button>
            </div>
          )}

          {/* Grand Titre Éditorial directement sur la feuille */}
          <div className="mt-9">
            <label htmlFor="doc-sheet-title" className="sr-only">
              Titre du document
            </label>
            {readMode ? (
              <h1 className="text-4xl leading-[1.04] font-extrabold tracking-[-0.04em] text-ink sm:text-5xl">
                {doc.title}
              </h1>
            ) : (
              <textarea
                ref={titleRef}
                id="doc-sheet-title"
                rows={1}
                value={doc.title}
                placeholder="Titre du document"
                onChange={(e) => onUpdateTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const first = doc.blocks[0];
                    if (first) {
                      onFocusBlock(first.id);
                    } else {
                      onInsertBlockAfter(null, "paragraph");
                    }
                  }
                }}
                className="kinetik-prose-input block w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-4xl leading-[1.04] font-extrabold tracking-[-0.04em] text-ink placeholder:text-ink-muted/40 sm:text-5xl"
              />
            )}

            {/* Sous-titre fin */}
            <label htmlFor="doc-sheet-subtitle" className="sr-only">
              Sous-titre du document
            </label>
            {readMode ? (
              doc.subtitle && (
                <p className="mt-3 text-base text-ink-muted">{doc.subtitle}</p>
              )
            ) : (
              <input
                id="doc-sheet-subtitle"
                type="text"
                value={doc.subtitle}
                placeholder="Sous-titre ou contexte…"
                onChange={(e) => onUpdateSubtitle(e.target.value)}
                className="kinetik-prose-input mt-3 block w-full border-0 bg-transparent p-0 text-base text-ink-muted placeholder:text-ink-muted/45"
              />
            )}
          </div>

          <div className="mt-7 h-px w-24 bg-rule-strong" />
        </header>

        {/* 3. État Vide (Feuille vierge actionnable) */}
        {doc.blocks.length === 0 ? (
          <section
            aria-label="Feuille vierge"
            className="my-12 border border-dashed border-rule-strong p-8"
          >
            <p className="font-mono text-[11px] tracking-[0.1em] text-ink-muted uppercase">
              FEUILLE VIERGE
            </p>
            <p className="mt-2 text-base text-ink-secondary">
              Commencez à rédiger votre document ou insérez directement une
              cellule Python exécutable.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 font-mono text-xs">
              <button
                type="button"
                onClick={() => onInsertBlockAfter(null, "paragraph")}
                className="border border-rule-strong bg-ink px-4 py-2.5 font-semibold text-paper uppercase transition hover:bg-volt hover:text-ink"
              >
                ÉCRIRE DU TEXTE →
              </button>
              <button
                type="button"
                onClick={() => onInsertBlockAfter(null, "python")}
                className="border border-rule-strong bg-paper px-4 py-2.5 font-semibold text-ink uppercase transition hover:bg-subtle"
              >
                + CELLULE PYTHON
              </button>
              <button
                type="button"
                onClick={onLoadStarterDocument}
                className="px-3 py-2.5 text-ink-muted underline-offset-4 hover:text-ink hover:underline"
              >
                CHARGER L&apos;EXEMPLE
              </button>
            </div>
          </section>
        ) : (
          /* 4. Corps continu du Document : Texte fluide + Cellules Python */
          <div>
            {doc.blocks.map((block) => {
              if (block.type === "python") {
                pythonCounter += 1;
                return (
                  <PythonCellBlock
                    key={block.id}
                    blockId={block.id}
                    cellNumber={pythonCounter}
                    code={block.code}
                    executionCount={block.executionCount}
                    stdout={block.lastStdout}
                    result={block.lastResult}
                    error={block.lastError}
                    figures={block.lastFigures}
                    table={block.lastTable}
                    durationMs={block.lastDurationMs}
                    isRunning={executingBlockId === block.id}
                    readOnlyMode={readMode}
                    autoFocus={activeBlockId === block.id}
                    onChangeCode={(nextCode) =>
                      onChangeTextBlock(block.id, nextCode)
                    }
                    onRun={() => onRunPythonBlock(block.id, block.code)}
                    onDelete={() => onDeleteBlock(block.id)}
                    onInsertParagraphBelow={() =>
                      onInsertBlockAfter(block.id, "paragraph")
                    }
                  />
                );
              }

              if (block.type === "paragraph" || block.type === "heading") {
                return (
                  <InlineProseBlock
                    key={block.id}
                    block={block}
                    isFocused={activeBlockId === block.id}
                    readMode={readMode}
                    variables={variables}
                    onFocus={() => onFocusBlock(block.id)}
                    onBlur={() => {
                      // Garde le rendu typographique propre dès qu'on sort du bloc
                      if (activeBlockId === block.id) {
                        onFocusBlock(null);
                      }
                    }}
                    onChange={(next, convertTo) =>
                      onChangeTextBlock(block.id, next, convertTo)
                    }
                    onSplitAtCursor={(before, after) =>
                      onSplitParagraphAtCursor(block.id, before, after)
                    }
                    onMergePrevious={() => onMergeWithPreviousBlock(block.id)}
                    onMoveFocus={(delta) =>
                      onFocusAdjacentBlock(block.id, delta)
                    }
                    onInsertPythonBelow={() =>
                      onInsertBlockAfter(block.id, "python")
                    }
                  />
                );
              }

              return null;
            })}

            {/* Zone blanche bas de feuille : cliquer ajoute/focalise naturellement la suite */}
            {!readMode && (
              <div
                onClick={() => {
                  const last = doc.blocks[doc.blocks.length - 1];
                  if (last && last.type === "paragraph" && last.content === "") {
                    onFocusBlock(last.id);
                  } else {
                    onInsertBlockAfter(lastBlockId, "paragraph");
                  }
                }}
                className="kinetik-no-print min-h-24 cursor-text"
                aria-hidden="true"
              />
            )}
          </div>
        )}

        {/* Pied de feuille architectural (style ALGOSPACE : filet 1px + actions sobres) */}
        {!readMode && (
          <footer className="kinetik-no-print mt-8 border-t border-rule pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] tracking-[0.08em] uppercase">
              <span className="text-ink-muted">// KINETIK DOCUMENT</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onInsertBlockAfter(lastBlockId, "paragraph")}
                  className="border border-rule-strong bg-paper px-3 py-1 font-medium text-ink transition hover:bg-subtle"
                >
                  + TEXTE
                </button>
                <button
                  type="button"
                  onClick={() => onInsertBlockAfter(lastBlockId, "heading")}
                  className="border border-rule-strong bg-paper px-3 py-1 font-medium text-ink transition hover:bg-subtle"
                >
                  + TITRE
                </button>
                <button
                  type="button"
                  onClick={() => onInsertBlockAfter(lastBlockId, "python")}
                  className="border border-rule-strong bg-paper px-3 py-1 font-semibold text-ink transition hover:bg-volt"
                >
                  + CELLULE PYTHON
                </button>
              </div>
            </div>
          </footer>
        )}
      </article>
    </main>
  );
}
