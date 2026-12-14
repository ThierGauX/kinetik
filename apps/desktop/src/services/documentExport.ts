import { controlledSource } from "./cellSource";
import { series, resolveCells, tablesOf, type Table } from "./cells";
import type { KinetikBlock, KinetikDocument } from "@kinetik/shared";

export function blockToMarkdown(
  block: KinetikBlock,
  tables: Table[] = [],
): string {
  if ("content" in block)
    block = { ...block, content: resolveCells(block.content, tables) };
  switch (block.type) {
    case "image":
      return block.src
        ? "![" + block.caption.replaceAll("]", "\\]") + "](" + block.src + ")"
        : block.caption;
    case "chart":
      return [
        block.title,
        ...series(block, tables).map((d) => "- " + d.label + " · " + d.value),
      ].join("\n");
    case "kanban":
      return block.cards
        .map(
          (c) =>
            "- [" +
            (c.stage === 2 ? "x" : " ") +
            "] " +
            ["À faire", "En cours", "Terminé"][c.stage] +
            " · " +
            c.text +
            " " +
            (c.due ?? ""),
        )
        .join("\n");
    case "flashcard":
      return "**" + block.question + "**\n\n" + block.answer;
    case "heading":
      return `${"#".repeat(block.level)} ${block.content}`;
    case "paragraph":
      return block.content;
    case "listitem":
      if (block.listKind === "number") return `1. ${block.content}`;
      if (block.listKind === "todo") {
        return `- [${block.checked ? "x" : " "}] ${block.content} ${block.due ?? ""}`;
      }
      return `- ${block.content}`;
    case "quote":
      return block.author
        ? `> ${block.content}\n> — *${block.author}*`
        : `> ${block.content}`;
    case "divider":
      return "---";
    case "callout":
      return `> **${block.title}**\n> ${block.content}`;
    case "latex":
      return `$$\n${block.expression}\n$$`;
    case "mermaid":
      return `\`\`\`mermaid\n${block.diagram}\n\`\`\``;
    case "checklist":
      return block.items
        .map((it) => `- [${it.checked ? "x" : " "}] ${it.text}`)
        .join("\n");
    case "table": {
      if (block.headers.length === 0) return "";
      const head = `| ${block.headers.join(" | ")} |`;
      const sep = `| ${block.headers.map(() => "---").join(" | ")} |`;
      const rows = block.rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
      return [head, sep, rows].filter(Boolean).join("\n");
    }
    case "sql":
    case "javascript":
      return ["```" + block.type, block.code, "```"].join("\n");
    case "python": {
      const codeBlock = `\`\`\`python\n${controlledSource(block)}\n\`\`\``;
      if (block.lastStdout?.trim()) {
        return `${codeBlock}\n\n\`\`\`text\n${block.lastStdout.trim()}\n\`\`\``;
      }
      return codeBlock;
    }
  }
}

export function serializeDocumentToMarkdown(doc: KinetikDocument): string {
  const header: string[] = [];
  if (doc.title.trim()) {
    header.push(`# ${doc.title.trim()}`);
  }
  if (doc.subtitle.trim()) {
    header.push(`*${doc.subtitle.trim()}*`);
  }
  const tables = tablesOf(doc.blocks);
  const body = doc.blocks
    .map((b) => blockToMarkdown(b, tables))
    .filter(Boolean)
    .join("\n\n");
  return [...header, body].filter(Boolean).join("\n\n") + "\n";
}

export function slugifyFilename(
  title: string,
  fallback = "kinetik-document",
): string {
  const clean = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean || fallback;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSnapshot(doc: KinetikDocument): KinetikDocument {
  const tables = tablesOf(doc.blocks);
  return {
    ...doc,
    blocks: doc.blocks.map((b) => {
      if ("content" in b)
        return { ...b, content: resolveCells(b.content, tables) };
      if (["image", "chart", "kanban", "flashcard"].includes(b.type))
        return {
          type: "paragraph",
          id: b.id,
          content: blockToMarkdown(b, tables),
        };
      return b;
    }),
  };
}
