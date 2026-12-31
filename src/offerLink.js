// Only called for a provider listed under the title's regional free offers.
export function offerLink(providerId, title, country) {
  const query = encodeURIComponent(title);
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
