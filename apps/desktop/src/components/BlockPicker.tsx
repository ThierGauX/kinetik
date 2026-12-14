import { useState } from "react";
import {
  Image,
  ChartColumn,
  Columns3,
  Layers,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  X,
  Search,
  Code,
  Table2,
  Heading,
  List,
  Quote,
  Minus,
  SquareCheck,
  ChartNetwork,
  Sigma,
  Text,
  StickyNote,
} from "lucide-react";
import type { BlockConversion, KinetikBlock } from "@kinetik/shared";
import { getFilteredSlashItems } from "./SlashMenuPopover";
import { tr, useLanguage } from "../services/i18n";
import type { AppLanguage } from "../services/preferences";

const icons = {
  image: Image,
  chart: ChartColumn,
  kanban: Columns3,
  flashcard: Layers,
  paragraph: Text,
  heading: Heading,
  listitem: List,
  checklist: SquareCheck,
  quote: Quote,
  divider: Minus,
  table: Table2,
  javascript: Code,
  sql: Code,
  python: Code,
  latex: Sigma,
  mermaid: ChartNetwork,
  callout: StickyNote,
};
export const labels = {
  image: "Image",
  chart: "Graphique",
  kanban: "Kanban",
  flashcard: "Carte de révision",
  paragraph: "Paragraphe",
  heading: "Titre",
  listitem: "Élément de liste",
  checklist: "Liste de tâches",
  quote: "Citation",
  divider: "Séparateur",
  table: "Tableur",
  javascript: "JavaScript",
  sql: "SQL",
  python: "Cellule Python",
  latex: "Équation",
  mermaid: "Diagramme",
  callout: "Encadré",
};
const labelsEn: Record<keyof typeof labels, string> = {
  image: "Image",
  chart: "Chart",
  kanban: "Kanban",
  flashcard: "Flashcard",
  paragraph: "Paragraph",
  heading: "Heading",
  listitem: "List Item",
  checklist: "Checklist",
  quote: "Quote",
  divider: "Divider",
  table: "Spreadsheet",
  javascript: "JavaScript",
  sql: "SQL",
  python: "Python Cell",
  latex: "Equation",
  mermaid: "Diagram",
  callout: "Callout",
};
export function getBlockLabel(
  lang: AppLanguage,
  type: keyof typeof labels,
): string {
  return tr(lang, labels[type], labelsEn[type]);
}
export type BlockAction = "card" | "up" | "down" | "copy" | "delete";
export interface PickerTarget {
  id: string | null;
  manage: boolean;
}
export function BlockPicker({
  target,
  blocks,
  close,
  insert,
  action,
}: {
  target: PickerTarget;
  blocks: readonly KinetikBlock[];
  close: () => void;
  insert: (kind: BlockConversion, before: boolean) => void;
  action: (kind: BlockAction) => void;
}) {
  const [lang] = useLanguage();
  const [query, setQuery] = useState("");
  const [before, setBefore] = useState(false);
  const index = blocks.findIndex((b) => b.id === target.id);
  const block = blocks[index];
  const items = getFilteredSlashItems(query, lang);
  return (
    <dialog
      className="inspector block-picker"
      aria-label={tr(lang, "Éléments du document", "Document elements")}
      ref={(el) => {
        if (el && !el.open) {
          el.showModal();
          el.querySelector("input")?.focus({ preventScroll: true });
        }
      }}
      onCancel={close}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          close();
      }}
    >
      <div className="tools">
        <h2>
          {target.manage && block
            ? getBlockLabel(lang, block.type)
            : tr(lang, "Ajouter un élément", "Add an element")}
        </h2>
        <button aria-label={tr(lang, "Fermer", "Close")} onClick={close}>
          <X size={16} />
        </button>
      </div>
      {target.manage && block && (
        <div className="tools actions">
          <button disabled={index === 0} onClick={() => action("up")}>
            <ArrowUp />
            {tr(lang, "Monter", "Move up")}
          </button>
          <button
            disabled={index === blocks.length - 1}
            onClick={() => action("down")}
          >
            <ArrowDown />
            {tr(lang, "Descendre", "Move down")}
          </button>
          {block.type === "paragraph" && block.content.trim() && (
            <button onClick={() => action("card")}>
              <Layers />
              {tr(lang, "Créer une carte", "Create flashcard")}
            </button>
          )}
          <button onClick={() => action("copy")}>
            <Copy />
            {tr(lang, "Dupliquer", "Duplicate")}
          </button>
          <button className="erase" onClick={() => action("delete")}>
            <Trash2 />
            {tr(lang, "Supprimer", "Delete")}
          </button>
        </div>
      )}
      {block && (
        <div className="tools position">
          <span>{tr(lang, "Insérer", "Insert")}</span>
          <button aria-pressed={before} onClick={() => setBefore(true)}>
            {tr(lang, "Avant", "Before")}
          </button>
          <button aria-pressed={!before} onClick={() => setBefore(false)}>
            {tr(lang, "Après", "After")}
          </button>
          <span>
            {tr(lang, `le bloc ${index + 1}`, `block ${index + 1}`)}
          </span>
        </div>
      )}
      <label>
        <Search size={16} />
        <input
          autoFocus
          type="search"
          aria-label={tr(lang, "Rechercher un élément", "Search an element")}
          placeholder={tr(
            lang,
            "Tableur, texte, équation…",
            "Spreadsheet, text, equation…",
          )}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && items[0]) {
              e.preventDefault();
              insert(items[0].conversion, before);
            }
          }}
        />
      </label>
      <div className="block-choices">
        {items.map((item) => {
          const Icon =
            item.command === "/todo" ? SquareCheck : icons[item.blockType];
          return (
            <button
              key={item.command}
              title={item.description}
              onClick={() => insert(item.conversion, before)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
              <kbd>{item.command}</kbd>
            </button>
          );
        })}
        {!items.length && (
          <p>{tr(lang, "Aucun élément trouvé.", "No elements found.")}</p>
        )}
      </div>
    </dialog>
  );
}
