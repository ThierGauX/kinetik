import { useEffect, useMemo, useRef, useState } from "react";
import {
  parseRichInlineTokens,
  type KinetikBlock,
  type KinetikDocument,
  type VariableSummary,
} from "@kinetik/shared";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  SunMoon,
  X,
} from "lucide-react";
import { LatexRenderer } from "./LatexRenderer";
import { MermaidRenderer } from "./MermaidRenderer";
import { preference } from "../services/preferences";
import { tr, useLanguage } from "../services/i18n";

interface PresentationSlidesModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly document: KinetikDocument;
  readonly variables: Record<string, VariableSummary>;
}

interface SlidePage {
  readonly title: string;
  readonly subtitle?: string;
  readonly isCover?: boolean;
  readonly blocks: readonly KinetikBlock[];
}

function isVisualBlock(blk: KinetikBlock): boolean {
  return (
    blk.type === "python" ||
    blk.type === "latex" ||
    blk.type === "mermaid" ||
    blk.type === "table" ||
    blk.type === "image" ||
    blk.type === "flashcard"
  );
}

function isHeavyVisual(blk: KinetikBlock): boolean {
  return (
    blk.type === "python" ||
    blk.type === "mermaid" ||
    blk.type === "table" ||
    blk.type === "image"
  );
}

function blockWeight(blk: KinetikBlock): number {
  switch (blk.type) {
    case "python":
      return blk.lastFigures?.length ? 5.2 : 4.2;
    case "mermaid":
    case "image":
      return 4.8;
    case "table":
      return Math.min(5.5, 2.5 + blk.rows.length * 0.45);
    case "latex":
      return 2.6;
    case "callout":
    case "quote":
      return Math.min(4.2, 2 + blk.content.length / 120);
    case "checklist":
      return Math.min(4.8, 1.4 + blk.items.length * 0.65);
    case "flashcard":
      return 3;
    case "heading":
      return 1.4;
    case "paragraph":
    case "listitem":
      return Math.min(4.5, Math.max(1.1, blk.content.length / 105));
    default:
      return 1.5;
  }
}

const SLIDE_BUDGET = 6.2;

