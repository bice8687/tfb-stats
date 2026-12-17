// Derived statistics, computed in the browser from season.json.
// Rules (from the site spec):
//   * Game_Log is the source for results, win rates, nations, roles, streaks.
//   * The MMR tab is the source for MMR, rank, Major Wins, MVPs, captain wins, penalties.
//   * Win rate = W / (W + L). Draws are excluded from the rate. DNF rows are not games played.
//   * Best/Worst lists: at least 10 games overall, or 3 for one nation, faction or power level.

export const MIN_GAMES_OVERALL = 10;
export const MIN_GAMES_SPLIT = 3;

export function nameKey(name) {
  return String(name ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}

export const kindOf = (row) => (row.role === "Co-Op" ? "Coop" : row.power); // Major | Coop | Minor
export const KIND_LABEL = { Major: "Major", Coop: "Co-op", Minor: "Minor" };

const blank = () => ({ w: 0, l: 0, d: 0 });
export const played = (r) => r.w + r.l + r.d;
export const winRate = (r) => (r.w + r.l ? r.w / (r.w + r.l) : null);

function tally(rec, result) {
  if (result === "Win") rec.w++;
  else if (result === "Loss") rec.l++;
  else if (result === "Draw") rec.d++;
}

/** Longest and current runs of wins and losses. A draw ends either run. */
export function streaksOf(results) {
  let bestW = { len: 0 }, bestL = { len: 0 };
  let run = null;
  for (const r of results) {
    if (r.result === "Draw") { run = null; continue; }
    if (run && run.type === r.result) { run.len++; run.to = r.game; }
    else run = { type: r.result, len: 1, from: r.game, to: r.game };
    if (run.type === "Win" && run.len > bestW.len) bestW = { ...run };
    if (run.type === "Loss" && run.len > bestL.len) bestL = { ...run };
  }
  const last = results[results.length - 1];
  const current = !last || last.result === "Draw" ? null : run && { ...run };
  return { bestWin: bestW.len ? bestW : null, worstLoss: bestL.len ? bestL : null, current };
}

export function derive(data) {
  const games = [...(data.games || [])].sort((a, b) => a.id - b.id);
  const sheetPlayers = data.players || [];
  const timelines = data.timelines || {};

  const byKey = new Map();
  const ensure = (name) => {
    const k = nameKey(name);
    if (!byKey.has(k)) {
      byKey.set(k, {
        name, key: k, rank: null, onSheet: false,
        total_mmr: null, allied_mmr: null, axis_mmr: null, major_wins: 0, sheet_games: 0,
        mvp: 0, captain_wins: 0, penalty: 0,
        record: blank(), faction: { Allies: blank(), Axis: blank() },
        kind: { Major: blank(), Coop: blank(), Minor: blank() },
        nations: new Map(), history: [], dnf: [],
      });
    }
    return byKey.get(k);
  };
  for (const p of sheetPlayers) Object.assign(ensure(p.name), p, { onSheet: true, name: p.name });

  const nations = new Map();
  const factionTotals = { Allies: blank(), Axis: blank() };
  for (const g of games) {
    if (g.result === "Allies") { factionTotals.Allies.w++; factionTotals.Axis.l++; }
    else if (g.result === "Axis") { factionTotals.Axis.w++; factionTotals.Allies.l++; }
    else { factionTotals.Allies.d++; factionTotals.Axis.d++; }

    for (const row of g.players) {
      const p = ensure(row.name);
      const kind = kindOf(row);
      tally(p.record, row.result);
      tally(p.faction[row.faction], row.result);
      tally(p.kind[kind], row.result);
      if (!p.nations.has(row.nation)) p.nations.set(row.nation, { nation: row.nation, faction: row.faction, ...blank() });
      tally(p.nations.get(row.nation), row.result);
      p.history.push({ game: g.id, nation: row.nation, faction: row.faction, kind, result: row.result });

      if (!nations.has(row.nation)) nations.set(row.nation, { nation: row.nation, faction: row.faction, ...blank(), byKind: { Major: blank(), Coop: blank(), Minor: blank() }, rows: 0, gameIds: new Set() });
      const n = nations.get(row.nation);
      n.rows++;
      tally(n.byKind[kind], row.result);
      // A nation's own record counts each game once, however many players shared it.
      if (!n.gameIds.has(g.id)) { n.gameIds.add(g.id); tally(n, row.result); }
    }
    for (const row of g.dnf || []) ensure(row.name).dnf.push({ game: g.id, nation: row.nation });
  }

  const players = [...byKey.values()];
  for (const p of players) {
    p.games = played(p.record);
    p.wr = winRate(p.record);
    p.streaks = streaksOf(p.history);
    p.nationList = [...p.nations.values()].sort((a, b) => played(b) - played(a) || a.nation.localeCompare(b.nation));
    p.timeline = timelines[p.name] || null;
    p.majorGames = played(p.kind.Major);
  }
  players.sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.name.localeCompare(b.name));

  // #1 history: only "Game N" rows are per-game snapshots; later timestamped rows that
  // repeat the last state are kept for "last checked" but not plotted as new points.
  const history = (data.history || []).filter((h) => h.game != null).sort((a, b) => a.game - b.game);
  const topCounts = new Map();
  let reign = null, bestReign = null;
  for (const h of history) {
    topCounts.set(h.top, (topCounts.get(h.top) || 0) + 1);
    if (reign && nameKey(reign.name) === nameKey(h.top)) { reign.len++; reign.to = h.game; }
    else reign = { name: h.top, len: 1, from: h.game, to: h.game };
    if (!bestReign || reign.len > bestReign.len) bestReign = { ...reign };
  }

  return {
    raw: data,
    games,
    gameById: new Map(games.map((g) => [g.id, g])),
    players,
    byKey,
    nations: [...nations.values()].sort((a, b) => b.rows - a.rows),
    factionTotals,
    history,
    topCounts: [...topCounts.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n),
    bestReign,
  };
}

