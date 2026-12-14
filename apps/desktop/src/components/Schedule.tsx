import { useState } from "react";
import {
  classesOn,
  day,
  dateOf,
  move,
  status,
  task,
  useSaved,
  type Task,
  type Schedule,
} from "../services/productivity";
type Props = {
  tasks: Task[];
  save: (next: Task[]) => boolean;
  schedule: Schedule;
};
export const weekdays = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
export function Calendar({ tasks, save, schedule }: Props) {
  const [pivot, set] = useState(day),
    [view, choose] = useState("Semaine");
  const anchor = dateOf(pivot);
  function shift(n: number) {
    if (view === "Mois") {
      anchor.setDate(1);
      anchor.setMonth(anchor.getMonth() + n);
      set(day(0, anchor));
    } else set(day(n * (view === "Jour" ? 1 : 7), anchor));
  }
  const month = anchor.getMonth();
  if (view === "Mois") anchor.setDate(1);
  const offset = view === "Jour" ? 0 : (anchor.getDay() + 6) % 7;
  const days = Array.from(
    { length: view === "Mois" ? 42 : view === "Jour" ? 1 : 7 },
    (_, i) => day(i - offset, anchor),
  );
  return (
    <>
      <div className="cp-row">
        {["Jour", "Semaine", "Mois"].map((v) => (
          <button key={v} aria-pressed={v === view} onClick={() => choose(v)}>
            {v}
          </button>
        ))}
        <button onClick={() => shift(-1)}>←</button>
        <button onClick={() => set(day())}>Aujourd’hui</button>
        <button onClick={() => shift(1)}>→</button>
        <strong>
          {dateOf(pivot).toLocaleDateString("fr-FR", {
            month: "long",
            year: "numeric",
          })}
        </strong>
      </div>
      <p>
        Déplacez une tâche sur un jour ou modifiez sa date. Cliquez sur un
        numéro pour ouvrir la journée.
      </p>
      <div className="cp-scroll">
        <div className={"cp-days " + (view === "Jour" ? "single" : "")}>
          {days.map((date) => (
            <section
              key={date}
              data-date={date}
              data-today={date === day()}
              data-out={view === "Mois" && dateOf(date).getMonth() !== month}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = e.dataTransfer.getData("application/kinetik-task");
                if (id)
                  save(tasks.map((t) => (t.id === id ? { ...t, date } : t)));
              }}
            >
              <button
                onClick={() => {
                  set(date);
                  choose("Jour");
                }}
              >
                {dateOf(date).toLocaleDateString("fr-FR", {
                  weekday: "short",
                  day: "numeric",
                })}
              </button>
              {schedule.holidays
                .filter((h) => date >= h.start && date <= h.end)
                .map((h) => (
                  <small key={h.id}>{h.title}</small>
                ))}
              {classesOn(schedule, date).map((c) => (
                <small key={c.id}>
                  {c.start}–{c.end} · {c.title} {c.room}
                </small>
              ))}
              {tasks
                .filter((t) => t.date === date)
                .map((t) => (
                  <div
                    key={t.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("application/kinetik-task", t.id)
                    }
                    className="cp-ticket"
                  >
                    {t.done ? "✓ " : t.priority ? "★ " : ""}
                    {t.title}
                    {view === "Jour" && (
                      <input
                        aria-label={"Date " + t.title}
                        type="date"
                        value={date}
                        onChange={(e) => {
                          const next = e.target.value;
                          if (next)
                            save(
                              tasks.map((x) =>
                                x.id === t.id ? { ...x, date: next } : x,
                              ),
                            );
                        }}
                      />
                    )}
                  </div>
                ))}
              {view === "Jour" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const title = String(
                      new FormData(e.currentTarget).get("title"),
                    ).trim();
                    if (title && save([...tasks, task(title, date)]))
                      e.currentTarget.reset();
                  }}
                >
                  <input name="title" placeholder="Nouvelle tâche" required />
                  <button>Ajouter</button>
                </form>
              )}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
