// Tests for seasons.js, teammates.js, nations.js, career.js and preview.js.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { derive, headToHead, played } from "./stats.js";
import { seasonBase, seasonFromPath, seasonRows, seasonSummary } from "./seasons.js";
import { allDuos, duoBoard, partnerBoard, teammatesOf } from "./teammates.js";
import { bestPilot, findNation, nationGames, nationTable, pilotsOf } from "./nations.js";
import { careerOf } from "./career.js";
import { reunions, scoutRows, sideOutlook } from "./preview.js";

const row = (name, nation, faction, result, role = "Main", power = "Major") => ({ name, nation, faction, power, role, result });
const P = (name, rank) => ({ name, rank, total_mmr: 2000 - rank, allied_mmr: 1000 + rank, axis_mmr: 1000 - rank, major_wins: 0, mvp: 0, captain_wins: 0, penalty: 0 });
// Allies win games 1-3, lose 4. A and B share the UK in 1 and 2; B switches side in 4. Game 5 is a draw.
const d = derive({
  season: "Season 1",
  players: [P("A", 1), P("B", 2), P("C", 3)],
  games: [
    { id: 1, result: "Allies", date: null, players: [row("A", "UK", "Allies", "Win"), row("B", "UK", "Allies", "Win", "Co-Op"), row("C", "Germany", "Axis", "Loss")] },
    { id: 2, result: "Allies", date: "2026-09-02T17:00:00Z", players: [row("A", "UK", "Allies", "Win"), row("B", "UK", "Allies", "Win", "Co-Op"), row("C", "Germany", "Axis", "Loss")] },
    { id: 3, result: "Allies", date: null, players: [row("A", "USA", "Allies", "Win"), row("B", "UK", "Allies", "Win"), row("C", "Germany", "Axis", "Loss")] },
    { id: 4, result: "Axis", date: "2026-09-09T17:00:00Z", players: [row("A", "UK", "Allies", "Loss"), row("B", "Germany", "Axis", "Win", "Co-Op"), row("C", "Germany", "Axis", "Win")] },
    { id: 5, result: "Draw", date: null, players: [row("a ", "UK", "Allies", "Draw"), row("B", "USA", "Allies", "Draw")] },
  ],
  history: [{ label: "Game 1", game: 1, top: "C", mmr: 2000 }, { label: "Game 2", game: 2, top: "A", mmr: 2080 }],
  timelines: { A: [{ game: 1, delta: 40, allied: 1040, axis: 1000 }, { game: 2, delta: 40, allied: 1080, axis: 1000 }, { game: 4, delta: -20, allied: 1060, axis: 1000 }] },
});
const A = d.byKey.get("a"), B = d.byKey.get("b"), C = d.byKey.get("c");

test("archived seasons get their own address", () => {
  assert.equal(seasonFromPath("/tfb-stats/season/season-1/player/X", "/tfb-stats/"), "season-1");
  assert.equal(seasonFromPath("/tfb-stats/season/season-1", "/tfb-stats/"), "season-1");
  for (const p of ["/tfb-stats/", "/tfb-stats/seasons", "/tfb-stats/season/", "/tfb-stats/season/../x", "/tfb-stats/player/season", "/other/season/s1"]) assert.equal(seasonFromPath(p, "/tfb-stats/"), null, p);
  assert.equal(seasonBase("/tfb-stats/", "season-1"), "/tfb-stats/season/season-1/");
  assert.equal(seasonBase("/tfb-stats/", null), "/tfb-stats/");
});

test("season list: newest first, bad rows dropped", () => {
  assert.deepEqual(seasonRows(null), []);
  assert.deepEqual(seasonRows({ seasons: [{ id: "season-1", season: "Season 1" }, { id: "../x", season: "Bad" }, null, { id: "season-2", season: "Season 2" }] }).map((s) => s.id), ["season-2", "season-1"]);
});

test("season summary doesn't claim a start date it doesn't know", () => {
  const s = seasonSummary(d);
  assert.equal(s.first_date, null);
  assert.equal(s.last_date, "2026-09-09T17:00:00Z");
  assert.deepEqual([s.total_games, s.allied_wins, s.axis_wins, s.draws, s.players], [5, 3, 1, 1, 3]);
  assert.deepEqual(s.podium.map((p) => p.name), ["A", "B", "C"]);
});

