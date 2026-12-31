import { chromium } from "playwright-core";
const base = "http://localhost:3000";
for (const path of [
  "options",
  "search?q=Interstellar",
  "title/movie-157336?country=IN",
  "search?type=doc&platform=8&country=IN",
]) {
  const r = await fetch(base + "/api/" + path);
  const d = await r.json();
  console.log(
    path,
    r.status,
    d.error,
    d.items?.length,
    d.providers?.length,
    d.rating,
    d.trailer,
    d.link,
    d.groups?.map((g) => g.label),
  );
  if (d.link) console.log("watch page", (await fetch(d.link)).status);
}
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    p.on("pageerror", (e) => console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 120));
    });
    p.setDefaultTimeout(12000);
    for (const [name, path] of [
      ["home", "/"],
      ["detail", "/title/movie-157336"],
    ]) {
      await p.goto(base + path);
      await p.waitForSelector(".poster");
      await p.waitForTimeout(1600);
      await p.screenshot({ path: "/tmp/ck" + width + name + ".jpg" });
    }
    await p.getByText("Trailer", { exact: true }).click();
    await p.waitForTimeout(4200);
    await p.screenshot({ path: "/tmp/ck" + width + "video.jpg" });
    await p.close();
  }
} finally {
  await b.close();
}
