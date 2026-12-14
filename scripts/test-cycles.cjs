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
    await p.evaluate(() => {
      const original = Date.now;
      window.advance = 0;
      Date.now = () => original() + window.advance;
    });
    const skip = () =>
      p.evaluate(() => {
        window.advance += 301000;
      });
    await click("Focus");
    await p.getByLabel("Durée Focus").selectOption("300");
    await p.getByLabel("Cycles", { exact: true }).selectOption("2");
    await p.getByLabel("Matière Focus").fill("Maths");
    await skip();
    await p.getByText("Fin de pause", { exact: true }).waitFor();
    await skip();
    await p
      .getByText("Fin de pause", { exact: true })
      .waitFor({ state: "detached" });
    await skip();
    await p.getByText("Retour au document", { exact: true }).waitFor();
    await click("Retour au document");
    await click("Docs");
    await click("Tableau de bord");
    const dash = p.locator(".cockpit");
    await dash.getByText("Bilan", { exact: true }).click();
    await dash.getByText(/2 cycles terminés/).waitFor();
    await dash.getByText(/Matières étudiées · Maths/).waitFor();
    assert.equal(
      await dash
        .locator(".cp-grid section")
        .nth(1)
        .locator("progress")
        .getAttribute("value"),
      "10",
    );
    assert.deepEqual(errors, []);
    console.log("Deux cycles, pause automatique et bilan de dix minutes OK");
  } finally {
    await b.close();
  }
})();
