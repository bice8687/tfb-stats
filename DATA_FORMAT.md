# season.json

Written by the bot (`bot/tfb_export.py`), read by the website. Schema version 1.
Contains player names only: Discord IDs are never read from the sheet, and the exporter refuses to
publish if anything that looks like one gets into the file.

```jsonc
{
  "schema": 1,
  "season": "Season 1",
  "generated_at": "2026-12-16T06:06:16Z",      // when the stats last changed (UTC); shown as "Last updated"
  "sheet_url": "https://docs.google.com/spreadsheets/d/…",

  "rules": {                                     // from the MMR tab, word for word
    "disclaimer": "DISCLAIMER: DO NOT TAKE THIS SERIOUSLY (…)",
    "tiebreak": "Least MMR Penalty Reductions > Major Wins > MVPs",
    "lines": ["Major W <10 Games = +40", "…"],   // every rules cell
    "points": {                                  // parsed from those lines; null if they can't be read
      "Major": { "under10": { "W": 40, "L": -20 }, "over10": { "W": 30, "L": -15 } },
      "Coop":  { "under10": { "W": 30, "L": -20 }, "over10": { "W": 20, "L": -15 } },
      "Minor": { "under10": { "W": 20, "L": -20 }, "over10": { "W": 15, "L": -15 } }
    },
    "bonuses": { "mvp": 10, "captain": 5 },
    "threshold_note": "Games 1-10 for a player use the <10 values; from the 11th game on, the >10 values apply."
  },

  "summary": { "total_games": 33, "allied_wins": 22, "axis_wins": 10, "draws": 1, "players": 158 },

  "players": [                                   // MMR tab, in its rank order
    { "name": "Yescovy", "rank": 1, "total_mmr": 2365, "allied_mmr": 1310, "axis_mmr": 1055,
      "major_wins": 12, "sheet_games": 26, "mvp": 0, "captain_wins": 0, "penalty": 0 }
  ],

  "games": [                                     // Game_Log, one entry per game
    { "id": 1, "result": "Axis",                 // "Allies" | "Axis" | "Draw"
      "date": "2026-05-02T19:00:00Z",            // from the Game_Dates tab (UTC), null if unknown
      "version": "1.14.2",                       // TFB version (Game_Dates "Version"), null if not given
      "ending": "Capitulation",                  // how it ended (Game_Dates "Ending"), null if not given
      "players": [
        { "name": "Volgar", "nation": "Germany", "faction": "Axis",
          "power": "Major", "role": "Main", "result": "Win" }   // role "Main" | "Co-Op"
      ],
      "dnf": [] }                                // rows marked DNF: shown, not counted
  ],

  "history": [ { "label": "Game 1", "game": 1, "top": "Volgar", "mmr": 2040 } ],  // MMR_History_Log

  "timelines": {                                 // per-game Allied/Axis MMR, only for players whose
    "Volgar": [ { "game": 1, "delta": 40, "allied": 1000, "axis": 1040 } ]       // rebuild matches the MMR tab
  },

  "notices": ["Possible same player, kept separate: 'frybeer' and 'frybeer.'."]  // shown under Rules → Data notes
}
```

## What blocks a publish
- Game_Log or MMR tab header not found, or no games/players read
- A Game_Log row with an unreadable Game ID, Faction, Power Level, Role or Result
- A game whose rows disagree on the winner (or mix Draw with Win/Loss)
- A player listed twice on the MMR tab, or a missing MMR number
- Anything in the file that looks like a Discord ID

## What only adds a data note
DNF rows, duplicate rows in one game (first row counts), extra spaces in names or nations,
look-alike names, totals that differ from the MMR tab's summary, and MMR_History_Log falling behind.

# upcoming.json

The next game's roster, for the Dashboard's "Next game" card. Written by the bot's `/upcoming`
command (`upcoming.py` in `tfb-stats-bot`) from a lineup message in Discord, and rewritten about
30 s after that message is edited. Names only, never Discord IDs; the same ID check as above
blocks a publish. The site hides the card when the file is missing or `active` is false.

```jsonc
{
  "schema": 1,
  "active": true,                          // false after the game is logged, /upcoming clear, or the message is deleted
  "generated_at": "2026-12-17T03:30:00Z",
  "title": "TFB Game on [<t:1765584000:F>]", // first line of the message if it isn't a nation line; "" otherwise.
                                           // Discord time tags <t:UNIX:STYLE> are kept; the site shows them in
                                           // the reader's time zone, like Discord does
  "starts_at": "2025-12-13T00:00:00Z",     // the message's first time tag (the game's start), or null
  "posted_at": "2026-12-17T03:00:00Z",     // when the lineup message was posted / last edited (UTC)
  "edited_at": "2026-12-17T03:28:00Z",     // null if never edited
  "players": 25,
  "sides": {
    "Allies": [ { "nation": "USA", "power": "Major", "mains": ["buster922"], "coops": ["lambrosio"] } ],
    "Axis":   [ { "nation": "Hungary", "power": "Minor", "mains": ["Roy"], "coops": [] } ]
  },                                       // in the message's order. A name not in Player_Directory is the
                                           // Discord username; "Unknown player" if the user can't be found
  "open_majors": { "Allies": ["UK"], "Axis": [] },  // majors nobody has signed up for
  "unknown_nations": ["Narnia"],           // lines with players but no nation the bot knows (left out)
  "ignored": ["Filler (2)"]                // labels the parser skips, with how many people were under them
}
```

## Finished seasons: `docs/data/seasons/`

`<id>.json` (e.g. `season-1.json`) is an exact copy of the season's last `season.json`. `index.json` lists them:

```json
{ "schema": 1, "seasons": [{ "id": "season-1", "season": "Season 1", "file": "season-1.json",
  "archived_at": "…", "first_date": null, "last_date": "…", "total_games": 33, "allied_wins": 22, "axis_wins": 10,
  "draws": 1, "players": 156, "podium": [{ "name": "…", "total_mmr": 2365 }] }] }
```

`first_date` is null when the first game has no date. The bot's `/archive_season` writes both files and never overwrites an archive.

## Game reports: `docs/data/reports/<season-id>/`

`<game>.json` is one game's report, read by the bot from the host's `game.log`. `index.json` is `{ "schema": 1, "games": [34] }`.

- `season`, `game`, `generated_at`, `schema`
- `summary`: false if the host never clicked "Log everything" (then `places` and `builds` are empty). `summary_date`: in-game date of that save.
- `reloads`: times a save was reloaded. Checkpoints undone by a reload are left out.
- `events`: `[{ date, key, text }]`, oldest first. All dates here are in-game, `YYYY-MM-DD`.
- `places`: `[{ name, area, fell, date, swaps }]`. `date` is the first time it changed hands (null if unknown), `swaps` how often it did (missing for Moscow and Stalingrad, where the mod miscounts).
- `soviet_surrender`: highest Soviet surrender progress in percent, or null.
- `builds`: `{ nation: [{ text, date? }] }`. `rules`: non-standard game rules. `notes`: warnings from the reader.
- `eco`: `[{ date, label, nations: { nation: [civ, mil, dock] }, factions: { name: [civ, mil, dock] } }]`. A nation with 24 factories or fewer isn't listed. Faction totals count current members only.
