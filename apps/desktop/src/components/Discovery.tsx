import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { AppLanguage } from "../services/preferences";
import { formula, intersections } from "../services/functions";

export const TOUR_EDITION = "atelier-1";

const chapters = [
  {
    id: "graph",
    color: "#ccf76a",
    fr: [
      "Grapheur",
      "Joue avec la courbe.",
      "Fais varier a. Les points indiquent où la sinusoïde coupe la droite. Dans le Laboratoire, tu peux changer les deux fonctions et insérer ton tracé.",
      "Laboratoire → Grapheur",
    ],
    en: [
      "Plotter",
      "Shape the curve.",
      "Move a to see where the sine wave crosses the line. In the lab you can edit both functions and insert a snapshot.",
      "Lab → Plotter",
    ],
  },
  {
    id: "mesh",
    color: "#9fdaff",
    fr: [
      "Surface 3D",
      "Prends un autre angle.",
      "Fais pivoter le relief avec le curseur. Dans le Laboratoire, saisis une fonction de x et y, déplace le vecteur et lis sa norme.",
      "Laboratoire → Surface 3D",
    ],
    en: [
      "3D surface",
      "Find another angle.",
      "Use the slider to rotate the surface. In the lab, enter a function of x and y, change the vector and read its length.",
      "Lab → 3D surface",
    ],
  },
  {
    id: "motion",
    color: "#ffbc83",
    fr: [
      "Simulations",
      "Ralentis le temps.",
      "Avance de 0,1 seconde pour suivre le pendule. Explore aussi la charge d’un circuit RC, la propagation d’une onde et les probabilités.",
      "Laboratoire → Simulations",
    ],
    en: [
      "Simulations",
      "Slow down time.",
      "Step forward by 0.1 seconds to follow the pendulum. Explore an RC circuit, a travelling wave or a probability experiment.",
      "Lab → Simulations",
    ],
  },
  {
    id: "math",
    color: "#d5b9ff",
    fr: [
      "Calcul formel",
      "Passe de la formule au résultat.",
      "Essaie les trois opérations sur ce polynôme. SymPy calcule aussi les limites et les racines. Tape /math pour composer une formule avec la palette LaTeX.",
      "Laboratoire → Calcul formel",
    ],
    en: [
      "Symbolic math",
      "Go from formula to result.",
      "Try three operations on this polynomial. SymPy can also find limits and roots. Type /math to write an equation using the LaTeX palette.",
      "Lab → Symbolic math",
    ],
  },
  {
    id: "code",
    color: "#94e7cf",
    fr: [
      "Cellules",
      "Trois langages, une feuille.",
      "Retrouve la même moyenne en Python, JavaScript et SQL. Tape /py, /js ou /sql puis lance ta cellule avec Maj + Entrée.",
      "/py   ·   /js   ·   /sql",
    ],
    en: [
      "Cells",
      "Three languages, one page.",
      "Compare the same average in Python, JavaScript and SQL. Type /py, /js or /sql and press Shift + Enter to run a cell.",
      "/py   ·   /js   ·   /sql",
    ],
  },
  {
    id: "trace",
    color: "#ffd884",
    fr: [
      "Débogage Python",
      "Suis chaque variable.",
      "Avance dans cet exemple pour voir les valeurs après chaque ligne. Dans une cellule Python, règle a et texte avec Paramètres, puis utilise Déboguer pour parcourir la trace.",
      "Python → Paramètres / Déboguer",
    ],
    en: [
      "Python debugging",
      "Follow each variable.",
      "Step through the example to see values after each line. Use Parameters to set a and texte in a Python cell, then Debug to review the trace.",
      "Python → Parameters / Debug",
    ],
  },
  {
    id: "studio",
    color: "#feb8c8",
    fr: [
      "Kinetik Studio",
      "Donne du style à tes pages.",
      "Essaie trois ambiances ici. Le Studio propose 20 thèmes, 50 polices, quatre fonds animés, le verre dépoli et une alternance jour/nuit. Chaque feuille peut avoir sa propre couverture.",
      "Studio → Design · Style de page",
    ],
    en: [
      "Kinetik Studio",
      "Make the page yours.",
      "Try three looks here. Studio offers 20 themes, 50 fonts, four moving backgrounds, frosted glass and day/night switching. Each page can have its own cover.",
      "Studio → Design · Page style",
    ],
  },
  {
    id: "zen",
    color: "#a6cafc",
    fr: [
      "Concentration",
      "Garde le fil.",
      "Essaie Zen pour faire disparaître les commandes. Dans le Studio, choisis une ambiance sonore, un effet de frappe ou le curseur fluide. Déplace les panneaux par leur poignée.",
      "Zen · Échap pour quitter",
    ],
    en: [
      "Focus",
      "Stay in the flow.",
      "Try Zen to hide the controls. In Studio, pick a soundscape, a typing effect or a smooth cursor. Move panels by their handles.",
      "Zen · Press Escape to exit",
    ],
  },
  {
    id: "review",
    color: "#c8ee8b",
    fr: [
      "Révisions",
      "À toi de répondre.",
      "Retourne la carte. Avec /carte, transforme tes notes en questions. Ouvre les commandes pour réviser ou retrouver l’agenda de ton Kanban.",
      "Ctrl / Cmd + K → Réviser",
    ],
    en: [
      "Review",
      "Your turn.",
      "Flip the card. Use /carte to turn notes into questions. Open the command palette to review cards or check the agenda for your board.",
      "Ctrl / Cmd + K → Review",
    ],
  },
  {
    id: "sheet",
    color: "#ffc7a6",
    fr: [
      "Documents",
      "Commence à ta façon.",
      "Modifie le nombre de places. Le total se met à jour comme dans un tableur /excel. Pars d’une feuille vierge ou de l’un des 45 modèles, dicte ton texte et présente ta feuille.",
      "Docs → Modèles · Présenter",
    ],
    en: [
      "Documents",
      "Start your way.",
      "Change the number of seats to update the total, just like a spreadsheet in /excel. Start with a blank sheet or one of 45 templates, dictate your text and present your work.",
      "Docs → Templates · Present",
    ],
  },
] as const;
type Chapter = (typeof chapters)[number]["id"];
const number = (n: number) => String(n).padStart(2, "0");