export function PresentationSlidesModal({
  isOpen,
  onClose,
  document: doc,
  variables,
}: PresentationSlidesModalProps) {
  const [lang] = useLanguage();
  const rootRef = useRef<HTMLDivElement>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<"next" | "prev">("next");
  const [showGrid, setShowGrid] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);
  const [laserOn, setLaserOn] = useState(false);
  const [laserPos, setLaserPos] = useState({ x: -100, y: -100 });
  const [fontScale, setFontScale] = useState(1);
  const [surfaceMode, setSurfaceMode] = useState<"theme" | "cinema" | "light">("theme");

  const slides: readonly SlidePage[] = useMemo(() => {
    const pages: SlidePage[] = [];
    const docTitle = doc.title?.trim() || tr(lang, "Sans titre", "Untitled");
    pages.push({
      title: docTitle,
      subtitle: doc.subtitle?.trim() || undefined,
      isCover: true,
      blocks: [],
    });

    let currentTitle = docTitle;
    let currentBlocks: KinetikBlock[] = [];
    let currentWeight = 0;
    let hasHeavy = false;
    let partIndex = 1;

    const flushSlide = (isContinuation = false) => {
      if (currentBlocks.length === 0) return;
      pages.push({
        title:
          partIndex > 1 || isContinuation
            ? `${currentTitle} · ${partIndex}`
            : currentTitle,
        blocks: currentBlocks,
      });
      currentBlocks = [];
      currentWeight = 0;
      hasHeavy = false;
    };

    for (const blk of doc.blocks) {
      if (blk.type === "divider") {
        flushSlide(false);
        partIndex = 1;
        continue;
      }
      if (blk.type === "heading" && blk.level <= 2) {
        flushSlide(false);
        currentTitle = blk.content.trim() || docTitle;
        partIndex = 1;
        continue;
      }
      if (blk.type === "paragraph" && !blk.content.trim()) {
        continue;
      }

      const w = blockWeight(blk);
      const heavy = isHeavyVisual(blk);
      const wouldOverflow =
        currentBlocks.length > 0 &&
        (currentWeight + w > SLIDE_BUDGET ||
          (heavy && hasHeavy) ||
          (blk.type === "heading" && currentWeight > 3.5));

      if (wouldOverflow) {
        flushSlide(true);
        partIndex += 1;
      }

      currentBlocks.push(blk);
      currentWeight += w;
      if (heavy) hasHeavy = true;
    }
    flushSlide(partIndex > 1);
    if (pages.length === 1 && doc.blocks.length === 0) {
      pages.push({
        title: tr(lang, "Feuille vide", "Empty sheet"),
        blocks: [],
      });
    }
    return pages;
  }, [doc, lang]);

  useEffect(() => {
    if (!isOpen) return;
    setSlideIdx(0);
    setSlideDir("next");
    setShowGrid(false);
    setSeconds(0);
    setTimerRunning(true);
    setLaserOn(false);
  }, [isOpen, doc.id]);

  useEffect(() => {
    if (!isOpen || !timerRunning) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isOpen, timerRunning]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const goTo = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, nextIdx));
    if (clamped === slideIdx) return;
    setSlideDir(clamped > slideIdx ? "next" : "prev");
    setSlideIdx(clamped);
    setShowGrid(false);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void rootRef.current?.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showGrid) {
          setShowGrid(false);
        } else {
          if (document.fullscreenElement) void document.exitFullscreen?.();
          onClose();
        }
      } else if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        goTo(slideIdx + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goTo(slideIdx - 1);
      } else if (e.key.toLowerCase() === "g") {
        e.preventDefault();
        setShowGrid((v) => !v);
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        setLaserOn((v) => !v);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, slideIdx, slides.length, showGrid, onClose]);

  if (!isOpen) return null;

  const current = slides[Math.min(slideIdx, slides.length - 1)] ?? slides[0]!;
  const pct = ((slideIdx + 1) / Math.max(1, slides.length)) * 100;
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  const author = preference("name");

  const textBlocks = current.blocks.filter((b) => !isVisualBlock(b));
  const visualBlocks = current.blocks.filter(isVisualBlock);
  const useSplitLayout =
    !current.isCover && textBlocks.length > 0 && visualBlocks.length > 0;
  const isSingleStatement =
    !current.isCover &&
    current.blocks.length === 1 &&
    (current.blocks[0]?.type === "quote" || current.blocks[0]?.type === "latex");

  const renderInline = (text: string) =>
    parseRichInlineTokens(text, variables).map((tok, i) => {
      if (tok.kind === "math") {
        return <LatexRenderer key={i} expression={tok.expression} displayMode={false} />;
      }
      if (tok.kind === "variable") {
        return (
          <span key={i} className="present-var-chip">
            {tok.resolvedValue ?? tok.raw}
          </span>
        );
      }
      if (tok.kind === "bold") return <strong key={i}>{tok.text}</strong>;
      if (tok.kind === "italic") return <em key={i}>{tok.text}</em>;
      if (tok.kind === "bolditalic") return <strong key={i}><em>{tok.text}</em></strong>;
      if (tok.kind === "underline") return <u key={i}>{tok.text}</u>;
      if (tok.kind === "strike") return <s key={i}>{tok.text}</s>;
      if (tok.kind === "code") return <code key={i} className="present-inline-code">{tok.text}</code>;
      if (tok.kind === "highlight") return <mark key={i}>{tok.text}</mark>;
      if (tok.kind === "link") {
        return (
          <a key={i} href={tok.href} target="_blank" rel="noreferrer">
            {tok.text}
          </a>
        );
      }
      return <span key={i}>{tok.text}</span>;
    });

  const renderBlock = (blk: KinetikBlock) => {
    if (blk.type === "paragraph") {
      if (!blk.content.trim()) return null;
      return (
        <p key={blk.id} className="present-paragraph">
          {renderInline(blk.content)}
        </p>
      );
    }
    if (blk.type === "heading") {
      return (
        <h3 key={blk.id} className="present-subheading">
          {blk.content}
        </h3>
      );
    }
    if (blk.type === "listitem") {
      return (
        <div key={blk.id} className="present-bullet">
          <span className="present-bullet-dot">
            {blk.listKind === "todo" ? (blk.checked ? "✓" : "○") : "→"}
          </span>
          <span>{renderInline(blk.content)}</span>
        </div>
      );
    }
    if (blk.type === "callout") {
      return (
        <div key={blk.id} className="present-callout">
          {blk.title && <strong>{blk.title}</strong>}
          <div>{renderInline(blk.content)}</div>
        </div>
      );
    }
    if (blk.type === "quote") {
      return (
        <blockquote key={blk.id} className="present-quote">
          {renderInline(blk.content)}
        </blockquote>
      );
    }
    if (blk.type === "latex") {
      return (
        <div key={blk.id} className="present-math-box">
          <LatexRenderer expression={blk.expression} displayMode />
        </div>
      );
    }
    if (blk.type === "mermaid") {
      return (
        <div key={blk.id} className="present-card">
          <MermaidRenderer diagram={blk.diagram} />
        </div>
      );
    }
    if (blk.type === "python") {
      const hasOut =
        Boolean(blk.lastStdout) ||
        Boolean(blk.lastResult) ||
        Boolean(blk.lastFigures?.length);
      return (
        <div key={blk.id} className="present-python">
          <div className="present-python-head">
            <span>Python</span>
            {blk.executionCount != null && <span>In [{blk.executionCount}]</span>}
          </div>
          <pre>
            <code>{blk.code}</code>
          </pre>
          {hasOut && (
            <div className="present-python-out">
              {blk.lastStdout && <pre>{blk.lastStdout}</pre>}
              {blk.lastResult && <pre>{blk.lastResult}</pre>}
              {blk.lastFigures?.map((fig, i) =>
                fig.format === "svg" ? (
                  <div
                    key={i}
                    className="present-svg"
                    dangerouslySetInnerHTML={{ __html: fig.data }}
                  />
                ) : (
                  <img
                    key={i}
                    src={`data:image/png;base64,${fig.data}`}
                    alt={fig.caption || ""}
                  />
                ),
              )}
            </div>
          )}
        </div>
      );
    }
    if (blk.type === "table") {
      return (
        <div key={blk.id} className="present-table-wrap">
          <table className="present-table">
            <thead>
              <tr>
                {blk.headers.map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {blk.rows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (blk.type === "image" && blk.src) {
      return (
        <figure key={blk.id} className="present-figure">
          <img src={blk.src} alt={blk.caption || ""} />
          {blk.caption && <figcaption>{blk.caption}</figcaption>}
        </figure>
      );
    }
    if (blk.type === "checklist") {
      return (
        <ul key={blk.id} className="present-checklist">
          {blk.items.map((item) => (
            <li key={item.id} className={item.checked ? "is-done" : ""}>
              <span>{item.checked ? "✓" : "○"}</span>
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
      );
    }
    if (blk.type === "flashcard") {
      return (
        <div key={blk.id} className="present-flashcards">
          <div className="present-flashcard">
            <span className="present-fc-tag">Q / A</span>
            <strong>{blk.question}</strong>
            <span>{blk.answer}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div
      ref={rootRef}
      className={`present-overlay present-mode-${surfaceMode}${laserOn ? " has-laser" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={tr(lang, "Mode Présentation", "Presentation Mode")}
      onMouseMove={(e) => {
        if (laserOn) setLaserPos({ x: e.clientX, y: e.clientY });
      }}
    >
      <div className="present-progress" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>

      {laserOn && (
        <span
          className="present-laser-dot"
          aria-hidden="true"
          style={{ transform: `translate(${laserPos.x - 8}px, ${laserPos.y - 8}px)` }}
        />
      )}

      {/* Main 16:9 Cinema Stage */}
      <main
        className="present-stage"
        onClick={(e) => {
          if (showGrid) return;
          const target = e.target as HTMLElement;
          if (target.closest("button, a, pre, table, input")) return;
          const rect = e.currentTarget.getBoundingClientRect();
          if (e.clientX > rect.left + rect.width * 0.72) goTo(slideIdx + 1);
          else if (e.clientX < rect.left + rect.width * 0.28) goTo(slideIdx - 1);
        }}
      >
        {showGrid ? (
          <div className="present-grid">
            {slides.map((s, idx) => (
              <button
                key={idx}
                type="button"
                className={`present-grid-card${idx === slideIdx ? " is-current" : ""}`}
                onClick={() => goTo(idx)}
              >
                <div className="present-grid-thumb">
                  <span className="present-grid-num">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <strong>{s.title}</strong>
                </div>
                <small>
                  {s.isCover
                    ? tr(lang, "Couverture", "Cover")
                    : `${s.blocks.length} ${tr(lang, "bloc(s)", "block(s)")}`}
                </small>
              </button>
            ))}
          </div>
        ) : (
          <article
            key={slideIdx}
            style={{ "--present-scale": fontScale } as React.CSSProperties}
            className={`present-deck-slide is-${slideDir}${
              current.isCover
                ? " is-cover"
                : useSplitLayout
                  ? " is-split"
                  : isSingleStatement
                    ? " is-statement"
                    : ""
            }`}
          >
            <div className="present-slide-meta">
              <span>kinetik®</span>
              <span>
                {String(slideIdx + 1).padStart(2, "0")} /{" "}
                {String(slides.length).padStart(2, "0")}
              </span>
            </div>

            {current.isCover ? (
              <div className="present-cover-wrap">
                <span className="present-accent-bar" aria-hidden="true" />
                <h1 className="present-cover-title">{current.title}</h1>
                {current.subtitle && (
                  <p className="present-cover-sub">{current.subtitle}</p>
                )}
                <div className="present-cover-meta">
                  {author && <span>{author}</span>}
                  <span>
                    {slides.length} {tr(lang, "diapositives", "slides")}
                  </span>
                  <span>
                    {new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", {
                      dateStyle: "medium",
                    })}
                  </span>
                </div>
                {slides.length > 1 && (
                  <button
                    type="button"
                    className="present-start-btn"
                    onClick={() => goTo(1)}
                  >
                    {tr(lang, "Démarrer la présentation →", "Start presentation →")}
                  </button>
                )}
              </div>
            ) : (
              <>
                <header className="present-content-head">
                  <span className="present-accent-bar" aria-hidden="true" />
                  <h2 className="present-content-title">{current.title}</h2>
                </header>
                {useSplitLayout ? (
                  <div className="present-split-grid">
                    <div className="present-col-text">
                      {textBlocks.map(renderBlock)}
                    </div>
                    <div className="present-col-visual">
                      {visualBlocks.map(renderBlock)}
                    </div>
                  </div>
                ) : (
                  <div className="present-slide-body">
                    {current.blocks.map(renderBlock)}
                  </div>
                )}
              </>
            )}
          </article>
        )}
      </main>

      {/* Sleek Floating Glass Dock */}
      <footer className="present-dock-wrap">
        <div className="present-dock">
          <button
            type="button"
            className="present-dock-btn"
            disabled={slideIdx === 0}
            onClick={() => goTo(slideIdx - 1)}
            title={tr(lang, "Précédent (←)", "Previous (←)")}
          >
            <ChevronLeft size={16} />
          </button>

          <span className="present-dock-count">
            {String(slideIdx + 1).padStart(2, "0")} /{" "}
            {String(slides.length).padStart(2, "0")}
          </span>

          <button
            type="button"
            className="present-dock-btn is-accent"
            disabled={slideIdx >= slides.length - 1}
            onClick={() => goTo(slideIdx + 1)}
            title={tr(lang, "Suivant (→)", "Next (→)")}
          >
            <ChevronRight size={16} />
          </button>

          <span className="present-dock-sep" aria-hidden="true" />

          <button
            type="button"
            className={`present-dock-btn${laserOn ? " is-active" : ""}`}
            onClick={() => setLaserOn((v) => !v)}
            title={tr(lang, "Pointeur laser (L)", "Laser pointer (L)")}
          >
            <Crosshair size={14} />
          </button>

          <button
            type="button"
            className="present-dock-btn"
            onClick={() => setFontScale((s) => Math.max(0.8, +(s - 0.1).toFixed(2)))}
            title={tr(lang, "Réduire le texte", "Decrease text size")}
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="present-dock-btn"
            onClick={() => setFontScale((s) => Math.min(1.4, +(s + 0.1).toFixed(2)))}
            title={tr(lang, "Agrandir le texte", "Increase text size")}
          >
            <Plus size={14} />
          </button>

          <button
            type="button"
            className="present-dock-btn"
            onClick={() =>
              setSurfaceMode((m) =>
                m === "theme" ? "cinema" : m === "cinema" ? "light" : "theme",
              )
            }
            title={tr(
              lang,
              "Contraste projecteur (Thème / Cinéma / Clair)",
              "Projector contrast (Theme / Cinema / Light)",
            )}
          >
            <SunMoon size={14} />
          </button>

          <span className="present-dock-sep" aria-hidden="true" />

          <button
            type="button"
            className="present-dock-btn"
            onClick={() => setTimerRunning((v) => !v)}
            title={tr(lang, "Pause / Reprendre le chrono", "Pause / Resume timer")}
          >
            <Clock size={13} />
            <span className="present-dock-timer">
              {mm}:{ss}
            </span>
          </button>

          <button
            type="button"
            className={`present-dock-btn${showGrid ? " is-active" : ""}`}
            onClick={() => setShowGrid((v) => !v)}
            title={tr(lang, "Plan des slides (G)", "Slide grid (G)")}
          >
            <LayoutGrid size={14} />
          </button>

          <button
            type="button"
            className="present-dock-btn"
            onClick={toggleFullscreen}
            title={tr(lang, "Plein écran (F)", "Fullscreen (F)")}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          <button
            type="button"
            className="present-dock-btn"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen?.();
              onClose();
            }}
            title={tr(lang, "Quitter (Échap)", "Exit (Esc)")}
          >
            <X size={15} />
          </button>
        </div>
      </footer>
    </div>
  );
}
