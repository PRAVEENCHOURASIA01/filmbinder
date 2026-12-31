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
  free = "",
  page = "1",
}) {
  region(country);
  if (
    !["", "1"].includes(free) ||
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
  if (!q && !type && !genres.length && !year && !platform && !free) {
    const data = await request("trending/all/week", { page });
    return {
      more: +page < Math.min(500, data.total_pages),
      items: data.results
        .filter((d) => !d.adult && ["movie", "tv"].includes(d.media_type))
        .map((d) => card(d.media_type, d)),
    };
  }
  const batches = await Promise.all(
    (type && type !== "doc" ? [type] : ["movie", "tv"]).map(async (t) => {
      let params = { page };
      if (year)
        params[t === "movie" ? "primary_release_year" : "first_air_date_year"] =
          year;
      if (q) params.query = q;
      else {
        if (genres.length) params.with_genres = genres.join(",");
        if (platform || free) params.watch_region = region(country);
        if (platform) params.with_watch_providers = platform;
        if (free) params.with_watch_monetization_types = "free|ads";
      }
      const data = await request((q ? "search/" : "discover/") + t, params);
      let items = data.results.filter(
        (d) =>
          !d.adult && (!q || genres.every((g) => d.genre_ids?.includes(g))),
      );
      if (q && (platform || free)) {
        // TMDB search doesn't accept watch filters. Check the offer and price
        // on the same provider, keeping search relevance across parallel calls.
        const matched = new Set();
        for (let i = 0; i < items.length; i += 3) {
          await Promise.all(
            items.slice(i, i + 3).map(async (d) => {
              const w = await request(t + "/" + d.id + "/watch/providers");
              const offers = groups(w.results?.[region(country)]);
              if (
                offers.some(
                  (g) =>
                    (!free || g.label === "Free") &&
                    g.items.some(
                      (p) => !platform || p.provider_id === +platform,
                    ),
                )
              )
                matched.add(d.id);
            }),
          );
        }
        items = items.filter((d) => matched.has(d.id));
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
          keys
            .slice()
            .reverse()
            .flatMap((k) =>
              (w?.[k] || []).map((i) => [
                i.provider_id,
                { ...i, withAds: k === "ads" },
              ]),
            ),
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
  const regionalGroups = groups(watch);
  if (includeRating && regionalGroups.length)
    await resolveLinks(watch?.link, region(country), regionalGroups);
  const videos = (d.videos?.results || []).filter(
    (v) =>
      v.site === "YouTube" && v.type === "Trailer" && /^[\w-]{11}$/.test(v.key),
  );
  return {
    ...card(t, d),
    language: d.original_language,
    cast: d.credits?.cast?.slice(0, 8).map((x) => x.name),
    runtime: d.runtime,
    seasons: d.number_of_seasons,
    imdb,
    rating: Number(rating) || null,
    trailer: (videos.find((v) => v.official) || videos[0])?.key,
    groups: regionalGroups,
    link: watch?.link,
  };
}

// Editorial selection by TMDB ID. Resolve the actual artwork, credits and videos
// from the same cache as title pages. Skip missing titles independently.
const selection = {
  "movie-693134":
    "Watch the sand ripple before a worm surfaces. Denis Villeneuve makes the desert feel as deep as an ocean.",
  "tv-95396":
    "In this office, nobody takes work home. Even the memories stay behind when the elevator doors close.",
  "movie-579974":
    "Come for the rescue under a burning bridge. Stay for a dance-off that feels like a declaration of war.",
  "movie-157336":
    "Listen for the ticking on the water planet. Every second costs Cooper time with his daughter back home.",
  "movie-129":
    "A bathhouse for spirits, a girl who must remember her name, and a quiet train ride across the sea.",
};
export async function spotlight() {
  const resolved = await Promise.allSettled(
    Object.keys(selection).map((id) => detail(id, undefined, false)),
  );
  return resolved
    .filter((r) => r.status === "fulfilled" && r.value.back)
    .map(({ value }) => {
      const {
        id,
        title,
        genres,
        year,
        runtime,
        seasons,
        trailer,
        back,
        poster,
      } = value;
      return {
        id,
        title,
        genres,
        year,
        runtime,
        seasons,
        trailer,
        back,
        poster,
        note: selection[id],
      };
    });
}

// Match only the current region's JustWatch offers. Never forward an arbitrary URL.
export function titleLinks(html, country) {
  const links = new Map();
  for (const [, raw] of html.matchAll(
    /href="(https:\/\/click\.justwatch\.com\/a\?[^"]+)"/g,
  )) {
    try {
      const q = new URL(raw.replaceAll("&amp;", "&")).searchParams;
      if (q.get("uct_country")?.toUpperCase() !== country) continue;
      const target = new URL(q.get("r"));
      if (
        target.protocol !== "https:" ||
        target.username ||
        target.password ||
        target.port
      )
        continue;
      const { hostname, pathname: path } = target;
      const netflix =
        /^(www\.)?netflix\.com$/.test(hostname) &&
        /\/(title|watch)\/\d+/.test(path);
      const prime =
        /^((app|www)\.)?primevideo\.com$/.test(hostname) &&
        /\/detail(\/|$)/.test(path);
      const amazon =
        /^www\.amazon\.(com|co\.uk|de|in|co\.jp|ca|fr|it|es|com\.au)$/.test(
          hostname,
        ) && /\/(dp|gp\/video\/detail|gp\/product)\//.test(path);
      if (
        !hostname.includes(".") ||
        /^(?:[0-9.]+)$|(?:^|\.)(?:themoviedb\.org|tmdb\.org|justwatch\.com|localhost|local)$/i.test(
          hostname,
        )
      )
        continue;
      const data = JSON.parse(
        Buffer.from(q.get("cx"), "base64url").toString(),
      ).data;
      const ctx = data.find((x) => x.data?.providerId)?.data;
      if (!ctx) continue;
      const provider = ctx.providerId;
      const hosts = {
        8: ["netflix.com"],
        1796: ["netflix.com"],
        2: ["tv.apple.com", "itunes.apple.com"],
        350: ["tv.apple.com"],
        2336: ["hotstar.com", "jiohotstar.com"],
        232: ["zee5.com"],
        192: ["youtube.com", "youtu.be"],
      };
      if (
        hosts[provider] &&
        !hosts[provider].some(
          (h) => hostname === h || hostname.endsWith("." + h),
        )
      )
        continue;
      if ([8, 1796].includes(provider) && !netflix) continue;
      if ([9, 10, 119, 2100].includes(provider) && !prime && !amazon) continue;
      const label = {
        flatrate: "Subscription",
        rent: "Rent",
        buy: "Buy",
        ads: "Free",
        free: "Free",
      }[ctx.monetizationType];
      const key = label ? provider + ":" + label : provider;
      if (!links.has(key)) links.set(key, { url: target.href });
    } catch {
      continue;
    }
  }
  return links;
}
const destinations = new Map();
async function resolveLinks(link, country, offers) {
  if (!link?.startsWith("https://www.themoviedb.org/")) return;
  const key = country + link;
  let hit = destinations.get(key);
  if (!hit || hit.until < Date.now()) {
    const pending = fetch(link, {
      signal: AbortSignal.timeout(4000),
      redirect: "error",
    })
      .then(async (r) =>
        r.ok ? titleLinks(await r.text(), country) : new Map(),
      )
      .catch(() => new Map());
    if (destinations.size >= 500)
      destinations.delete(destinations.keys().next().value);
    hit = { pending, until: Date.now() + 900000 };
    destinations.set(key, hit);
  }
  const links = await hit.pending;
  if (!links.size) hit.until = Math.min(hit.until, Date.now() + 60000);
  for (const group of offers) {
    for (const p of group.items) {
      const match =
        links.get(p.provider_id + ":" + group.label) ||
        links.get(p.provider_id);
      if (match) p.direct = match.url;
    }
  }
}
