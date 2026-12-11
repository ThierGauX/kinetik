import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KinetikCommandItem } from "@kinetik/shared";
import { CornerDownLeft, Search, Sparkles } from "lucide-react";
import { SpringModal } from "./motionPrimitives";

export interface ExecutableCommand extends KinetikCommandItem {
  readonly action: () => void;
}

interface CommandPaletteProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly commands: readonly ExecutableCommand[];
}

export function CommandPalette({ isOpen, onClose, commands }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const searchInputId = useId();
  const listboxId = useId();

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return commands;
    }
    return commands.filter((cmd) => {
      const haystack = [
        cmd.label,
        cmd.description,
        cmd.category,
        ...cmd.keywords,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [commands, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      const frame = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (filtered.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filtered.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (filtered.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const target = filtered[selectedIndex];
      if (target) {
        target.action();
        onClose();
      }
    }
  };

  return (
    <SpringModal isOpen={isOpen} onBackdropClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Palette de commandes Kinetik"
        onKeyDown={handleKeyDown}
        className="w-full overflow-hidden rounded-2xl border border-border-subtle bg-panel shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <label htmlFor={searchInputId} className="sr-only">
            Filtrer les commandes Kinetik
          </label>
          <input
            ref={inputRef}
            id={searchInputId}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tapez une action : Python, LaTeX, Mermaid, Aubin LAN, thème, .ipynb…"
            aria-controls={listboxId}
            aria-autocomplete="list"
            className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <kbd className="rounded border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-xs text-text-muted">
            Esc
          </kbd>
        </div>

        <div
          id={listboxId}
          role="listbox"
          aria-label="Résultats des commandes"
          className="max-h-80 overflow-y-auto p-2"
        >
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
              <Sparkles className="h-6 w-6 text-text-muted" aria-hidden="true" />
              <p className="text-sm font-medium text-text-primary">
                Aucune commande ne correspond à « {query} »
              </p>
              <p className="text-xs text-text-muted">
                Essayez « python », « aubin », « latex », « thème » ou « gauthier ».
              </p>
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const isActive = idx === selectedIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    cmd.action();
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition ${
                    isActive
                      ? "bg-accent-soft text-text-primary ring-1 ring-accent/50"
                      : "text-text-secondary hover:bg-elevated"
                  }`}
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-text-primary">
                        {cmd.label}
                      </span>
                      <span className="rounded bg-elevated px-1.5 py-0.5 text-[11px] text-text-muted">
                        {cmd.category}
                      </span>
                    </div>
                    <span className="text-xs text-text-muted">{cmd.description}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {cmd.shortcut && (
                      <kbd className="rounded border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-xs text-text-secondary">
                        {cmd.shortcut}
                      </kbd>
                    )}
                    {isActive && (
                      <CornerDownLeft
                        className="h-3.5 w-3.5 text-accent"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <footer className="flex items-center justify-between border-t border-border-subtle bg-elevated/60 px-4 py-2 text-xs text-text-muted">
          <span>Navigation : ↑ ↓ pour choisir • Entrée pour lancer</span>
          <span>{filtered.length} commande(s)</span>
        </footer>
      </div>
    </SpringModal>
  );
}
