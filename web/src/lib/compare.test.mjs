import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { derive } from "./stats.js";
import { avgMmrChange, betterOf, compareRows, nationRows, personalRecords } from "./compare.js";

const row = (name, nation, faction, result) => ({ name, nation, faction, power: "Major", role: "Main", result });
// A wins 4 of 4 as Allies (UK); B loses 3 as Axis (Germany) then wins 1 as USA.
const season = {
  players: [
    { name: "A", rank: 1, total_mmr: 1200, allied_mmr: 1200, axis_mmr: 1000, major_wins: 4, mvp: 1, captain_wins: 0, penalty: 0 },
    { name: "B", rank: 2, total_mmr: 1100, allied_mmr: 1020, axis_mmr: 940, major_wins: 1, mvp: 1, captain_wins: 2, penalty: -10 },
  ],
  games: [
    { id: 1, result: "Allies", players: [row("A", "UK", "Allies", "Win"), row("B", "Germany", "Axis", "Loss")] },
    { id: 2, result: "Allies", players: [row("A", "UK", "Allies", "Win"), row("B", "Germany", "Axis", "Loss")] },
    { id: 3, result: "Allies", players: [row("A", "UK", "Allies", "Win"), row("B", "Germany", "Axis", "Loss")] },
    { id: 4, result: "Allies", players: [row("A", "UK", "Allies", "Win"), row("B", "USA", "Allies", "Win")] },
  ],
  timelines: {
    A: [{ game: 1, delta: 40, allied: 1040, axis: 1000 }, { game: 2, delta: 40, allied: 1080, axis: 1000 }, { game: 3, delta: 40, allied: 1120, axis: 1000 }, { game: 4, delta: 30, allied: 1150, axis: 1000 }],
    B: [{ game: 1, delta: -20, allied: 1000, axis: 980 }, { game: 2, delta: -20, allied: 1000, axis: 960 }, { game: 3, delta: -20, allied: 1000, axis: 940 }, { game: 4, delta: 20, allied: 1020, axis: 940, dnf: false }],
  },
};
const d = derive(season);
const A = d.byKey.get("a"), B = d.byKey.get("b");
const by = (rows, key) => rows.find((r) => r.key === key);

test("average MMR change uses the replay, skipping DNF rows", () => {
  assert.deepEqual(avgMmrChange(A), { avg: 37.5, n: 4 });
  assert.deepEqual(avgMmrChange(B), { avg: -10, n: 4 });
  assert.equal(avgMmrChange({ timeline: null }), null);
  assert.deepEqual(avgMmrChange({ timeline: [{ delta: 10 }, { delta: -30, dnf: true }] }), { avg: 10, n: 1 });
});

test("better marks: higher, lower and ties", () => {
  const rows = compareRows(A, B);
  assert.equal(by(rows, "rank").better, "a");          // lower rank is better
  assert.equal(by(rows, "total").better, "a");
  assert.equal(by(rows, "pen").better, "a");           // fewer penalty points
  assert.equal(by(rows, "mvp").better, null);          // 1 vs 1
  assert.equal(by(rows, "cap").better, "b");
  assert.equal(by(rows, "games").better, null);        // info rows are never marked
  assert.equal(by(rows, "avg").better, "a");
});

test("rates are only marked when both players have the minimum sample", () => {
  const rows = compareRows(A, B);
  // Overall needs 10 decided games each: neither has it.
  assert.equal(by(rows, "wr").better, null);
  // As Allies: A 4-0, B 1-0 (only 1 game) -> no mark. As Axis: A has none.
  assert.equal(by(rows, "wrA").better, null);
  assert.equal(by(rows, "wrX").better, null);
  // Major main: A 4-0, B 1-3 -> both have 4 decided -> A.
  assert.equal(by(rows, "wrM").better, "a");
  assert.equal(betterOf({ kind: "rate", a: { value: 0.5, n: 3, min: 3 }, b: { value: 0.5, n: 9, min: 3 } }), null);
});

test("nation rows cover both players' nations", () => {
  const rows = nationRows(A, B);
  assert.deepEqual(rows.map((r) => r.nation), ["UK", "Germany", "USA"]); // most games first
  const uk = rows.find((r) => r.nation === "UK");
  assert.equal(uk.a.n, 4);
  assert.equal(uk.b.n, 0);
  assert.equal(uk.better, null);
});

test("personal records", () => {
  const r = personalRecords(A);
  assert.equal(r.peakAllied.allied, 1150);
  assert.equal(r.bestGame.delta, 40);
  assert.equal(r.bestGame.game, 1); // first of the equal-best games
  assert.equal(r.worstGame, null);  // never lost MMR
  assert.equal(r.bestNation.nation, "UK");
  assert.equal(personalRecords(B).worstGame.delta, -20);
});

test("runs for every real pair in the top 20 without errors", () => {
  const real = derive(JSON.parse(readFileSync(new URL("../../public/data/season.json", import.meta.url))));
  const top = real.players.slice(0, 20);
  for (const a of top) for (const b of top) if (a !== b) { compareRows(a, b); nationRows(a, b); }
  for (const p of real.players) personalRecords(p);
});

import { sideStrength } from "./compare.js";

test("side strength: average pre-game MMR and net change per side", () => {
  // Game 1: A (Allies) went 1000 -> 1040, B (Axis) went 1000 -> 980.
  const s = sideStrength(d, d.gameById.get(1));
  assert.deepEqual(s.Allies, { players: 1, counted: 1, missing: 0, avgBefore: 1000, net: 40 });
  assert.deepEqual(s.Axis, { players: 1, counted: 1, missing: 0, avgBefore: 1000, net: -20 });
  // Game 4: B on Allies, 1000 -> 1020.
  assert.equal(sideStrength(d, d.gameById.get(4)).Allies.avgBefore, (1120 + 1000) / 2);
});

test("side strength on real games adds up to the per-player deltas", () => {
  const real = derive(JSON.parse(readFileSync(new URL("../../public/data/season.json", import.meta.url))));
  for (const g of real.games) {
    const s = sideStrength(real, g);
    assert.equal(s.Allies.players + s.Axis.players, g.players.length);
    for (const f of ["Allies", "Axis"]) {
      assert.ok(s[f].counted + s[f].missing === s[f].players);
      if (s[f].counted) assert.ok(s[f].avgBefore > 500 && s[f].avgBefore < 2000, `${g.id} ${f} ${s[f].avgBefore}`);
    }
  }
});
