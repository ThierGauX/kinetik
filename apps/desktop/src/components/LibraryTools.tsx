import { useState } from "react";
import type { WorkspaceDocumentMeta } from "@kinetik/shared";
import { folders, library, organize, type Filter } from "../services/library";
import { remember } from "../services/preferences";
import { tr, useLanguage } from "../services/i18n";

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
  const [lang] = useLanguage();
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
        tr(
          lang,
          "Impossible d’enregistrer le classement. Vérifiez le stockage local.",
          "Unable to save organization. Check local storage.",
        ),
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
          aria-label={tr(lang, "Dossier", "Folder")}
          value={filter.folder}
          onChange={(e) => apply({ ...filter, folder: e.target.value })}
        >
          <option value="">{tr(lang, "Tous les dossiers", "All folders")}</option>
          {paths.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select
          aria-label={tr(lang, "Étiquette", "Tag")}
          value={filter.tag}
          onChange={(e) => apply({ ...filter, tag: e.target.value })}
        >
          <option value="">
            {tr(lang, "Toutes les étiquettes", "All tags")}
          </option>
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
          {tr(lang, "Classer", "Organize")}
        </button>
        {filter.folder && (
          <button onClick={() => setMode("move")}>
            {tr(lang, "Modifier le dossier", "Edit folder")}
          </button>
        )}
        <button onClick={() => setMode("view")}>
          {tr(lang, "Vues", "Views")} ({Object.keys(data.views).length})
        </button>
        <button onClick={() => setMode("trash")}>
          {tr(lang, "Corbeille", "Trash")} ({trash.length})
        </button>
        <button
          onClick={() =>
            apply({ tag: "", folder: "", stars: false, query: "" })
          }
        >
          {tr(lang, "Tout afficher", "Show all")}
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
                ? tr(lang, "Modifier le dossier", "Edit folder")
                : mode === "sort"
                  ? tr(lang, "Classer une feuille", "Organize a sheet")
                  : mode === "trash"
                    ? tr(lang, "Corbeille", "Trash")
                    : tr(lang, "Vues enregistrées", "Saved views")}
            </h2>
            <button
              onClick={() => {
                setError("");
                setMode(null);
              }}
            >
              {tr(lang, "Fermer ×", "Close ×")}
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
                    tr(
                      lang,
                      "Choisis un chemin valide en dehors du dossier actuel.",
                      "Choose a valid path outside the current folder.",
                    ),
                  );
                  return;
                }
                if (path !== filter.folder && paths.includes(path)) {
                  setError(
                    tr(
                      lang,
                      "Ce dossier existe déjà.",
                      "This folder already exists.",
                    ),
                  );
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
                {tr(lang, "Nouveau chemin", "New path")}
                <input required name="path" defaultValue={filter.folder} />
              </label>
              <p>
                {tr(
                  lang,
                  "Les sous-dossiers, les vues et les documents à restaurer suivront ce déplacement.",
                  "Subfolders, views, and restorable documents will follow this move.",
                )}
              </p>
              <div className="tools">
                <button className="primary">
                  {tr(lang, "Déplacer le dossier", "Move folder")}
                </button>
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
                {tr(lang, "Document", "Document")}
                <select value={current} onChange={(e) => setId(e.target.value)}>
                  {available.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title || tr(lang, "Sans titre", "Untitled")}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {tr(lang, "Dossier et sous-dossiers", "Folder and subfolders")}
                <input
                  name="folder"
                  list="folders"
                  defaultValue={data.items[current]?.folder}
                  placeholder={tr(lang, "Cours / Maths", "Courses / Math")}
                />
              </label>
              <datalist id="folders">
                {paths.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </datalist>
              <label>
                {tr(
                  lang,
                  "Étiquettes séparées par une virgule",
                  "Comma-separated tags",
                )}
                <input
                  name="tags"
                  defaultValue={data.items[current]?.tags.join(", ")}
                  placeholder={tr(lang, "examen, révision", "exam, review")}
                />
              </label>
              <div className="tools">
                <button className="primary">
                  {tr(lang, "Enregistrer", "Save")}
                </button>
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
                  {tr(
                    lang,
                    "Enregistrer les filtres actuels",
                    "Save current filters",
                  )}
                  <input
                    required
                    name="name"
                    placeholder={tr(lang, "Nom de la vue", "View name")}
                  />
                </label>
                <div className="tools">
                  <button className="primary">
                    {tr(lang, "Enregistrer la vue", "Save view")}
                  </button>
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
                    {tr(lang, "Retirer", "Remove")}
                  </button>
                </div>
              ))}
            </>
          )}
          {mode === "trash" &&
            (!trash.length ? (
              <p>{tr(lang, "La corbeille est vide.", "Trash is empty.")}</p>
            ) : (
              trash.map((doc) => (
                <div className="tools" key={doc.id}>
                  <strong>{doc.title || tr(lang, "Sans titre", "Untitled")}</strong>
                  <span>{data.items[doc.id]?.folder}</span>
                  <button
                    onClick={() =>
                      update(() => {
                        organize(doc.id, { trashed: false });
                        apply({ folder: "", tag: "", stars: false, query: "" });
                      })
                    }
                  >
                    {tr(lang, "Restaurer", "Restore")}
                  </button>
                </div>
              ))
            ))}
        </dialog>
      )}
    </>
  );
}
