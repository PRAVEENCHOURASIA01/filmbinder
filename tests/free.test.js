import test from "node:test";
import assert from "node:assert/strict";
import { freeCatalogs } from "../src/freeCatalogs.js";
import { browse, detail, spotlight } from "../catalog.js";
process.env.TMDB_KEY = "test";
const calls = [];
const w = {
  IN: {
    free: [{ provider_id: 1 }],
    ads: [{ provider_id: 1 }, { provider_id: 2 }],
    rent: [{ provider_id: 3 }],
  },
};
global.fetch = async (url) => {
  calls.push(url);
  if (url.pathname.includes("discover")) return Response.json({ results: [] });
  if (url.pathname.includes("trending"))
    return Response.json({
      results: [
        { id: 5, media_type: "movie" },
        { id: 6, media_type: "person" },
        { id: 7, media_type: "tv", adult: true },
      ],
    });
  if (url.pathname.includes("search"))
    return Response.json({ results: [{ id: 5 }] });
  if (url.pathname.endsWith("providers")) return Response.json({ results: w });
  if (url.pathname.includes("/tv/")) return new Response(null, { status: 404 });
  return Response.json({
    id: +url.pathname.split("/").pop(),
    backdrop_path: "/img",
    "watch/providers": { results: w },
  });
};
test("regional free discovery and strict price/provider intersection", async () => {
  await browse({ free: "1", country: "US", platform: "73" });
  assert.equal(calls.length, 2);
  for (const u of calls) {
    assert.equal(
      u.searchParams.get("with_watch_monetization_types"),
      "free|ads",
    );
    assert.equal(u.searchParams.get("watch_region"), "US");
    assert.equal(u.searchParams.get("with_watch_providers"), "73");
  }
  await assert.rejects(browse({ free: "bad" }));
  for (const [platform, count] of [
    ["", 2],
    ["1", 2],
    ["2", 2],
    ["3", 0],
  ]) {
    assert.equal(
      (await browse({ q: "Title", platform, free: "1" })).items.length,
      count,
    );
  }
  assert.equal(
    (await browse({ q: "Title", country: "US", free: "1" })).items.length,
    0,
  );
  const [free] = (await detail("movie-5")).groups;
  assert.deepEqual(
    free.items.map((p) => [p.provider_id, p.withAds]),
    [
      [1, false],
      [2, true],
    ],
  );
});
test("service searches are region-aware, safely encoded, and separate from offers", () => {
  const movie = { title: 'A & B? #1 "special"', id: "movie-5", groups: [] };
  const providers = [[538], [73], [300], [212]];
  const us = freeCatalogs(movie, "US", providers);
  assert.equal(
    new URL(us.find((s) => s.provider === 538).href).searchParams.get("query"),
    movie.title,
  );
  assert.equal(
    new URL(us.find((s) => s.provider === 300).href).searchParams.get("term"),
    movie.title,
  );
  assert.ok(us.some((s) => s.name === "Tubi"));
  assert.ok(us.some((s) => s.name === "Internet Archive"));
  assert.equal(movie.groups.length, 0);
  assert.deepEqual(
    freeCatalogs({ ...movie, id: "tv-5" }, "IN", providers).map((s) => s.name),
    ["Plex", "Amazon MX Player"],
  );
  assert.ok(
    freeCatalogs(movie, "IN").some(
      (s) => new URL(s.href).hostname === "www.youtube.com",
    ),
  );
  assert.ok(!freeCatalogs(movie, "FR").some((s) => s.provider));
});
test("weekly feed excludes people and adult content, missing spotlights are skipped", async () => {
  assert.deepEqual(
    (await browse({})).items.map((x) => x.id),
    ["movie-5"],
  );
  const picks = await spotlight();
  assert.equal(picks.length, 4);
  assert.ok(picks.every((x) => x.back && x.note && !x.groups));
});
