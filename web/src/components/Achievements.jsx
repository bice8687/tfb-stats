import { useState } from "react";
import { Award, Check, Link2 } from "lucide-react";
import { TIER_NAMES } from "../lib/achievements.js";

const TIER_STYLE = [
  "border-bronze/50 bg-bronze/10 text-bronze",
  "border-silver/50 bg-silver/10 text-silver",
  "border-gold/60 bg-gold/10 text-gold",
];

/** One achievement tile for a player: earned tier, value and what the next tier needs. */
export function AchievementTile({ a }) {
  const earned = a.tier >= 0;
  return (
    <div className={`rounded-lg border p-3 ${earned ? TIER_STYLE[a.tier] : "border-ink-800 bg-ink-900/40 text-ink-500"}`}
      title={`${a.what}: ${a.tiers.map((t, i) => `${TIER_NAMES[i]} ${t}`).join(", ")}`}>
      <div className="flex items-center gap-2">
        <Award size={16} aria-hidden className="shrink-0" />
        <span className={`font-display text-base font-semibold ${earned ? "" : "text-ink-400"}`}>{a.name}</span>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-wider">{earned ? TIER_NAMES[a.tier] : "Locked"}</span>
      </div>
      <div className="mt-1 text-[11px] text-ink-400">{a.what}: <span className="font-mono text-ink-200">{a.value}</span></div>
      <div className="mt-1.5 flex gap-1" aria-hidden>
        {a.tiers.map((t, i) => <span key={t} className={`h-1 flex-1 rounded-full ${a.value >= t ? "bg-current" : "bg-ink-700"}`} />)}
      </div>
      <div className="mt-1 text-[10px] text-ink-500">{a.next != null ? `${TIER_NAMES[a.tier + 1]} at ${a.next}` : "Top tier"}</div>
    </div>
  );
}

/** Copies the current page's address. Falls back to a prompt where the clipboard is blocked. */
export function CopyLink({ label = "Copy link" }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    const url = window.location.href;
    try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); }
    catch { window.prompt("Copy this link:", url); }
  };
  return (
    <button type="button" onClick={copy} className="flex items-center gap-1 text-ink-300 hover:text-amber" aria-live="polite">
      {done ? <Check size={13} className="text-win-ink" /> : <Link2 size={13} />}{done ? "Copied" : label}
    </button>
  );
}
