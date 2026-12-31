import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  Bookmark,
  ThumbsUp,
  ThumbsDown,
  Plus,
  Check,
  Play,
  Share2,
  X,
  Film,
  LibraryBig,
  Globe2,
  ArrowLeft,
} from "lucide-react";
import { displayName as brand } from "../package.json";
import { parse, load, persist } from "./library";
import "@fontsource-variable/manrope";
import "./style.css";
const img = (p, w = 342) => "https://image.tmdb.org/t/p/w" + w + p;
const kind = (x) => (x.id.startsWith("tv") ? "TV show" : "Movie");
const genres = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science fiction",
  53: "Thriller",
  10752: "War",
  37: "Western",
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};
async function api(path, body, signal) {
  const r = await fetch("/api/" + path, {
    signal,
    ...(body
      ? {
          method: "POST",
          body: JSON.stringify(body),
          headers: { "Content-Type": "application/json" },
        }
      : {}),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
function useData(path, delay = 0) {
  const [state, set] = useState({});
  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    const timer = setTimeout(
      () =>
        api(path, null, ctrl.signal)
          .then((data) => set({ path, data }))
          .catch((e) => {
            if (!ctrl.signal.aborted) set({ path, error: e.message });
          }),
      delay,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [path]);
  return state.path === path ? state : {};
}
function Status({ error }) {
  return error ? (
    <section className="empty" role="alert">
      {error} <button onClick={() => location.reload()}>Retry</button>
    </section>
  ) : (
    <div role="status" className="loading">
      Loading titles…
    </div>
  );
}
function Dialog({ children, close, label }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog aria-label={label} ref={ref} onCancel={close}>
      <div className="row">
        <strong>{label}</strong>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
let bad = false;
function initial() {
  try {
    return load();
  } catch {
    bad = true;
    return { items: {}, lists: [] };
  }
}
function App() {
  const [lib, setLib] = useState(initial),
    [toast, say] = useState(null),
    [modal, show] = useState(null);
  const [country, change] = useState(() => {
    try {
      return localStorage.getItem("country") || "IN";
    } catch {
      return "IN";
    }
  });
  const [query, setQ] = useState(
    new URLSearchParams(location.search).get("q") || "",
  );
  const [, route, id] = location.pathname.split("/");
  const params = new URLSearchParams(location.search);
  const options = useData("options?country=" + country);
  const names = new Intl.DisplayNames("en", { type: "region" });
  const title = useData(
    route === "title" ? "title/" + id + "?country=" + country : null,
  );
  const shared = useData(route === "s" ? "share/" + id : null);
  const home = !route;
  const list = lib.lists.find((l) => l.id === id);
  const facet = params.get("tab") || "Saved";
  const page = Number(params.get("page")) || 1;
  useEffect(() => {
    const timer = setTimeout(() => say(null), 4800);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    document.title =
      (title.data?.title ||
        shared.data?.name ||
        list?.name ||
        { library: "My library", s: "Shared review" }[route] ||
        "Discover") +
      " · " +
      brand;
  }, [title.data, shared.data, list]);
  function update(data, msg, restore = false) {
    try {
      if (bad && !restore) throw Error();
      persist(data);
      bad = false;
      setLib(data);
      say({ msg, undo: restore ? null : lib });
    } catch {
      say({ msg: "Cannot save. Check browser storage or restore a backup." });
    }
  }
  function patch(x, values, msg) {
    const { id, title, year, poster, genres = [] } = x;
    update(
      {
        ...lib,
        items: {
          ...lib.items,
          [id]: {
            id,
            title,
            year,
            poster,
            genres,
            ...lib.items[id],
            ...values,
          },
        },
      },
      msg,
    );
  }
  function toggle(l, x) {
    const has = l.ids.includes(x.id);
    const { id, title, year, poster, genres = [] } = x;
    update(
      {
        items: {
          ...lib.items,
          [id]: lib.items[id] || { id, title, year, poster, genres },
        },
        lists: lib.lists.map((z) =>
          z === l
            ? {
                ...z,
                ids: has ? z.ids.filter((i) => i !== id) : [...z.ids, id],
              }
            : z,
        ),
      },
      has ? "Removed from list" : "Added to list",
    );
  }
  async function share(body) {
    try {
      const url =
        location.origin +
        (typeof body === "string"
          ? body
          : "/s/" + (await api("share", body)).id);
      show({ url });
    } catch (e) {
      say({ msg: e.message });
    }
  }
  function actions(x, full = false) {
    const item = lib.items[x.id] || {};
    return (
      <div className="actions">
        {[
          ["Like", ThumbsUp, 1],
          ["Dislike", ThumbsDown, -1],
          ["Save", Bookmark, 0],
        ].map(([label, Icon, v]) => {
          const active = v ? item.vote === v : !!item.saved;
          return (
            <button
              key={label}
              aria-label={label + " " + x.title}
              title={label}
              aria-pressed={active}
              onClick={() =>
                patch(
                  x,
                  v ? { vote: active ? 0 : v } : { saved: !active },
                  active
                    ? "Removed " + label.toLowerCase()
                    : label === "Save"
                      ? "Saved for later"
                      : label + "d",
                )
              }
            >
              <Icon fill={active ? "currentColor" : "none"} />
              {full && !v && (active ? "Saved" : "Save")}
            </button>
          );
        })}
      </div>
    );
  }
  function grid(items, empty = "No titles here yet.") {
    return items.length ? (
      <div className="grid">
        {items.map((x) => (
          <article key={x.id}>
            <a href={"/title/" + x.id}>
              <Poster x={x} />
              <strong>{x.title}</strong>
              <small>
                {kind(x)} · {x.year || "Year unknown"}
              </small>
            </a>
            {actions(x)}
            {route === "list" && (
              <button onClick={() => toggle(list, x)}>Remove</button>
            )}
          </article>
        ))}
      </div>
    ) : (
      <div className="empty">
        {empty} <a href="/">Explore titles</a>
      </div>
    );
  }
  function library() {
    const all = Object.values(lib.items).reverse();
    return (
      <>
        <div className="row">
          <h1>My library</h1>
          <button className="primary" onClick={() => show({ create: true })}>
            <Plus />
            New collection
          </button>
        </div>
        <div className="lists">
          {lib.lists.map((l) => (
            <a key={l.id} href={"/list/" + l.id}>
              <LibraryBig />
              {l.name}
              <small>{l.ids.length}</small>
            </a>
          ))}
        </div>
        <div className="tabs">
          {["Saved", "Watched", "Liked", "Disliked", "Reviewed"].map((t) => (
            <a
              key={t}
              aria-current={facet === t ? "page" : undefined}
              href={"?tab=" + t}
            >
              {t}
            </a>
          ))}
        </div>
        {grid(
          all.filter(
            (x) =>
              ({
                Saved: x.saved,
                Watched: x.watched,
                Liked: x.vote === 1,
                Disliked: x.vote === -1,
                Reviewed: x.review,
              })[facet],
          ),
        )}
        <section>
          <h2>Library backup</h2>
          <p>
            Your library lives in this browser. Export it before clearing
            storage or switching devices.
          </p>
          <div className="flow">
            <a
              className="btn"
              download={brand + ".json"}
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(lib))
              }
            >
              Export backup
            </a>
            <button onClick={() => document.querySelector("#restore").click()}>
              Restore backup
            </button>
            <input
              hidden
              id="restore"
              type="file"
              accept=".json"
              onChange={async (e) => {
                try {
                  const file = e.target.files[0];
                  e.target.value = "";
                  if (file.size > 5000000) throw Error();
                  const data = parse(await file.text());
                  if (confirm("Replace this library with your backup?"))
                    update(data, "Library restored", true);
                } catch {
                  say({ msg: "Invalid backup file." });
                }
              }}
            />
          </div>
        </section>
      </>
    );
  }
  function detail(x) {
    const item = lib.items[x.id] || {};
    return (
      <>
        <div
          className="cinema"
          style={{
            backgroundImage: x.back
              ? "url(" + img(x.back, innerWidth < 720 ? 780 : 1280) + ")"
              : "none",
          }}
        />
        <div className="detail">
          <Poster x={x} />
          <div>
            <div className="meta">
              {kind(x)} · {x.year}{" "}
              {x.runtime
                ? " · " + x.runtime + " min"
                : x.seasons
                  ? " · " + x.seasons + " seasons"
                  : ""}{" "}
              <b>IMDb {x.rating ? x.rating + "/10" : "unavailable"}</b>
            </div>
            <h1>{x.title}</h1>
            <small>
              {x.genres
                .map((g) => genres[g])
                .filter(Boolean)
                .join(" · ")}
            </small>
            <p>{x.summary || "Synopsis unavailable."}</p>
            <div className="flow">
              {x.trailer ? (
                <button
                  className="primary"
                  onClick={() => show({ trailer: x.trailer })}
                >
                  <Play fill="currentColor" />
                  Trailer
                </button>
              ) : (
                <small>Trailer unavailable</small>
              )}
              {actions(x, true)}
              <a className="btn jump" href="#watch">
                Where to watch ↓
              </a>
              <button onClick={() => share(location.pathname)}>
                <Share2 />
                Share
              </button>
            </div>
            <div className="flow">
              <button
                aria-pressed={!!item.watched}
                onClick={() =>
                  patch(
                    x,
                    { watched: !item.watched },
                    item.watched ? "Marked unwatched" : "Marked watched",
                  )
                }
              >
                <Check />
                Watched
              </button>
              <button onClick={() => show({ create: true, x })}>
                <Plus />
                Collection
              </button>
            </div>
          </div>
        </div>
        <div className="columns">
          <section>
            <h2 id="watch">Where to watch · {names.of(country)}</h2>
            {x.groups.length && x.link ? (
              <>
                {x.groups.map((g) => (
                  <div key={g.label}>
                    <h3 className={g.label === "Free" ? "accent" : ""}>
                      {g.label}
                    </h3>
                    <div className="flow">
                      {g.items.map((p) => (
                        <a
                          className="btn"
                          target="_blank"
                          rel="noreferrer"
                          key={p.provider_id}
                          href={x.link}
                          title="See regional offers on TMDB"
                        >
                          {p.logo_path && (
                            <img
                              width="24"
                              height="24"
                              alt=""
                              src={img(p.logo_path, 92)}
                            />
                          )}
                          {p.provider_name} ↗
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
                <small>
                  Links open the regional offer list on TMDB. Availability by
                  JustWatch.
                </small>
              </>
            ) : (
              <p>
                No viewing options listed for this country. Try another region.
              </p>
            )}
          </section>
          <section>
            <h2>Your review</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                patch(
                  x,
                  { review: e.target.review.value.trim() },
                  "Review updated",
                );
              }}
            >
              <textarea
                key={item.review || ""}
                name="review"
                aria-label="Your review"
                placeholder="What stayed with you?"
                maxLength={500}
                defaultValue={item.review}
              />
              <div className="flow">
                <button>Save review</button>
                {item.review && (
                  <button
                    type="button"
                    onClick={() => share({ ids: [x.id], review: item.review })}
                  >
                    Share saved review
                  </button>
                )}
              </div>
            </form>
            <h3>Cast</h3>
            <p>{x.cast?.join(", ") || "Cast unavailable"}</p>
          </section>
        </div>
      </>
    );
  }
  const close = () => show(null);
  function body() {
    if (home) return <Discover {...{ query, country, options, grid }} />;
    if (route === "library") return library();
    if (route === "title")
      return title.data ? detail(title.data) : <Status error={title.error} />;
    if (route === "list" && list)
      return (
        <>
          <p>My collection</p>
          <div className="row">
            <h1>{list.name}</h1>
            <button
              disabled={!list.ids.length}
              onClick={() => share({ ids: list.ids, name: list.name })}
            >
              <Share2 />
              Share collection
            </button>
          </div>
          {grid(
            list.ids.map((i) => lib.items[i]),
            "Open a title and choose + Collection to add it.",
          )}
        </>
      );
    if (route === "s")
      return shared.data ? (
        <Shared data={shared.data} grid={grid} page={page} />
      ) : (
        <Status error={shared.error} />
      );
    return (
      <div className="empty">
        Page unavailable. <a href="/">Back to Discover</a>
      </div>
    );
  }
  return (
    <>
      <header>
        <nav>
          <a className="brand" href="/">
            <img src="/logo.svg" alt="" width="34" height="34" />
            {brand}
          </a>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              location.href = "/?q=" + encodeURIComponent(query.trim());
            }}
          >
            <Search />
            <input
              type="search"
              onKeyDown={(e) => {
                if (!home && e.key === "Escape") setQ("");
              }}
              maxLength={100}
              aria-label="Search titles"
              placeholder="Search movies & shows"
              value={query}
              onChange={(e) => {
                const q = e.target.value;
                setQ(q);
                if (home) {
                  params.delete("page");
                  q ? params.set("q", q) : params.delete("q");
                  history.replaceState(null, "", "/?" + params);
                }
              }}
            />
            {!home && query.trim() && <Suggestions query={query} />}
          </form>
          <label className="region">
            <Globe2 />
            {country}
            <select
              aria-label="Watch country"
              value={country}
              onChange={(e) => {
                try {
                  localStorage.setItem("country", e.target.value);
                } catch {}
                change(e.target.value);
                if (home) {
                  params.delete("platform");
                  params.delete("page");
                  history.replaceState(null, "", "/?" + params);
                }
              }}
            >
              {(
                options.data?.countries || [
                  ...new Set([country, "IN", "US", "GB", "AU", "CA"]),
                ]
              ).map((c) => (
                <option key={c} value={c}>
                  {names.of(c)}
                </option>
              ))}
            </select>
          </label>
          <a className="lib" aria-label="My library" href="/library">
            <LibraryBig />
            <span>My library</span>
          </a>
        </nav>
      </header>
      <main>
        {!home && (
          <button
            className="back"
            onClick={() =>
              document.referrer.startsWith(location.origin + "/")
                ? history.back()
                : location.assign("/")
            }
          >
            <ArrowLeft />
            Back
          </button>
        )}
        {body()}
      </main>
      <footer>
        <strong>{brand} · Your movies. Your shows. One place.</strong>
        <details>
          <summary>Credits</summary>
          <img src="/tmdb.svg" width="90" alt="TMDB" />
          <p>
            This product uses the TMDB API but is not endorsed or certified by
            TMDB. Streaming data by{" "}
            <a href="https://www.justwatch.com/">JustWatch</a>. IMDb ratings via{" "}
            <a href="https://www.omdbapi.com/">OMDb</a> (
            <a href="https://creativecommons.org/licenses/by-nc/4.0/">
              CC BY-NC 4.0
            </a>
            ).
          </p>
        </details>
      </footer>
      {toast && (
        <aside role="status">
          {toast.msg}
          {toast.undo && (
            <button onClick={() => update(toast.undo, "Undone", true)}>
              Undo
            </button>
          )}
        </aside>
      )}
      {modal && (
        <Dialog
          label={
            modal.url
              ? "Anyone with this link can view"
              : modal.trailer
                ? "Trailer"
                : "Collections"
          }
          close={close}
        >
          {modal.url ? (
            <>
              <input
                readOnly
                aria-label="Public link"
                value={modal.url}
                onFocus={(e) => e.target.select()}
              />
              <button
                onClick={async (e) => {
                  try {
                    const b = e.currentTarget;
                    await navigator.clipboard.writeText(modal.url);
                    b.textContent = "Copied";
                  } catch {
                    document.querySelector("dialog input").select();
                  }
                }}
              >
                Copy link
              </button>
            </>
          ) : modal.trailer ? (
            <iframe
              title="Trailer"
              allowFullScreen
              allow="autoplay; encrypted-media"
              src={
                "https://www.youtube-nocookie.com/embed/" +
                modal.trailer +
                "?autoplay=1"
              }
            />
          ) : (
            <>
              {modal.x &&
                lib.lists.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => {
                      toggle(l, modal.x);
                      close();
                    }}
                  >
                    {l.ids.includes(modal.x.id) ? <Check /> : <Plus />}
                    {l.name}
                  </button>
                ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = e.target.list.value.trim();
                  if (!name) return;
                  const x = modal.x;
                  const items = { ...lib.items };
                  if (x && !items[x.id])
                    items[x.id] = {
                      id: x.id,
                      title: x.title,
                      year: x.year,
                      poster: x.poster,
                      genres: x.genres,
                    };
                  update(
                    {
                      items,
                      lists: [
                        ...lib.lists,
                        { id: crypto.randomUUID(), name, ids: x ? [x.id] : [] },
                      ],
                    },
                    "Collection created",
                  );
                  close();
                }}
              >
                <input
                  name="list"
                  required
                  maxLength={60}
                  aria-label="Collection name"
                  placeholder="Collection name"
                />
                <button className="primary">Create collection</button>
              </form>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
function Poster({ x }) {
  const [failed, set] = useState(false);
  return x.poster && !failed ? (
    <img
      onError={() => set(true)}
      className="poster"
      loading="lazy"
      alt=""
      src={img(x.poster)}
    />
  ) : (
    <div className="poster">
      <Film />
    </div>
  );
}
function Suggestions({ query }) {
  const { data, error } = useData("search?q=" + encodeURIComponent(query), 300);
  return (
    <div className="suggest">
      {data
        ? data.items.length
          ? data.items.slice(0, 5).map((x) => (
              <a href={"/title/" + x.id} key={x.id}>
                {x.title} · {x.year}
              </a>
            ))
          : "No matches"
        : error || "Searching…"}
    </div>
  );
}
function Shared({ data, grid, page }) {
  const ids = data.ids.slice((page - 1) * 10, page * 10);
  const cards = useData("cards?ids=" + ids.join(","));
  const first = cards.data?.[0];
  return (
    <>
      <div
        className="hero shared"
        style={{
          backgroundImage: first?.poster
            ? "url(" + img(first.poster, 780) + ")"
            : "none",
        }}
      >
        <div>
          <small>
            {data.review
              ? "Shared review"
              : "Shared collection · " +
                data.ids.length +
                (data.ids.length === 1 ? " title" : " titles")}
          </small>
          <h1>{data.name || first?.title}</h1>
          {data.review && <blockquote>{data.review}</blockquote>}
        </div>
      </div>
      {cards.data ? grid(cards.data) : <Status error={cards.error} />}
      <Pages page={page} more={page * 10 < data.ids.length} />
    </>
  );
}
function Pages({ page, more }) {
  const link = (n) => {
    const p = new URLSearchParams(location.search);
    p.set("page", n);
    return "?" + p;
  };
  return (
    <div className="flow pages">
      {page > 1 && (
        <a className="btn" href={link(page - 1)}>
          Previous
        </a>
      )}
      {more && (
        <a className="btn" href={link(page + 1)}>
          Next page
        </a>
      )}
    </div>
  );
}
function Discover({ query, country, options, grid }) {
  const p = new URLSearchParams(location.search);
  const page = Number(p.get("page")) || 1;
  p.set("country", country);
  const { data, error } = useData("search?" + p, query ? 300 : 0);
  const x = data?.items.find((x) => x.back);
  function set(k, v) {
    p.delete("page");
    p.delete("country");
    v ? p.set(k, v) : p.delete(k);
    location.href = "/?" + p;
  }
  function select(key, label, arr) {
    return (
      <select
        aria-label={label}
        value={p.get(key) || ""}
        onChange={(e) => set(key, e.target.value)}
      >
        <option value="">{label}</option>
        {arr.map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    );
  }
  const plain =
    page === 1 &&
    !query &&
    !["genre", "platform", "type", "year"].some((k) => p.get(k));
  useEffect(() => {
    if (data && history.state?.y) {
      scrollTo(0, history.state.y);
      history.replaceState(null, "");
    }
  }, [data]);
  useEffect(() => {
    const save = () => history.replaceState({ y: scrollY }, "");
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, []);
  return (
    <>
      {options.error && (
        <p role="alert">
          Country and platform filters are temporarily unavailable.
        </p>
      )}
      {plain && x && (
        <div
          className="hero"
          style={{
            backgroundImage:
              "url(" + img(x.back, innerWidth < 720 ? 780 : 1280) + ")",
          }}
        >
          <div>
            <small>
              Spotlight &nbsp; / &nbsp; {kind(x)} · {x.year}
            </small>
            <h1>{x.title}</h1>
            <p>{x.summary}</p>
            <a className="btn primary" href={"/title/" + x.id}>
              View title ↗
            </a>
          </div>
        </div>
      )}
      <div className="row">
        <h2>{query ? "Search results" : plain ? "Popular now" : "Discover"}</h2>
        {!plain && <a href="/">Clear filters</a>}
      </div>
      <div className="filters">
        {select("type", "All types", [
          ["movie", "Movies"],
          ["tv", "TV shows"],
          ["doc", "Documentaries"],
        ])}
        {select("genre", "All genres", Object.entries(genres))}
        {select(
          "year",
          "Any year",
          Array.from({ length: 140 }, (_, i) => {
            const y = new Date().getFullYear() + 1 - i;
            return [y, y];
          }),
        )}
        {select("platform", "All platforms", options.data?.providers || [])}
      </div>
      {data ? (
        <>
          {grid(
            data.items,
            data.more
              ? "No matches on this page. Try the next page."
              : "No matches. Try fewer filters.",
          )}
          <Pages page={page} more={data.more} />
        </>
      ) : (
        <Status error={error} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
