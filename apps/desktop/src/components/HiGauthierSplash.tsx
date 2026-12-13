import { useEffect, useRef, useState } from "react";
import type { KinetikDocument } from "@kinetik/shared";

import { preference, remember } from "../services/preferences";
export function HiGauthierSplash({
  last,
  onDismiss,
  onDocuments,
  onResume,
}: {
  last: KinetikDocument | null;
  onDismiss: () => void;
  onDocuments: () => void;
  onResume: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(() => preference("name") ?? "");
  const [draft, setDraft] = useState(name);
  const [phase, setPhase] = useState(name ? "hi" : "name");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (phase !== "hi") return;
    const timer = setTimeout(() => setPhase("summary"), 1750);
    return () => clearTimeout(timer);
  }, [phase]);
  const words =
    last?.blocks.reduce(
      (sum, block) =>
        sum +
        ("content" in block ? (block.content.match(/\S+/gu)?.length ?? 0) : 0),
      0,
    ) ?? 0;
  return (
    <dialog
      ref={dialog}
      className="launch"
      aria-label="Bienvenue dans Kinetik"
      onCancel={(event) => {
        event.preventDefault();
        if (name) onDismiss();
      }}
    >
      <header>
        <strong>kinetik®</strong>
        {name && <button onClick={onDismiss}>Passer ↗</button>}
      </header>
      <main>
        {phase === "name" ? (
          <form
            className="arrival"
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.trim()) return;
              setFailed(!remember("name", draft.trim()));
              setName(draft.trim());
              setPhase("hi");
            }}
          >
            <label htmlFor="nickname">Comment t’appelles-tu ?</label>
            <input
              id="nickname"
              autoFocus
              maxLength={32}
              autoComplete="given-name"
              placeholder="Ton prénom"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <p>Ton prénom reste sur cet appareil.</p>
            <button className="launch-action" disabled={!draft.trim()}>
              Continuer →
            </button>
          </form>
        ) : phase === "hi" ? (
          <button className="hello" onClick={() => setPhase("summary")}>
            Hi <em>{name}</em>
            <span>.</span>
          </button>
        ) : (
          <section className="arrival" aria-live="polite">
            <small>
              {last
                ? "Dernière session · " +
                  new Date(last.updatedAtIso).toLocaleString("fr-FR", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "Bienvenue dans Kinetik"}
            </small>
            <h1>{last ? last.title || "Sans titre" : "Ta première page."}</h1>
            {last ? (
              <>
                <p>
                  {words} mot{words !== 1 && "s"} · {last.blocks.length} bloc
                  {last.blocks.length !== 1 && "s"}
                </p>
                <button
                  autoFocus
                  className="launch-action"
                  onClick={() => onResume(last.id)}
                >
                  Reprendre →
                </button>
              </>
            ) : (
              <p>Choisis un modèle ou commence sur une feuille vierge.</p>
            )}
            <button
              className={last ? "" : "launch-action"}
              onClick={onDocuments}
            >
              Mes documents ↗
            </button>
          </section>
        )}
      </main>
      <footer>
        {failed
          ? "Prénom non enregistré · stockage indisponible"
          : "KINETIK / STUDIO"}
        {phase === "summary" && (
          <button onClick={() => setPhase("name")}>Modifier mon prénom</button>
        )}
      </footer>
    </dialog>
  );
}
