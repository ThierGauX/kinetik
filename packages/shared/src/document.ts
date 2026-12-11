import type { ThemeId } from "./themes";
import type {
  PythonFigureOutput,
  PythonTableOutput,
  VariableSummary,
} from "./state";

export type CalloutTone = "info" | "tip" | "warning" | "theorem";

export interface ChecklistItem {
  readonly id: string;
  readonly text: string;
  readonly checked: boolean;
}

export interface BlockComment {
  readonly id: string;
  readonly blockId: string;
  readonly author: string;
  readonly authorColor: string;
  readonly text: string;
  readonly createdAtIso: string;
}

export type KinetikBlock =
  | {
      readonly id: string;
      readonly type: "heading";
      readonly level: 1 | 2 | 3;
      readonly content: string;
    }
  | {
      readonly id: string;
      readonly type: "paragraph";
      readonly content: string;
    }
  | {
      readonly id: string;
      readonly type: "callout";
      readonly tone: CalloutTone;
      readonly title: string;
      readonly content: string;
    }
  | {
      readonly id: string;
      readonly type: "quote";
      readonly content: string;
      readonly author?: string;
    }
  | {
      readonly id: string;
      readonly type: "checklist";
      readonly items: readonly ChecklistItem[];
    }
  | {
      readonly id: string;
      readonly type: "latex";
      readonly expression: string;
      readonly caption?: string;
    }
  | {
      readonly id: string;
      readonly type: "mermaid";
      readonly diagram: string;
      readonly caption?: string;
    }
  | {
      readonly id: string;
      readonly type: "table";
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    }
  | {
      readonly id: string;
      readonly type: "divider";
    }
  | {
      readonly id: string;
      readonly type: "python";
      readonly code: string;
      readonly hideCodeInReport?: boolean;
      readonly executionCount?: number;
      readonly lastStdout?: string;
      readonly lastResult?: string | null;
      readonly lastError?: string | null;
      readonly missingModule?: string | null;
      readonly lastFigures?: readonly PythonFigureOutput[];
      readonly lastTable?: PythonTableOutput | null;
      readonly lastDurationMs?: number;
    };

export type KinetikBlockType = KinetikBlock["type"];

export type WorkspaceProfile = "writing" | "python-lab" | "lan-duo";

export interface KinetikDocument {
  readonly schemaVersion: "0.3.0";
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly updatedAtIso: string;
  readonly themeId: ThemeId;
  readonly profile: WorkspaceProfile;
  readonly revision: number;
  readonly blocks: readonly KinetikBlock[];
  readonly comments?: readonly BlockComment[];
}

export interface WorkspaceDocumentMeta {
  readonly id: string;
  readonly filename: string;
  readonly title: string;
  readonly updatedAtIso: string;
  readonly blockCount: number;
}

export interface SlashMenuItem {
  readonly command: string;
  readonly label: string;
  readonly description: string;
  readonly blockType: KinetikBlockType;
  readonly headingLevel?: 1 | 2 | 3;
}

