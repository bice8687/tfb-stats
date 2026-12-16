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
