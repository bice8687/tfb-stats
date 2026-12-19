// "Records at stake": what one more game could change for the players on the upcoming roster.
// Pure functions over derive()'s output and upcoming.json, so they can be tested in Node.
// Records use the same rules as the Records page: players on the MMR sheet, DNF rows not counted.
import { nameKey, streaksOf } from "./stats.js";

/** Everyone on the roster, once each: { name, key, nation, faction, coop, p }. */
export function rosterOf(d, u) {
  const seen = new Set();
  const out = [];
  for (const faction of ["Allies", "Axis"]) {
    for (const row of u?.sides?.[faction] || []) {
      const entries = [...(row.mains || []).map((n) => [n, false]), ...(row.coops || []).map((n) => [n, true])];
      for (const [name, coop] of entries) {
        const key = nameKey(name);
        if (!key || name === "Unknown player" || seen.has(key)) continue;
        seen.add(key);
        out.push({ name, key, nation: row.nation, faction, coop, p: d.byKey.get(key) || null });
      }
    }
  }
  return out;
}

/** Highest value of get(p) across players, and who holds it. */
function leader(players, get) {
  let best = 0, who = [];
  for (const p of players) {
    const v = get(p) ?? 0;
    if (v > best) { best = v; who = [p.key]; } else if (v === best && v > 0) who.push(p.key);
  }
  return { best, who };
}

/** The run of consecutive season games a player is on right now (0 if they missed the latest). */
function currentIronRun(p, ids) {
  const set = new Set(p.history.map((h) => h.game));
  let run = 0;
  for (let i = ids.length - 1; i >= 0 && set.has(ids[i]); i--) run++;
  return run;
}
function bestIronRun(p, ids) {
  const set = new Set(p.history.map((h) => h.game));
  let run = 0, best = 0;
  for (const id of ids) { run = set.has(id) ? run + 1 : 0; best = Math.max(best, run); }
  return best;
}

/**
 * Compare a player's value after this game (`next`) with the record.
 * Returns null when it can't reach the record; otherwise how it would change it.
 */
function reach(next, rec, key) {
  if (next < rec.best || next <= 0) return null;
  const sole = rec.who.length === 1 && rec.who[0] === key;
  if (next === rec.best) return { kind: "tie", next, text: `ties the record (${rec.best})` };
  if (sole) return { kind: "extend", next, text: `extends their record to ${next}` };
  return { kind: "break", next, was: rec.best, text: `sets a new record (${next}, was ${rec.best})` };
}

const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/**
 * Records and milestones the upcoming game could change.
 * Each item: { type: "record" | "mmr" | "milestone", who, nation, faction, title, detail, needs, rank }
 *   needs: "win" | "loss" | "play"  (what has to happen)
 * Lower rank sorts first.
 */
