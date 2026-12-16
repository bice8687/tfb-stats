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
