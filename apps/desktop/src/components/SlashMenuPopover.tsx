import type {
  BlockConversion,
  KinetikBlockType,
  SlashMenuItem,
} from "@kinetik/shared";
import { tr, useLanguage } from "../services/i18n";
import type { AppLanguage } from "../services/preferences";

export interface SheetSlashItem extends SlashMenuItem {
  readonly blockType: KinetikBlockType;
  readonly headingLevel?: 1 | 2 | 3;
  readonly conversion: BlockConversion;
}

export const SHEET_SLASH_ITEMS: readonly SheetSlashItem[] = [
  {
    command: "/py",
    label: "Cellule Python",
    description: "Code exécutable, sorties console, tableaux et graphes",
    blockType: "python",
    conversion: { type: "python" },
  },
  {
    command: "/js",
    label: "JavaScript",
    description: "Calculer avec QuickJS",
    blockType: "javascript",
    conversion: { type: "javascript" },
  },
  {
    command: "/sql",
    label: "SQL",
    description: "Interroger SQLite en mémoire",
    blockType: "sql",
    conversion: { type: "sql" },
  },
  {
    command: "/excel",
    label: "Tableur Excel",
    description: "Grille CSV éditable avec formules =SUM(), =AVG(), =A1*B1",
    blockType: "table",
    conversion: { type: "table" },
  },
  {
    command: "/texte",
    label: "Paragraphe",
    description: "Texte courant avec Markdown, variables {{var}} et $math$",
    blockType: "paragraph",
    conversion: { type: "paragraph" },
  },
  {
    command: "/h1",
    label: "Titre 1",
    description: "Grande section principale (# )",
    blockType: "heading",
    headingLevel: 1,
    conversion: { type: "heading", level: 1 },
  },
  {
    command: "/h2",
    label: "Titre 2",
    description: "Sous-section structurée (## )",
    blockType: "heading",
    headingLevel: 2,
    conversion: { type: "heading", level: 2 },
  },
  {
    command: "/h3",
    label: "Titre 3",
    description: "Intertitre détaillé (### )",
    blockType: "heading",
    headingLevel: 3,
    conversion: { type: "heading", level: 3 },
  },
  {
    command: "/liste",
    label: "Liste à puces",
    description: "Éléments à puces (- )",
    blockType: "listitem",
    conversion: { type: "listitem", listKind: "bullet" },
  },
  {
    command: "/num",
    label: "Liste numérotée",
    description: "Étapes ordonnées (1. )",
    blockType: "listitem",
    conversion: { type: "listitem", listKind: "number" },
  },
  {
    command: "/todo",
    label: "Case à cocher",
    description: "Tâche interactive ([] )",
    blockType: "listitem",
    conversion: { type: "listitem", listKind: "todo" },
  },
  {
    command: "/citation",
    label: "Citation",
    description: "Mise en exergue avec filet vertical (> )",
    blockType: "quote",
    conversion: { type: "quote" },
  },
  {
    command: "/callout",
    label: "Encadré / Note",
    description: "Bloc mis en valeur (Astuce, Définition, Alerte)",
    blockType: "callout",
    conversion: { type: "callout" },
  },
  {
    command: "/math",
    label: "Équation LaTeX",
    description: "Bloc mathématique centré",
    blockType: "latex",
    conversion: { type: "latex" },
  },
  {
    command: "/mermaid",
    label: "Diagramme Mermaid",
    description: "Organigramme ou schéma vectoriel",
    blockType: "mermaid",
    conversion: { type: "mermaid" },
  },
  {
    command: "/image",
    label: "Image locale",
    description: "Photo, capture et légende",
    blockType: "image",
    conversion: { type: "image" },
  },
  {
    command: "/graphique",
    label: "Graphique",
    description: "Courbe ou barres liées au tableur",
    blockType: "chart",
    conversion: { type: "chart" },
  },
  {
    command: "/kanban",
    label: "Kanban",
    description: "Tableau de tâches et échéances",
    blockType: "kanban",
    conversion: { type: "kanban" },
  },
  {
    command: "/carte",
    label: "Carte de révision",
    description: "Question et réponse à réviser",
    blockType: "flashcard",
    conversion: { type: "flashcard" },
  },
  {
    command: "/sep",
    label: "Séparateur",
    description: "Filet horizontal architectural (---)",
    blockType: "divider",
    conversion: { type: "divider" },
  },
];

