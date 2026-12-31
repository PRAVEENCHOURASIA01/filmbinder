import test from "node:test";
import assert from "node:assert/strict";
import { detail, browse } from "../catalog.js";
process.env.TMDB_KEY = process.env.OMDB_KEY = "test";
const results = {
  IN: {
    ads: [{ provider_id: 9 }],
    free: [{ provider_id: 9 }],
    rent: [{}],
    flatrate: [{}],
    buy: [{}],
  },
};
global.fetch = async (u) =>
  Response.json(
    u.pathname.endsWith("/providers")
      ? { results }
      : u.pathname.includes("search")
        ? { results: [{ id: 1 }] }
        : {
            imdb_id: "tt123",
            imdbRating: "8.4",
            videos: {
              results: [
                { site: "YouTube", key: "12345678901", type: "Trailer" },
              ],
            },
            "watch/providers": { results },
          },
  );
test("IMDb, trailers, country offers and platform filtering", async () => {
  const d = await detail("tv-1");
  assert.equal(d.groups.length, 4);
  assert.equal(d.groups[0].items.length, 1);
  assert.equal(d.rating, 8.4);
  assert.ok(d.trailer);
  assert.equal((await detail("tv-1", "GB")).groups.length, 0);
  assert.equal((await browse({ q: "a", platform: "9" })).items.length, 2);
  await assert.rejects(detail("bad"));
  global.fetch = async () => Response.json({});
  assert.equal((await detail("movie-2")).rating, null);
});
