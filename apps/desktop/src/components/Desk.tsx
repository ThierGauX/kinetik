import { Clock, Reference } from "./Reference";
import type { WorkspaceDocumentMeta } from "@kinetik/shared";
import { movePanel } from "../services/panel";
import { lazy, Suspense, useEffect, useState, type CSSProperties } from "react";
import { FlaskConical, Palette, Maximize2 } from "lucide-react";
import type { KinetikDocument, PageStyle } from "@kinetik/shared";
import { fonts } from "../services/fonts";
import { FontSelect } from "./StyleEditor";
const Lab = lazy(() => import("./Lab"));
const initial = {
  font: "",
  icon: "✳",
  cover: "#a8edc8",
  page: "#fffdf6",
  ink: "#152b21",
};
export function pageVariables(style?: PageStyle) {
  if (!style) return undefined;
  const font = fonts.includes(style.font)
    ? '"' + style.font + '", sans-serif'
    : "var(--font-sans)";
  return {
    "--page-font": font,
    "--cover": style.cover,
    "--surface": style.page,
    "--text-primary": style.ink,
    "--color-paper": style.page,
    "--color-ink": style.ink,
    "--title": font,
  } as CSSProperties;
}
function Design({
  doc,
  save,
}: {
  doc: KinetikDocument;
  save: (value?: PageStyle) => void;
}) {
  const [style, set] = useState(doc.pageStyle ?? initial);
  return (
    <>
      <h2>Style de cette feuille</h2>
      <div className="design-grid">
        <FontSelect
          font={style.font}
          change={(font) => set({ ...style, font })}
        />
        <label>
          Icône
          <input
            maxLength={6}
            value={style.icon}
            onChange={(e) => set({ ...style, icon: e.target.value })}
          />
        </label>
        {(["page", "ink", "cover"] as const).map((k, i) => (
          <label key={k}>
            {["Page", "Encre", "Couverture"][i]}
            <input
              type="color"
              value={style[k]}
              onChange={(e) => set({ ...style, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <div style={pageVariables(style)} className="design-sample">
        <div className="page-banner">
          <span>{style.icon}</span>
        </div>
        <h2>{doc.title}</h2>
        <p>{doc.subtitle || "Un aperçu de votre feuille."}</p>
      </div>
      <div className="tools">
        <button className="primary" onClick={() => save(style)}>
          Appliquer à la feuille
        </button>
        <button onClick={() => save()}>Suivre le Studio</button>
      </div>
    </>
  );
}
export function Desk({
  docs,
  doc,
  mutate,
}: {
  doc: KinetikDocument;
  docs: readonly WorkspaceDocumentMeta[];
  mutate: (fn: (doc: KinetikDocument) => KinetikDocument) => void;
}) {
  const [tool, show] = useState("");
  const [split, toggle] = useState(false);
  const [zen, focus] = useState(false);
  useEffect(() => {
    if (!zen) return;
    const root = document.documentElement;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        focus(false);
    }
    root.dataset.zen = "true";
    window.addEventListener("keydown", escape);
    return () => {
      delete root.dataset.zen;
      window.removeEventListener("keydown", escape);
    };
  }, [zen]);
  return (
    <div className="desk-bar tools kinetik-no-print">
      <button onClick={() => show("lab")}>
        <FlaskConical size={15} />
        Laboratoire
      </button>
      <button onClick={() => show("style")}>
        <Palette size={15} />
        Style de page
      </button>
      <button aria-pressed={zen} onClick={() => focus(!zen)}>
        <Maximize2 size={15} />
        {zen ? "Quitter Zen" : "Zen"}
      </button>
      <button aria-pressed={split} onClick={() => toggle(!split)}>
        Écran partagé
      </button>
      {split && (
        <Reference id={doc.id} docs={docs} close={() => toggle(false)} />
      )}
      {zen && <Clock />}
      {tool && (
        <dialog
          data-panel
          className="inspector desk-modal"
          aria-label={tool === "lab" ? "Laboratoire" : "Style de page"}
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => show("")}
        >
          <div className="grip" onPointerDown={movePanel}>
            ⠿ KINETIK
          </div>
          <button
            className="exit-desk"
            onClick={() => show("")}
            aria-label="Fermer sans enregistrer"
          >
            ×
          </button>
          {tool === "style" ? (
            <Design
              doc={doc}
              save={(pageStyle) => {
                mutate((d) => ({ ...d, pageStyle }));
                show("");
              }}
            />
          ) : (
            <Suspense fallback={<p>Chargement…</p>}>
              <Lab
                doc={doc}
                close={() => show("")}
                save={(experiments, block) =>
                  mutate((d) => ({
                    ...d,
                    experiments,
                    blocks: block ? [...d.blocks, block] : d.blocks,
                  }))
                }
              />
            </Suspense>
          )}
        </dialog>
      )}
    </div>
  );
}
