"""Builds the website's data file (season.json) from the TFB Stats sheet.

Pure functions only: no Discord, no Google, no network. The bot reads the
three tabs with gspread and passes the raw cell grids in here; this module
parses them, cross-checks them and returns (payload, report).

Sources of truth (from the site spec):
  * Game_Log        -> results, win rates, nations, roles, streaks
  * MMR tab         -> MMR values, rank order, Major Wins, MVPs, captain wins,
                       penalties, the rules text
  * MMR_History_Log -> the "#1 over time" timeline

Privacy: the Discord ID column of Game_Log is never read, and the finished
payload is scanned for anything that looks like a Discord ID before it can
be published.
"""
from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter, defaultdict
from typing import Any

SCHEMA_VERSION = 1

FACTIONS = {"allies": "Allies", "axis": "Axis"}
POWERS = {"major": "Major", "minor": "Minor"}
ROLES = {"main": "Main", "co-op": "Co-Op", "coop": "Co-Op", "co op": "Co-Op"}
RESULTS = {"win": "Win", "loss": "Loss", "draw": "Draw", "dnf": "DNF"}

# A Discord snowflake is 17-20 digits. Nothing in the public data should match.
DISCORD_ID_RE = re.compile(r"(?<!\d)\d{17,20}(?!\d)")


# --------------------------------------------------------------------------- helpers

def name_key(name: str) -> str:
    """Case- and spacing-insensitive key used to match a player across tabs."""
    s = unicodedata.normalize("NFKC", name or "")
    return re.sub(r"\s+", " ", s).strip().casefold()


def loose_key(name: str) -> str:
    """Even looser key (letters and digits only) used only to FLAG look-alikes."""
    return re.sub(r"[^0-9a-z]", "", name_key(name))


def _clean(v: Any) -> str:
    return re.sub(r"\s+", " ", str(v if v is not None else "")).strip()