export const SLASH_MENU_ITEMS: readonly SlashMenuItem[] = [
  {
    command: "/py",
    label: "Cellule Python (Jupyter)",
    description: "Code exécutable, graphes SVG/Matplotlib & tableaux interactifs",
    blockType: "python",
  },
  {
    command: "/texte",
    label: "Paragraphe vivant",
    description: "Markdown enrichi avec variables dynamiques {{var}} et $math$",
    blockType: "paragraph",
  },
  {
    command: "/h1",
    label: "Grand Titre H1",
    description: "Section principale indexée dans le sommaire flottant",
    blockType: "heading",
    headingLevel: 1,
  },
  {
    command: "/h2",
    label: "Sous-titre H2",
    description: "Sous-section structurée du document",
    blockType: "heading",
    headingLevel: 2,
  },
  {
    command: "/h3",
    label: "Sous-titre H3",
    description: "Point détaillé de troisième niveau",
    blockType: "heading",
    headingLevel: 3,
  },
  {
    command: "/math",
    label: "Équation LaTeX",
    description: "Bloc mathématique rendu en direct (fractions, intégrales, sommes)",
    blockType: "latex",
  },
  {
    command: "/mermaid",
    label: "Diagramme Mermaid",
    description: "Organigramme ou architecture vectorielle générée par texte",
    blockType: "mermaid",
  },
  {
    command: "/callout",
    label: "Encadré sémantique",
    description: "Astuce, Théorème, Définition ou Alerte mise en valeur",
    blockType: "callout",
  },
  {
    command: "/checklist",
    label: "Checklist interactive",
    description: "Liste de tâches cochables en temps réel avec Aubin",
    blockType: "checklist",
  },
  {
    command: "/table",
    label: "Tableau éditorial",
    description: "Grille structurée éditable cellule par cellule",
    blockType: "table",
  },
  {
    command: "/quote",
    label: "Citation",
    description: "Citation mise en exergue avec auteur",
    blockType: "quote",
  },
  {
    command: "/sep",
    label: "Séparateur visuel",
    description: "Ligne de transition entre deux parties",
    blockType: "divider",
  },
] as const;

export type RichInlineToken =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "bold"; readonly text: string }
  | { readonly kind: "italic"; readonly text: string }
  | { readonly kind: "code"; readonly text: string }
  | { readonly kind: "math"; readonly expression: string }
  | {
      readonly kind: "variable";
      readonly raw: string;
      readonly varName: string;
      readonly resolvedValue?: string;
      readonly isResolved: boolean;
    };

/**
 * Analyse le Markdown inline (`**gras**`, `*italique*`, `` `code` ``, `$math$`)
 * ET les variables Python vivantes `{{ma_var}}` en un seul passage propre.
 */
