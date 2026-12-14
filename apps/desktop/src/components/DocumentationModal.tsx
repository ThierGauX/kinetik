import { useMemo, useState } from "react";
import { BookOpen, Search, X } from "lucide-react";
import { tr, useLanguage } from "../services/i18n";

interface DocArticle {
  id: string;
  titleFr: string;
  titleEn: string;
  summaryFr: string;
  summaryEn: string;
  itemsFr: { label: string; detail: string; code?: string }[];
  itemsEn: { label: string; detail: string; code?: string }[];
}

const DOC_SECTIONS: DocArticle[] = [
  {
    id: "getting-started",
    titleFr: "1. Premiers pas & clavier",
    titleEn: "1. Getting started & keyboard",
    summaryFr:
      "Kinetik est conçu pour écrire, calculer et organiser sans quitter le clavier.",
    summaryEn:
      "Kinetik is designed for writing, computing, and organizing without leaving the keyboard.",
    itemsFr: [
      {
        label: "Menu rapide /",
        detail: "Tape / au début d’une ligne pour insérer un bloc (titre, maths, Python, tableau, Kanban, carte de révision).",
        code: "/math  ·  /py  ·  /excel  ·  /kanban",
      },
      {
        label: "Palette de commandes",
        detail: "Appuie sur Ctrl + K (ou Cmd + K sur Mac) pour lancer n’importe quelle action, rechercher, dicter ou exporter.",
        code: "Ctrl / Cmd + K",
      },
      {
        label: "Reprise exacte au curseur",
        detail: "Ferme un document au milieu d’une phrase : Kinetik te replace exactement au même mot à la réouverture.",
      },
      {
        label: "Annuler / Rétablir global",
        detail: "Historique complet sur toute la feuille (texte, formules, déplacement de blocs).",
        code: "Ctrl / Cmd + Z  ·  Shift + Z",
      },
    ],
    itemsEn: [
      {
        label: "Quick / slash menu",
        detail: "Type / on any line to insert headings, LaTeX math, Python, tables, Kanban boards, or flashcards.",
        code: "/math  ·  /py  ·  /excel  ·  /kanban",
      },
      {
        label: "Command palette",
        detail: "Press Ctrl + K (or Cmd + K on Mac) to trigger any action, search, dictate, or export.",
        code: "Ctrl / Cmd + K",
      },
      {
        label: "Exact cursor resume",
        detail: "Close a document mid-sentence and Kinetik brings you back to the exact same word.",
      },
      {
        label: "Global Undo / Redo",
        detail: "Full sheet-wide undo/redo across text, formulas, and block moves.",
        code: "Ctrl / Cmd + Z  ·  Shift + Z",
      },
    ],
  },
  {
    id: "blocks",
    titleFr: "2. Blocs, maths & schémas",
    titleEn: "2. Blocks, math & diagrams",
    summaryFr:
      "Combine texte éditorial, équations LaTeX, diagrammes Mermaid, images locales et sections repliables.",
    summaryEn:
      "Mix editorial text, LaTeX equations, Mermaid diagrams, local images, and collapsible sections.",
    itemsFr: [
      {
        label: "Équations LaTeX",
        detail: "Formules en ligne avec $...$ ou en bloc complet via /maths.",
        code: "$$\\int_a^b f(x)\\,dx = F(b) - F(a)$$",
      },
      {
        label: "Diagrammes Mermaid",
        detail: "Crée des organigrammes, séquences ou graphes directement en texte.",
        code: "graph LR; A[Entrée] --> B[Calcul] --> C[Sortie]",
      },
      {
        label: "Images locales & copier-coller",
        detail: "Colle une capture d’écran (Ctrl/Cmd + V) directement dans la feuille, redimensionne-la et ajoute une légende.",
      },
      {
        label: "Sections repliables",
        detail: "Replie de longs chapitres pour garder ton document lisible ; l’état replié est conservé.",
      },
    ],
    itemsEn: [
      {
        label: "LaTeX equations",
        detail: "Inline math with $...$ or display blocks with /maths.",
        code: "$$\\int_a^b f(x)\\,dx = F(b) - F(a)$$",
      },
      {
        label: "Mermaid diagrams",
        detail: "Author flowcharts, sequence diagrams, or graphs as plain text.",
        code: "graph LR; A[Input] --> B[Compute] --> C[Output]",
      },
      {
        label: "Local images & paste",
        detail: "Paste screenshots (Ctrl/Cmd + V) directly into your sheet, resize them, and add captions.",
      },
      {
        label: "Collapsible sections",
        detail: "Fold long chapters to keep documents tidy; collapsed state persists across restarts.",
      },
    ],
  },
  {
    id: "python",
    titleFr: "3. Python hors-ligne",
    titleEn: "3. Offline Python",
    summaryFr:
      "Exécute du code Python 3.12 scientifique sans connexion internet, avec graphiques intégrés.",
    summaryEn:
      "Run scientific Python 3.12 completely offline with inline charts and graphics.",
    itemsFr: [
      {
        label: "Bibliothèques préinstallées",
        detail: "NumPy, Matplotlib, Pandas, Pillow et Turtle sont embarqués en WebAssembly local.",
        code: "import numpy as np, matplotlib.pyplot as plt",
      },
      {
        label: "Exécuter une ou toutes les cellules",
        detail: "Clique sur Exécuter dans une cellule ou sur « Exécuter › » dans la barre du haut pour tout recalculer dans l’ordre.",
      },
      {
        label: "Import / Export Jupyter (.ipynb)",
        detail: "Ouvre un notebook .ipynb depuis l’accueil ou exporte ta feuille Kinetik en .ipynb.",
      },
    ],
    itemsEn: [
      {
        label: "Bundled scientific libraries",
        detail: "NumPy, Matplotlib, Pandas, Pillow, and Turtle run locally via embedded WebAssembly.",
        code: "import numpy as np, matplotlib.pyplot as plt",
      },
      {
        label: "Run one or all cells",
        detail: "Click Run inside a cell or use “Run ›” in the top bar to execute every cell sequentially.",
      },
      {
        label: "Jupyter (.ipynb) import & export",
        detail: "Import .ipynb notebooks from the home hub or export any Kinetik sheet as .ipynb.",
      },
    ],
  },
  {
    id: "spreadsheet",
    titleFr: "4. Tableur, CSV & données liées",
    titleEn: "4. Spreadsheets, CSV & linked data",
    summaryFr:
      "Importe tes tableaux, calcule des formules et relie automatiquement tes graphiques et paragraphes.",
    summaryEn:
      "Import CSV tables, compute formulas, and keep charts and prose automatically in sync.",
    itemsFr: [
      {
        label: "Formules intégrées",
        detail: "Utilise =SOMME(A1:A5), =MOYENNE(...), =MIN(...), =MAX(...) directement dans les cellules.",
        code: "=SOMME(B2:B6)",
      },
      {
        label: "Graphiques liés au tableur",
        detail: "Ajoute un bloc graphique relié à une plage : chaque modification de cellule met à jour le graphique.",
      },
      {
        label: "Références de cellules dans le texte",
        detail: "Insère la valeur calculée d’une cellule au milieu d’une phrase ; elle se met à jour dès que le tableau change.",
      },
    ],
    itemsEn: [
      {
        label: "Built-in formulas",
        detail: "Use =SUM(A1:A5), =AVERAGE(...), =MIN(...), =MAX(...) directly inside cells.",
        code: "=SUM(B2:B6)",
      },
      {
        label: "Spreadsheet-linked charts",
        detail: "Attach a chart block to a table range so edits update the visualization live.",
      },
      {
        label: "Inline cell references",
        detail: "Embed a live cell value inside any paragraph so totals stay accurate everywhere.",
      },
    ],
  },
  {
    id: "study",
    titleFr: "5. Organisation, Kanban & révisions",
    titleEn: "5. Organization, Kanban & study",
    summaryFr:
      "Transforme tes cours en espace de travail : dossiers, liens internes, tâches et cartes de révision.",
    summaryEn:
      "Turn notes into an active workspace with folders, wiki-links, tasks, and spaced flashcards.",
    itemsFr: [
      {
        label: "Dossiers, étiquettes, corbeille & versions",
        detail: "Classe tes notes par dossiers/étiquettes, restaure un document supprimé ou reviens à une version antérieure.",
      },
      {
        label: "Liens entre pages",
        detail: "Tape [[Nom de la page]] pour relier deux documents et consulter les références inverses.",
        code: "[[Cours Intégrales]]",
      },
      {
        label: "Kanban & Agenda des tâches",
        detail: "Déplace tes cartes entre colonnes au clavier et coche tes échéances sans doublon.",
      },
      {
        label: "Cartes de révision espacées",
        detail: "Crée des cartes Question / Réponse : les cartes oubliées reviennent automatiquement en priorité.",
      },
    ],
    itemsEn: [
      {
        label: "Folders, tags, trash & version history",
        detail: "Organize sheets by folders/tags, restore deleted documents, or roll back to any snapshot.",
      },
      {
        label: "Bi-directional page links",
        detail: "Type [[Page name]] to link documents and inspect backlinks from the target page.",
        code: "[[Integrals Course]]",
      },
      {
        label: "Kanban & task agenda",
        detail: "Move cards across columns with the keyboard and check off due dates without duplicates.",
      },
      {
        label: "Spaced-repetition flashcards",
        detail: "Build Q&A cards where missed answers automatically come back first.",
      },
    ],
  },
  {
    id: "presentation-voice-export",
    titleFr: "6. Présentation, voix, exports & Studio",
    titleEn: "6. Presentation, voice, exports & Studio",
    summaryFr:
      "Présente ton cours en plein écran, dicte au micro, exporte en PDF/HTML et personnalise l’ambiance.",
    summaryEn:
      "Present any sheet fullscreen, dictate by voice, export to PDF/HTML, and customize themes.",
    itemsFr: [
      {
        label: "Mode Présentation",
        detail: "Clique sur « Présenter » dans la barre du haut : chaque titre H1/H2 devient une slide avec transitions, minuteur, plein écran (F) et vue grille (G).",
        code: "← / →  ·  Espace  ·  F (Plein écran)  ·  G (Grille)",
      },
      {
        label: "Saisie vocale",
        detail: "Clique sur « Voix » dans la barre du haut pour dicter hors-ligne (Vosk FR) ou via le moteur du navigateur (FR / EN), puis insérer au curseur.",
      },
      {
        label: "Exports multi-formats",
        detail: "Exporte en PDF imprimable, Markdown (.md), HTML autonome ou Jupyter Notebook (.ipynb).",
      },
      {
        label: "Kinetik Studio",
        detail: "Change de thème (Obsidian par défaut, Volt, Paper, Matcha, Midnight…), de langue (FR/EN), d’animations et de sons de frappe.",
      },
    ],
    itemsEn: [
      {
        label: "Presentation Mode",
        detail: "Click “Present” in the top bar: every H1/H2 heading becomes a slide with transitions, timer, fullscreen (F), and slide grid (G).",
        code: "← / →  ·  Space  ·  F (Fullscreen)  ·  G (Grid)",
      },
      {
        label: "Voice input",
        detail: "Click “Voice” in the top bar to dictate offline (Vosk FR) or via browser speech recognition (FR / EN), then insert at cursor.",
      },
      {
        label: "Multi-format exports",
        detail: "Export to printable PDF, Markdown (.md), standalone HTML, or Jupyter Notebook (.ipynb).",
      },
      {
        label: "Kinetik Studio",
        detail: "Switch themes (Obsidian default, Volt, Paper, Matcha, Midnight…), language (FR/EN), motion level, and typing sounds.",
      },
    ],
  },
  {
    id: "lab",
    titleFr: "7. Laboratoire et personnalisation",
    titleEn: "7. Lab and customization",
    summaryFr: "Ouvrez le Laboratoire au-dessus de la feuille pour explorer une fonction ou faire un calcul.",
    summaryEn: "Open the lab above your sheet to explore a function or perform a calculation.",
    itemsFr: [
      {label:"Grapheur et surface",detail:"Changez a, le domaine ou le vecteur, puis insérez une capture. Glissez sur la surface 3D pour la faire tourner.",code:"a*sin(x) · sin(x)*cos(y)"},
      {label:"Calcul formel",detail:"Dérivez, intégrez ou factorisez une expression en x avec SymPy. Dans /math, sélectionnez du texte et utilisez la palette de symboles.",code:"x^3 - 3*x + 1"},
      {label:"Exécuter une cellule",detail:"Maj + Entrée lance le calcul. JavaScript renvoie la dernière expression. Chaque requête SQL utilise une base temporaire.",code:"/py · /js · /sql"},
      {label:"Tracer une cellule Python",detail:"Paramètres définit a et texte. Déboguer exécute la cellule puis affiche jusqu’à 500 étapes avec leurs variables."},
      {label:"Style de page et Zen",detail:"Personnalisez la couverture et la police de la feuille, ou ouvrez le Studio pour les réglages généraux. Échap quitte Zen."},
    ],
    itemsEn: [
      {label:"Plot and surface",detail:"Adjust a, the domain or the vector, then insert a snapshot. Drag the 3D surface to rotate it.",code:"a*sin(x) · sin(x)*cos(y)"},
      {label:"Symbolic math",detail:"Differentiate, integrate or factor an expression in x with SymPy. Select text in /math and apply a symbol from the palette.",code:"x^3 - 3*x + 1"},
      {label:"Run a cell",detail:"Shift + Enter runs a cell. JavaScript returns the last expression. Each SQL query uses a temporary database.",code:"/py · /js · /sql"},
      {label:"Trace Python",detail:"Parameters set a and texte. Debug runs the cell once and shows up to 500 steps and their variables."},
      {label:"Page style and Zen",detail:"Customize the sheet cover and font or use Studio for global preferences. Press Escape to leave Zen."},
    ],
  },
];

