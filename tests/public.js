// Read-only smoke checks against a public deployment. Chrome contexts have no Vercel session.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const base = process.argv[2] || "https://filmbinder.vercel.app";
const shareId = process.argv[3];
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
try {
  for (const width of [390, 1440, 768, 320]) {
    const p = await browser.newPage({ viewport: { width, height: 930 } });
    p.setDefaultTimeout(25000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error" && m.location().url.startsWith(base))
        errors.push(m.text().slice(0, 130));
    });
    async function check(name) {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images)
            .filter((i) => i.getBoundingClientRect().top < 900 && i.width)
            .map((i) => i.decode().catch(() => {})),
        );
      });
      await p.waitForTimeout(450);
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
        name,
      );
      assert.ok(await p.locator("nav .themeSwitch").isVisible());
      await p.screenshot({
        path: "/tmp/fb-live-" + width + name + ".jpg",
        quality: 85,
      });
    }
    await p.goto(base);
    await p.waitForSelector(".spotlight");
    await p.waitForSelector("article");
    await check("home");
    await p.click(".themeSwitch");
    await check("night");
    await p.fill("input[type=search]", "Interstellar");
    await p.click('article a[href="/title/movie-157336"]');
    await p.waitForSelector("textarea");
    assert.equal(
      await p.evaluate(() => document.documentElement.dataset.theme),
      "dark",
    );
    await check("title");
    assert.match(await p.locator(".rating").innerText(), /\d\.\d/);
    assert.equal(
      await p.locator(".fmhy").getAttribute("href"),
      "https://fmhy.net/video",
    );
    assert.ok(await p.locator(".offer").count());
    await p.click(".themeSwitch");
    await check("day");
    await p.click('[aria-label="Save Interstellar"]');
    await p.click(".lib");
    await p.waitForSelector("article");
    await check("library");
    if (width === 390) {
      await p.click(".subheader button");
      await p.fill("input[name=list]", "Weekend watch");
      await p.getByText("Create collection").click();
      await p.click(".lists a");
      await check("list");
    }
    await p.close();
    if (shareId) {
      const viewer = await browser.newPage({
        viewport: { width, height: 900 },
      });
      await viewer.goto(base + "/s/" + shareId);
      await viewer.waitForSelector(".shared");
      await viewer.waitForSelector("article");
      assert.match(await viewer.title(), /FilmBinder/);
      assert.equal(
        await viewer.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      await viewer.close();
    }
    console.log(width, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
