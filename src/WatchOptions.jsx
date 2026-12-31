import React from "react";
import { ArrowUpRight, Ticket, Play, Globe2 } from "lucide-react";
import { offerLink } from "./offerLink";

export default function WatchOptions({ title, country, region }) {
  const free = title.groups.find((g) => g.label === "Free");
  const paid = title.groups.filter((g) => g !== free);
  function offer(p, isFree) {
    const source = isFree
      ? offerLink(p.provider_id, title.title, country)
      : null;
    const query = encodeURIComponent(title.title);
    const fallback = /^Netflix( |$)/.test(p.provider_name)
      ? "https://www.netflix.com/search?q=" + query
      : /^(Amazon Prime Video|Amazon Video|Prime Video)( |$)/.test(
            p.provider_name,
          )
        ? "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=" + query
        : null;
    const href = p.direct || fallback || source || title.link;
    const contents = (
      <>
        {p.logo_path ? (
          <img
            width="26"
            height="26"
            loading="lazy"
            alt=""
            src={"https://image.tmdb.org/t/p/w92" + p.logo_path}
          />
        ) : (
          <Play aria-hidden="true" />
        )}
        <span>
          {p.provider_name}
          {fallback && !p.direct && <small>Search platform</small>}
          {isFree && p.withAds && <small>With ads</small>}
        </span>
        {href && <ArrowUpRight aria-hidden="true" />}
      </>
    );
    return href ? (
      <a
        key={p.provider_id}
        className="offer"
        href={href}
        target="_blank"
        rel="noreferrer"
        title={
          p.direct
            ? "Open " + title.title + " on " + p.provider_name
            : source || fallback
              ? "Search " + p.provider_name
              : "See regional offers on TMDB"
        }
      >
        {contents}
      </a>
    ) : (
      <span key={p.provider_id} className="offer">
        {contents}
      </span>
    );
  }
  return (
    <section className="watch" aria-labelledby="watch">
      <div className="watchHeading">
        <h2 id="watch">Where to watch</h2>
        <span>
          <Globe2 />
          {region}
        </span>
      </div>
      {!title.groups.length && (
        <p>
          No viewing options listed for {region}. Try another country using the
          menu above.
        </p>
      )}
      {free && (
        <div className="freeOffers">
          <h3>
            <Ticket />
            Free to watch
          </h3>
          <div className="offers">{free.items.map((p) => offer(p, true))}</div>
        </div>
      )}
      <a
        className="fmhy"
        href="https://fmhy.net/video"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span className="directoryIcon">
          <Globe2 />
        </span>
        <span>
          FMHY video directory
          <small>
            fmhy.net/video · Check rights and availability on each site
          </small>
        </span>
        <ArrowUpRight />
      </a>
      {paid.map((g) => (
        <div key={g.label} className="paid">
          <h3>{g.label}</h3>
          <div className="offers">{g.items.map((p) => offer(p, false))}</div>
        </div>
      ))}
      {!!title.groups.length && (
        <small className="attribution">
          Availability by{" "}
          <a href="https://www.justwatch.com/" target="_blank" rel="noreferrer">
            JustWatch
          </a>
          . Offers open on the service or TMDB.
        </small>
      )}
    </section>
  );
}
