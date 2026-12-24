# FORMULA 1 — Racing Analytics & Live Timing Dashboard

A premium, responsive **FORMULA 1** dashboard built with React 19, Vite, Tailwind CSS v4, Recharts and Lucide icons. It combines a bundled verified data snapshot with live API checks from **OpenF1** and **f1api.dev**, plus official imagery from **formula1.com**.

> Unofficial dashboard. Not affiliated with, endorsed by, or connected to Formula 1®.

## Features

- **Home** — hero, 2026 season snapshot, next-race countdown (2027 Bahrain GP), latest winner & podium, top 10 drivers, top 5 constructors, official F1 news, quick navigation.
- **Schedule** — full Grand Prix calendar with circuit maps, country flags, FP1/FP2/FP3, qualifying, sprint, race date/time, status and winners; filters for season/status/search; dedicated Practice, Qualifying and Race Results views.
- **Drivers** — 25 driver profile cards with official 2026 portraits, number, nationality + flag, team, position, points, wins, podiums, poles; click for detailed career/season profile with charts; Statistics view.
- **Teams** — all 11 constructors with official logos, 2026 car renders, team principal, colours, driver lineup, points, wins, podiums; click for detail; Constructor Standings view.
- **Race Winners** — latest winner hero, podium P1/P2/P3, season victory log and historical winners for 2000–2026.
- **World Championship** — distinctive top-3 podium cards, top-10 drivers leaderboard with rank changes and full statistics, separate Constructors leaderboard; sorts high → low and re-syncs official standings on refresh.
- **Live Timing** — checks OpenF1 for an active session every 60s and polls positions, laps, sectors, pit stops, stints, weather and `car_data` telemetry every 30s when live. When no session is active it clearly states **NO LIVE SESSION IN PROGRESS** and presents a real, labelled **last-session replay** (Abu Dhabi 2026, OpenF1 session #11436). No simulated or fabricated values.
- **Analytics** — speed comparison from real telemetry, head-to-head driver comparison, championship points trends, constructor performance and sector breakdowns.
- **Settings** — dark/light theme, season selector (2022–2026), manual API refresh & cache clear, display preferences (flags, density, animations, local/UTC times), data source provenance.

## Data integrity

Nothing is invented. All results, points, standings, lap times, telemetry and weather originate from:

| Source | Used for |
| --- | --- |
| [OpenF1 API](https://api.openf1.org/v1/) | Sessions, meetings, driver roster & headshots, circuit maps, flags, positions, laps, sectors, pit stops, stints, `car_data` telemetry, weather |
| [f1api.dev](https://f1api.dev/api/) | Official drivers' & constructors' championship standings, calendars, qualifying & race classifications, historical winners (1950–2026) |
| [formula1.com](https://www.formula1.com/) | News RSS, official 2026 team logos, car renders, driver kit portraits and editorial photography |

A verified snapshot in `public/data/` is bundled so the dashboard loads instantly and works even when APIs are rate-limited or offline. Runtime checks label data as **API SYNCED**, **LIVE**, **REPLAY MODE** or **VERIFIED SNAPSHOT**; unavailable endpoints show explicit empty states.

## Run locally

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview
```

Refresh the bundled snapshot (optional, requires internet):

```bash
npm run data:build
```

## Deploy to GitHub Pages

Live site: **https://vamshidar-17-reddy.github.io/formula1-dashboard/**

The built site is published on the `gh-pages` branch, which is configured as the GitHub Pages source. After making changes, republish with:

```bash
npm run deploy:pages
```

This builds with `GITHUB_ACTIONS=true` (so Vite uses the `/formula1-dashboard/` base path), copies `dist/`, and force-pushes it to `gh-pages`. Hash-based navigation (`#/drivers`, `#/live`, …) ensures every section works without server rewrites.

An optional GitHub Actions workflow template is included at `scripts/github-pages.workflow.example`; copy it to `.github/workflows/deploy.yml` if you want automatic deploys on push to `main` (requires a GitHub token with `workflow` scope to commit that file).

## Project layout

```
public/data/        verified season snapshots, historical winners, news, timing replay
public/images/      locally downloaded official drivers, teams, cars, circuits, flags, hero
scripts/build-data.mjs  fetch/merge/verify builder with caching and retries
src/components/     UI primitives, charts, driver & team detail modals
src/pages/          Home, Schedule, Drivers, Teams, Winners, Championship, LiveTiming, Analytics, Settings
src/lib/            API client, caching, data context, formatting, asset paths
```
