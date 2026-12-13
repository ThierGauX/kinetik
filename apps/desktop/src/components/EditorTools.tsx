import { Agenda, Review } from "./StudyBlocks";
import { NoteSearch } from "./NoteSearch";
import { Dictation } from "./Dictation";
import { useEffect, useState } from "react";
import type {
  KinetikDocument,
  KinetikBlock,
  WorkspaceDocumentMeta,
} from "@kinetik/shared";
import { labels } from "./BlockPicker";
import { versions } from "../services/history";
import { workspaceStorage } from "../services/workspaceStorage";
import { library } from "../services/library";
import { serializeDocumentToMarkdown } from "../services/documentExport";

export type Tool =
  | "Agenda"
  | "Réviser"
  | "Dictée"
  | "Assistant local"
  | "Commandes"
  | "Rechercher"
  | "Sélection"
  | "Versions"
  | "Liens";
export type Edit = (change: Partial<KinetikDocument>) => void;
function summary(b: KinetikBlock) {
  return "content" in b
    ? b.content
    : b.type === "python"
      ? b.code
      : b.type === "table"
        ? b.headers.join(" · ")
        : b.type === "latex"
          ? b.expression
          : b.type === "mermaid"
            ? b.diagram
            : "";
}
function Find({ doc, change }: { doc: KinetikDocument; change: Edit }) {
  const [q, setQ] = useState(""),
    [replacement, setReplacement] = useState(""),
    [index, setIndex] = useState(0);
  const sources = [
    doc.title,
    doc.subtitle,
    ...doc.blocks.map((b) => ("content" in b ? b.content : "")),
  ];
  const matches = q
    ? sources.flatMap((s, block) => {
        const hits: { block: number; offset: number; text: string }[] = [];
        for (let i = s.indexOf(q); i >= 0; i = s.indexOf(q, i + q.length))
          hits.push({ block, offset: i, text: s });
        return hits;
      })
    : [];
  const n = index % Math.max(1, matches.length),
    hit = matches[n];
  function replace(all: boolean) {
    const next = sources.map((s, i) =>
      all
        ? s.split(q).join(replacement)
        : hit && hit.block === i
          ? s.slice(0, hit.offset) +
            replacement +
            s.slice(hit.offset + q.length)
          : s,
    );
    change({
      title: next[0]!,
      subtitle: next[1]!,
      blocks: doc.blocks.map((b, i) =>
        "content" in b ? { ...b, content: next[i + 2]! } : b,
      ),
    });
    setIndex(n);
  }
  return (
    <>
      <input
        autoFocus
        aria-label="Rechercher dans la feuille"
        value={q}
        placeholder="Texte exact"
        onChange={(e) => {
          setQ(e.target.value);
          setIndex(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") setIndex(n + 1);
        }}
      />
      <input
        placeholder="Remplacer par"
        value={replacement}
        onChange={(e) => setReplacement(e.target.value)}
      />
      <small>Titre, sous-titre et texte des blocs · casse respectée</small>
      {hit ? (
        <>
          <p>
            {n + 1} / {matches.length} ·{" "}
            {hit.block === 0
              ? "Titre"
              : hit.block === 1
                ? "Sous-titre"
                : "Bloc " + (hit.block - 1)}
          </p>
          <p>
            {hit.text.slice(Math.max(0, hit.offset - 72), hit.offset)}
            <mark>{q}</mark>
            {hit.text.slice(hit.offset + q.length, hit.offset + q.length + 72)}
          </p>
          <div className="tools">
            <button onClick={() => setIndex(n + matches.length - 1)}>←</button>
            <button onClick={() => setIndex(n + 1)}>Suivant →</button>
            <button onClick={() => replace(false)}>Remplacer</button>
            <button className="primary" onClick={() => replace(true)}>
              Tout remplacer
            </button>
          </div>
        </>
      ) : (
        <p>{q ? "Aucun résultat" : ""}</p>
      )}
    </>
  );
}

function Selection({
  doc,
  change,
  close,
}: {
  doc: KinetikDocument;
  change: Edit;
  close: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const chosen = doc.blocks.filter((b) => selected.includes(b.id));
  function apply(action: string) {
    const blocks = doc.blocks.filter((b) => !selected.includes(b.id));
    const first = doc.blocks.findIndex((b) => selected.includes(b.id));
    if (action === "copy") {
      const copies = chosen.map((b) => ({ ...b, id: crypto.randomUUID() }));
      const list = [...doc.blocks];
      const end = list.lastIndexOf(chosen.at(-1)!);
      list.splice(end + 1, 0, ...copies);
      change({ blocks: list });
    } else {
      if (action !== "delete")
        blocks.splice(
          Math.max(0, first + (action === "up" ? -1 : 1)),
          0,
          ...chosen,
        );
      change({ blocks });
    }
    close();
  }
  return (
    <>
      <div className="tools">
        <button
          onClick={() =>
            setSelected(selected.length ? [] : doc.blocks.map((b) => b.id))
          }
        >
          {selected.length ? "Désélectionner" : "Tout sélectionner"}
        </button>
        {(["Monter", "Descendre", "Dupliquer", "Supprimer"] as const).map(
          (text, i) => (
            <button
              disabled={!selected.length}
              key={text}
              onClick={() => apply(["up", "down", "copy", "delete"][i]!)}
            >
              {text}
            </button>
          ),
        )}
      </div>
      <p>{selected.length} bloc(s) · Tab puis Espace pour sélectionner</p>
      {doc.blocks.map((b, i) => (
        <label className="select-line" key={b.id}>
          <input
            type="checkbox"
            checked={selected.includes(b.id)}
            onChange={(e) =>
              setSelected(
                e.target.checked
                  ? [...selected, b.id]
                  : selected.filter((id) => id !== b.id),
              )
            }
          />
          {i + 1} · {labels[b.type]} — {summary(b).slice(0, 48)}
        </label>
      ))}
    </>
  );
}
function Versions({
  doc,
  change,
  close,
}: {
  doc: KinetikDocument;
  change: Edit;
  close: () => void;
}) {
  const [list, setList] = useState<KinetikDocument[]>([]);
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState("Chargement…");
  useEffect(() => {
    versions(doc.id)
      .then((items) => {
        setList(items);
        setMessage("Aucune sauvegarde disponible.");
      })
      .catch(() => setMessage("Historique local indisponible."));
  }, [doc.id]);
  const snapshot = list[index];
  if (!snapshot) return <p>{message}</p>;
  return (
    <>
      <select
        aria-label="Sauvegarde"
        value={index}
        onChange={(e) => setIndex(+e.target.value)}
      >
        {list.map((v, i) => (
          <option value={i} key={i}>
            {new Date(v.updatedAtIso).toLocaleString("fr-FR")} · révision{" "}
            {v.revision}
          </option>
        ))}
      </select>
      <details open>
        <summary>Version choisie</summary>
        <pre>{serializeDocumentToMarkdown(snapshot)}</pre>
      </details>
      <details>
        <summary>Version actuelle</summary>
        <pre>{serializeDocumentToMarkdown(doc)}</pre>
      </details>
      <div className="tools">
        <button
          className="primary"
          onClick={async () => {
            try {
              await versions(doc.id, doc);
              change({
                ...snapshot,
                id: doc.id,
                links: snapshot.links ?? [],
                pinCode: doc.pinCode,
              });
              close();
            } catch {
              setMessage("Sauvegarde impossible. Restauration annulée.");
              setList([]);
            }
          }}
        >
          Restaurer cette version
        </button>
      </div>
    </>
  );
}
function Links({
  doc,
  change,
  open,
}: {
  doc: KinetikDocument;
  change: Edit;
  open: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [docs, setDocs] = useState<WorkspaceDocumentMeta[]>([]);
  useEffect(() => {
    workspaceStorage.listDocuments().then(setDocs);
  }, []);
  const related = doc.links ?? [];
  const incoming = workspaceStorage.referringTo(doc.id);
  const { items } = library();
  const available = docs.filter(
    (d) => d.id !== doc.id && !items[d.id]?.trashed,
  );
  return (
    <>
      <input
        autoFocus
        placeholder="Chercher une feuille"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <h3>Liens sortants</h3>
      {available
        .filter((d) => related.includes(d.id))
        .map((d) => (
          <div className="tools" key={d.id}>
            <button onClick={() => open(d.id)}>
              {d.title || "Sans titre"} ↗
            </button>
            <button
              onClick={() =>
                change({ links: related.filter((id) => id !== d.id) })
              }
            >
              Délier
            </button>
          </div>
        ))}
      <h3>Références vers cette feuille</h3>
      {available
        .filter((d) => incoming.has(d.id))
        .map((d) => (
          <div className="tools" key={d.id}>
            <button onClick={() => open(d.id)}>
              {d.title || "Sans titre"} ↗
            </button>
          </div>
        ))}
      <h3>Ajouter un lien</h3>
      {available
        .filter(
          (d) =>
            !related.includes(d.id) &&
            d.title.toLowerCase().includes(query.toLowerCase()),
        )
        .map((d) => (
          <div key={d.id} className="tools">
            <button onClick={() => change({ links: [...related, d.id] })}>
              + {d.title || "Sans titre"}
            </button>
          </div>
        ))}
    </>
  );
}
export function EditorTools({
  doc,
  tool,
  setTool,
  change,
  open,
  commands,
  insertSpeech,
  source,
}: {
  insertSpeech: (text: string) => void;
  source: (id: string, block: string) => void;
  doc: KinetikDocument;
  tool: Tool;
  setTool: (t: Tool | null) => void;
  change: Edit;
  open: (id: string) => void;
  commands: Record<string, () => void>;
}) {
  const [query, setQuery] = useState("");
  const close = () => setTool(null);
  const actions: Record<string, () => void> = { ...commands };
  for (const t of [
    "Rechercher",
    "Sélection",
    "Versions",
    "Liens",
    "Agenda",
    "Réviser",
    "Dictée",
    "Assistant local",
  ] as const)
    actions[t] = () => setTool(t);
  const matches = Object.entries(actions).filter(([text]) =>
    text.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <dialog
      className="inspector desk-tools"
      ref={(el) => {
        if (el && !el.open) {
          el.showModal();
          el.querySelector<HTMLInputElement>("input")?.focus();
        }
      }}
      onCancel={close}
    >
      <div className="tools">
        <h2>{tool}</h2>
        <button onClick={close}>Fermer ×</button>
      </div>
      {tool === "Commandes" && (
        <>
          <input
            placeholder="Rechercher une commande…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") matches[0]?.[1]();
            }}
          />
          <div className="tools">
            {matches.map(([title, run]) => (
              <button key={title} onClick={run}>
                {title}
              </button>
            ))}
          </div>
        </>
      )}
      {tool === "Sélection" && (
        <Selection doc={doc} change={change} close={close} />
      )}
      {tool === "Versions" && (
        <Versions doc={doc} change={change} close={close} />
      )}
      {tool === "Rechercher" && <Find doc={doc} change={change} />}
      {tool === "Agenda" && <Agenda doc={doc} change={change} />}
      {tool === "Réviser" && <Review doc={doc} change={change} />}
      {tool === "Dictée" && <Dictation insert={insertSpeech} />}
      {tool === "Assistant local" && <NoteSearch doc={doc} open={source} />}
      {tool === "Liens" && <Links doc={doc} change={change} open={open} />}
    </dialog>
  );
}
