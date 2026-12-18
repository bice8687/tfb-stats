import { useMemo, useState } from "react";
import { Binoculars } from "lucide-react";
import { reunions, scoutRows, sideOutlook } from "../lib/preview.js";
import { FormStrip, NationLink, PlayerLink, Record, fmt } from "./ui.jsx";

function Outlook({ o, faction, pairs }) {
  const ink = faction === "Allies" ? "text-allied-ink" : "text-axis-ink";
  return (
    <div>
      <div className={`font-display text-sm font-semibold uppercase tracking-wider ${ink}`}>{faction}</div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-400">
        <span>Avg {faction === "Allies" ? "Allied" : "Axis"} MMR <b className="font-mono text-ink-100">{o.avgMmr == null ? "—" : fmt(Math.round(o.avgMmr))}</b></span>
        <span>Avg games <b className="font-mono text-ink-100">{o.avgGames == null ? "—" : Math.round(o.avgGames)}</b></span>
        <span>New to their nation <b className="font-mono text-ink-100">{o.newToNation} of {o.players}</b></span>
      </div>
      {pairs.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-ink-400">
          {pairs.map((x) => (
            <li key={x.a + x.b}><PlayerLink name={x.pa.name} className="font-normal" /> and <PlayerLink name={x.pb.name} className="font-normal" />: {x.games} games together, <Record rec={x} /></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Table({ rows, faction }) {
  return (
    <div className="overflow-x-auto scroll-thin">
      <table className="w-full min-w-[430px] text-sm">
        <thead><tr className="text-[11px] uppercase tracking-wider text-ink-400">
          <th className="py-1.5 text-left">Player</th><th className="py-1.5 text-left">Nation</th><th className="py-1.5 text-right">On nation</th>
          <th className="py-1.5 text-right">As {faction}</th><th className="py-1.5 pl-4 text-left">Last 5</th>
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-ink-800">
              <td className="py-1.5 pr-2">{r.p ? <PlayerLink name={r.p.name} /> : <span className="text-ink-200">{r.name}</span>}</td>
              <td className="py-1.5 pr-2 text-xs"><NationLink nation={r.nation} dot={false} />{r.coop && <span className="text-ink-500"> co-op</span>}</td>
              <td className="py-1.5 text-right">{r.nationGames ? <Record rec={r.nationRec} /> : <span className="whitespace-nowrap text-xs text-amber">First time</span>}</td>
              <td className="py-1.5 text-right">{r.games ? <Record rec={r.sideRec} /> : "—"}</td>
              <td className="py-1.5 pl-4">{r.games ? <FormStrip history={r.form} /> : <span className="whitespace-nowrap text-xs text-ink-500">New player</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What the season so far says about the upcoming lineup. Facts only: no win prediction. */
export default function Scouting({ d, u }) {
  const rows = useMemo(() => scoutRows(d, u), [d, u]);
  const pairs = useMemo(() => reunions(d, u), [d, u]);
  const [open, setOpen] = useState(false);
  if (!rows.length) return null;
  return (
    <section className="mt-4 rounded-lg border border-ink-700/70 p-4" aria-label="Scouting report">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold uppercase tracking-[0.12em] text-ink-100"><Binoculars size={16} className="text-amber" aria-hidden />Scouting report</h3>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="shrink-0 font-mono text-[11px] uppercase tracking-wider text-amber hover:underline">{open ? "Hide players" : "Show players"}</button>
      </div>
      <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
        {["Allies", "Axis"].map((f) => {
          const own = rows.filter((r) => r.faction === f);
          return own.length > 0 && (
            <div key={f} className="min-w-0">
              <Outlook o={sideOutlook(rows, f)} faction={f} pairs={pairs[f]} />
              {open && <div className="mt-3"><Table rows={own} faction={f} /></div>}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-ink-500">From this season's games. Players not on the MMR sheet yet are left out of the MMR average.</p>
    </section>
  );
}
