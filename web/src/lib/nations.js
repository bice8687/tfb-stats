// Nation pages. Pure functions over derive()'s output, tested.
// A nation's own win rate is nearly its side's win rate, because most nations are in every game.
// So these focus on who played it, and always give the side's record in the same games.
import { MIN_GAMES_SPLIT, kindOf, nameKey, played, winRate } from "./stats.js";

export function findNation(d, name) {
  const key = nameKey(name);
  return d.nations.find((n) => nameKey(n.nation) === key) || null;
}

/** Players who used this nation: { p, rec, games, wr, kinds, last }, most games first. */
export function pilotsOf(d, nation) {
  return d.players.filter((p) => p.nations.has(nation)).map((p) => {
    const rec = p.nations.get(nation);
    const own = p.history.filter((h) => h.nation === nation);
    const kinds = {};
    for (const h of own) kinds[h.kind] = (kinds[h.kind] || 0) + 1;
    return { p, rec, games: played(rec), wr: winRate(rec), kinds, last: own[own.length - 1].game };
  }).sort((a, b) => b.games - a.games || (b.wr ?? 0) - (a.wr ?? 0) || a.p.name.localeCompare(b.p.name));
}

/** Best result on the nation with enough decided games; null if nobody has them. */
export function bestPilot(pilots, min = MIN_GAMES_SPLIT) {
  return pilots.filter((x) => x.p.onSheet && x.rec.w + x.rec.l >= min)
    .sort((a, b) => b.wr - a.wr || (b.rec.w + b.rec.l) - (a.rec.w + a.rec.l) || a.p.name.localeCompare(b.p.name))[0] || null;
}

/** The nation's games in order: { id, date, result, rows } with everyone who played it. */
export function nationGames(d, nation) {
  return d.games.map((g) => ({ g, rows: g.players.filter((r) => r.nation === nation) }))
    .filter((x) => x.rows.length)
    .map(({ g, rows }) => ({
      id: g.id, date: g.date || null, result: rows[0].result,
      rows: rows.map((r) => ({ name: r.name, kind: kindOf(r) })).sort((a, b) => (a.kind === "Coop") - (b.kind === "Coop")),
    }));
}

/** One row per nation for the Nations page. */
export function nationTable(d) {
  return d.nations.map((n) => {
    const pilots = pilotsOf(d, n.nation);
    return {
      nation: n.nation, faction: n.faction, rec: { w: n.w, l: n.l, d: n.d }, games: played(n), slots: n.rows,
      major: played(n.byKind.Major) > 0, pilots: pilots.length, most: pilots[0], best: bestPilot(pilots),
    };
  });
}
