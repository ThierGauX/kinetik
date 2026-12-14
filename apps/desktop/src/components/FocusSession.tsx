import { movePanel } from "../services/panel";
import { useEffect, useState } from "react";
import type { KinetikDocument } from "@kinetik/shared";

function words(doc: KinetikDocument) {
  return doc.blocks.reduce(
    (n, b) =>
      n + ("content" in b ? (b.content.match(/\S+/gu)?.length ?? 0) : 0),
    0,
  );
}

export function FocusSession({
  doc,
  exit,
}: {
  doc: KinetikDocument;
  exit: () => void;
}) {
  const [initial] = useState(() => words(doc));
  const [duration, setDuration] = useState(1500);
  const [remaining, setRemaining] = useState(1500);
  const [end, setEnd] = useState<number | null>(() => Date.now() + 1500000);
  const [summary, setSummary] = useState(false);
  const count = words(doc);
  useEffect(() => {
    if (!end || summary) return;
    function update() {
      const left = Math.max(0, Math.ceil((end! - Date.now()) / 1000));
      setRemaining(left);
      if (!left) setSummary(true);
    }
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [end, summary]);
  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !summary)
        setSummary(true);
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [summary]);
  return (
    <div data-panel className="focus-panel kinetik-no-print tools">
      <time className="grip" onPointerDown={movePanel}>
        ⠿{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
      </time>
      <select
        aria-label="Durée Focus"
        value={duration}
        onChange={(event) => {
          const seconds = Number(event.target.value);
          setDuration(seconds);
          setRemaining(seconds);
          if (end) setEnd(Date.now() + seconds * 1000);
        }}
      >
        {[5, 15, 25, 45, 60].map((m) => (
          <option key={m} value={m * 60}>
            {m} min
          </option>
        ))}
      </select>
      <progress
        aria-label="Session"
        max={duration}
        value={duration - remaining}
      />
      <span>{count} mots</span>
      <button
        onClick={() => setEnd(end ? null : Date.now() + remaining * 1000)}
      >
        {end ? "Pause" : "Reprendre"}
      </button>
      <button onClick={() => setSummary(true)}>Terminer</button>
      {summary && (
        <dialog
          className="inspector"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={exit}
        >
          <h2>
            Session <em>Focus.</em>
          </h2>
          <p>
            {Math.floor((duration - remaining) / 60)} min{" "}
            {(duration - remaining) % 60} s · {count - initial >= 0 ? "+" : ""}
            {count - initial} mots
          </p>
          <div className="tools">
            <button onClick={exit} className="primary">
              Retour au document
            </button>
            {remaining > 0 && (
              <button
                onClick={() => {
                  setSummary(false);
                  setEnd(Date.now() + remaining * 1000);
                }}
              >
                Continuer
              </button>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
