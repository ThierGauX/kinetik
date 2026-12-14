import type { ThemeId } from "./themes";
import type {
  PythonFigureOutput,
  PythonTableOutput,
  VariableSummary,
} from "./state";

export type CalloutTone = "info" | "tip" | "warning" | "theorem";

export type ListKind = "bullet" | "number" | "todo";

/** Conversion d'un bloc texte vers un autre type (barre d'outils, menu Slash, raccourcis Markdown). */
export type BlockConversion =
  | { readonly type: "image" }
  | { readonly type: "chart" }
  | { readonly type: "kanban" }
  | { readonly type: "flashcard" }
  | { readonly type: "paragraph" }
  | { readonly type: "heading"; readonly level: 1 | 2 | 3 }
  | { readonly type: "listitem"; readonly listKind: ListKind }
  | { readonly type: "quote" }
  | { readonly type: "divider" }
  | { readonly type: "table" }
  | { readonly type: "callout" }
  | { readonly type: "latex" }
  | { readonly type: "mermaid" }
  | { readonly type: "checklist" }
  | { readonly type: "javascript" }
  | { readonly type: "sql" }
  | { readonly type: "python" };

/** N'autorise que les liens http(s) et mailto pour éviter tout lien javascript:. */
export function sanitizeHref(href: string): string {
  return /^(https?:\/\/|mailto:)/i.test(href.trim()) ? href.trim() : "#";
}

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
      readonly type: "javascript" | "sql";
      readonly id: string;
      readonly code: string;
      readonly lastStdout?: string;
      readonly lastError?: string;
    }
  | {
      readonly type: "image";
      readonly id: string;
      readonly src: string;
      readonly caption: string;
      readonly width: number;
    }
  | {
      readonly type: "chart";
      readonly id: string;
      readonly source: string;
      readonly range: string;
      readonly style: "bars" | "line";
      readonly title: string;
    }
  | {
      readonly type: "kanban";
      readonly id: string;
      readonly cards: readonly BoardCard[];
    }
  | {
      readonly type: "flashcard";
      readonly id: string;
      readonly question: string;
      readonly answer: string;
      readonly due?: number;
      readonly streak?: number;
      readonly fsrs?: string;
    }
  | {
      readonly id: string;
      readonly type: "heading";
      readonly folded?: boolean;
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
      readonly reference?: string;
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    }
  | {
      readonly id: string;
      readonly type: "divider";
    }
  | {
      readonly id: string;
      readonly type: "listitem";
      readonly due?: string;
      readonly listKind: ListKind;
      readonly checked?: boolean;
      readonly content: string;
    }
  | {
      readonly id: string;
      readonly type: "python";
      readonly code: string;
      readonly controls?: { readonly a: number; readonly texte: string };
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

export interface BoardCard {
  readonly id: string;
  readonly text: string;
  readonly stage: 0 | 1 | 2;
  readonly due?: string;
}
export type KinetikBlockType = KinetikBlock["type"];

export type WorkspaceProfile = "writing" | "python-lab" | "lan-duo";

export interface PageStyle {
  readonly font: string;
  readonly icon: string;
  readonly cover: string;
  readonly page: string;
  readonly ink: string;
}
export interface KinetikDocument {
  readonly pageStyle?: PageStyle;
  readonly experiments?: Readonly<Record<string, string>>;
  readonly nextTable?: number;
  readonly links?: readonly string[];
  readonly collection?: string;
  readonly schemaVersion: "0.3.0";
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly updatedAtIso: string;
  readonly themeId: ThemeId;
  readonly profile: WorkspaceProfile;
  readonly revision: number;
  readonly pinCode?: string;
  readonly blocks: readonly KinetikBlock[];
  readonly comments?: readonly BlockComment[];
}

export interface WorkspaceDocumentMeta {
  readonly id: string;
  readonly filename: string;
  readonly title: string;
  readonly updatedAtIso: string;
  readonly blockCount: number;
  readonly hasPin?: boolean;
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
    description:
      "Code exécutable, graphes SVG/Matplotlib & tableaux interactifs",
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
    description:
      "Bloc mathématique rendu en direct (fractions, intégrales, sommes)",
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
  | { readonly kind: "bolditalic"; readonly text: string }
  | { readonly kind: "bold"; readonly text: string }
  | { readonly kind: "italic"; readonly text: string }
  | { readonly kind: "underline"; readonly text: string }
  | { readonly kind: "code"; readonly text: string }
  | { readonly kind: "math"; readonly expression: string }
  | { readonly kind: "strike"; readonly text: string }
  | { readonly kind: "highlight"; readonly text: string }
  | { readonly kind: "link"; readonly text: string; readonly href: string }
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
  variables: Record<string, VariableSummary>,
): RichInlineToken[] {
  const regex =
    /(\{\{\s*[a-zA-Z_][a-zA-Z0-9_]*\s*\}\}|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|~~[^~]+~~|==[^=]+==|\[[^\]]+\]\([^)\s]+\)|\$[^$]+\$|\*[^*]+\*)/g;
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
    } else if (
      token.startsWith("***") &&
      token.endsWith("***") &&
      token.length > 6
    ) {
      tokens.push({ kind: "bolditalic", text: token.slice(3, -3) });
    } else if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push({ kind: "bold", text: token.slice(2, -2) });
    } else if (
      token.startsWith("__") &&
      token.endsWith("__") &&
      token.length > 4
    ) {
      tokens.push({ kind: "underline", text: token.slice(2, -2) });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push({ kind: "code", text: token.slice(1, -1) });
    } else if (
      token.startsWith("~~") &&
      token.endsWith("~~") &&
      token.length > 4
    ) {
      tokens.push({ kind: "strike", text: token.slice(2, -2) });
    } else if (
      token.startsWith("==") &&
      token.endsWith("==") &&
      token.length > 4
    ) {
      tokens.push({ kind: "highlight", text: token.slice(2, -2) });
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      tokens.push(
        linkMatch
          ? { kind: "link", text: linkMatch[1] ?? "", href: linkMatch[2] ?? "" }
          : { kind: "text", text: token },
      );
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
  headingLevel: 1 | 2 | 3 = 2,
): KinetikBlock {
  const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  switch (blockType) {
    case "image":
      return { id, type: "image", src: "", caption: "", width: 85 };
    case "chart":
      return {
        id,
        type: "chart",
        source: "",
        range: "A1:B2",
        style: "bars",
        title: "Mon graphique",
      };
    case "kanban":
      return { id, type: "kanban", cards: [] };
    case "flashcard":
      return { id, type: "flashcard", question: "", answer: "" };
    case "heading":
      return {
        id,
        type: "heading",
        level: headingLevel,
        content:
          headingLevel === 1 ? "Nouveau Grand Titre" : "Nouvelle Section",
      };
    case "sql":
    case "javascript":
      return { id, type: blockType, code: "" };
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
        expression:
          "\\mathcal{E}_{tot} = \\sum_{i=1}^{N} \\frac{1}{2} m_i v_i^2 + \\int_{a}^{b} F(x)\\,dx",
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
          {
            id: `${id}-1`,
            text: "Tester le menu Slash `/` et LaTeX",
            checked: true,
          },
          {
            id: `${id}-2`,
            text: "Exécuter une courbe Python interactive",
            checked: false,
          },
          {
            id: `${id}-3`,
            text: "Inviter Aubin sur le réseau local LAN",
            checked: false,
          },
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
        content:
          "Un document vivant doit penser à la vitesse de celui qui l'écrit.",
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

export function createEmptyDocument(
  themeId: ThemeId = "obsidian-oled",
): KinetikDocument {
  return {
    schemaVersion: "0.3.0",
    id: `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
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
  id: "doc-kinetik-step01",
  title: "Notes d'algorithmique & mesures",
  subtitle: "Document hybride — texte continu et cellules d'exécution Python",
  updatedAtIso: "2026-12-11T20:35:00.000Z",
  themeId: "editorial-paper",
  profile: "writing",
  revision: 1,
  comments: [],
  blocks: [
    {
      id: "blk-p-intro",
      type: "paragraph",
      content:
        "Cliquez directement sur n'importe quel paragraphe pour écrire comme sur une vraie feuille. Appuyez sur Entrée pour créer un nouveau paragraphe, ou tapez /py pour insérer une cellule de code au fil du document.",
    },
    {
      id: "blk-h2-analyse",
      type: "heading",
      level: 2,
      content: "Analyse d'une série de mesures",
    },
    {
      id: "blk-py-demo",
      type: "python",
      code: [
        "etapes = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6']",
        "latences_ms = [18, 24, 14, 31, 19, 36]",
        "moyenne = round(sum(latences_ms) / len(latences_ms), 1)",
        "",
        "kinetik_plot(etapes, latences_ms, title='Sorting State / Latence (ms)', kind='bar')",
        "moyenne",
      ].join("\n"),
    },
    {
      id: "blk-p-conclusion",
      type: "paragraph",
      content:
        "Une fois la cellule exécutée (Shift+Entrée ou bouton RUN), les variables calculées s'intègrent naturellement dans le texte : la latence moyenne observée sur l'échantillon est de {{moyenne}} ms.",
    },
    {
      id: "blk-h3-outils",
      type: "heading",
      level: 3,
      content: "Outils d'écriture",
    },
    {
      id: "blk-li-1",
      type: "listitem",
      listKind: "bullet",
      content: "**Gras**, *italique*, `code`, ~~barré~~ et ==surlignage==",
    },
    {
      id: "blk-li-2",
      type: "listitem",
      listKind: "bullet",
      content: "Tapez / au début d'une ligne pour changer le type de bloc",
    },
    {
      id: "blk-li-3",
      type: "listitem",
      listKind: "todo",
      checked: true,
      content: "Exporter en PDF, HTML, Markdown ou Notebook",
    },
    {
      id: "blk-quote",
      type: "quote",
      content:
        "Un bon document se lit comme une page et s'exécute comme un notebook.",
    },
  ],
};
