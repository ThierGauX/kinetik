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
    const hi = async () => {
      await p.waitForSelector(".hello");
      assert.equal(await p.locator(".hello").innerText(), "Hi Camille.");
      await p.locator(".hello").click();
    };
    await hi();
    await p.waitForSelector(".theme-card");
    await click("Passer ↗");
    await click("Planning");
    await p.fill("[name=title]", "Intégrales");
    await click("Ajouter");
    await click("Demain");
    await p.reload();
    await hi();
    await click("Passer ↗");
    await click("Planning");
    await p.getByLabel("Intégrales", { exact: true }).check();
    await p.getByText("0 min restantes", { exact: true }).waitFor();
    if (process.env.SHOTS) await p.screenshot({ path: "/tmp/kt-plan.png" });
    await key("Escape");
    await click("+ Nouveau document");
    await click("Focus");
    await p.selectOption('[aria-label="Durée Focus"]', "900");
    assert.match(await p.locator(".focus-panel time").innerText(), /15:00/);
    await click("Terminer");
    await click("Retour au document");
    await click("Laboratoire");
    await click("Étude");
    await p.waitForSelector(".math-study .katex");
    const math = p.locator(".math-study annotation");
    assert.match(await math.textContent(), /5\.333333/);
    await p.locator(".math-study input").first().fill("1/x");
    await p.waitForSelector(".math-study [role=alert]");
    await click("Second degré");
    await p.waitForSelector(".math-study .katex");
    assert.match(await math.textContent(), /x_1\\approx 1/);
    await p.getByLabel("c", { exact: true }).fill("4");
    await p.getByText(/deux solutions complexes/).waitFor();
    if (process.env.SHOTS) await p.screenshot({ path: "/tmp/kt-quad.png" });
    await click("Insérer le résultat");
    await p.waitForSelector(".katex");
    assert.deepEqual(errors, []);
    console.log("Hi, planning, Focus, étude numérique et second degré OK");
  } finally {
    await b.close();
  }
})();
