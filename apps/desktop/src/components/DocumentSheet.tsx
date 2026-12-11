import { useEffect, useMemo, useRef, useState } from "react";
import {
  parseRichInlineTokens,
  sanitizeHref,
  type AsyncState,
  type BlockConversion,
  type EngineHealthStatus,
  type KinetikBlock,
  type KinetikDocument,
  type VariableSummary,
} from "@kinetik/shared";
import { LatexRenderer } from "./LatexRenderer";
import { MermaidRenderer } from "./MermaidRenderer";
import { PythonCellBlock } from "./PythonCellBlock";
import {
  getFilteredSlashItems,
  SlashMenuPopover,
  type SheetSlashItem,
} from "./SlashMenuPopover";

type ProseEditableBlock = Extract<
  KinetikBlock,
  { type: "paragraph" | "heading" | "listitem" | "quote" }
>;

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
    convertTo?: BlockConversion
  ) => void;
  readonly onToggleTodo: (blockId: string) => void;
  readonly onSplitParagraphAtCursor: (
    blockId: string,
    beforeText: string,
    afterText: string
  ) => void;
  readonly onMergeWithPreviousBlock: (blockId: string) => void;
  readonly onFocusAdjacentBlock: (blockId: string, delta: -1 | 1) => void;
  readonly onInsertBlockAfter: (
    afterBlockId: string | null,
    kind: "paragraph" | "python" | "heading" | "listitem" | "quote" | "divider"
  ) => void;
  readonly onDeleteBlock: (blockId: string) => void;
  readonly onRunPythonBlock: (blockId: string, code: string) => void;
  readonly onRetryEngine: () => void;
  readonly onLoadStarterDocument: () => void;
}

function getTypographyClass(block: ProseEditableBlock): string {
  if (block.type === "heading") {
    if (block.level === 1) {
      return "mt-8 mb-2 text-3xl font-extrabold tracking-[-0.035em] leading-[1.15] text-ink";
    }
    if (block.level === 2) {
      return "mt-7 mb-1.5 text-2xl font-bold tracking-[-0.025em] leading-[1.2] text-ink";
    }
    return "mt-6 mb-1 text-lg font-bold tracking-[-0.015em] leading-[1.3] text-ink";
  }
  if (block.type === "quote") {
    return "text-[16.5px] leading-[1.72] italic text-ink-secondary";
  }
  if (block.type === "listitem") {
    const checkedStyle =
      block.listKind === "todo" && block.checked
        ? "line-through text-ink-muted"
        : "text-ink";
    return `text-[16.5px] leading-[1.7] ${checkedStyle}`;
  }
  return "my-2.5 text-[16.5px] leading-[1.76] text-ink";
}

