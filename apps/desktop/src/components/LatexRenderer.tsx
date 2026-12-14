import { lazy, Suspense } from "react";
const Formula = lazy(() => import("./Formula"));
import type { ReactNode } from "react";

const LATEX_SYMBOLS: Record<string, string> = {
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\delta": "δ",
  "\\Delta": "Δ",
  "\\epsilon": "ε",
  "\\theta": "θ",
  "\\Theta": "Θ",
  "\\lambda": "λ",
  "\\Lambda": "Λ",
  "\\mu": "μ",
  "\\pi": "π",
  "\\Pi": "Π",
  "\\rho": "ρ",
  "\\sigma": "σ",
  "\\Sigma": "Σ",
  "\\tau": "τ",
  "\\phi": "φ",
  "\\Phi": "Φ",
  "\\omega": "ω",
  "\\Omega": "Ω",
  "\\infty": "∞",
  "\\partial": "∂",
  "\\nabla": "∇",
  "\\cdot": "·",
  "\\times": "×",
  "\\pm": "±",
  "\\mp": "∓",
  "\\le": "≤",
  "\\leq": "≤",
  "\\ge": "≥",
  "\\geq": "≥",
  "\\neq": "≠",
  "\\approx": "≈",
  "\\equiv": "≡",
  "\\to": "→",
  "\\rightarrow": "→",
  "\\Rightarrow": "⇒",
  "\\leftrightarrow": "↔",
  "\\in": "∈",
  "\\forall": "∀",
  "\\exists": "∃",
  "\\,": "\u2009",
  "\\;": "\u2004",
  "\\quad": "\u2003",
};

function readBracedGroup(src: string, startIdx: number): [string, number] {
  if (src[startIdx] !== "{") {
    return [src[startIdx] ?? "", startIdx + 1];
  }
  let depth = 0;
  let i = startIdx;
  while (i < src.length) {
    if (src[i] === "{") depth += 1;
    else if (src[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        return [src.slice(startIdx + 1, i), i + 1];
      }
    }
    i += 1;
  }
  return [src.slice(startIdx + 1), src.length];
}

