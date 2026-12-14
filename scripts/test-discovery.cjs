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
    const snap = async (label) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: "/tmp/kt-" + label + ".png" });
    };
    await p.waitForSelector("#nickname");
    await snap("name");
    await p.fill("#nickname", "Camille");
    await key("Enter");
    await p.waitForSelector(".theme-card");
    await snap("theme");
    await click("Découvrir les nouveautés →");
    await p.waitForSelector(".demo-range");
    assert.equal(await p.locator(".demo-dots button").count(), 10);
    await snap("tour");
    const slider = p.locator(".demo-range input");
    await slider.focus();
    await key("ArrowRight");
    assert.equal(await slider.inputValue(), "1.7");
    await p.locator(".demo-dots button").nth(1).click();
    await snap("mesh");
    await click("EN");
    await click("Next →");
    await click("+ 0.1 s");
    assert.equal(await p.locator(".mini-plot text").textContent(), "0.1 s");
    await click("FR");
    await key("ArrowRight");
    await click("Racines");
    await p.getByText("x = ±2").waitFor();
    await click("Suivant →");
    await p.locator(".demo-switch button").last().click();
    assert.match(
      await p.locator(".demo-terminal pre").innerText(),
      /SELECT avg/,
    );
    await click("Suivant →");
    await p.locator(".demo-switch button").last().click();
    assert.match(
      await p.locator(".demo-terminal output").innerText(),
      /c = 10/,
    );
    await click("Suivant →");
    await click("Orbite");
    await p.waitForSelector(".paper-2");
    await click("Suivant →");
    await p.locator(".demo-switch button").last().click();
    await p.waitForSelector("[data-quiet=true]");
    await click("Suivant →");
    await p.locator(".demo-flip").click();
    assert.match(await p.locator(".demo-flip").innerText(), /2π/);
    await click("Suivant →");
    await click("Commencer →");
    await click("Mes documents ↗");
    await p.waitForSelector(".cover");
    assert.equal(await p.locator(".doc-open").count(), 0);
    await p.reload();
    await click("Revoir les nouveautés");
    await p.setViewportSize({ width: 375, height: 720 });
    await snap("pocket");
    for (let i = 0; i < 10; i++) {
      await p.locator(".demo-dots button").nth(i).click();
      assert.equal(
        await p
          .locator(".launch")
          .evaluate((el) => el.scrollWidth > el.clientWidth + 1),
        false,
      );
    }
    await click("Commencer →");
    await click("Créer une feuille →");
    await p.waitForSelector("textarea[id^=prose]");
    assert.equal(
      await p.locator("textarea[id^=prose]").first().inputValue(),
      "",
    );
    // Simulate an existing profile which has never seen this edition.
    await p.waitForTimeout(800);
    await p.evaluate(() => {
      const edition = Object.keys(localStorage).find((k) =>
        k.endsWith("kinetik.tourEdition"),
      );
      if (!edition) throw Error("Missing tour flag");
      localStorage.removeItem(edition);
      localStorage.setItem("profile:other:kinetik.name", "Other");
    });
    await p.reload();
    await p.waitForSelector(".discovery");
    await click("Passer ↗");
    await p.waitForSelector(".doc-open");
    assert.equal(await p.locator(".doc-open").count(), 1);
    const [backup] = await Promise.all([
      p.waitForEvent("download"),
      click("Sauvegarder tout"),
    ]);
    const { entries } = JSON.parse(
      require("node:fs").readFileSync(await backup.path(), "utf8"),
    );
    assert.equal(entries["kinetik.name"], "Camille");
    assert.ok(
      Object.keys(entries).every(
        (k) => k.startsWith("kinetik.") || k.startsWith("kinetik_"),
      ),
    );
    await p.reload();
    await p.getByText("Reprendre →", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log("Visite FR/EN, dix démos, reprise et espace vierge OK");
  } finally {
    await b.close();
  }
})();
