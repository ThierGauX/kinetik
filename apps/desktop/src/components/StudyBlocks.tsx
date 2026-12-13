import { useState } from "react";
import type { KinetikBlock, KinetikDocument, BoardCard } from "@kinetik/shared";
import type { Edit } from "./EditorTools";

type Board = Extract<KinetikBlock, { type: "kanban" }>;
type Flash = Extract<KinetikBlock, { type: "flashcard" }>;
const stages = ["À faire", "En cours", "Terminé"];
export function BoardBlock({
  block,
  readMode,
  update,
}: {
  block: Board;
  readMode: boolean;
  update: (b: Board) => void;
}) {
  const [draft, setDraft] = useState("");
  const [drag, setDrag] = useState("");
  function patch(id: string, change: Partial<BoardCard>) {
    update({
      ...block,
      cards: block.cards.map((c) => (c.id === id ? { ...c, ...change } : c)),
    });
  }
  function move(id: string, stage: number) {
    if (readMode || stage < 0 || stage > 2) return;
    patch(id, { stage: stage as BoardCard["stage"] });
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(
          `[data-element="${CSS.escape(block.id)}"] [data-card="${CSS.escape(id)}"] input`,
        )
        ?.focus(),
    );
  }
  return (
    <section className="rich-panel">
      {!readMode && (
        <form
          className="tools kinetik-no-print"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            update({
              ...block,
              cards: [
                ...block.cards,
                { id: crypto.randomUUID(), text: draft.trim(), stage: 0 },
              ],
            });
            setDraft("");
          }}
        >
          <input
            type="text"
            aria-label="Nouvelle tâche"
            value={draft}
            placeholder="Nouvelle tâche…"
            onChange={(e) => setDraft(e.target.value)}
          />
          <button className="primary">+ Ajouter</button>
          <small>Alt + ← ou → pour déplacer</small>
        </form>
      )}
      <div className="board">
        {([0, 1, 2] as const).map((stage) => {
          const cards = block.cards.filter((c) => c.stage === stage);
          return (
            <section
              key={stage}
              onDragOver={(e) => {
                if (drag) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              onDrop={(e) => {
                if (drag) {
                  e.preventDefault();
                  e.stopPropagation();
                  move(drag, stage);
                  setDrag("");
                }
              }}
            >
              <h4>
                {stages[stage]} · {cards.length}
              </h4>
              {cards.map((card) => (
                <div
                  key={card.id}
                  data-card={card.id}
                  draggable={!readMode}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", card.text);
                    setDrag(card.id);
                  }}
                  onDragEnd={() => setDrag("")}
                  onKeyDown={(e) => {
                    if (
                      e.altKey &&
                      ["ArrowLeft", "ArrowRight"].includes(e.key)
                    ) {
                      e.preventDefault();
                      move(
                        card.id,
                        card.stage + (e.key === "ArrowLeft" ? -1 : 1),
                      );
                    }
                  }}
                >
                  {readMode ? (
                    <>
                      <p>{card.text}</p>
                      <small>{card.due}</small>
                    </>
                  ) : (
                    <>
                      <input
                        type="text"
                        aria-label="Tâche"
                        value={card.text}
                        onChange={(e) =>
                          patch(card.id, { text: e.target.value })
                        }
                      />
                      <input
                        type="date"
                        aria-label="Échéance de la carte"
                        value={card.due ?? ""}
                        onChange={(e) =>
                          patch(card.id, { due: e.target.value })
                        }
                      />
                      <footer className="tools">
                        <button
                          disabled={stage === 0}
                          aria-label="Colonne précédente"
                          onClick={() => move(card.id, stage - 1)}
                        >
                          ←
                        </button>
                        <button
                          disabled={stage === 2}
                          aria-label="Colonne suivante"
                          onClick={() => move(card.id, stage + 1)}
                        >
                          →
                        </button>
                        <button
                          aria-label="Retirer la tâche"
                          onClick={() =>
                            update({
                              ...block,
                              cards: block.cards.filter(
                                (c) => c.id !== card.id,
                              ),
                            })
                          }
                        >
                          ×
                        </button>
                      </footer>
                    </>
                  )}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </section>
  );
}

export function CardBlock({
  block,
  readMode,
  update,
}: {
  block: Flash;
  readMode: boolean;
  update: (b: Flash) => void;
}) {
  return (
    <section className="rich-panel">
      <small>CARTE DE RÉVISION</small>
      {readMode ? (
        <>
          <h3>{block.question}</h3>
          <p>{block.answer}</p>
        </>
      ) : (
        <>
          <input
            type="text"
            placeholder="Question"
            value={block.question}
            onChange={(e) =>
              update({ ...block, question: e.target.value, due: 0, streak: 0 })
            }
          />
          <textarea
            placeholder="Réponse"
            value={block.answer}
            onChange={(e) =>
              update({ ...block, answer: e.target.value, due: 0, streak: 0 })
            }
          />
          <small>
            {block.due
              ? "Prochaine révision · " +
                new Date(block.due).toLocaleString("fr-FR")
              : "Commandes → Réviser"}
          </small>
        </>
      )}
    </section>
  );
}

type StudyProps = { doc: KinetikDocument; change: Edit };
export function Review({ doc, change }: StudyProps) {
  const [reveal, setReveal] = useState(false);
  const [count, setCount] = useState(0);
  const cards = doc.blocks
    .filter(
      (b): b is Flash =>
        b.type === "flashcard" && !!b.question.trim() && !!b.answer.trim(),
    )
    .sort((a, b) => (a.due ?? 0) - (b.due ?? 0));
  const card = cards[0];
  function grade(known: boolean) {
    if (!card) return;
    const streak = known ? (card.streak ?? 0) + 1 : 0;
    const due =
      Date.now() + (known ? Math.min(30, 2 ** (streak - 1)) * 86400000 : 60000);
    change({
      blocks: doc.blocks.map((b) =>
        b.id === card.id ? { ...card, due, streak } : b,
      ),
    });
    setCount(count + 1);
    setReveal(false);
  }
  if (!card)
    return <p>Ajoutez une carte avec /carte et remplissez les deux champs.</p>;
  if ((card.due ?? 0) > Date.now())
    return (
      <p>
        {count} réponse(s) dans cette séance. Prochaine carte le{" "}
        {new Date(card.due!).toLocaleString("fr-FR")}.
      </p>
    );
  return (
    <div key={card.id} className="rich-panel">
      <small>
        {cards.filter((c) => (c.due ?? 0) <= Date.now()).length} à revoir
      </small>
      <h3>{card.question}</h3>
      {reveal ? (
        <>
          <p>{card.answer}</p>
          <div className="tools">
            <button onClick={() => grade(false)}>À revoir dans 1 min</button>
            <button className="primary" onClick={() => grade(true)}>
              Acquise
            </button>
          </div>
        </>
      ) : (
        <div className="tools">
          <button className="primary" onClick={() => setReveal(true)}>
            Voir la réponse
          </button>
        </div>
      )}
    </div>
  );
}
export function Agenda({ doc, change }: StudyProps) {
  const tasks: {
    id: string;
    text: string;
    due?: string;
    done: boolean;
    toggle: () => void;
  }[] = [];
  for (const b of doc.blocks) {
    if (b.type === "listitem" && b.listKind === "todo")
      tasks.push({
        id: b.id,
        text: b.content,
        due: b.due,
        done: !!b.checked,
        toggle: () =>
          change({
            blocks: doc.blocks.map((i) =>
              i.id === b.id ? { ...b, checked: !b.checked } : i,
            ),
          }),
      });
    if (b.type === "kanban")
      for (const c of b.cards)
        tasks.push({
          id: b.id + c.id,
          text: c.text,
          due: c.due,
          done: c.stage === 2,
          toggle: () =>
            change({
              blocks: doc.blocks.map((i) =>
                i.id === b.id
                  ? {
                      ...b,
                      cards: b.cards.map((t) =>
                        t.id === c.id
                          ? { ...t, stage: t.stage === 2 ? 0 : 2 }
                          : t,
                      ),
                    }
                  : i,
              ),
            }),
        });
  }
  if (!tasks.length)
    return <p>Ajoutez des tâches dans cette feuille avec /todo ou /kanban.</p>;
  return (
    <>
      {tasks
        .sort(
          (a, b) =>
            Number(a.done) - Number(b.done) ||
            (a.due || "z").localeCompare(b.due || "z"),
        )
        .map((t) => (
          <label key={t.id} className="select-line">
            <input type="checkbox" checked={t.done} onChange={t.toggle} />
            <time>{t.due || "Sans date"}</time>
            <span style={{ textDecoration: t.done ? "line-through" : "none" }}>
              {t.text}
            </span>
          </label>
        ))}
    </>
  );
}
