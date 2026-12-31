// Service search when no regional title link was supplied.
export function offerLink(providerId, title, country, name = "") {
  const query = encodeURIComponent(title);
  if (/^Netflix( |$)/.test(name))
    return "https://www.netflix.com/search?q=" + query;
  if (/^(Amazon Prime Video|Amazon Video|Prime Video)( |$)/.test(name))
    return "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=" + query;
  if ([2, 350].includes(providerId))
    return (
      "https://tv.apple.com/" + country.toLowerCase() + "/search?term=" + query
    );
  if ([2336, 122].includes(providerId))
    return (
      "https://www.hotstar.com/" + country.toLowerCase() + "/search?q=" + query
    );
  if (providerId === 232) return "https://www.zee5.com/search?q=" + query;
  if ([192, 235].includes(providerId))
    return "https://www.youtube.com/results?search_query=" + query;
  if (providerId === 337) return "https://www.disneyplus.com/search/" + query;
  if (providerId === 531)
    return "https://www.paramountplus.com/search/?q=" + query;
  if (providerId === 283)
    return "https://www.crunchyroll.com/search?q=" + query;
  if (providerId === 538) return "https://watch.plex.tv/search?query=" + query;
  if (
    providerId === 73 &&
    ["US", "GB", "CA", "AU", "MX", "NZ"].includes(country)
  )
    return "https://tubitv.com/search/" + query;
  if (providerId === 300 && ["US", "CA", "GB"].includes(country))
    return (
      "https://pluto.tv/" + country.toLowerCase() + "/search/?term=" + query
    );
  return null;
}
