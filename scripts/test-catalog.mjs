import { build } from "vite";
import assert from "node:assert/strict";

const [bundle] = await build({
  configFile: false,
  logLevel: "error",
  build: {
    write: false,
    minify: false,
    lib: { entry: "scripts/catalog-entry.ts", formats: ["es"] },
  },
});
const {
  importWorkspaceBackup,
  gallery,
  THEMES,
  matchLibraryQuery,
  evaluateCellValue,
  tablesOf,
  resolveCells,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.output[0].code).toString("base64")
);

assert.equal(new Set(THEMES.map((t) => t.id)).size, THEMES.length);
assert.equal(new Set(gallery.map((t) => t.id)).size, gallery.length);
for (const template of gallery) {
  const doc = template.build();
  assert.notEqual(doc.id, template.build().id);
  assert.ok(doc.title && doc.blocks.length);
  assert.equal(new Set(doc.blocks.map((b) => b.id)).size, doc.blocks.length);
  for (const block of doc.blocks) {
    if (block.type === "table") {
      for (const row of block.rows)
        assert.equal(row.length, block.headers.length, doc.title);
    }
    if (block.type === "flashcard") assert.ok(block.question && block.answer);
    if ("content" in block && block.content.includes("{{T")) {
      const result = resolveCells(block.content, tablesOf(doc.blocks));
      assert.doesNotMatch(result, /#REF!|#ERR!|\{\{T/);
      if (doc.title === "Atelier associatif") assert.match(result, /20 €/);
      if (doc.title === "Budget de festival") assert.match(result, /150 €/);
    }
  }
}
assert.ok(
  matchLibraryQuery("  revision   etudes ")("Études / Fiche de révision"),
);
assert.ok(!matchLibraryQuery("revision code")("Fiche de révision"));
assert.equal(evaluateCellValue("=(2+3", []), "#ERR!");
assert.equal(evaluateCellValue("=(2+3)*4", []), "20");
assert.equal(evaluateCellValue("=SUM(A1:A1:A1)", [["4"]]), "#REF!");
console.log(gallery.length, "modèles et", THEMES.length, "thèmes vérifiés");

const storage = new Map([["kinetik.theme", "Paper"]]);
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key) => storage.get(key) ?? null,
    removeItem: (key) => storage.delete(key),
    setItem(key, value) {
      if (key === "kinetik.full") throw Error("Quota");
      storage.set(key, value);
    },
  },
});
const restore = (entries) =>
  importWorkspaceBackup(
    new Blob([JSON.stringify({ schema: "kinetik-backup/1", entries })]),
  );
await assert.rejects(
  restore({
    "kinetik.theme": "Fjord",
    "kinetik.lang": "en",
    "kinetik.full": "x",
  }),
  /Quota/,
);
assert.deepEqual([...storage], [["kinetik.theme", "Paper"]]);
await assert.rejects(restore({ "kinetik.theme": null }), /invalides/);
assert.equal(await restore({ "kinetik.theme": "Atlas", other: "ignored" }), 1);
assert.deepEqual([...storage], [["kinetik.theme", "Atlas"]]);
console.log("Restauration et annulation sur dépassement de quota OK");