function renderMathAst(expr: string, keyPrefix = "m"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i]!;

    if (ch === " ") {
      nodes.push(" ");
      i += 1;
      continue;
    }

    // Commande LaTeX \xxx
    if (ch === "\\") {
      // Espaces fins \, \;
      const twoChar = expr.slice(i, i + 2);
      if (LATEX_SYMBOLS[twoChar]) {
        nodes.push(LATEX_SYMBOLS[twoChar]);
        i += 2;
        continue;
      }

      let endCmd = i + 1;
      while (endCmd < expr.length && /[a-zA-Z]/.test(expr[endCmd]!)) {
        endCmd += 1;
      }
      const cmd = expr.slice(i, endCmd);
      i = endCmd;
      while (i < expr.length && expr[i] === " ") i += 1;

      if (cmd === "\\left" || cmd === "\\right") {
        if (i < expr.length) {
          nodes.push(
            <span
              key={`${keyPrefix}-delim-${i}`}
              className="mx-0.5 text-accent/90"
            >
              {expr[i]}
            </span>,
          );
          i += 1;
        }
        continue;
      }

      if (cmd === "\\frac") {
        const [num, afterNum] = readBracedGroup(expr, i);
        let next = afterNum;
        while (next < expr.length && expr[next] === " ") next += 1;
        const [den, afterDen] = readBracedGroup(expr, next);
        i = afterDen;
        nodes.push(
          <span
            key={`${keyPrefix}-frac-${i}`}
            className="mx-1 inline-flex flex-col items-center align-middle leading-tight"
          >
            <span className="border-b border-current px-1 pb-0.5 text-[0.9em]">
              {renderMathAst(num, `${keyPrefix}-n${i}`)}
            </span>
            <span className="px-1 pt-0.5 text-[0.9em]">
              {renderMathAst(den, `${keyPrefix}-d${i}`)}
            </span>
          </span>,
        );
        continue;
      }

      if (cmd === "\\sqrt") {
        const [radicand, afterRad] = readBracedGroup(expr, i);
        i = afterRad;
        nodes.push(
          <span
            key={`${keyPrefix}-sqrt-${i}`}
            className="mx-0.5 inline-flex items-baseline"
          >
            <span className="mr-0.5 font-serif text-lg">√</span>
            <span className="border-t border-current px-0.5">
              {renderMathAst(radicand, `${keyPrefix}-r${i}`)}
            </span>
          </span>,
        );
        continue;
      }

      if (cmd === "\\mathcal" || cmd === "\\mathbf" || cmd === "\\text") {
        const [inner, afterInner] = readBracedGroup(expr, i);
        i = afterInner;
        nodes.push(
          <span
            key={`${keyPrefix}-style-${i}`}
            className={
              cmd === "\\mathcal"
                ? "font-serif italic tracking-wide text-accent"
                : cmd === "\\mathbf"
                  ? "font-bold"
                  : "font-sans not-italic"
            }
          >
            {inner}
          </span>,
        );
        continue;
      }

      if (cmd === "\\int" || cmd === "\\sum" || cmd === "\\prod") {
        const bigSymbol = cmd === "\\int" ? "∫" : cmd === "\\sum" ? "∑" : "∏";
        let sub: string | null = null;
        let sup: string | null = null;

        for (let k = 0; k < 2; k += 1) {
          while (i < expr.length && expr[i] === " ") i += 1;
          if (expr[i] === "_") {
            const [g, nextIdx] = readBracedGroup(expr, i + 1);
            sub = g;
            i = nextIdx;
          } else if (expr[i] === "^") {
            const [g, nextIdx] = readBracedGroup(expr, i + 1);
            sup = g;
            i = nextIdx;
          }
        }

        nodes.push(
          <span
            key={`${keyPrefix}-op-${i}`}
            className="mx-1 inline-flex flex-col items-center justify-center align-middle leading-none"
          >
            {sup && (
              <span className="text-[0.65em] text-text-secondary">
                {renderMathAst(sup, `${keyPrefix}-opsup-${i}`)}
              </span>
            )}
            <span className="my-0.5 text-[1.35em] font-normal text-accent">
              {bigSymbol}
            </span>
            {sub && (
              <span className="text-[0.65em] text-text-secondary">
                {renderMathAst(sub, `${keyPrefix}-opsub-${i}`)}
              </span>
            )}
          </span>,
        );
        continue;
      }

      if (LATEX_SYMBOLS[cmd]) {
        nodes.push(
          <span key={`${keyPrefix}-sym-${i}`}>{LATEX_SYMBOLS[cmd]}</span>,
        );
        continue;
      }

      nodes.push(<span key={`${keyPrefix}-raw-${i}`}>{cmd.slice(1)}</span>);
      continue;
    }

    // Exposant ^ et Indice _
    if (ch === "^" || ch === "_") {
      const [group, nextIdx] = readBracedGroup(expr, i + 1);
      i = nextIdx;
      if (ch === "^") {
        nodes.push(
          <sup key={`${keyPrefix}-sup-${i}`} className="ml-0.5 text-[0.72em]">
            {renderMathAst(group, `${keyPrefix}-sp${i}`)}
          </sup>,
        );
      } else {
        nodes.push(
          <sub key={`${keyPrefix}-sub-${i}`} className="ml-0.5 text-[0.72em]">
            {renderMathAst(group, `${keyPrefix}-sb${i}`)}
          </sub>,
        );
      }
      continue;
    }

    // Accolades de groupement
    if (ch === "{") {
      const [group, nextIdx] = readBracedGroup(expr, i);
      i = nextIdx;
      nodes.push(
        <span key={`${keyPrefix}-grp-${i}`}>
          {renderMathAst(group, `${keyPrefix}-g${i}`)}
        </span>,
      );
      continue;
    }

    nodes.push(ch);
    i += 1;
  }

  return nodes;
}

export function LatexRenderer({
  expression,
  displayMode = false,
}: {
  readonly expression: string;
  readonly displayMode?: boolean;
}) {
  const rendered = renderMathAst(expression.trim());

  if (!displayMode) {
    return (
      <span
        className="mx-0.5 inline-flex items-baseline border border-rule bg-subtle px-1.5 py-0.5 font-serif italic text-ink"
        title={`LaTeX : ${expression}`}
      >
        {rendered}
      </span>
    );
  }

  return (
    <div
      role="math"
      aria-label={expression}
      className="flex items-center justify-center overflow-x-auto border border-rule bg-subtle px-6 py-5 font-serif text-xl italic tracking-wide text-ink"
    >
      <Suspense fallback={<div>{rendered}</div>}>
        <Formula expression={expression} />
      </Suspense>
    </div>
  );
}
