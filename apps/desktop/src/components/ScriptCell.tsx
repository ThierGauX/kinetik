import type { KinetikBlock } from "@kinetik/shared";

type Script = Extract<KinetikBlock, { type: "javascript" | "sql" }>;
export function ScriptCell({
  block,
  readMode,
  busy,
  run,
  update,
}: {
  block: Script;
  readMode: boolean;
  busy: boolean;
  run: () => void;
  update: (b: Script) => void;
}) {
  const js = block.type === "javascript";
  const language = js ? "JavaScript" : "SQL";
  function change(code: string) {
    update({ ...block, code, lastStdout: undefined, lastError: undefined });
  }
  return (
    <section className="script-cell">
      <div className="tools">
        <strong>{language}</strong>
        {!readMode && (
          <>
            <small>
              {js ? "QuickJS · dernière expression" : "SQLite · une requête"}
            </small>
            {!block.code && (
              <button
                onClick={() =>
                  change(
                    js
                      ? "[1, 2, 3].map(x => x ** 2)"
                      : "SELECT 6 * 7 AS resultat",
                  )
                }
              >
                Exemple
              </button>
            )}
            <button disabled={busy || !block.code.trim()} onClick={run}>
              {busy ? "Calcul…" : "Exécuter " + language}
            </button>
          </>
        )}
      </div>
      {readMode ? (
        <pre>{block.code}</pre>
      ) : (
        <textarea
          spellCheck={false}
          aria-label={"Code " + language}
          rows={Math.min(14, Math.max(3, block.code.split("\n").length))}
          value={block.code}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.shiftKey && e.key === "Enter") {
              e.preventDefault();
              if (!busy && block.code.trim()) run();
            }
          }}
        />
      )}
      {block.lastStdout && <pre>{block.lastStdout}</pre>}
      {block.lastError && <pre role="alert">{block.lastError}</pre>}
    </section>
  );
}