def _num(v: Any) -> float | None:
    s = _clean(v).replace(",", "").replace("%", "")
    if s in ("", "-"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _int(v: Any) -> int | None:
    n = _num(v)
    return int(n) if n is not None and float(n).is_integer() else None


def _edit1(a: str, b: str) -> bool:
    """True when a and b differ by exactly one insert, delete or substitution."""
    if a == b or abs(len(a) - len(b)) > 1:
        return False
    if len(a) > len(b):
        a, b = b, a
    i = j = 0
    diff = 0
    while i < len(a) and j < len(b):
        if a[i] == b[j]:
            i += 1
            j += 1
            continue
        diff += 1
        if diff > 1:
            return False
        if len(a) == len(b):
            i += 1
        j += 1
    return diff + (len(b) - j) + (len(a) - i) <= 1


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []
        self.checks: list[dict[str, Any]] = []

    def check(self, name: str, ok: bool, detail: str = "") -> None:
        self.checks.append({"name": name, "ok": bool(ok), "detail": detail})

    @property
    def ok(self) -> bool:
        return not self.errors

    def as_dict(self) -> dict[str, Any]:
        return {"ok": self.ok, "errors": self.errors, "warnings": self.warnings, "checks": self.checks}

    def summary(self, limit: int = 8) -> str:
        lines = []
        if self.errors:
            lines.append(f"{len(self.errors)} error(s):")
            lines += [f"  - {e}" for e in self.errors[:limit]]
        if self.warnings:
            lines.append(f"{len(self.warnings)} warning(s):")
            lines += [f"  - {w}" for w in self.warnings[:limit]]
            if len(self.warnings) > limit:
                lines.append(f"  - ...and {len(self.warnings) - limit} more")
        return "\n".join(lines) or "No problems found."


# --------------------------------------------------------------------------- Game_Log

GAME_LOG_HEADERS = {
    "game": ("game id", "game", "game #"),
    "name": ("username", "player", "name"),
    "nation": ("nation", "country"),
    "faction": ("faction", "side"),
    "power": ("power level", "power"),
    "role": ("role",),
    "result": ("result",),
    "notes": ("notes", "note"),
}


def _find_header(rows: list[list[str]], required: tuple[str, ...], aliases: dict) -> tuple[int, dict[str, int]] | None:
    for r_i, row in enumerate(rows[:15]):
        low = [_clean(c).casefold() for c in row]
        cols: dict[str, int] = {}
        for key, names in aliases.items():
            for n in names:
                if n in low:
                    cols[key] = low.index(n)
                    break
        if all(k in cols for k in required):
            return r_i, cols
    return None


def parse_game_log(rows: list[list[str]], rep: Report) -> tuple[list[dict], list[dict]]:
    """Returns (counted_rows, dnf_rows). Rows keep their sheet row number."""
    found = _find_header(rows, ("game", "name", "nation", "faction", "power", "role", "result"), GAME_LOG_HEADERS)
    if not found:
        rep.errors.append("Game_Log: header row not found (need Game ID, Username, Nation, Faction, Power Level, Role, Result).")
        return [], []
    h_row, cols = found
    get = lambda r, k: r[cols[k]] if k in cols and cols[k] < len(r) else ""

    counted: list[dict] = []
    dnf: list[dict] = []
    seen: dict[tuple[int, str], dict] = {}
    padded_nations: Counter = Counter()
    for i, raw in enumerate(rows[h_row + 1:], start=h_row + 2):
        if not any(_clean(c) for c in raw):
            continue
        gid = _int(get(raw, "game"))
        name = _clean(get(raw, "name"))
        nation_raw = str(get(raw, "nation") or "")
        nation = _clean(nation_raw)
        if nation_raw != nation and nation:
            padded_nations[nation] += 1
        faction = FACTIONS.get(_clean(get(raw, "faction")).casefold())
        power = POWERS.get(_clean(get(raw, "power")).casefold())
        role = ROLES.get(_clean(get(raw, "role")).casefold())
        result = RESULTS.get(_clean(get(raw, "result")).casefold())
        problems = []
        if gid is None or gid <= 0:
            problems.append(f"Game ID '{_clean(get(raw, 'game'))}'")
        if not name:
            problems.append("blank Username")
        if not nation:
            problems.append("blank Nation")
        if not faction:
            problems.append(f"Faction '{_clean(get(raw, 'faction'))}'")
        if not power:
            problems.append(f"Power Level '{_clean(get(raw, 'power'))}'")
        if not role:
            problems.append(f"Role '{_clean(get(raw, 'role'))}'")
        if not result:
            problems.append(f"Result '{_clean(get(raw, 'result'))}'")
        if problems:
            rep.errors.append(f"Game_Log row {i}: unreadable value(s): {', '.join(problems)}.")
            continue
        row = {
            "row": i, "game": gid, "name": name, "nation": nation, "faction": faction,
            "power": power, "role": role, "result": result, "notes": _clean(get(raw, "notes")),
        }
        if result == "DNF" or nation.casefold() == "dnf":
            rep.warnings.append(
                f"Game {gid}: {name} is marked DNF (sheet row {i}); not counted in records, win rates or streaks. "
                f"The MMR tab still counts it, so {name}'s MMR and Games come straight from the sheet.")
            dnf.append(row)
            continue
        k = (gid, name_key(name))
        if k in seen:
            first = seen[k]
            rep.warnings.append(
                f"Game {gid}: {name} appears twice (rows {first['row']} and {i}); "
                f"counted the first row ({first['nation']}), ignored {nation}.")
            continue
        seen[k] = row
        counted.append(row)
    for n, c in sorted(padded_nations.items()):
        rep.warnings.append(f"Game_Log: nation '{n}' has extra spaces in {c} row(s); trimmed.")
    return counted, dnf


def build_games(counted: list[dict], dnf: list[dict], rep: Report) -> list[dict]:
    by_game: dict[int, list[dict]] = defaultdict(list)
    for r in counted:
        by_game[r["game"]].append(r)
    dnf_by_game: dict[int, list[dict]] = defaultdict(list)
    for r in dnf:
        dnf_by_game[r["game"]].append(r)

    games = []
    for gid in sorted(by_game):
        rows = by_game[gid]
        outcomes = {(r["faction"], r["result"]) for r in rows}
        results = {r["result"] for r in rows}
        if "Draw" in results:
            if results != {"Draw"}:
                rep.errors.append(f"Game {gid}: some rows say Draw and others don't.")
                continue
            winner = "Draw"
        else:
            winners = {f for f, res in outcomes if res == "Win"}
            losers = {f for f, res in outcomes if res == "Loss"}
            if len(winners) != 1 or winners & losers:
                rep.errors.append(f"Game {gid}: results don't agree on a single winning faction ({sorted(outcomes)}).")
                continue
            winner = next(iter(winners))
            if losers and losers != {"Allies", "Axis"} - winners:
                rep.errors.append(f"Game {gid}: winning faction also has losing rows.")
                continue
        sides = {r["faction"] for r in rows}
        if sides != {"Allies", "Axis"}:
            rep.warnings.append(f"Game {gid}: only {', '.join(sorted(sides))} players are logged.")
        games.append({
            "id": gid,
            "result": winner,
            "players": [
                {k: r[k] for k in ("name", "nation", "faction", "power", "role", "result")}
                for r in rows
            ],
            "dnf": [{k: r[k] for k in ("name", "nation", "faction", "power", "role")} for r in dnf_by_game.get(gid, [])],
            # internal only (removed before publishing): DNF rows as the MMR tab scored them
            "dnf_scored": [{k: r[k] for k in ("name", "nation", "faction", "power", "role", "result")}
                           for r in dnf_by_game.get(gid, []) if r["result"] in ("Win", "Loss", "Draw")],
        })
    ids = [g["id"] for g in games]
    if ids:
        missing = sorted(set(range(1, max(ids) + 1)) - set(ids))
        if missing:
            rep.warnings.append(f"Game_Log: no rows for game(s) {', '.join(map(str, missing))}.")
    return games


# --------------------------------------------------------------------------- MMR tab

RULE_RE = re.compile(
    r"^(Major|Coop|Minor)\s+(W/L|W|L)\s*([<>])\s*10\s*Games\s*=\s*([+\-±]\s*\d+)", re.I)
BONUS_RE = re.compile(r"^(MVP|Winning Draft Captain)\s*=\s*([+\-]?\s*\d+)", re.I)

MMR_HEADERS = {
    "name": ("players", "player"),
    "total": ("total mmr",),
    "allied": ("allied mmr",),
    "axis": ("axis mmr",),
    "major_wins": ("major wins",),
    "games": ("games",),
    "mvp": ("mvp", "mvps"),
    "captain": ("captain win", "captain wins"),
    "penalty": ("penalty", "penalties"),
}


def parse_rules(cells: list[str], rep: Report) -> dict:
    lines: list[str] = []
    table: dict[str, dict[str, dict[str, int]]] = {}
    bonuses: dict[str, int] = {}
    disclaimer = ""
    for c in cells:
        t = str(c or "").strip()
        if not t:
            continue
        if t.upper().startswith("DISCLAIMER"):
            disclaimer = t
            continue
        m = RULE_RE.match(t)
        b = BONUS_RE.match(t)
        if m:
            power = m.group(1).capitalize()
            which = m.group(2).upper()
            band = "under10" if m.group(3) == "<" else "over10"
            val = int(re.sub(r"[^\d]", "", m.group(4)))
            sign = m.group(4).strip()[0]
            slot = table.setdefault(power, {}).setdefault(band, {})
            if which in ("W", "W/L") and sign in "+±":
                slot["W"] = val
            if which in ("L", "W/L") and sign in "-±":
                slot["L"] = -val
        elif b:
            key = "mvp" if b.group(1).upper() == "MVP" else "captain"
            bonuses[key] = int(re.sub(r"\s", "", b.group(2)))
        lines.append(t)
    complete = all(
        table.get(p, {}).get(band, {}).keys() >= {"W", "L"}
        for p in ("Major", "Coop", "Minor") for band in ("under10", "over10"))
    if not complete:
        rep.warnings.append("MMR tab: couldn't read the full points table from the rules text; "
                            "per-game MMR charts are turned off until it reads cleanly.")
    disclaimer_text, tiebreak = disclaimer, ""
    if "\n" in disclaimer:
        parts = [p.strip() for p in disclaimer.split("\n") if p.strip()]
        disclaimer_text, tiebreak = parts[0], " ".join(parts[1:])
    return {
        "disclaimer": disclaimer_text,
        "tiebreak": tiebreak,
        "lines": lines,
        "points": table if complete else None,
        "bonuses": bonuses,
        # Verified against the sheet: a player's first 10 games use the "<10"
        # values and games 11+ use the ">10" values.
        "threshold_note": "Games 1-10 for a player use the <10 values; from the 11th game on, the >10 values apply.",
    }


def parse_mmr(rows: list[list[str]], rep: Report) -> dict:
    found = _find_header(rows, ("name", "total", "allied", "axis", "games"), MMR_HEADERS)
    if not found:
        rep.errors.append("MMR tab: leaderboard header not found (need Players, Total MMR, Allied MMR, Axis MMR, Games).")
        return {"players": [], "summary": {}, "status": {}, "rules": parse_rules([], rep)}
    h_row, cols = found

    # Rules: every text cell above the summary row ("Total Games") or the leaderboard.
    stop = next((i for i, row in enumerate(rows[:h_row]) if "total games" in [_clean(c).casefold() for c in row]), h_row)
    rule_cells = [c for row in rows[:stop] for c in row if _clean(c).casefold() not in ("mmr distribution",)]
    rules = parse_rules(rule_cells, rep)

    # Summary + per-game status row ("Total Games" header with a "Status" row under it).
    summary: dict[str, Any] = {}
    status: dict[int, str] = {}
    for r_i, row in enumerate(rows[:h_row]):
        low = [_clean(c).casefold() for c in row]
        if "total games" in low and r_i + 1 < len(rows):
            nxt = rows[r_i + 1]
            pick = lambda label: nxt[low.index(label)] if label in low and low.index(label) < len(nxt) else ""
            summary = {
                "total_games": _int(pick("total games")),
                "allied_wins": _int(pick("allied wins")),
                "axis_wins": _int(pick("axis wins")),
                "players": _int(pick("players")),
            }
            for c_i, label in enumerate(row):
                m = re.fullmatch(r"Game\s+(\d+)", _clean(label), re.I)
                if m and c_i < len(nxt) and _clean(nxt[c_i]):
                    status[int(m.group(1))] = _clean(nxt[c_i])
            break

    get = lambda r, k: r[cols[k]] if k in cols and cols[k] < len(r) else ""
    players = []
    for i, raw in enumerate(rows[h_row + 1:], start=h_row + 2):
        name = _clean(get(raw, "name"))
        if not name:
            continue
        vals = {k: _num(get(raw, k)) for k in ("total", "allied", "axis", "major_wins", "games", "mvp", "captain", "penalty")}
        bad = [k for k in ("total", "allied", "axis", "games") if vals[k] is None]
        if bad:
            rep.errors.append(f"MMR tab row {i} ({name}): missing number(s) for {', '.join(bad)}.")
            continue
        players.append({
            "name": name,
            "rank": len(players) + 1,
            "total_mmr": vals["total"],
            "allied_mmr": vals["allied"],
            "axis_mmr": vals["axis"],
            "major_wins": vals["major_wins"] or 0,
            "sheet_games": vals["games"],
            "mvp": vals["mvp"] or 0,
            "captain_wins": vals["captain"] or 0,
            "penalty": vals["penalty"] or 0,
        })
    for p in players:
        for k, v in list(p.items()):
            if isinstance(v, float) and v.is_integer():
                p[k] = int(v)
    keys = Counter(name_key(p["name"]) for p in players)
    for k, c in keys.items():
        if c > 1:
            rep.errors.append(f"MMR tab: player '{k}' is listed {c} times.")
    return {"players": players, "summary": summary, "status": status, "rules": rules}


# --------------------------------------------------------------------------- MMR_History_Log

def parse_history(rows: list[list[str]], rep: Report) -> list[dict]:
    found = _find_header(rows, ("ts", "top", "mmr"), {"ts": ("timestamp",), "top": ("top player",), "mmr": ("mmr",)})
    if not found:
        rep.warnings.append("MMR_History_Log: header not found; the Race for #1 chart will be empty.")
        return []
    h_row, cols = found
    out = []
    for raw in rows[h_row + 1:]:
        ts = _clean(raw[cols["ts"]] if cols["ts"] < len(raw) else "")
        top = _clean(raw[cols["top"]] if cols["top"] < len(raw) else "")
        mmr = _num(raw[cols["mmr"]] if cols["mmr"] < len(raw) else "")
        if not ts or not top or mmr is None:
            continue
        m = re.fullmatch(r"Game\s+(\d+)", ts, re.I)
        out.append({"label": ts, "game": int(m.group(1)) if m else None, "top": top,
                    "mmr": int(mmr) if mmr.is_integer() else mmr})
    return out


# --------------------------------------------------------------------------- MMR replay (for per-game charts)

def replay_timelines(games: list[dict], players: list[dict], points: dict | None, rep: Report) -> dict[str, list[dict]]:
    # DNF rows are left out of records, but the MMR tab still scores them,
    # so the replay includes them (flagged) to land on the sheet's numbers.
    """Re-runs each player's Allied/Axis MMR game by game with the sheet's own rules.

    Only kept for a player when the end result equals the MMR tab exactly, so
    the chart can never disagree with the sheet."""
    if not points:
        return {}
    by_key = {name_key(p["name"]): p for p in players}
    state: dict[str, dict] = {}
    timelines: dict[str, list[dict]] = defaultdict(list)
    for g in games:
        rows = [dict(r, dnf=False) for r in g["players"]] + [dict(r, dnf=True) for r in g.get("dnf_scored", [])]
        for row in rows:
            k = name_key(row["name"])
            s = state.setdefault(k, {"Allies": 1000, "Axis": 1000, "n": 0})
            kind = "Coop" if row["role"] == "Co-Op" else row["power"]
            band = "under10" if s["n"] < 10 else "over10"
            delta = 0 if row["result"] == "Draw" else points[kind][band]["W" if row["result"] == "Win" else "L"]
            s[row["faction"]] += delta
            s["n"] += 1
            point = {"game": g["id"], "delta": delta, "allied": s["Allies"], "axis": s["Axis"]}
            if row["dnf"]:
                point["dnf"] = True
            timelines[k].append(point)
    out: dict[str, list[dict]] = {}
    mismatched = []
    for k, tl in timelines.items():
        p = by_key.get(k)
        if not p:
            continue
        if tl[-1]["allied"] == p["allied_mmr"] and tl[-1]["axis"] == p["axis_mmr"]:
            out[p["name"]] = tl
        else:
            mismatched.append(f"{p['name']} (replay {tl[-1]['allied']}/{tl[-1]['axis']}, sheet {p['allied_mmr']}/{p['axis_mmr']})")
    rep.check("MMR replay matches the MMR tab", not mismatched,
              f"{len(out)} of {len(timelines)} players match" + (f"; not matching: {', '.join(mismatched[:6])}" if mismatched else ""))
    if mismatched:
        rep.warnings.append(f"MMR chart hidden for {len(mismatched)} player(s) whose game-by-game replay doesn't land on the sheet's MMR: "
                            + ", ".join(mismatched[:6]) + ("..." if len(mismatched) > 6 else ""))
    return out


# --------------------------------------------------------------------------- cross-checks

def cross_check(games: list[dict], mmr: dict, history: list[dict], rep: Report) -> None:
    players = mmr["players"]
    summary = mmr["summary"]
    status = mmr["status"]
    n_games = len(games)
    allied = sum(1 for g in games if g["result"] == "Allies")
    axis = sum(1 for g in games if g["result"] == "Axis")

    def cmp(name, ours, theirs):
        if theirs is None:
            rep.check(name, True, f"{ours} (sheet value not found)")
            return
        ok = ours == theirs
        rep.check(name, ok, f"Game_Log {ours}, MMR tab {theirs}")
        if not ok:
            rep.warnings.append(f"{name}: Game_Log gives {ours}, the MMR tab shows {theirs}.")

    cmp("Total games", n_games, summary.get("total_games"))
    cmp("Allied wins", allied, summary.get("allied_wins"))
    cmp("Axis wins", axis, summary.get("axis_wins"))
    cmp("Players on the MMR tab", len(players), summary.get("players"))

    label = {"Allies": "Allied W", "Axis": "Axis W", "Draw": "Draw"}
    bad_status = [f"game {g['id']} ({label[g['result']]} vs '{status[g['id']]}')"
                  for g in games if g["id"] in status and status[g["id"]] != label[g["result"]]]
    rep.check("Per-game results match the MMR tab's status row", not bad_status, "; ".join(bad_status[:5]))
    if bad_status:
        rep.warnings.append("Result differs from the MMR tab status row for " + ", ".join(bad_status[:8]) + ".")

    counts: Counter = Counter()
    display: dict[str, str] = {}
    for g in games:
        for r in g["players"] + g.get("dnf_scored", []):
            counts[name_key(r["name"])] += 1
            display.setdefault(name_key(r["name"]), r["name"])
    mmr_keys = {name_key(p["name"]): p for p in players}
    not_on_mmr = sorted(display[k] for k in counts if k not in mmr_keys)
    if not_on_mmr:
        rep.warnings.append(f"{len(not_on_mmr)} Game_Log name(s) have no row on the MMR tab: {', '.join(not_on_mmr[:10])}.")
    mismatch = [f"{p['name']} (Game_Log {counts.get(k, 0)}, MMR tab {p['sheet_games']})"
                for k, p in mmr_keys.items() if counts.get(k, 0) != p["sheet_games"]]
    rep.check("Games played per player match the MMR tab (DNF rows included, as the sheet counts them)", not mismatch,
              f"{len(players) - len(mismatch)} of {len(players)} match")
    if mismatch:
        rep.warnings.append("Games played differ from the MMR tab for: " + ", ".join(mismatch[:10]) + ".")

    # Look-alike names: flagged, never merged.
    all_names = sorted(set(display.values()) | {p["name"] for p in players}, key=str.casefold)
    flagged = set()
    for i, a in enumerate(all_names):
        for b in all_names[i + 1:]:
            ka, kb = name_key(a), name_key(b)
            if ka == kb or (a, b) in flagged:
                continue
            la, lb = loose_key(a), loose_key(b)
            if (la and la == lb) or (min(len(la), len(lb)) >= 6 and _edit1(la, lb)):
                flagged.add((a, b))
                rep.warnings.append(f"Possible same player, kept separate: '{a}' and '{b}'.")

    hist_games = [h for h in history if h["game"] is not None]
    if hist_games and games:
        last = max(h["game"] for h in hist_games)
        rep.check("MMR_History_Log covers the latest game", last >= games[-1]["id"],
                  f"history ends at game {last}, Game_Log at game {games[-1]['id']}")
        if last < games[-1]["id"]:
            rep.warnings.append(f"MMR_History_Log stops at game {last}; Game_Log has game {games[-1]['id']}.")
        top_now = players[0]["name"] if players else None
        latest = max(hist_games, key=lambda h: h["game"])
        if top_now and latest["game"] == games[-1]["id"] and name_key(latest["top"]) != name_key(top_now):
            rep.warnings.append(f"MMR_History_Log says #1 after game {latest['game']} is {latest['top']}, the MMR tab has {top_now} on top.")


# --------------------------------------------------------------------------- top level

def build_season(game_log_rows: list[list[str]], mmr_rows: list[list[str]], history_rows: list[list[str]],
                 *, generated_at: str, season: str = "Season 1", sheet_url: str | None = None) -> tuple[dict, Report]:
    rep = Report()
    counted, dnf = parse_game_log(game_log_rows, rep)
    games = build_games(counted, dnf, rep)
    mmr = parse_mmr(mmr_rows, rep)
    history = parse_history(history_rows, rep)
    if not games:
        rep.errors.append("No games could be read from Game_Log.")
    if not mmr["players"]:
        rep.errors.append("No players could be read from the MMR tab.")
    if games and mmr["players"]:
        cross_check(games, mmr, history, rep)
    timelines = replay_timelines(games, mmr["players"], mmr["rules"]["points"], rep) if games else {}
    for g in games:
        g.pop("dnf_scored", None)

    payload = {
        "schema": SCHEMA_VERSION,
        "season": season,
        "generated_at": generated_at,
        "sheet_url": sheet_url,
        "rules": mmr["rules"],
        "summary": {
            "total_games": len(games),
            "allied_wins": sum(1 for g in games if g["result"] == "Allies"),
            "axis_wins": sum(1 for g in games if g["result"] == "Axis"),
            "draws": sum(1 for g in games if g["result"] == "Draw"),
            "players": len(mmr["players"]),
        },
        "players": mmr["players"],
        "games": games,
        # Only per-game snapshots are published; timestamped re-checks would make the
        # file change (and the site redeploy) without any stats changing.
        "history": [h for h in history if h["game"] is not None],
        "timelines": timelines,
        "notices": rep.warnings[:],
    }
    scan_for_private_data(payload, rep)
    return payload, rep


def scan_for_private_data(payload: dict, rep: Report) -> None:
    text = json.dumps(payload, ensure_ascii=False)
    hits = DISCORD_ID_RE.findall(text)
    if hits:
        rep.errors.append(f"Refusing to publish: {len(hits)} value(s) look like Discord IDs.")


def to_json(payload: dict) -> str:
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
