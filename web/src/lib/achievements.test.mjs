import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { derive } from "./stats.js";
import { achievementsFor, context, holders } from "./achievements.js";

const d = derive(JSON.parse(readFileSync(new URL("../../public/data/season.json", import.meta.url))));
const ctx = context(d);

test("tiers follow the thresholds", () => {
  const fake = { games: 20, record: { w: 9, l: 11, d: 0 }, streaks: { bestWin: { len: 3 } }, nationList: new Array(4),
    faction: { Allies: { w: 6 }, Axis: { w: 3 } }, major_wins: 0, mvp: 5, captain_wins: 2, name: "nobody" };
  const a = Object.fromEntries(achievementsFor(fake, ctx).map((x) => [x.id, x]));
  assert.equal(a.veteran.tier, 1); // 20 games = silver
  assert.equal(a.veteran.next, 30);
  assert.equal(a.victor.tier, 0);  // 9 wins = bronze (5), not silver (10)
  assert.equal(a.streak.tier, 0);
  assert.equal(a.worldly.tier, -1);
  assert.equal(a.worldly.next, 5);
  assert.equal(a.both.tier, 0);    // min(6, 3) = 3
  assert.equal(a.major.tier, -1);
  assert.equal(a.mvp.tier, 2);
  assert.equal(a.mvp.next, null);
  assert.equal(a.captain.tier, 0);
  assert.equal(a.crown.value, 0);
});

test("values match the real data", () => {
  const v = d.byKey.get("volgar");
  const a = Object.fromEntries(achievementsFor(v, ctx).map((x) => [x.id, x]));
  assert.equal(a.crown.value, d.topCounts.find((t) => t.name === "Volgar").n);
  assert.equal(a.veteran.value, v.games);
  assert.equal(a.victor.value, v.record.w);
});

test("holder lists are consistent with each player's own achievements", () => {
  for (const h of holders(d)) {
    // Each higher tier is a subset of the one below.
    for (let i = 1; i < h.tiers.length; i++) assert.ok(h.atTier[i].length <= h.atTier[i - 1].length, h.id);
    for (const g of h.atTier[0]) {
      const mine = achievementsFor(g.p, ctx).find((x) => x.id === h.id);
      assert.ok(mine.tier >= 0, `${g.p.name} ${h.id}`);
    }
  }
});
