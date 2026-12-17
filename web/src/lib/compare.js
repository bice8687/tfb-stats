// Side-by-side player comparison. Pure, so it can be tested in Node.
// Rules: a row is only marked "better" when the values differ and, for rates, both players
// have the minimum sample (MIN_GAMES_OVERALL overall, MIN_GAMES_SPLIT for one side/role/nation).
import { MIN_GAMES_OVERALL, MIN_GAMES_SPLIT, nameKey, played, winRate } from "./stats.js";

/** Average Allied/Axis MMR change per game from the bot's replay. null if there's no replay. */
export function avgMmrChange(p) {
  const rows = (p.timeline || []).filter((t) => !t.dnf && Number.isFinite(t.delta));
  if (!rows.length) return null;
  return { avg: rows.reduce((s, t) => s + t.delta, 0) / rows.length, n: rows.length };
}

/** Personal bests from the replay and game history. */
export function personalRecords(p) {
  const tl = (p.timeline || []).filter((t) => !t.dnf);
  const byDelta = [...tl].sort((x, y) => y.delta - x.delta);
  const peak = (key) => tl.reduce((best, t) => (best == null || t[key] > best[key] ? t : best), null);
  const nations = p.nationList.filter((n) => n.w + n.l >= MIN_GAMES_SPLIT)
    .map((n) => ({ ...n, wr: winRate(n), decided: n.w + n.l }))
    .sort((x, y) => y.wr - x.wr || y.decided - x.decided);
  return {
    peakAllied: peak("allied"),
    peakAxis: peak("axis"),
    bestGame: byDelta[0] && byDelta[0].delta > 0 ? byDelta[0] : null,
    worstGame: byDelta.length && byDelta[byDelta.length - 1].delta < 0 ? byDelta[byDelta.length - 1] : null,
    bestNation: nations[0] || null,
    avg: avgMmrChange(p),
  };
}

const rate = (rec, min) => ({ value: winRate(rec), n: rec ? rec.w + rec.l : 0, min, rec });

/**
 * Rows for the comparison table. Each: { key, group, label, a, b, kind, better }
 *   kind: "num" (higher is better), "low" (lower is better), "rate" ({value, n, min}), "info" (never marked)
 *   better: "a" | "b" | null
 */
export function compareRows(a, b) {
  const avgA = avgMmrChange(a), avgB = avgMmrChange(b);
  const rows = [
    { key: "rank", group: "Standing", label: "Rank", a: a.rank, b: b.rank, kind: "low" },
    { key: "total", group: "Standing", label: "Total MMR", a: a.total_mmr, b: b.total_mmr, kind: "num" },
    { key: "allied", group: "Standing", label: "Allied MMR", a: a.allied_mmr, b: b.allied_mmr, kind: "num" },
    { key: "axis", group: "Standing", label: "Axis MMR", a: a.axis_mmr, b: b.axis_mmr, kind: "num" },
    { key: "avg", group: "Standing", label: "Avg MMR change / game", a: avgA && { value: avgA.avg, n: avgA.n }, b: avgB && { value: avgB.avg, n: avgB.n }, kind: "avg" },
    { key: "games", group: "Record", label: "Games played", a: a.games, b: b.games, kind: "info" },
    { key: "record", group: "Record", label: "W-L-D", a: a.record, b: b.record, kind: "info" },
    { key: "wr", group: "Record", label: "Win rate", a: rate(a.record, MIN_GAMES_OVERALL), b: rate(b.record, MIN_GAMES_OVERALL), kind: "rate" },
    { key: "wrA", group: "Record", label: "As Allies", a: rate(a.faction.Allies, MIN_GAMES_SPLIT), b: rate(b.faction.Allies, MIN_GAMES_SPLIT), kind: "rate" },
    { key: "wrX", group: "Record", label: "As Axis", a: rate(a.faction.Axis, MIN_GAMES_SPLIT), b: rate(b.faction.Axis, MIN_GAMES_SPLIT), kind: "rate" },
    { key: "wrM", group: "Record", label: "As a major main", a: rate(a.kind.Major, MIN_GAMES_SPLIT), b: rate(b.kind.Major, MIN_GAMES_SPLIT), kind: "rate" },
    { key: "wrC", group: "Record", label: "As a co-op", a: rate(a.kind.Coop, MIN_GAMES_SPLIT), b: rate(b.kind.Coop, MIN_GAMES_SPLIT), kind: "rate" },
    { key: "wrN", group: "Record", label: "As a minor", a: rate(a.kind.Minor, MIN_GAMES_SPLIT), b: rate(b.kind.Minor, MIN_GAMES_SPLIT), kind: "rate" },
    { key: "streak", group: "Record", label: "Longest win streak", a: a.streaks.bestWin?.len || 0, b: b.streaks.bestWin?.len || 0, kind: "num" },
    { key: "nations", group: "Record", label: "Nations played", a: a.nationList.length, b: b.nationList.length, kind: "info" },
    { key: "majw", group: "Awards", label: "Major wins", a: a.major_wins, b: b.major_wins, kind: "num" },
    { key: "mvp", group: "Awards", label: "MVPs", a: a.mvp, b: b.mvp, kind: "num" },
    { key: "cap", group: "Awards", label: "Captain wins", a: a.captain_wins, b: b.captain_wins, kind: "num" },
    { key: "pen", group: "Awards", label: "MMR penalties", a: Math.abs(a.penalty || 0), b: Math.abs(b.penalty || 0), kind: "low" },
  ];
  for (const r of rows) r.better = betterOf(r);
  return rows;
}