export function Orbit() {
  return (
    <svg
      className="welcome-orbit"
      viewBox="-220 -220 440 440"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      {Array.from({ length: 44 }, (_, i) => (
        <ellipse
          key={i}
          pathLength="1"
          style={{ animationDelay: i * 16 + "ms" }}
          cx={46}
          rx={128}
          ry={62 + i * 0.72}
          transform={`rotate(${i * 8.18})`}
        />
      ))}
      <circle cx="165" cy="-57" r="7" fill="currentColor" />
    </svg>
  );
}

function Plot({ mesh, en }: { mesh: boolean; en: boolean }) {
  const [value, set] = useState(mesh ? 32 : 1.6);
  const f = formula("a*sin(x)"),
    g = formula("x/3");
  const point = (x: number, y: number) => [260 + 39 * x, 144 - y * 39];
  const project = (x: number, y: number) => {
    const t = (value * Math.PI) / 180;
    const z = Math.cos(x * 0.83) * Math.sin(y * 0.95);
    return [
      260 + 32 * (Math.cos(t) * x - Math.sin(t) * y),
      142 + 14 * (Math.sin(t) * x + Math.cos(t) * y) - 46 * z,
    ];
  };
  return (
    <>
      <svg
        viewBox="0 0 520 286"
        className="mini-plot"
        role="img"
        aria-label={mesh ? "z = cos(0.83x) sin(0.95y)" : "a sin(x) · x/3"}
      >
        {mesh ? (
          Array.from({ length: 33 }, (_, i) =>
            [false, true].map((swap) => (
              <polyline
                key={i + "-" + swap}
                fill="none"
                stroke="currentColor"
                strokeOpacity={swap ? 0.46 : 0.9}
                points={Array.from({ length: 81 }, (_, j) =>
                  (swap
                    ? project(i / 4 - 4, j / 10 - 4)
                    : project(j / 10 - 4, i / 4 - 4)
                  ).join(","),
                ).join(" ")}
              />
            )),
          )
        ) : (
          <>
            <defs>
              <pattern
                id="graph-paper"
                patternUnits="userSpaceOnUse"
                width="39"
                height="39"
                x="260"
                y="144"
              >
                <path
                  d="M39 0H0V39"
                  stroke="currentColor"
                  fill="none"
                  opacity=".22"
                />
              </pattern>
            </defs>
            <rect width="520" height="286" fill="url(#graph-paper)" />
            <path
              d="M0 144H520M260 0V286"
              stroke="currentColor"
              opacity=".45"
            />
            <path
              d="M0 230.67L520 57.33"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="6 5"
            />
            <polyline
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
              points={Array.from({ length: 261 }, (_, i) =>
                point(
                  (i - 130) / 19.5,
                  value * Math.sin((i - 130) / 19.5),
                ).join(","),
              ).join(" ")}
            />
            {intersections(f, g, value, 6.6).map((x) => (
              <circle
                key={x}
                cx={260 + x * 39}
                cy={144 - 13 * x}
                r="6"
                fill="white"
                stroke="currentColor"
                strokeWidth="3"
              />
            ))}
          </>
        )}
      </svg>
      <label className="demo-range">
        {mesh ? (en ? "Angle" : "Rotation") : "a"}
        <input
          type="range"
          min={mesh ? 0 : 0.5}
          max={mesh ? 360 : 3}
          step={mesh ? 1 : 0.1}
          value={value}
          onChange={(e) => set(+e.target.value)}
        />
        <output>{mesh ? value + "°" : value.toFixed(1)}</output>
      </label>
    </>
  );
}
function Demo({ id, en }: { id: Chapter; en: boolean }) {
  const [pos, set] = useState(0);
  const [seats, count] = useState(4);
  const [time, tick] = useState(0);
  const [play, start] = useState(false);
  useEffect(() => {
    if (!play) return;
    let frame = 0,
      previous = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      tick((t) => t + dt);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [play]);
  const switcher = (options: string[]) => (
    <div className="demo-switch">
      {options.map((option, i) => (
        <button key={option} aria-pressed={i === pos} onClick={() => set(i)}>
          {option}
        </button>
      ))}
    </div>
  );
  if (id === "graph" || id === "mesh")
    return <Plot mesh={id === "mesh"} en={en} />;
  if (id === "motion") {
    const theta = 0.25 * Math.cos(Math.sqrt(9.81 / 2) * time);
    const x = 260 + 217 * Math.sin(theta),
      y = 24 + 217 * Math.cos(theta);
    return (
      <>
        <svg
          className="mini-plot"
          viewBox="0 0 520 286"
          role="img"
          aria-label={en ? "Pendulum" : "Pendule"}
        >
          <path
            d="M140 24H380M260 24V246M206 234A217 217 0 0 0 314 234"
            stroke="currentColor"
            strokeDasharray="4 4"
            fill="none"
          />
          <line
            x1="260"
            y1="24"
            x2={x}
            y2={y}
            stroke="currentColor"
            strokeWidth="3"
          />
          <circle cx="260" cy="24" r="6" />
          <circle cx={x} cy={y} r="20" />
          <text x="15" y="267" fontFamily="monospace">
            {time.toFixed(1)} s
          </text>
        </svg>
        <div className="demo-switch">
          <button onClick={() => start(!play)}>
            {play ? "Pause" : en ? "Play" : "Démarrer"}
          </button>
          <button
            onClick={() => {
              start(false);
              tick((t) => t + 0.1);
            }}
          >
            + 0.1 s
          </button>
          <button
            onClick={() => {
              start(false);
              tick(0);
            }}
          >
            ↺ 0
          </button>
        </div>
      </>
    );
  }
  if (id === "math")
    return (
      <>
        <div className="demo-equation">
          <i>f(x) = x² − 4</i>
          <b>{["f′(x) = 2x", "x³ / 3 − 4x + C", "x = ±2"][pos]}</b>
        </div>
        {switcher(
          en
            ? ["Derivative", "Integral", "Roots"]
            : ["Dérivée", "Primitive", "Racines"],
        )}
      </>
    );
  if (id === "code")
    return (
      <>
        <div className="demo-terminal">
          <pre>
            {
              [
                "notes = [12, 16, 20]\nsum(notes) / len(notes)",
                "const notes = [12, 16, 20];\nnotes.reduce((s,n) => s+n) / 3",
                "WITH notes(x) AS (VALUES\n  (12), (16), (20))\nSELECT avg(x) FROM notes;",
              ][pos]
            }
          </pre>
          <output>↳ 16</output>
        </div>
        {switcher(["Python", "JavaScript", "SQL"])}
      </>
    );
  if (id === "trace")
    return (
      <>
        <div className="demo-terminal">
          <pre>
            {["a = 3", "b = a ** 2", "c = b + 1"].map((line, i) => (
              <span key={line} data-lit={i === pos}>
                {i + 1} {line}
              </span>
            ))}
          </pre>
          <output>
            {["a = 3", "a = 3 · b = 9", "a = 3 · b = 9 · c = 10"][pos]}
          </output>
        </div>
        {switcher(["01", "02", "03"])}
      </>
    );
  if (id === "studio" || id === "zen")
    return (
      <>
        <div
          className={"demo-paper paper-" + (id === "studio" ? pos : 0)}
          data-quiet={id === "zen" && pos === 1}
        >
          <div>✳　/　KINETIK　　　　　＋　•••</div>
          <b>{en ? "Field notes" : "Carnet de terrain"}</b>
          <i>{en ? "A morning by the sea." : "Un matin au bord de la mer."}</i>
          <span>01　——　03</span>
        </div>
        {switcher(
          id === "studio"
            ? ["Paper", "Fjord", "Orbite"]
            : [en ? "Editor" : "Éditeur", "Zen"],
        )}
      </>
    );
  if (id === "review")
    return (
      <button
        className="demo-flip"
        aria-pressed={!!pos}
        onClick={() => set(1 - pos)}
      >
        <small>{pos ? (en ? "ANSWER" : "RÉPONSE") : "QUESTION"}　/　01</small>
        <b key={pos}>
          {pos ? "2π" : en ? "Period of sin(x)?" : "Période de sin(x) ?"}
        </b>
        <span>↻ {en ? "Flip card" : "Retourner la carte"}</span>
      </button>
    );
  return (
    <>
      <div className="demo-table">
        <div>
          {en ? "Seats" : "Places"}
          <b>{seats}</b>
        </div>
        <div>
          {en ? "Unit price" : "Prix unitaire"}
          <b>12 €</b>
        </div>
        <div>
          Total<b>{seats * 12} €</b>
        </div>
      </div>
      <label className="demo-range">
        {en ? "Seats" : "Places"}
        <input
          type="range"
          min="1"
          max="10"
          value={seats}
          onChange={(e) => count(+e.target.value)}
        />
        <output>{seats}</output>
      </label>
    </>
  );
}

export default function Discovery({
  lang,
  back,
  finish,
}: {
  lang: AppLanguage;
  back: () => void;
  finish: () => void;
}) {
  const [index, set] = useState(0);
  const [direction, dir] = useState("next");
  const anchor = useRef<{ x: number; y: number } | null>(null);
  const en = lang === "en",
    chapter = chapters[index]!;
  const [category, title, summary, tip] = chapter[lang];
  const go = (i: number) => {
    if (i < 0 || i >= chapters.length || i === index) return;
    dir(i > index ? "next" : "prev");
    set(i);
  };
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing
      )
        return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        go(index + (e.key === "ArrowRight" ? 1 : -1));
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index]);
  return (
    <section
      className="discovery"
      aria-label={en ? "What's new" : "Nouveautés"}
      style={{ "--demo": chapter.color } as CSSProperties}
    >
      <div
        className={"tour-slide-stage is-" + direction}
        key={chapter.id}
        onTouchStart={(e) => {
          const t = e.touches[0];
          anchor.current =
            t && !(e.target instanceof HTMLInputElement)
              ? { x: t.clientX, y: t.clientY }
              : null;
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0],
            p = anchor.current;
          if (
            p &&
            t &&
            Math.abs(t.clientX - p.x) > 65 &&
            Math.abs(t.clientY - p.y) < 50
          )
            go(index + (t.clientX < p.x ? 1 : -1));
        }}
      >
        <div className="demo-intro" aria-live="polite" aria-atomic="true">
          <small>
            {en ? "Discover" : "Découverte"}　{number(index + 1)} /{" "}
            {chapters.length}
          </small>
          <h1>{title}</h1>
          <p>{summary}</p>
          <code>{tip}</code>
        </div>
        <div className="demo-stage">
          <div className="demo-tag">
            <b>✳</b>
            {category}
            <span> / {number(index + 1)}</span>
          </div>
          <Demo id={chapter.id} en={en} />
        </div>
      </div>
      <nav aria-label={en ? "Tour navigation" : "Étapes de la visite"}>
        <button onClick={() => (index === 0 ? back() : go(index - 1))}>
          ← {en ? "Previous" : "Précédent"}
        </button>
        <div className="demo-dots">
          {chapters.map((c, i) => (
            <button
              key={c.id}
              aria-current={index === i ? "step" : undefined}
              aria-label={number(i + 1) + " · " + c[lang][0]}
              title={c[lang][0]}
              onClick={() => go(i)}
            />
          ))}
        </div>
        <button
          className="launch-action"
          onClick={() =>
            index === chapters.length - 1 ? finish() : go(index + 1)
          }
        >
          {index === chapters.length - 1
            ? en
              ? "Get started"
              : "Commencer"
            : en
              ? "Next"
              : "Suivant"}{" "}
          →
        </button>
      </nav>
    </section>
  );
}
