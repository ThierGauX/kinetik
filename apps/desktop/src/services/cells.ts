import type { KinetikBlock } from "@kinetik/shared";
export function colIndexToLetter(index: number): string {
  let n = index;
  let label = "";
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

export function parseCellRef(ref: string): { row: number; col: number } | null {
  const match = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!match) return null;
  const letters = match[1]!.toUpperCase();
  const rowNum = parseInt(match[2]!, 10) - 1;
  if (rowNum < 0) return null;

  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return { row: rowNum, col: col - 1 };
}

function evaluateArithmeticExpression(expr: string): number {
  const tokens = expr.match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
  if (!tokens || tokens.join("") !== expr) return NaN;
  let pos = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (
      pos < tokens.length &&
      (tokens[pos] === "+" || tokens[pos] === "-")
    ) {
      const op = tokens[pos++];
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (
      pos < tokens.length &&
      (tokens[pos] === "*" || tokens[pos] === "/")
    ) {
      const op = tokens[pos++];
      const rhs = parseFactor();
      val = op === "*" ? val * rhs : rhs === 0 ? NaN : val / rhs;
    }
    return val;
  };

  const parseFactor = (): number => {
    const tok = tokens[pos];
    if (tok === "(") {
      pos += 1;
      const val = parseExpr();
      if (tokens[pos] !== ")") return NaN;
      pos += 1;
      return val;
    }
    if (tok === "-") {
      pos += 1;
      return -parseFactor();
    }
    pos += 1;
    return Number(tok);
  };

  const result = parseExpr();
  return pos === tokens.length ? result : NaN;
}

export function evaluateCellValue(
  raw: string,
  rows: readonly (readonly string[])[],
  visited = new Set<string>(),
): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("=")) return raw;

  const getNumAt = (r: number, c: number): number => {
    const key = `${r}:${c}`;
    if (visited.has(key)) return NaN;
    const cellRaw = rows[r]?.[c] ?? "";
    if (!cellRaw.trim()) return 0;
    const nextVisited = new Set(visited);
    nextVisited.add(key);
    const evaluated = evaluateCellValue(cellRaw, rows, nextVisited);
    const num = Number(evaluated.replace(",", "."));
    return Number.isFinite(num) ? num : NaN;
  };

  const body = trimmed.slice(1).trim();

  // Fonctions de plage : SUM(A1:A5), AVG/MOYENNE(A1:B3), MIN, MAX, COUNT
  const fnMatch =
    /^(SUM|SOMME|AVG|AVERAGE|MOYENNE|MIN|MAX|COUNT|NB)\(([^)]+)\)$/i.exec(body);
  if (fnMatch) {
    const fn = fnMatch[1]!.toUpperCase();
    const arg = fnMatch[2]!.trim();
    const values: number[] = [];

    if (arg.includes(":")) {
      const [startStr, endStr, extra] = arg.split(":");
      if (extra !== undefined) return "#REF!";
      const start = parseCellRef(startStr ?? "");
      const end = parseCellRef(endStr ?? "");
      if (!start || !end) return "#REF!";
      const rMin = Math.min(start.row, end.row);
      const rMax = Math.max(start.row, end.row);
      const cMin = Math.min(start.col, end.col);
      const cMax = Math.max(start.col, end.col);
      if (rMax >= rows.length || cMax >= (rows[0]?.length ?? 0)) return "#REF!";
      for (let r = rMin; r <= rMax; r += 1) {
        for (let c = cMin; c <= cMax; c += 1) {
          const val = getNumAt(r, c);
          if (Number.isFinite(val) && (rows[r]?.[c] ?? "").trim() !== "") {
            values.push(val);
          }
        }
      }
    } else {
      for (const part of arg.split(/[;,]/)) {
        const ref = parseCellRef(part);
        if (ref) {
          const val = getNumAt(ref.row, ref.col);
          if (Number.isFinite(val)) values.push(val);
        } else {
          const n = Number(part.trim().replace(",", "."));
          if (Number.isFinite(n)) values.push(n);
        }
      }
    }

    if (fn === "COUNT" || fn === "NB") return String(values.length);
    if (values.length === 0) return "0";
    if (fn === "SUM" || fn === "SOMME") {
      return String(Number(values.reduce((a, b) => a + b, 0).toFixed(4)));
    }
    if (fn === "AVG" || fn === "AVERAGE" || fn === "MOYENNE") {
      return String(
        Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(4)),
      );
    }
    if (fn === "MIN") return String(Math.min(...values));
    if (fn === "MAX") return String(Math.max(...values));
  }

  // Expression arithmétique avec références de cellules (ex: =A1+B1*1.2)
  const resolvedExpr = body.replace(/\b([A-Z]+\d+)\b/gi, (match) => {
    const ref = parseCellRef(match);
    if (!ref) return "NaN";
    const num = getNumAt(ref.row, ref.col);
    return Number.isFinite(num) ? String(num) : "NaN";
  });

  if (/[^0-9+\-*/().\s]/.test(resolvedExpr)) {
    return "#ERR!";
  }
  const res = evaluateArithmeticExpression(resolvedExpr.replace(/\s+/g, ""));
  if (!Number.isFinite(res)) return "#ERR!";
  return String(Number(res.toFixed(4)));
}

