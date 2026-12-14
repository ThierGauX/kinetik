import { useEffect, useState } from "react";
import {
  createEmptyDocument,
  type KinetikDocument,
  type KinetikBlock,
} from "@kinetik/shared";
import { LatexRenderer } from "./LatexRenderer";
import { record } from "../services/productivity";
type Question = { question: string; answer: string; math?: boolean };
function extract(doc: KinetikDocument) {
  const list: Question[] = [];
  let heading = "";
  for (const b of doc.blocks) {
    if (b.type === "heading") {
      heading = b.content;
      continue;
    }
    if (b.type === "flashcard") list.push(b);
    else if (b.type === "latex")
      list.push({
        question: b.caption || heading || "Quelle est la formule ?",
        answer: b.expression,
        math: true,
      });
    else if ("content" in b && b.content.trim()) {
      const match = b.content.match(
        /^(.{1,100}?)(?:\s*[:=]\s*| est (?:un |une )?)(.+)$/s,
      );
      if (match) list.push({ question: match[1]!, answer: match[2]! });
      else if (
        heading ||
        b.type === "callout" ||
        b.type === "quote" ||
        b.content.includes("**")
      ) {
        list.push({ question: heading || "À retenir", answer: b.content });
      }
      heading = "";
    }
  }
  return list.filter((x) => x.question.trim() && x.answer.trim());
}
function shuffle<T>(list: T[]) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
function Exam({
  cards,
  seconds,
  exit,
}: {
  cards: Question[];
  seconds: number;
  exit: () => void;
}) {
  const [end] = useState(() => Date.now() + seconds * 1000);
  const [left, tick] = useState(seconds);
  const [answers, set] = useState<string[]>([]);
  const [finished, finish] = useState(false);
  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      tick(n);
      if (!n) finish(true);
    }, 250);
    return () => clearInterval(id);
  }, [finished, end]);
  const clean = (s: string) => s.trim().replace(/\s+/g, " ").normalize("NFC");
  const good = cards.map((c, i) => clean(c.answer) === clean(answers[i] ?? ""));
  return (
    <>
      <h3>
        {finished
          ? "Note · " +
            ((20 * good.filter(Boolean).length) / cards.length).toFixed(1) +
            " / 20"
          : "Temps restant · " +
            Math.floor(left / 60) +
            ":" +
            String(left % 60).padStart(2, "0")}
      </h3>
      <p>
        Correction par correspondance exacte, espaces normalisés. Pour les
        formules, saisissez le code LaTeX.
      </p>
      {cards.map((c, i) => (
        <section key={i}>
          <strong>
            {i + 1}. {c.question}
          </strong>
          <textarea
            aria-label={"Réponse " + (i + 1)}
            disabled={finished}
            value={answers[i] ?? ""}
            onChange={(e) => {
              const next = [...answers];
              next[i] = e.target.value;
              set(next);
            }}
          />
          {finished && (
            <p>{good[i] ? "✓ Correct" : "Réponse attendue · " + c.answer}</p>
          )}
        </section>
      ))}
      {finished ? (
        <button onClick={exit}>Nouvel examen</button>
      ) : (
        <button
          onClick={() => {
            record({ cards: answers.filter((a) => a?.trim()).length });
            finish(true);
          }}
        >
          Corriger mes réponses
        </button>
      )}
    </>
  );
}
export function Revision({
  docs,
  create,
  exam,
}: {
  docs: KinetikDocument[];
  create: (d: KinetikDocument) => void;
  exam: boolean;
}) {
  const [id, pick] = useState(docs[0]?.id);
  const [session, start] = useState<{ cards: Question[]; seconds: number }>();
  const doc = docs.find((d) => d.id === id);
  if (!doc)
    return (
      <p>Ouvrez et enregistrez une feuille non verrouillée pour commencer.</p>
    );
  if (session) return <Exam {...session} exit={() => start(undefined)} />;
  const cards = extract(doc);
  function generate() {
    const blocks: KinetikBlock[] = cards.map((c) => ({
      type: "flashcard",
      id: crypto.randomUUID(),
      question: c.question,
      answer: c.answer,
    }));
    create({
      ...createEmptyDocument(doc!.themeId),
      title: "Révision · " + doc!.title,
      blocks,
      links: [doc!.id],
      subtitle: "Cartes extraites du cours",
    });
  }
  return (
    <>
      <select
        aria-label="Cours"
        value={id}
        onChange={(e) => pick(e.target.value)}
      >
        {docs.map((d) => (
          <option key={d.id} value={d.id}>
            {d.title}
          </option>
        ))}
      </select>
      <p>
        {cards.length} questions détectées à partir des cartes, formules, titres
        et définitions du type « Terme : définition ».
      </p>
      {!!cards.length &&
        (exam ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              start({
                cards: shuffle(cards).slice(0, Number(f.get("n"))),
                seconds: 60 * Number(f.get("duration")),
              });
            }}
          >
            <label>
              Questions
              <input
                key={id}
                name="n"
                type="number"
                defaultValue={cards.length}
                required
                min="1"
                max={cards.length}
              />
            </label>
            <label>
              Minutes
              <input
                name="duration"
                type="number"
                defaultValue="10"
                required
                min="1"
                max="240"
              />
            </label>
            <button>Démarrer l’examen</button>
          </form>
        ) : (
          <>
            <button onClick={generate}>Créer la fiche de révision</button>
            {cards.map((c, i) => (
              <section key={i}>
                <b>{c.question}</b>
                {c.math ? (
                  <LatexRenderer expression={c.answer} displayMode />
                ) : (
                  <p>{c.answer}</p>
                )}
              </section>
            ))}
          </>
        ))}
    </>
  );
}
export function Graph({
  docs,
  open,
}: {
  docs: KinetikDocument[];
  open: (id: string) => void;
}) {
  const [selected, select] = useState(docs[0]?.id);
  const center = docs.find((d) => d.id === selected);
  if (!center)
    return <p>Enregistrez une première feuille pour explorer les liens.</p>;
  const linked = docs.filter(
    (d) =>
      d.id !== selected &&
      (d.links?.includes(center.id) || center.links?.includes(d.id)),
  );
  const others = linked.slice(0, 12);
  return (
    <>
      <div className="cp-row">
        <select
          value={selected}
          aria-label="Centre du graphe"
          onChange={(e) => select(e.target.value)}
        >
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
        <button onClick={() => open(center.id)}>Ouvrir cette feuille ↗</button>
      </div>
      <p>
        {linked.length} relation{linked.length !== 1 ? "s" : ""}. Créez des
        liens depuis les commandes d’une feuille. Cliquez sur un nœud pour
        recentrer le graphe.
      </p>
      <div className="cp-network">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {others.map((d, i) => (
            <line
              key={d.id}
              x1={50}
              y1={50}
              x2={50 + 36 * Math.cos((i * 2 * Math.PI) / others.length)}
              y2={50 + 40 * Math.sin((i * 2 * Math.PI) / others.length)}
              stroke="currentColor"
              strokeWidth=".2"
            />
          ))}
        </svg>
        {[center, ...others].map((d, i) => {
          const a = ((i - 1) * Math.PI * 2) / (others.length || 1);
          return (
            <button
              key={d.id}
              aria-pressed={!i}
              title={d.title}
              style={{
                left: (i ? 50 + 36 * Math.cos(a) : 50) + "%",
                top: (i ? 50 + 40 * Math.sin(a) : 50) + "%",
              }}
              onClick={() => select(d.id)}
            >
              {d.title}
            </button>
          );
        })}
      </div>
      {linked.map((d) => (
        <div className="cp-line" key={d.id}>
          <button onClick={() => select(d.id)}>
            {center.links?.includes(d.id) ? "→" : "←"} {d.title}
          </button>
          <button onClick={() => open(d.id)}>Ouvrir</button>
        </div>
      ))}
    </>
  );
}
