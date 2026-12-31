import express from "express";
import compression from "compression";
import { setTimeout as delay } from "node:timers/promises";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { browse, options, detail, valid, fail, spotlight } from "./catalog.js";
import pkg from "./package.json" with { type: "json" };
const app = express();
const dir = process.env.DATA_DIR || "data";
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(dir + "/shares.db");
db.exec("CREATE TABLE IF NOT EXISTS shares(id TEXT PRIMARY KEY, body TEXT)");
const get = (id) =>
  JSON.parse(
    db.prepare("SELECT body FROM shares WHERE id=?").get(id)?.body || "null",
  ) || fail(404, "Shared link unavailable");
function clean(s, max) {
  if (
    typeof s !== "string" ||
    !s.trim() ||
    s.length > max ||
    /[<>\u0000-\u0008\u202a-\u202e]|https?:|www\.|\b\w+\.(com|net|org|io)\b/i.test(
      s,
    )
  )
    fail(400, "Use plain text without links or angle brackets.");
  return s.trim();
}
app.disable("x-powered-by");
app.use(compression());
if (process.env.PROXY_HOPS)
  app.set("trust proxy", Number(process.env.PROXY_HOPS));
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy":
      "default-src 'self'; font-src 'self' data:; img-src 'self' https://image.tmdb.org data:; style-src 'self' 'unsafe-inline'; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; base-uri 'none'",
  });
  if (req.path.startsWith("/s/")) res.set("X-Robots-Tag", "noindex");
  next();
});
const limit = (limit) =>
  rateLimit({
    windowMs: 60000,
    limit,
    message: { error: "Too many requests. Try again in a minute." },
  });
app.use(["/api", "/s", "/title"], limit(120));
app.get("/api/options", async (req, res) =>
  res.json(await options(req.query.country)),
);
app.get("/api/spotlight", async (req, res) => res.json(await spotlight()));
app.get("/api/search", limit(60), async (req, res) =>
  res.json(await browse(req.query)),
);
app.get("/api/title/:id", async (req, res) =>
  res.json(await detail(req.params.id, req.query.country)),
);
app.post("/api/share", limit(6), express.json({ limit: "6kb" }), (req, res) => {
  const { ids, name, review } = req.body || {};
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 100 ||
    !ids.every(valid) ||
    new Set(ids).size !== ids.length
  )
    fail(400, "Share between 1 and 100 different titles.");
  const body =
    review !== undefined && ids.length === 1
      ? { ids, review: clean(review, 500) }
      : { ids, name: clean(name, 60) };
  const id = randomUUID();
  db.prepare("INSERT INTO shares VALUES(?,?)").run(id, JSON.stringify(body));
  res.status(201).json({ id });
});
app.get("/api/share/:id", (req, res) => res.json(get(req.params.id)));
app.get("/api/cards", async (req, res) => {
  const ids = String(req.query.ids).split(",");
  if (ids.length > 10 || !ids.every(valid)) fail(400, "Invalid titles");
  res.json(
    await Promise.all(
      ids.map(async (id) => {
        const { title, year, poster, genres, back } = await detail(
          id,
          undefined,
          false,
        );
        return { id, title, year, poster, genres, back };
      }),
    ),
  );
});
app.use(express.static("dist", { index: false }));
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
app.get(/.*/, async (req, res) => {
  let title = pkg.displayName,
    description = "Your movies. Your shows. One place.",
    image = "/logo.svg";
  const [, route, id] = req.path.split("/");
  if (route === "s" || route === "title") {
    try {
      const share = route === "s" ? get(id) : null;
      const d = await detail(share?.ids[0] || id, undefined, false);
      title = (share?.name || d.title) + " · " + title;
      description =
        share?.review ||
        (share
          ? share.ids.length +
            (share.ids.length === 1 ? " title" : " titles") +
            " in this collection"
          : d.summary) ||
        description;
      if (d.back || d.poster)
        image = "https://image.tmdb.org/t/p/w780" + (d.back || d.poster);
    } catch {}
  }
  let html = readFileSync("dist/index.html", "utf8");
  if (req.path === "/") {
    html = html.replace("<body>", '<body class="journal">');
    if (!Object.keys(req.query).length) {
      res.set("Link", "</api/spotlight>; rel=preload; as=fetch; crossorigin");
      // Reuse cached TMDB results. A slow upstream must not delay the app shell.
      const [cover] = await Promise.race([spotlight(), delay(60, [])]);
      if (cover?.back) {
        const file = escape(cover.back);
        const sizes = "(max-width: 720px) 92vw, 50vw";
        const cdn = "https://image.tmdb.org/t/p";
        const preload = `<link rel="preload" as="image" fetchpriority="high" imagesizes="${sizes}" imagesrcset="${cdn}/w780${file} 780w, ${cdn}/w1280${file} 1280w" />`;
        html = html.replace("</head>", () => preload + "</head>");
      }
    }
  }
  res
    .type("html")
    .send(
      html.replace(/__TITLE__|__DESCRIPTION__|__IMAGE__/g, (m) =>
        escape(
          { __TITLE__: title, __DESCRIPTION__: description, __IMAGE__: image }[
            m
          ],
        ),
      ),
    );
});
app.use((e, req, res, next) =>
  res.status(e.status || 502).json({
    error:
      e.status === 400 && !e.type
        ? e.message
        : e.status === 404
          ? "Page unavailable"
          : "Service unavailable. Please try again.",
  }),
);
export default app;
if (import.meta.main)
  app.listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1");
