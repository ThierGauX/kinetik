import { useMemo, useRef, useState } from "react";
import {
  createEmptyDocument,
  SAMPLE_WELCOME_DOCUMENT,
  type AsyncState,
  type KinetikDocument,
  type WorkspaceDocumentMeta,
} from "@kinetik/shared";

interface DocumentTemplate {
  readonly id: string;
  readonly tag: string;
  readonly title: string;
  readonly description: string;
  readonly build: () => KinetikDocument;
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
        title: "",
        subtitle: "",
        blocks: [
          {
            id: `blk-p-${Date.now()}`,
            type: "paragraph",
            content: "",
          },
        ],
      };
    },
  },
  {
    id: "tpl-welcome",
    tag: "02 / GUIDE",
    title: "Document d'accueil Kinetik",
    description:
      "Exemple complet avec texte riche, cellule Python et variable {{moyenne}}.",
    build: () => ({
      ...SAMPLE_WELCOME_DOCUMENT,
      id: `doc-${Date.now()}`,
      updatedAtIso: new Date().toISOString(),
    }),
  },
  {
    id: "tpl-tp-python",
    tag: "03 / LABO",
    title: "Note de cours / TP Python",
    description:
      "Objectifs en checklist, bloc de calcul scientifique et interprétation.",
    build: () => {
      const base = createEmptyDocument("editorial-paper");
      return {
        ...base,
        title: "TP — Simulation numérique",
        subtitle: "Méthodes numériques & visualisation Python",
        blocks: [
          {
            id: "tpl-tp-h1",
            type: "heading",
            level: 2,
            content: "Objectifs de la séance",
          },
          {
            id: "tpl-tp-t1",
            type: "listitem",
            listKind: "todo",
            checked: false,
            content: "Définir les paramètres initiaux du système",
          },
          {
            id: "tpl-tp-t2",
            type: "listitem",
            listKind: "todo",
            checked: false,
            content: "Exécuter la cellule Python et vérifier la convergence",
          },
          {
            id: "tpl-tp-py",
            type: "python",
            code: "import math\n\nn = 100\nsomme = sum(1 / (k * k) for k in range(1, n + 1))\nerreur = abs(somme - math.pi**2 / 6)\nprint(f'Approximation : {somme:.6f} (erreur = {erreur:.2e})')",
          },
          {
            id: "tpl-tp-p",
            type: "paragraph",
            content:
              "La somme partielle donne {{somme}} avec une erreur de {{erreur}}.",
          },
        ],
      };
    },
  },
  {
    id: "tpl-report",
    tag: "04 / RAPPORT",
    title: "Rapport d'analyse",
    description:
      "Structure éditoriale : résumé, jeu de données Python et conclusion.",
    build: () => {
      const base = createEmptyDocument("editorial-paper");
      return {
        ...base,
        title: "Rapport d'analyse",
        subtitle: "Synthèse expérimentale & indicateurs clés",
        blocks: [
          {
            id: "tpl-rep-q",
            type: "quote",
            content:
              "Résumé exécutif : renseignez ici la conclusion principale de l'étude.",
          },
          {
            id: "tpl-rep-h2",
            type: "heading",
            level: 2,
            content: "1. Données & calculs",
          },
          {
            id: "tpl-rep-py",
            type: "python",
            code: "mesures = [12.4, 13.1, 12.8, 13.5, 12.9]\nmoyenne = round(sum(mesures) / len(mesures), 2)\nmoyenne",
          },
          {
            id: "tpl-rep-p",
            type: "paragraph",
            content:
              "La moyenne observée sur l'échantillon est de =={{moyenne}}==.",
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
  readonly onSelectTemplate: (doc: KinetikDocument) => void;
  readonly onImportIpynb: (file: File) => void;
  readonly onRefreshDocs: () => void;
  readonly onClose: () => void;
}

export function DocumentHub({
  isOpen,
  workspaceDocsState,
  onSelectWorkspaceDoc,
  onSelectTemplate,
  onImportIpynb,
  onRefreshDocs,
  onClose,
}: DocumentHubProps) {
  const [query, setQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredTemplates = useMemo(() => {
    if (!normalizedQuery) return DOCUMENT_TEMPLATES;
    return DOCUMENT_TEMPLATES.filter(
      (tpl) =>
        tpl.title.toLowerCase().includes(normalizedQuery) ||
        tpl.description.toLowerCase().includes(normalizedQuery) ||
        tpl.tag.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const filteredDocs = useMemo(() => {
    if (workspaceDocsState.status !== "success") return [];
    if (!normalizedQuery) return workspaceDocsState.data;
    return workspaceDocsState.data.filter((doc) =>
      (doc.title || "Sans titre").toLowerCase().includes(normalizedQuery)
    );
  }, [workspaceDocsState, normalizedQuery]);

  if (!isOpen) return null;

  return (
    <main className="kinetik-appear mx-auto w-full max-w-[1040px] px-4 py-10 sm:px-8">
      <div className="border border-rule-strong bg-paper p-7 sm:p-12">
        {/* En-tête technique */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 font-mono text-[11px] tracking-[0.1em] text-ink-muted uppercase">
          <span>01 / BIBLIOTHÈQUE &amp; TEMPLATES</span>
          <button
            type="button"
            onClick={onClose}
            className="border border-rule-strong bg-paper px-3 py-1 text-ink transition hover:bg-volt"
          >
            RETOUR À LA FEUILLE →
          </button>
        </div>
        <div className="h-px w-full bg-rule-strong" />

        <div className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-4xl">
              Ouvrir un document ou démarrer un template
            </h1>
            <p className="mt-2 text-sm text-ink-muted">
              Choisissez un document enregistré dans votre espace de travail ou
              créez une nouvelle feuille à partir d&apos;un modèle.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".ipynb"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportIpynb(file);
                  e.target.value = "";
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="border border-rule-strong bg-paper px-3.5 py-2 font-mono text-[11px] font-semibold text-ink uppercase transition hover:bg-volt"
            >
              IMPORTER .IPYNB
            </button>
          </div>
        </div>

        {/* Barre de recherche rapide */}
        <div className="mt-6">
          <label htmlFor="hub-search" className="sr-only">
            Rechercher un document ou un template
          </label>
          <input
            id="hub-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un document ou un template…"
            className="w-full border border-rule-strong bg-subtle px-4 py-2.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:bg-paper"
          />
        </div>

        {/* Section 1 : Mes documents */}
        <section aria-label="Mes documents" className="mt-10">
          <div className="flex items-center justify-between border-b border-rule pb-2">
            <h2 className="font-mono text-xs font-semibold tracking-[0.08em] text-ink uppercase">
              MES DOCUMENTS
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
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-24 animate-pulse border border-rule bg-subtle" />
              <div className="h-24 animate-pulse border border-rule bg-subtle" />
            </div>
          ) : workspaceDocsState.status === "error" ? (
            <div className="mt-4 border border-dashed border-rule-strong bg-subtle p-5 font-mono text-xs text-ink-muted">
              Sidecar Python hors-ligne — lancez{" "}
              <code className="bg-paper px-1.5 py-0.5 font-semibold text-ink">
                npm run dev:engine
              </code>{" "}
              pour accéder aux documents enregistrés sur disque.
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="mt-4 border border-dashed border-rule p-5 text-sm text-ink-muted">
              {normalizedQuery
                ? `Aucun document ne correspond à « ${query} ».`
                : "Aucun document enregistré pour l'instant. Sélectionnez un template ci-dessous pour commencer."}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDocs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onSelectWorkspaceDoc(doc.id)}
                  className="group flex flex-col justify-between border border-rule-strong bg-paper p-4 text-left transition hover:bg-volt"
                >
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.08em] text-ink-muted uppercase">
                      {doc.blockCount} BLOC(S)
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-base font-bold text-ink">
                      {doc.title || "Sans titre"}
                    </p>
                  </div>
                  <p className="mt-4 font-mono text-[10px] text-ink-muted">
                    {new Date(doc.updatedAtIso).toLocaleDateString("fr-FR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Section 2 : Templates */}
        <section aria-label="Templates" className="mt-12">
          <div className="border-b border-rule pb-2">
            <h2 className="font-mono text-xs font-semibold tracking-[0.08em] text-ink uppercase">
              TEMPLATES
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onSelectTemplate(tpl.build())}
                className="group flex flex-col justify-between border border-rule-strong bg-subtle p-5 text-left transition hover:bg-volt"
              >
                <div>
                  <span className="font-mono text-[10px] tracking-[0.08em] text-ink-muted uppercase">
                    {tpl.tag}
                  </span>
                  <h3 className="mt-1.5 text-lg font-bold text-ink">
                    {tpl.title}
                  </h3>
                  <p className="mt-1 text-sm text-ink-secondary">
                    {tpl.description}
                  </p>
                </div>
                <span className="mt-4 font-mono text-[11px] font-semibold text-ink uppercase">
                  UTILISER CE TEMPLATE →
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