export function parseRichInlineTokens(
  content: string,
  variables: Record<string, VariableSummary>
): RichInlineToken[] {
  const regex =
    /(\{\{\s*[a-zA-Z_][a-zA-Z0-9_]*\s*\}\}|\*\*[^*]+\*\*|`[^`]+`|\$[^$]+\$|\*[^*]+\*)/g;
  const tokens: RichInlineToken[] = [];
  let lastIndex = 0;

  for (const match of content.matchAll(regex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ kind: "text", text: content.slice(lastIndex, idx) });
    }
    const token = match[0];
    if (token.startsWith("{{") && token.endsWith("}}")) {
      const varName = token.slice(2, -2).trim();
      const entry = variables[varName];
      tokens.push({
        kind: "variable",
        raw: token,
        varName,
        resolvedValue: entry?.preview,
        isResolved: Boolean(entry),
      });
    } else if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push({ kind: "bold", text: token.slice(2, -2) });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push({ kind: "code", text: token.slice(1, -1) });
    } else if (token.startsWith("$") && token.endsWith("$")) {
      tokens.push({ kind: "math", expression: token.slice(1, -1) });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push({ kind: "italic", text: token.slice(1, -1) });
    } else {
      tokens.push({ kind: "text", text: token });
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < content.length) {
    tokens.push({ kind: "text", text: content.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ kind: "text", text: content }];
}

export function createBlockByType(
  blockType: KinetikBlockType,
  headingLevel: 1 | 2 | 3 = 2
): KinetikBlock {
  const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  switch (blockType) {
    case "heading":
      return {
        id,
        type: "heading",
        level: headingLevel,
        content: headingLevel === 1 ? "Nouveau Grand Titre" : "Nouvelle Section",
      };
    case "python":
      return {
        id,
        type: "python",
        code: [
          "# Cellule Python interactive — Shift+Entrée pour exécuter",
          "x = [1, 2, 3, 4, 5, 6]",
          "y = [v ** 2 for v in x]",
          "kinetik_plot(x, y, title='Croissance quadratique', color='#38BDF8')",
          "[{'x': a, 'y': b} for a, b in zip(x, y)]",
        ].join("\n"),
      };
    case "latex":
      return {
        id,
        type: "latex",
        expression: "\\mathcal{E}_{tot} = \\sum_{i=1}^{N} \\frac{1}{2} m_i v_i^2 + \\int_{a}^{b} F(x)\\,dx",
        caption: "Énergie mécanique & travail d'une force",
      };
    case "mermaid":
      return {
        id,
        type: "mermaid",
        diagram: [
          "flowchart LR",
          "  Gauthier[PC Gauthier] --> LAN[Synchro CRDT LAN]",
          "  Aubin[Mac Aubin] --> LAN",
          "  LAN --> Kernel[Kernel Python Partagé]",
        ].join("\n"),
        caption: "Flux collaboratif local Gauthier & Aubin",
      };
    case "callout":
      return {
        id,
        type: "callout",
        tone: "tip",
        title: "Astuce Kinetik",
        content:
          "Tapez `/` dans un paragraphe pour ouvrir le menu Slash ou utilisez `{{variable}}` pour lier vos résultats Python.",
      };
    case "checklist":
      return {
        id,
        type: "checklist",
        items: [
          { id: `${id}-1`, text: "Tester le menu Slash `/` et LaTeX", checked: true },
          { id: `${id}-2`, text: "Exécuter une courbe Python interactive", checked: false },
          { id: `${id}-3`, text: "Inviter Aubin sur le réseau local LAN", checked: false },
        ],
      };
    case "table":
      return {
        id,
        type: "table",
        headers: ["Module", "Statut", "Performance"],
        rows: [
          ["Éditeur Blocs & LaTeX", "Actif", "120 FPS"],
          ["Kernel Python / .ipynb", "Actif", "Temps réel"],
          ["Duo LAN P2P", "Actif", "< 2 ms"],
        ],
      };
    case "quote":
      return {
        id,
        type: "quote",
        content: "Un document vivant doit penser à la vitesse de celui qui l'écrit.",
        author: "Gauthier & Aubin",
      };
    case "divider":
      return { id, type: "divider" };
    default:
      return {
        id,
        type: "paragraph",
        content:
          "Nouveau paragraphe avec **gras**, *italique*, `code`, formule $E = mc^2$ et variable vivante {{moyenne}}. Tapez `/` au début pour changer de bloc.",
      };
  }
}

export function createEmptyDocument(themeId: ThemeId = "obsidian-oled"): KinetikDocument {
  return {
    schemaVersion: "0.3.0",
    id: `doc-${Date.now().toString(36)}`,
    title: "Nouveau document Kinetik",
    subtitle: "Tapez / dans un bloc ou utilisez les boutons rapides ci-dessous",
    updatedAtIso: new Date().toISOString(),
    themeId,
    profile: "writing",
    revision: 1,
    blocks: [],
    comments: [],
  };
}

export const SAMPLE_WELCOME_DOCUMENT: KinetikDocument = {
  schemaVersion: "0.3.0",
  id: "doc-kinetik-showcase",
  title: "Atelier Kinetik — Gauthier & Aubin ⚡",
  subtitle:
    "Phases 0 → 3 actives : Éditeur multi-blocs, Slash /, LaTeX, Mermaid, Python/Jupyter (.ipynb) & Collaboration LAN",
  updatedAtIso: "2026-12-11T19:40:00.000Z",
  themeId: "obsidian-oled",
  profile: "python-lab",
  revision: 1,
  comments: [
    {
      id: "cmt-welcome-1",
      blockId: "blk-py-demo",
      author: "Aubin",
      authorColor: "#C084FC",
      text: "Le graphe SVG et le tableau interactif se mettent à jour direct quand on lance la cellule !",
      createdAtIso: "2026-12-11T19:40:00.000Z",
    },
  ],
  blocks: [
    {
      id: "blk-intro-callout",
      type: "callout",
      tone: "tip",
      title: "Hi Gauthier ! Bienvenue dans ton éditeur vivant (.kntk)",
      content:
        "Tape `/` au début d'un paragraphe pour ouvrir le **Menu Slash**, exécute la cellule Python avec `Shift+Entrée`, exporte en `.ipynb` Jupyter ou active le **Mode Duo LAN** à droite.",
    },
    {
      id: "blk-h1-science",
      type: "heading",
      level: 1,
      content: "1. Laboratoire Python, Graphiques & Variables Vivantes",
    },
    {
      id: "blk-py-demo",
      type: "python",
      code: [
        "equipe = 'Gauthier & Aubin'",
        "mesures_t = [0, 1, 2, 3, 4, 5, 6]",
        "vitesse = [round(9.81 * t, 2) for t in mesures_t]",
        "moyenne = round(sum(vitesse) / len(vitesse), 2)",
        "",
        "# Génère un graphique vectoriel haute précision dans le document :",
        "kinetik_plot(mesures_t, vitesse, title='Vitesse v(t) = g·t (m/s)', color='#38BDF8')",
        "",
        "# Renvoyer une liste de dictionnaires affiche un tableau interactif triable :",
        "[{'Temps (s)': t, 'Vitesse (m/s)': v, 'Énergie / m (J/kg)': round(0.5 * v * v, 1)} for t, v in zip(mesures_t, vitesse)]",
      ].join("\n"),
    },
    {
      id: "blk-live-paragraph",
      type: "paragraph",
      content:
        "Ce paragraphe mêle **Markdown vivant**, formule inline $v(t) = g \\cdot t$ et **variables Python synchronisées** : l'équipe {{equipe}} obtient une vitesse moyenne de {{moyenne}} m/s.",
    },
    {
      id: "blk-h2-math-arch",
      type: "heading",
      level: 2,
      content: "2. Équations LaTeX & Diagrammes Mermaid en Direct",
    },
    {
      id: "blk-latex-demo",
      type: "latex",
      expression:
        "\\Delta E_c = \\int_{t_0}^{t_1} P(t)\\,dt = \\frac{1}{2} m v_1^2 - \\frac{1}{2} m v_0^2",
      caption: "Théorème de l'énergie cinétique rendu en direct sans serveur externe",
    },
    {
      id: "blk-mermaid-demo",
      type: "mermaid",
      diagram: [
        "flowchart LR",
        "  Doc[Document .kntk] --> Py[Kernel Python]",
        "  Py --> Vars[Variables Vivantes]",
        "  Doc --> LAN[Synchro LAN P2P]",
        "  LAN --> Live[Diffusion Web Mobile]",
      ].join("\n"),
      caption: "Architecture temps réel rendue nativement en SVG",
    },
    {
      id: "blk-h2-checklist",
      type: "heading",
      level: 2,
      content: "3. Objectifs V1 déjà opérationnels",
    },
    {
      id: "blk-checklist-demo",
      type: "checklist",
      items: [
        {
          id: "chk-0",
          text: "Phase 0 : Design System WCAG AA, Tauri v2, Palette Ctrl+K & Intro 'Hi Gauthier.'",
          checked: true,
        },
        {
          id: "chk-1",
          text: "Phase 1 : Blocs hybrides, Menu Slash '/', LaTeX, Mermaid & Dossier .kntk local",
          checked: true,
        },
        {
          id: "chk-2",
          text: "Phase 2 : Kernel Python, Graphes SVG/Matplotlib, Tableaux triables & Import/Export .ipynb",
          checked: true,
        },
        {
          id: "chk-3",
          text: "Phase 3 : Radar LAN UDP, Code PIN, Synchro CRDT, AirDrop fichiers & Page Web Live",
          checked: true,
        },
      ],
    },
  ],
};
