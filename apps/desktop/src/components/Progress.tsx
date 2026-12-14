import { useState } from "react";
import {
  day,
  load,
  zero,
  useSaved,
  type History,
  type Task,
} from "../services/productivity";
export const targets = { words: 300, minutes: 45, cards: 10, tasks: 3 };
export const labels = {
  words: "Mots ajoutés",
  minutes: "Minutes Focus",
  cards: "Cartes révisées",
  tasks: "Tâches terminées",
};
type Metric = keyof typeof targets;
const metrics = Object.keys(labels) as Metric[];
function summary(data: History, tasks: Task[], dates: string[]) {
  const totals = {
    words: 0,
    minutes: 0,
    cards: 0,
    tasks: tasks.filter((t) => t.completed && dates.includes(t.completed))
      .length,
    cycles: 0,
    subjects: new Set<string>(),
  };
  for (const date of dates) {
    const d = data[date] ?? zero;
    totals.words += d.words;
    totals.cards += d.cards;
    totals.minutes += d.seconds;
    totals.cycles += d.cycles;
    d.subjects.forEach((s) => totals.subjects.add(s));
  }
  totals.minutes = Math.floor(totals.minutes / 60);
  return totals;
}
export function Daily({ tasks }: { tasks: Task[] }) {
  const [goals, save] = useSaved("goals", targets);
  const [editing, edit] = useState(false);
  const totals = summary(load<History>("activity", {}), tasks, [day()]);
  return (
    <>
      <div className="cp-line">
        <h3>Objectifs du jour</h3>
        <button onClick={() => edit(!editing)}>Régler les objectifs</button>
      </div>
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const next = { ...targets };
            for (const k of metrics) next[k] = Number(data.get(k));
            if (save(next)) edit(false);
          }}
        >
          {metrics.map((k) => (
            <label key={k}>
              {labels[k]}
              <input
                required
                type="number"
                min="1"
                defaultValue={goals[k]}
                name={k}
              />
            </label>
          ))}
          <button>Valider</button>
        </form>
      )}
      <div className="cp-grid">
        {metrics.map((k) => (
          <section key={k}>
            <small>{labels[k]}</small>
            <h3>
              {totals[k]} / {goals[k]}
            </h3>
            <progress max={goals[k]} value={totals[k]} />
          </section>
        ))}
      </div>
    </>
  );
}
export function Report({ tasks }: { tasks: Task[] }) {
  const history = load<History>("activity", {});
  const [offset, set] = useState(0),
    [selected, select] = useState(day());
  const week = (n: number) =>
    Array.from({ length: 7 }, (_, i) => day(i - 6 + 7 * n));
  const dates = week(offset),
    current = summary(history, tasks, dates),
    previous = summary(history, tasks, week(offset - 1));
  const one = summary(history, tasks, [selected]);
  return (
    <>
      <div className="cp-row">
        <button onClick={() => set(offset - 1)}>←</button>
        <strong>
          {dates[0]} → {dates[6]}
        </strong>
        <button disabled={!offset} onClick={() => set(offset + 1)}>
          →
        </button>
      </div>
      <p>
        Comparaison avec les sept jours précédents · {current.cycles} cycles
        terminés
      </p>
      <div className="cp-grid" key={offset}>
        {metrics.map((k) => (
          <section key={k}>
            <small>{labels[k]}</small>
            <h3>
              {current[k]}{" "}
              <small>
                {current[k] >= previous[k] ? "+" : ""}
                {current[k] - previous[k]}
              </small>
            </h3>
            <progress
              value={current[k]}
              max={Math.max(current[k], previous[k], 1)}
            />
            <p>Avant · {previous[k]}</p>
          </section>
        ))}
      </div>
      <p>
        Matières étudiées ·{" "}
        {[...current.subjects].join(", ") ||
          "Indiquez une matière en mode Focus."}
      </p>
      <h3>Activité · 26 semaines</h3>
      <div className="cp-heat">
        {Array.from({ length: 182 }, (_, i) => {
          const date = day(i - 181),
            d = summary(history, tasks, [date]);
          const score = d.words / 100 + d.minutes / 10 + d.cards / 3 + d.tasks;
          return (
            <button
              key={date}
              title={date}
              aria-label={date}
              aria-pressed={selected === date}
              style={{
                opacity: score ? Math.min(1, 0.32 + score * 0.12) : 0.13,
              }}
              onClick={() => select(date)}
            />
          );
        })}
      </div>
      <p>
        {selected} · {metrics.map((k) => labels[k] + " " + one[k]).join(" · ")}
      </p>
      <p>
        Les mots comptent les augmentations entre deux sauvegardes. Une minute
        de Focus est comptée après 60 secondes de travail actif.
      </p>
    </>
  );
}
type Mark = {
  subject: string;
  semester: string;
  value: number;
  weight: number;
  id: string;
};
export function Marks() {
  const [marks, save] = useSaved<Mark[]>("marks", []);
  const [semester, set] = useState("S1"),
    [target, aim] = useState(14),
    [weight, weigh] = useState(1);
  const visible = marks.filter((m) => m.semester === semester);
  const total = visible.reduce((n, m) => n + m.weight, 0),
    points = visible.reduce((n, m) => n + m.weight * m.value, 0);
  const need = (target * (total + weight) - points) / weight;
  return (
    <>
      <div className="cp-row">
        {["S1", "S2"].map((s) => (
          <button key={s} aria-pressed={semester === s} onClick={() => set(s)}>
            {s}
          </button>
        ))}
        <h3>Moyenne · {total ? (points / total).toFixed(2) : "—"} / 20</h3>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            subject = String(f.get("subject")).trim();
          if (
            subject &&
            save([
              ...marks,
              {
                subject,
                semester,
                value: Number(f.get("value")),
                weight: Number(f.get("weight")),
                id: crypto.randomUUID(),
              },
            ])
          )
            e.currentTarget.reset();
        }}
      >
        <input name="subject" required placeholder="Matière" />
        <label>
          Note / 20
          <input
            name="value"
            type="number"
            step=".01"
            min="0"
            max="20"
            required
          />
        </label>
        <label>
          Coefficient
          <input
            name="weight"
            type="number"
            min=".01"
            step=".01"
            defaultValue={1}
            required
          />
        </label>
        <button>Ajouter la note</button>
      </form>
      {visible.map((m) => (
        <div className="cp-line" key={m.id}>
          {m.subject}
          <b>
            {m.value}/20 × {m.weight}
          </b>
          <button onClick={() => save(marks.filter((x) => x.id !== m.id))}>
            Retirer
          </button>
        </div>
      ))}
      <h3>Simuler la prochaine note</h3>
      <div className="cp-row">
        <label>
          Objectif / 20
          <input
            type="number"
            min="0"
            max="20"
            value={target}
            onChange={(e) => aim(+e.target.value)}
          />
        </label>
        <label>
          Prochain coefficient
          <input
            type="number"
            min=".01"
            step=".01"
            value={weight}
            onChange={(e) => weigh(+e.target.value)}
          />
        </label>
      </div>
      <p>
        {weight <= 0 || target < 0 || target > 20
          ? "Vérifiez les valeurs."
          : need > 20
            ? "Objectif inaccessible avec cette seule note."
            : "Note nécessaire · " +
              Math.ceil(Math.max(0, need) * 100 - 1e-8) / 100 +
              " / 20"}
      </p>
    </>
  );
}
type Chapter = { id: string; title: string; subject: string; level: number };
export function Chapters() {
  const [items, save] = useSaved<Chapter[]>("chapters", []);
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            save([
              ...items,
              {
                subject: String(f.get("subject")),
                title: String(f.get("chapter")),
                level: 0,
                id: crypto.randomUUID(),
              },
            ])
          )
            e.currentTarget.reset();
        }}
      >
        <input required name="subject" placeholder="Matière" />
        <input required name="chapter" placeholder="Chapitre" />
        <button>Ajouter le chapitre</button>
      </form>
      {[...new Set(items.map((i) => i.subject))].map((s) => {
        const list = items.filter((i) => i.subject === s);
        return (
          <section key={s}>
            <h3>
              {s} · {list.filter((x) => x.level === 2).length}/{list.length}
            </h3>
            {list.map((i) => (
              <div className="cp-line" key={i.id}>
                {i.title}
                <select
                  aria-label={i.title}
                  value={i.level}
                  onChange={(e) =>
                    save(
                      items.map((x) =>
                        x.id === i.id ? { ...x, level: +e.target.value } : x,
                      ),
                    )
                  }
                >
                  {["À revoir", "Fragile", "Maîtrisé"].map((l, n) => (
                    <option value={n} key={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => save(items.filter((x) => x.id !== i.id))}
                >
                  Retirer
                </button>
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}
