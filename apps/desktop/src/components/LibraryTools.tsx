import { useState } from "react";
import type { WorkspaceDocumentMeta } from "@kinetik/shared";
import { folders, library, organize, type Filter } from "../services/library";
import { remember } from "../services/preferences";

export function LibraryTools({
  docs,
  filter,
  apply,
  refresh,
}: {
  docs: readonly WorkspaceDocumentMeta[];
  filter: Filter;
  apply: (f: Filter) => void;
  refresh: () => void;
}) {
  const [mode, setMode] = useState<"sort" | "trash" | "view" | "move" | null>(
    null,
  );
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const data = library();
  const tags = [...new Set(Object.values(data.items).flatMap((i) => i.tags))];
  const paths = folders(data.items);
  const trash = docs.filter((d) => data.items[d.id]?.trashed);
  const inside = (folder: string) =>
    folder === filter.folder || folder.startsWith(filter.folder + "/");
  const available = docs.filter((d) => !data.items[d.id]?.trashed);
  const current = id || available[0]?.id || "";
  function update(fn: () => void) {
    try {
      fn();
      setMode(null);
      refresh();
      setError("");
    } catch {
      setError(
        "Impossible d’enregistrer le classement. Vérifiez le stockage local.",
      );
    }
  }
  function view(name: string, remove = false) {
    if (remove) delete data.views[name];
    else data.views[name] = filter;
    if (!remember("library", JSON.stringify(data))) throw Error();
  }
  return (
    <>
      <div className="tools library kinetik-no-print">
        <select
          aria-label="Dossier"
          value={filter.folder}
          onChange={(e) => apply({ ...filter, folder: e.target.value })}
        >
          <option value="">Tous les dossiers</option>
          {paths.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select
          aria-label="Étiquette"
          value={filter.tag}
          onChange={(e) => apply({ ...filter, tag: e.target.value })}
        >
          <option value="">Toutes les étiquettes</option>
          {tags.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button
          disabled={!available.length}
          onClick={() => {
            setId(
              available.find((d) =>
                d.title.toLowerCase().includes(filter.query.toLowerCase()),
              )?.id ?? "",
            );
            setMode("sort");
          }}
        >
          Classer
        </button>
        {filter.folder && (
          <button onClick={() => setMode("move")}>Modifier le dossier</button>
        )}
        <button onClick={() => setMode("view")}>
          Vues ({Object.keys(data.views).length})
        </button>
        <button onClick={() => setMode("trash")}>
          Corbeille ({trash.length})
        </button>
        <button
          onClick={() =>
            apply({ tag: "", folder: "", stars: false, query: "" })
          }
        >
          Tout afficher
        </button>
      </div>
      {mode && (
        <dialog
          className="inspector desk-tools"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => {
            setError("");
            setMode(null);
          }}
        >
          <div className="tools">
            <h2>
              {mode === "move"
                ? "Modifier le dossier"
                : mode === "sort"
                  ? "Classer une feuille"
                  : mode === "trash"
                    ? "Corbeille"
                    : "Vues enregistrées"}
            </h2>
            <button
              onClick={() => {
                setError("");
                setMode(null);
              }}
            >
              Fermer ×
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          {mode === "move" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const path = String(new FormData(e.currentTarget).get("path"))
                  .split("/")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .join("/");
                if (!path || path.startsWith(filter.folder + "/")) {
                  setError(
                    "Choisis un chemin valide en dehors du dossier actuel.",
                  );
                  return;
                }
                if (path !== filter.folder && paths.includes(path)) {
                  setError("Ce dossier existe déjà.");
                  return;
                }
                update(() => {
                  for (const row of [
                    ...Object.values(data.items),
                    ...Object.values(data.views),
                  ]) {
                    if (inside(row.folder))
                      row.folder =
                        path + row.folder.slice(filter.folder.length);
                  }
                  if (!remember("library", JSON.stringify(data))) throw Error();
                  apply({ ...filter, folder: path });
                });
              }}
            >
              <label>
                Nouveau chemin
                <input required name="path" defaultValue={filter.folder} />
              </label>
              <p>
                Les sous-dossiers, les vues et les documents à restaurer
                suivront ce déplacement.
              </p>
              <div className="tools">
                <button className="primary">Déplacer le dossier</button>
              </div>
            </form>
          )}
          {mode === "sort" && (
            <form
              key={current}
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const folder = String(form.get("folder"))
                  .split("/")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .join("/");
                const tags = [
                  ...new Set(
                    String(form.get("tags"))
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  ),
                ];
                update(() => {
                  organize(current, { folder, tags });
                  apply({ folder, tag: "", stars: false, query: "" });
                });
              }}
            >
              <label>
                Document
                <select value={current} onChange={(e) => setId(e.target.value)}>
                  {available.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title || "Sans titre"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Dossier et sous-dossiers
                <input
                  name="folder"
                  list="folders"
                  defaultValue={data.items[current]?.folder}
                  placeholder="Cours / Maths"
                />
              </label>
              <datalist id="folders">
                {paths.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </datalist>
              <label>
                Étiquettes séparées par une virgule
                <input
                  name="tags"
                  defaultValue={data.items[current]?.tags.join(", ")}
                  placeholder="examen, révision"
                />
              </label>
              <div className="tools">
                <button className="primary">Enregistrer</button>
              </div>
            </form>
          )}
          {mode === "view" && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = String(
                    new FormData(e.currentTarget).get("name"),
                  ).trim();
                  if (name) update(() => view(name));
                }}
              >
                <label>
                  Enregistrer les filtres actuels
                  <input required name="name" placeholder="Nom de la vue" />
                </label>
                <div className="tools">
                  <button className="primary">Enregistrer la vue</button>
                </div>
              </form>
              {Object.entries(data.views).map(([name, value]) => (
                <div key={name} className="tools">
                  <button
                    onClick={() => {
                      apply(value);
                      setMode(null);
                    }}
                  >
                    {name}
                  </button>
                  <button onClick={() => update(() => view(name, true))}>
                    Retirer
                  </button>
                </div>
              ))}
            </>
          )}
          {mode === "trash" &&
            (!trash.length ? (
              <p>La corbeille est vide.</p>
            ) : (
              trash.map((doc) => (
                <div className="tools" key={doc.id}>
                  <strong>{doc.title || "Sans titre"}</strong>
                  <span>{data.items[doc.id]?.folder}</span>
                  <button
                    onClick={() =>
                      update(() => {
                        organize(doc.id, { trashed: false });
                        apply({ folder: "", tag: "", stars: false, query: "" });
                      })
                    }
                  >
                    Restaurer
                  </button>
                </div>
              ))
            ))}
        </dialog>
      )}
    </>
  );
}
