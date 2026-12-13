import { evaluateCellValue, colIndexToLetter } from "../services/cells";
import { CSVControls } from "./DataBlocks";
import { useMemo, useState } from "react";
import { tr, useLanguage } from "../services/i18n";

interface SpreadsheetBlockProps {
  name: string;
  readonly headers: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly readMode: boolean;
  readonly onChange: (
    nextHeaders: readonly string[],
    nextRows: readonly (readonly string[])[],
  ) => void;
  readonly onDelete: () => void;
}

export function SpreadsheetBlock({
  name,
  headers,
  rows,
  readMode,
  onChange,
  onDelete,
}: SpreadsheetBlockProps) {
  const [lang] = useLanguage();
  const [selectedCell, setSelectedCell] = useState<{
    row: number;
    col: number;
  } | null>(null);

  const computedRows = useMemo(
    () => rows.map((row) => row.map((cell) => evaluateCellValue(cell, rows))),
    [rows],
  );

  const updateHeader = (colIdx: number, val: string) => {
    const next = [...headers];
    next[colIdx] = val;
    onChange(next, rows);
  };

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    const nextRows = rows.map((r, rI) =>
      rI === rowIdx ? r.map((c, cI) => (cI === colIdx ? val : c)) : r,
    );
    onChange(headers, nextRows);
  };

  const addRow = () => {
    const emptyRow = headers.map(() => "");
    onChange(headers, [...rows, emptyRow]);
  };

  const removeLastRow = () => {
    if (rows.length <= 1) return;
    onChange(headers, rows.slice(0, -1));
  };

  const addColumn = () => {
    const nextHeaders = [...headers, `Col ${colIndexToLetter(headers.length)}`];
    const nextRows = rows.map((r) => [...r, ""]);
    onChange(nextHeaders, nextRows);
  };

  const removeLastColumn = () => {
    if (headers.length <= 1) return;
    onChange(
      headers.slice(0, -1),
      rows.map((r) => r.slice(0, -1)),
    );
  };

  const selectedRaw =
    selectedCell !== null
      ? (rows[selectedCell.row]?.[selectedCell.col] ?? "")
      : "";
  const selectedLabel =
    selectedCell !== null
      ? `${colIndexToLetter(selectedCell.col)}${selectedCell.row + 1}`
      : "—";

  return (
    <section
      aria-label={tr(lang, "Tableur Kinetik", "Kinetik Spreadsheet")}
      className="my-7 border border-rule-strong bg-paper kinetik-appear"
    >
      {/* Barre technique du tableur */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule-strong bg-subtle px-3.5 py-2 font-mono text-[11px] uppercase">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 border border-rule-strong bg-volt"
          />
          <span className="font-semibold text-ink">
            {tr(lang, "TABLEUR", "SPREADSHEET")} · {name}
          </span>
          {!readMode && (
            <span className="hidden text-ink-muted sm:inline">
              • =SUM(A1:A3), =AVG(...), =A1*1.2
            </span>
          )}
        </div>

        {!readMode && (
          <div className="kinetik-no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addRow}
              className="border border-rule bg-paper px-2 py-0.5 text-ink hover:border-rule-strong hover:bg-volt"
            >
              {tr(lang, "+ LIGNE", "+ ROW")}
            </button>
            <button
              type="button"
              onClick={removeLastRow}
              disabled={rows.length <= 1}
              className="border border-rule bg-paper px-2 py-0.5 text-ink-muted hover:border-rule-strong hover:text-ink disabled:opacity-40"
            >
              {tr(lang, "- LIGNE", "- ROW")}
            </button>
            <button
              type="button"
              onClick={addColumn}
              className="border border-rule bg-paper px-2 py-0.5 text-ink hover:border-rule-strong hover:bg-volt"
            >
              + COL
            </button>
            <button
              type="button"
              onClick={removeLastColumn}
              disabled={headers.length <= 1}
              className="border border-rule bg-paper px-2 py-0.5 text-ink-muted hover:border-rule-strong hover:text-ink disabled:opacity-40"
            >
              - COL
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="ml-1 text-ink-muted hover:text-danger"
            >
              {tr(lang, "SUPPRIMER", "DELETE")}
            </button>
          </div>
        )}
      </div>

      {!readMode && (
        <CSVControls
          headers={headers}
          rows={rows}
          name={name}
          onChange={(headers, rows) => {
            setSelectedCell(null);
            onChange(headers, rows);
          }}
        />
      )}
      {/* Barre de formule fx en mode édition */}
      {!readMode && (
        <div className="kinetik-no-print flex items-center gap-2 border-b border-rule bg-paper px-3.5 py-1.5 font-mono text-xs">
          <span className="w-10 shrink-0 font-semibold text-ink">
            {selectedLabel}
          </span>
          <span className="text-ink-muted italic">fx</span>
          {selectedCell && (
            <button
              title={tr(
                lang,
                "Copier la référence à coller dans le texte",
                "Copy reference to paste in text",
              )}
              onClick={() =>
                navigator.clipboard.writeText(
                  "{{" + name + "." + selectedLabel + "}}",
                )
              }
            >
              {tr(lang, "Copier", "Copy")} {"{{" + name + "." + selectedLabel + "}}"}
            </button>
          )}
          <input
            type="text"
            value={selectedRaw}
            disabled={selectedCell === null}
            placeholder={
              selectedCell === null
                ? tr(
                    lang,
                    "Cliquez une cellule pour éditer une valeur ou formule (=SUM(A1:A3))",
                    "Click a cell to edit a value or formula (=SUM(A1:A3))",
                  )
                : tr(
                    lang,
                    "Valeur ou formule (=SUM(A1:A3), =A1+B1)…",
                    "Value or formula (=SUM(A1:A3), =A1+B1)…",
                  )
            }
            onChange={(e) => {
              if (selectedCell) {
                updateCell(selectedCell.row, selectedCell.col, e.target.value);
              }
            }}
            className="w-full border-0 bg-transparent p-0 font-mono text-xs text-ink placeholder:text-ink-muted/60 focus:outline-none"
          />
        </div>
      )}

      {/* Grille */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            {!readMode && (
              <tr className="kinetik-no-print border-b border-rule bg-subtle font-mono text-[10px] text-ink-muted">
                <th className="w-9 border-r border-rule px-2 py-1 text-center">
                  #
                </th>
                {headers.map((_, cIdx) => (
                  <th
                    key={cIdx}
                    className="border-r border-rule px-3 py-1 text-center font-semibold last:border-r-0"
                  >
                    {colIndexToLetter(cIdx)}
                  </th>
                ))}
              </tr>
            )}
            <tr className="border-b border-rule-strong bg-subtle">
              {!readMode && (
                <th className="kinetik-no-print w-9 border-r border-rule px-2 py-2 text-center font-mono text-[10px] text-ink-muted">
                  T
                </th>
              )}
              {headers.map((header, cIdx) => (
                <th
                  key={cIdx}
                  className="border-r border-rule px-3 py-2 font-mono text-xs font-semibold text-ink last:border-r-0"
                >
                  {readMode ? (
                    header
                  ) : (
                    <input
                      type="text"
                      value={header}
                      onChange={(e) => updateHeader(cIdx, e.target.value)}
                      className="w-full border-0 bg-transparent p-0 font-mono text-xs font-semibold text-ink focus:outline-none"
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="border-b border-rule last:border-b-0 hover:bg-subtle/40"
              >
                {!readMode && (
                  <td className="kinetik-no-print border-r border-rule bg-subtle px-2 py-1.5 text-center font-mono text-[10px] text-ink-muted">
                    {rIdx + 1}
                  </td>
                )}
                {headers.map((_, cIdx) => {
                  const raw = row[cIdx] ?? "";
                  const computed = computedRows[rIdx]?.[cIdx] ?? raw;
                  const isSelected =
                    selectedCell?.row === rIdx && selectedCell?.col === cIdx;
                  const isFormula = raw.trim().startsWith("=");

                  return (
                    <td
                      key={cIdx}
                      onClick={() =>
                        !readMode && setSelectedCell({ row: rIdx, col: cIdx })
                      }
                      className={`border-r border-rule px-3 py-1.5 last:border-r-0 ${
                        isSelected
                          ? "bg-volt/35 ring-1 ring-inset ring-rule-strong"
                          : ""
                      }`}
                    >
                      {readMode ? (
                        <span
                          className={
                            isFormula
                              ? "font-mono font-semibold text-ink"
                              : "text-ink"
                          }
                        >
                          {computed}
                        </span>
                      ) : (
                        <input
                          type="text"
                          value={isSelected ? raw : computed}
                          onFocus={() =>
                            setSelectedCell({ row: rIdx, col: cIdx })
                          }
                          onChange={(e) =>
                            updateCell(rIdx, cIdx, e.target.value)
                          }
                          className={`w-full border-0 bg-transparent p-0 text-sm focus:outline-none ${
                            isFormula && !isSelected
                              ? "font-mono font-semibold text-ink"
                              : "text-ink"
                          }`}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
