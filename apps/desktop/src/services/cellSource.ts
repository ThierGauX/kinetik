import type { KinetikBlock } from "@kinetik/shared";
type Python = Extract<KinetikBlock, { type: "python" }>;
export function controlledSource(block: Python) {
  const c = block.controls;
  return c
    ? "a = " +
        JSON.stringify(c.a) +
        "\ntexte = " +
        JSON.stringify(c.texte) +
        "\n" +
        block.code
    : block.code;
}