export function DocumentationModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [lang] = useLanguage();
  const [activeId, setActiveId] = useState(DOC_SECTIONS[0]!.id);
  const [query, setQuery] = useState("");

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_SECTIONS;
    return DOC_SECTIONS.filter((sec) => {
      const title = lang === "en" ? sec.titleEn : sec.titleFr;
      const summary = lang === "en" ? sec.summaryEn : sec.summaryFr;
      const items = lang === "en" ? sec.itemsEn : sec.itemsFr;
      return (
        title.toLowerCase().includes(q) ||
        summary.toLowerCase().includes(q) ||
        items.some(
          (it) =>
            it.label.toLowerCase().includes(q) ||
            it.detail.toLowerCase().includes(q) ||
            (it.code?.toLowerCase().includes(q) ?? false),
        )
      );
    });
  }, [lang, query]);

  if (!isOpen) return null;

  const current =
    filteredSections.find((s) => s.id === activeId) ??
    filteredSections[0] ??
    DOC_SECTIONS[0]!;
  const items = lang === "en" ? current.itemsEn : current.itemsFr;

  return (
    <div
      className="kinetik-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={tr(lang, "Documentation Kinetik", "Kinetik Documentation")}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="kinetik-modal kinetik-doc-modal">
        <header className="kinetik-modal-head">
          <div className="kinetik-modal-title">
            <BookOpen size={18} />
            <strong>{tr(lang, "Documentation", "Documentation")}</strong>
            <span className="kinetik-badge">
              {tr(lang, "Guide complet", "Complete guide")}
            </span>
          </div>
          <div className="kinetik-modal-head-right">
            <label className="kinetik-search-box">
              <Search size={14} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr(lang, "Rechercher dans la doc…", "Search docs…")}
              />
            </label>
            <button
              type="button"
              className="kinetik-icon-btn"
              onClick={onClose}
              aria-label={tr(lang, "Fermer", "Close")}
            >
              <X size={16} />
            </button>
          </div>
        </header>

        <div className="kinetik-doc-body">
          <nav className="kinetik-doc-nav" aria-label="Sections">
            {filteredSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className={sec.id === current.id ? "is-active" : ""}
                onClick={() => setActiveId(sec.id)}
              >
                {lang === "en" ? sec.titleEn : sec.titleFr}
              </button>
            ))}
            {filteredSections.length === 0 && (
              <p className="kinetik-doc-empty">
                {tr(lang, "Aucun résultat.", "No matching section.")}
              </p>
            )}
          </nav>

          <article className="kinetik-doc-content">
            <h2>{lang === "en" ? current.titleEn : current.titleFr}</h2>
            <p className="kinetik-doc-lead">
              {lang === "en" ? current.summaryEn : current.summaryFr}
            </p>
            <div className="kinetik-doc-cards">
              {items.map((item) => (
                <section key={item.label} className="kinetik-doc-card">
                  <h3>{item.label}</h3>
                  <p>{item.detail}</p>
                  {item.code && <code>{item.code}</code>}
                </section>
              ))}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
