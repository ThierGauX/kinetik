const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    args: process.env.SPEECH_WAV
      ? [
          "--use-fake-device-for-media-stream",
          "--use-fake-ui-for-media-stream",
          "--use-file-for-fake-audio-capture=" + process.env.SPEECH_WAV,
        ]
      : [],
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
    await click("+ Nouveau document");
    await p.waitForFunction(() => document.activeElement?.matches("textarea[id^=prose]"));
    const add = async (name) => {
      await key("Control+/");
      await p.waitForSelector(".block-picker");
      await type(name);
      await key("Enter");
    };
    await type("Total {{T1.B3}}");
    if (process.env.SPEECH_WAV) {
      await key("ArrowLeft");
      await palette("Dictée");
      await click("Démarrer le micro");
      await p.getByText("Arrêter", { exact: true }).waitFor({ timeout: 60000 });
      await p.waitForTimeout(6500);
      await click("Arrêter");
      await click("Insérer au curseur");
      const field = p.locator("textarea[id^=prose]").first();
      assert.match(await field.inputValue(), /^Total \{\{T1.B3\}.+\}$/);
      await key("Control+z");
      assert.equal(await field.inputValue(), "Total {{T1.B3}}");
      console.log("Dictée, insertion et annulation OK");
    }
    await add("excel");
    await p.locator(".csv-upload input").setInputFiles({
      name: "test.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        'Jour;Prix\r\n"Été; lundi";1,5\r\nMardi;2,25\r\nTotal;=SUM(B1:B2)',
      ),
    });
    await p.getByText(/3 ligne/).waitFor();
    const download = async (label) => {
      const [file] = await Promise.all([
        p.waitForEvent("download"),
        click(label),
      ]);
      return require("node:fs").readFileSync(await file.path(), "utf8");
    };
    assert.match(await download("Exporter CSV"), /"Été; lundi";"1,5"/);
    await add("graphique");
    const chart = p.locator("figure svg");
    await chart.waitFor();
    assert.match(await chart.textContent(), /3.75/);
    await p.locator("tbody input").nth(1).fill("2,5");
    await click("Courbe");
    assert.match(await chart.textContent(), /4.75/);
    await add("kanban");
    await p.fill('[aria-label="Nouvelle tâche"]', "Réserver");
    await key("Enter");
    await p.fill('[aria-label="Échéance de la carte"]', "2027-01-03");
    await p.locator('[aria-label="Tâche"]').press("Alt+ArrowRight");
    assert.equal(
      await p.locator(".board section").nth(1).locator("[data-card]").count(),
      1,
    );
    await palette("Agenda");
    await p.locator("dialog input[type=checkbox]").first().click();
    await close();
    assert.equal(
      await p.locator(".board section").nth(2).locator("[data-card]").count(),
      1,
    );
    await add("carte");
    await p.fill("[placeholder=Question]", "Capitale française ?");
    await p.fill("[placeholder=Réponse]", "Paris");
    await palette("Réviser");
    await click("Voir la réponse");
    await click("Acquise");
    await close();
    await palette("Assistant local");
    await p.fill("dialog input[placeholder^=Poser]", "Capitale française");
    await click("Trouver les passages");
    await p
      .getByText(/^Source ·/)
      .first()
      .click();
    await add("image");
    await p.locator(".picture input[type=file]").setInputFiles({
      name: "capture.png",
      mimeType: "image/png",
      buffer: await p.screenshot(),
    });
    await p.waitForSelector(".picture img");
    await click("Exporter ▾");
    const html = await download("HTML autonome");
    assert.match(html, /Total 4\.75/);
    assert.match(html, /data:image\/png/);
    assert.match(html, /<svg/);
    await p.waitForTimeout(900);
    await p.reload();
    await click("Reprendre →");
    await p.waitForSelector(".picture img");
    assert.equal(
      await p.locator(".board section").nth(2).locator("[data-card]").count(),
      1,
    );
    await add("h1");
    await type("Section");
    await add("paragraphe");
    await type("Quelle ville ? Lyon");
    await key("Shift+F10");
    await click("Créer une carte");
    assert.equal(
      await p.locator("[placeholder=Réponse]").last().inputValue(),
      "Lyon",
    );
    const fold = p.getByLabel("Replier la section").last();
    await fold.click();
    await p.waitForSelector(".folded-row", { state: "attached" });
    await click("Lecture");
    await p.emulateMedia({ media: "print" });
    assert.equal(await p.locator(".folded-row").last().isVisible(), true);
    assert.ok((await p.pdf()).length > 10000);
    await p.emulateMedia({ media: "screen" });
    await p.getByLabel("Déplier la section").last().click();
    assert.equal(await p.locator(".folded-row").count(), 0);
    assert.deepEqual(errors, []);
    console.log("Rapport, CSV, agenda, cartes, sources et persistance OK");
  } finally {
    await b.close();
  }
})();
