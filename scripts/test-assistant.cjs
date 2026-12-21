const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");

// Run against Vite and an isolated Python workspace.
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--disable-gpu"],
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const click = (name) => page.getByText(name, { exact: true }).first().click();
    await page.goto("http://127.0.0.1:1420/");
    await page.fill("#nickname", "Camille");
    await page.keyboard.press("Enter");
    await click("Passer ↗");
    await click("+ Nouveau document");
    await page.fill("#doc-sheet-title", "Optique");
    const field = page.locator("textarea[id^=prose-]").first();
    const phrase = "Le prisme Opaline décompose la lumière.";
    await field.fill(phrase);
    await field.evaluate((el) => el.setSelectionRange(10, 17));
    await page.keyboard.press("Control+j");
    const modal = page.locator("dialog[open]");
    await modal.locator("textarea").waitFor();
    assert.equal(await modal.locator("textarea").inputValue(), "Opaline");
    await page.keyboard.press("Escape");
    assert.equal(await field.inputValue(), phrase);

    for (const width of [375, 700, 1024, 1280, 1600]) {
      await page.setViewportSize({ width, height: 900 });
      const overlaps = await page.evaluate(() => {
        const groups = [...document.querySelectorAll(".topbar-row > div")];
        const rects = groups.filter((g) => g.offsetWidth && g.offsetHeight).map((g) => g.getBoundingClientRect());
        return rects.some((r, i) => rects.slice(i + 1).some((s) =>
          r.left < s.right - 1 && s.left < r.right - 1 &&
          r.top < s.bottom - 1 && s.top < r.bottom - 1
        ));
      });
      assert.equal(overlaps, false, "toolbar overlap at " + width);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "horizontal overflow at " + width);
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await click("Assistant");
    const query = modal.locator("textarea");
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await modal.evaluate(el => getComputedStyle(el).animationName), "none");
    await page.route("**/api/v1/ai/chat", (route) => route.abort(), { times: 1 });
    await query.fill("Prisme optique");
    await query.press("Enter");
    await modal.getByRole("button", { name: "Réessayer" }).waitFor({ timeout: 70000 });
    await click("Wikipédia");
    const sent = page.waitForRequest(req => req.method() === "POST" && req.url().endsWith("/api/v1/ai/chat"));
    await click("Réessayer");
    await modal.locator(".ka-wait").waitFor();
    const body = (await sent).postDataJSON();
    assert.equal(body.localModel, "qwen2.5:3b");
    assert.match(body.wikipedia, /Prisme \(optique\)/);
    await modal.locator(".ka-answer").waitFor({ timeout: 115000 });
    await modal.locator('a[href="https://fr.wikipedia.org/?curid=216412"]').waitFor();
    await page.keyboard.press("Escape");
    await click("Assistant");
    await modal.locator("summary").click();
    const source = modal.getByRole("button").filter({ hasText: phrase });
    assert.match(await source.innerText(), /Optique/);
    await source.click();
    await modal.waitFor({ state: "hidden" });
    assert.equal(await field.inputValue(), phrase);
    assert.deepEqual(errors, []);
    console.log("Assistant OK");
  } finally {
    await browser.close();
  }
})();
