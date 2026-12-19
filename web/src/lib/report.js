// A game's report, read by the bot from the host's game.log (see DATA_FORMAT.md). Pure, tested.

export const METRICS = [
  { value: "mil", label: "Military", at: 1 },
  { value: "civ", label: "Civilian", at: 0 },
  { value: "dock", label: "Dockyards", at: 2 },
];
export const AXIS_MAJORS = ["Germany", "Italy", "Japan"];
export const ALLIED_MAJORS = ["USA", "UK", "USSR", "France"];
const MAJORS = [...ALLIED_MAJORS, ...AXIS_MAJORS];

/** "Season 1" → "season-1": the reports folder. Same rule as the bot's season_id. */
export const seasonSlug = (name) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
/** An in-game date, "1938-11-09" → "Nov 9, 1938". */
export const gameDay = (iso) => (iso ? day.format(new Date(`${iso}T00:00:00Z`)) : "");

/** Usable report, or null. */
export const validReport = (r) => (r && Array.isArray(r.events) && Array.isArray(r.eco) ? r : null);

const at = (metric) => METRICS.find((m) => m.value === metric).at;
const sum = (e, nations, i) => nations.reduce((n, x) => n + (e.nations[x]?.[i] ?? 0), 0);

/** Factories of each side's majors at every checkpoint. */
export function sideSeries(report, metric) {
  const i = at(metric);
  return report.eco.map((e) => ({
    date: e.date, ts: Date.parse(`${e.date}T00:00:00Z`), label: e.label,
    allies: sum(e, ALLIED_MAJORS, i), axis: sum(e, AXIS_MAJORS, i),
  }));
}

/** Factories of the chosen nations at every checkpoint, keyed n0, n1... (null = 24 factories or fewer in all). */
export function nationSeries(report, metric, nations) {
  const i = at(metric);
  return report.eco.map((e) => ({
    date: e.date, ts: Date.parse(`${e.date}T00:00:00Z`), label: e.label,
    ...Object.fromEntries(nations.map((n, k) => [`n${k}`, e.nations[n]?.[i] ?? null])),
  }));
}

export const MAX_PICKS = 6;
/** Add or remove a nation. Each keeps its slot (its color) until it is removed; a full list is left alone. */
export function togglePick(picks, nation) {
  if (picks.includes(nation)) return picks.map((n) => (n === nation ? null : n));
  const free = picks.indexOf(null);
  if (free >= 0) return picks.map((n, i) => (i === free ? nation : n));
  return picks.length < MAX_PICKS ? [...picks, nation] : picks;
}

/** Checkpoints wide enough apart for a table: each 1 January and the last one. */
export const tableColumns = (report) => report.eco.filter((e, i) => e.date.endsWith("-01-01") || i === report.eco.length - 1);

/** One row per nation in the game: who played it and its count at each column (null = 24 factories or fewer in all). */
export function nationRows(report, players, metric) {
  const i = at(metric), cols = tableColumns(report);
  const by = new Map();
  for (const p of players) {
    if (!by.has(p.nation)) by.set(p.nation, { nation: p.nation, faction: p.faction, players: [] });
    const row = by.get(p.nation);
    if (p.role === "Co-Op") row.players.push(p.name); else row.players.unshift(p.name);
  }
  const rank = (n) => (MAJORS.includes(n) ? 0 : 1);
  return [...by.values()]
    .map((r) => ({ ...r, values: cols.map((e) => e.nations[r.nation]?.[i] ?? null) }))
    .filter((r) => r.values.some((v) => v != null))
    .sort((a, b) => (a.faction === b.faction ? 0 : a.faction === "Allies" ? -1 : 1) || rank(a.nation) - rank(b.nation)
      || Math.max(...b.values.map((v) => v ?? 0)) - Math.max(...a.values.map((v) => v ?? 0)));
}

/** What happened to a place, in words. The date is the first time it changed hands. */
export function placeText(p) {
  if (!p.fell) return "Held";
  const when = p.date ? `Fell ${gameDay(p.date)}` : "Fell";
  if (p.swaps === 2) return `${when}, later retaken`;
  return p.swaps > 2 ? `${when}, changed hands ${p.swaps} times` : when;
}

export function placesByArea(report) {
  const areas = new Map();
  for (const p of report.places || []) {
    if (!areas.has(p.area)) areas.set(p.area, { area: p.area, fell: [], held: [] });
    areas.get(p.area)[p.fell ? "fell" : "held"].push(p);
  }
  for (const a of areas.values()) a.fell.sort((x, y) => (x.date || "").localeCompare(y.date || ""));
  return [...areas.values()];
}

/** Nations with recorded choices, majors first, with who played them. */
export function buildRows(report, players) {
  return Object.entries(report.builds || {})
    .map(([nation, picks]) => {
      const on = players.filter((p) => p.nation === nation);
      return { nation, picks, major: MAJORS.includes(nation), faction: on[0]?.faction || null, players: on.map((p) => p.name) };
    })
    .sort((a, b) => b.major - a.major || (a.major ? MAJORS.indexOf(a.nation) - MAJORS.indexOf(b.nation) : a.nation.localeCompare(b.nation)));
}
