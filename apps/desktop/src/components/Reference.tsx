import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { workspaceStorage } from "../services/workspaceStorage";
import { library } from "../services/library";
import { LatexRenderer } from "./LatexRenderer";
import type { KinetikBlock, WorkspaceDocumentMeta } from "@kinetik/shared";

export function Clock() {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => set(new Date()), 10000);
    return () => clearInterval(id);
  }, []);
  return createPortal(
    <time className="cp-clock kinetik-no-print">
      {now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
    </time>,
    document.body,
  );
}
function Block({ b }: { b: KinetikBlock }) {
  if (b.type === "heading") return <h3>{b.content}</h3>;
  if ("content" in b) return <p>{b.content}</p>;
  if (b.type === "latex")
    return <LatexRenderer displayMode expression={b.expression} />;
  if (b.type === "image") return <img src={b.src} alt={b.caption} />;
  if (b.type === "flashcard")
    return (
      <details>
        <summary>{b.question}</summary>
        {b.answer}
      </details>
    );
  if (b.type === "table")
    return (
      <table>
        <tbody>
          {[b.headers, ...b.rows].map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  if (b.type === "checklist")
    return (
      <p>{b.items.map((x) => (x.checked ? "✓ " : "◻ ") + x.text).join("\n")}</p>
    );
  if (b.type === "kanban")
    return <p>{b.cards.map((x) => x.text).join("\n")}</p>;
  if ("code" in b) return <pre>{b.code}</pre>;
  if (b.type === "mermaid") return <pre>{b.diagram}</pre>;
  if (b.type === "chart")
    return (
      <p>
        {b.title} · {b.range}
      </p>
    );
  return <hr />;
}
export function Reference({
  id,
  close,
  docs,
}: {
  id: string;
  close: () => void;
  docs: readonly WorkspaceDocumentMeta[];
}) {
  const [sheets] = useState(() => {
    const { items } = library();
    const allowed = new Set(docs.filter((d) => !d.hasPin).map((d) => d.id));
    return workspaceStorage
      .localDocuments()
      .filter(
        (d) =>
          d.id !== id &&
          !d.pinCode &&
          !items[d.id]?.trashed &&
          allowed.has(d.id),
      );
  });
  const [key, set] = useState(sheets[0]?.id);
  const selected = sheets.find((d) => d.id === key);
  return createPortal(
    <aside className="cp-reference kinetik-no-print">
      <div className="cp-line">
        <select
          aria-label="Feuille de référence"
          value={key}
          onChange={(e) => set(e.target.value)}
        >
          {sheets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
        <button onClick={close}>Fermer</button>
      </div>
      {selected ? (
        <>
          <small>LECTURE SEULE</small>
          <h2>{selected.title}</h2>
          {selected.blocks.map((b) => (
            <Block key={b.id} b={b} />
          ))}
        </>
      ) : (
        <p>
          Ouvrez et enregistrez une autre feuille non verrouillée pour la
          consulter ici.
        </p>
      )}
    </aside>,
    document.body,
  );
}
