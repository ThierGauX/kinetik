import { formula } from "../services/functions";
import { LatexRenderer } from "./LatexRenderer";
const fmt = (n: number) =>
  String(Number(n.toPrecision(7))).replace(
    /e[+]?(-?\d+)$/,
    String.raw`\times 10^{$1}`,
  );
function study(code: string, left: number, right: number, pos: number) {
  if (!(left < right) || Math.max(Math.abs(left), Math.abs(right)) > 1e6)
    throw Error("Choisissez des bornes croissantes entre −10⁶ et 10⁶.");
  const expression = formula(code);
  function f(x: number) {
    const result = expression(x, 0, 1);
    if (!Number.isFinite(result) || Math.abs(result) > 1e12)
      throw Error("Valeur indéfinie ou trop grande. Réduisez l’intervalle.");
    return result;
  }
  const width = right - left;
  const x = left + (width * pos) / 100;
  const y = f(x);
  const h = width * 1e-6;
  if (x + h === x || x - h === x) throw Error("Intervalle trop petit.");
  const slopeL = (y - expression(x - h, 0, 1)) / h,
    slopeR = (expression(x + h, 0, 1) - y) / h;
  const slope = (slopeL + slopeR) / 2;
  const tangent =
    Number.isFinite(slope) &&
    Math.abs(slopeL - slopeR) < 1e-3 * (1 + Math.abs(slope));
  const samples = Array.from({ length: 1025 }, (_, i) =>
    f(left + (width * i) / 1024),
  );
  function simpson(step: number) {
    return (
      (samples.reduce(
        (s, v, i) =>
          i % step
            ? s
            : s + v * (i === 0 || i === 1024 ? 1 : i % (2 * step) ? 4 : 2),
        0,
      ) *
        width *
        step) /
      3072
    );
  }
  const integral = simpson(1);
  const reliable =
    Math.abs(integral - simpson(2)) < 1e-5 * (1 + Math.abs(integral));
  const lo = Math.min(0, ...samples),
    hi = Math.max(0, ...samples);
  const py = (v: number) => 180 - (160 * (v - lo)) / (hi - lo || 1);
  const points = samples
    .filter((_, i) => i % 4 === 0)
    .map((v, i) => [i * 2, py(v)].join(","))
    .join(" ");
  const latex =
    String.raw`x_0=${fmt(x)},\quad f(x_0)\approx ${fmt(y)}` +
    (tangent ? String.raw`,\quad f'(x_0)\approx ${fmt(slope)}` : "") +
    (reliable
      ? String.raw`,\quad \int_{${left}}^{${right}} f(x)\,dx\approx ${fmt(integral)}`
      : "");
  return {
    points,
    latex,
    base: py(0),
    cy: py(y),
    first: py(y + slope * (left - x)),
    last: py(y + slope * (right - x)),
    tangent,
    reliable,
    x,
  };
}
function quadratic(a: number, b: number, c: number) {
  if (
    !a ||
    ![a, b, c].every((x) => Number.isSafeInteger(x) && Math.abs(x) <= 1000000)
  )
    throw Error("Entiers entre −10⁶ et 10⁶ requis, avec a ≠ 0.");
  const d = b * b - 4 * a * c;
  const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(Math.abs(d)));
  const roots =
    d < 0
      ? String.raw`x_{1,2}\approx ${fmt(-b / (2 * a))}\pm ${fmt(Math.sqrt(-d) / Math.abs(2 * a))}i`
      : d === 0
        ? `x\\approx ${fmt(-b / (2 * a))}`
        : [q / a, c / q]
            .sort((x, y) => x - y)
            .map((r, i) => `x_${i + 1}\\approx ${fmt(r)}`)
            .join(",\\quad ");
  return {
    d,
    latex: String.raw`\begin{aligned}\Delta &= (${b})^2-4(${a})(${c})=${d}\\ x_{1,2}&=\frac{${-b}\pm\sqrt{${d}}}{${2 * a}}\\ &${roots}\end{aligned}`,
  };
}
export default function MathStudy({
  values,
  change,
  insert,
}: {
  values: Record<string, string>;
  change: (key: string, v: string) => void;
  insert: (expression: string, caption: string) => void;
}) {
  const quad = values.studyMode === "quad";
  const fields = quad ? { a: "1", b: "-3", c: "2" } : { min: "-2", max: "2" };
  const code = values.studyCode ?? "x^2";
  const pos = Number(values.studyPos ?? "75");
  function result() {
    try {
      const numbers = Object.entries(fields).map(([k, v]) => {
        const raw = values["study" + k] ?? v;
        if (!raw.trim() || !Number.isFinite(Number(raw)))
          throw Error("Complétez les valeurs.");
        return Number(raw);
      });
      if (quad) {
        const { latex, d } = quadratic(numbers[0]!, numbers[1]!, numbers[2]!);
        return (
          <>
            <p>1 · Calculez le discriminant Δ = b² − 4ac.</p>
            <p>
              2 ·{" "}
              {d < 0
                ? "Δ négatif, deux solutions complexes conjuguées."
                : d === 0
                  ? "Δ nul, une racine double."
                  : "Δ positif, deux racines réelles distinctes."}
            </p>
            <LatexRenderer expression={latex} displayMode />
            <button
              onClick={() =>
                insert(
                  latex,
                  `ax² + bx + c = 0 · (a, b, c) = (${numbers.join(", ")})`,
                )
              }
            >
              Insérer le résultat
            </button>
          </>
        );
      }
      const r = study(code, numbers[0]!, numbers[1]!, pos);
      return (
        <>
          <svg
            viewBox="0 0 512 200"
            role="img"
            aria-label="Courbe, aire algébrique et tangente"
          >
            <polygon
              points={`0,${r.base} ${r.points} 512,${r.base}`}
              fill="#56b5ed"
              opacity=".22"
            />
            <path d={`M0 ${r.base}H512`} stroke="white" opacity=".5" />
            <polyline
              points={r.points}
              stroke="#78cbff"
              fill="none"
              strokeWidth="2"
            />
            {r.tangent && (
              <line
                x1="0"
                x2="512"
                y1={r.first}
                y2={r.last}
                stroke="#ffba72"
                strokeWidth="2"
              />
            )}
            <circle cx={pos * 5.12} cy={r.cy} r="5" fill="#fff" />
          </svg>
          <label>
            Point de contact · {Number(r.x.toPrecision(7))}
            <input
              type="range"
              min="0"
              max="100"
              aria-label="Point de contact"
              value={pos}
              onChange={(e) => change("studyPos", e.target.value)}
            />
          </label>
          <LatexRenderer expression={r.latex} displayMode />
          <p>
            {r.tangent
              ? "Tangente en orange."
              : "Pente incertaine en ce point."}{" "}
            {r.reliable
              ? "Aire algébrique par la méthode de Simpson."
              : "Intégrale instable."}{" "}
            Estimations pour fonctions lisses, sans singularité sur
            l’intervalle. a = 1, y = 0.
          </p>
          <button
            onClick={() => insert(r.latex, "Étude numérique · f(x) = " + code)}
          >
            Insérer le résultat
          </button>
        </>
      );
    } catch (e) {
      return <p role="alert">{String(e)}</p>;
    }
  }
  return (
    <div className="math-study">
      <div className="tools">
        <button
          aria-pressed={!quad}
          onClick={() => change("studyMode", "curve")}
        >
          Tangente et intégrale
        </button>
        <button aria-pressed={quad} onClick={() => change("studyMode", "quad")}>
          Second degré
        </button>
      </div>
      <div className="tools">
        {quad ? (
          <strong>ax² + bx + c = 0</strong>
        ) : (
          <label>
            f(x)
            <input
              value={code}
              onChange={(e) => change("studyCode", e.target.value)}
            />
          </label>
        )}
        {Object.entries(fields).map(([k, v]) => (
          <label key={k}>
            {k}
            <input
              type="number"
              step="any"
              value={values["study" + k] ?? v}
              onChange={(e) => change("study" + k, e.target.value)}
            />
          </label>
        ))}
      </div>
      {result()}
    </div>
  );
}
