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
    await p.waitForFunction(() =>
      document.activeElement?.matches("textarea[id^=prose]"),
    );
    await p.keyboard.insertText("Capitale de la France : Paris");
    await click("Docs");
    await p.waitForSelector(".doc-open");
    await key("Control+Shift+Space");
    await p.fill(".cp-capture textarea", "Mon idée");
    await click("Capturer");
    const dash = p.locator(".cockpit");
    const tap = async (name) =>
      dash.getByText(name, { exact: true }).first().click();
    const fill = (name, value) =>
      dash.locator('[name="' + name + '"]').fill(value);
    const snap = async (label) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: "/tmp/kt-" + label + ".png" });
    };
    await click("Tableau de bord");
    await fill("title", "Probabilités");
    await tap("Ajouter");
    await snap("daily");
    await tap("Kanban");
    await dash.getByLabel("État Probabilités").selectOption("1");
    await tap("Calendrier");
    const target = dash.locator(".cp-days section[data-today=false]").first();
    await dash.locator(".cp-ticket").dragTo(target);
    await target.getByText("Probabilités").waitFor();
    await tap("Mois");
    await snap("month");
    await tap("Emploi du temps");
    await dash.getByPlaceholder("Matière").fill("Analyse");
    await tap("Ajouter le cours");
    await tap("Répartir mes révisions");
    await fill("title", "Algèbre");
    await tap("Répartir");
    await dash.getByRole("button", { name: /séances au planning/ }).click();
    await tap("Kanban");
    await dash.locator(".cp-ticket").nth(7).waitFor();
    assert.equal(await dash.locator(".cp-ticket").count(), 8);
    await tap("Notes");
    await fill("subject", "Maths");
    await fill("value", "12");
    await tap("Ajouter la note");
    await dash.getByText("Note nécessaire · 16 / 20").waitFor();
    await tap("Chapitres");
    await fill("subject", "Maths");
    await fill("chapter", "Suites");
    await tap("Ajouter le chapitre");
    await dash.getByLabel("Suites").selectOption("2");
    await tap("Captures");
    await dash.getByText("Mon idée").waitFor();
    await tap("Bilan");
    assert.equal(await dash.locator(".cp-heat button").count(), 182);
    await tap("Examen");
    await tap("Démarrer l’examen");
    await dash.locator("textarea").fill("Paris");
    await tap("Corriger mes réponses");
    await dash.getByText(/20.0 \/ 20/).waitFor();
    await tap("Fiches");
    await tap("Créer la fiche de révision");
    await click("Écran partagé");
    await p
      .locator(".cp-reference")
      .getByText(/Capitale/)
      .waitFor();
    await snap("split");
    await p.locator(".cp-reference button").click();
    await click("Zen");
    await p.waitForSelector(".cp-clock");
    await key("Escape");
    await p.click(".studio-toggle");
    await p.locator(".studio-tabs").getByText("Son", { exact: true }).click();
    await click("Pluie");
    await click("Forêt");
    await p.getByLabel("Volume Pluie").waitFor();
    await p.getByLabel("Volume Forêt").waitFor();
    await click("Couper");
    await key("Escape");
    await click("Docs");
    await click("Tableau de bord");
    await tap("Graphe");
    await dash.getByText(/1 relation/).waitFor();
    await tap("Espaces");
    await fill("space", "Cours");
    await tap("Créer et ouvrir");
    await p.waitForSelector(".hello");
    await click("Passer ↗");
    await click("Tableau de bord");
    assert.equal(await dash.getByText("Probabilités").count(), 0);
    await tap("Espaces");
    await tap("Ouvrir");
    await p.waitForSelector(".hello");
    await click("Passer ↗");
    await click("Tableau de bord");
    await dash.getByText("Probabilités").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Tableau de bord, planning, révision, graphe, mixeur, double vue et espaces OK",
    );
  } finally {
    await b.close();
  }
})();
