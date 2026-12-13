import { useMemo, useState } from "react";

interface SpreadsheetBlockProps {
  readonly headers: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly readMode: boolean;
  readonly onChange: (
    nextHeaders: readonly string[],
    nextRows: readonly (readonly string[])[]
  ) => void;
  readonly onDelete: () => void;
}

function colIndexToLetter(index: number): string {
  let n = index;
  let label = "";
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

function parseCellRef(ref: string): { row: number; col: number } | null {
  const match = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!match) return null;
  const letters = match[1]!.toUpperCase();
  const rowNum = parseInt(match[2]!, 10) - 1;
  if (rowNum < 0) return null;

  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return { row: rowNum, col: col - 1 };
}

function evaluateArithmeticExpression(expr: string): number {
  const tokens = expr.match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
  if (!tokens) return NaN;
  let pos = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < tokens.length && (tokens[pos] === "+" || tokens[pos] === "-")) {
      const op = tokens[pos++];
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (pos < tokens.length && (tokens[pos] === "*" || tokens[pos] === "/")) {
      const op = tokens[pos++];
      const rhs = parseFactor();
      val = op === "*" ? val * rhs : rhs === 0 ? NaN : val / rhs;
    }
    return val;
  };

  const parseFactor = (): number => {
    const tok = tokens[pos];
    if (tok === "(") {
      pos += 1;
      const val = parseExpr();
      if (tokens[pos] === ")") pos += 1;
      return val;
    }
    if (tok === "-") {
      pos += 1;
      return -parseFactor();
    }
    pos += 1;
    return Number(tok);
  };

  const result = parseExpr();
  return pos === tokens.length ? result : NaN;
}

function evaluateCellValue(
  raw: string,
  rows: readonly (readonly string[])[],
  visited = new Set<string>()
): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("=")) return raw;

  const getNumAt = (r: number, c: number): number => {
    const key = `${r}:${c}`;
    if (visited.has(key)) return NaN;
    const cellRaw = rows[r]?.[c] ?? "";
    if (!cellRaw.trim()) return 0;
    const nextVisited = new Set(visited);
    nextVisited.add(key);
    const evaluated = evaluateCellValue(cellRaw, rows, nextVisited);
    const num = Number(evaluated.replace(",", "."));
    return Number.isFinite(num) ? num : NaN;
  };

  const body = trimmed.slice(1).trim();

  // Fonctions de plage : SUM(A1:A5), AVG/MOYENNE(A1:B3), MIN, MAX, COUNT
  const fnMatch =
    /^(SUM|SOMME|AVG|AVERAGE|MOYENNE|MIN|MAX|COUNT|NB)\(([^)]+)\)$/i.exec(body);
  if (fnMatch) {
    const fn = fnMatch[1]!.toUpperCase();
    const arg = fnMatch[2]!.trim();
    const values: number[] = [];

    if (arg.includes(":")) {
      const [startStr, endStr] = arg.split(":");
      const start = parseCellRef(startStr ?? "");
      const end = parseCellRef(endStr ?? "");
      if (!start || !end) return "#REF!";
      const rMin = Math.min(start.row, end.row);
      const rMax = Math.max(start.row, end.row);
      const cMin = Math.min(start.col, end.col);
      const cMax = Math.max(start.col, end.col);
      for (let r = rMin; r <= rMax; r += 1) {
        for (let c = cMin; c <= cMax; c += 1) {
          const val = getNumAt(r, c);
          if (Number.isFinite(val) && (rows[r]?.[c] ?? "").trim() !== "") {
            values.push(val);
          }
        }
      }
    } else {
      for (const part of arg.split(/[;,]/)) {
        const ref = parseCellRef(part);
        if (ref) {
          const val = getNumAt(ref.row, ref.col);
          if (Number.isFinite(val)) values.push(val);
        } else {
          const n = Number(part.trim().replace(",", "."));
          if (Number.isFinite(n)) values.push(n);
        }
      }
    }

    if (fn === "COUNT" || fn === "NB") return String(values.length);
    if (values.length === 0) return "0";
    if (fn === "SUM" || fn === "SOMME") {
      return String(Number(values.reduce((a, b) => a + b, 0).toFixed(4)));
    }
    if (fn === "AVG" || fn === "AVERAGE" || fn === "MOYENNE") {
      return String(
        Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(4))
      );
    }
    if (fn === "MIN") return String(Math.min(...values));
    if (fn === "MAX") return String(Math.max(...values));
  }

  // Expression arithmétique avec références de cellules (ex: =A1+B1*1.2)
  const resolvedExpr = body.replace(/\b([A-Z]+\d+)\b/gi, (match) => {
    const ref = parseCellRef(match);
    if (!ref) return "NaN";
    const num = getNumAt(ref.row, ref.col);
    return Number.isFinite(num) ? String(num) : "NaN";
  });

  if (/[^0-9+\-*/().\s]/.test(resolvedExpr)) {
    return "#ERR!";
  }
  const res = evaluateArithmeticExpression(resolvedExpr.replace(/\s+/g, ""));
  if (!Number.isFinite(res)) return "#ERR!";
  return String(Number(res.toFixed(4)));
}

export function SpreadsheetBlock({
  headers,
  rows,
  readMode,
  onChange,
  onDelete,
}: SpreadsheetBlockProps) {
  const [selectedCell, setSelectedCell] = useState<{
    row: number;
    col: number;
  } | null>(null);

  const computedRows = useMemo(
    () =>
      rows.map((row) =>
        row.map((cell) => evaluateCellValue(cell, rows))
      ),
    [rows]
  );

  const updateHeader = (colIdx: number, val: string) => {
    const next = [...headers];
    next[colIdx] = val;
    onChange(next, rows);
  };

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    const nextRows = rows.map((r, rI) =>
      rI === rowIdx ? r.map((c, cI) => (cI === colIdx ? val : c)) : r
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
      rows.map((r) => r.slice(0, -1))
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
      aria-label="Tableur Kinetik"
      className="my-7 border border-rule-strong bg-paper kinetik-appear"
    >
      {/* Barre technique du tableur */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule-strong bg-subtle px-3.5 py-2 font-mono text-[11px] uppercase">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 border border-rule-strong bg-volt"
          />
          <span className="font-semibold text-ink">TABLEUR / EXCEL</span>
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
              + LIGNE
            </button>
            <button
              type="button"
              onClick={removeLastRow}
              disabled={rows.length <= 1}
              className="border border-rule bg-paper px-2 py-0.5 text-ink-muted hover:border-rule-strong hover:text-ink disabled:opacity-40"
            >
              - LIGNE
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
              SUPPRIMER
            </button>
          </div>
        )}
      </div>

      {/* Barre de formule fx en mode édition */}
      {!readMode && (
        <div className="kinetik-no-print flex items-center gap-2 border-b border-rule bg-paper px-3.5 py-1.5 font-mono text-xs">
          <span className="w-10 shrink-0 font-semibold text-ink">
            {selectedLabel}
          </span>
          <span className="text-ink-muted italic">fx</span>
          <input
            type="text"
            value={selectedRaw}
            disabled={selectedCell === null}
            placeholder={
              selectedCell === null
                ? "Cliquez une cellule pour éditer une valeur ou formule (=SUM(A1:A3))"
                : "Valeur ou formule (=SUM(A1:A3), =A1+B1)…"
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
                        isSelected ? "bg-volt/35 ring-1 ring-inset ring-rule-strong" : ""
                      }`}
                    >
                      {readMode ? (
                        <span
                          className={
                            isFormula ? "font-mono font-semibold text-ink" : "text-ink"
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
