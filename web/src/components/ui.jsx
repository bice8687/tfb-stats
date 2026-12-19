import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Crown, Medal, X } from "lucide-react";
import { KIND_LABEL, winRate } from "../lib/stats.js";

export const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString("en-US"));
export const pct = (x, digits = 1) => (x == null ? "—" : `${(x * 100).toFixed(digits)}%`);
export const playerPath = (name) => `/player/${encodeURIComponent(name)}`;

export function Card({ title, icon: Icon, action, children, className = "", bodyClass = "p-4" }) {
  return (
    <section className={`min-w-0 rounded-xl border border-ink-700/70 bg-ink-900/80 shadow-[0_1px_0_rgba(255,255,255,0.03)_inset] ${className}`}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-ink-700/60 px-4 py-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-ink-200">
            {Icon && <Icon size={15} className="text-amber" aria-hidden />} {title}
          </h2>
          {action}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function PageTitle({ kicker, title, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {kicker && <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.25em] text-amber">{kicker}</div>}
        <h1 className="font-display text-3xl font-semibold uppercase tracking-wide text-ink-100 sm:text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

const RANK_STYLE = {
  1: "bg-gold/15 text-gold ring-gold/60",
  2: "bg-silver/15 text-silver ring-silver/60",
  3: "bg-bronze/15 text-bronze ring-bronze/60",
};
export function RankBadge({ rank, size = "md" }) {
  if (rank == null) return <span className="text-ink-500">—</span>;
  const s = size === "lg" ? "h-12 w-12 text-lg" : "h-7 w-7 text-xs";
  const style = RANK_STYLE[rank] || "bg-ink-800 text-ink-300 ring-ink-600";
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-md font-mono font-bold ring-1 ${s} ${style}`} title={`Rank ${rank}`}>
      {rank === 1 && size === "lg" ? <Crown size={20} aria-label="Rank 1" /> : rank}
    </span>
  );
}

const RESULT_STYLE = {
  Win: "bg-win-soft text-win-ink ring-win/50",
  Loss: "bg-loss-soft text-loss-ink ring-loss/50",
  Draw: "bg-draw-soft text-draw-ink ring-draw/50",
};
const RESULT_SHORT = { Win: "W", Loss: "L", Draw: "D" };
export function ResultPill({ result, short = false }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${RESULT_STYLE[result] || RESULT_STYLE.Draw}`}>
      {short ? RESULT_SHORT[result] : result}
    </span>
  );
}

export function GameOutcome({ result }) {
  if (result === "Draw") return <span className="inline-flex items-center rounded-full bg-draw-soft px-2.5 py-0.5 text-xs font-semibold text-draw-ink ring-1 ring-draw/50">Draw</span>;
  const allied = result === "Allies";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${allied ? "bg-allied-soft text-allied-ink ring-allied/50" : "bg-axis-soft text-axis-ink ring-axis/50"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${allied ? "bg-allied" : "bg-axis"}`} />
      {allied ? "Allied win" : "Axis win"}
    </span>
  );
}

export function FactionTag({ faction }) {
  const allied = faction === "Allies";
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${allied ? "text-allied-ink" : "text-axis-ink"}`}>
      <span className={`h-2 w-2 rounded-sm ${allied ? "bg-allied" : "bg-axis"}`} aria-hidden />
      {allied ? "Allies" : "Axis"}
    </span>
  );
}

export const KindTag = ({ kind }) => <span className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-300">{KIND_LABEL[kind] || kind}</span>;

/** Win rate with its sample size, always together. */
export function WinRate({ rec, wr, n, className = "" }) {
  const rate = wr !== undefined ? wr : winRate(rec);
  const size = n !== undefined ? n : rec ? rec.w + rec.l : 0;
  return (
    <span className={`whitespace-nowrap font-mono ${className}`}>
      <span className="text-ink-100">{pct(rate, 0)}</span>
      <span className="ml-1 text-[11px] text-ink-500">({size})</span>
    </span>
  );
}

export const Record = ({ rec }) => (
  <span className="whitespace-nowrap font-mono text-ink-300">
    <span className="text-win-ink">{rec.w}</span>-<span className="text-loss-ink">{rec.l}</span>
    {rec.d ? <>-<span className="text-draw-ink">{rec.d}</span></> : null}
  </span>
);

const CELL = { Win: "bg-win", Loss: "bg-loss", Draw: "bg-draw" };
/** Game history strip: one cell per game, oldest left. Border shows the side played. */
export function FormStrip({ history, last, size = "sm" }) {
  const items = last ? history.slice(-last) : history;
  const box = size === "lg" ? "h-6 w-6 text-[10px]" : "h-4 w-3";
  return (
    <div className={`flex items-center gap-[3px] ${size === "lg" ? "flex-wrap" : "w-max"}`} role="list" aria-label="Game history">
      {items.map((h) => (
        <Link
          key={h.game}
          to={`/game/${h.game}`}
          role="listitem"
          title={`Game ${h.game}: ${h.result} as ${h.nation} (${h.faction}, ${KIND_LABEL[h.kind]})`}
          className={`group relative flex items-center justify-center rounded-[3px] font-mono font-bold text-ink-950 ${box} ${CELL[h.result]} border-b-2 ${h.faction === "Allies" ? "border-allied-ink" : "border-amber"} hover:ring-2 hover:ring-ink-100/70`}
        >
          {size === "lg" ? RESULT_SHORT[h.result] : <span className="sr-only">{h.result}</span>}
        </Link>
      ))}
      {!items.length && <span className="text-xs text-ink-500">No games</span>}
    </div>
  );
}

export function Stat({ label, value, sub, accent = "text-ink-100" }) {
  return (
    <div className="rounded-lg border border-ink-700/60 bg-ink-850 px-4 py-3">
      <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-400">{label}</div>
      <div className={`mt-1 font-display text-2xl font-semibold tabular-nums ${accent}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-ink-400">{sub}</div>}
    </div>
  );
}

export function PlayerLink({ name, className = "" }) {
  return <Link to={playerPath(name)} className={`font-medium text-ink-100 hover:text-amber hover:underline underline-offset-2 ${className}`}>{name}</Link>;
}

export const nationPath = (nation) => `/nation/${encodeURIComponent(nation)}`;
export function NationLink({ nation, faction, dot = true, className = "" }) {
  return (
    <Link to={nationPath(nation)} className={`inline-flex items-center gap-2 hover:text-amber hover:underline underline-offset-2 ${className}`}>
      {dot && <span className={`h-2 w-2 shrink-0 rounded-sm ${faction === "Allies" ? "bg-allied" : "bg-axis"}`} aria-hidden />}{nation}
    </Link>
  );
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-ink-700 bg-ink-850 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${value === o.value ? "bg-ink-700 text-ink-100 shadow" : "text-ink-400 hover:text-ink-200"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    ref.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="my-8 w-full max-w-2xl rounded-xl border border-ink-600 bg-ink-900 shadow-2xl outline-none">
        <div className="flex items-center justify-between border-b border-ink-700 px-5 py-4">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wider text-ink-100">{title}</h2>
          <button onClick={onClose} className="rounded p-1 text-ink-400 hover:bg-ink-800 hover:text-ink-100" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Empty({ children }) {
  return <div className="rounded-lg border border-dashed border-ink-700 px-4 py-8 text-center text-sm text-ink-400">{children}</div>;
}

export const MedalIcon = Medal;

/** Dark tooltip for Recharts. */
export function ChartTip({ active, payload, label, render }) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-md border border-ink-600 bg-ink-850/95 px-3 py-2 text-xs text-ink-200 shadow-xl">{render(payload, label)}</div>;
}
