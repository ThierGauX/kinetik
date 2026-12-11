import { SLASH_MENU_ITEMS, type SlashMenuItem } from "@kinetik/shared";
import { Sparkles } from "lucide-react";

interface SlashMenuPopoverProps {
  readonly filterText: string;
  readonly activeIndex: number;
  readonly onSelect: (item: SlashMenuItem) => void;
}

export function getFilteredSlashItems(filterText: string): readonly SlashMenuItem[] {
  const clean = filterText.trim().toLowerCase();
  if (!clean || clean === "/") {
    return SLASH_MENU_ITEMS;
  }
  return SLASH_MENU_ITEMS.filter(
    (item) =>
      item.command.toLowerCase().includes(clean) ||
      item.label.toLowerCase().includes(clean) ||
      item.description.toLowerCase().includes(clean)
  );
}

export function SlashMenuPopover({
  filterText,
  activeIndex,
  onSelect,
}: SlashMenuPopoverProps) {
  const items = getFilteredSlashItems(filterText);

  return (
    <div
      role="listbox"
      aria-label="Menu Slash d'insertion rapide"
      className="mt-2 w-full max-w-md overflow-hidden rounded-2xl border border-accent/50 bg-panel shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-border-subtle bg-elevated/70 px-3.5 py-2 text-[11px] text-text-secondary">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Menu Slash — Transformer ou insérer un bloc</span>
        </span>
        <span className="font-mono text-text-muted">↑ ↓ Entrée</span>
      </div>

      <div className="max-h-64 overflow-y-auto p-1.5">
        {items.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-text-muted">
            Aucun bloc ne correspond à « {filterText} »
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
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition ${
                  isSelected
                    ? "bg-accent-soft text-text-primary ring-1 ring-accent/40"
                    : "text-text-secondary hover:bg-elevated"
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-text-primary">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-text-muted">{item.description}</p>
                </div>
                <kbd className="rounded border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-accent">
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
