# FilmBinder

Your movies. Your shows. One place.

[Open FilmBinder](https://filmbinder.vercel.app/)

Discover movies, series and documentaries. Keep a private library in your browser and publish individual reviews or collections as unlisted snapshots. Anyone with a link can read it. No account is required.

## Local setup

Use Node 24.9+ or 26 with npm. For a fresh checkout, run

```sh
git clone https://github.com/PRAVEENCHOURASIA01/filmbinder.git
cd filmbinder
```

From the repository root, run

```sh
npm ci
cp -n .env.example .env
```

Set TMDB_KEY to a [TMDB v3 API key](https://www.themoviedb.org/settings/api) and OMDB_KEY to an activated [OMDb key](https://www.omdbapi.com/apikey.aspx). Keep both server-side. Never prefix them with VITE_. Run `npm run dev` and visit http://localhost:3000. This builds once and starts Express. Rebuild after editing the frontend. Restart after changing environment variables or server code.

| Variable | Default | Purpose |
|---|---|---|
| TMDB_KEY | unset | Required for discovery, details, shared title cards, trailers and regional availability |
| OMDB_KEY | unset | IMDb rating lookup. Missing or exhausted access shows unavailable |
| HOST | 127.0.0.1 | Bind address. The Docker image uses 0.0.0.0 |
| PORT | 3000 | HTTP port |
| DATA_DIR | data | Persistent directory containing shares.db |
| PROXY_HOPS | unset | Set to 1 only behind one trusted reverse proxy that overwrites forwarding headers, with no direct public access |

## How it works

React and Vite build static assets. Express serves the app, public preview metadata and a same-origin API. TMDB responses are cached in memory for 15 minutes and OMDb responses for 24 hours within a 1,000-entry process cache. The app requests ratings on title pages only. Changing package.json displayName updates the runtime brand. npm requires a separate lowercase package identifier.

Use the moon or sun button in the header or an open dialog to change themes. Light is the initial theme. The selection persists on this origin across pages and tabs. Browser storage keeps title summaries by media type and ID, votes, watched and saved flags, reviews and named lists. Library → Export backup downloads JSON. Restore replaces the current library after confirmation. There is no account sync or automatic import from earlier versions. Export before changing domains or clearing site data.

The local server uses SQLite and Vercel uses a private Blob store. Both store unlisted snapshots with random identifiers, up to 100 unique title IDs and either a collection name or a review of up to 500 characters. Edits to the private library do not update shared copies. Links remain readable until removed by the operator. For a takedown on Vercel, delete the matching shares/<UUID>.json object in the private store. For a self-hosted installation, back up SQLite and delete the matching row from the shares table by its UUID. Shares are unlisted and marked noindex. Requests have per-IP limits, including six publications per minute. Input checks reject markup and common link patterns. These controls do not guarantee content moderation. Rate counters and catalog caches are per server instance. For larger deployments, enforce global throttling at the edge. Run SQLite on a single instance with a persistent disk.

## Discovery and viewing

The home spread pairs a handpicked film or show with a short editorial note and a filmstrip. Edit the selection by TMDB ID in catalog.js. Pick a frame, swipe or use the arrow buttons. The grid uses weekly trends by default. The free filter covers free and ad-supported offers for the current country. Combined search and provider filters are checked per results page. If the page is empty, later pages may still contain matches.

Every title includes an [FMHY video directory](https://fmhy.net/video) link under Where to watch. This external directory is separate from confirmed provider listings. FilmBinder does not scrape it or verify the licensing of each destination. A separate expandable list points to selected services, including Plex, Tubi, Pluto TV and Hoopla where supported, the Internet Archive film collection, and official YouTube channels. Some services require a library card or may show paid content as well. Catalog links in src/freeCatalogs.js are searches or browsing shortcuts. They never count as a match for the free filter.

## Verification

```sh
npm run lint
npm test
npm run build
node tests/browser.js
node --env-file=.env tests/browser.js --live
```

Browser checks require Google Chrome. They start an ephemeral server with a temporary database and open a second Chrome process for shared pages. The first uses fixtures for deterministic data, the second uses your API quota. With the app running on port 3000, `node tests/live.js` checks provider data, watch page status and the embedded player. Browser screenshots go to the system /tmp folder.

## Vercel production

The `filmbinder` project on Vercel is connected to this GitHub repository. Every push or merge to `main` triggers a production build. Once the build succeeds, Vercel publishes it to [filmbinder.vercel.app](https://filmbinder.vercel.app/). Check the commit and build status in [Vercel Deployments](https://vercel.com/praveen-2b54/filmbinder/deployments).

### Initial setup or manual release

1. With the Vercel CLI authenticated, run `vercel link --project filmbinder`. Choose the existing project and its team.
2. For a fresh installation, add TMDB_KEY and OMDB_KEY as production secrets in Project Settings. Connect a **private** Vercel Blob store to production. Use the connection variables supplied by Vercel. Reuse the same store to preserve existing links. The CLI command for first setup is `vercel blob create-store filmbinder-shares --access private --environment production --yes`. Do not create another store for an existing deployment.
3. Run the local checks above. Deploy with `vercel deploy --prod --skip-domain`. Test the staged URL, then run `vercel promote <deployment-url>`. The build in vercel.json emits static assets and a server-rendered HTML shell. api/index.js serves Express including share previews.
4. Check public access with `node tests/public.js https://filmbinder.vercel.app`. Append an existing collection UUID to also verify anonymous readback in fresh browser contexts. The test saves only in temporary browser storage.

Local libraries and locally created share links remain on their original origin. To move a library online, export its backup from localhost, restore on the public site and publish new links there.

## Deploy on a Linux host with Docker and Caddy

1. Copy the checkout to a host with Docker and Caddy installed. Point your domain's DNS to that host and allow inbound TCP ports 80 and 443. Keep 3000 private.
2. Create .env on the host with only TMDB_KEY and OMDB_KEY. Run the following from the checkout.

```sh
chmod 600 .env
docker build -t filmbinder .
docker volume create filmbinder-data
docker run -d --name filmbinder --restart unless-stopped \
  --env-file .env -e PROXY_HOPS=1 \
  -p 127.0.0.1:3000:3000 -v filmbinder-data:/data filmbinder
curl -f 'http://127.0.0.1:3000/api/search?q=Interstellar'
```

3. Add this site to /etc/caddy/Caddyfile, replacing the example domain.

```caddy
films.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

4. Run `sudo caddy validate --config /etc/caddy/Caddyfile` and `sudo systemctl reload caddy`. Open the HTTPS site, publish a collection and open its URL in a private window. A localhost link only works on the same computer.
5. Back up the volume regularly using SQLite's backup facility. Keep the same volume when replacing the container. Static hosting or an ephemeral serverless filesystem will not preserve shares.

## Data and licensing

This product uses the TMDB API but is not endorsed or certified by TMDB. TMDB supplies artwork, credits, genres and trailer references. [TMDB developer access](https://developer.themoviedb.org/docs/faq) is for attributed noncommercial use. Respect [changing request limits and 429 responses](https://developer.themoviedb.org/docs/rate-limiting). JustWatch supplies availability via [TMDB watch providers](https://developer.themoviedb.org/reference/movie-watch-providers). The feed provides a regional TMDB offer page for each title. Selected free providers open their own title search when supported. Other offers link to the regional page. Trailers use YouTube embeds and may be region-restricted.

[OMDb](https://www.omdbapi.com/) lists CC BY-NC 4.0 and a [1,000 request daily free quota](https://www.omdbapi.com/apikey.aspx). Review [the terms](https://www.omdbapi.com/legal.htm) and obtain appropriate permissions before public or commercial operation. Do not assume a developer key grants commercial rights.
