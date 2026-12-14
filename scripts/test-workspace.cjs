const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await p.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.host !== "kin.test") return route.abort();
      return route.fulfill({
        path:
          "apps/desktop/dist" +
          (u.pathname === "/" ? "/index.html" : u.pathname),
      });
    });
    const click = (name) => p.getByText(name, { exact: true }).first().click();
    const key = (k) => p.keyboard.press(k);
    const type = (text) => p.keyboard.type(text);
    const close = () => key("Escape");
    const palette = async (name) => {
      await key("Control+k");
      await click(name);
    };
    await p.goto("https://kin.test/");
    await p.fill("#nickname", "Camille");
    await key("Enter");
    await click("Passer ↗");
    await p.waitForSelector(".cover");
    assert.equal(await p.locator(".doc-open").count(), 0);
    await click("+ Nouveau document");
    await p.fill("#doc-sheet-title", "Fiche témoin");
    await click("Docs");
    await p.waitForSelector(".doc-open");
    await click("+ Nouveau document");
    await p.waitForFunction(() =>
      document.activeElement?.matches("textarea[id^=prose]"),
    );
    await type("alpha beta alpha");
    await key("ArrowLeft");
    await key("ArrowLeft");
    await p.waitForTimeout(750);
    await p.reload();
    await click("Reprendre →");
    await p.waitForFunction(() =>
      document.activeElement?.matches("textarea[id^=prose]"),
    );
    assert.equal(
      await p.evaluate(() => document.activeElement.selectionStart),
      14,
    );
    await key("Control+f");
    await p.fill('input[placeholder="Texte exact"]', "alpha");
    await p.fill('input[placeholder="Remplacer par"]', "gamma");
    await click("Tout remplacer");
    await close();
    const text = p.locator("textarea[id^=prose]").first();
    assert.equal(await text.inputValue(), "gamma beta gamma");
    await key("Control+z");
    assert.equal(await text.inputValue(), "alpha beta alpha");
    await key("Control+Shift+z");
    assert.equal(await text.inputValue(), "gamma beta gamma");
    console.log("Reprise, remplacement et historique clavier OK");
    await palette("Sélection");
    await click("Tout sélectionner");
    await click("Dupliquer");
    assert.equal(await p.locator(".element-row").count(), 2);
    await p.waitForTimeout(800);
    await palette("Versions");
    await p.waitForSelector("select[aria-label=Sauvegarde]");
    await p.selectOption("select[aria-label=Sauvegarde]", "1");
    await click("Restaurer cette version");
    await p.waitForSelector("dialog", { state: "detached" });
    assert.equal(await p.locator(".element-row").count(), 1);
    await palette("Liens");
    await p
      .locator(".desk-tools button")
      .filter({ hasText: /^\+/ })
      .first()
      .click();
    await p.waitForSelector('.desk-tools button:text("Délier")');
    await close();
    await click("Docs");
    await click("Classer");
    await p.fill("[name=folder]", "Cours / Maths");
    await p.fill("[name=tags]", "exam, trigonométrie");
    await click("Enregistrer");
    await p.waitForSelector(".doc-open");
    assert.equal(await p.locator(".doc-open").count(), 1);
    await p.selectOption("[aria-label=Étiquette]", "exam");
    await click("Vues (0)");
    await p.fill("[name=name]", "Examen");
    await click("Enregistrer la vue");
    await click("Modifier le dossier");
    await p.fill("[name=path]", "Semestre 1/Maths");
    await click("Déplacer le dossier");
    await p.waitForSelector(".doc-open");
    assert.equal(
      await p.inputValue("[aria-label=Dossier]"),
      "Semestre 1/Maths",
    );
    await click("Gérer tout (1)");
    await click("SUPPRIMER");
    await click("VERS LA CORBEILLE ?");
    await click("Corbeille (1)");
    await p
      .locator("dialog[open]")
      .getByText("Restaurer", { exact: true })
      .click();
    await click("Vues (1)");
    await click("Examen");
    await click("OUVRIR");
    console.log(
      "Sélection, versions, liens, rangement, vues et restauration OK",
    );
    await p.fill("#doc-sheet-title", "Trigonométrie");
    await palette("Liens");
    await p
      .locator(".desk-tools button")
      .filter({ hasText: /↗/ })
      .first()
      .click();
    await p.waitForFunction(
      () =>
        document.querySelector("#doc-sheet-title")?.value !== "Trigonométrie",
    );
    await palette("Liens");
    await click("Trigonométrie ↗");
    await p.waitForFunction(
      () =>
        document.querySelector("#doc-sheet-title")?.value === "Trigonométrie",
    );
    console.log("Référence inverse après renommage OK");
    await key("Control+/");
    await type("python");
    await key("Enter");
    const editor = p.locator("textarea[id^=py-editor]");
    await editor.fill("math.sq");
    await key("Tab");
    assert.equal(await editor.inputValue(), "math.sqrt(");
    await editor.fill("");
    await click("Matplotlib");
    await click("Exécuter →");
    await p.waitForSelector('img[alt*="Matplotlib"]', { timeout: 60000 });
    const field = p.locator("textarea[id^=py-editor]");
    await field.fill(
      "import math\nimport turtle as t\nprint(math.sqrt(81))\nt.forward(90)\nt.right(90)\nt.forward(40)\nt.done()",
    );
    await key("Shift+Enter");
    await p.waitForSelector('pre:text("9.0")', { timeout: 15000 });
    await p.waitForSelector('img[alt*="Matplotlib"]');
    await field.fill("import pandas as pd\npd.DataFrame({'Valeur':[81, 42]})");
    await key("Shift+Enter");
    await p.waitForSelector('td:text("42")', { timeout: 15000 });
    await field.fill("print(1/0)");
    await key("Shift+Enter");
    await p.waitForSelector('pre[role=alert]:text("ZeroDivisionError")');
    assert.equal(await p.locator("article header [role=alert]").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "Python intégré, Matplotlib, math, Turtle, Pandas et erreurs locales OK",
    );
  } finally {
    await b.close();
  }
})();
