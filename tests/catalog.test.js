import test from "node:test";
import assert from "node:assert/strict";
import { browse, options } from "../catalog.js";
process.env.TMDB_KEY = "test";
let calls = [];
global.fetch = async (url) => {
  calls.push(url);
  return Response.json(
    url.pathname.endsWith("countries")
      ? [{ iso_3166_1: "IN" }]
      : {
          results: [{ id: 1, title: "Test", genre_ids: [99], provider_id: 2 }],
          total_pages: 2,
        },
  );
};
test("search both types, documentaries, caching and validation", async () => {
  const query = { q: "film", type: "doc", year: "2020" };
  assert.equal((await browse(query)).items.length, 2);
  await browse(query);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].searchParams.get("first_air_date_year"), "2020");
  await assert.rejects(browse({ country: "bad" }));
  await browse({ type: "movie", genre: "99", platform: "2" });
  assert.equal(calls.at(-1).searchParams.get("watch_region"), "IN");
  assert.equal((await options()).providers.length, 1);
});
