import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { derive } from "./stats.js";
import { recordsAtStake, rosterOf } from "./stakes.js";

// A tiny season: A wins every game, B plays and loses, C played once.
const row = (name, nation, faction, result) => ({ name, nation, faction, power: "Major", role: "Main", result });
const game = (id, winner, rows) => ({ id, result: winner, players: rows });
const season = {
  players: [
    { name: "A", rank: 1, total_mmr: 1200 },
    { name: "B", rank: 2, total_mmr: 1180 },
    { name: "C", rank: 3, total_mmr: 1000 },
  ],
  games: [
    game(1, "Allies", [row("A", "UK", "Allies", "Win"), row("B", "Germany", "Axis", "Loss"), row("C", "Italy", "Axis", "Loss")]),
    game(2, "Allies", [row("A", "UK", "Allies", "Win"), row("B", "Germany", "Axis", "Loss")]),
    game(3, "Allies", [row("A", "USA", "Allies", "Win"), row("B", "Germany", "Axis", "Loss")]),
  ],
  timelines: { A: [{ game: 1, delta: 40 }, { game: 2, delta: 30 }], B: [{ game: 1, delta: -20 }] },
};
const d = derive(season);
const upcoming = (sides) => ({ active: true, sides });
const side = (nation, mains, coops = []) => ({ nation, power: "Major", mains, coops });

const find = (items, who, title) => items.find((i) => i.who === who && i.title === title);

test("roster lists each player once and skips placeholders", () => {
  const u = upcoming({ Allies: [side("UK", ["A", "Unknown player"], ["a "])], Axis: [side("Germany", ["B"])] });
  assert.deepEqual(rosterOf(d, u).map((r) => r.name), ["A", "B"]);
});

test("records the leader already holds are extended, not 'broken'", () => {
  const items = recordsAtStake(d, upcoming({ Allies: [side("UK", ["A"])], Axis: [side("Germany", ["B"])] }));
  assert.match(find(items, "A", "Longest win streak").detail, /extends their record to 4/);
  assert.match(find(items, "A", "Most wins").detail, /extends their record to 4/);
  assert.equal(find(items, "A", "Defends #1").type, "mmr");
});

test("#1 is in reach only within one game's swing", () => {
  // B is 20 behind; the biggest gain is 40, so a win can do it.
  const items = recordsAtStake(d, upcoming({ Allies: [side("UK", ["B"])], Axis: [] }));
  assert.match(find(items, "B", "Could take #1").detail, /20 MMR behind A/);
  // C is 200 behind: not in reach, even if A plays the other side and loses.
  const far = recordsAtStake(d, upcoming({ Allies: [side("UK", ["C"])], Axis: [side("Germany", ["A"])] }));
  assert.equal(find(far, "C", "Could take #1"), undefined);
});

test("level on MMR: Major Wins decide #1, then name", () => {
  const u = upcoming({ Allies: [side("UK", ["A"])], Axis: [side("Germany", ["B"])] });
  const at = (wins) => recordsAtStake(derive({ ...season, players: season.players.map((p) =>
    ({ ...p, total_mmr: p.name === "B" ? 1200 : p.total_mmr, major_wins: wins[p.name] || 0 })) }), u);
  const onWins = at({ A: 10, B: 12 });
  assert.match(find(onWins, "B", "Defends #1").detail, /Level with A at 1,200; ahead on Major Wins, 12 to 10/);
  assert.match(find(onWins, "A", "Could take #1").detail, /Level with B/);
  const onName = at({ A: 10, B: 10 });
  assert.match(find(onName, "A", "Defends #1").detail, /ahead on name order/);
  // Major Wins only matter on a tie.
  const ahead = recordsAtStake(derive({ ...season, players: season.players.map((p) => ({ ...p, major_wins: p.name === "B" ? 12 : 0 })) }), u);
  assert.equal(find(ahead, "A", "Defends #1").detail, "Top of the MMR table at 1,200");
});

test("losing streak at risk, first nation, and debuts", () => {
  const items = recordsAtStake(d, upcoming({ Allies: [side("France", ["B"]), side("Raj", ["Newbie"])], Axis: [] }));
  assert.match(find(items, "B", "Longest losing streak").detail, /Lost the last 3; a loss extends their record to 4/);
  assert.ok(find(items, "B", "First time as France"));
  assert.ok(find(items, "Newbie", "First game"));
  assert.equal(items.filter((i) => i.who === "Newbie").length, 1);
});

test("faction run and biggest game", () => {
  const items = recordsAtStake(d, upcoming({ Allies: [side("UK", ["A"]), side("USA", ["X"])], Axis: [side("Germany", ["B"]), side("Italy", ["C"])] }));
  const run = items.find((i) => i.title === "Longest Allied run");
  assert.match(run.detail, /Allies have won the last 3; an Allied win extends the record to 4/);
  assert.match(items.find((i) => i.title === "Biggest game").detail, /4 signed up; the record is 3/);
});

test("ties are reported as ties", () => {
  const s = structuredClone(season);
  s.games.push(game(4, "Axis", [row("C", "Italy", "Axis", "Win"), row("A", "UK", "Allies", "Loss")]));
  s.games.push(game(5, "Axis", [row("C", "Italy", "Axis", "Win")]));
  const items = recordsAtStake(derive(s), upcoming({ Allies: [], Axis: [side("Italy", ["C"])] }));
  // C has 2 wins in a row; A's record streak is 3, so a win ties it.
  assert.match(find(items, "C", "Longest win streak").detail, /ties the record \(3\)/);
});

test("runs on the real season data without errors", () => {
  const real = derive(JSON.parse(readFileSync(new URL("../../public/data/season.json", import.meta.url))));
  const names = real.players.slice(0, 12).map((p) => p.name);
  const items = recordsAtStake(real, upcoming({ Allies: [side("UK", names.slice(0, 6))], Axis: [side("Germany", names.slice(6))] }));
  assert.ok(Array.isArray(items));
  for (const i of items) assert.ok(i.title && i.detail && ["win", "loss", "play"].includes(i.needs));
});
