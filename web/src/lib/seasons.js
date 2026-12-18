// Finished seasons. The bot saves each one as data/seasons/<id>.json and lists it in
// data/seasons/index.json. The whole site can show an archived season: its pages live under
// /season/<id>/…, with the router's basename moved there, so every link stays in that season.
// Pure functions, tested.

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** "/tfb-stats/season/season-1/player/X" → "season-1"; null on the live season. */
export function seasonFromPath(pathname, base) {
  if (!pathname.startsWith(base)) return null;
  const [word, id] = pathname.slice(base.length).split("/");
  return word === "season" && ID.test(id || "") ? id : null;
}

/** Where a season's pages start: base itself for the live season (null). Always ends in "/". */
export const seasonBase = (base, id) => (id ? `${base}season/${id}/` : base);

/** Readable rows of index.json, newest first. Anything malformed is dropped. */
export function seasonRows(index) {
  const rows = Array.isArray(index?.seasons) ? index.seasons : [];
  return rows.filter((s) => s && ID.test(s.id || "") && s.season && s.id !== "index").reverse();
}

/** The season on show, in the same shape as an index.json row. */
export function seasonSummary(d) {
  const dates = d.games.map((g) => g.date).filter(Boolean);
  const { Allies, Axis } = d.factionTotals;
  const sheet = d.players.filter((p) => p.onSheet);
  return {
    season: d.raw.season,
    first_date: d.games[0]?.date || null, // unknown if the first game has no date
    last_date: dates[dates.length - 1] || null,
    total_games: d.games.length,
    allied_wins: Allies.w,
    axis_wins: Axis.w,
    draws: Allies.d,
    players: sheet.length,
    podium: sheet.slice(0, 3).map((p) => ({ name: p.name, total_mmr: p.total_mmr })),
  };
}