const SLASH_ITEMS_EN: Record<string, { label: string; description: string }> = {
  "/py": {
    label: "Python Cell",
    description: "Executable code, console output, tables, and charts",
  },
  "/js": { label: "JavaScript", description: "Calculate with QuickJS" },
  "/sql": { label: "SQL", description: "Query in-memory SQLite" },
  "/excel": {
    label: "Excel Spreadsheet",
    description: "Editable CSV grid with formulas =SUM(), =AVG(), =A1*B1",
  },
  "/texte": {
    label: "Paragraph",
    description: "Body text with Markdown, {{var}} variables, and $math$",
  },
  "/h1": {
    label: "Heading 1",
    description: "Main section heading (# )",
  },
  "/h2": {
    label: "Heading 2",
    description: "Structured subsection (## )",
  },
  "/h3": {
    label: "Heading 3",
    description: "Detailed subheading (### )",
  },
  "/liste": {
    label: "Bulleted List",
    description: "Bulleted items (- )",
  },
  "/num": {
    label: "Numbered List",
    description: "Ordered steps (1. )",
  },
  "/todo": {
    label: "Checklist Item",
    description: "Interactive task ([] )",
  },
  "/citation": {
    label: "Quote",
    description: "Highlighted quote with vertical rule (> )",
  },
  "/callout": {
    label: "Callout / Note",
    description: "Highlighted block (Tip, Definition, Warning)",
  },
  "/math": {
    label: "LaTeX Equation",
    description: "Centered math block",
  },
  "/mermaid": {
    label: "Mermaid Diagram",
    description: "Flowchart or vector diagram",
  },
  "/image": {
    label: "Local Image",
    description: "Photo, screenshot, and caption",
  },
  "/graphique": {
    label: "Chart",
    description: "Line or bar chart linked to a spreadsheet",
  },
  "/kanban": {
    label: "Kanban",
    description: "Task board with due dates",
  },
  "/carte": {
    label: "Flashcard",
    description: "Question and answer for spaced review",
  },
  "/sep": {
    label: "Divider",
    description: "Architectural horizontal rule (---)",
  },
};

interface SlashMenuPopoverProps {
  readonly filterText: string;
  readonly activeIndex: number;
  readonly onSelect: (item: SheetSlashItem) => void;
}

export function getFilteredSlashItems(
  filterText: string,
  lang: AppLanguage = "fr",
): readonly SheetSlashItem[] {
  const localizedItems: readonly SheetSlashItem[] =
    lang === "en"
      ? SHEET_SLASH_ITEMS.map((item) => {
          const en = SLASH_ITEMS_EN[item.command];
          return en
            ? { ...item, label: en.label, description: en.description }
            : item;
        })
      : SHEET_SLASH_ITEMS;
  const normalize = (text: string) =>
    text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const clean = normalize(filterText.trim());
  if (!clean || clean === "/") {
    return localizedItems;
  }
  const cleanNoSlash = clean.replace(/^\//, "");
  return localizedItems.filter((item, idx) => {
    const base = SHEET_SLASH_ITEMS[idx] ?? item;
    return (
      normalize(item.command).includes(clean) ||
      normalize(item.label).includes(cleanNoSlash) ||
      normalize(item.description).includes(clean) ||
      normalize(base.label).includes(cleanNoSlash) ||
      normalize(base.description).includes(clean) ||
      (item.blockType === "table" &&
        "tableau feuille de calcul spreadsheet table".includes(cleanNoSlash))
    );
  });
}

export function SlashMenuPopover({
  filterText,
  activeIndex,
  onSelect,
}: SlashMenuPopoverProps) {
  const [lang] = useLanguage();
  const items = getFilteredSlashItems(filterText, lang);

  return (
    <div
      role="listbox"
      aria-label={tr(
        lang,
        "Menu Slash d'insertion rapide",
        "Quick insert slash menu",
      )}
      className="kinetik-no-print mt-2 w-full max-w-md border border-rule-strong bg-paper shadow-[4px_4px_0_0_#111111]"
    >
      <div className="flex items-center justify-between border-b border-rule bg-subtle px-3.5 py-2 font-mono text-[10px] tracking-[0.08em] text-ink-muted uppercase">
        <span>{tr(lang, "// TYPE DE BLOC", "// BLOCK TYPE")}</span>
        <span>{tr(lang, "↑ ↓ ENTRÉE · ÉCHAP", "↑ ↓ ENTER · ESC")}</span>
      </div>

      <div className="max-h-64 overflow-y-auto p-1">
        {items.length === 0 ? (
          <p className="px-3 py-4 text-center font-mono text-xs text-ink-muted">
            {tr(
              lang,
              `Aucun bloc pour « ${filterText} »`,
              `No block for "${filterText}"`,
            )}
          </p>
        ) : (
          items.map((item, idx) => {
            const isSelected = idx === activeIndex % items.length;
            return (
              <button
                key={item.command}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(item);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left transition ${
                  isSelected
                    ? "bg-volt text-volt-ink"
                    : "text-ink hover:bg-subtle"
                }`}
              >
                <div className="min-w-0 pr-3">
                  <p className="text-xs font-semibold text-ink">{item.label}</p>
                  <p
                    className={`truncate text-[11px] ${
                      isSelected ? "text-volt-ink/80" : "text-ink-muted"
                    }`}
                  >
                    {item.description}
                  </p>
                </div>
                <kbd
                  className={`shrink-0 border px-1.5 py-0.5 font-mono text-[11px] ${
                    isSelected
                      ? "border-rule-strong bg-paper text-ink"
                      : "border-rule bg-subtle text-ink-secondary"
                  }`}
                >
                  {item.command}
                </kbd>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