export type Table = Extract<KinetikBlock, { type: "table" }>;
export type Chart = Extract<KinetikBlock, { type: "chart" }>;
export function tablesOf(blocks: readonly KinetikBlock[]) {
  return blocks
    .filter((b): b is Table => b.type === "table")
    .map((b, i) => ({ ...b, reference: b.reference ?? "T" + (i + 1) }));
}
export function normalizeTables(
  doc: import("@kinetik/shared").KinetikDocument,
  prior: import("@kinetik/shared").KinetikDocument,
) {
  const names = new Map(tablesOf(prior.blocks).map((t) => [t.id, t.reference]));
  const used = new Set(names.values());
  let seq = Math.max(prior.nextTable ?? 1, doc.nextTable ?? 1, used.size + 1);
  const blocks = doc.blocks.map((b) => {
    if (b.type !== "table") return b;
    let reference = names.get(b.id);
    if (!reference && b.reference && !used.has(b.reference))
      reference = b.reference;
    if (!reference) {
      while (used.has("T" + seq)) seq++;
      reference = "T" + seq++;
    }
    used.add(reference);
    return { ...b, reference };
  });
  const tables = tablesOf(blocks);
  return {
    ...doc,
    nextTable: seq,
    blocks: blocks.map((b, i) => {
      if (b.type !== "chart" || b.source || !tables.length) return b;
      const source =
        blocks
          .slice(0, i)
          .reverse()
          .find((t) => t.type === "table") ?? tables[0]!;
      return {
        ...b,
        source: source.id,
        range: "A1:B" + Math.max(1, source.rows.length),
      };
    }),
  };
}
export function resolveCells(text: string, tables: Table[]) {
  return text.replace(
    /\{\{(T\d+)\.([A-Z]+\d+)\}\}/gi,
    (_, table: string, address: string) => {
      const t = tables.find((t) => t.reference === table.toUpperCase());
      const cell = parseCellRef(address);
      const raw = cell && t?.rows[cell.row]?.[cell.col];
      return t && raw != null ? evaluateCellValue(raw, t.rows) : "#REF!";
    },
  );
}
export function series(chart: Chart, tables: Table[]) {
  const table = tables.find((t) => t.id === chart.source);
  const [a, b] = chart.range.toUpperCase().split(":").map(parseCellRef);
  if (
    !table ||
    !a ||
    !b ||
    b.row < a.row ||
    a.col >= b.col ||
    b.row >= table.rows.length ||
    b.col >= table.headers.length
  )
    return [];
  return table.rows.slice(a.row, b.row + 1).flatMap((row) => {
    const label = evaluateCellValue(row[a.col] ?? "", table.rows);
    const raw = evaluateCellValue(row[b.col] ?? "", table.rows);
    const value = Number(raw.replace(/\s/g, "").replace(",", "."));
    return raw.trim() && Number.isFinite(value) ? [{ label, value }] : [];
  });
}
export function hiddenBlocks(blocks: readonly KinetikBlock[]) {
  const hidden = new Map<string, string>();
  let parent: Extract<KinetikBlock, { type: "heading" }> | undefined;
  for (const block of blocks) {
    if (parent && block.type === "heading" && block.level <= parent.level)
      parent = undefined;
    if (parent) hidden.set(block.id, parent.id);
    else if (block.type === "heading" && block.folded) parent = block;
  }
  return hidden;
}

// Keep unrelated chapters folded when navigating to a search result.
export function expandPath(blocks: readonly KinetikBlock[], target: string) {
  const index = blocks.findIndex((b) => b.id === target);
  let level = 4;
  const next = [...blocks];
  for (let i = index; i >= 0; i--) {
    const block = next[i]!;
    if (block.type !== "heading" || block.level >= level) continue;
    level = block.level;
    if (i < index && block.folded) next[i] = { ...block, folded: false };
  }
  return next;
}
