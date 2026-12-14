import { record, written as words } from "../services/productivity";
import { movePanel } from "../services/panel";
import { useEffect, useState } from "react";
import type { KinetikDocument } from "@kinetik/shared";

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
  const [cycles, setCycles] = useState(1),
    [cycle, next] = useState(1),
    [rest, pause] = useState(false),
    [subject, label] = useState("");
  const [elapsed, accumulate] = useState(0);
  const length = rest ? 300 : duration;
  useEffect(() => {
    if (!end || summary) return;
    let last = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    let pending = 0;
    function flush() {
      if (pending) {
        record({ seconds: pending }, subject.trim());
        pending = 0;
      }
    }
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (left === last && left > 0) return;
      if (!rest) {
        const diff = Math.max(0, last - left);
        pending += diff;
        accumulate((n) => n + diff);
        if (pending >= 10) flush();
      }
      last = left;
      setRemaining(left);
      if (left) return;
      clearInterval(id);
      if (!rest) record({ cycles: 1 }, subject.trim());
      if (!rest && cycle >= cycles) {
        setSummary(true);
        return;
      }
      const seconds = rest ? duration : 300;
      if (rest) next((c) => c + 1);
      pause(!rest);
      setRemaining(seconds);
      setEnd(Date.now() + seconds * 1000);
    }, 250);
    return () => {
      clearInterval(id);
      flush();
    };
  }, [end, summary, rest, cycle, cycles, subject, duration]);
  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !summary &&
        !document.querySelector("dialog[open]")
      )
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
        disabled={rest}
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
      <select
        aria-label="Cycles"
        disabled={rest}
        value={cycles}
        onChange={(e) => setCycles(+e.target.value)}
      >
        {[1, 2, 3, 4, 5, 6, 7, 8]
          .filter((n) => n >= cycle)
          .map((n) => (
            <option key={n} value={n}>
              {cycle}/{n} cycles
            </option>
          ))}
      </select>
      <input
        aria-label="Matière Focus"
        placeholder="Matière"
        maxLength={60}
        value={subject}
        onChange={(e) => label(e.target.value)}
      />
      {rest && (
        <button
          onClick={() => {
            pause(false);
            next((n) => n + 1);
            setRemaining(duration);
            setEnd(Date.now() + duration * 1000);
          }}
        >
          Fin de pause
        </button>
      )}
      <progress aria-label="Session" max={length} value={length - remaining} />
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
            {Math.floor(elapsed / 60)} min {elapsed % 60} s ·{" "}
            {count - initial >= 0 ? "+" : ""}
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