export function findPlayer(d, name) {
  return d.byKey.get(nameKey(name)) || null;
}

/** Ranked list for Best/Worst boards. `get(p)` returns a {w,l,d} record. */
export function rateBoard(players, get, { min, worst = false, limit = 5 }) {
  return players
    .map((p) => ({ p, rec: get(p) }))
    .filter(({ rec }) => rec && rec.w + rec.l >= min)
    .map((x) => ({ ...x, wr: winRate(x.rec), n: x.rec.w + x.rec.l }))
    .sort((a, b) => (worst ? a.wr - b.wr : b.wr - a.wr) || b.n - a.n || a.p.name.localeCompare(b.p.name))
    .slice(0, limit);
}

/** Histogram + fitted normal curve for a list of values. */
export function histogram(values, width = 50) {
  if (!values.length) return { bins: [], mean: 0, sd: 0 };
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const sd = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length);
  const lo = Math.floor(Math.min(...values) / width) * width;
  const hi = Math.floor(Math.max(...values) / width) * width;
  const bins = [];
  for (let x = lo; x <= hi; x += width) {
    const count = values.filter((v) => v >= x && v < x + width).length;
    const mid = x + width / 2;
    const curve = sd > 0 ? (values.length * width) / (sd * Math.sqrt(2 * Math.PI)) * Math.exp(-((mid - mean) ** 2) / (2 * sd * sd)) : 0;
    bins.push({ from: x, to: x + width - 1, label: `${x}`, count, curve: Math.round(curve * 10) / 10 });
  }
  return { bins, mean, sd };
}

/** Round a y-axis range out to tidy steps (25/50/100...). */
export function niceDomain(values, pad = 10) {
  if (!values.length) return [0, 1];
  const lo = Math.min(...values) - pad, hi = Math.max(...values) + pad;
  const span = hi - lo;
  const step = span <= 150 ? 25 : span <= 400 ? 50 : 100;
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}

// ---- Activity and dates ----------------------------------------------------

export const INACTIVE_DAYS = 30;
const DAY = 86_400_000;

/**
 * When a player last played: { game, date, before }.
 * date is that game's date; if it has none (early games), it's the first later game that has
 * one and before = true, meaning "played before this date". date is null if nothing is dated.
 */
export function lastPlayed(d, p) {
  const last = p.history[p.history.length - 1];
  if (!last) return null;
  const g = d.gameById.get(last.game);
  if (g?.date) return { game: last.game, date: g.date, before: false };
  const later = d.games.find((x) => x.id > last.game && x.date);
  return { game: last.game, date: later?.date || null, before: Boolean(later) };
}

/** True when the player's last game is known to be more than `days` ago. Unknown dates count as active. */
export function isInactive(lp, now = Date.now(), days = INACTIVE_DAYS) {
  const ms = lp?.date ? Date.parse(lp.date) : NaN;
  return Number.isFinite(ms) && now - ms > days * DAY;
}

/** Game IDs (in order) that have no date yet. Charts use real dates only when this is empty. */
export function undatedGames(d, ids = d.games.map((g) => g.id)) {
  return ids.filter((id) => !d.gameById.get(id)?.date);
}

// ---- Head-to-head -----------------------------------------------------------

/**
 * Every game two players both played (DNF rows aren't games played).
 * together: A's record when on the same side. against: A's record when on opposite sides.
 */
export function headToHead(d, a, b) {
  const together = blank(), against = blank();
  const games = [];
  if (!a || !b || a.key === b.key) return { together, against, games };
  for (const g of d.games) {
    const ra = g.players.find((r) => nameKey(r.name) === a.key);
    const rb = g.players.find((r) => nameKey(r.name) === b.key);
    if (!ra || !rb) continue;
    const same = ra.faction === rb.faction;
    tally(same ? together : against, ra.result);
    games.push({ game: g.id, date: g.date || null, same, a: ra, b: rb, result: ra.result });
  }
  return { together, against, games };
}

// ---- Leaderboard splits -------------------------------------------------------

/** A player's record for one split: "" overall, "Allies"/"Axis", "Major"/"Coop"/"Minor", or "n:<Nation>". */
export function splitRecord(p, split) {
  if (!split) return p.record;
  if (split === "Allies" || split === "Axis") return p.faction[split];
  if (split in p.kind) return p.kind[split];
  if (split.startsWith("n:")) {
    const n = p.nations.get(split.slice(2));
    return n ? { w: n.w, l: n.l, d: n.d } : blank();
  }
  return p.record;
}

export function splitLabel(split) {
  if (!split) return "all games";
  if (split === "Allies" || split === "Axis") return `games as ${split}`;
  if (split === "Major") return "games as a major main";
  if (split === "Coop") return "games as a co-op";
  if (split === "Minor") return "games as a minor";
  return `games as ${split.slice(2)}`;
}
