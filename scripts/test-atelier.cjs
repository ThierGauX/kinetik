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
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.goto("https://kin.test/");
    await p.fill("#nickname", "Camille");
    await key("Enter");
    await click("Passer ↗");
    await click("+ Nouveau document");
    await p.waitForSelector("textarea[id^=prose]");
    await p.click(".studio-toggle");
    await click("Verre dépoli");
    await p.locator(".design select").first().selectOption({ label: "Lora" });
    await p.locator(".design select").nth(1).selectOption("Aurore");
    assert.equal(await p.locator("html").getAttribute("data-scene"), "Aurore");
    assert.equal(
      await p.locator(".design select").first().locator("option").count(),
      51,
    );
    await p.locator(".studio-tabs").getByText("Son", { exact: true }).click();
    await click("Pluie");
    await click("Couper");
    await key("Escape");
    await click("Zen");
    assert.equal(await p.locator("html").getAttribute("data-zen"), "true");
    await key("Escape");
    await click("Style de page");
    await click("Appliquer à la feuille");
    await p.waitForSelector("article .page-banner");
    await click("Laboratoire");
    await p.waitForSelector(".lab canvas");
    await p.getByText(/Intersections estimées/).waitFor();
    await click("Surface 3D");
    await click("Tourner ↻");
    await p.getByText(/norme du vecteur/).waitFor();
    await click("Simulations");
    await click("+ 0,1 s");
    await click("JavaScript");
    const calculate = async (expected) => {
      await click("Calculer →");
      const pre = p.locator(".lab pre").first();
      await pre.waitFor({ timeout: 65000 });
      assert.match(await pre.textContent(), expected);
    };
    await calculate(/18/);
    console.log("Studio, page, tracés, simulations et QuickJS OK");
    await click("SQL");
    await calculate(/Mardi.*28/);
    await click("Calcul formel");
    await calculate(/3\*x\*\*2 - 3/);
    await p.waitForSelector(".katex");
    await click("Insérer le résultat");
    await p.waitForSelector("article .katex");
    await click("√");
    assert.match(await p.locator("figure input").first().inputValue(), /sqrt/);
    console.log("SQLite, SymPy, KaTeX OK");
    await key("Control+/");
    await p.waitForSelector(".block-picker");
    await p.keyboard.type("python");
    await key("Enter");
    await click("Paramètres");
    await click("Insérer un exemple");
    await click("Appliquer et exécuter");
    await p
      .locator("pre")
      .filter({ hasText: "Kinetik 4" })
      .waitFor({ timeout: 25000 });
    await click("Déboguer");
    await p.waitForSelector(".trace-panel dl");
    await click("Suivante →");
    assert.match(await p.locator(".trace-panel dl").textContent(), /a2/);
    for (const [command, language, code] of [
      ["javascript", "JavaScript", "21 * 2"],
      ["sql", "SQL", "SELECT 42"],
    ]) {
      await key("Control+/");
      await p.waitForSelector(".block-picker");
      await p.keyboard.type(command);
      await key("Enter");
      const field = p.getByLabel("Code " + language, { exact: true });
      await field.fill(code);
      await field.press("Shift+Enter");
      await field
        .locator("..")
        .locator("pre")
        .filter({ hasText: "42" })
        .waitFor();
    }
    await p.waitForTimeout(1000);
    await p.reload();
    await click("Reprendre →");
    await p.waitForSelector("article .page-banner");
    await p.waitForSelector(".script-cell pre");
    assert.equal(await p.locator(".script-cell pre").count(), 2);
    assert.equal(await p.locator("html").getAttribute("data-scene"), "Aurore");
    assert.deepEqual(errors, []);
    console.log("Paramètres et trace Python OK");
  } finally {
    await b.close();
  }
})();
