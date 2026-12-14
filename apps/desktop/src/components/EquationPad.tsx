const symbols = [
  ["a/b", "\\frac{□}{}"],
  ["√", "\\sqrt{□}"],
  ["x²", "^{□}"],
  ["xᵢ", "_{□}"],
  ["∫", "\\int_{0}^{1} □\\,dx"],
  ["∑", "\\sum_{i=1}^{n} □"],
  ["lim", "\\lim_{x \\to 0} □"],
  ["∞", "\\infty "],
  ["π", "\\pi "],
  ["θ", "\\theta "],
  ["α", "\\alpha "],
  ["≤", "\\leq "],
  ["±", "\\pm "],
  ["2×2", "\\begin{pmatrix}□ & b \\\\ c & d\\end{pmatrix}"],
] as const;
export function EquationPad({ change }: { change: (s: string) => void }) {
  return (
    <div className="tools equation-pad kinetik-no-print">
      {symbols.map(([label, pattern]) => (
        <button
          key={label}
          onClick={(e) => {
            const field = e.currentTarget
              .closest("figure")
              ?.querySelector("input");
            if (!field) return;
            const start = field.selectionStart ?? 0,
              end = field.selectionEnd ?? start;
            const insertion = pattern.replace("□", () =>
              field.value.slice(start, end),
            );
            const next =
              start +
              (pattern.includes("□") && start === end
                ? pattern.indexOf("□")
                : insertion.length);
            change(
              field.value.slice(0, start) + insertion + field.value.slice(end),
            );
            requestAnimationFrame(() => {
              field.focus();
              field.setSelectionRange(next, next);
            });
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
