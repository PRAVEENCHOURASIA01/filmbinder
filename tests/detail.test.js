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
test("direct links require a matching region and an official title URL", async () => {
  const { titleLinks } = await import("../catalog.js");
  const cx = Buffer.from(
    JSON.stringify({ data: [{ data: { providerId: 8 } }] }),
  ).toString("base64url");
  const offer = (url) =>
    '<a href="https://click.justwatch.com/a?cx=' +
    cx +
    "&r=" +
    encodeURIComponent(url) +
    '&uct_country=in">';
  const dest = "https://www.netflix.com/title/70305903";
  assert.equal(titleLinks(offer(dest), "IN").get(8).url, dest);
  assert.equal(titleLinks(offer(dest), "US").size, 0);
  assert.equal(
    titleLinks(offer("https://netflix.com.example.com/title/12"), "IN").size,
    0,
  );
});
test("provider destinations stay scoped to offer type and country", async () => {
  const { titleLinks } = await import("../catalog.js");
  for (const [id, host] of [
    [2336, "www.hotstar.com"],
    [2, "tv.apple.com"],
    [232, "www.zee5.com"],
    [192, "www.youtube.com"],
    [999, "example.org"],
  ]) {
    const link = (type, url) => {
      const cx = Buffer.from(
        JSON.stringify({
          data: [{ data: { providerId: id, monetizationType: type } }],
        }),
      ).toString("base64url");
      return (
        '<a href="https://click.justwatch.com/a?cx=' +
        cx +
        "&r=" +
        encodeURIComponent(url) +
        '&uct_country=in">'
      );
    };
    const root = "https://" + host + "/";
    const html = link("rent", root + "rent") + link("buy", root + "buy");
    assert.equal(titleLinks(html, "IN").get(id + ":Rent").url, root + "rent");
    assert.equal(titleLinks(html, "IN").get(id + ":Buy").url, root + "buy");
    assert.equal(
      titleLinks(link("rent", "https://www.themoviedb.org/movie/1"), "IN").size,
      0,
    );
  }
});
