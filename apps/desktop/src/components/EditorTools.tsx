import { DocumentAssistant } from "./AiAssistantPanel";
import { P2PDrawer } from "./p2p";
import { AubinHubDrawer } from "./brand";
import { Agenda, Review } from "./StudyBlocks";
import { NoteSearch } from "./NoteSearch";
import { Dictation } from "./Dictation";
import { useEffect, useState } from "react";
import type {
  KinetikDocument,
  KinetikBlock,
  WorkspaceDocumentMeta,
} from "@kinetik/shared";
import { getBlockLabel } from "./BlockPicker";
import { versions } from "../services/history";
import { workspaceStorage } from "../services/workspaceStorage";
import { library } from "../services/library";
import { serializeDocumentToMarkdown } from "../services/documentExport";
import { tr, useLanguage } from "../services/i18n";
import type { AppLanguage } from "../services/preferences";

export type Tool =
  | "Agenda"
  | "Réviser"
  | "Dictée"
  | "Wikipédia"
  | "Assistant"
  | "Assistant local"
  | "Réseau P2P"
  | "Studio Marque"
  | "Commandes"
  | "Rechercher"
  | "Sélection"
  | "Versions"
  | "Liens";

const toolLabelsEn: Record<Tool, string> = {
  Agenda: "Agenda",
  Réviser: "Review",
  Dictée: "Dictation",
  Wikipédia: "Wikipedia",
  Assistant: "Assistant",
  "Assistant local": "Local assistant",
  "Réseau P2P": "P2P Network",
  "Studio Marque": "Brand Studio",
  Commandes: "Commands",
  Rechercher: "Find",
  Sélection: "Selection",
  Versions: "Versions",
  Liens: "Links",
};

