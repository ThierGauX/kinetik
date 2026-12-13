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
  python: "Cellule Python",
  latex: "Équation",
  mermaid: "Diagramme",
  callout: "Encadré",
};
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
  const [query, setQuery] = useState("");
  const [before, setBefore] = useState(false);
  const index = blocks.findIndex((b) => b.id === target.id);
  const block = blocks[index];
  const items = getFilteredSlashItems(query);
  return (
    <dialog
      className="inspector block-picker"
      aria-label="Éléments du document"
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
          {target.manage && block ? labels[block.type] : "Ajouter un élément"}
        </h2>
        <button aria-label="Fermer" onClick={close}>
          <X size={16} />
        </button>
      </div>
      {target.manage && block && (
        <div className="tools actions">
          <button disabled={index === 0} onClick={() => action("up")}>
            <ArrowUp />
            Monter
          </button>
          <button
            disabled={index === blocks.length - 1}
            onClick={() => action("down")}
          >
            <ArrowDown />
            Descendre
          </button>
          {block.type === "paragraph" && block.content.trim() && (
            <button onClick={() => action("card")}>
              <Layers />
              Créer une carte
            </button>
          )}
          <button onClick={() => action("copy")}>
            <Copy />
            Dupliquer
          </button>
          <button className="erase" onClick={() => action("delete")}>
            <Trash2 />
            Supprimer
          </button>
        </div>
      )}
      {block && (
        <div className="tools position">
          <span>Insérer</span>
          <button aria-pressed={before} onClick={() => setBefore(true)}>
            Avant
          </button>
          <button aria-pressed={!before} onClick={() => setBefore(false)}>
            Après
          </button>
          <span>le bloc {index + 1}</span>
        </div>
      )}
      <label>
        <Search size={16} />
        <input
          autoFocus
          type="search"
          aria-label="Rechercher un élément"
          placeholder="Tableur, texte, équation…"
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
        {!items.length && <p>Aucun élément trouvé.</p>}
      </div>
    </dialog>
  );
}
