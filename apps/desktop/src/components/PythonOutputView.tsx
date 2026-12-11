import { useId, useMemo, useState } from "react";
import type {
  AiDebugFixResult,
  PythonFigureOutput,
  PythonTableOutput,
} from "@kinetik/shared";
import {
  ArrowUpDown,
  Check,
  Download,
  PackagePlus,
  Search,
  Sparkles,
} from "lucide-react";

interface PythonOutputViewProps {
  readonly code: string;
  readonly stdout?: string;
  readonly result?: string | null;
  readonly error?: string | null;
  readonly missingModule?: string | null;
  readonly figures?: readonly PythonFigureOutput[];
  readonly table?: PythonTableOutput | null;
  readonly durationMs?: number;
  readonly installingPackage: string | null;
  readonly onInstallMissingPackage: (pkg: string) => void;
  readonly onRequestAiDebugFix?: (
    code: string,
    errorText: string
  ) => Promise<AiDebugFixResult>;
  readonly onApplyAiFixedCode?: (fixedCode: string) => void;
}

export function PythonOutputView({
  code,
  stdout,
  result,
  error,
  missingModule,
  figures = [],
  table,
  durationMs,
  installingPackage,
  onInstallMissingPackage,
  onRequestAiDebugFix,
  onApplyAiFixedCode,
}: PythonOutputViewProps) {
  const [tableQuery, setTableQuery] = useState("");
  const [sortColIdx, setSortColIdx] = useState<number | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [debugLoading, setDebugLoading] = useState(false);
  const [debugFix, setDebugFix] = useState<AiDebugFixResult | null>(null);
  const filterId = useId();

  const sortedFilteredRows = useMemo(() => {
    if (!table) return [];
    const q = tableQuery.trim().toLowerCase();
    const base = q
      ? table.rows.filter((row) =>
          row.some((cell) => String(cell ?? "").toLowerCase().includes(q))
        )
      : [...table.rows];

    if (sortColIdx !== null) {
      base.sort((a, b) => {
        const va = a[sortColIdx];
        const vb = b[sortColIdx];
        if (typeof va === "number" && typeof vb === "number") {
          return sortAsc ? va - vb : vb - va;
        }
        return sortAsc
          ? String(va ?? "").localeCompare(String(vb ?? ""))
          : String(vb ?? "").localeCompare(String(va ?? ""));
      });
    }
    return base;
  }, [sortAsc, sortColIdx, table, tableQuery]);

  const hasAnyOutput =
    Boolean(stdout) ||
    Boolean(error) ||
    figures.length > 0 ||
    Boolean(table) ||
    (result !== undefined && result !== null);

  if (!hasAnyOutput) return null;

  const downloadFigure = (fig: PythonFigureOutput, index: number) => {
    const blob =
      fig.format === "svg"
        ? new Blob([fig.data], { type: "image/svg+xml;charset=utf-8" })
        : undefined;
    const url =
      fig.format === "svg" && blob
        ? URL.createObjectURL(blob)
        : `data:image/png;base64,${fig.data}`;
    const a = document.createElement("a");
    a.href = url;
    a.download = `kinetik-figure-${index + 1}.${fig.format}`;
    a.click();
    if (blob) {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  return (
    <div
      role="region"
      aria-label="Sorties de la cellule Python"
      className="space-y-3 pt-1"
    >
      {stdout && (
        <pre className="overflow-x-auto rounded-xl border border-border-subtle bg-elevated/75 p-3.5 font-mono text-xs whitespace-pre-wrap text-text-primary">
          {stdout}
        </pre>
      )}

      {figures.map((fig, idx) => (
        <figure
          key={idx}
          className="overflow-hidden rounded-xl border border-border-subtle bg-elevated/60 p-3"
        >
          <div className="mb-2 flex items-center justify-between text-[11px] text-text-muted">
            <span>{fig.caption ?? `Graphique #${idx + 1}`}</span>
            <button
              type="button"
              onClick={() => downloadFigure(fig, idx)}
              className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-panel px-2 py-0.5 text-text-secondary transition hover:border-accent hover:text-text-primary"
            >
              <Download className="h-3 w-3 text-accent" aria-hidden="true" />
              <span>.{fig.format}</span>
            </button>
          </div>

          {fig.format === "svg" ? (
            <div
              className="w-full overflow-x-auto text-text-primary"
              dangerouslySetInnerHTML={{ __html: fig.data }}
            />
          ) : (
            <img
              src={`data:image/png;base64,${fig.data}`}
              alt={fig.caption ?? "Figure Python"}
              className="mx-auto max-h-96 rounded-lg"
            />
          )}
        </figure>
      ))}

      {table && (
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-elevated/60">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-panel/80 px-3.5 py-2">
            <span className="font-mono text-xs text-text-secondary">
              Tableau interactif ({sortedFilteredRows.length}/{table.totalRows} lignes)
            </span>
            <div className="flex items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-2.5 py-1">
              <Search className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
              <label htmlFor={filterId} className="sr-only">
                Filtrer les lignes du tableau
              </label>
              <input
                id={filterId}
                type="text"
                value={tableQuery}
                onChange={(e) => setTableQuery(e.target.value)}
                placeholder="Filtrer…"
                className="w-28 bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-panel text-text-secondary">
                <tr>
                  {table.columns.map((col, cIdx) => (
                    <th
                      key={col}
                      scope="col"
                      className="border-b border-border-subtle px-3 py-2 font-semibold"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (sortColIdx === cIdx) {
                            setSortAsc((a) => !a);
                          } else {
                            setSortColIdx(cIdx);
                            setSortAsc(true);
                          }
                        }}
                        className="inline-flex items-center gap-1 hover:text-accent"
                      >
                        <span>{col}</span>
                        <ArrowUpDown className="h-3 w-3 opacity-70" aria-hidden="true" />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedFilteredRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="border-b border-border-subtle/50 transition hover:bg-panel/60"
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3 py-1.5 font-mono text-text-primary"
                      >
                        {cell === null ? "None" : String(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {result && !table && !error && (
        <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/70 px-3.5 py-2 font-mono text-xs text-accent">
          <span className="truncate">Out: {result}</span>
          {durationMs !== undefined && (
            <span className="ml-2 shrink-0 text-text-muted">{durationMs} ms</span>
          )}
        </div>
      )}

      {/* Erreur Python + Installation 1-clic + Débogueur IA avec Diff Visuel (Phase 4) */}
      {error && (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-status-err/50 bg-elevated p-3.5"
        >
          <pre className="overflow-x-auto font-mono text-xs whitespace-pre-wrap text-status-err">
            {error}
          </pre>

          <div className="flex flex-wrap items-center gap-2">
            {missingModule && (
              <button
                type="button"
                disabled={installingPackage === missingModule}
                onClick={() => onInstallMissingPackage(missingModule)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-50"
              >
                <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {installingPackage === missingModule
                    ? `Installation de ${missingModule}…`
                    : `Installer ${missingModule}`}
                </span>
              </button>
            )}

            {onRequestAiDebugFix && (
              <button
                type="button"
                disabled={debugLoading}
                onClick={() => {
                  setDebugLoading(true);
                  void onRequestAiDebugFix(code, error)
                    .then((fix) => setDebugFix(fix))
                    .finally(() => setDebugLoading(false));
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-accent/50 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-accent-fg disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {debugLoading
                    ? "Analyse IA en cours…"
                    : "Expliquer & Corriger avec l'IA"}
                </span>
              </button>
            )}
          </div>

          {debugFix && (
            <div className="space-y-2.5 rounded-xl border border-accent/45 bg-panel p-3 text-xs">
              <p className="text-text-primary">
                <strong className="text-accent">Diagnostic IA : </strong>
                {debugFix.explanation}
              </p>

              <div className="max-h-44 overflow-auto rounded-lg bg-code p-2.5 font-mono text-[11px]">
                {debugFix.diff.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.kind === "remove"
                        ? "bg-rose-500/15 px-1.5 text-status-err"
                        : line.kind === "add"
                          ? "bg-emerald-500/15 px-1.5 text-status-ok"
                          : "px-1.5 text-text-muted"
                    }
                  >
                    {line.kind === "remove" ? "- " : line.kind === "add" ? "+ " : "  "}
                    {line.text}
                  </div>
                ))}
              </div>

              {onApplyAiFixedCode && (
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDebugFix(null)}
                    className="rounded-lg border border-border-subtle bg-elevated px-2.5 py-1 text-text-secondary"
                  >
                    Fermer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyAiFixedCode(debugFix.fixedCode);
                      setDebugFix(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1 font-semibold text-accent-fg"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Appliquer le correctif &amp; Relancer</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
