import { useEffect, useMemo, useState } from "react";
import {
  parseRichInlineTokens,
  type KinetikBlock,
  type KinetikDocument,
  type VariableSummary,
} from "@kinetik/shared";
import { ChevronLeft, ChevronRight, Presentation, X } from "lucide-react";
import { LatexRenderer } from "./LatexRenderer";
import { MermaidRenderer } from "./MermaidRenderer";

interface PresentationSlidesModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly document: KinetikDocument;
  readonly variables: Record<string, VariableSummary>;
}

interface SlidePage {
  readonly title: string;
  readonly blocks: readonly KinetikBlock[];
}

export function PresentationSlidesModal({
  isOpen,
  onClose,
  document: doc,
  variables,
}: PresentationSlidesModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);

  const slides: readonly SlidePage[] = useMemo(() => {
    const pages: SlidePage[] = [];
    let currentTitle = doc.title;
    let currentBlocks: KinetikBlock[] = [];

    for (const blk of doc.blocks) {
      if (blk.type === "heading" && blk.level <= 2) {
        if (currentBlocks.length > 0 || pages.length === 0) {
          pages.push({ title: currentTitle, blocks: currentBlocks });
        }
        currentTitle = blk.content;
        currentBlocks = [];
      } else {
        currentBlocks.push(blk);
      }
    }
    if (currentBlocks.length > 0 || pages.length === 0) {
      pages.push({ title: currentTitle, blocks: currentBlocks });
    }
    return pages;
  }, [doc]);

  useEffect(() => {
    if (!isOpen) return undefined;
    setSlideIdx(0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSlideIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose, slides.length]);

  if (!isOpen) return null;

  const activeSlide = slides[slideIdx] ?? { title: doc.title, blocks: [] };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode Présentation Diaporama Kinetik"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-surface p-6 sm:p-12"
    >
      {/* Barre haute discrète */}
      <header className="flex items-center justify-between text-xs text-text-muted">
        <span className="inline-flex items-center gap-2 font-semibold text-accent">
          <Presentation className="h-4 w-4" aria-hidden="true" />
          <span>{doc.title} — Mode Présentation</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-3 py-1.5 text-text-primary hover:border-accent"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Quitter (Esc)</span>
        </button>
      </header>

      {/* Corps de la diapositive 16:9 */}
      <div className="mx-auto my-auto w-full max-w-5xl space-y-6 rounded-3xl border border-border-subtle bg-panel p-8 shadow-2xl sm:p-14">
        <h1 className="text-3xl font-extrabold tracking-tight text-text-primary sm:text-5xl">
          {activeSlide.title}
        </h1>

        <div className="space-y-5 text-lg leading-relaxed text-text-primary">
          {activeSlide.blocks.map((blk) => {
            if (blk.type === "paragraph") {
              return (
                <p key={blk.id}>
                  {parseRichInlineTokens(blk.content, variables).map((t, i) =>
                    t.kind === "variable" ? (
                      <span
                        key={i}
                        className="mx-1 rounded-lg bg-accent-soft px-2.5 py-0.5 font-mono text-accent"
                      >
                        {t.isResolved ? t.resolvedValue : t.raw}
                      </span>
                    ) : t.kind === "bold" ? (
                      <strong key={i}>{t.text}</strong>
                    ) : t.kind === "math" ? (
                      <LatexRenderer key={i} expression={t.expression} />
                    ) : (
                      <span key={i}>{"text" in t ? t.text : ""}</span>
                    )
                  )}
                </p>
              );
            }
            if (blk.type === "callout") {
              return (
                <div
                  key={blk.id}
                  className="rounded-2xl border border-accent/40 bg-accent-soft p-5 text-base"
                >
                  <strong className="block text-accent">{blk.title}</strong>
                  <span>{blk.content}</span>
                </div>
              );
            }
            if (blk.type === "latex") {
              return (
                <LatexRenderer key={blk.id} expression={blk.expression} displayMode />
              );
            }
            if (blk.type === "mermaid") {
              return <MermaidRenderer key={blk.id} diagram={blk.diagram} />;
            }
            if (blk.type === "python") {
              return (
                <div key={blk.id} className="space-y-3">
                  {blk.lastFigures?.map((fig, idx) =>
                    fig.format === "svg" ? (
                      <div
                        key={idx}
                        className="rounded-2xl border border-border-subtle bg-elevated p-4"
                        dangerouslySetInnerHTML={{ __html: fig.data }}
                      />
                    ) : (
                      <img
                        key={idx}
                        src={`data:image/png;base64,${fig.data}`}
                        alt="Graphique Python"
                        className="mx-auto max-h-80 rounded-xl"
                      />
                    )
                  )}
                  {blk.lastResult && (
                    <div className="font-mono text-sm text-accent">
                      Résultat Python : {blk.lastResult}
                    </div>
                  )}
                </div>
              );
            }
            return null;
          })}
        </div>
      </div>

      {/* Contrôles bas de navigation */}
      <footer className="flex items-center justify-between">
        <button
          type="button"
          disabled={slideIdx === 0}
          onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-panel px-4 py-2 text-xs font-semibold text-text-primary disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>Précédente</span>
        </button>

        <span className="font-mono text-xs text-text-secondary">
          Slide {slideIdx + 1} / {slides.length}
        </span>

        <button
          type="button"
          disabled={slideIdx >= slides.length - 1}
          onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
          className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-fg disabled:opacity-30"
        >
          <span>Suivante</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </footer>
    </div>
  );
}