test("duos: same side only, name case ignored, draws left out of the rate", () => {
  const ab = allDuos(d).find((x) => x.a === "a" && x.b === "b");
  assert.deepEqual([ab.w, ab.l, ab.d, ab.games, ab.decided, ab.wr], [3, 0, 1, 4, 3, 1]);
  assert.deepEqual(ab.partners, { w: 2, l: 0, d: 0 });
  assert.equal(ab.expected, 0.75); // the Allies won 3 of 4
  assert.equal(ab.diff, 0.25);
  assert.equal(allDuos(d).some((x) => x.a === "a" && x.b === "c"), false); // only ever opponents
  assert.deepEqual(teammatesOf(d, B).map((x) => x.p.name), ["A", "C"]);
  assert.deepEqual(duoBoard(d, { min: 3 }).map((x) => x.pa.name + x.pb.name), ["AB"]);
  assert.deepEqual(duoBoard(d, { min: 4 }), []);
  assert.deepEqual(partnerBoard(d, { min: 2 }).map((x) => x.pa.name + x.pb.name), ["AB"]);
});

test("nations: pilots, best pilot and games", () => {
  const uk = pilotsOf(d, "UK");
  assert.deepEqual(uk.map((x) => [x.p.name, x.games, x.kinds]), [["A", 4, { Major: 4 }], ["B", 3, { Coop: 2, Major: 1 }]]);
  assert.equal(bestPilot(uk).p.name, "B"); // 3 of 3 beats 2 of 3
  assert.equal(bestPilot(pilotsOf(d, "USA")), null);
  assert.equal(findNation(d, " uk").nation, "UK");
  assert.equal(findNation(d, "Narnia"), null);
  assert.deepEqual(nationGames(d, "Germany").map((g) => [g.id, g.rows.map((r) => r.name)]), [[1, ["C"]], [2, ["C"]], [3, ["C"]], [4, ["C", "B"]]]);
});

test("career timeline is in order and only claims what's known", () => {
  const rows = careerOf(d, A);
  assert.deepEqual(rows.map((r) => [r.game, r.title]), [[1, "First game"], [1, "First win"], [2, "First time at #1"], [2, "Highest MMR"], [3, "3 wins in a row"]]);
  assert.deepEqual(careerOf(d, C).map((r) => [r.game, r.title]), [[1, "First game"], [1, "First time at #1"], [4, "First win"]]);
  assert.ok(careerOf(d, B).some((r) => r.title === "First game as a major" && r.game === 3));
});

test("scouting report handles new players, first-timers and opponents", () => {
  const u = { sides: { Allies: [{ nation: "USA", power: "Major", mains: ["A"], coops: ["B"] }, { nation: "UK", power: "Major", mains: ["Newbie"], coops: [] }], Axis: [{ nation: "Italy", power: "Major", mains: ["C"], coops: [] }] } };
  const rows = scoutRows(d, u);
  assert.deepEqual(rows.map((r) => [r.name, r.nationGames, r.games, r.sideMmr]), [["A", 1, 5, 1001], ["B", 1, 5, 1002], ["Newbie", 0, 0, null], ["C", 0, 4, 997]]);
  assert.deepEqual(sideOutlook(rows, "Allies"), { players: 3, unranked: 1, avgMmr: 1001.5, avgGames: 10 / 3, newToNation: 1 });
  assert.equal(sideOutlook([], "Axis").avgMmr, null);
  const r = reunions(d, u);
  assert.deepEqual([r.Allies.map((x) => x.pa.name + x.pb.name), r.Axis], [["AB"], []]);
});

test("real season: duos agree with Compare, nations add up, every timeline is ordered", () => {
  const real = derive(JSON.parse(readFileSync(new URL("../../public/data/season.json", import.meta.url))));
  const duos = allDuos(real);
  for (const x of duos.filter((_, i) => i % 37 === 0)) {
    const h = headToHead(real, real.byKey.get(x.a), real.byKey.get(x.b)).together;
    assert.deepEqual([x.w, x.l, x.d], [h.w, h.l, h.d], `${x.a} + ${x.b}`);
  }
  for (const n of nationTable(real)) {
    assert.equal(pilotsOf(real, n.nation).reduce((s, x) => s + x.games, 0), n.slots, n.nation);
    assert.equal(nationGames(real, n.nation).length, played(n.rec), n.nation);
  }
  for (const p of real.players) {
    const games = careerOf(real, p).map((r) => r.game);
    assert.deepEqual(games, [...games].sort((a, b) => a - b), p.name);
  }
});
