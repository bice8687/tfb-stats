import { Link, useSearchParams } from "react-router-dom";
import { useData } from "../lib/data.jsx";
import { Card, GameOutcome, PageTitle, Segmented } from "../components/ui.jsx";
import { formatGameDate } from "../lib/discordTime.js";

const mains = (g, faction) => g.players.filter((r) => r.faction === faction && r.power === "Major" && r.role === "Main");

export default function Games() {
  const { d } = useData();
  const [params, setParams] = useSearchParams();
  const show = params.get("show") || "all";
  const list = [...d.games].reverse().filter((g) => show === "all" || g.result === show);
  const { Allies, Axis } = d.factionTotals;

  return (
    <>
      <PageTitle kicker={`${d.games.length} games · Allies ${Allies.w} · Axis ${Axis.w} · Draws ${Allies.d}`} title="Matches">
        <Segmented label="Filter by result" value={show} onChange={(v) => setParams(v === "all" ? {} : { show: v }, { replace: true })}
          options={[{ value: "all", label: "All" }, { value: "Allies", label: "Allied wins" }, { value: "Axis", label: "Axis wins" }, { value: "Draw", label: "Draws" }]} />
      </PageTitle>
      <Card bodyClass="p-0">
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-ink-700/60 text-[11px] uppercase tracking-wider text-ink-400">
                <th className="px-4 py-2.5 text-left">Game</th><th className="px-4 py-2.5 text-left">Date</th><th className="px-4 py-2.5 text-left">Result</th>
                <th className="px-4 py-2.5 text-left">Allied majors</th><th className="px-4 py-2.5 text-left">Axis majors</th>
                <th className="px-4 py-2.5 text-right">Players</th>
              </tr>
            </thead>
            <tbody>
              {list.map((g) => (
                <tr key={g.id} className="border-b border-ink-800/80 hover:bg-ink-850/70">
                  <td className="px-4 py-2.5"><Link to={`/game/${g.id}`} className="font-display text-lg font-semibold text-ink-100 hover:text-amber">#{g.id}</Link></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-ink-300" title={formatGameDate(g.date, { time: true })}>{formatGameDate(g.date) || <span className="text-ink-600">—</span>}</td>
                  <td className="px-4 py-2.5"><GameOutcome result={g.result} /></td>
                  {["Allies", "Axis"].map((f) => (
                    <td key={f} className="px-4 py-2.5 text-xs text-ink-300">
                      {mains(g, f).map((r, i) => (
                        <span key={r.name}>{i ? " · " : ""}<span className={f === "Allies" ? "text-allied-ink" : "text-axis-ink"}>{r.nation}</span> {r.name}</span>
                      ))}
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-right font-mono">{g.players.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
