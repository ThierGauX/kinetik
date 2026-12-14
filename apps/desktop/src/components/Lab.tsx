import MathStudy from "./MathStudy";
import { useState } from "react";
import { type KinetikBlock, type KinetikDocument } from "@kinetik/shared";
import { runLab, type LabResult } from "../services/pythonRuntime";
import { computeJS } from "../services/javascript";
import LabPlot from "./LabPlot";
import { LatexRenderer } from "./LatexRenderer";

const examples: Record<string, string> = {
  "Calcul formel": "x^3 - 3*x + 1",
  JavaScript:
    "const mesures = [12, 16, 23, 21];\nmesures.reduce((s, v) => s + v, 0) / mesures.length",
  SQL: "WITH mesures(jour, valeur) AS (VALUES ('Lundi', 8), ('Mardi', 14))\nSELECT jour, valeur * 2 AS double FROM mesures;",
};
export default function Lab({
  doc,
  save,
  close,
}: {
  doc: KinetikDocument;
  save: (data: Record<string, string>, block?: KinetikBlock) => void;
  close: () => void;
}) {
  const [mode, select] = useState("Grapheur");
  const [values, set] = useState<Record<string, string>>({
    ...doc.experiments,
  });
  const [result, display] = useState<LabResult>();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const code = values[mode] ?? examples[mode] ?? "";
  const action = values.action ?? "Dérivée",
    point = values.point ?? "0";
  const cas = mode === "Calcul formel";
  function change(k: string, v: string) {
    set((prev) => ({ ...prev, [k]: v }));
    display(undefined);
    warn("");
  }
  function commit(block?: KinetikBlock) {
    save(values, block);
    close();
  }
  const id = () => "lab-" + Date.now().toString(36);
  async function run() {
    wait(true);
    display(undefined);
    warn("");
    try {
      const output =
        mode === "JavaScript"
          ? await computeJS(code)
          : await runLab(doc.id, {
              mode: cas ? "cas" : "sql",
              code,
              action,
              point,
            });
      display(output);
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="lab">
      <div className="tools">
        <h2>Laboratoire</h2>
        <button onClick={() => commit()}>Enregistrer et fermer</button>
      </div>
      <div className="tools lab-tabs">
        {[
          "Grapheur",
          "Surface 3D",
          "Simulations",
          "Étude",
          ...Object.keys(examples),
        ].map((tab) => (
          <button
            key={tab}
            disabled={busy}
            aria-pressed={tab === mode}
            onClick={() => {
              select(tab);
              display(undefined);
              warn("");
            }}
          >
            {tab}
          </button>
        ))}
      </div>
      {mode === "Étude" ? (
        <MathStudy
          values={values}
          change={change}
          insert={(expression, caption) =>
            commit({ id: id(), type: "latex", expression, caption })
          }
        />
      ) : examples[mode] ? (
        <>
          <p>
            {cas
              ? "Expression en x · pour résoudre, ramenez l’équation à zéro."
              : mode === "SQL"
                ? "SQLite en mémoire · une requête par exécution, 100 lignes au maximum."
                : "QuickJS · la dernière expression donne le résultat. Sans accès au navigateur."}
          </p>
          <textarea
            disabled={busy}
            aria-label={mode}
            value={code}
            rows={cas ? 2 : 6}
            spellCheck={false}
            onChange={(e) => change(mode, e.target.value)}
          />
          <div className="tools">
            {cas && (
              <>
                <select
                  disabled={busy}
                  aria-label="Opération"
                  value={action}
                  onChange={(e) => change("action", e.target.value)}
                >
                  {[
                    "Dérivée",
                    "Primitive",
                    "Racines",
                    "Factoriser",
                    "Limite à droite",
                  ].map((op) => (
                    <option key={op}>{op}</option>
                  ))}
                </select>
                {action === "Limite à droite" && (
                  <label>
                    x →{" "}
                    <input
                      type="number"
                      value={point}
                      disabled={busy}
                      onChange={(e) => change("point", e.target.value)}
                    />
                  </label>
                )}
              </>
            )}
            <button
              className="primary"
              disabled={busy || !code.trim()}
              onClick={run}
            >
              {busy ? "Calcul…" : "Calculer →"}
            </button>
          </div>
          {result && (
            <>
              <pre>{result.text}</pre>
              {result.latex && (
                <LatexRenderer displayMode expression={result.latex} />
              )}
              <div className="tools">
                <button
                  onClick={() =>
                    commit(
                      result.latex
                        ? {
                            type: "latex",
                            id: id(),
                            expression: result.latex,
                            caption: action + " · " + code,
                          }
                        : {
                            type: mode === "SQL" ? "sql" : "javascript",
                            id: id(),
                            code,
                            lastStdout: result.text,
                          },
                    )
                  }
                >
                  Insérer le résultat
                </button>
              </div>
            </>
          )}
          {error && <pre role="alert">{error}</pre>}
        </>
      ) : (
        <LabPlot
          key={mode}
          mode={mode}
          values={values}
          change={change}
          insert={(src, caption) =>
            commit({ id: id(), type: "image", src, caption, width: 100 })
          }
        />
      )}
    </div>
  );
}
