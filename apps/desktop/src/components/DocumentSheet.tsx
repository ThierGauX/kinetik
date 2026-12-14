import { ScriptCell } from "./ScriptCell";
import { CellTools } from "./CellTools";
import { EquationPad } from "./EquationPad";
import { pageVariables } from "./Desk";
import { reducedMotion } from "../services/preferences";
import { tablesOf, resolveCells, hiddenBlocks } from "../services/cells";
import { PictureBlock, LinkedChart } from "./DataBlocks";
import { BoardBlock, CardBlock } from "./StudyBlocks";
import { Plus, Ellipsis } from "lucide-react";
import { labels, type PickerTarget } from "./BlockPicker";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  parseRichInlineTokens,
  sanitizeHref,
  type AsyncState,
  type BlockConversion,
  type KinetikBlock,
  type KinetikDocument,
  type VariableSummary,
} from "@kinetik/shared";
import { LatexRenderer } from "./LatexRenderer";
import { MermaidRenderer } from "./MermaidRenderer";
import { PythonCellBlock } from "./PythonCellBlock";
import { SpreadsheetBlock } from "./SpreadsheetBlock";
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
  readonly variables: Record<string, VariableSummary>;
  readonly activeBlockId: string | null;
  readonly executingBlockId: string | null;
  readonly readMode: boolean;
  readonly onStartWriting: (content: string) => void;
  readonly onFocusBlock: (blockId: string | null) => void;
  readonly onUpdateTitle: (title: string) => void;
  readonly onUpdateSubtitle: (subtitle: string) => void;
  readonly onChangeTextBlock: (
    blockId: string,
    nextContent: string,
    convertTo?: BlockConversion,
  ) => void;
  readonly onUpdateBlock: (blockId: string, updated: KinetikBlock) => void;
  readonly onToggleTodo: (blockId: string) => void;
  readonly onSplitParagraphAtCursor: (
    blockId: string,
    beforeText: string,
    afterText: string,
  ) => void;
  readonly onMergeWithPreviousBlock: (blockId: string) => void;
  readonly onFocusAdjacentBlock: (blockId: string, delta: -1 | 1) => void;
  readonly onInsertBlockAfter: (
    afterBlockId: string | null,
    kind:
      | "paragraph"
      | "python"
      | "heading"
      | "listitem"
      | "quote"
      | "divider"
      | "table",
  ) => void;
  readonly onMoveBlock: (id: string, targetId: string, before: boolean) => void;
  readonly onOpenPicker: (target: PickerTarget) => void;
  readonly onDeleteBlock: (blockId: string) => void;
  readonly onRunPythonBlock: (blockId: string, code: string) => void;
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
  variables: Record<string, VariableSummary>,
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
  onChange: (nextContent: string) => void,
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
  readonly onChange: (nextContent: string, convertTo?: BlockConversion) => void;
  readonly onToggleTodo?: () => void;
  readonly onSplitAtCursor: (before: string, after: string) => void;
  readonly onMergePrevious: () => void;
  readonly onMoveFocus: (delta: -1 | 1) => void;
}

function InlineProseBlock({
  block,
  listIndex,
  isFocused,
  readMode,
  variables,
  onFocus,
  onChange,
  onToggleTodo,
  onSplitAtCursor,
  onMergePrevious,
  onMoveFocus,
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
    [showSlashMenu, block.content],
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
    if (!readMode && isFocused && textareaRef.current) {
      const el = textareaRef.current;
      if (document.activeElement !== el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }
  }, [isFocused, readMode]);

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
      <div className="group relative">{wrapBlockContainer(renderedText)}</div>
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
      onChange(next),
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

              if (e.nativeEvent.isComposing) return;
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
                      filteredSlashItems.length,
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
                  wrapSelectionWithSyntax(
                    el,
                    block.content,
                    "**",
                    "**",
                    (next) => onChange(next),
                  );
                  return;
                }
                if (lower === "i") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "*", "*", (next) =>
                    onChange(next),
                  );
                  return;
                }
                if (lower === "u") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(
                    el,
                    block.content,
                    "__",
                    "__",
                    (next) => onChange(next),
                  );
                  return;
                }
                if (lower === "e") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "`", "`", (next) =>
                    onChange(next),
                  );
                  return;
                }
                if (lower === "m") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(el, block.content, "$", "$", (next) =>
                    onChange(next),
                  );
                  return;
                }
                if (e.shiftKey && lower === "x") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(
                    el,
                    block.content,
                    "~~",
                    "~~",
                    (next) => onChange(next),
                  );
                  return;
                }
                if (e.shiftKey && lower === "h") {
                  e.preventDefault();
                  wrapSelectionWithSyntax(
                    el,
                    block.content,
                    "==",
                    "==",
                    (next) => onChange(next),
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
        </>,
      )}
    </div>
  );
}

