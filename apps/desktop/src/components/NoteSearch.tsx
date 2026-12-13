import { useState } from "react";
import type { KinetikDocument } from "@kinetik/shared";
import { folders, library } from "../services/library";
import { workspaceStorage } from "../services/workspaceStorage";
import { resolveCells, tablesOf } from "../services/cells";

const ignore = new Set(
  "les des une que qui quelle quelles quel quels quand combien comment pourquoi dans est sont sur pour avec mes ces ses par nous vous moi cette fait aux dont entre pas donne explique notes cours mon ton nos".split(
    " ",
  ),
);
function words(text: string) {
  return [
    ...new Set(
      text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .match(/[\p{L}\d]+/gu)
        ?.filter((w) => w.length > 1 && !ignore.has(w)) ?? [],
    ),
  ];
}
export function NoteSearch({
  doc,
  open,
}: {
  doc: KinetikDocument;
  open: (id: string, block: string) => void;
}) {
  const { items } = library();
  const [folder, setFolder] = useState(items[doc.id]?.folder ?? "");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<
    | {
        id: string;
        block: string;
        text: string;
        title: string;
        score: number;
      }[]
    | null
  >(null);
  function search() {
    const terms = words(query);
    const documents = [
      doc,
      ...workspaceStorage
        .localDocuments()
        .filter((d) => d.id !== doc.id && !d.pinCode && !items[d.id]?.trashed),
    ];
    const results = documents
      .filter(
        (d) =>
          !folder ||
          items[d.id]?.folder === folder ||
          items[d.id]?.folder.startsWith(folder + "/"),
      )
      .flatMap((d) => {
        const tables = tablesOf(d.blocks);
        return d.blocks.flatMap((b) => {
          const passage =
            "content" in b
              ? b.content
              : b.type === "flashcard"
                ? b.question + " — " + b.answer
                : b.type === "kanban"
                  ? b.cards.map((c) => c.text).join(". ")
                  : b.type === "image"
                    ? b.caption
                    : "";
          return resolveCells(passage, tables)
            .split(/\n+|(?<=[.!?])\s+/)
            .map((text) => {
              const tokens = words(text);
              const score = terms.filter((t) => tokens.includes(t)).length;
              return { id: d.id, title: d.title, block: b.id, text, score };
            });
        });
      });
    setHits(
      results
        .filter((h) => h.score >= Math.max(1, Math.ceil(terms.length * 0.6)))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    );
  }
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <select
          aria-label="Dossier de recherche"
          value={folder}
          onChange={(e) => {
            setFolder(e.target.value);
            setHits(null);
          }}
        >
          <option value="">Toutes les notes locales</option>
          {folders(items).map((path) => (
            <option key={path}>{path}</option>
          ))}
        </select>
        <input
          value={query}
          required
          placeholder="Poser une question sur les notes…"
          onChange={(e) => {
            setQuery(e.target.value);
            setHits(null);
          }}
        />
        <div className="tools">
          <button className="primary">Trouver les passages</button>
        </div>
      </form>
      <small>
        Recherche locale par mots-clés dans les notes disponibles. Les autres
        feuilles verrouillées sont exclues.
      </small>
      {hits?.length === 0 && (
        <p>Les notes ne contiennent pas assez d’éléments pour répondre.</p>
      )}
      {hits?.map((h, i) => (
        <div key={i} className="rich-panel">
          <p>{h.text}</p>
          <div className="tools">
            <button onClick={() => open(h.id, h.block)}>
              Source · {h.title || "Sans titre"} ↗
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