export function Board({ tasks, save }: Props) {
  const [columns, rename] = useSaved("columns", [
    "À faire",
    "En cours",
    "À vérifier",
    "Terminé",
  ]);
  function change(id: string, n: number) {
    save(tasks.map((t) => (t.id === id ? move(t, n) : t)));
  }
  return (
    <>
      <p>
        Renommez les colonnes et déplacez vos tâches. La dernière colonne valide
        le travail.
      </p>
      <div className="cp-scroll">
        <div className="cp-board">
          {columns.map((col, i) => (
            <section
              key={i}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) =>
                change(e.dataTransfer.getData("application/kinetik-task"), i)
              }
            >
              <input
                aria-label={"Colonne " + (i + 1)}
                value={col}
                onChange={(e) =>
                  rename(columns.map((s, j) => (i === j ? e.target.value : s)))
                }
              />
              {tasks
                .filter((t) => status(t) === i)
                .map((t) => (
                  <div
                    key={t.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("application/kinetik-task", t.id)
                    }
                    className="cp-ticket"
                  >
                    <strong>
                      {t.priority ? "★ " : ""}
                      {t.title}
                    </strong>
                    <p>
                      {t.date} · {t.minutes} min
                    </p>
                    <select
                      aria-label={"État " + t.title}
                      value={i}
                      onChange={(e) => change(t.id, +e.target.value)}
                    >
                      {columns.map((s, j) => (
                        <option value={j} key={j}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = String(
                    new FormData(e.currentTarget).get("title"),
                  ).trim();
                  if (title && save([...tasks, move(task(title), i)]))
                    e.currentTarget.reset();
                }}
              >
                <input
                  placeholder="+ Tâche puis Entrée"
                  required
                  name="title"
                />
              </form>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
export function Timetable({
  schedule,
  save,
}: {
  schedule: Schedule;
  save: (s: Schedule) => boolean;
}) {
  const { courses, holidays } = schedule;
  return (
    <>
      <h3>Cours hebdomadaires</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            get = (k: string) => String(f.get(k)).trim();
          const c = {
            title: get("title"),
            weekday: +get("weekday"),
            start: get("start"),
            end: get("end"),
            teacher: get("teacher"),
            room: get("room"),
            id: crypto.randomUUID(),
          };
          if (!c.title || c.start >= c.end)
            return alert("Vérifiez la matière et les horaires.");
          if (
            courses.some(
              (x) =>
                x.weekday === c.weekday && x.start < c.end && x.end > c.start,
            )
          )
            return alert("Ce créneau chevauche un autre cours.");
          if (save({ courses: [...courses, c], holidays }))
            e.currentTarget.reset();
        }}
      >
        <input name="title" required placeholder="Matière" />
        <select name="weekday">
          {weekdays.map((d, i) => (
            <option value={(i + 1) % 7} key={d}>
              {d}
            </option>
          ))}
        </select>
        <input type="time" required name="start" defaultValue="08:00" />
        <input type="time" required name="end" defaultValue="09:00" />
        <input name="room" placeholder="Salle" />
        <input name="teacher" placeholder="Professeur" />
        <button>Ajouter le cours</button>
      </form>
      {[...courses]
        .sort(
          (a, b) =>
            ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7) ||
            a.start.localeCompare(b.start),
        )
        .map((c) => (
          <div className="cp-line" key={c.id}>
            <strong>
              {weekdays[(c.weekday + 6) % 7]} {c.start}–{c.end} · {c.title}
            </strong>
            {c.room} {c.teacher}
            <button
              onClick={() =>
                save({
                  courses: courses.filter((x) => x.id !== c.id),
                  holidays,
                })
              }
            >
              Retirer
            </button>
          </div>
        ))}
      <h3>Vacances · suspension des cours</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget),
            start = String(data.get("start")),
            end = String(data.get("end"));
          if (end < start) return alert("Dates inversées");
          if (
            save({
              courses,
              holidays: [
                ...holidays,
                {
                  start,
                  end,
                  title: String(data.get("title")),
                  id: crypto.randomUUID(),
                },
              ],
            })
          )
            e.currentTarget.reset();
        }}
      >
        <input name="title" defaultValue="Vacances" required />
        <input name="start" type="date" required />
        <input name="end" type="date" required />
        <button>Ajouter la période</button>
      </form>
      {holidays.map((h) => (
        <div className="cp-line" key={h.id}>
          {h.title} · {h.start} → {h.end}
          <button
            onClick={() =>
              save({ courses, holidays: holidays.filter((x) => x.id !== h.id) })
            }
          >
            Retirer
          </button>
        </div>
      ))}
    </>
  );
}
export function Plan({ tasks, save, schedule }: Props) {
  const [plan, set] = useState<Task[]>([]);
  const [missing, setMissing] = useState(0);
  return (
    <>
      <h3>Préparer un examen</h3>
      <p>
        Le temps disponible est un budget quotidien hors cours. Les tâches
        ouvertes sont déduites. Les séances sont espacées jusqu’à la veille de
        l’épreuve.
      </p>
      <form
        onChange={() => set([])}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget),
            exam = String(data.get("exam")),
            title = String(data.get("title")).trim();
          if (!title) return;
          let remaining = Number(data.get("total"));
          const slots = [];
          for (let i = 0; i < 366; i++) {
            const date = day(i);
            if (date >= exam) break;
            if (data.has("week") && [6, 0].includes(dateOf(date).getDay()))
              continue;
            if (
              data.has("holidays") &&
              schedule.holidays.some((h) => date >= h.start && date <= h.end)
            )
              continue;
            const available =
              Number(data.get("budget")) -
              tasks
                .filter((t) => !t.done && t.date === date)
                .reduce((s, t) => s + t.minutes, 0);
            if (available > 0) slots.push({ date, available });
          }
          const next = [];
          // Never leave more work than the later slots can accommodate.
          let capacity = slots.reduce((sum, s) => sum + s.available, 0);
          for (const [i, slot] of slots.entries()) {
            capacity -= slot.available;
            if (!remaining) break;
            const left = slots.length - i;
            const minutes = Math.min(
              slot.available,
              remaining,
              Math.max(remaining - capacity, Math.ceil(remaining / left)),
            );
            next.push(task("Révision · " + title, slot.date, minutes));
            remaining -= minutes;
          }
          set(next);
          setMissing(remaining);
        }}
      >
        <input required name="title" placeholder="Examen" />
        <label>
          Épreuve
          <input
            type="date"
            name="exam"
            required
            min={day(1)}
            max={day(366)}
            defaultValue={day(7)}
          />
        </label>
        <label>
          Travail total (min)
          <input
            type="number"
            name="total"
            min="1"
            defaultValue="180"
            required
          />
        </label>
        <label>
          Min / jour
          <input
            type="number"
            name="budget"
            min="1"
            max="1440"
            defaultValue="60"
            required
          />
        </label>
        <label>
          <input type="checkbox" name="week" /> Hors week-end
        </label>
        <label>
          <input type="checkbox" name="holidays" /> Hors vacances
        </label>
        <button>Répartir</button>
      </form>
      {!!missing && (
        <p role="alert">Il manque {missing} minutes de disponibilité.</p>
      )}
      {!!plan.length && (
        <button
          onClick={() => {
            if (save([...tasks, ...plan])) {
              set([]);
              setMissing(0);
            }
          }}
        >
          Ajouter {plan.length} séances au planning
        </button>
      )}
      {plan.map((t) => (
        <div className="cp-line" key={t.id}>
          {t.date} · {t.title}
          <b>{t.minutes} min</b>
        </div>
      ))}
    </>
  );
}
