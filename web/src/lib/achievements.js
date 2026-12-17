// Achievements: tiered badges earned from counts that anyone can check on the site.
// Game_Log gives games, wins, nations, streaks and sides; the MMR tab gives MVPs, captain and
// major wins; MMR_History_Log gives games at #1. Pure, so it can be tested in Node.
import { played } from "./stats.js";

// Tier thresholds: bronze, silver, gold.
export const ACHIEVEMENTS = [
  { id: "veteran", name: "Veteran", what: "Games played", tiers: [10, 20, 30], value: (p) => p.games },
  { id: "victor", name: "Victor", what: "Games won", tiers: [5, 10, 20], value: (p) => p.record.w },
  { id: "streak", name: "Unstoppable", what: "Longest win streak", tiers: [3, 5, 7], value: (p) => p.streaks.bestWin?.len || 0 },
  { id: "worldly", name: "Well travelled", what: "Different nations played", tiers: [5, 10, 15], value: (p) => p.nationList.length },
  { id: "both", name: "Both sides", what: "Wins on each side (the lower of the two)", tiers: [1, 5, 10], value: (p) => Math.min(p.faction.Allies.w, p.faction.Axis.w) },
  { id: "major", name: "Great power", what: "Major wins (MMR tab)", tiers: [1, 5, 10], value: (p) => p.major_wins || 0 },
  { id: "mvp", name: "MVP", what: "MVP awards (MMR tab)", tiers: [1, 3, 5], value: (p) => p.mvp || 0 },
  { id: "captain", name: "Captain", what: "Captain wins (MMR tab)", tiers: [1, 3, 5], value: (p) => p.captain_wins || 0 },
  { id: "crown", name: "Crowned", what: "Games finished at #1 (MMR_History_Log)", tiers: [1, 5, 10], value: (p, ctx) => ctx.atTop.get(p.name) || 0 },
];
export const TIER_NAMES = ["Bronze", "Silver", "Gold"];

export function context(d) {
  return { atTop: new Map(d.topCounts.map((t) => [t.name, t.n])) };
}

/** Every achievement for one player: { ...def, value, tier (-1 none, 0..2), next } */
export function achievementsFor(p, ctx) {
  return ACHIEVEMENTS.map((a) => {
    const value = a.value(p, ctx);
    let tier = -1;
    a.tiers.forEach((t, i) => { if (value >= t) tier = i; });
    return { ...a, value, tier, next: a.tiers[tier + 1] ?? null };
  });
}

/** How many ranked players hold each achievement at each tier or better. */
export function holders(d) {
  const ctx = context(d);
  const ps = d.players.filter((p) => p.onSheet && played(p.record) > 0);
  return ACHIEVEMENTS.map((a) => {
    const got = ps.map((p) => ({ p, value: a.value(p, ctx) }));
    const atTier = a.tiers.map((t) => got.filter((g) => g.value >= t).sort((x, y) => y.value - x.value || (x.p.rank ?? 1e9) - (y.p.rank ?? 1e9)));
    return { ...a, atTier, pool: ps.length };
  });
}
