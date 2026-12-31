import React from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Search,
  Ticket,
  Youtube,
  Landmark,
  Play,
  Globe2,
} from "lucide-react";
import { freeCatalogs } from "./freeCatalogs";

function SourceIcon({ source }) {
  const Icon =
    source.detail === "YouTube"
      ? Youtube
      : source.detail === "Film archive" || source.detail === "Library card"
        ? Landmark
        : source.detail === "Browse"
          ? Play
          : Search;
  return <Icon aria-hidden="true" />;
}

export default function WatchOptions({ title, country, providers, region }) {
  const sources = freeCatalogs(title, country, providers);
  const free = title.groups.find((g) => g.label === "Free");
  const paid = title.groups.filter((g) => g !== free);
  const other = sources.filter(
    (s) =>
      !free?.items.some(
        (p) => p.provider_id === s.provider && s.detail === "Search",
      ),
  );
  function offer(p, isFree) {
    const source =
      isFree &&
      sources.find(
        (s) => s.provider === p.provider_id && s.detail === "Search",
      );
    const href = source?.href || title.link;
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
          source ? "Search " + p.provider_name : "See regional offers on TMDB"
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
      {other.length > 0 && (
        <details key={country} className="catalogs" open={!title.groups.length}>
          <summary>
            <Search />
            {free ? "Check other free catalogs" : "Check free catalogs"}
            <ChevronDown />
          </summary>
          <p>
            These services offer free viewing. Availability of this title is
            unconfirmed.
          </p>
          <div className="catalogLinks">
            {other.map((s) => (
              <a key={s.name} href={s.href} target="_blank" rel="noreferrer">
                <SourceIcon source={s} />
                <span>
                  {s.name}
                  <small>{s.detail}</small>
                </span>
                <ArrowUpRight />
              </a>
            ))}
          </div>
        </details>
      )}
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
