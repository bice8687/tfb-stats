# TFB Stats website

Leaderboard, player profiles, match pages, Hall of Fame and records for the Relaxed Server's
The Final Battle games. Made and managed by bice8687.

```
docs/   the built website: GitHub Pages serves this folder
        docs/data/season.json is the data file the Discord bot updates
web/    the website's source code (React + Tailwind + Recharts)
bot/    copies of the bot's export code (tfb_export.py, site_publisher.py) and tests
```

## How updates flow

1. Someone runs `/log_game` (or `/refresh`) in Discord.
2. The bot reads Game_Log, the MMR tab and MMR_History_Log, builds `season.json`, and checks it.
3. If the check passes and something changed, the bot uploads the file to `docs/data/season.json` in this repo.
   If it fails, nothing is uploaded: the site keeps the last good file and the bot posts the errors in Discord.
4. GitHub Pages republishes in about a minute. Open pages check for new data every 60 seconds and update
   in place, so filters, searches and scroll positions stay where they were.

The bot also checks the sheet every 15 minutes and publishes only if it changed.
No code changes are needed for new games or players. The GitHub token lives only in the bot's
settings on Pella; the website has no keys or tokens, and no Discord IDs are ever written to it.

## One-time setup

### 1. Create the repository
1. On GitHub, create a **public** repository named `tfb-stats`. (A free account can serve Pages only from a public repository.)
2. Upload everything in this folder: on the empty repository's page, click **uploading an existing file** and drag in
   `docs`, `web`, `bot`, `README.md`, `DATA_FORMAT.md` and `.gitignore`. Commit to `main`.

### 2. Turn on GitHub Pages
Settings → Pages → Build and deployment → Source: **Deploy from a branch** → Branch: `main`, folder: `/docs` → Save.
The site appears at `https://<your-github-name>.github.io/tfb-stats/` within a couple of minutes.
Links like `/tfb-stats/player/Volgar` and `/tfb-stats/game/17` work when shared, opened directly or refreshed.

### 3. Make a token for the bot
GitHub → your picture → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
- Repository access: **Only select repositories** → `tfb-stats`
- Permissions → Repository permissions → **Contents: Read and write** (nothing else)
- Expiration: up to 1 year (set a reminder to renew it)

Copy the token straight into Pella in the next step. Don't paste it in Discord or a chat.

### 4. Give the bot the settings (Pella)
In the bot's **Environment** settings add:

| Name | Value |
|---|---|
| `GITHUB_TOKEN` | the token from step 3 |
| `GITHUB_REPO` | `<your-github-name>/tfb-stats` |

Optional: `GITHUB_BRANCH` (default `main`), `GITHUB_DATA_PATH` (default `docs/data/season.json`),
`SITE_REPORT_CHANNEL_ID` (channel for error reports; default is a DM to the bot owner),
`SITE_CHECK_MINUTES` (default 15).

Upload `tfb_export.py` and `site_publisher.py` next to `bot.py`, replace `bot.py` with the new version, and restart.
No new packages are needed.

### 5. Test it
Run `/refresh force:True` in Discord. It should answer “published 33 games and 158 players” (or whatever the current numbers are).
Within about two minutes the “Last updated” time on the site changes.

## Changing the website itself
```
cd web
npm install
npm run dev          # local preview at http://localhost:5173 using web/public/data/season.json
npm test             # checks the stats calculations
npm run build:pages  # rebuilds ../docs (keeps the live docs/data/season.json)
```
Commit the changed `docs` folder. If you host it as a user site (repository named `<you>.github.io`),
set `pathSegmentsToKeep` to `0` in `web/public/404.html` before building.

## Data rules the site follows
- **Game_Log**: results, records, win rates, nations, roles, streaks.
- **MMR tab**: MMR values, rank order, Major Wins, MVPs, captain wins, penalties, rules text.
- **MMR_History_Log**: the Race for #1 chart and #1 records.
- Win rate = W ÷ (W + L); draws are left out; the sample size is shown beside every rate.
- Best/Worst lists need 10+ games overall, or 3+ for a single nation, side or role.
- A DNF is not counted as a game played (records, win rates, streaks). The MMR tab still counts it, so that player's MMR and Games come straight from the sheet.
- If a player is listed twice in one game, the first row counts.
- Names match regardless of capitals and extra spaces. Look-alike names (`frybeer` / `frybeer.`) are flagged in the Rules → Data notes panel, never merged.
- Per-game MMR charts are rebuilt from the sheet's own point table (games 1–10 use the “<10” values, 11+ use “>10”) and are only shown when the result lands exactly on the MMR tab.

See `DATA_FORMAT.md` for the fields in `season.json`.
