import test from "node:test";
import assert from "node:assert/strict";
import { formatTimeTag, relativeTime, splitTimeTags } from "./discordTime.js";

const T = 1765584000; // 2025-12-13 00:00:00 UTC
const opts = { locale: "en-US", timeZone: "America/New_York" };

test("splits a title into text and time tags", () => {
  assert.deepEqual(splitTimeTags("TFB Game on [<t:1765584000:F>]"), ["TFB Game on [", { unix: T, style: "F" }, "]"]);
  assert.deepEqual(splitTimeTags("<t:1765584000> and <t:1765590000:R>"), [{ unix: T, style: "f" }, " and ", { unix: 1765590000, style: "R" }]);
  assert.deepEqual(splitTimeTags("no tags"), ["no tags"]);
  assert.deepEqual(splitTimeTags(""), []);
});

test("formats like Discord, in the reader's time zone", () => {
  assert.equal(formatTimeTag(T, "t", opts), "7:00 PM");
  assert.equal(formatTimeTag(T, "D", opts), "December 12, 2025");
  assert.equal(formatTimeTag(T, "F", opts), "Friday, December 12, 2025 at 7:00 PM");
  assert.equal(formatTimeTag(T, "t", { locale: "en-GB", timeZone: "Europe/London" }), "00:00");
});

test("relative times", () => {
  const now = T * 1000;
  assert.equal(relativeTime(now + 2 * 3600e3, now, "en"), "in 2 hours");
  assert.equal(relativeTime(now - 3 * 86400e3, now, "en"), "3 days ago");
  assert.equal(formatTimeTag(T, "R", { now: now - 30 * 60e3, locale: "en" }), "in 30 minutes");
});

test("game dates", async () => {
  const { formatGameDate } = await import("./discordTime.js");
  assert.equal(formatGameDate("2026-12-04T16:45:00Z", opts), "Dec 4, 2026");
  assert.equal(formatGameDate("2026-12-04T16:45:00Z", { ...opts, time: true }), "Dec 4, 2026, 11:45 AM");
  assert.equal(formatGameDate(null), "");
  assert.equal(formatGameDate("garbage"), "");
});
