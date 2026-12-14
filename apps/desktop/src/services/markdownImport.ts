import {
  createEmptyDocument,
  type KinetikBlock,
  type KinetikDocument,
} from "@kinetik/shared";

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

export function importMarkdownToDocument(
  markdown: string,
  fileName: string,
): KinetikDocument {
  const base = createEmptyDocument("editorial-paper");
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: KinetikBlock[] = [];
  let title =
    fileName.replace(/\.(md|markdown|txt)$/i, "") || "Document importé";
  let titleFound = false;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code / python / mermaid
    const fence = trimmed.match(/^```(\w*)$/);
    if (fence) {
      const lang = (fence[1] ?? "").toLowerCase();
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        buf.push(lines[i] ?? "");
        i += 1;
      }
      i += 1;
      const body = buf.join("\n");
      if (lang === "sql" || lang === "javascript" || lang === "js") {
        blocks.push({
          id: nextId(lang),
          type: lang === "sql" ? "sql" : "javascript",
          code: body,
        });
      } else if (lang === "mermaid") {
        blocks.push({ id: nextId("mmd"), type: "mermaid", diagram: body });
      } else {
        blocks.push({
          id: nextId("py"),
          type: "python",
          code: body,
        });
      }
      continue;
    }

    // Display math $$ ... $$
    if (trimmed.startsWith("$$")) {
      const single = trimmed.match(/^\$\$(.+)\$\$$/);
      if (single && single[1]) {
        blocks.push({
          id: nextId("math"),
          type: "latex",
          expression: single[1].trim(),
        });
        i += 1;
        continue;
      }
      const buf: string[] = [trimmed.slice(2)];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().endsWith("$$")) {
        buf.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) {
        buf.push((lines[i] ?? "").trim().slice(0, -2));
        i += 1;
      }
      blocks.push({
        id: nextId("math"),
        type: "latex",
        expression: buf.join("\n").trim(),
      });
      continue;
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ id: nextId("div"), type: "divider" });
      i += 1;
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch && hMatch[1] && hMatch[2]) {
      const level = Math.min(3, hMatch[1].length) as 1 | 2 | 3;
      if (level === 1 && !titleFound) {
        title = hMatch[2].trim();
        titleFound = true;
      } else {
        blocks.push({
          id: nextId("h"),
          type: "heading",
          level,
          content: hMatch[2].trim(),
        });
      }
      i += 1;
      continue;
    }

    // Markdown Table
    if (
      trimmed.startsWith("|") &&
      (lines[i + 1] ?? "").trim().includes("---")
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());
      const headers = parseRow(trimmed);
      i += 2; // skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("|")) {
        rows.push(parseRow(lines[i] ?? ""));
        i += 1;
      }
      blocks.push({
        id: nextId("tbl"),
        type: "table",
        headers,
        rows: rows.length > 0 ? rows : [headers.map(() => "")],
      });
      continue;
    }

    // Quote
    if (trimmed.startsWith("> ")) {
      blocks.push({
        id: nextId("qt"),
        type: "quote",
        content: trimmed.slice(2).trim(),
      });
      i += 1;
      continue;
    }

    // Todo list item
    const todo = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (todo && todo[2]) {
      blocks.push({
        id: nextId("li"),
        type: "listitem",
        listKind: "todo",
        checked: todo[1]?.toLowerCase() === "x",
        content: todo[2].trim(),
      });
      i += 1;
      continue;
    }

    // Bullet / numbered list item
    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    if (bullet && bullet[1]) {
      blocks.push({
        id: nextId("li"),
        type: "listitem",
        listKind: "bullet",
        content: bullet[1].trim(),
      });
      i += 1;
      continue;
    }
    const numbered = trimmed.match(/^\d+\.\s+(.+)$/);
    if (numbered && numbered[1]) {
      blocks.push({
        id: nextId("li"),
        type: "listitem",
        listKind: "number",
        content: numbered[1].trim(),
      });
      i += 1;
      continue;
    }

    // Paragraph (join consecutive plain lines)
    const para: string[] = [trimmed];
    i += 1;
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() &&
      !/^(#{1,3}\s|```|\$\$|> |[-*]\s|\d+\.\s|\||---)/.test(
        (lines[i] ?? "").trim(),
      )
    ) {
      para.push((lines[i] ?? "").trim());
      i += 1;
    }
    blocks.push({
      id: nextId("p"),
      type: "paragraph",
      content: para.join(" "),
    });
  }

  return {
    ...base,
    title,
    subtitle: "",
    blocks:
      blocks.length > 0
        ? blocks
        : [{ id: nextId("p"), type: "paragraph", content: "" }],
  };
}
