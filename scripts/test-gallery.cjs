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
    await p.waitForSelector(".theme-card");
    assert.equal(await p.locator(".theme-card").count(), 20);
    await click("Graphite");
    assert.equal(await p.locator("html").getAttribute("data-palette"), "dark");
    await click("Fjord");
    assert.equal(await p.locator("html").getAttribute("data-palette"), "light");
    await click("Passer ↗");
    await p.waitForSelector(".cover");
    await key("Control+k");
    await p.keyboard.type("festival budget");
    await click("Budget de festival");
    await p
      .getByText("Total prévu par personne : 150 €.", { exact: true })
      .waitFor();
    await key("Escape");
    await key("Control+k");
    await p.keyboard.type("dEs probabilites");
    await click("Dés et probabilités");
    await key("Escape");
    assert.deepEqual(errors, []);
    console.log("Galerie, palettes et calculs OK");
  } finally {
    await b.close();
  }
})();
