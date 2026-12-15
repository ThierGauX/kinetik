import { Cockpit } from "./Cockpit";
import { Planner } from "./Planner";
import { spacePrefix, spacesKey, currentSpaceKey } from "../services/profile";
import { engineClient } from "../services/engineClient";
import { evaluateCellValue, resolveCells, tablesOf } from "../services/cells";
import { integralTemplate } from "../services/integrals";
import { LatexRenderer } from "./LatexRenderer";
import { LibraryTools } from "./LibraryTools";
import { library, matchLibraryQuery } from "../services/library";
import { FileText, Lock, RefreshCw, Search, Star } from "lucide-react";
import { gallery } from "../services/templates";
import { preference, remember } from "../services/preferences";
import { tr, useLanguage } from "../services/i18n";
import { memo, useEffect, useRef, useState } from "react";
import {
  createEmptyDocument,
  SAMPLE_WELCOME_DOCUMENT,
  type AsyncState,
  type KinetikDocument,
  type WorkspaceDocumentMeta,
} from "@kinetik/shared";

export function readTemplates(): KinetikDocument[] {
  try {
    const items = JSON.parse(preference("templates") || "[]");
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

async function resetKinetik() {
  try {
    const documents = await engineClient.listWorkspaceDocs().catch(() => null);
    const scope = documents
      ? "Le moteur Python partage ses fichiers entre profils. " +
        documents.length +
        " fichier(s) du moteur seront aussi supprimés."
      : "Moteur Python inaccessible. Ses fichiers éventuels resteront sur le disque et pourront réapparaître à la reconnexion.";
    if (
      !window.confirm(
        "Tout réinitialiser ? Les documents, réglages, espaces et historiques de ce profil seront effacés définitivement. " +
          scope,
      )
    )
      return;
    const base = spacePrefix("");
    const prefixes = new Set([base]);
    for (const space of JSON.parse(localStorage.getItem(spacesKey) || "[]")) {
      if (typeof space?.id === "string") prefixes.add(spacePrefix(space.id));
    }
    const keys = [spacesKey, currentSpaceKey];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(base)) continue;
      const match = /^(space:[^:]+:)?kinetik[._]/.exec(key.slice(base.length));
      if (match) {
        keys.push(key);
        prefixes.add(base + (match[1] ?? ""));
      }
    }
    const names = new Set(
      [...prefixes].map((prefix) => prefix + "kinetik.versions"),
    );
    for (const doc of documents ?? []) {
      if (!(await engineClient.deleteWorkspaceDoc(doc.id)))
        throw Error("Échec de suppression dans le moteur Python.");
    }
    await Promise.all(
      [...names].map(
        (name) =>
          new Promise<void>((resolve, reject) => {
            const request = indexedDB.deleteDatabase(name);
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
            request.onblocked = () =>
              reject(
                new Error("Fermez les autres fenêtres Kinetik puis réessayez."),
              );
          }),
      ),
    );
    for (const key of keys) localStorage.removeItem(key);
    window.location.reload();
  } catch (error) {
    window.alert(
      `Réinitialisation incomplète. ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

interface DocumentTemplate {
  readonly id: string;
  readonly tag: string;
  readonly title: string;
  readonly description: string;
  readonly build: () => KinetikDocument;
}

function makeFreshId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const DOCUMENT_TEMPLATES: readonly DocumentTemplate[] = [
  {
    id: "tpl-blank",
    tag: "01 / VIERGE",
    title: "Feuille vierge",
    description: "Page blanche minimaliste prête pour l'écriture et le code.",
    build: () => {
      const doc = createEmptyDocument("editorial-paper");
      return {
        ...doc,
        id: makeFreshId("doc"),
        title: "Nouveau document",
        subtitle: "",
        blocks: [
          {
            id: makeFreshId("blk-p"),
            type: "paragraph",
            content: "",
          },
        ],
      };
    },
  },
  {
    id: "tpl-excel",
    tag: "02 / TABLEUR",
    title: "Budget & Tableur Excel",
    description:
      "Feuille de calcul interactive avec formules =SUM(), =AVG() et totaux.",
    build: () => {
      const base = createEmptyDocument("editorial-paper");
      return {
        ...base,
        id: makeFreshId("doc"),
        title: "Suivi Budget & Dépenses",
        subtitle: "Tableur interactif avec formules Excel en direct",
        blocks: [
          {
            id: makeFreshId("blk-h"),
            type: "heading",
            level: 2,
            content: "Tableau de calcul",
          },
          {
            id: makeFreshId("blk-t"),
            type: "table",
            headers: ["Poste", "Quantité", "Prix unitaire (€)", "Total (€)"],
            rows: [
              ["Serveur / Cloud", "1", "24", "=B1*C1"],
              ["Matériel Labo", "3", "45", "=B2*C2"],
              ["Licences", "2", "18", "=B3*C3"],
              ["TOTAL GÉNÉRAL", "=SUM(B1:B3)", "=AVG(C1:C3)", "=SUM(D1:D3)"],
            ],
          },
          {
            id: makeFreshId("blk-p"),
            type: "paragraph",
            content:
              "Cliquez sur n'importe quelle cellule pour modifier sa valeur ou sa formule (`=SUM(D1:D3)`).",
          },
        ],
      };
    },
  },
  {
    id: "tpl-welcome",
    tag: "03 / GUIDE",
    title: "Document d'accueil Kinetik",
    description:
      "Exemple complet avec texte riche, cellule Python et variable {{moyenne}}.",
    build: () => ({
      ...SAMPLE_WELCOME_DOCUMENT,
      id: makeFreshId("doc"),
      updatedAtIso: new Date().toISOString(),
    }),
  },
  {
    id: "tpl-tp-python",
    tag: "04 / LABO",
    title: "Note de cours / TP Python",
    description:
      "Objectifs en checklist, bloc de calcul scientifique et interprétation.",
    build: () => {
      const base = createEmptyDocument("editorial-paper");
      return {
        ...base,
        id: makeFreshId("doc"),
        title: "TP — Simulation numérique",
        subtitle: "Méthodes numériques & visualisation Python",
        blocks: [
          {
            id: makeFreshId("blk-h"),
            type: "heading",
            level: 2,
            content: "Objectifs de la séance",
          },
          {
            id: makeFreshId("blk-t1"),
            type: "listitem",
            listKind: "todo",
            checked: false,
            content: "Définir les paramètres initiaux du système",
          },
          {
            id: makeFreshId("blk-t2"),
            type: "listitem",
            listKind: "todo",
            checked: false,
            content: "Exécuter la cellule Python et vérifier la convergence",
          },
          {
            id: makeFreshId("blk-py"),
            type: "python",
            code: "import math\n\nn = 100\nsomme = sum(1 / (k * k) for k in range(1, n + 1))\nerreur = abs(somme - math.pi**2 / 6)\nprint(f'Approximation : {somme:.6f} (erreur = {erreur:.2e})')",
          },
          {
            id: makeFreshId("blk-p"),
            type: "paragraph",
            content:
              "La somme partielle donne {{somme}} avec une erreur de {{erreur}}.",
          },
        ],
      };
    },
  },
];

interface DocumentHubProps {
  readonly isOpen: boolean;
  readonly workspaceDocsState: AsyncState<readonly WorkspaceDocumentMeta[]>;
  readonly onSelectWorkspaceDoc: (docId: string) => void;
  readonly onExportDocPdf: (docId: string) => void;
  readonly onRenameDoc: (docId: string, newTitle: string) => void;
  readonly onDeleteDoc: (docId: string) => void;
  readonly onDuplicateDoc: (docId: string) => void;
  readonly onSetDocPin: (docId: string, pinCode?: string) => void;
  readonly onSelectTemplate: (doc: KinetikDocument) => void;
  readonly onImportIpynb: (file: File) => void;
  readonly onImportMarkdown: (file: File) => void;
  readonly onBackupExport: () => void;
  readonly onBackupImport: (file: File) => void;
  readonly onRefreshDocs: () => void;
  readonly onClose: () => void;
}

function localDate(value: string) {
  const d = new Date(value);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function DocumentHub({
  isOpen,
  workspaceDocsState,
  onSelectWorkspaceDoc,
  onExportDocPdf,
  onRenameDoc,
  onDeleteDoc,
  onDuplicateDoc,
  onSetDocPin,
  onSelectTemplate,
  onImportIpynb,
  onImportMarkdown,
  onBackupExport,
  onBackupImport,
  onRefreshDocs,
  onClose,
}: DocumentHubProps) {
  const [date, setDate] = useState("");
  const [query, setQuery] = useState("");
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pinModalDoc, setPinModalDoc] = useState<WorkspaceDocumentMeta | null>(
    null,
  );
  const [pinInput, setPinInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mdInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const [category, setCategory] = useState("Tout");
  const [preview, setPreview] = useState<KinetikDocument | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(preference("favorites") || "[]");
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  });
  const [lang] = useLanguage();
  const [onlyStars, setOnlyStars] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [personal, setPersonal] = useState(readTemplates);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]") &&
        !pinModalDoc
      ) {
        e.preventDefault();
        search.current?.focus();
        search.current?.select();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [pinModalDoc]);
  const matches = matchLibraryQuery(query);
  const previewTables = tablesOf(preview?.blocks ?? []);
  const templates = [
    ...personal.map((doc, index) => ({
      id: doc.id,
      group: Math.max(
        0,
        [
          "Études",
          "Code",
          "Organisation",
          "Finance",
          "Création",
          "Travail",
        ].indexOf(doc.collection ?? "Création"),
      ),
      index,
      title: doc.title,
      description: doc.subtitle,
      tag: "Mes modèles",
      build: () => ({
        ...doc,
        id: makeFreshId("doc"),
        updatedAtIso: new Date().toISOString(),
      }),
    })),
    integralTemplate,
    ...gallery,
    ...DOCUMENT_TEMPLATES.slice(1).map((tpl, index) => ({
      ...tpl,
      group: 1,
      index,
      tag: "Kinetik",
    })),
  ];
  const selection = templates.filter(
    (t) =>
      (category === "Tout" || category === t.tag) &&
      matches(t.title + " " + t.description + " " + t.tag),
  );
  const docs =
    workspaceDocsState.status === "success" ? workspaceDocsState.data : [];
  const [folder, setFolder] = useState("");
  const [tag, setTag] = useState("");
  const { items } = library();
  const filteredDocs = docs
    .filter(
      (d) =>
        !items[d.id]?.trashed &&
        (!folder ||
          items[d.id]?.folder === folder ||
          items[d.id]?.folder.startsWith(folder + "/")) &&
        (!tag || items[d.id]?.tags.includes(tag)),
    )
    .filter(
      (d) =>
        (!date || localDate(d.updatedAtIso) === date) &&
        matches(
          [
            d.title || "Sans titre",
            items[d.id]?.folder,
            ...(items[d.id]?.tags ?? []),
          ].join(" "),
        ) &&
        (!onlyStars || favorites.includes(d.id)),
    )
    .sort(
      (a, b) =>
        Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)),
    );
  const available = docs.filter((d) => !items[d.id]?.trashed);
  const recentId = preference("last");
  const latest = available.find((d) => d.id === recentId) ?? available[0];
  const normalizedQuery = query.trim();
  if (!isOpen) return null;
  const commitRename = (id: string) => {
    if (editingTitle.trim()) onRenameDoc(id, editingTitle.trim());
    setEditingDocId(null);
  };
  return (
    <main className="hub">
      <section className="welcome">
        <div>
          <small>
            {new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </small>
          <h1>
            {tr(lang, "Bonjour", "Hello")} <em>{preference("name")}</em>
            <b>.</b>
          </h1>
          <div className="tools">
            <button
              className="primary"
              onClick={() => onSelectTemplate(DOCUMENT_TEMPLATES[0]!.build())}
            >
              {tr(lang, "+ Nouveau document", "+ New document")}
            </button>
            <button
              onClick={() =>
                document.getElementById("gallery")?.scrollIntoView()
              }
            >
              {tr(lang, "Explorer les modèles ↓", "Browse templates ↓")}
            </button>
            <button type="button" onClick={() => void resetKinetik()}>
              Tout réinitialiser
            </button>
            <Cockpit
              docs={available}
              open={onSelectWorkspaceDoc}
              create={onSelectTemplate}
            />
            <Planner
              docs={available}
              open={onSelectWorkspaceDoc}
              english={lang === "en"}
            />
            <button onClick={() => fileInputRef.current?.click()}>
              {tr(lang, "Importer .ipynb", "Import .ipynb")}
            </button>
            <button onClick={() => mdInputRef.current?.click()}>
              {tr(lang, "Importer .md", "Import .md")}
            </button>
            <button onClick={onBackupExport}>
              {tr(lang, "Sauvegarder tout", "Export backup")}
            </button>
            <button onClick={() => backupInputRef.current?.click()}>
              {tr(lang, "Restaurer", "Restore backup")}
            </button>
            <input
              type="file"
              hidden
              accept=".ipynb"
              ref={fileInputRef}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportIpynb(f);
                e.target.value = "";
              }}
            />
            <input
              type="file"
              hidden
              accept=".md,.markdown,.txt"
              ref={mdInputRef}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportMarkdown(f);
                e.target.value = "";
              }}
            />
            <input
              type="file"
              hidden
              accept=".json,.kntk-backup.json"
              ref={backupInputRef}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onBackupImport(f);
                e.target.value = "";
              }}
            />
          </div>
        </div>
        <svg viewBox="-180 -150 360 300" aria-hidden="true">
          {Array.from({ length: 26 }, (_, i) => (
            <ellipse
              key={i}
              cx={i * 3 - 38}
              cy={0}
              rx="65"
              ry="129"
              transform={`rotate(${i * 5 - 60})`}
            />
          ))}
        </svg>
      </section>
      <div className="tools overview">
        <b>
          {available.length} {tr(lang, "feuilles", "sheets")}
        </b>
        <span>
          {available.reduce((sum, d) => sum + d.blockCount, 0)}{" "}
          {tr(lang, "blocs", "blocks")}
        </span>
        <label>
          {tr(lang, "Modifié le", "Updated on")}{" "}
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        {date && <button onClick={() => setDate("")}>Toutes les dates</button>}
        {latest && (
          <button onClick={() => onSelectWorkspaceDoc(latest.id)}>
            {tr(lang, "Continuer", "Continue")} · {latest.title} ↗
          </button>
        )}
      </div>
      <div className="tools toolbar">
        <label>
          <Search size={16} />
          <input
            ref={search}
            type="search"
            placeholder={tr(
              lang,
              "Documents et modèles…",
              "Documents & templates…",
            )}
            aria-label={tr(lang, "Rechercher", "Search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd>Ctrl K</kbd>
        </label>
        <button onClick={onClose}>
          {tr(lang, "Feuille active ↗", "Active sheet ↗")}
        </button>
        <button
          aria-label={tr(lang, "Actualiser", "Refresh")}
          onClick={onRefreshDocs}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      <div className="tools">
        <h2>{tr(lang, "Mes documents", "My documents")}</h2>
        <button
          aria-pressed={onlyStars}
          onClick={() => setOnlyStars(!onlyStars)}
        >
          {tr(lang, "★ Favoris", "★ Favorites")}
        </button>
        <button onClick={() => setExpanded(!expanded)}>
          {expanded
            ? tr(lang, "Réduire", "Collapse")
            : tr(lang, "Gérer tout", "Manage all")}{" "}
          ({filteredDocs.length})
        </button>
      </div>
      <LibraryTools
        docs={docs}
        filter={{ folder, tag, query, stars: onlyStars }}
        refresh={onRefreshDocs}
        apply={(f) => {
          setDate("");
          setFolder(f.folder);
          setTag(f.tag);
          setQuery(f.query);
          setOnlyStars(f.stars);
        }}
      />
      {!expanded && (
        <div className="recent">
          {filteredDocs
            .slice(
              0,
              date || query || tag || folder || onlyStars ? undefined : 4,
            )
            .map((doc) => (
              <div key={doc.id}>
                <button
                  className="doc-open"
                  onClick={() => onSelectWorkspaceDoc(doc.id)}
                >
                  {doc.hasPin ? <Lock size={19} /> : <FileText size={19} />}
                  <strong>{doc.title || "Sans titre"}</strong>
                  {items[doc.id] && (
                    <span>
                      {items[doc.id]?.folder}{" "}
                      {items[doc.id]?.tags.map((t) => "#" + t).join(" ")}
                    </span>
                  )}
                  <span>
                    {new Date(doc.updatedAtIso).toLocaleDateString("fr-FR")} ·{" "}
                    {doc.blockCount} blocs
                  </span>
                </button>
                <button
                  aria-label={"Favori " + doc.title}
                  aria-pressed={favorites.includes(doc.id)}
                  className="star"
                  onClick={() => {
                    const next = favorites.includes(doc.id)
                      ? favorites.filter((id) => id !== doc.id)
                      : [doc.id, ...favorites];
                    setFavorites(next);
                    remember("favorites", JSON.stringify(next));
                  }}
                >
                  <Star
                    size={16}
                    fill={favorites.includes(doc.id) ? "currentColor" : "none"}
                  />
                </button>
              </div>
            ))}
          {!filteredDocs.length && (
            <p>
              {workspaceDocsState.status === "loading"
                ? "Chargement…"
                : "Aucun document trouvé."}
            </p>
          )}
        </div>
      )}
      {expanded && (
        <div className="manage">
          <section aria-label="Liste des documents" className="mt-8">
            <div className="flex items-center justify-between border-b border-rule-strong pb-2">
              <h2 className="font-mono text-xs font-semibold tracking-[0.08em] text-ink uppercase">
                MES DOCUMENTS ({filteredDocs.length})
              </h2>
              <button
                type="button"
                onClick={onRefreshDocs}
                className="font-mono text-[11px] text-ink-muted uppercase hover:text-ink"
              >
                ACTUALISER ↻
              </button>
            </div>

            {workspaceDocsState.status === "loading" ||
            workspaceDocsState.status === "idle" ? (
              <div className="mt-3 space-y-2">
                <div className="h-14 animate-pulse border border-rule bg-subtle" />
                <div className="h-14 animate-pulse border border-rule bg-subtle" />
              </div>
            ) : filteredDocs.length === 0 ? (
              <div className="mt-4 border border-dashed border-rule p-6 text-sm text-ink-muted">
                {normalizedQuery
                  ? `Aucun document ne correspond à « ${query} ».`
                  : "Aucun document enregistré. Cliquez sur « + NOUVEAU DOCUMENT » ou choisissez un template ci-dessous."}
              </div>
            ) : (
              <ul className="divide-y divide-rule border-b border-rule-strong">
                {filteredDocs.map((doc) => {
                  const isRenaming = editingDocId === doc.id;
                  const isConfirmingDelete = confirmDeleteId === doc.id;

                  return (
                    <li
                      key={doc.id}
                      className="flex flex-col gap-3 py-3.5 transition hover:bg-subtle/60 sm:flex-row sm:items-center sm:justify-between sm:px-2"
                    >
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              commitRename(doc.id);
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Escape") {
                                  setEditingDocId(null);
                                }
                              }}
                              className="w-full max-w-md border border-rule-strong bg-paper px-2.5 py-1 text-sm font-semibold text-ink"
                            />
                            <button
                              type="submit"
                              className="border border-rule-strong bg-volt px-2.5 py-1 font-mono text-[11px] font-semibold text-volt-ink uppercase"
                            >
                              OK
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDocId(null)}
                              className="font-mono text-[11px] text-ink-muted uppercase hover:text-ink"
                            >
                              ANNULER
                            </button>
                          </form>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => onSelectWorkspaceDoc(doc.id)}
                              className="truncate text-left text-base font-bold text-ink underline-offset-4 hover:underline"
                            >
                              {doc.title || "Sans titre"}
                            </button>
                            {doc.hasPin && (
                              <span className="border border-rule-strong bg-volt px-1.5 py-0.5 font-mono text-[10px] font-semibold text-volt-ink uppercase">
                                PIN
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-ink-muted">
                              {doc.blockCount} bloc(s) ·{" "}
                              {new Date(doc.updatedAtIso).toLocaleDateString(
                                "fr-FR",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                },
                              )}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Actions par ligne */}
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] uppercase">
                        <button
                          type="button"
                          onClick={() => onSelectWorkspaceDoc(doc.id)}
                          className="border border-rule-strong bg-ink px-2.5 py-1 font-semibold text-paper transition hover:bg-volt hover:text-ink"
                        >
                          OUVRIR
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDocId(doc.id);
                            setEditingTitle(doc.title || "Sans titre");
                          }}
                          className="border border-rule bg-paper px-2.5 py-1 text-ink transition hover:border-rule-strong hover:bg-subtle"
                        >
                          RENOMMER
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportDocPdf(doc.id)}
                          className="border border-rule bg-paper px-2.5 py-1 text-ink transition hover:border-rule-strong hover:bg-volt"
                        >
                          PDF ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPinModalDoc(doc);
                            setPinInput("");
                          }}
                          className="border border-rule bg-paper px-2.5 py-1 text-ink transition hover:border-rule-strong hover:bg-subtle"
                        >
                          {doc.hasPin ? "MODIFIER PIN" : "CODE PIN"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateDoc(doc.id)}
                          className="border border-rule bg-paper px-2.5 py-1 text-ink-muted transition hover:border-rule-strong hover:text-ink"
                        >
                          DUPLIQUER
                        </button>
                        {isConfirmingDelete ? (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              onDeleteDoc(doc.id);
                            }}
                            className="border border-rule-strong bg-danger px-2.5 py-1 font-semibold text-paper"
                          >
                            VERS LA CORBEILLE ?
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(doc.id)}
                            className="border border-rule bg-paper px-2.5 py-1 text-ink-muted transition hover:border-danger hover:text-danger"
                          >
                            SUPPRIMER
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
      <section id="gallery">
        <h2>
          Galerie de modèles <sup>{selection.length}</sup>
        </h2>
        <div className="tools filters">
          {["Tout", ...new Set(templates.map((t) => t.tag))].map((tag) => (
            <button
              key={tag}
              aria-pressed={category === tag}
              onClick={() => setCategory(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
        {!selection.length && (
          <div role="status" className="tools">
            <span>
              {tr(lang, "Aucun modèle trouvé.", "No matching templates.")}
            </span>
            <button
              onClick={() => {
                setCategory("Tout");
                setQuery("");
                search.current?.focus();
              }}
            >
              {tr(lang, "Réinitialiser la recherche", "Reset search")}
            </button>
          </div>
        )}
        <div className="covers">
          {selection.map((tpl, i) => (
            <div key={tpl.id}>
              <button
                className={"cover g" + tpl.group}
                style={{ animationDelay: Math.min(i, 8) * 35 + "ms" }}
                onClick={(e) => {
                  const bounds = e.currentTarget.getBoundingClientRect();
                  const modal = document.documentElement;
                  modal.style.setProperty(
                    "--from-x",
                    bounds.left + bounds.width / 2 - innerWidth / 2 + "px",
                  );
                  modal.style.setProperty(
                    "--from-y",
                    bounds.top + bounds.height / 2 - innerHeight / 2 + "px",
                  );
                  setPreview(tpl.build());
                }}
              >
                <small>
                  {tpl.tag} / {String(tpl.index + 1).padStart(2, "0")}{" "}
                  <span>↗</span>
                </small>
                <strong>{tpl.title}</strong>
                <CoverArt variant={(tpl.group + tpl.index) % 6} />
              </button>
              <p>{tpl.description}</p>
              {tpl.tag === "Mes modèles" && (
                <button
                  onClick={() => {
                    if (!confirm("Retirer ce modèle de la galerie ?")) return;
                    const next = personal.filter((doc) => doc.id !== tpl.id);
                    if (remember("templates", JSON.stringify(next))) {
                      setPersonal(next);
                      setCategory("Tout");
                    }
                  }}
                >
                  Retirer le modèle
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
      {preview && (
        <dialog
          className="inspector model-preview"
          data-collection={preview.collection}
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => setPreview(null)}
        >
          <div className="tools">
            <button onClick={() => setPreview(null)}>← Retour</button>
            <button
              className="primary"
              onClick={() => onSelectTemplate(preview)}
            >
              Utiliser ce modèle →
            </button>
          </div>
          <h2>{preview.title}</h2>
          <em>{preview.subtitle}</em>
          {preview.blocks.map((b) => {
            if (b.type === "table")
              return (
                <div className="overflow-auto" key={b.id}>
                  <table>
                    {[b.headers, ...b.rows].map((row, i) => (
                      <tbody key={i}>
                        <tr>
                          {row.map((v, k) => (
                            <td key={k}>
                              {i ? evaluateCellValue(v, b.rows) : v}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    ))}
                  </table>
                </div>
              );
            if (b.type === "image")
              return <img key={b.id} src={b.src} alt={b.caption} />;
            if (b.type === "latex")
              return (
                <LatexRenderer
                  key={b.id}
                  expression={b.expression}
                  displayMode
                />
              );
            if (b.type === "flashcard")
              return (
                <details key={b.id}>
                  <summary>{b.question}</summary>
                  {b.answer}
                </details>
              );
            if (
              b.type === "python" ||
              b.type === "javascript" ||
              b.type === "sql"
            )
              return <pre key={b.id}>{b.code}</pre>;
            if (b.type === "heading")
              return (
                <h3 key={b.id}>{resolveCells(b.content, previewTables)}</h3>
              );
            if ("content" in b)
              return (
                <p key={b.id}>
                  {b.type === "listitem"
                    ? b.listKind === "todo"
                      ? "☐ "
                      : "• "
                    : b.type === "quote"
                      ? "❝ "
                      : ""}
                  {resolveCells(b.content, previewTables)}
                </p>
              );
            return <hr key={b.id} />;
          })}
        </dialog>
      )}
      {/* Modale de configuration du Code PIN */}
      {pinModalDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configurer le code PIN"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-sm border border-rule-strong bg-paper p-6 shadow-[6px_6px_0_0_#111111]">
            <p className="font-mono text-[11px] tracking-[0.08em] text-ink-muted uppercase">
              PROTECTION PAR CODE PIN
            </p>
            <h2 className="mt-1 text-lg font-bold text-ink">
              {pinModalDoc.title || "Sans titre"}
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Code de 4 à 8 caractères demandé à l’ouverture. Le fichier et le
              code restent en clair sur cet appareil.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (pinInput.trim().length >= 4) {
                  onSetDocPin(pinModalDoc.id, pinInput.trim());
                  setPinModalDoc(null);
                }
              }}
              className="mt-4 space-y-4"
            >
              <input
                type="password"
                autoFocus
                minLength={4}
                maxLength={8}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Ex: 1234"
                className="w-full border border-rule-strong bg-subtle px-3 py-2 font-mono text-sm tracking-widest text-ink focus:bg-paper"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase">
                {pinModalDoc.hasPin ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSetDocPin(pinModalDoc.id, undefined);
                      setPinModalDoc(null);
                    }}
                    className="border border-danger px-2.5 py-1.5 text-danger hover:bg-danger hover:text-paper"
                  >
                    RETIRER LE PIN
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPinModalDoc(null)}
                    className="border border-rule px-3 py-1.5 text-ink-muted hover:border-rule-strong hover:text-ink"
                  >
                    ANNULER
                  </button>
                  <button
                    type="submit"
                    disabled={pinInput.trim().length < 4}
                    className="border border-rule-strong bg-volt px-3 py-1.5 font-semibold text-volt-ink disabled:opacity-40"
                  >
                    ENREGISTRER
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

const CoverArt = memo(function CoverArt({ variant }: { variant: number }) {
  return (
    <svg viewBox="-120 -90 240 180" aria-hidden="true">
      {Array.from({ length: 15 }, (_, j) => {
        const r = 13 + j * 6;
        switch (variant) {
          case 0:
            return (
              <circle
                key={j}
                style={{ "--line": j } as React.CSSProperties}
                cx={j * 4 - 30}
                cy={0}
                r={r}
              />
            );
          case 1:
            return (
              <path
                key={j}
                style={{ "--line": j } as React.CSSProperties}
                d={`M-120 ${j * 9 - 50} Q-60 ${-160 + j * 8} 0 ${j * 8 - 40} T120 ${j * 8 - 80}`}
              />
            );
          case 2:
            return (
              <rect
                key={j}
                style={{ "--line": j } as React.CSSProperties}
                x={-r}
                y={-r}
                width={2 * r}
                height={2 * r}
                transform={`rotate(${j * 4})`}
              />
            );
          case 3:
            return (
              <path
                key={j}
                style={{ "--line": j } as React.CSSProperties}
                d={`M-120 90 L${j * 14 - 115} -75 L120 90`}
              />
            );
          case 4:
            return (
              <ellipse
                key={j}
                style={{ "--line": j } as React.CSSProperties}
                rx="105"
                ry="32"
                transform={`rotate(${j * 12})`}
              />
            );
          default:
            return (
              <rect
                key={j}
                style={{ "--line": j } as React.CSSProperties}
                x={j * 12 - 95}
                y={-r + 20}
                width="6"
                height={r * 2}
                fill="currentColor"
              />
            );
        }
      })}
    </svg>
  );
});
