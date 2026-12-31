import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
process.env.DATA_DIR = mkdtempSync(tmpdir() + "/cine-");
const live = process.argv.includes("--live");
if (!live) process.env.TMDB_KEY = process.env.OMDB_KEY = "test";
const d = {
  id: 157336,
  media_type: "movie",
  title: "Interstellar",
  overview:
    "A team of explorers travels through a wormhole in space in an attempt to ensure humanity’s survival.",
  release_date: "2014-11-07",
  poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
  backdrop_path: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
  genres: [{ id: 878 }],
  genre_ids: [878],
  runtime: 169,
  imdb_id: "tt0816692",
  imdbRating: "8.7",
  videos: {
    results: [{ site: "YouTube", type: "Trailer", key: "zSWdZVtXT7E" }],
  },
  "watch/providers": {
    results: {
      IN: {
        link: "https://www.themoviedb.org/movie/157336-interstellar/watch?locale=IN",
        flatrate: [{ provider_id: 8, provider_name: "Netflix" }],
      },
    },
  },
};
if (!live)
  global.fetch = async (url) =>
    Response.json(
      url.pathname.endsWith("countries")
        ? [{ iso_3166_1: "IN" }, { iso_3166_1: "US" }]
        : {
            ...d,
            id: Number(url.pathname.split("/").pop()) || d.id,
            results: url.pathname.includes("watch/providers")
              ? [{ provider_id: 8, provider_name: "Netflix" }]
              : url.pathname.endsWith("/tv")
                ? []
                : [d],
          },
    );
const server = (await import("../server.js")).default.listen(0);
const base = "http://localhost:" + server.address().port;
const errors = [];
for (const width of [390, 1440]) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const make = async (browser) => {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      p.setDefaultTimeout(16000);
      return p;
    };
    const p = await make(browser);
    async function snap(name, page = p) {
      await page.evaluate(() => scrollTo(0, 0));
      const switcher = page.locator("nav .themeSwitch");
      await page.evaluate(() => document.fonts.ready);
      for (const mode of ["light", "dark"]) {
        if (
          (await page.evaluate(
            () => document.documentElement.dataset.theme || "light",
          )) !== mode
        )
          await switcher.click();
        await page.waitForTimeout(240);
        assert.equal(
          await page.evaluate(
            () => getComputedStyle(document.body).colorScheme,
          ),
          mode,
        );
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          width,
        );
        await page.screenshot({
          path: "/tmp/film-" + width + name + mode + ".jpg",
          quality: 78,
          fullPage: name !== "home" && name !== "results",
        });
      }
    }
    await p.goto(base);
    await p.waitForSelector(".hero");
    assert.match(await p.title(), /FilmBinder/);
    await snap("home");
    await p.locator(".reel > div button").nth(1).click();
    assert.equal(
      await p.locator(".reel button[aria-pressed=true]").getAttribute("title"),
      live ? "Severance" : "Interstellar",
    );
    await p.locator(".freeToggle").click();
    await p.waitForSelector("article");
    assert.equal(new URL(p.url()).searchParams.get("free"), "1");
    await p.getByRole("button", { name: "Filters", exact: true }).click();
    await p.getByLabel("All platforms").waitFor();
    await p.locator(".freeToggle").click();
    await p.fill("[type=search]", "Interstellar");
    await p.waitForSelector("article");
    await snap("results");
    await p.locator('[aria-label="Like Interstellar"]').first().click();
    await p.getByText("Undo").click();
    await p.click('article a[href="/title/movie-157336"]');
    await p.waitForSelector("textarea");
    assert.equal(
      await p.evaluate(() => document.documentElement.dataset.theme),
      "dark",
    );
    const directory = p.locator('.watch a[href="https://fmhy.net/video"]');
    await directory.waitFor();
    assert.equal(await directory.getAttribute("target"), "_blank");
    assert.ok(await directory.isVisible());
    await p.locator(".catalogs summary").click();
    assert.ok(await directory.isVisible());
    await snap("detail");
    await p.getByText("Trailer", { exact: true }).click();
    await p.waitForSelector("iframe", { state: "attached" });
    await p.keyboard.press("Escape");
    await p.click('[aria-label="Save Interstellar"]');
    await p.fill("textarea", "A beautiful film");
    await p.getByText("Save review").click();
    await p.getByText("Share saved review").click();
    const review = await p.inputValue("dialog input");
    await p.keyboard.press("Escape");
    await p.getByText("Collection", { exact: true }).click();
    await p.fill("[name=list]", "Sunday cinema");
    await p.getByText("Create collection").click();
    await p.selectOption("nav select", "US");
    if (!live) await p.getByText(/No viewing options/).waitFor();
    await p
      .locator(".watchHeading span")
      .filter({ hasText: "United States" })
      .waitFor();
    assert.ok(await directory.isVisible());
    await p.click(".lib");
    await snap("library");
    const download = p.waitForEvent("download");
    await p.getByText("Export backup").click();
    const path = await (await download).path();
    p.once("dialog", (dialog) => dialog.accept());
    await p.setInputFiles("#restore", path);
    await p.getByText("Library restored").waitFor();
    await p.click(".lists a");
    await snap("list");
    await p.getByText("Share collection").click();
    const url = await p.inputValue("dialog input");
    const second = await chromium.launch({ channel: "chrome" });
    try {
      const viewer = await make(second);
      for (const [name, link] of [
        ["shared", url],
        ["review", review],
      ]) {
        await viewer.goto(link);
        await viewer.waitForSelector("article");
        assert.match(
          await viewer
            .locator('meta[property="og:title"]')
            .getAttribute("content"),
          /FilmBinder/,
        );
        await snap(name, viewer);
      }
      assert.match(await viewer.innerText("blockquote"), /beautiful/);
    } finally {
      await second.close();
    }
    assert.deepEqual(errors, []);
    console.log(width, "passed");
  } finally {
    await browser.close();
  }
}
server.close();
