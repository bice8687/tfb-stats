import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { derive } from "./stats.js";
import { recordsSetIn, rosterFromGame } from "./recap.js";

const row = (name, nation, faction, result, role = "Main") => ({ name, nation, faction, power: "Major", role, result });
const season = {
  players: [{ name: "A", rank: 1, total_mmr: 1100 }, { name: "B", rank: 2, total_mmr: 1090 }],
  games: [
    { id: 1, result: "Allies", players: [row("A", "UK", "Allies", "Win"), row("B", "Germany", "Axis", "Loss")] },
    { id: 2, result: "Axis", players: [row("A", "UK", "Allies", "Loss"), row("B", "Germany", "Axis", "Win"), row("C", "Italy", "Axis", "Win", "Co-Op")] },
  ],
  history: [{ game: 1, top: "A", mmr: 1040 }, { game: 2, top: "B", mmr: 1060 }],
};
const d = derive(season);

test("roster from a game groups co-ops under their nation", () => {
  const r = rosterFromGame(d.gameById.get(2));
  assert.deepEqual(r.sides.Axis, [{ nation: "Germany", power: "Major", mains: ["B"], coops: [] }, { nation: "Italy", power: "Major", mains: [], coops: ["C"] }]);
});

test("records set: only what the result made happen", () => {
  const items = recordsSetIn(d, 2);
  const by = (who, title) => items.find((i) => i.who === who && i.title === title);
  assert.equal(by("B", "Took #1").done, "From A, at 1,060 MMR");
  assert.equal(by("B", "Most wins").done, "Tied the record (1)");
  assert.ok(by("C", "First game"));
  // A lost, so nothing that needed A to win.
  assert.equal(items.filter((i) => i.who === "A" && i.needs === "win").length, 0);
  // Playing was enough for these, win or lose.
  assert.equal(by("A", "Most games played").done, "New record: 2 (was 1)");
  assert.equal(items.find((i) => i.title === "Biggest game").done, "New record: 3 (was 2)");
});

test("runs over every real game without errors", () => {
  const real = derive(JSON.parse(readFileSync(new URL("../../public/data/season.json", import.meta.url))));
  for (const g of real.games) for (const it of recordsSetIn(real, g.id)) assert.ok(it.title);
});
