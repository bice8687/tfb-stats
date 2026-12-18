// The Next game card's "Scouting report". Pure functions over derive()'s output and upcoming.json, tested.
import { played } from "./stats.js";
import { rosterOf } from "./stakes.js";
import { allDuos } from "./teammates.js";

const none = () => ({ w: 0, l: 0, d: 0 });

/** One row per rostered player: past games on this nation and side, recent form and MMR on the side. */
export function scoutRows(d, u) {
  return rosterOf(d, u).map((r) => {
    const p = r.p;
    const nation = p?.nations.get(r.nation) || none();
    return {
      ...r,
      games: p?.games || 0,
      nationRec: nation, nationGames: played(nation),
      sideRec: p?.faction[r.faction] || none(),
      sideMmr: p ? p[r.faction === "Allies" ? "allied_mmr" : "axis_mmr"] : null,
      form: p?.history.slice(-5) || [],
    };
  });
}

/** Totals for one side. Players with no MMR yet are left out of the average and counted in `unranked`. */
export function sideOutlook(rows, faction) {
  const own = rows.filter((r) => r.faction === faction);
  const mmr = own.map((r) => r.sideMmr).filter((x) => x != null);
  return {
    players: own.length,
    unranked: own.length - mmr.length,
    avgMmr: mmr.length ? mmr.reduce((s, x) => s + x, 0) / mmr.length : null,
    avgGames: own.length ? own.reduce((s, r) => s + r.games, 0) / own.length : null,
    newToNation: own.filter((r) => !r.nationGames).length,
  };
}

/** Pairs on the same side of this roster who have played together most. */
export function reunions(d, u, { min = 3, limit = 3 } = {}) {
  const roster = new Map(rosterOf(d, u).map((r) => [r.key, r]));
  const out = { Allies: [], Axis: [] };
  for (const x of allDuos(d).sort((a, b) => b.games - a.games || (b.wr ?? 0) - (a.wr ?? 0) || a.a.localeCompare(b.a))) {
    const a = roster.get(x.a), b = roster.get(x.b);
    if (!a || !b || a.faction !== b.faction || x.games < min) continue;
    if (out[a.faction].length < limit) out[a.faction].push({ ...x, pa: a.p, pb: b.p });
  }
  return out;
}
