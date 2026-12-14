// Exécuter depuis la racine après npm run build, avec playwright-core et Chromium.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.host !== "kinetik.test") return route.abort();
      return route.fulfill({
        path:
          "apps/desktop/dist" +
          (url.pathname === "/" ? "/index.html" : url.pathname),
      });
    });
    const click = (text) =>
      page.getByText(text, { exact: true }).first().click();
    const press = (key) => page.keyboard.press(key);
    const type = (text) => page.keyboard.type(text);
    const field = () =>
      page.evaluate(() => [
        document.activeElement.value,
        document.activeElement.selectionStart,
      ]);
    await page.goto("https://kinetik.test/");
    await page.fill("#nickname", "Camille");
    await press("Enter");
    await click("Passer ↗");
    await click("+ Nouveau document");
    await page.waitForFunction(() => document.activeElement?.matches("textarea[id^=prose]"));
    await page.mouse.move(1, 1);
    await type("abcd");
    await press("ArrowLeft");
    await press("ArrowLeft");
    assert.deepEqual(await field(), ["abcd", 2]);
    const controls = page.locator(".element-controls").first();
    await page.waitForFunction(
      () =>
        getComputedStyle(document.querySelector(".element-controls"))
          .opacity === "0",
    );
    await page.locator(".element-row").first().hover();
    await page.waitForFunction(
      () =>
        getComputedStyle(document.querySelector(".element-controls"))
          .opacity === "1",
    );
    await page.mouse.move(1, 1);
    await page.click(".studio-toggle");
    await press("Escape");
    await page.waitForFunction(
      () => document.activeElement?.tagName === "TEXTAREA",
    );
    assert.deepEqual(await field(), ["abcd", 2]);
    await press("Control+/");
    await page.waitForSelector(".block-picker");
    await press("Escape");
    await type("X");
    assert.deepEqual(await field(), ["abXcd", 3]);
    await press("Enter");
    assert.deepEqual(await field(), ["cd", 0]);
    await press("Backspace");
    assert.deepEqual(await field(), ["abXcd", 3]);
    await page.mouse.click(5, 300);
    await type("Z");
    assert.deepEqual(await field(), ["abXZcd", 4]);
    await press("Control+/");
    await type("excel");
    await press("Enter");
    await page.waitForSelector("table");
    await type("42");
    assert.deepEqual(await field(), ["42", 2]);
    await press("Control+ArrowUp");
    assert.deepEqual(await field(), ["abXZcd", 6]);
    await press("Control+ArrowDown");
    await press("Shift+F10");
    await click("Supprimer");
    assert.deepEqual(await field(), ["abXZcd", 6]);
    await press("Shift+F10");
    await click("Supprimer");
    await type("Suite");
    assert.deepEqual(await field(), ["Suite", 5]);
    await click("Lecture");
    assert.equal(await page.locator(".element-controls").count(), 0);
    await click("Édition");
    await type("!");
    assert.deepEqual(await field(), ["Suite!", 6]);
    assert.deepEqual(errors, []);
    console.log("Curseur, survol, menus, tableur, suppression et lecture OK");
  } finally {
    await browser.close();
  }
})();
