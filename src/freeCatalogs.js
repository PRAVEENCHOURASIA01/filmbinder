// Search destinations only. A matching catalog never implies a title is streaming.
// Keep these URLs on the providers' own domains. Test query keys in their web UIs.
export function freeCatalogs(title, country, providers = []) {
  const { id, language, groups } = title;
  const movie = id.startsWith("movie-");
  const available = new Set(providers.map(([key]) => key));
  const reported = new Set(
    groups.find((g) => g.label === "Free")?.items.map((p) => p.provider_id),
  );
  const query = encodeURIComponent(title.title);
  const sources = [];
  function add(provider, name, href, detail = "Search") {
    if (provider && !available.has(provider) && !reported.has(provider)) return;
    sources.push({ provider, name, href, detail });
  }
  add(538, "Plex", "https://watch.plex.tv/search?query=" + query);
  if (["US", "GB", "CA", "AU", "MX", "NZ"].includes(country))
    add(73, "Tubi", "https://tubitv.com/search/" + query);
  if (["US", "CA", "GB"].includes(country))
    add(
      300,
      "Pluto TV",
      "https://pluto.tv/" + country.toLowerCase() + "/search/?term=" + query,
    );
  if (["US", "CA", "AU"].includes(country))
    add(
      212,
      "Hoopla",
      "https://www.hoopladigital.com/search?q=" + query,
      "Library card",
    );
  if (country === "IN")
    add(
      null,
      "Amazon MX Player",
      "https://www.primevideo.com/collection/streamfree?tr=in",
      "Browse",
    );
  if (movie && (country === "IN" || language === "hi")) {
    add(
      null,
      "Shemaroo",
      "https://www.youtube.com/@shemaroo/search?query=" + query,
      "YouTube",
    );
    add(
      null,
      "Rajshri",
      "https://www.youtube.com/@rajshri/search?query=" + query,
      "YouTube",
    );
  }
  if (movie) {
    const safe = title.title.replace(/["\\]/g, " ");
    const archive =
      'collection:feature_films AND title:"' + safe + '" AND licenseurl:*';
    add(
      null,
      "Internet Archive",
      "https://archive.org/search?query=" + encodeURIComponent(archive),
      "Film archive",
    );
  }
  return sources;
}
