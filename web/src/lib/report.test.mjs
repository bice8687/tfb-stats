import test from "node:test";
import assert from "node:assert/strict";
import { MAX_PICKS, buildRows, gameDay, nationRows, nationSeries, placeText, placesByArea, seasonSlug, sideSeries, tableColumns, togglePick, validReport } from "./report.js";

const eco = (date, label, nations) => ({ date, label, nations, factions: {} });
const r = {
  events: [], soviet_surrender: 3.5,
  places: [{ name: "Suez", area: "Africa", fell: true, date: "1940-02-14", swaps: 2 }, { name: "Lagos", area: "Africa", fell: false }, { name: "Moscow", area: "Eastern front", fell: true, date: null }],
  builds: { Romania: [{ text: "Oil Eco" }], Germany: [{ text: "Anschluss", date: "1937-01-15" }], UK: [{ text: "CAS Path" }] },
  eco: [
    eco("1937-01-01", null, { Germany: [100, 50, 5], Italy: [10, 20, 3], USA: [200, 30, 9], Romania: [30, 8, 1] }),
    eco("1938-11-09", "War with Poland", { Germany: [150, 90, 5], USA: [210, 40, 9] }),
    eco("1942-09-05", "Last save", { USA: [300, 80, 20] }),
  ],
};
const players = [
  { name: "B", nation: "Germany", faction: "Axis", role: "Co-Op" }, { name: "A", nation: "Germany", faction: "Axis", role: "Main" },
  { name: "C", nation: "USA", faction: "Allies", role: "Main" }, { name: "D", nation: "Romania", faction: "Axis", role: "Main" },
  { name: "E", nation: "Siam", faction: "Axis", role: "Main" },
];

test("sides add up their majors only", () => {
  const s = sideSeries(r, "mil");
  assert.deepEqual(s.map((x) => [x.allies, x.axis]), [[30, 70], [40, 90], [80, 0]]);
  assert.equal(sideSeries(r, "dock")[0].axis, 8);
});

test("chosen nations: one value per checkpoint, gaps where the log has none", () => {
  const s = nationSeries(r, "civ", ["Romania", "Germany"]);
  assert.deepEqual(s.map((x) => [x.n0, x.n1]), [[30, 100], [null, 150], [null, null]]);
});

test("picking nations keeps each one's slot and stops when full", () => {
  let p = ["A", "B", "C"].reduce(togglePick, []);
  p = togglePick(p, "B");
  assert.deepEqual(p, ["A", null, "C"]);
  assert.deepEqual(togglePick(p, "D"), ["A", "D", "C"]);
  const full = Array.from({ length: MAX_PICKS }, (_, i) => `N${i}`);
  assert.equal(togglePick(full, "X"), full);
});

test("the table has each January and the end", () => {
  assert.deepEqual(tableColumns(r).map((c) => c.date), ["1937-01-01", "1942-09-05"]);
  const rows = nationRows(r, players, "civ");
  assert.deepEqual(rows.map((x) => x.nation), ["USA", "Germany", "Romania"]); // Siam was never listed
  assert.deepEqual(rows[1].players, ["A", "B"]);
  assert.deepEqual(rows[1].values, [100, null]);
});

test("places in words", () => {
  assert.deepEqual(r.places.map(placeText), ["Fell Feb 14, 1940, later retaken", "Held", "Fell"]);
  assert.equal(placeText({ fell: true, date: "1940-02-14", swaps: 3 }), "Fell Feb 14, 1940, changed hands 3 times");
  assert.equal(placesByArea(r)[0].held[0].name, "Lagos");
});

test("builds list majors first, with their players", () => {
  const b = buildRows(r, players);
  assert.deepEqual(b.map((x) => x.nation), ["UK", "Germany", "Romania"]);
  assert.deepEqual([b[0].players, b[1].players], [[], ["B", "A"]]);
});

test("small helpers", () => {
  assert.equal(gameDay("1938-11-09"), "Nov 9, 1938");
  assert.equal(seasonSlug(" Season 2: Winter! "), "season-2-winter");
  assert.equal(validReport({ events: [] }), null);
});
