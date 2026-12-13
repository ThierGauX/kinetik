import { libraries, completions } from "../services/pythonExamples";
import { useEffect, useRef, useState } from "react";
import type { PythonFigureOutput, PythonTableOutput } from "@kinetik/shared";

interface PythonCellBlockProps {
  readonly blockId: string;
  readonly cellNumber: number;
  readonly code: string;
  readonly executionCount?: number;
  readonly stdout?: string;
  readonly result?: string | null;
  readonly error?: string | null;
  readonly figures?: readonly PythonFigureOutput[];
  readonly table?: PythonTableOutput | null;
  readonly durationMs?: number;
  readonly isRunning: boolean;
  readonly readOnlyMode: boolean;
  readonly autoFocus?: boolean;
  readonly onChangeCode: (nextCode: string) => void;
  readonly onRun: () => void;
  readonly onDelete: () => void;
  readonly onInsertParagraphBelow: () => void;
}

export function PythonCellBlock({
  blockId,
  cellNumber,
  code,
  executionCount,
  stdout,
  result,
  error,
  figures = [],
  table,
  durationMs,
  isRunning,
  readOnlyMode,
  autoFocus = false,
  onChangeCode,
  onRun,
  onDelete,
  onInsertParagraphBelow,
}: PythonCellBlockProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [prefix, setPrefix] = useState("");
  const suggestions =
    prefix.length >= 2
      ? completions
          .filter((word) => word.startsWith(prefix) && word !== prefix)
          .slice(0, 5)
      : [];
  function complete(word: string) {
    const field = textareaRef.current;
    if (!field) return;
    const pos = field.selectionStart;
    const next = code.slice(0, pos - prefix.length) + word + code.slice(pos);
    onChangeCode(next);
    setPrefix("");
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(
        pos - prefix.length + word.length,
        pos - prefix.length + word.length,
      );
    });
  }
  function addExample(line: string, example: string) {
    const body = code.trim() ? code : example;
    const next = body.split("\n").some((s) => s.trim() === line)
      ? body
      : line + "\n" + body;
    onChangeCode(next);
    setPrefix("");
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(next.length, next.length);
    });
  }
  // Ajuste automatiquement la hauteur de la zone de code sans barre de scroll interne
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.max(56, el.scrollHeight)}px`;
  }, [code, readOnlyMode]);

  useEffect(() => {
    if (autoFocus) {
      textareaRef.current?.focus();
    }
  }, [autoFocus]);

  const lines = code.split("\n");
  const cellLabel = String(cellNumber).padStart(2, "0");
  const hasOutput =
    Boolean(stdout) ||
    Boolean(error) ||
    figures.length > 0 ||
    Boolean(table) ||
    (result !== undefined && result !== null);

  return (
    <section
      aria-label={`Cellule Python ${cellLabel}`}
      className="my-7 border border-rule-strong bg-paper kinetik-appear"
    >
      {/* Barre d'en-tête technique 1px (style ALGOSPACE : DSA PRACTICE / ACTIVE | STEP 03) */}
      <div className="flex flex-wrap gap-2 items-center justify-between border-b border-rule-strong bg-subtle px-4 py-2 font-mono text-[11px] tracking-[0.08em] uppercase">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`inline-block h-2.5 w-2.5 border border-rule-strong ${
              isRunning || executionCount ? "bg-volt" : "bg-paper"
            }`}
          />
          <span className="font-semibold text-ink">
            PYTHON / CELL {cellLabel}
          </span>
          {executionCount !== undefined && (
            <span className="text-ink-muted">• IN [{executionCount}]</span>
          )}
        </div>

        {!readOnlyMode && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onInsertParagraphBelow}
              className="hidden text-ink-muted transition hover:text-ink sm:inline"
              title="Ajouter un paragraphe de texte juste en dessous"
            >
              + TEXTE
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="text-ink-muted transition hover:text-danger"
              aria-label={`Supprimer la cellule Python ${cellLabel}`}
            >
              SUPPRIMER
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={onRun}
              className={`border border-rule-strong px-3 py-0.5 font-semibold text-ink transition ${
                isRunning
                  ? "bg-volt"
                  : "bg-paper hover:bg-volt active:translate-y-px"
              }`}
            >
              {isRunning ? "Calcul…" : "Exécuter →"}
            </button>
          </div>
        )}
      </div>

      {!readOnlyMode && (
        <div className="python-tools kinetik-no-print">
          <span>{code.trim() ? "Imports" : "Exemples"}</span>
          {libraries.map(([label, line, example]) => (
            <button
              key={line}
              title={line}
              onClick={() => addExample(line, example)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {/* Compartiment Code Python */}
      {!readOnlyMode ? (
        <div className="flex bg-paper">
          <div
            aria-hidden="true"
            className="border-r border-rule bg-subtle/60 px-3 py-3.5 text-right font-mono text-xs leading-[1.68] text-ink-muted select-none"
          >
            {lines.map((_, idx) => (
              <div key={idx}>{String(idx + 1).padStart(2, "0")}</div>
            ))}
          </div>

          <label htmlFor={`py-editor-${blockId}`} className="sr-only">
            Code Python de la cellule {cellLabel}
          </label>
          <textarea
            ref={textareaRef}
            id={`py-editor-${blockId}`}
            value={code}
            spellCheck={false}
            onChange={(e) => {
              const value = e.target.value;
              onChangeCode(value);
              const left = value.slice(0, e.target.selectionStart);
              setPrefix(
                left.match(
                  /(?:import [a-z.]*|[a-zA-Z_]+\.[a-zA-Z_]*|imp\w*)$/,
                )?.[0] ?? "",
              );
            }}
            onBlur={() => setPrefix("")}
            onClick={() => setPrefix("")}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Tab" && !e.shiftKey && suggestions[0]) {
                e.preventDefault();
                complete(suggestions[0]);
                return;
              }
              if (
                e.key.startsWith("Arrow") ||
                e.key === "Escape" ||
                e.key === "Home" ||
                e.key === "End"
              )
                setPrefix("");
              if (e.key === "Enter" && e.shiftKey) {
                e.preventDefault();
                if (!isRunning) onRun();
                return;
              }
              if (e.key === "Tab") {
                e.preventDefault();
                const el = e.currentTarget;
                const start = el.selectionStart;
                const end = el.selectionEnd;
                const updated = `${code.slice(0, start)}    ${code.slice(end)}`;
                onChangeCode(updated);
                window.requestAnimationFrame(() => {
                  el.selectionStart = start + 4;
                  el.selectionEnd = start + 4;
                });
                return;
              }
              if (e.key === "Backspace" && code.length === 0) {
                e.preventDefault();
                onDelete();
              }
            }}
            placeholder="# Écrivez votre code Python (Shift+Entrée pour exécuter)"
            className="kinetik-prose-input w-full resize-none overflow-hidden bg-transparent px-4 py-3.5 font-mono text-[13.5px] leading-[1.68] text-ink"
          />
        </div>
      ) : (
        <pre className="overflow-x-auto bg-paper px-5 py-3.5 font-mono text-[13px] leading-[1.68] text-ink">
          {code}
        </pre>
      )}

      {/* Compartiment Résultats / Trace (séparé par un filet 1px net) */}
      {!readOnlyMode && suggestions.length > 0 && (
        <div className="python-tools kinetik-no-print">
          <span>Tab ↹</span>
          {suggestions.map((word) => (
            <button
              key={word}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => complete(word)}
            >
              {word}
            </button>
          ))}
        </div>
      )}
      {hasOutput && (
        <div
          role="region"
          aria-label={`Sortie de la cellule ${cellLabel}`}
          className="border-t border-rule-strong bg-paper"
        >
          <div className="flex items-center justify-between border-b border-rule px-4 py-1.5 font-mono text-[10px] tracking-[0.1em] text-ink-muted uppercase">
            <span>OUT [{executionCount ?? cellLabel}]</span>
            {durationMs !== undefined && <span>{durationMs} MS</span>}
          </div>

          <div className="space-y-4 p-4">
            {stdout && (
              <pre className="overflow-x-auto font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink">
                {stdout}
              </pre>
            )}

            {/* Graphiques vectoriels SVG & Matplotlib */}
            {figures.map((fig, idx) => (
              <div key={idx} className="border border-rule bg-paper p-3">
                {fig.format === "svg" ? (
                  <div
                    className="w-full overflow-x-auto"
                    dangerouslySetInnerHTML={{ __html: fig.data }}
                  />
                ) : (
                  <img
                    src={`data:image/png;base64,${fig.data}`}
                    alt={fig.caption ?? "Figure Python"}
                    className="mx-auto max-h-96"
                  />
                )}
              </div>
            ))}

            {/* Tableau architectural 1px (style grille ALGOSPACE) */}
            {table && (
              <div className="overflow-x-auto border border-rule-strong">
                <table className="w-full border-collapse text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-rule-strong bg-subtle">
                      {table.columns.map((col) => (
                        <th
                          key={col}
                          scope="col"
                          className="border-r border-rule last:border-r-0 px-3 py-2 text-[11px] font-semibold tracking-wider text-ink uppercase"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.slice(0, 50).map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="border-b border-rule last:border-b-0"
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="border-r border-rule last:border-r-0 px-3 py-1.5 text-ink"
                          >
                            {cell === null ? "—" : String(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Valeur finale retournée */}
            {result && !table && !error && (
              <div className="flex items-center gap-2.5 font-mono text-xs text-ink">
                <span className="bg-volt px-1.5 py-0.5 font-semibold text-volt-ink">
                  RESULT
                </span>
                <span>{result}</span>
              </div>
            )}

            {/* Erreur d'exécution */}
            {error && (
              <pre
                role="alert"
                className="overflow-x-auto border-l-2 border-danger pl-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-danger"
              >
                {error}
              </pre>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