export function recordsAtStake(d, u) {
  if (!d || !u) return [];
  const roster = rosterOf(d, u);
  const sheet = d.players.filter((p) => p.onSheet);
  const ids = d.games.map((g) => g.id);
  const items = [];
  const add = (it) => items.push(it);

  const recWinStreak = leader(sheet, (p) => p.streaks.bestWin?.len);
  const recLossStreak = leader(sheet, (p) => p.streaks.worstLoss?.len);
  const recWins = leader(sheet, (p) => p.record.w);
  const recGames = leader(sheet, (p) => p.games);
  const recNations = leader(sheet, (p) => p.nationList.length);
  const recIron = leader(sheet, (p) => bestIronRun(p, ids));

  // #1 on the MMR table. Reach = the biggest single-game gain so far, plus the biggest
  // single-game drop if the current #1 is also playing (they could lose that game).
  const deltas = Object.values(d.raw?.timelines || {}).flat().map((t) => t.delta).filter(Number.isFinite);
  const maxGain = deltas.length ? Math.max(...deltas) : 0;
  const maxDrop = deltas.length ? Math.max(0, -Math.min(...deltas)) : 0;
  // Order: Total MMR, then Major Wins, then name (the same as Sort MMR on the sheet). Decided here
  // too, so #1 is right even when the sheet's hourly sort hasn't run since the last game.
  const byRank = (a, b) => b.total_mmr - a.total_mmr || (b.major_wins || 0) - (a.major_wins || 0) ||
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  const [top = null, second] = sheet.filter((p) => p.total_mmr != null).sort(byRank);
  const level = second && second.total_mmr === top.total_mmr ? second : null;
  const topEntry = top && roster.find((r) => r.key === top.key);

  for (const r of roster) {
    const p = r.p;
    const base = { who: r.name, nation: r.nation, faction: r.faction };

    if (!p || p.games === 0) {
      add({ ...base, type: "milestone", needs: "play", rank: 60, title: "First game", detail: "Debut on the stats sheet" });
      continue;
    }

    // MMR #1
    if (top && p.total_mmr != null && maxGain > 0) {
      if (p.key === top.key) {
        add({ ...base, type: "mmr", needs: "win", rank: 0, title: "Defends #1", detail: level
          ? `Level with ${level.name} at ${p.total_mmr.toLocaleString("en-US")}; ahead on ${(p.major_wins || 0) > (level.major_wins || 0) ? `Major Wins, ${p.major_wins} to ${level.major_wins || 0}` : "name order"}`
          : `Top of the MMR table at ${p.total_mmr.toLocaleString("en-US")}` });
      } else {
        const gap = top.total_mmr - p.total_mmr;
        const opposite = topEntry && topEntry.faction !== r.faction;
        const reachable = maxGain + (opposite ? maxDrop : 0);
        if (gap >= 0 && gap <= reachable) {
          add({
            ...base, type: "mmr", needs: "win", rank: 1, title: "Could take #1",
            detail: `${gap === 0 ? "Level with" : `${gap} MMR behind`} ${top.name}${opposite && gap > maxGain ? ` (needs a win and ${top.name} to lose)` : ""}`,
          });
        }
      }
    }

    // Win streak: only an unbroken current run of wins can reach it.
    const cur = p.streaks.current;
    const curWins = cur?.type === "Win" ? cur.len : 0;
    const ws = reach(curWins + 1, recWinStreak, p.key);
    if (ws && curWins > 0) add({ ...base, type: "record", needs: "win", rank: ws.kind === "tie" ? 12 : 10, change: ws, title: "Longest win streak", detail: `On ${curWins} straight wins; a win ${ws.text}` });

    const w = reach(p.record.w + 1, recWins, p.key);
    if (w) add({ ...base, type: "record", needs: "win", rank: w.kind === "tie" ? 13 : 11, change: w, title: "Most wins", detail: `${p.record.w} wins; a win ${w.text}` });

    const g = reach(p.games + 1, recGames, p.key);
    if (g) add({ ...base, type: "record", needs: "play", rank: g.kind === "tie" ? 15 : 14, change: g, title: "Most games played", detail: `${p.games} games; playing ${g.text}` });

    const ironNow = currentIronRun(p, ids);
    const iron = reach(ironNow + 1, recIron, p.key);
    if (iron && ironNow > 0) add({ ...base, type: "record", needs: "play", rank: iron.kind === "tie" ? 17 : 16, change: iron, title: "Most consecutive games", detail: `Played the last ${ironNow} in a row; playing ${iron.text}` });

    const newNation = !p.nations.has(r.nation);
    if (newNation) {
      const n = reach(p.nationList.length + 1, recNations, p.key);
      if (n) add({ ...base, type: "record", needs: "play", rank: n.kind === "tie" ? 19 : 18, change: n, title: "Most nations played", detail: `First time as ${r.nation}; ${n.text}` });
    }

    // Losing streak, shown as "at risk".
    const curLosses = cur?.type === "Loss" ? cur.len : 0;
    const ls = reach(curLosses + 1, recLossStreak, p.key);
    if (ls && curLosses > 0) add({ ...base, type: "record", needs: "loss", rank: 30, change: ls, title: "Longest losing streak", detail: `Lost the last ${curLosses}; a loss ${ls.text}` });

    // Milestones
    if ((p.games + 1) % 10 === 0) add({ ...base, type: "milestone", needs: "play", rank: 40, title: `${ordinal(p.games + 1)} game`, detail: `${p.games} played so far` });
    if (p.record.w > 0 && (p.record.w + 1) % 10 === 0) add({ ...base, type: "milestone", needs: "win", rank: 41, title: `${ordinal(p.record.w + 1)} win`, detail: `A win makes it ${p.record.w + 1}` });
    if (newNation) add({ ...base, type: "milestone", needs: "play", rank: 50, title: `First time as ${r.nation}`, detail: `${p.nationList.length} nation${p.nationList.length === 1 ? "" : "s"} played before` });
  }

  // Game-wide records
  const biggest = d.games.reduce((a, b) => (b.players.length > a.players.length ? b : a), d.games[0]);
  if (biggest && roster.length > biggest.players.length) {
    add({ type: "record", needs: "play", rank: 20, who: null, change: { kind: "break", next: roster.length, was: biggest.players.length }, title: "Biggest game", detail: `${roster.length} signed up; the record is ${biggest.players.length} (game ${biggest.id})` });
  }
  const factionRuns = streaksOf(d.games.map((g) => ({ game: g.id, result: g.result === "Draw" ? "Draw" : g.result === "Allies" ? "Win" : "Loss" })));
  const run = factionRuns.current;
  if (run) {
    const faction = run.type === "Win" ? "Allies" : "Axis";
    const best = (run.type === "Win" ? factionRuns.bestWin : factionRuns.worstLoss)?.len || 0;
    if (run.len + 1 >= best) {
      const kind = run.len + 1 === best ? "tie" : run.len === best ? "extend" : "break";
      const what = kind === "tie" ? `ties the record (${best})` : kind === "extend" ? `extends the record to ${run.len + 1}` : `sets a new record (${run.len + 1})`;
      add({ type: "record", needs: "win", rank: 21, who: null, faction, change: { kind, next: run.len + 1, was: best }, title: `Longest ${faction === "Allies" ? "Allied" : "Axis"} run`, detail: `${faction} have won the last ${run.len}; ${faction === "Allies" ? "an Allied" : "an Axis"} win ${what}` });
    }
  }

  return items.sort((a, b) => a.rank - b.rank || (a.who || "").localeCompare(b.who || ""));
}