function renderRichTokens(
  content: string,
  variables: Record<string, VariableSummary>
) {
  const tokens = parseRichInlineTokens(content, variables);
  return tokens.map((tok, idx) => {
    if (tok.kind === "bolditalic") {
      return (
        <strong key={idx} className="font-semibold italic text-ink">
          {tok.text}
        </strong>
      );
    }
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
    if (tok.kind === "underline") {
      return (
        <span
          key={idx}
          className="underline decoration-rule-strong decoration-1 underline-offset-4"
        >
          {tok.text}
        </span>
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
    if (tok.kind === "strike") {
      return (
        <del key={idx} className="text-ink-muted line-through">
          {tok.text}
        </del>
      );
    }
    if (tok.kind === "highlight") {
      return (
        <mark key={idx} className="bg-volt px-1 py-0.5 text-volt-ink">
          {tok.text}
        </mark>
      );
    }
    if (tok.kind === "link") {
      return (
        <a
          key={idx}
          href={sanitizeHref(tok.href)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="underline decoration-rule-strong underline-offset-4 transition hover:bg-volt hover:text-volt-ink"
        >
          {tok.text}
        </a>
      );
    }
    if (tok.kind === "math") {
      return <LatexRenderer key={idx} expression={tok.expression} />;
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
              ? "mx-0.5 inline-block bg-volt px-1.5 py-0.5 font-mono text-[0.88em] font-semibold text-volt-ink"
              : "mx-0.5 inline-block border border-dashed border-rule-strong px-1.5 font-mono text-[0.85em] text-ink-muted"
          }
        >
          {tok.isResolved ? tok.resolvedValue : tok.raw}
        </span>
      );
    }
    return <span key={idx}>{tok.text}</span>;
  });
}

function wrapSelectionWithSyntax(
  el: HTMLTextAreaElement,
  content: string,
  prefix: string,
  suffix: string,
  onChange: (nextContent: string) => void
) {
  const start = el.selectionStart;
  const end = el.selectionEnd;
  const selected = content.slice(start, end);
  const next =
    content.slice(0, start) + prefix + selected + suffix + content.slice(end);
  onChange(next);
  requestAnimationFrame(() => {
    el.focus();
    if (start === end) {
      const caret = start + prefix.length;
      el.setSelectionRange(caret, caret);
    } else {
      el.setSelectionRange(start + prefix.length, end + prefix.length);
    }
  });
}

interface InlineProseBlockProps {
  readonly block: ProseEditableBlock;
  readonly listIndex?: number;
  readonly isFocused: boolean;
  readonly readMode: boolean;
  readonly variables: Record<string, VariableSummary>;
  readonly onFocus: () => void;
  readonly onBlur: () => void;
  readonly onChange: (nextContent: string, convertTo?: BlockConversion) => void;
  readonly onToggleTodo?: () => void;
  readonly onSplitAtCursor: (before: string, after: string) => void;
  readonly onMergePrevious: () => void;
  readonly onMoveFocus: (delta: -1 | 1) => void;
  readonly onInsertPythonBelow: () => void;
}

function InlineProseBlock({
  block,
  listIndex,
  isFocused,
  readMode,
  variables,
  onFocus,
  onBlur,
  onChange,
  onToggleTodo,
  onSplitAtCursor,
  onMergePrevious,
  onMoveFocus,
  onInsertPythonBelow,
}: InlineProseBlockProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashDismissed, setSlashDismissed] = useState(false);

  const showSlashMenu =
    isFocused &&
    !readMode &&
    !slashDismissed &&
    block.content.startsWith("/") &&
    !block.content.includes(" ") &&
    !block.content.includes("\n");

  const filteredSlashItems = useMemo(
    () => (showSlashMenu ? getFilteredSlashItems(block.content) : []),
    [showSlashMenu, block.content]
  );

  useEffect(() => {
    setSlashIndex(0);
    if (!block.content.startsWith("/")) {
      setSlashDismissed(false);
    }
  }, [block.content]);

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

  const typographyClass = getTypographyClass(block);

  const applySlashItem = (item: SheetSlashItem) => {
    setSlashDismissed(false);
    setSlashIndex(0);
    onChange("", item.conversion);
  };

  const renderListPrefix = () => {
    if (block.type !== "listitem") return null;
    if (block.listKind === "bullet") {
      return (
        <span
          aria-hidden="true"
          className="mt-[0.58em] h-1.5 w-1.5 shrink-0 bg-ink"
        />
      );
    }
    if (block.listKind === "number") {
      return (
        <span
          aria-hidden="true"
          className="w-5 shrink-0 pt-[0.12em] font-mono text-sm font-semibold text-ink-muted"
        >
          {listIndex ?? 1}.
        </span>
      );
    }
    const checked = Boolean(block.checked);
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={checked ? "Marquer comme à faire" : "Marquer comme fait"}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onToggleTodo}
        className={`mt-[0.3em] flex h-4 w-4 shrink-0 items-center justify-center border border-rule-strong font-mono text-[10px] font-bold transition ${
          checked
            ? "bg-volt text-volt-ink"
            : "bg-paper text-transparent hover:bg-subtle"
        }`}
      >
        ✓
      </button>
    );
  };

  const wrapBlockContainer = (child: React.ReactNode) => {
    if (block.type === "quote") {
      return (
        <blockquote className="my-4 border-l-2 border-rule-strong pl-5">
          {child}
        </blockquote>
      );
    }
    if (block.type === "listitem") {
      return (
        <div className="my-1.5 flex items-start gap-3">
          {renderListPrefix()}
          <div className="min-w-0 flex-1">{child}</div>
        </div>
      );
    }
    return child;
  };

  /* Rendu typographique riche quand le bloc n'est pas en cours de frappe (ou en Mode Lecture) */
  if (readMode || (!isFocused && block.content.trim().length > 0)) {
    const inner = renderRichTokens(block.content, variables);
    const interactiveProps = readMode
      ? {}
      : {
          tabIndex: 0,
          onClick: () => onFocus(),
          onFocus: () => onFocus(),
        };

    const renderedText =
      block.type === "heading" ? (
        block.level === 1 ? (
          <h1
            {...interactiveProps}
            className={`${typographyClass} ${readMode ? "" : "cursor-text"}`}
          >
            {inner}
          </h1>
        ) : block.level === 2 ? (
          <h2
            {...interactiveProps}
            className={`${typographyClass} ${readMode ? "" : "cursor-text"}`}
          >
            {inner}
          </h2>
        ) : (
          <h3
            {...interactiveProps}
            className={`${typographyClass} ${readMode ? "" : "cursor-text"}`}
          >
            {inner}
          </h3>
        )
      ) : (
        <p
          {...interactiveProps}
          className={`${typographyClass} ${readMode ? "" : "cursor-text"}`}
        >
          {inner}
        </p>
      );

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
        {wrapBlockContainer(renderedText)}
      </div>
    );
  }

  if (readMode) {
    return null;
  }

  const placeholderText =
    block.type === "heading"
      ? "Titre de section…"
      : block.type === "quote"
        ? "Citation…"
        : block.type === "listitem"
          ? "Élément de liste…"
          : "Écrivez votre texte… (# titre, - liste, > citation, / menu)";

  const applyWrap = (prefix: string, suffix = prefix) => {
    const el = textareaRef.current;
    if (!el) return;
    wrapSelectionWithSyntax(el, block.content, prefix, suffix, (next) =>
      onChange(next)
    );
  };

  /* Édition directe sans aucune bordure ni boîte sur la feuille */
  return (
    <div className="group relative">
      {/* Barre de mise en forme éditoriale contextuelle */}
      <div
        role="toolbar"
        aria-label="Mise en forme du texte"
        className="kinetik-no-print mb-1.5 inline-flex flex-wrap items-center gap-0.5 border border-rule-strong bg-paper px-1.5 py-1 font-mono text-[11px] shadow-[2px_2px_0_0_#111111]"
      >
        <button
          type="button"
          title="Gras (Ctrl+B)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyWrap("**");
          }}
          className="px-1.5 py-0.5 font-sans font-bold text-ink transition hover:bg-volt"
        >
          G
        </button>
        <button
          type="button"
          title="Italique (Ctrl+I)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyWrap("*");
          }}
          className="px-1.5 py-0.5 font-serif italic text-ink transition hover:bg-volt"
        >
          I
        </button>
        <button
          type="button"
          title="Souligné (Ctrl+U)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyWrap("__");
          }}
          className="px-1.5 py-0.5 underline text-ink transition hover:bg-volt"
        >
          S
        </button>
        <button
          type="button"
          title="Barré (Ctrl+Shift+X)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyWrap("~~");
          }}
          className="px-1.5 py-0.5 line-through text-ink transition hover:bg-volt"
        >
          B
        </button>
        <button
          type="button"
          title="Surligner (Ctrl+Shift+H)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyWrap("==");
          }}
          className="bg-volt px-1.5 py-0.5 font-semibold text-volt-ink transition hover:opacity-80"
        >
          ==
        </button>
        <button
          type="button"
          title="Code inline (Ctrl+E)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyWrap("`");
          }}
          className="px-1.5 py-0.5 text-ink transition hover:bg-volt"
        >
          {"</>"}
        </button>
        <button
          type="button"
          title="Formule Math LaTeX (Ctrl+M)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyWrap("$");
          }}
          className="px-1.5 py-0.5 text-ink transition hover:bg-volt"
        >
          ∑
        </button>
        <button
          type="button"
          title="Lien (Ctrl+K)"
          onMouseDown={(e) => {
            e.preventDefault();
            applyWrap("[", "](https://)");
          }}
          className="px-1.5 py-0.5 text-ink transition hover:bg-volt"
        >
          Lien
        </button>

        <span aria-hidden="true" className="mx-1 h-3.5 w-px bg-rule" />

        <button
          type="button"
          title="Paragraphe"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange(block.content, { type: "paragraph" });
          }}
          className={`px-1.5 py-0.5 transition ${
            block.type === "paragraph"
              ? "bg-ink text-paper"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          P
        </button>
        <button
          type="button"
          title="Titre 1"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange(block.content, { type: "heading", level: 1 });
          }}
          className={`px-1.5 py-0.5 transition ${
            block.type === "heading" && block.level === 1
              ? "bg-ink text-paper"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          H1
        </button>
        <button
          type="button"
          title="Titre 2"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange(block.content, { type: "heading", level: 2 });
          }}
          className={`px-1.5 py-0.5 transition ${
            block.type === "heading" && block.level === 2
              ? "bg-ink text-paper"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          H2
        </button>
        <button
          type="button"
          title="Titre 3"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange(block.content, { type: "heading", level: 3 });
          }}
          className={`px-1.5 py-0.5 transition ${
            block.type === "heading" && block.level === 3
              ? "bg-ink text-paper"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          H3
        </button>
        <button
          type="button"
          title="Liste à puces"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange(block.content, { type: "listitem", listKind: "bullet" });
          }}
          className={`px-1.5 py-0.5 transition ${
            block.type === "listitem" && block.listKind === "bullet"
              ? "bg-ink text-paper"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          •
        </button>
        <button
          type="button"
          title="Liste numérotée"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange(block.content, { type: "listitem", listKind: "number" });
          }}
          className={`px-1.5 py-0.5 transition ${
            block.type === "listitem" && block.listKind === "number"
              ? "bg-ink text-paper"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          1.
        </button>
        <button
          type="button"
          title="Case à cocher"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange(block.content, { type: "listitem", listKind: "todo" });
          }}
          className={`px-1.5 py-0.5 transition ${
            block.type === "listitem" && block.listKind === "todo"
              ? "bg-ink text-paper"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          ☑
        </button>
        <button
          type="button"
          title="Citation"
          onMouseDown={(e) => {
            e.preventDefault();
            onChange(block.content, { type: "quote" });
          }}
          className={`px-1.5 py-0.5 transition ${
            block.type === "quote"
              ? "bg-ink text-paper"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          ❝
        </button>
      </div>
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

      {wrapBlockContainer(
        <>
          <label htmlFor={`prose-${block.id}`} className="sr-only">
            {block.type === "heading"
              ? "Titre de section"
              : block.type === "quote"
                ? "Citation"
                : block.type === "listitem"
                  ? "Élément de liste"
                  : "Paragraphe du document"}
          </label>
          <textarea
            ref={textareaRef}
            id={`prose-${block.id}`}
            rows={1}
            value={block.content}
            onFocus={onFocus}
            onBlur={onBlur}
            placeholder={placeholderText}
            onChange={(e) => {
              const val = e.target.value;
              setSlashDismissed(false);

              if (block.type === "paragraph") {
                if (val.startsWith("### ")) {
                  onChange(val.slice(4), { type: "heading", level: 3 });
                  return;
                }
                if (val.startsWith("## ")) {
                  onChange(val.slice(3), { type: "heading", level: 2 });
                  return;
                }
                if (val.startsWith("# ")) {
                  onChange(val.slice(2), { type: "heading", level: 1 });
                  return;
                }
                if (val.startsWith("- ") || val.startsWith("* ")) {
                  onChange(val.slice(2), {
                    type: "listitem",
                    listKind: "bullet",
                  });
                  return;
                }
                if (val.startsWith("1. ")) {
                  onChange(val.slice(3), {
                    type: "listitem",
                    listKind: "number",
                  });
                  return;
                }
                if (val.startsWith("[] ") || val.startsWith("[ ] ")) {
                  const offset = val.startsWith("[ ] ") ? 4 : 3;
                  onChange(val.slice(offset), {
                    type: "listitem",
                    listKind: "todo",
                  });
                  return;
                }
                if (val.startsWith("> ")) {
                  onChange(val.slice(2), { type: "quote" });
                  return;
                }
                if (val.trim() === "---") {
                  onChange("", { type: "divider" });
                  return;
                }
                if (
                  val.trim() === "/py" ||
                  val.trim() === "```python" ||
                  val.trim() === "```py"
                ) {
                  onChange("", { type: "python" });
                  return;
                }
              }

              onChange(val);
            }}
            onKeyDown={(e) => {
              const el = e.currentTarget;

              if (showSlashMenu) {
                if (e.key === "Escape") {
                  e.preventDefault();
                  setSlashDismissed(true);
                  return;
                }
                if (e.key === "ArrowDown" && filteredSlashItems.length > 0) {
                  e.preventDefault();
                  setSlashIndex((i) => (i + 1) % filteredSlashItems.length);
                  return;
                }
                if (e.key === "ArrowUp" && filteredSlashItems.length > 0) {
                  e.preventDefault();
                  setSlashIndex(
                    (i) =>
                      (i - 1 + filteredSlashItems.length) %
                      filteredSlashItems.length
                  );
                  return;
                }
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  filteredSlashItems.length > 0
                ) {
                  e.preventDefault();
                  const chosen =
                    filteredSlashItems[slashIndex % filteredSlashItems.length];
                  if (chosen) {
                    applySlashItem(chosen);
                  }
                  return;
                }
              }

              // Raccourcis de mise en forme inline (Cmd/Ctrl + B/I/U/E/K/M/Shift+X/Shift+H)
              if (e.metaKey || e.ctrlKey) {
                const lower = e.key.toLowerCase();
                if (lower === "b") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "**", "**", (next) =>
                    onChange(next)
                  );
                  return;
                }
                if (lower === "i") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "*", "*", (next) =>
                    onChange(next)
                  );
                  return;
                }
                if (lower === "u") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "__", "__", (next) =>
                    onChange(next)
                  );
                  return;
                }
                if (lower === "e") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "`", "`", (next) =>
                    onChange(next)
                  );
                  return;
                }
                if (lower === "k") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(
                    el,
                    block.content,
                    "[",
                    "](https://)",
                    (next) => onChange(next)
                  );
                  return;
                }
                if (lower === "m") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "$", "$", (next) =>
                    onChange(next)
                  );
                  return;
                }
                if (e.shiftKey && lower === "x") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "~~", "~~", (next) =>
                    onChange(next)
                  );
                  return;
                }
                if (e.shiftKey && lower === "h") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "==", "==", (next) =>
                    onChange(next)
                  );
                  return;
                }
              }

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
                onMergePrevious();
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
          {showSlashMenu && (
            <SlashMenuPopover
              filterText={block.content}
              activeIndex={slashIndex}
              onSelect={applySlashItem}
            />
          )}
        </>
      )}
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
  onToggleTodo,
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

  const headings = useMemo(() => {
    if (!doc) return [];
    return doc.blocks.filter(
      (b): b is Extract<KinetikBlock, { type: "heading" }> =>
        b.type === "heading" && b.content.trim().length > 0
    );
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
  let numberListCounter = 0;
  const lastBlockId = doc.blocks[doc.blocks.length - 1]?.id ?? null;

  return (
    <main className="mx-auto w-full max-w-[900px] px-3 pb-20 sm:px-6 print:max-w-none print:p-0">
      <article
        aria-label={doc.title || "Document Kinetik"}
        className="min-h-[calc(100vh-7.5rem)] border border-rule-strong bg-paper px-7 py-10 sm:px-20 sm:py-16 print:min-h-0 print:border-0 print:p-0"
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
                className="kinetik-prose-input mt-3 block w-full border-0 bg-transparent p-0 text-base text-ink-muted placeholder:text-ink-muted/45"
              />
            )}
          </div>

          <div className="mt-7 h-px w-24 bg-rule-strong" />

          {/* Sommaire rapide si le document contient au moins 2 titres */}
          {headings.length >= 2 && (
            <nav
              aria-label="Sommaire du document"
              className="kinetik-no-print mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-y border-rule py-2.5 font-mono text-[11px] text-ink-muted"
            >
              <span className="font-semibold text-ink uppercase">SOMMAIRE</span>
              {headings.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    document
                      .getElementById(`block-${h.id}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                  className="truncate max-w-[220px] text-left transition hover:text-ink hover:underline underline-offset-4"
                >
                  {h.level === 1 ? "" : h.level === 2 ? "· " : "·· "}
                  {h.content}
                </button>
              ))}
            </nav>
          )}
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
              if (block.type === "listitem" && block.listKind === "number") {
                numberListCounter += 1;
              } else {
                numberListCounter = 0;
              }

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

              if (block.type === "divider") {
                return (
                  <div
                    key={block.id}
                    className="group relative my-7 flex items-center"
                  >
                    <hr className="w-full border-0 border-t border-rule" />
                    {!readMode && (
                      <button
                        type="button"
                        onClick={() => onDeleteBlock(block.id)}
                        title="Supprimer le séparateur"
                        className="kinetik-no-print absolute right-0 border border-rule bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink-muted opacity-0 transition group-hover:opacity-100 hover:border-rule-strong hover:text-danger"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              }

              if (
                block.type === "paragraph" ||
                block.type === "heading" ||
                block.type === "listitem" ||
                block.type === "quote"
              ) {
                return (
                  <div key={block.id} id={`block-${block.id}`}>
                    <InlineProseBlock
                      block={block}
                      listIndex={
                        block.type === "listitem" && block.listKind === "number"
                          ? numberListCounter
                          : undefined
                      }
                      isFocused={activeBlockId === block.id}
                      readMode={readMode}
                      variables={variables}
                      onFocus={() => onFocusBlock(block.id)}
                      onBlur={() => {
                        if (activeBlockId === block.id) {
                          onFocusBlock(null);
                        }
                      }}
                      onChange={(next, convertTo) =>
                        onChangeTextBlock(block.id, next, convertTo)
                      }
                      onToggleTodo={() => onToggleTodo(block.id)}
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
                  </div>
                );
              }

              if (block.type === "callout") {
                return (
                  <aside
                    key={block.id}
                    className="my-5 border border-rule-strong bg-subtle p-5"
                  >
                    <p className="font-mono text-[11px] font-semibold tracking-[0.08em] text-ink uppercase">
                      {block.title}
                    </p>
                    <p className="mt-1.5 text-[15.5px] leading-[1.68] text-ink-secondary">
                      {renderRichTokens(block.content, variables)}
                    </p>
                  </aside>
                );
              }

              if (block.type === "latex") {
                return (
                  <figure key={block.id} className="my-5">
                    <LatexRenderer expression={block.expression} displayMode />
                    {block.caption && (
                      <figcaption className="mt-1.5 font-mono text-[11px] text-ink-muted">
                        {block.caption}
                      </figcaption>
                    )}
                  </figure>
                );
              }

              if (block.type === "mermaid") {
                return (
                  <figure key={block.id} className="my-5">
                    <MermaidRenderer diagram={block.diagram} />
                    {block.caption && (
                      <figcaption className="mt-1.5 font-mono text-[11px] text-ink-muted">
                        {block.caption}
                      </figcaption>
                    )}
                  </figure>
                );
              }

              if (block.type === "table") {
                return (
                  <div
                    key={block.id}
                    className="my-5 overflow-x-auto border border-rule-strong"
                  >
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-rule-strong bg-subtle font-mono text-[11px] uppercase">
                        <tr>
                          {block.headers.map((h, i) => (
                            <th key={i} className="px-3.5 py-2 font-semibold text-ink">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-rule last:border-b-0">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3.5 py-2 text-ink-secondary">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }

              if (block.type === "checklist") {
                return (
                  <ul key={block.id} className="my-4 space-y-1.5">
                    {block.items.map((item) => (
                      <li key={item.id} className="flex items-start gap-2.5 text-[16px]">
                        <span
                          aria-hidden="true"
                          className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center border border-rule-strong font-mono text-[10px] font-bold ${
                            item.checked ? "bg-volt text-volt-ink" : "bg-paper text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                        <span
                          className={
                            item.checked ? "text-ink-muted line-through" : "text-ink"
                          }
                        >
                          {renderRichTokens(item.text, variables)}
                        </span>
                      </li>
                    ))}
                  </ul>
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
              <div className="flex flex-wrap items-center gap-2">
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
                  onClick={() => onInsertBlockAfter(lastBlockId, "listitem")}
                  className="border border-rule-strong bg-paper px-3 py-1 font-medium text-ink transition hover:bg-subtle"
                >
                  + LISTE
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
