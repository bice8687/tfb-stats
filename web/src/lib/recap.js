// "Records broken": what a logged game actually changed. Works out the records at stake from the
// games before it (stakes.js), then keeps the ones the result made happen. #1 changes come from
// the sheet's MMR_History_Log, not from a guess.
import { derive, nameKey } from "./stats.js";
import { recordsAtStake } from "./stakes.js";

/** A logged game's players in upcoming.json's shape, so stakes.js can read it. */
export function rosterFromGame(g) {
  const sides = { Allies: [], Axis: [] };
  for (const faction of ["Allies", "Axis"]) {
    const by = new Map();
    for (const r of g.players.filter((x) => x.faction === faction)) {
      if (!by.has(r.nation)) by.set(r.nation, { nation: r.nation, power: r.power, mains: [], coops: [] });
      by.get(r.nation)[r.role === "Co-Op" ? "coops" : "mains"].push(r.name);
    }
    sides[faction] = [...by.values()];
  }
  return { active: false, sides };
}

/** Past-tense wording for a record that changed. */
export function doneText(it) {
  const c = it.change;
  if (!c) return "";
  if (c.kind === "tie") return `Tied the record (${c.next})`;
  if (c.kind === "extend") return it.who ? `Extended their record to ${c.next}` : `Extended the record to ${c.next}`;
  return c.was ? `New record: ${c.next} (was ${c.was})` : `New record: ${c.next}`;
}

export function recordsSetIn(d, gameId) {
  const g = d.gameById.get(gameId);
  if (!g || !d.raw) return [];
  const before = derive({ ...d.raw, games: d.games.filter((x) => x.id < gameId), history: [], timelines: {} });
  const resultOf = (name) => g.players.find((r) => nameKey(r.name) === nameKey(name))?.result;
  const out = recordsAtStake(before, rosterFromGame(g)).filter((it) => {
    if (it.type === "mmr") return false;
    if (!it.who) return it.needs === "play" || g.result === it.faction;
    const r = resultOf(it.who);
    return it.needs === "play" ? Boolean(r) : it.needs === "win" ? r === "Win" : r === "Loss";
  }).map((it) => ({ ...it, done: doneText(it) }));

  const now = d.history.find((h) => h.game === gameId);
  const prev = [...d.history].reverse().find((h) => h.game < gameId);
  if (now && prev && nameKey(now.top) !== nameKey(prev.top)) {
    out.unshift({ type: "mmr", who: now.top, rank: 0, title: "Took #1", done: `From ${prev.top}, at ${now.mmr.toLocaleString("en-US")} MMR`, needs: "win" });
  }
  return out;
}
