// X-axis settings shared by the per-game charts. Charts are spaced by real date only when every
// game in them has one; until then they're spaced by game number (early games have no date).
const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

export function gameAxis(byDate) {
  return byDate
    ? { dataKey: "ts", type: "number", scale: "time", domain: ["dataMin", "dataMax"], tickFormatter: (ms) => shortDate.format(ms) }
    : { dataKey: "label" };
}

/** Adds date fields to chart points that carry a `game` id. */
export function withDates(points, gameById) {
  return points.map((t) => {
    const date = gameById.get(t.game)?.date || null;
    return { ...t, label: `G${t.game}`, date, ts: date ? Date.parse(date) : null };
  });
}
