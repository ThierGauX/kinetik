import type { KinetikBlock, KinetikDocument } from "@kinetik/shared";

function blockToMarkdown(block: KinetikBlock): string {
  switch (block.type) {
    case "heading":
      return `${"#".repeat(block.level)} ${block.content}`;
    case "paragraph":
      return block.content;
    case "listitem":
      if (block.listKind === "number") return `1. ${block.content}`;
      if (block.listKind === "todo") {
        return `- [${block.checked ? "x" : " "}] ${block.content}`;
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
    case "python": {
      const codeBlock = `\`\`\`python\n${block.code}\n\`\`\``;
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
  const body = doc.blocks.map(blockToMarkdown).filter(Boolean).join("\n\n");
  return [...header, body].filter(Boolean).join("\n\n") + "\n";
}

export function slugifyFilename(title: string, fallback = "kinetik-document"): string {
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
  mimeType: string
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