export function betterOf(r) {
  if (r.kind === "info") return null;
  if (r.kind === "rate") {
    if (r.a.n < r.a.min || r.b.n < r.b.min || r.a.value == null || r.b.value == null || r.a.value === r.b.value) return null;
    return r.a.value > r.b.value ? "a" : "b";
  }
  if (r.kind === "avg") {
    if (!r.a || !r.b || r.a.n < MIN_GAMES_SPLIT || r.b.n < MIN_GAMES_SPLIT || r.a.value === r.b.value) return null;
    return r.a.value > r.b.value ? "a" : "b";
  }
  if (r.a == null || r.b == null || r.a === r.b) return null;
  if (r.kind === "low") return r.a < r.b ? "a" : "b";
  return r.a > r.b ? "a" : "b";
}

/** Every nation either player has played, with both records. */
export function nationRows(a, b) {
  const names = new Set([...a.nations.keys(), ...b.nations.keys()]);
  const blank = { w: 0, l: 0, d: 0 };
  return [...names].map((nation) => {
    const ra = a.nations.get(nation) || { ...blank, faction: b.nations.get(nation).faction };
    const rb = b.nations.get(nation) || { ...blank, faction: ra.faction };
    const row = { nation, faction: ra.faction, a: rate(ra, MIN_GAMES_SPLIT), b: rate(rb, MIN_GAMES_SPLIT), kind: "rate" };
    row.better = betterOf(row);
    row.total = played(ra) + played(rb);
    return row;
  }).sort((x, y) => y.total - x.total || x.nation.localeCompare(y.nation));
}

/**
 * Each side's strength going into a game, from the replay: the average Allied (or Axis) MMR its
 * players had before the game, and the MMR the side gained or lost in it. Players without a
 * replay (or DNF rows) are left out and counted in `missing`.
 */
export function sideStrength(d, g) {
  const out = {};
  for (const f of ["Allies", "Axis"]) {
    const key = f === "Allies" ? "allied" : "axis";
    const rows = g.players.filter((r) => r.faction === f);
    const pre = [], deltas = [];
    for (const r of rows) {
      const t = d.byKey.get(nameKey(r.name))?.timeline?.find((x) => x.game === g.id);
      if (!t || t.dnf || !Number.isFinite(t.delta)) continue;
      pre.push(t[key] - t.delta);
      deltas.push(t.delta);
    }
    out[f] = {
      players: rows.length,
      counted: pre.length,
      missing: rows.length - pre.length,
      avgBefore: pre.length ? pre.reduce((s, x) => s + x, 0) / pre.length : null,
      net: deltas.reduce((s, x) => s + x, 0),
    };
  }
  return out;
}
