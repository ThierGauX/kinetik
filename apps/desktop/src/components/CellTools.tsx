import { controlledSource } from "../services/cellSource";
import { useState } from "react";
import type { KinetikBlock } from "@kinetik/shared";
import {
  nativePython,
  runLab,
  type LabResult,
} from "../services/pythonRuntime";

type Python = Extract<KinetikBlock, { type: "python" }>;
export function CellTools({
  id,
  block,
  update,
  run,
  busy,
}: {
  id: string;
  block: Python;
  update: (b: Python) => void;
  run: () => void;
  busy: boolean;
}) {
  const [result, set] = useState<LabResult>();
  const [index, step] = useState(0);
  const [running, wait] = useState(false);
  const [snapshot, capture] = useState("");
  const controls = block.controls,
    frames = result?.frames,
    frame = frames?.[index];
  const source = controlledSource(block);
  async function debug() {
    wait(true);
    capture(source);
    step(0);
    set(undefined);
    try {
      set(await runLab(id, { mode: "debug", code: source }));
    } catch (e) {
      set({ text: String(e) });
    } finally {
      wait(false);
    }
  }
  return (
    <div className="cell-tools kinetik-no-print">
      <div className="tools">
        <button
          aria-pressed={!!controls}
          onClick={() =>
            update({
              ...block,
              controls: controls ? undefined : { a: 2, texte: "Kinetik" },
            })
          }
        >
          Paramètres
        </button>
        <button
          disabled={busy || running || !block.code.trim()}
          onClick={debug}
        >
          {running ? "Trace en cours…" : "Déboguer"}
        </button>
        {nativePython && <small>Trace dans Python embarqué</small>}
      </div>
      {controls && (
        <div className="tools">
          <label>
            a = {controls.a}
            <input
              type="range"
              min="-10"
              max="10"
              step=".1"
              value={controls.a}
              onChange={(e) =>
                update({
                  ...block,
                  controls: { ...controls, a: +e.target.value },
                })
              }
            />
          </label>
          <label>
            texte{" "}
            <input
              value={controls.texte}
              onChange={(e) =>
                update({
                  ...block,
                  controls: { ...controls, texte: e.target.value },
                })
              }
            />
          </label>
          <button disabled={busy} onClick={run}>
            Appliquer et exécuter
          </button>
          {!block.code && (
            <button
              onClick={() => update({ ...block, code: "print(texte, a ** 2)" })}
            >
              Insérer un exemple
            </button>
          )}
        </div>
      )}
      {result && snapshot === source && (
        <div className="trace-panel">
          <div className="tools">
            <strong>Trace · {frames?.length ?? 0} étapes</strong>
            <button disabled={!index} onClick={() => step(index - 1)}>
              ← Précédente
            </button>
            <button
              disabled={!frames || index >= frames.length - 1}
              onClick={() => step(index + 1)}
            >
              Suivante →
            </button>
            <button onClick={() => set(undefined)}>Fermer</button>
          </div>
          {frames?.length === 500 && (
            <small>Trace limitée aux 500 premières étapes.</small>
          )}
          {frame && frames && (
            <>
              <input
                aria-label="Étape"
                type="range"
                min="0"
                max={frames.length - 1}
                value={index}
                onChange={(e) => step(+e.target.value)}
              />
              <pre>
                {frame.line} · {source.split("\n")[frame.line - 1]} ·{" "}
                {frame.event}
              </pre>
              <dl>
                {Object.entries(frame.variables).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          {result.text && <pre>{result.text}</pre>}
        </div>
      )}
    </div>
  );
}
