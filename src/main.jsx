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
  Sun,
  Moon,
  ArrowLeft,
  Compass,
  ArrowRight,
  ChevronRight,
  ChevronDown,
  Star,
  SlidersHorizontal,
  Ticket,
  ArrowDown,
  ArrowUpRight,
} from "lucide-react";
import { displayName as brand } from "../package.json";
import { parse, load, persist } from "./library";
import "@fontsource-variable/manrope";
import "@fontsource-variable/fraunces/standard.css";
import "@fontsource-variable/fraunces/standard-italic.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import WatchOptions from "./WatchOptions";
import "./style.css";
import "./journal.css";
import "./pages.css";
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
        <ThemeSwitch />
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
function ThemeSwitch() {
  const root = document.documentElement;
  const [dark, setDark] = useState(root.dataset.theme === "dark");
  function apply(enabled) {
    root.dataset.theme = enabled ? "dark" : "light";
    setDark(enabled);
  }
  useEffect(() => {
    function sync() {
      try {
        apply(localStorage.getItem("filmbinder-theme") === "dark");
      } catch {}
    }
    window.addEventListener("themechange", sync);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("themechange", sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  const action = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      className="themeSwitch"
      title={action}
      aria-label={action}
      onClick={() => {
        apply(!dark);
        try {
          localStorage.setItem("filmbinder-theme", root.dataset.theme);
          window.dispatchEvent(new Event("themechange"));
        } catch {}
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
function App() {
  const [, refresh] = React.useReducer((i) => i + 1, 0);
  const searchInput = useRef();
  useEffect(() => {
    const jump = (e) => {
      if (
        e.key !== "/" ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.target.closest("input,textarea,select,dialog,[contenteditable]")
      )
        return;
      e.preventDefault();
      searchInput.current.focus();
    };
    window.addEventListener("keydown", jump);
    return () => window.removeEventListener("keydown", jump);
  }, []);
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

  const activeCountry = options.data?.countries || [
    ...new Set([country, "IN", "US", "GB", "AU", "CA"]),
  ];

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
  function actions(x, mode = "votes") {
    const item = lib.items[x.id] || {};
    return (
      <div className="actions">
        {[
          ["Like", ThumbsUp, 1],
          ["Dislike", ThumbsDown, -1],
          ["Save", Bookmark, 0],
        ]
          .filter(([, , v]) => mode === "all" || (mode === "votes" ? !!v : !v))
          .map(([label, Icon, v]) => {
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
                {mode === "all" && !v && (active ? "Saved" : "Save")}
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
            </a>
            <div className="cardBookmark">{actions(x, "bookmark")}</div>
            <div className="cardMeta">
              <small>
                {x.year && <>{x.year} · </>}
                {kind(x)}
              </small>
              {actions(x)}
            </div>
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
        <div className="row subheader">
          <h1>
            My <em>library</em>
          </h1>
          <button className="primary" onClick={() => show({ create: true })}>
            <Plus />
            New collection
          </button>
        </div>
        <div className="lists">
          {lib.lists.map((l) => (
            <a key={l.id} href={"/list/" + l.id}>
              <div className="covers">
                {l.ids.length ? (
                  l.ids
                    .slice(0, 3)
                    .reverse()
                    .map((i) => <Poster key={i} x={lib.items[i]} />)
                ) : (
                  <LibraryBig />
                )}
              </div>
              <span>
                {l.name}
                <small>
                  {l.ids.length} {l.ids.length === 1 ? "title" : "titles"}
                </small>
              </span>
              <ChevronRight />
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
        <section className="backup">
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
        <div className="detail">
          <div className="still mounted">
            <Poster x={x} />
          </div>
          <div className="filmHeader">
            <div className="meta">
              <span>
                <PressMark />
                {kind(x)}
              </span>
              <span className="rating">
                <b>IMDb</b>
                {x.rating ? (
                  <>
                    <Star fill="currentColor" />
                    {x.rating}
                    <small>/10</small>
                  </>
                ) : (
                  "unavailable"
                )}
              </span>
            </div>
            <h1>
              <FeatureTitle title={x.title} />
            </h1>
            <Facts x={x} />
          </div>
          <div className="filmBody">
            <p>{x.summary || "Synopsis unavailable."}</p>
            <div className="flow mainControls">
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
              {actions(x, "all")}
              <a className="btn jump" href="#watch">
                Where to watch
                <ArrowDown />
              </a>
            </div>
            <div className="flow subControls">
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
              <button onClick={() => share(location.pathname)}>
                <Share2 />
                Share
              </button>
            </div>
          </div>
        </div>
        <div className="columns">
          <WatchOptions
            title={x}
            country={country}
            region={names.of(country)}
            providers={options.data?.providers}
          />
          <section className="review">
            <h2>
              Your <em>review</em>
            </h2>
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
    if (home)
      return (
        <Discover
          {...{
            query,
            country,
            options,
            grid,
            show,
            save: patch,
            lib,
            refresh,
          }}
        />
      );
    if (route === "library") return library();
    if (route === "title")
      return title.data ? detail(title.data) : <Status error={title.error} />;
    if (route === "list" && list)
      return (
        <>
          <div className="overline">
            <PressMark />
            My collection · {list.ids.length}{" "}
            {list.ids.length === 1 ? "title" : "titles"}
          </div>
          <div className="row subheader">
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
          <div className="navLinks">
            <a href="/" aria-current={home ? "page" : undefined}>
              <Compass />
              Discover
            </a>
            <a
              className="lib"
              aria-label="My library"
              aria-current={
                ["library", "list"].includes(route) ? "page" : undefined
              }
              href="/library"
            >
              <LibraryBig />
              <span>My library</span>
            </a>
          </div>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (home) {
                searchInput.current.blur();
                scrollTo(0, 0);
              } else location.href = "/?q=" + encodeURIComponent(query.trim());
            }}
          >
            <Search />
            <input
              type="search"
              ref={searchInput}
              onKeyDown={(e) => {
                if (!home && e.key === "Escape") setQ("");
              }}
              maxLength={100}
              aria-label="Search titles"
              placeholder="Search movies & TV shows"
              value={query}
              onChange={(e) => {
                const q = e.target.value;
                setQ(q);
                if (home) {
                  window.scrollTo(0, 0);
                  params.delete("page");
                  q ? params.set("q", q) : params.delete("q");
                  history.replaceState(null, "", "/?" + params);
                }
              }}
            />
            {!query && <kbd aria-hidden="true">/</kbd>}
            {!home && query.trim() && <Suggestions query={query} />}
          </form>
          <label className="region">
            <Globe2 />
            {country}
            <ChevronDown />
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
              {[...activeCountry]
                .sort((a, b) => names.of(a).localeCompare(names.of(b)))
                .map((c) => (
                  <option key={c} value={c}>
                    {names.of(c)}
                  </option>
                ))}
            </select>
          </label>
          <ThemeSwitch />
        </nav>
      </header>
      <main className={home ? "home" : "inner"}>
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
      width={342}
      height={513}
      className="poster"
      loading="lazy"
      fetchpriority="low"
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
                <Poster x={x} />
                <span>
                  {x.title}
                  <small>
                    {kind(x)} · {x.year}
                  </small>
                </span>
                <ArrowUpRight />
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
      <div className="hero shared">
        <div>
          <div className="overline">
            <PressMark />
            {data.review
              ? "Shared review"
              : "Shared collection · " +
                data.ids.length +
                (data.ids.length === 1 ? " title" : " titles")}
          </div>
          <h1>{data.name || first?.title}</h1>
          {data.review && <blockquote>{data.review}</blockquote>}
        </div>
        {first?.back && (
          <a
            href={"/title/" + first.id}
            className="still"
            aria-label={"Open " + first.title}
          >
            <img alt="" src={img(first.back, 780)} className="scene" />
          </a>
        )}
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
function PressMark() {
  return (
    <svg
      className="pressMark"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d="M18 1v18"
          transform={"rotate(" + i * 30 + " 18 18)"}
          stroke="currentColor"
          strokeWidth="4.5"
        />
      ))}
    </svg>
  );
}
function FeatureTitle({ title }) {
  const split = title.includes(": ")
    ? title.indexOf(": ")
    : title.lastIndexOf(" ");
  const first = title.slice(0, split),
    second = title.slice(split + 1).trim();
  return (
    <>
      {split === -1 ? title : first}
      {split !== -1 && (
        <>
          {title[split] === ":" ? ": " : " "}
          <em>
            {second}
            <svg
              viewBox="0 0 340 22"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M5 15C73 0 217-5 329 11l7 3C219 6 117 7 14 21z"
              />
              <path
                fill="none"
                stroke="currentColor"
                d="M6 13Q139-8 338 14M17 20Q189 0 291 13"
              />
            </svg>
          </em>
        </>
      )}
    </>
  );
}
function FeatureReel({ picks, index, setIndex, move }) {
  const x = picks[index] || picks[0];
  return (
    <div className="print">
      <a
        className="still"
        href={"/title/" + x.id}
        aria-label={"Open " + x.title}
      >
        <img
          key={x.back}
          className="scene"
          alt=""
          width="1280"
          height="720"
          src={img(x.back, 1280)}
          srcSet={img(x.back, 780) + " 780w, " + img(x.back, 1280) + " 1280w"}
          sizes="(max-width: 720px) 92vw, 50vw"
          fetchpriority="high"
        />
      </a>
      {picks.length > 1 && (
        <>
          <div className="frameNav">
            <button aria-label="Previous feature" onClick={() => move(-1)}>
              <ArrowLeft />
            </button>
            <span>
              {String(index + 1).padStart(2, "0")} <i>/</i>{" "}
              {String(picks.length).padStart(2, "0")}
            </span>
            <button aria-label="Next feature" onClick={() => move(1)}>
              <ArrowRight />
            </button>
          </div>
          <div className="reel">
            <div>
              {picks.map((pick, i) => (
                <button
                  key={pick.id}
                  title={pick.title}
                  aria-label={"Show " + pick.title}
                  aria-pressed={i === index}
                  onClick={() => setIndex(i)}
                >
                  <img
                    alt=""
                    width="110"
                    height="65"
                    src={img(pick.back, 300)}
                    loading="lazy"
                    fetchpriority="low"
                  />
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
function Spotlight({ picks, show, save, lib }) {
  const [index, setIndex] = useState(0);
  const touch = useRef(null);
  const x = picks[index] || picks[0];
  const saved = !!lib.items[x.id]?.saved;
  const move = (delta) =>
    setIndex((index + delta + picks.length) % picks.length);
  return (
    <section
      onTouchStart={(e) => {
        const t = e.touches[0];
        touch.current = e.touches.length === 1 ? [t.clientX, t.clientY] : null;
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const [x, y] = touch.current;
        touch.current = null;
        const t = e.changedTouches[0],
          dx = t.clientX - x;
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(t.clientY - y))
          move(dx < 0 ? 1 : -1);
      }}
      className="hero spotlight"
      aria-label={brand + " spotlight"}
      aria-roledescription="carousel"
    >
      <FeatureReel {...{ picks, index, setIndex, move }} />
      <div className="spotContent" aria-live="polite" aria-atomic="true">
        <div className="overline">
          <PressMark /> Editor’s pick
        </div>
        <h1 className={x.title.length > 16 ? "longTitle" : ""}>
          <a href={"/title/" + x.id}>
            <FeatureTitle title={x.title} />
          </a>
        </h1>
        <Facts x={x} />
        <p>{x.note}</p>
        <div className="heroActions">
          {x.trailer && (
            <button
              className="primary"
              onClick={() => show({ trailer: x.trailer })}
            >
              <Play fill="currentColor" />
              Play trailer
            </button>
          )}

          <button
            className="glass favorite"
            aria-label={"Save " + x.title + " from spotlight"}
            title={saved ? "Remove from saved" : "Save for later"}
            aria-pressed={saved}
            onClick={() =>
              save(
                x,
                { saved: !saved },
                saved ? "Removed from saved" : "Saved for later",
              )
            }
          >
            <Bookmark fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : "Save"}
          </button>
          <a className="readLink" href={"/title/" + x.id}>
            Details <ArrowUpRight />
          </a>
        </div>
      </div>
    </section>
  );
}

function duration(x) {
  if (x.runtime)
    return [
      x.runtime >= 60 ? Math.floor(x.runtime / 60) + "h" : "",
      x.runtime % 60 ? (x.runtime % 60) + "m" : "",
    ]
      .filter(Boolean)
      .join(" ");
  if (x.seasons) return x.seasons + (x.seasons === 1 ? " season" : " seasons");
  return kind(x);
}
function Facts({ x }) {
  const parts = [
    x.year,
    duration(x),
    ...x.genres.slice(0, 2).map((g) => (g === 878 ? "Sci-Fi" : genres[g])),
  ].filter(Boolean);
  return (
    <div className="facts">
      {parts.map((part, i) => (
        <span key={i}>{part}</span>
      ))}
    </div>
  );
}

const initialPicks = JSON.parse(
  document.getElementById("picks")?.textContent || "null",
);
function Discover({ query, country, options, grid, show, save, lib, refresh }) {
  const p = new URLSearchParams(location.search);
  const page = Number(p.get("page")) || 1;
  const selected = p.get("type") || "";
  const free = p.get("free") === "1";
  const count = ["platform", "year", "genre"].filter((k) => p.get(k)).length;
  const plain = !query && !count && !selected && !free;
  const [expanded, setExpanded] = useState(!!count);
  const featured = plain && page === 1;
  const spot = useData(featured && !initialPicks ? "spotlight" : null);
  const picks = initialPicks || spot.data;
  p.set("country", country);
  const { data, error } = useData("search?" + p, query ? 350 : 0);
  function set(k, v) {
    p.delete("page");
    p.delete("country");
    v ? p.set(k, v) : p.delete(k);
    history.replaceState(null, "", "/?" + p);
    refresh();
    window.scrollTo(0, 0);
  }
  function select(key, label, arr) {
    return (
      <label className="filterSelect">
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
        <ChevronDown />
      </label>
    );
  }
  const waiting = featured && !picks && !spot.error;
  useEffect(() => {
    if (data && !waiting && history.state?.y) {
      scrollTo(0, history.state.y);
      history.replaceState(null, "");
    }
  }, [data, waiting]);
  useEffect(() => {
    const saveScroll = () => history.replaceState({ y: scrollY }, "");
    window.addEventListener("pagehide", saveScroll);
    return () => window.removeEventListener("pagehide", saveScroll);
  }, []);
  return (
    <>
      {featured &&
        (waiting ? (
          <div className="spotPlaceholder" aria-label="Loading spotlight" />
        ) : picks?.length > 0 ? (
          <Spotlight picks={picks} show={show} save={save} lib={lib} />
        ) : null)}
      <div className="toolbar">
        <h2>
          {query ? (
            <>
              <Search />
              Search results
            </>
          ) : free ? (
            <>
              <Ticket />
              Free to watch
            </>
          ) : plain ? (
            <>
              Trending now
              <svg
                aria-hidden="true"
                className="trendMark"
                fill="none"
                viewBox="0 0 48 30"
              >
                <path
                  d="M2 27L16 13 23 21 43 4 M28 6Q33 6 44 3L42 18"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            </>
          ) : (
            <>
              <Compass />
              Discover
            </>
          )}
        </h2>
        <div className="types" role="group" aria-label="Type">
          {[
            ["", "All"],
            ["movie", "Movies"],
            ["tv", "TV shows"],
            ["doc", "Documentaries"],
          ].map(([key, label]) => (
            <button
              key={key}
              aria-pressed={selected === key}
              onClick={() => set("type", key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="tools">
          <button
            className="freeToggle"
            aria-pressed={free}
            onClick={() => set("free", free ? "" : "1")}
            aria-label="Free to watch"
          >
            <span />
            {free ? (
              <>
                Free<span className="desktop"> only</span>
                <Check />
              </>
            ) : (
              <>
                Free<span className="desktop"> to watch</span>
              </>
            )}
          </button>
          <button
            className="filterButton"
            aria-label="Filters"
            aria-expanded={expanded}
            aria-controls="filterPanel"
            onClick={() => setExpanded((v) => !v)}
          >
            <SlidersHorizontal />
            <span className="desktop">Filters</span>
            {count || null}
          </button>
        </div>
      </div>
      {options.error && (
        <p role="alert">
          Country and platform filters are temporarily unavailable.
        </p>
      )}
      <div className="filters" id="filterPanel" hidden={!expanded}>
        {select(
          "genre",
          "All genres",
          Object.entries(genres).sort((a, b) => a[1].localeCompare(b[1])),
        )}
        {select(
          "year",
          "Any year",
          Array.from({ length: 140 }, (_, i) => {
            const y = new Date().getFullYear() + 1 - i;
            return [y, y];
          }),
        )}
        {select("platform", "All platforms", options.data?.providers || [])}
        <a href="/">Reset all</a>
      </div>
      {data ? (
        <>
          {grid(
            data.items,
            data.more
              ? "No matches on this page. Try the next page."
              : free
                ? "No free matches listed here. Try another country or change your filters."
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
