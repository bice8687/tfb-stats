// Who plays well together. Pure functions over derive()'s output, tested.
// Everyone on a side shares its result, so a duo's win rate mostly says how often that side wins.
// Each record is therefore shown next to `expected`: the side's win rate over the season, weighted
// by how many of the duo's decided games were on each side.
import { nameKey, winRate } from "./stats.js";

export const MIN_DUO = 5;        // decided games together before a profile compares them
export const MIN_DUO_BOARD = 10; // …and before a duo can be on the Hall of Fame board
export const MIN_PARTNERS = 3;   // same nation (main and co-op) is much rarer

const add = (rec, result) => { if (result === "Win") rec.w++; else if (result === "Loss") rec.l++; else if (result === "Draw") rec.d++; };

function finish(d, x) {
  const decided = x.w + x.l;
  const rate = { Allies: winRate(d.factionTotals.Allies), Axis: winRate(d.factionTotals.Axis) };
  const expected = decided ? (x.sides.Allies * (rate.Allies ?? 0) + x.sides.Axis * (rate.Axis ?? 0)) / decided : null;
  const wr = winRate(x);
  return { ...x, games: x.w + x.l + x.d, decided, wr, expected, diff: wr == null ? null : wr - expected };
}

/** Every same-side pair: { a, b, w, l, d, games, decided, wr, expected, diff, partners: {w,l,d} }. */
export function allDuos(d) {
  const pairs = new Map();
  for (const g of d.games) {
    for (const faction of ["Allies", "Axis"]) {
      const rows = g.players.filter((r) => r.faction === faction);
      for (let i = 0; i < rows.length; i++) {
        for (let k = i + 1; k < rows.length; k++) {
          const [ra, rb] = [rows[i], rows[k]].sort((x, y) => (nameKey(x.name) < nameKey(y.name) ? -1 : 1));
          const a = nameKey(ra.name), b = nameKey(rb.name);
          if (a === b) continue;
          const id = `${a}\n${b}`;
          if (!pairs.has(id)) pairs.set(id, { a, b, w: 0, l: 0, d: 0, sides: { Allies: 0, Axis: 0 }, partners: { w: 0, l: 0, d: 0 } });
          const x = pairs.get(id);
          add(x, ra.result);
          if (ra.result !== "Draw") x.sides[faction]++;
          if (ra.nation === rb.nation) add(x.partners, ra.result);
        }
      }
    }
  }
  return [...pairs.values()].map((x) => finish(d, x));
}

const order = (x, y) => y.games - x.games || (y.wr ?? 0) - (x.wr ?? 0);

/** One player's teammates, most games together first. `p` is the teammate. */
export function teammatesOf(d, player, duos = allDuos(d)) {
  return duos.filter((x) => x.a === player.key || x.b === player.key)
    .map((x) => ({ ...x, p: d.byKey.get(x.a === player.key ? x.b : x.a) }))
    .sort((x, y) => order(x, y) || x.p.name.localeCompare(y.p.name));
}

/** Duos furthest above (or below) what their sides usually win. */
export function duoBoard(d, { worst = false, min = MIN_DUO_BOARD, limit = 5, duos = allDuos(d) } = {}) {
  return duos.filter((x) => x.decided >= min && (worst ? x.diff < 0 : x.diff > 0))
    .sort((x, y) => (worst ? x.diff - y.diff : y.diff - x.diff) || y.decided - x.decided || x.a.localeCompare(y.a) || x.b.localeCompare(y.b))
    .slice(0, limit).map((x) => ({ ...x, pa: d.byKey.get(x.a), pb: d.byKey.get(x.b) }));
}

/** Pairs who shared a nation most often, as main and co-op. */
export function partnerBoard(d, { min = MIN_PARTNERS, limit = 5, duos = allDuos(d) } = {}) {
  const n = (r) => r.w + r.l + r.d;
  return duos.filter((x) => n(x.partners) >= min)
    .sort((x, y) => n(y.partners) - n(x.partners) || (winRate(y.partners) ?? 0) - (winRate(x.partners) ?? 0) || x.a.localeCompare(y.a))
    .slice(0, limit).map((x) => ({ ...x, pa: d.byKey.get(x.a), pb: d.byKey.get(x.b) }));
}
