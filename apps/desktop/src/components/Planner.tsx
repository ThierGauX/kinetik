import "../styles/planner.css";
import { useState, useRef } from "react";
import { preference, remember } from "../services/preferences";
type Task = {
  id: string;
  title: string;
  date: string;
  minutes: number;
  priority: boolean;
  done: boolean;
  doc: string;
};
function day(offset = 0) {
  const now = new Date();
  now.setDate(now.getDate() + offset);
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function readTasks(): Task[] {
  const data: unknown = JSON.parse(preference("planner") ?? "[]");
  if (
    !Array.isArray(data) ||
    !data.every(
      (t) =>
        t &&
        ["id", "title", "date", "doc"].every((k) => typeof t[k] === "string") &&
        typeof t.minutes === "number" &&
        typeof t.done === "boolean" &&
        typeof t.priority === "boolean",
    )
  )
    throw Error();
  return data;
}
export function Planner({
  docs,
  open,
  english,
}: {
  docs: readonly { id: string; title: string }[];
  open: (id: string) => void;
  english: boolean;
}) {
  const t = (fr: string, en: string) => (english ? en : fr);
  const ref = useRef<HTMLDialogElement>(null);
  const [tasks, set] = useState<Task[]>([]);
  const [error, warn] = useState("");
  const [editing, edit] = useState<Task>();
  const [filter, show] = useState("all");
  const today = day();
  const visible = tasks
    .filter(
      (x) =>
        filter === "all" ||
        (filter === "today" ? x.date <= today && !x.done : !x.done),
    )
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        a.date.localeCompare(b.date) ||
        Number(b.priority) - Number(a.priority),
    );
  const pending = visible.filter((x) => !x.done);
  function save(next: Task[]) {
    if ((preference("planner") ?? "[]") !== JSON.stringify(tasks)) {
      warn(
        t(
          "Planning modifié ou illisible. Fermez puis rouvrez le planning.",
          "Planner changed or unreadable. Close and reopen it.",
        ),
      );
      return false;
    }
    if (!remember("planner", JSON.stringify(next))) {
      warn(t("Enregistrement impossible", "Could not save"));
      return false;
    }
    warn("");
    set(next);
    return true;
  }
  function update(task: Task) {
    return save(tasks.map((x) => (x.id === task.id ? task : x)));
  }
  return (
    <>
      <button
        onClick={() => {
          try {
            set(readTasks());
            warn("");
          } catch {
            warn(t("Planning illisible", "Cannot load planner"));
            set([]);
          }
          edit(undefined);
          show("all");
          ref.current?.showModal();
        }}
      >
        {t("Planning", "Planner")}
      </button>
      <dialog className="planner" ref={ref}>
        <header>
          <h2>{t("Mon planning", "My planner")}</h2>
          <button onClick={() => ref.current?.close()}>
            {t("Fermer", "Close")}
          </button>
        </header>
        {error && <p role="alert">{error}</p>}
        <form
          key={editing?.id ?? "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            const title = String(data.get("title")).trim();
            if (!title) return;
            const task = {
              id: editing?.id ?? crypto.randomUUID(),
              title,
              date: String(data.get("date")),
              minutes: Number(data.get("minutes")),
              priority: data.has("priority"),
              done: editing?.done ?? false,
              doc: String(data.get("doc")),
            };
            if (editing ? update(task) : save([...tasks, task])) {
              edit(undefined);
              form.reset();
              show("all");
            }
          }}
        >
          <input
            required
            name="title"
            defaultValue={editing?.title}
            maxLength={160}
            placeholder={t(
              "Ex. Préparer le contrôle de maths",
              "Prepare for the maths test",
            )}
            aria-label={t("Tâche", "Task")}
          />
          <input
            required
            type="date"
            name="date"
            defaultValue={editing?.date ?? today}
            aria-label={t("Échéance", "Due date")}
          />
          <label>
            <input
              required
              type="number"
              name="minutes"
              min="1"
              max="1440"
              defaultValue={editing?.minutes ?? 25}
            />{" "}
            min
          </label>
          <select name="doc" defaultValue={editing?.doc}>
            <option value="">{t("Lier une feuille", "Link a sheet")}</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              name="priority"
              defaultChecked={editing?.priority}
            />{" "}
            {t("Prioritaire", "Priority")}
          </label>
          <button className="primary">
            {editing ? t("Enregistrer", "Save") : t("Ajouter", "Add")}
          </button>
          {editing && (
            <button type="button" onClick={() => edit(undefined)}>
              {t("Annuler", "Cancel")}
            </button>
          )}
        </form>
        <header>
          <select
            aria-label={t("Filtrer", "Filter")}
            value={filter}
            onChange={(e) => show(e.target.value)}
          >
            <option value="all">{t("Toutes", "All")}</option>
            <option value="open">{t("À faire", "Open")}</option>
            <option value="today">
              {t("Aujourd’hui et retards", "Today and overdue")}
            </option>
          </select>
          <strong>
            {pending.reduce((n, x) => n + x.minutes, 0)} min{" "}
            {t("restantes", "left")}
          </strong>
        </header>
        <progress
          max={tasks.length || 1}
          value={tasks.filter((x) => x.done).length}
          aria-label={t("Progression globale", "Total progress")}
        />
        {!visible.length && (
          <p>{t("Aucune tâche dans cette vue.", "No tasks here.")}</p>
        )}
        {visible.map((x) => {
          const doc = docs.find((d) => d.id === x.doc);
          return (
            <article key={x.id}>
              <input
                aria-label={x.title}
                type="checkbox"
                checked={x.done}
                onChange={() => {
                  if (update({ ...x, done: !x.done }) && editing?.id === x.id)
                    edit({ ...x, done: !x.done });
                }}
              />
              <div>
                <strong>
                  {x.priority ? "★ " : ""}
                  {x.done ? <s>{x.title}</s> : x.title}
                </strong>
                <div>
                  {!x.done && x.date < today && (
                    <b>{t("En retard · ", "Overdue · ")}</b>
                  )}
                  {x.date} · {x.minutes} min
                </div>
                {doc && (
                  <button
                    onClick={() => {
                      ref.current?.close();
                      open(doc.id);
                    }}
                  >
                    ↗ {doc.title}
                  </button>
                )}
              </div>
              {!x.done && x.date <= today && (
                <button
                  onClick={() => {
                    if (update({ ...x, date: day(1) })) edit(undefined);
                  }}
                >
                  {t("Demain", "Tomorrow")}
                </button>
              )}
              <button
                onClick={() => {
                  edit(x);
                  ref.current?.scrollTo(0, 0);
                }}
              >
                {t("Modifier", "Edit")}
              </button>
              <button
                aria-label={t("Supprimer ", "Delete ") + x.title}
                onClick={() => {
                  if (
                    confirm(
                      t("Supprimer cette tâche ?", "Delete this task?"),
                    ) &&
                    save(tasks.filter((y) => y.id !== x.id))
                  )
                    edit(undefined);
                }}
              >
                ×
              </button>
            </article>
          );
        })}
      </dialog>
    </>
  );
}
