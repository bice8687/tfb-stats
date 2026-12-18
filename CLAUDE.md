# TFB Stats website: notes for Claude Code

React 18 + Vite 5 + Tailwind 3 + Recharts 2 + lucide-react single-page app. It is served by GitHub Pages
from `main` / `docs/` at https://bice8687.github.io/tfb-stats/. Owner: bice8687. The repo is PUBLIC.

## Layout
- `web/`: source. `npm install`, `npm run dev`, `npm test` (stats tests), `npm run build:pages`.
- `docs/`: the BUILT site that Pages serves. `docs/data/season.json` is written by the Discord bot
  (separate private repo `tfb-stats-bot`), not by hand. `build:pages` keeps everything in `docs/data`. A
  plain `vite build --outDir ../docs` would wipe it.
- `bot/`: an old mirror of the bot's export code. The bot's real home is the `tfb-stats-bot` repo.
- `README.md` covers the setup. `DATA_FORMAT.md` documents `season.json` and `upcoming.json`.
- `docs/data/upcoming.json` (the next game's roster) is also written by the bot, and also kept by `build:pages`.

## How it works
- `web/src/lib/data.jsx` fetches `data/season.json?t=…` every 60 s and when the tab becomes visible.
  It swaps data only when `generated_at` changes, so filters, search and scroll stay put.
  It also fetches `data/upcoming.json` each time; `components/NextGame.jsx` shows it on the Dashboard
  while `active` is true. Names there that aren't on the MMR tab show as "New".
- `web/src/lib/stats.js` does ALL derived stats (records, splits, streaks, nations, boards). It is pure and tested.
- `web/src/lib/stakes.js` works out the Next game card's "Records at stake" (records and milestones one
  more game could change for the roster), from `derive()` output plus upcoming.json. Pure and tested.
- `web/src/lib/recap.js` reuses it for a game page's "Records & milestones": stakes from the games before
  it, kept only if the result made them happen; #1 changes come from `history`. Pure and tested.
- `web/src/lib/compare.js`: the Compare page's side-by-side rows (a row is marked "better" only when both
  players meet the sample minimum), per-nation rows, personal records and game-page side strength. Pure and tested.
- `web/src/lib/achievements.js`: bronze/silver/gold badges from verifiable counts only. Pure and tested.
- `web/src/lib/seasons.js`: finished seasons. The bot's `/archive_season` writes `docs/data/seasons/<id>.json` and
  `index.json`; never edit or overwrite them. `/season/<id>/…` is the whole site on that file: `main.jsx` moves the
  router's basename there, so use router links everywhere (a plain `<a href={BASE}>` leaves the season).
  `useData().season` is the id, or null on the live season. `/seasons` lists them.
- `web/src/lib/nations.js` (`/nations`, `/nation/:name`): most nations are in every game, so a nation's record repeats
  its side's. Lead with the players and say so; don't present it as nation strength.
- `web/src/lib/teammates.js`: a whole side shares each result, so duos are always shown against their side's usual win rate.
- `web/src/lib/preview.js` (Next game's Scouting report) and `career.js` (profile timeline). `insights.test.mjs` tests all five.
- `web/src/lib/report.js` + `components/GameReport.jsx`: a game page's "How the war went" (timeline, places, factories,
  builds) from `docs/data/reports/<season-id>/<game>.json`, which the bot's `/log_game_report` writes. `index.json` in
  that folder lists the games that have one, so a page never requests a missing file. Player names come from Game_Log.
- Leaderboard `?split=` (Allies, Axis, Major, Coop, Minor, `n:<Nation>`) swaps Games/W-L-D/Win % to that split.
  Win-rate sorts list players with enough decided games (10 overall, 3 split) first.
- Charts use real dates (`components/gameAxis.js`) only once every game in them has a date; until then
  they're spaced by game number. "Inactive" = no game in the last 30 days (`INACTIVE_DAYS` in stats.js).
- Routing: BrowserRouter with a basename taken from the built script's URL. GitHub Pages deep links go
  through `public/404.html` to `?/path`, and `main.jsx` restores the real path at startup. Keep that
  restore in `main.jsx`: placed in `index.html` it breaks relative asset URLs on 2-segment paths.
- `VITE_ROUTER=hash` builds a HashRouter variant (used for the Claude preview artifact).

## Data rules (decided with the owner: keep them)
- MMR, rank, Major Wins, MVP, captain wins and penalties are copied from the sheet's MMR tab. Never recompute them.
- Records, win rates, nations, roles and streaks come from Game_Log. Win rate = W/(W+L). Draws are
  excluded, and the sample size is always shown next to a rate.
- Best/worst boards: 10+ games overall, or 3+ for one nation, side or role. A DNF is not a game played.
  A draw ends a streak.
- Per-game MMR charts use the bot's `timelines`, which exist only when the replay matches the sheet exactly.
- No Discord IDs anywhere: in the site, in its data, or in this repo.

## Look
- A dark "tactical" theme. Allied is blue `#338ced`, Axis is red `#eb6263`, with amber accents. Gold, silver
  and bronze mark ranks 1 to 3. Result pills: green win, red loss, gray draw.
- The chart colours passed a colour-blind check on the `#111620` surface. Keep a series' colour tied to
  the entity (Race for #1 assigns colours by first time at #1).

## Checking changes
Build, then serve `docs/` under a `/tfb-stats/` path and open deep links (`/player/Volgar`,
`/game/17`) directly, at desktop and phone widths. No console errors.
