import { useMemo, useState } from "react";
import { useData } from "../lib/data.jsx";
import { MIN_GAMES_SPLIT, winRate } from "../lib/stats.js";
import { nationTable } from "../lib/nations.js";
import { Card, NationLink, PageTitle, PlayerLink, Record, Segmented, WinRate, pct } from "../components/ui.jsx";

const SHOW = [{ value: "all", label: "All" }, { value: "Allies", label: "Allies" }, { value: "Axis", label: "Axis" }, { value: "major", label: "Majors" }];

export default function Nations() {
  const { d } = useData();
  const [show, setShow] = useState("all");
  const rows = useMemo(() => nationTable(d).sort((a, b) => b.major - a.major || b.slots - a.slots || a.nation.localeCompare(b.nation)), [d]);
  const shown = rows.filter((r) => show === "all" || (show === "major" ? r.major : r.faction === show));
  return (
    <>
      <PageTitle kicker="Who plays what, and how well" title="Nations"><Segmented label="Show" options={SHOW} value={show} onChange={setShow} /></PageTitle>
      <Card>
        <p className="mb-4 text-xs text-ink-400">
          Most nations are in nearly every game, so a nation's record mostly repeats its side's: <span className="text-allied-ink">Allies {pct(winRate(d.factionTotals.Allies), 0)}</span>, <span className="text-axis-ink">Axis {pct(winRate(d.factionTotals.Axis), 0)}</span>. The players are the interesting part.
        </p>
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-[11px] uppercase tracking-wider text-ink-400">
              <th className="py-1.5 text-left">Nation</th><th className="py-1.5 text-right">Games</th><th className="py-1.5 text-right">Players</th>
              <th className="py-1.5 pl-6 text-left">Plays it most</th><th className="py-1.5 pl-4 text-left">Best win rate ({MIN_GAMES_SPLIT}+)</th><th className="py-1.5 text-right">Record</th>
            </tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.nation} className="border-t border-ink-800 hover:bg-ink-850/60">
                  <td className="py-2"><NationLink nation={r.nation} faction={r.faction} /></td>
                  <td className="py-2 text-right font-mono">{r.games}</td>
                  <td className="py-2 text-right font-mono">{r.pilots}</td>
                  <td className="py-2 pl-6"><PlayerLink name={r.most.p.name} className="font-normal" /> <span className="font-mono text-[11px] text-ink-500">×{r.most.games}</span></td>
                  <td className="py-2 pl-4">{r.best ? <><PlayerLink name={r.best.p.name} className="font-normal" /> <WinRate rec={r.best.rec} /></> : <span className="text-ink-500">—</span>}</td>
                  <td className="py-2 text-right"><Record rec={r.rec} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
