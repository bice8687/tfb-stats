import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { derive, winRate, streaksOf, rateBoard, MIN_GAMES_OVERALL } from "./stats.js";

const data = JSON.parse(readFileSync(new URL("../../public/data/season.json", import.meta.url)));
const d = derive(data);

test("totals match the summary", () => {
  assert.equal(d.games.length, data.summary.total_games);
  assert.equal(d.factionTotals.Allies.w, data.summary.allied_wins);
  assert.equal(d.factionTotals.Axis.w, data.summary.axis_wins);
  assert.equal(d.factionTotals.Allies.d, data.summary.draws);
});

test("win rate excludes draws", () => {
  assert.equal(winRate({ w: 3, l: 1, d: 5 }), 0.75);
  assert.equal(winRate({ w: 0, l: 0, d: 2 }), null);
});

test("streaks: draws end runs", () => {
  const s = streaksOf([{ game: 1, result: "Win" }, { game: 2, result: "Win" }, { game: 3, result: "Draw" }, { game: 4, result: "Win" }]);
  assert.equal(s.bestWin.len, 2);
  assert.equal(s.current.len, 1);
});

test("rank order and MMR come from the sheet", () => {
  data.players.forEach((p, i) => {
    assert.equal(d.players[i].name, p.name);
    assert.equal(d.players[i].total_mmr, p.total_mmr);
  });
});

test("DNF row not counted for Wasdas", () => {
  const w = d.byKey.get("wasdas");
  assert.equal(w.games, w.sheet_games - w.dnf.length);
  assert.equal(w.dnf.length, 1);
});

test("best board respects the 10-game minimum", () => {
  for (const x of rateBoard(d.players, (p) => p.record, { min: MIN_GAMES_OVERALL })) assert.ok(x.n >= 10);
});

import { headToHead, isInactive, lastPlayed, undatedGames } from "./stats.js";

test("head-to-head splits same-side and opposite-side games", () => {
  const mini = derive({
    players: [{ name: "A", rank: 1 }, { name: "B", rank: 2 }],
    games: [
      { id: 1, result: "Allies", players: [{ name: "A", nation: "UK", faction: "Allies", power: "Major", role: "Main", result: "Win" }, { name: "B", nation: "Germany", faction: "Axis", power: "Major", role: "Main", result: "Loss" }] },
      { id: 2, result: "Axis", players: [{ name: "A", nation: "UK", faction: "Allies", power: "Major", role: "Main", result: "Loss" }, { name: "B", nation: "USA", faction: "Allies", power: "Major", role: "Main", result: "Loss" }] },
      { id: 3, result: "Allies", players: [{ name: "A", nation: "UK", faction: "Allies", power: "Major", role: "Main", result: "Win" }] },
    ],
  });
  const h = headToHead(mini, mini.byKey.get("a"), mini.byKey.get("b"));
  assert.deepEqual(h.against, { w: 1, l: 0, d: 0 });
  assert.deepEqual(h.together, { w: 0, l: 1, d: 0 });
  assert.deepEqual(h.games.map((g) => g.game), [1, 2]);
  assert.equal(headToHead(mini, mini.byKey.get("a"), mini.byKey.get("a")).games.length, 0);
});

test("last played falls back to 'before' the first later dated game", () => {
  const mini = derive({
    players: [{ name: "A" }, { name: "B" }],
    games: [
      { id: 1, result: "Allies", players: [{ name: "A", nation: "UK", faction: "Allies", power: "Major", role: "Main", result: "Win" }] },
      { id: 2, result: "Allies", date: "2026-08-22T16:00:00Z", players: [{ name: "B", nation: "UK", faction: "Allies", power: "Major", role: "Main", result: "Win" }] },
    ],
  });
  assert.deepEqual(lastPlayed(mini, mini.byKey.get("a")), { game: 1, date: "2026-08-22T16:00:00Z", before: true });
  assert.deepEqual(lastPlayed(mini, mini.byKey.get("b")), { game: 2, date: "2026-08-22T16:00:00Z", before: false });
  const now = Date.parse("2026-09-30T00:00:00Z");
  assert.equal(isInactive(lastPlayed(mini, mini.byKey.get("b")), now), true);
  assert.equal(isInactive(lastPlayed(mini, mini.byKey.get("b")), Date.parse("2026-09-01T00:00:00Z")), false);
  assert.equal(isInactive({ game: 1, date: null }, now), false);
  assert.deepEqual(undatedGames(mini), [1]);
});

import { splitRecord, splitLabel } from "./stats.js";

test("leaderboard splits pick the right record", () => {
  const p = d.players.find((x) => x.games >= 10);
  assert.equal(splitRecord(p, ""), p.record);
  assert.equal(splitRecord(p, "Axis"), p.faction.Axis);
  assert.equal(splitRecord(p, "Coop"), p.kind.Coop);
  const [nation, rec] = [...p.nations.entries()][0];
  assert.deepEqual(splitRecord(p, `n:${nation}`), { w: rec.w, l: rec.l, d: rec.d });
  assert.deepEqual(splitRecord(p, "n:Atlantis"), { w: 0, l: 0, d: 0 });
  // The splits add back up to the overall record.
  const sum = (k) => p.faction.Allies[k] + p.faction.Axis[k];
  assert.deepEqual({ w: sum("w"), l: sum("l"), d: sum("d") }, p.record);
  const kinds = (k) => p.kind.Major[k] + p.kind.Coop[k] + p.kind.Minor[k];
  assert.deepEqual({ w: kinds("w"), l: kinds("l"), d: kinds("d") }, p.record);
  assert.equal(splitLabel("n:USA"), "games as USA");
});
