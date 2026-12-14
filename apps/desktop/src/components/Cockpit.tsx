import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import {
  createEmptyDocument,
  type KinetikDocument,
  type WorkspaceDocumentMeta,
} from "@kinetik/shared";
import { workspaceStorage } from "../services/workspaceStorage";
import { library } from "../services/library";
import {
  day,
  classesOn,
  emptySchedule,
  move,
  task,
  useSaved,
  type Task,
} from "../services/productivity";
import { preference, remember } from "../services/preferences";
import {
  spacePrefix,
  spaceId,
  spacesKey,
  currentSpaceKey,
} from "../services/profile";
import { lazy, Suspense } from "react";
const Calendar = lazy(() =>
  import("./Schedule").then((m) => ({ default: m.Calendar })),
);
const Board = lazy(() =>
  import("./Schedule").then((m) => ({ default: m.Board })),
);
const Timetable = lazy(() =>
  import("./Schedule").then((m) => ({ default: m.Timetable })),
);
const Plan = lazy(() =>
  import("./Schedule").then((m) => ({ default: m.Plan })),
);
import { Daily, Report, Marks, Chapters } from "./Progress";
const Graph = lazy(() =>
  import("./Revision").then((m) => ({ default: m.Graph })),
);
const Revision = lazy(() =>
  import("./Revision").then((m) => ({ default: m.Revision })),
);
import "../styles/cockpit.css";
type Props = {
  docs: readonly WorkspaceDocumentMeta[];
  open: (id: string) => void;
  create: (d: KinetikDocument) => void;
};
function Spaces() {
  const [spaces] = useState<{ name: string; id: string }[]>(() => {
    try {
      const list = JSON.parse(localStorage.getItem(spacesKey) ?? "[]");
      return list.filter(
        (s: { name: string; id: string }) =>
          typeof s?.name === "string" && typeof s.id === "string",
      );
    } catch {
      return [];
    }
  });
  function enter(id: string) {
    try {
      if (id) {
        const root = spacePrefix(id) + "kinetik.";
        for (const k of ["name", "theme", "lang", "onboarded", "tourEdition"]) {
          const v = preference(k);
          if (v && !localStorage.getItem(root + k))
            localStorage.setItem(root + k, v);
        }
      }
      localStorage.setItem(currentSpaceKey, id);
      location.reload();
    } catch {
      alert("Impossible de changer d’espace.");
    }
  }
  return (
    <>
      <p>
        Chaque espace possède sa bibliothèque, ses réglages et ses objectifs. Le
        moteur de fichiers partagé reste associé à l’espace principal. Les
        sauvegardes se font espace par espace. Le changement recharge Kinetik.
      </p>
      {[{ id: "", name: "Principal" }, ...spaces].map((s) => (
        <div className="cp-line" key={s.id}>
          {s.name}
          <button disabled={spaceId === s.id} onClick={() => enter(s.id)}>
            {spaceId === s.id ? "Actif" : "Ouvrir"}
          </button>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(
            new FormData(e.currentTarget).get("space"),
          ).trim();
          if (
            !name ||
            [...spaces, { name: "Principal" }].some(
              (s) => s.name.toLowerCase() === name.toLowerCase(),
            )
          )
            return alert("Choisissez un nom différent.");
          const id = crypto.randomUUID();
          try {
            localStorage.setItem(
              spacesKey,
              JSON.stringify([...spaces, { name, id }]),
            );
            enter(id);
          } catch {
            alert("Stockage indisponible");
          }
        }}
      >
        <input
          name="space"
          placeholder="Nom de l’espace"
          maxLength={50}
          required
        />
        <button>Créer et ouvrir</button>
      </form>
    </>
  );
}
type Capture = { id: string; text: string; kind: string };
export function CaptureBox() {
  const [visible, show] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.code === "Space" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        show(true);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (visible) ref.current?.showModal();
  }, [visible]);
  if (!visible) return null;
  return (
    <dialog
      className="cp-capture kinetik-no-print"
      onClose={() => show(false)}
      ref={ref}
    >
      <h3>Capture rapide</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            kind = String(f.get("kind")),
            text = String(f.get("text")).trim();
          if (!text) return;
          try {
            const key = kind === "Tâche" ? "planner" : "inbox",
              items = JSON.parse(preference(key) ?? "[]");
            if (
              !Array.isArray(items) ||
              !remember(
                key,
                JSON.stringify([
                  ...items,
                  kind === "Tâche"
                    ? task(text)
                    : { text, kind, id: crypto.randomUUID() },
                ]),
              )
            )
              throw Error();
            e.currentTarget.reset();
            ref.current?.close();
          } catch {
            alert("Capture non enregistrée. Vérifiez le stockage.");
          }
        }}
      >
        <select name="kind">
          <option>Idée</option>
          <option>Formule</option>
          <option>Tâche</option>
        </select>
        <textarea name="text" placeholder="Note ou formule LaTeX" required />
        <button>Capturer</button>
        <button type="button" onClick={() => ref.current?.close()}>
          Fermer
        </button>
      </form>
    </dialog>
  );
}
function Inbox({ create }: { create: Props["create"] }) {
  const [items, save] = useSaved<Capture[]>("inbox", []);
  return (
    <>
      <p>
        Depuis Docs ou une feuille, appuyez sur Ctrl / Cmd + Maj + Espace. Les
        tâches rejoignent directement le planning.
      </p>
      {items.map((c) => (
        <section key={c.id}>
          <small>{c.kind}</small>
          <pre>{c.text}</pre>
          <button
            onClick={() =>
              create({
                ...createEmptyDocument(),
                title: c.text.slice(0, 55),
                blocks: [
                  c.kind === "Formule"
                    ? {
                        id: crypto.randomUUID(),
                        type: "latex",
                        expression: c.text,
                        caption: "",
                      }
                    : {
                        type: "paragraph",
                        id: crypto.randomUUID(),
                        content: c.text,
                      },
                ],
              })
            }
          >
            Copier dans une feuille
          </button>
          <button onClick={() => save(items.filter((x) => x.id !== c.id))}>
            Retirer
          </button>
        </section>
      ))}
    </>
  );
}
const tabs = [
  "Aujourd’hui",
  "Calendrier",
  "Kanban",
  "Répartir mes révisions",
  "Emploi du temps",
  "Bilan",
  "Notes",
  "Chapitres",
  "Fiches",
  "Examen",
  "Graphe",
  "Captures",
  "Espaces",
];
function Panel({ docs, open, create }: Props) {
  const [tab, set] = useState(0);
  const [tasks, save] = useSaved<Task[]>("planner", []);
  const [schedule, update] = useSaved("timetable", emptySchedule);
  const [local] = useState(() => {
    const { items } = library();
    const allowed = new Set(docs.filter((d) => !d.hasPin).map((d) => d.id));
    return workspaceStorage
      .localDocuments()
      .filter((d) => allowed.has(d.id) && !d.pinCode && !items[d.id]?.trashed);
  });
  const today = day(),
    due = tasks
      .filter((t) => !t.done)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          Number(b.priority) - Number(a.priority),
      );
  const props = { tasks, save, schedule };
  const classes = classesOn(schedule, today);
  const reviews = local
    .map((doc) => ({
      doc,
      count: doc.blocks.filter(
        (b) =>
          b.type === "flashcard" &&
          b.question.trim() &&
          b.answer.trim() &&
          (b.due ?? 0) <= Date.now(),
      ).length,
    }))
    .filter((x) => x.count);

  return (
    <>
      <nav>
        {tabs.map((t, i) => (
          <button key={t} aria-pressed={i === tab} onClick={() => set(i)}>
            {t}
          </button>
        ))}
      </nav>
      <div key={tab} className="cp-page">
        <h2>{tabs[tab]}</h2>
        <Suspense fallback={<p>Chargement…</p>}>
          {tab === 0 && (
            <>
              <div className="cp-summary">
                <strong>
                  {new Date().toLocaleDateString("fr-FR", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </strong>
                <span>
                  {due
                    .filter((t) => t.date <= today)
                    .reduce((sum, t) => sum + t.minutes, 0)}{" "}
                  min à prévoir
                </span>
                <button onClick={() => set(11)}>
                  Capture rapide · Ctrl / ⌘ ⇧ Espace
                </button>
              </div>
              <Daily tasks={tasks} />
              <div className="cp-two">
                <section>
                  <h3>
                    À faire · {due.filter((t) => t.date <= today).length} pour
                    aujourd’hui
                  </h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const title = String(
                        new FormData(e.currentTarget).get("title"),
                      ).trim();
                      if (title && save([...tasks, task(title)]))
                        e.currentTarget.reset();
                    }}
                  >
                    <input name="title" placeholder="Nouvelle tâche" required />
                    <button>Ajouter</button>
                  </form>
                  {due.slice(0, 10).map((t) => (
                    <div className="cp-line" key={t.id}>
                      <label>
                        <input
                          type="checkbox"
                          onChange={() =>
                            save(
                              tasks.map((x) =>
                                x.id === t.id ? move(t, 3) : x,
                              ),
                            )
                          }
                        />{" "}
                        {t.title}
                      </label>
                      <small>
                        {t.date} · {t.minutes} min
                      </small>
                    </div>
                  ))}
                </section>
                <div>
                  <section>
                    <h3>Cours du jour</h3>
                    {classes.length ? (
                      classes.map((c) => (
                        <p key={c.id}>
                          {c.start} · {c.title} {c.room}
                        </p>
                      ))
                    ) : (
                      <button onClick={() => set(4)}>
                        Configurer mon emploi du temps
                      </button>
                    )}
                  </section>
                  <section>
                    <h3>Cartes à réviser</h3>
                    {reviews.length ? (
                      reviews.map(({ doc, count }) => (
                        <button key={doc.id} onClick={() => open(doc.id)}>
                          {doc.title} · {count} ↗
                        </button>
                      ))
                    ) : (
                      <p>Aucune carte en attente.</p>
                    )}
                    <h3>Feuilles récentes</h3>
                    {docs.slice(0, 5).map((d) => (
                      <button key={d.id} onClick={() => open(d.id)}>
                        {d.title || "Sans titre"} ↗
                      </button>
                    ))}
                  </section>
                </div>
              </div>
            </>
          )}
          {tab === 1 && <Calendar {...props} />}
          {tab === 2 && <Board {...props} />}
          {tab === 3 && <Plan {...props} />}
          {tab === 4 && <Timetable schedule={schedule} save={update} />}
          {tab === 5 && <Report tasks={tasks} />}
          {tab === 6 && <Marks />}
          {tab === 7 && <Chapters />}
          {(tab === 8 || tab === 9) && (
            <Revision docs={local} create={create} exam={tab === 9} />
          )}
          {tab === 10 && <Graph docs={local} open={open} />}
          {tab === 11 && <Inbox create={create} />}
          {tab === 12 && <Spaces />}
        </Suspense>
      </div>
    </>
  );
}
export function Cockpit(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [visible, show] = useState(false);
  return (
    <>
      <button
        onClick={() => {
          show(true);
          ref.current?.showModal();
        }}
      >
        Tableau de bord
      </button>
      {createPortal(
        <dialog
          className="cockpit"
          ref={ref}
          onClose={() => show(false)}
          aria-label="Tableau de bord"
        >
          <div className="cp-head">
            <strong>Kinetik / {preference("name")}</strong>
            <button onClick={() => ref.current?.close()}>Fermer</button>
          </div>
          {visible && <Panel {...props} />}
        </dialog>,
        document.body,
      )}
    </>
  );
}
