import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Swords, Users } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { formatGameDate } from "../lib/discordTime.js";
import { MIN_GAMES_SPLIT, played, winRate } from "../lib/stats.js";
import { bestPilot, findNation, nationGames, pilotsOf } from "../lib/nations.js";
import { Card, Empty, FactionTag, PageTitle, PlayerLink, Record, ResultPill, Stat, WinRate, pct } from "../components/ui.jsx";

export default function Nation() {
  const { name } = useParams();
  const { d } = useData();
  const [all, setAll] = useState(false);
  const n = findNation(d, name);
  const pilots = useMemo(() => (n ? pilotsOf(d, n.nation) : []), [d, n]);
  const games = useMemo(() => (n ? nationGames(d, n.nation).reverse() : []), [d, n]);
  if (!n) return <Empty>Nobody has played “{name}” this season. <Link className="text-amber underline" to="/nations">All nations</Link></Empty>;

  const side = d.factionTotals[n.faction];
  const best = bestPilot(pilots);
  const every = played(n) === d.games.length;
  const shown = all ? pilots : pilots.slice(0, 12);
  return (
    <>
      <div className="mb-4 text-xs"><Link to="/nations" className="text-ink-400 hover:text-amber">← All nations</Link></div>
      <PageTitle kicker={played(n.byKind.Major) ? "Major" : "Minor"} title={n.nation}><FactionTag faction={n.faction} /></PageTitle>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Record" value={<Record rec={n} />} sub={every ? `In every game, so the same as the ${n.faction}` : `${n.faction} overall: ${pct(winRate(side), 0)}`} />
        <Stat label="Players" value={pilots.length} sub={`${n.rows} player slots in ${played(n)} games`} />
        <Stat label="Plays it most" value={<PlayerLink name={pilots[0].p.name} className="block truncate" />} sub={`${pilots[0].games} game${pilots[0].games === 1 ? "" : "s"}`} />
        <Stat label="Best win rate" value={best ? <PlayerLink name={best.p.name} className="block truncate" /> : "—"} sub={best ? `${pct(best.wr, 0)} of ${best.rec.w + best.rec.l} decided games` : `Nobody has ${MIN_GAMES_SPLIT} decided games yet`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Players" icon={Users}>
          <table className="w-full text-sm">
            <thead><tr className="text-[11px] uppercase tracking-wider text-ink-400"><th className="py-1.5 text-left">Player</th><th className="py-1.5 text-right">Games</th><th className="whitespace-nowrap py-1.5 pl-3 text-right">W-L-D</th><th className="whitespace-nowrap py-1.5 pl-3 text-right">Win %</th></tr></thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.p.key} className="border-t border-ink-800">
                  <td className="py-1.5 pr-2">
                    <PlayerLink name={x.p.name} />
                    {x.kinds.Coop > 0 && <span className="ml-2 text-[11px] text-ink-500">{x.kinds.Coop === x.games ? "co-op" : `${x.kinds.Coop} co-op`}</span>}
                  </td>
                  <td className="py-1.5 text-right font-mono">{x.games}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3 text-right"><Record rec={x.rec} /></td>
                  <td className="whitespace-nowrap py-1.5 pl-3 text-right"><WinRate rec={x.rec} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {pilots.length > 12 && <button type="button" onClick={() => setAll(!all)} className="mt-3 text-xs text-amber hover:underline">{all ? "Show fewer" : `Show all ${pilots.length} players`}</button>}
          <p className="mt-3 text-[11px] text-ink-500">Small samples swing a lot: the number in brackets is decided games. The {n.faction} have won {pct(winRate(side), 0)} of theirs this season.</p>
        </Card>
        <Card title="Games" icon={Swords}>
          <div className="max-h-[34rem] overflow-y-auto scroll-thin pr-1">
            <ul className="divide-y divide-ink-800">
              {games.map((g) => (
                <li key={g.id} className="flex items-start gap-3 py-2 text-sm">
                  <Link to={`/game/${g.id}`} className="w-9 shrink-0 font-mono text-ink-100 hover:text-amber">#{g.id}</Link>
                  <span className="min-w-0 flex-1">
                    {g.rows.map((r, i) => <span key={r.name}>{i ? ", " : ""}<PlayerLink name={r.name} className="font-normal" />{r.kind === "Coop" && <span className="text-ink-500"> (co-op)</span>}</span>)}
                    {g.date && <span className="block text-[11px] text-ink-500">{formatGameDate(g.date)}</span>}
                  </span>
                  <ResultPill result={g.result} />
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
    </>
  );
}
