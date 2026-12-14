// Recursive descent over a deliberately small arithmetic grammar.
export type Formula = (x: number, y: number, a: number) => number;
const unary = new Map<string, (v: number) => number>(
  Object.entries({
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    exp: Math.exp,
    log: Math.log,
    sqrt: Math.sqrt,
    abs: Math.abs,
  }),
);
export function formula(input: string): Formula {
  const tokens =
    input.toLowerCase().match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|[^\s]/g) ?? [];
  if (tokens.length > 120) throw Error("Expression trop longue");
  let index = 0;
  function take(token: string) {
    if (tokens[index] !== token) return false;
    index++;
    return true;
  }
  function group(): Formula {
    if (!take("(")) throw Error("Parenthèse ouvrante attendue");
    const inner = expr(0);
    if (!take(")")) throw Error("Parenthèse fermante attendue");
    return inner;
  }
  function atom(): Formula {
    if (take("-")) {
      const f = expr(3);
      return (x, y, a) => -f(x, y, a);
    }
    if (take("+")) return expr(3);
    if (tokens[index] === "(") return group();
    const t = tokens[index++] ?? "";
    if (t === "x") return (x) => x;
    if (t === "y") return (_, y) => y;
    if (t === "a") return (_, __, a) => a;
    if (t === "pi") return () => Math.PI;
    if (t === "e") return () => Math.E;
    const fn = unary.get(t);
    if (fn) {
      const f = group();
      return (x, y, a) => fn(f(x, y, a));
    }
    if (t && Number.isFinite(+t)) return () => +t;
    throw Error("Terme inconnu : " + (t || "fin de formule"));
  }
  function expr(min: number): Formula {
    let left = atom();
    while (true) {
      const op = tokens[index];
      const rank =
        op === "+" || op === "-"
          ? 1
          : op === "*" || op === "/"
            ? 2
            : op === "^"
              ? 3
              : -1;
      if (rank < min) return left;
      index++;
      const f: Formula = left,
        g = expr(op === "^" ? rank : rank + 1);
      left = (x, y, a) => {
        const l = f(x, y, a),
          r = g(x, y, a);
        return op === "+"
          ? l + r
          : op === "-"
            ? l - r
            : op === "*"
              ? l * r
              : op === "/"
                ? l / r
                : l ** r;
      };
    }
  }
  const result = expr(0);
  if (index !== tokens.length)
    throw Error("Vérifiez les opérateurs, par exemple 2*x");
  return result;
}
export function intersections(
  f: Formula,
  g: Formula,
  a: number,
  range: number,
) {
  const result: number[] = [];
  const diff = (x: number) => f(x, 0, a) - g(x, 0, a);
  let last = -range;
  for (let i = 1; i <= 800; i++) {
    const x = range * (i / 400 - 1);
    let lo = last,
      hi = x;
    last = x;
    if (
      !Number.isFinite(diff(lo)) ||
      !Number.isFinite(diff(hi)) ||
      diff(lo) * diff(hi) > 0 ||
      (!diff(lo) && !diff(hi))
    )
      continue;
    for (let j = 0; j < 36; j++) {
      const m = (lo + hi) / 2;
      if (diff(lo) * diff(m) <= 0) hi = m;
      else lo = m;
    }
    if (
      Math.abs(diff(hi)) < 1e-6 &&
      Math.abs(hi - (result.at(-1) ?? -Infinity)) > 1e-5
    )
      result.push(hi);
  }
  return result;
}
