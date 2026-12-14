import { movePanel } from "../services/panel";
import { useState } from "react";
import type { KinetikBlock } from "@kinetik/shared";
import { ListTree, X } from "lucide-react";
import { tr, useLanguage } from "../services/i18n";

interface FloatingTocProps {
  readonly blocks: readonly KinetikBlock[];
  readonly activeBlockId: string | null;
  readonly onJump: (blockId: string) => void;
}

export function FloatingToc({
  blocks,
  activeBlockId,
  onJump,
}: FloatingTocProps) {
  const [lang] = useLanguage();
  const [open, setOpen] = useState(false);

  const headings = blocks.filter(
    (b): b is Extract<KinetikBlock, { type: "heading" }> =>
      b.type === "heading" && b.content.trim().length > 0,
  );

  if (headings.length === 0) return null;

  return (
    <aside
      data-panel
      className={`floating-toc kinetik-no-print${open ? " is-open" : ""}`}
      aria-label={tr(lang, "Sommaire", "Table of contents")}
    >
      <button
        type="button"
        className="floating-toc-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title={tr(lang, "Sommaire du document", "Document outline")}
      >
        {open ? <X size={15} /> : <ListTree size={15} />}
        <span>{tr(lang, "Sommaire", "Outline")}</span>
        <small>{headings.length}</small>
      </button>

      {open && (
        <nav className="floating-toc-panel">
          <div className="floating-toc-head grip" onPointerDown={movePanel}>
            ⠿<span>{tr(lang, "Table des matières", "Table of contents")}</span>
            <span>{headings.length}</span>
          </div>
          <ul>
            {headings.map((h) => (
              <li key={h.id} className={`toc-lvl-${h.level}`}>
                <button
                  type="button"
                  className={activeBlockId === h.id ? "is-active" : ""}
                  onClick={() => onJump(h.id)}
                >
                  {h.content}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </aside>
  );
}
