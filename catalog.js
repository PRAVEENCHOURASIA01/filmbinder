const cache = new Map();
export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
async function request(path, params = {}, om = false) {
  const key = path + JSON.stringify(params);
  const hit = cache.get(key);
  if (hit?.expires > Date.now()) return hit.value;
  const secret = om ? process.env.OMDB_KEY : process.env.TMDB_KEY;
  if (!secret) fail(503, "Catalog access needs a server API key.");
  const url = new URL(
    om ? "https://www.omdbapi.com/" : "https://api.themoviedb.org/3/" + path,
  );
  url.search = new URLSearchParams({
    ...params,
    [om ? "apikey" : "api_key"]: secret,
  });
  const value = fetch(url, { signal: AbortSignal.timeout(8500) })
    .then((r) => {
      if (!r.ok) fail(r.status === 404 ? 404 : 502, "Catalog unavailable");
      return r.json();
    })
    .catch((e) => {
      cache.delete(key);
      throw e;
    });
  if (cache.size >= 1000) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expires: Date.now() + (om ? 86400000 : 900000) });
  return value;
}
export const valid = (id) =>
  typeof id === "string" && /^(movie|tv)-[1-9]\d{0,8}$/.test(id);
export function region(c = "IN") {
  return typeof c === "string" && /^[A-Z]{2}$/.test(c)
    ? c
    : fail(400, "Invalid country");
}
function card(t, d) {
  return {
    id: t + "-" + d.id,
    title: d.title || d.name,
    year: (d.release_date || d.first_air_date || "").slice(0, 4),
    poster: d.poster_path,
    back: d.backdrop_path,
    summary: d.overview,
    genres: d.genre_ids || d.genres?.map((g) => g.id) || [],
  };
}
export async function options(country) {
  const watch = await Promise.all(
    ["movie", "tv"].map((t) =>
      request("watch/providers/" + t, { watch_region: region(country) }),
    ),
  );
  return {
    countries: (await request("configuration/countries"))
      .map((c) => c.iso_3166_1)
      .sort(),
    providers: [
      ...new Map(
        watch.flatMap((w) =>
          w.results.map((p) => [p.provider_id, p.provider_name]),
        ),
      ),
    ],
  };
}
export async function browse({
  q = "",
  type = "",
  country,
  genre = "",
  year = "",
  platform = "",
  page = "1",
}) {
  region(country);
  if (
    !["", "movie", "tv", "doc"].includes(type) ||
    ![genre, year, platform, page].every(
      (x) => typeof x === "string" && /^\d{0,6}$/.test(x),
    ) ||
    +page < 1 ||
    +page > 500 ||
    typeof q !== "string" ||
    q.length > 100
  )
    fail(400, "Invalid filters");
  const genres = [
    ...new Set([type === "doc" ? 99 : 0, +genre].filter(Boolean)),
  ];
  const batches = await Promise.all(
    (type && type !== "doc" ? [type] : ["movie", "tv"]).map(async (t) => {
      let params = { page };
      if (year)
        params[t === "movie" ? "primary_release_year" : "first_air_date_year"] =
          year;
      if (q) params.query = q;
      else {
        if (genres.length) params.with_genres = genres.join(",");
        if (platform)
          Object.assign(params, {
            watch_region: country || "IN",
            with_watch_providers: platform,
          });
      }
      const data = await request((q ? "search/" : "discover/") + t, params);
      let items = data.results.filter(
        (d) =>
          !d.adult && (!q || genres.every((g) => d.genre_ids?.includes(g))),
      );
      if (q && platform) {
        const filtered = [];
        for (let i = 0; i < items.length; i += 4) {
          await Promise.all(
            items.slice(i, i + 4).map(async (d) => {
              const w = await request(t + "/" + d.id + "/watch/providers");
              if (
                groups(w.results?.[country || "IN"]).some((g) =>
                  g.items.some((p) => p.provider_id === +platform),
                )
              )
                filtered.push(d);
            }),
          );
        }
        items = filtered;
      }
      return {
        more: +page < Math.min(500, data.total_pages),
        items: items.map((d, i) => ({
          ...card(t, d),
          order: q ? i : -d.popularity,
        })),
      };
    }),
  );
  return {
    more: batches.some((b) => b.more),
    items: batches.flatMap((b) => b.items).sort((a, b) => a.order - b.order),
  };
}
function groups(w) {
  return Object.entries({
    Free: ["free", "ads"],
    Subscription: ["flatrate"],
    Rent: ["rent"],
    Buy: ["buy"],
  })
    .map(([label, keys]) => ({
      label,
      items: [
        ...new Map(
          keys.flatMap((k) => (w?.[k] || []).map((i) => [i.provider_id, i])),
        ).values(),
      ],
    }))
    .filter((g) => g.items.length);
}
export async function detail(id, country, includeRating = true) {
  if (!valid(id)) fail(400, "Invalid title");
  const [t, n] = id.split("-");
  const d = await request(t + "/" + n, {
    append_to_response: "credits,videos,external_ids,watch/providers",
  });
  if (d.adult) fail(404, "Title unavailable");
  const imdb = d.external_ids?.imdb_id || d.imdb_id;
  const rating =
    includeRating && imdb
      ? (await request("rating", { i: imdb }, true).catch(() => null))
          ?.imdbRating
      : null;
  const watch = d["watch/providers"]?.results?.[region(country)];
  const videos = (d.videos?.results || []).filter(
    (v) =>
      v.site === "YouTube" && v.type === "Trailer" && /^[\w-]{11}$/.test(v.key),
  );
  return {
    ...card(t, d),
    cast: d.credits?.cast?.slice(0, 8).map((x) => x.name),
    runtime: d.runtime,
    seasons: d.number_of_seasons,
    imdb,
    rating: Number(rating) || null,
    trailer: (videos.find((v) => v.official) || videos[0])?.key,
    groups: groups(watch),
    link: watch?.link,
  };
}
