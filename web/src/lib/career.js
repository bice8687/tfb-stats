// A player's season as a short list of firsts and milestones. Pure, tested.
const MARKS = [10, 20, 30, 40, 50];

/** Oldest first: { game, title, detail? }. Several can share a game. DNF rows aren't games played. */
export function careerOf(d, p) {
  const out = [];
  const add = (game, title, detail) => out.push({ game, title, detail });
  const h = p.history;
  if (!h.length) return out;
  const as = (x) => `${x.nation}, ${x.faction}`;

  add(h[0].game, "First game", `${as(h[0])} · ${h[0].result}`);
  const win = h.find((x) => x.result === "Win");
  if (win) add(win.game, "First win", as(win));
  const major = h.find((x) => x.kind === "Major");
  if (major && major !== h[0]) add(major.game, "First game as a major", as(major));
  const majorWin = h.find((x) => x.kind === "Major" && x.result === "Win");
  if (majorWin && majorWin !== win) add(majorWin.game, "First win as a major", as(majorWin));
  for (const n of MARKS) if (h.length >= n) add(h[n - 1].game, `${n}th game`);
  const wins = h.filter((x) => x.result === "Win");
  for (const n of MARKS) if (wins.length >= n) add(wins[n - 1].game, `${n}th win`);

  const top = d.history.find((x) => x.top.trim().toLowerCase() === p.name.trim().toLowerCase());
  if (top) add(top.game, "First time at #1", `${top.mmr.toLocaleString("en-US")} MMR`);
  const s = p.streaks.bestWin;
  if (s && s.len >= 3) add(s.to, `${s.len} wins in a row`, `Best streak, from game ${s.from}`);

  // Allied + Axis from the replay. Bonuses and penalties have no game number, so they can't be in it.
  const t = (p.timeline || []).filter((x) => Number.isFinite(x.allied) && Number.isFinite(x.axis));
  if (t.length > 1) {
    const peak = t.reduce((a, b) => (b.allied + b.axis > a.allied + a.axis ? b : a));
    if (peak.allied + peak.axis > 2000) add(peak.game, "Highest MMR", `${(peak.allied + peak.axis).toLocaleString("en-US")} before bonuses and penalties`);
  }
  return out.map((x, i) => ({ ...x, i })).sort((a, b) => a.game - b.game || a.i - b.i).map(({ i, ...x }) => x);
}