export function DocumentSheet({
  documentState,
  variables,
  activeBlockId,
  executingBlockId,
  readMode,
  onFocusBlock,
  onStartWriting,
  onUpdateTitle,
  onUpdateSubtitle,
  onChangeTextBlock,
  onUpdateBlock,
  onToggleTodo,
  onSplitParagraphAtCursor,
  onMergeWithPreviousBlock,
  onFocusAdjacentBlock,
  onInsertBlockAfter,
  onMoveBlock,
  onOpenPicker,
  onDeleteBlock,
  onRunPythonBlock,
  onLoadStarterDocument,
}: DocumentSheetProps) {
  const dragSource = useRef<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; before: boolean } | null>(
    null,
  );
  const [folds, setFolds] = useState<Record<string, boolean>>({});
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
        b.type === "heading" && b.content.trim().length > 0,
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

  const tables = tablesOf(doc.blocks);
  const displayBlocks = readMode
    ? doc.blocks.map((b) =>
        b.type === "heading"
          ? { ...b, folded: folds[doc.id + b.id] ?? b.folded }
          : b,
      )
    : doc.blocks;
  const hidden = hiddenBlocks(displayBlocks);
  let pythonCounter = 0;
  let numberListCounter = 0;
  const lastBlockId = doc.blocks[doc.blocks.length - 1]?.id ?? null;

  const renderBlock = (block: KinetikBlock) => {
    const update = (next: KinetikBlock) => onUpdateBlock(block.id, next);
    if (block.type === "image")
      return <PictureBlock block={block} readMode={readMode} update={update} />;
    if (block.type === "chart")
      return (
        <LinkedChart
          block={block}
          tables={tables}
          readMode={readMode}
          update={update}
        />
      );
    if (block.type === "kanban")
      return <BoardBlock block={block} readMode={readMode} update={update} />;
    if (block.type === "flashcard")
      return <CardBlock block={block} readMode={readMode} update={update} />;
    if (block.type === "sql" || block.type === "javascript")
      return (
        <ScriptCell
          block={block}
          readMode={readMode}
          update={update}
          busy={executingBlockId === block.id}
          run={() => onRunPythonBlock(block.id, block.code)}
        />
      );
    if (block.type === "python") {
      pythonCounter += 1;
      return (
        <>
          {!readMode && (
            <CellTools
              key={block.id}
              id={doc.id}
              block={block}
              update={update}
              run={() => onRunPythonBlock(block.id, block.code)}
              busy={executingBlockId === block.id}
            />
          )}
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
            onChangeCode={(nextCode) => onChangeTextBlock(block.id, nextCode)}
            onRun={() => onRunPythonBlock(block.id, block.code)}
            onDelete={() => onDeleteBlock(block.id)}
            onInsertParagraphBelow={() =>
              onInsertBlockAfter(block.id, "paragraph")
            }
          />
        </>
      );
    }

    if (block.type === "divider") {
      return (
        <div key={block.id} className="group relative my-7 flex items-center">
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
          {block.type === "heading" && (
            <button
              type="button"
              className="fold-section kinetik-no-print"
              aria-label={
                block.folded ? "Déplier la section" : "Replier la section"
              }
              aria-expanded={!block.folded}
              onClick={() => {
                if (readMode)
                  setFolds((prev) => ({
                    ...prev,
                    [doc.id + block.id]: !block.folded,
                  }));
                else {
                  onFocusBlock(block.id);
                  update({ ...block, folded: !block.folded });
                }
              }}
            >
              {block.folded ? "▸ Déplier" : "▾ Replier"}
            </button>
          )}
          <InlineProseBlock
            block={
              readMode || activeBlockId !== block.id
                ? { ...block, content: resolveCells(block.content, tables) }
                : block
            }
            listIndex={
              block.type === "listitem" && block.listKind === "number"
                ? numberListCounter
                : undefined
            }
            isFocused={activeBlockId === block.id}
            readMode={readMode}
            variables={variables}
            onFocus={() => onFocusBlock(block.id)}
            onChange={(next, convertTo) =>
              onChangeTextBlock(block.id, next, convertTo)
            }
            onToggleTodo={() => onToggleTodo(block.id)}
            onSplitAtCursor={(before, after) =>
              onSplitParagraphAtCursor(block.id, before, after)
            }
            onMergePrevious={() => onMergeWithPreviousBlock(block.id)}
            onMoveFocus={(delta) => onFocusAdjacentBlock(block.id, delta)}
          />
          {!readMode &&
            activeBlockId === block.id &&
            resolveCells(block.content, tables) !== block.content && (
              <p className="ref-preview">
                {resolveCells(block.content, tables)}
              </p>
            )}
          {block.type === "listitem" &&
            block.listKind === "todo" &&
            (readMode ? (
              <small>{block.due}</small>
            ) : (
              <label className="todo-date">
                Échéance{" "}
                <input
                  type="date"
                  value={block.due ?? ""}
                  onChange={(e) => update({ ...block, due: e.target.value })}
                />
              </label>
            ))}
        </div>
      );
    }

    if (block.type === "callout") {
      return (
        <aside
          key={block.id}
          className="my-5 border border-rule-strong bg-subtle p-5"
        >
          <div className="flex items-center justify-between gap-2">
            {readMode ? (
              <p className="font-mono text-[11px] font-semibold tracking-[0.08em] text-ink uppercase">
                {block.title}
              </p>
            ) : (
              <input
                type="text"
                value={block.title}
                onChange={(e) =>
                  onUpdateBlock(block.id, {
                    ...block,
                    title: e.target.value,
                  })
                }
                className="w-full border-0 bg-transparent p-0 font-mono text-[11px] font-semibold tracking-[0.08em] text-ink uppercase focus:outline-none"
              />
            )}
            {!readMode && (
              <button
                type="button"
                onClick={() => onDeleteBlock(block.id)}
                className="kinetik-no-print font-mono text-[10px] text-ink-muted hover:text-danger"
              >
                SUPPRIMER
              </button>
            )}
          </div>
          {readMode ? (
            <p className="mt-1.5 text-[15.5px] leading-[1.68] text-ink-secondary">
              {renderRichTokens(resolveCells(block.content, tables), variables)}
            </p>
          ) : (
            <textarea
              rows={2}
              value={block.content}
              onChange={(e) =>
                onUpdateBlock(block.id, {
                  ...block,
                  content: e.target.value,
                })
              }
              placeholder="Contenu de l'encadré…"
              className="mt-2 w-full resize-none border-0 bg-transparent p-0 text-[15.5px] leading-[1.68] text-ink-secondary focus:outline-none"
            />
          )}
        </aside>
      );
    }

    if (block.type === "latex") {
      return (
        <figure key={block.id} className="my-5 border border-rule bg-paper p-4">
          {!readMode && (
            <div className="kinetik-no-print mb-3 flex items-center justify-between gap-2 border-b border-rule pb-2">
              <input
                type="text"
                value={block.expression}
                onChange={(e) =>
                  onUpdateBlock(block.id, {
                    ...block,
                    expression: e.target.value,
                  })
                }
                placeholder="Expression LaTeX (ex: \int_0^1 x^2 dx)"
                className="w-full border-0 bg-transparent p-0 font-mono text-xs text-ink focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onDeleteBlock(block.id)}
                className="font-mono text-[10px] text-ink-muted hover:text-danger"
              >
                SUPPRIMER
              </button>
            </div>
          )}
          {!readMode && (
            <EquationPad
              change={(expression) =>
                onUpdateBlock(block.id, { ...block, expression })
              }
            />
          )}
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
        <figure key={block.id} className="my-5 border border-rule bg-paper p-4">
          {!readMode && (
            <div className="kinetik-no-print mb-3 border-b border-rule pb-2">
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-ink-muted uppercase">
                <span>DIAGRAMME MERMAID</span>
                <button
                  type="button"
                  onClick={() => onDeleteBlock(block.id)}
                  className="hover:text-danger"
                >
                  SUPPRIMER
                </button>
              </div>
              <textarea
                rows={3}
                value={block.diagram}
                onChange={(e) =>
                  onUpdateBlock(block.id, {
                    ...block,
                    diagram: e.target.value,
                  })
                }
                className="w-full resize-y border-0 bg-subtle p-2 font-mono text-xs text-ink focus:outline-none"
              />
            </div>
          )}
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
        <SpreadsheetBlock
          name={tables.find((t) => t.id === block.id)!.reference}
          key={block.id}
          headers={block.headers}
          rows={block.rows}
          readMode={readMode}
          onChange={(nextHeaders, nextRows) =>
            onUpdateBlock(block.id, {
              ...block,
              headers: nextHeaders,
              rows: nextRows,
            })
          }
          onDelete={() => onDeleteBlock(block.id)}
        />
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
                  item.checked
                    ? "bg-volt text-volt-ink"
                    : "bg-paper text-transparent"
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
  };
  return (
    <main className="mx-auto w-full max-w-[900px] px-3 pb-20 sm:px-6 print:max-w-none print:p-0">
      <article
        style={pageVariables(doc.pageStyle)}
        data-designed={!!doc.pageStyle}
        data-collection={doc.collection}
        aria-label={doc.title || "Document Kinetik"}
        className="min-h-[calc(100vh-7.5rem)] border border-rule-strong bg-paper px-7 py-10 sm:px-20 sm:py-16 print:min-h-0 print:border-0 print:p-0"
      >
        {/* Bandeau d'index technique (façon ALGOSPACE : 01 / DOCUMENT) */}
        {doc.pageStyle && (
          <div className="page-banner">
            <span>{doc.pageStyle.icon}</span>
          </div>
        )}
        <header className="mb-10">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 font-mono text-[11px] tracking-[0.1em] text-ink-muted uppercase">
            <span>01 / DOCUMENT</span>
            <span>
              {stats.words} MOTS &nbsp;/&nbsp;{" "}
              {String(stats.cells).padStart(2, "0")} CELLULE(S) PYTHON
            </span>
          </div>
          <div className="h-px w-full bg-rule-strong" />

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
            {!readMode && (
              <textarea
                data-empty-sheet
                aria-label="Commencer à écrire"
                className="kinetik-prose-input w-full resize-none mt-4"
                rows={1}
                placeholder="Écrivez ici…"
                onChange={(event) => {
                  if (event.target.value) onStartWriting(event.target.value);
                }}
              />
            )}
            <p className="mt-2 text-base text-ink-secondary">
              Commencez par du texte, un tableau, un schéma ou une cellule
              Python.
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
                onClick={() => onOpenPicker({ id: null, manage: false })}
                className="border border-rule-strong bg-paper px-4 py-2.5 font-semibold text-ink uppercase transition hover:bg-subtle"
              >
                + INSÉRER UN ÉLÉMENT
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
            {displayBlocks.map((block, blockIndex) => {
              if (block.type === "listitem" && block.listKind === "number") {
                numberListCounter += 1;
              } else {
                numberListCounter = 0;
              }

              const content = renderBlock(block);

              return (
                <div
                  key={block.id}
                  className={
                    hidden.has(block.id)
                      ? "element-row folded-row"
                      : "element-row"
                  }
                  data-element={block.id}
                  data-drop={
                    drop?.id === block.id
                      ? drop.before
                        ? "before"
                        : "after"
                      : undefined
                  }
                  onDragOver={(e) => {
                    if (!dragSource.current || readMode) return;
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const before = e.clientY < rect.top + rect.height / 2;
                    if (dragSource.current === block.id) setDrop(null);
                    else if (drop?.id !== block.id || drop.before !== before)
                      setDrop({ id: block.id, before });
                  }}
                  onDrop={(e) => {
                    const source = dragSource.current;
                    if (!source || readMode) return;
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const rows = Array.from(
                      e.currentTarget.parentElement!.querySelectorAll<HTMLElement>(
                        ".element-row",
                      ),
                    );
                    const positions = rows.map(
                      (row) => row.getBoundingClientRect().top,
                    );
                    if (!reducedMotion())
                      requestAnimationFrame(() => {
                        rows.forEach((row, i) => {
                          const delta =
                            positions[i]! - row.getBoundingClientRect().top;
                          if (delta)
                            row.animate(
                              [
                                { translate: "0 " + delta + "px" },
                                { translate: "0 0" },
                              ],
                              {
                                duration: 380,
                                easing: "cubic-bezier(.17,.95,.32,1.22)",
                              },
                            );
                        });
                      });
                    onMoveBlock(
                      source,
                      block.id,
                      e.clientY < rect.top + rect.height / 2,
                    );
                    dragSource.current = null;
                    setDrop(null);
                  }}
                  onKeyDownCapture={(e) => {
                    if (
                      !readMode &&
                      !e.nativeEvent.isComposing &&
                      (e.ctrlKey || e.metaKey) &&
                      !e.shiftKey &&
                      ["ArrowUp", "ArrowDown"].includes(e.key)
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                      onFocusAdjacentBlock(
                        block.id,
                        e.key === "ArrowUp" ? -1 : 1,
                      );
                      return;
                    }
                    if (
                      readMode ||
                      !e.altKey ||
                      !["ArrowUp", "ArrowDown"].includes(e.key)
                    )
                      return;
                    e.preventDefault();
                    e.stopPropagation();
                    const up = e.key === "ArrowUp";
                    const next = doc.blocks[blockIndex + (up ? -1 : 1)];
                    if (next) onMoveBlock(block.id, next.id, up);
                  }}
                >
                  {!readMode && (
                    <div className="element-controls kinetik-no-print">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        tabIndex={-1}
                        aria-label={"Ajouter après · " + labels[block.type]}
                        title="Ajouter un élément ici"
                        onClick={() =>
                          onOpenPicker({ id: block.id, manage: false })
                        }
                      >
                        <Plus size={16} />
                      </button>
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          dragSource.current = block.id;
                          const row = e.currentTarget.closest(".element-row");
                          if (row) e.dataTransfer.setDragImage(row, 30, 18);
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData(
                            "application/x-kinetik-block",
                            block.id,
                          );
                        }}
                        onDragEnd={() => {
                          dragSource.current = null;
                          setDrop(null);
                        }}
                        tabIndex={-1}
                        aria-label={"Options · " + labels[block.type]}
                        title="Glisser pour déplacer · Cliquer pour gérer"
                        onClick={() =>
                          onOpenPicker({ id: block.id, manage: true })
                        }
                      >
                        <Ellipsis size={17} />
                      </button>
                    </div>
                  )}
                  {content}
                </div>
              );
            })}

            {/* Zone blanche bas de feuille : cliquer ajoute/focalise naturellement la suite */}
            {!readMode && (
              <div
                onClick={() => {
                  const last = doc.blocks[doc.blocks.length - 1];
                  if (
                    last &&
                    last.type === "paragraph" &&
                    last.content === ""
                  ) {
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
              <div className="tools">
                <button
                  className="primary"
                  onClick={() => onOpenPicker({ id: null, manage: false })}
                >
                  + Ajouter un élément
                </button>
              </div>
            </div>
          </footer>
        )}
      </article>
    </main>
  );
}