function toolLabel(lang: AppLanguage, tool: Tool): string {
  return tr(lang, tool, toolLabelsEn[tool]);
}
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
  const [lang] = useLanguage();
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
        aria-label={tr(lang, "Rechercher dans la feuille", "Find in sheet")}
        value={q}
        placeholder={tr(lang, "Texte exact", "Exact text")}
        onChange={(e) => {
          setQ(e.target.value);
          setIndex(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") setIndex(n + 1);
        }}
      />
      <input
        placeholder={tr(lang, "Remplacer par", "Replace with")}
        value={replacement}
        onChange={(e) => setReplacement(e.target.value)}
      />
      <small>
        {tr(
          lang,
          "Titre, sous-titre et texte des blocs · casse respectée",
          "Title, subtitle, and block text · case-sensitive",
        )}
      </small>
      {hit ? (
        <>
          <p>
            {n + 1} / {matches.length} ·{" "}
            {hit.block === 0
              ? tr(lang, "Titre", "Title")
              : hit.block === 1
                ? tr(lang, "Sous-titre", "Subtitle")
                : tr(lang, "Bloc ", "Block ") + (hit.block - 1)}
          </p>
          <p>
            {hit.text.slice(Math.max(0, hit.offset - 72), hit.offset)}
            <mark>{q}</mark>
            {hit.text.slice(hit.offset + q.length, hit.offset + q.length + 72)}
          </p>
          <div className="tools">
            <button onClick={() => setIndex(n + matches.length - 1)}>←</button>
            <button onClick={() => setIndex(n + 1)}>
              {tr(lang, "Suivant →", "Next →")}
            </button>
            <button onClick={() => replace(false)}>
              {tr(lang, "Remplacer", "Replace")}
            </button>
            <button className="primary" onClick={() => replace(true)}>
              {tr(lang, "Tout remplacer", "Replace all")}
            </button>
          </div>
        </>
      ) : (
        <p>{q ? tr(lang, "Aucun résultat", "No results") : ""}</p>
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
  const [lang] = useLanguage();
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
  const selectionActions = [
    ["up", tr(lang, "Monter", "Move up")],
    ["down", tr(lang, "Descendre", "Move down")],
    ["copy", tr(lang, "Dupliquer", "Duplicate")],
    ["delete", tr(lang, "Supprimer", "Delete")],
  ] as const;
  return (
    <>
      <div className="tools">
        <button
          onClick={() =>
            setSelected(selected.length ? [] : doc.blocks.map((b) => b.id))
          }
        >
          {selected.length
            ? tr(lang, "Désélectionner", "Deselect")
            : tr(lang, "Tout sélectionner", "Select all")}
        </button>
        {selectionActions.map(([action, text]) => (
          <button
            disabled={!selected.length}
            key={action}
            onClick={() => apply(action)}
          >
            {text}
          </button>
        ))}
      </div>
      <p>
        {selected.length}{" "}
        {tr(
          lang,
          "bloc(s) · Tab puis Espace pour sélectionner",
          "block(s) · Tab then Space to select",
        )}
      </p>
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
          {i + 1} · {getBlockLabel(lang, b.type)} — {summary(b).slice(0, 48)}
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
  const [lang] = useLanguage();
  const [list, setList] = useState<KinetikDocument[]>([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<
    "loading" | "empty" | "unavailable" | "restore-error"
  >("loading");
  useEffect(() => {
    versions(doc.id)
      .then((items) => {
        setList(items);
        setStatus("empty");
      })
      .catch(() => setStatus("unavailable"));
  }, [doc.id]);
  const message =
    status === "loading"
      ? tr(lang, "Chargement…", "Loading…")
      : status === "empty"
        ? tr(lang, "Aucune sauvegarde disponible.", "No backup available.")
        : status === "unavailable"
          ? tr(
              lang,
              "Historique local indisponible.",
              "Local history unavailable.",
            )
          : tr(
              lang,
              "Sauvegarde impossible. Restauration annulée.",
              "Backup failed. Restore cancelled.",
            );
  const snapshot = list[index];
  if (!snapshot) return <p>{message}</p>;
  return (
    <>
      <select
        aria-label={tr(lang, "Sauvegarde", "Backup")}
        value={index}
        onChange={(e) => setIndex(+e.target.value)}
      >
        {list.map((v, i) => (
          <option value={i} key={i}>
            {new Date(v.updatedAtIso).toLocaleString(
              tr(lang, "fr-FR", "en-US"),
            )}{" "}
            · {tr(lang, "révision", "revision")} {v.revision}
          </option>
        ))}
      </select>
      <details open>
        <summary>{tr(lang, "Version choisie", "Selected version")}</summary>
        <pre>{serializeDocumentToMarkdown(snapshot)}</pre>
      </details>
      <details>
        <summary>{tr(lang, "Version actuelle", "Current version")}</summary>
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
              setStatus("restore-error");
              setList([]);
            }
          }}
        >
          {tr(lang, "Restaurer cette version", "Restore this version")}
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
  const [lang] = useLanguage();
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
  const untitled = tr(lang, "Sans titre", "Untitled");
  return (
    <>
      <input
        autoFocus
        placeholder={tr(lang, "Chercher une feuille", "Search a sheet")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <h3>{tr(lang, "Liens sortants", "Outgoing links")}</h3>
      {available
        .filter((d) => related.includes(d.id))
        .map((d) => (
          <div className="tools" key={d.id}>
            <button onClick={() => open(d.id)}>
              {d.title || untitled} ↗
            </button>
            <button
              onClick={() =>
                change({ links: related.filter((id) => id !== d.id) })
              }
            >
              {tr(lang, "Délier", "Unlink")}
            </button>
          </div>
        ))}
      <h3>{tr(lang, "Références vers cette feuille", "Backlinks to this sheet")}</h3>
      {available
        .filter((d) => incoming.has(d.id))
        .map((d) => (
          <div className="tools" key={d.id}>
            <button onClick={() => open(d.id)}>
              {d.title || untitled} ↗
            </button>
          </div>
        ))}
      <h3>{tr(lang, "Ajouter un lien", "Add a link")}</h3>
      {available
        .filter(
          (d) =>
            !related.includes(d.id) &&
            d.title.toLowerCase().includes(query.toLowerCase()),
        )
        .map((d) => (
          <div key={d.id} className="tools">
            <button onClick={() => change({ links: [...related, d.id] })}>
              + {d.title || untitled}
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
  demoCursorActive,
  onToggleDemoCursor,
}: {
  insertSpeech: (text: string) => void;
  source: (id: string, block: string) => void;
  doc: KinetikDocument;
  tool: Tool;
  setTool: (t: Tool | null) => void;
  change: Edit;
  open: (id: string) => void;
  commands: Record<string, () => void>;
  demoCursorActive?: boolean;
  onToggleDemoCursor?: () => void;
}) {
  const [lang] = useLanguage();
  const [query, setQuery] = useState("");
  const close = () => setTool(null);
  if (tool === "Assistant") return <DocumentAssistant key={doc.id} doc={doc} open={source} close={close} />;
  if (tool === "Réseau P2P") {
    return (
      <P2PDrawer
        doc={doc}
        close={close}
        demoCursorActive={demoCursorActive}
        onToggleDemoCursor={onToggleDemoCursor}
      />
    );
  }
  if (tool === "Studio Marque") {
    return <AubinHubDrawer doc={doc} close={close} />;
  }
  const actions: Record<string, () => void> = { ...commands };
  for (const t of [
    "Rechercher",
    "Sélection",
    "Versions",
    "Liens",
    "Agenda",
    "Réviser",
    "Dictée",
    "Assistant",
    "Wikipédia",
    "Assistant local",
    "Réseau P2P",
    "Studio Marque",
  ] as const)
    actions[toolLabel(lang, t)] = () => setTool(t);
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
        <h2>{toolLabel(lang, tool)}</h2>
        <button onClick={close}>{tr(lang, "Fermer ×", "Close ×")}</button>
      </div>
      {tool === "Commandes" && (
        <>
          <input
            placeholder={tr(
              lang,
              "Rechercher une commande…",
              "Search a command…",
            )}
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
