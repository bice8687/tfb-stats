import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Handshake, Milestone } from "lucide-react";
import { careerOf } from "../lib/career.js";
import { formatGameDate } from "../lib/discordTime.js";
import { played } from "../lib/stats.js";
import { MIN_DUO, MIN_DUO_BOARD, MIN_PARTNERS, allDuos, duoBoard, partnerBoard, teammatesOf } from "../lib/teammates.js";
import { Card, Empty, PlayerLink, Record, WinRate, pct } from "./ui.jsx";

/** Win rate compared with what the side usually wins, in percentage points. */
function Diff({ x }) {
  const n = Math.round(x.diff * 100);
  return <span className={`font-mono ${n > 0 ? "text-win-ink" : n < 0 ? "text-loss-ink" : "text-ink-400"}`} title={`Their side usually wins ${pct(x.expected, 0)}`}>{n > 0 ? "+" : ""}{n}</span>;
}

export function TeammatesCard({ d, p, className }) {
  const rows = useMemo(() => teammatesOf(d, p), [d, p]);
  const partners = rows.filter((x) => played(x.partners)).sort((a, b) => played(b.partners) - played(a.partners)).slice(0, 3);
  return (
    <Card title="Teammates" icon={Handshake} className={className}>
      {rows.length ? (
        <table className="w-full text-sm">
          <thead><tr className="text-[11px] uppercase tracking-wider text-ink-400"><th className="py-1.5 text-left">Teammate</th><th className="whitespace-nowrap py-1.5 pl-3 text-right">W-L-D</th><th className="whitespace-nowrap py-1.5 pl-3 text-right">Win %</th><th className="whitespace-nowrap py-1.5 pl-3 text-right">vs usual</th></tr></thead>
          <tbody>
            {rows.slice(0, 8).map((x) => (
              <tr key={x.p.key} className="border-t border-ink-800">
                <td className="py-1.5 pr-2"><PlayerLink name={x.p.name} /></td>
                <td className="whitespace-nowrap py-1.5 pl-3 text-right"><Record rec={x} /></td>
                <td className="whitespace-nowrap py-1.5 pl-3 text-right"><WinRate rec={x} /></td>
                <td className="whitespace-nowrap py-1.5 pl-3 text-right">{x.decided >= MIN_DUO ? <Diff x={x} /> : <span className="text-ink-500">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <Empty>No teammates yet.</Empty>}
      {partners.length > 0 && (
        <p className="mt-3 text-xs text-ink-400">Shared a nation with: {partners.map((x, i) => <span key={x.p.key}>{i ? ", " : ""}<PlayerLink name={x.p.name} className="font-normal" /> <span className="font-mono text-ink-500">×{played(x.partners)}</span></span>)}</p>
      )}
      <p className="mt-3 text-[11px] text-ink-500">Most games on the same side first. “vs usual” is percentage points above or below how often their side wins over the season, shown from {MIN_DUO} decided games together. The whole side shares each result, so read it as a hint.</p>
    </Card>
  );
}

export function CareerCard({ d, p, className }) {
  const rows = useMemo(() => careerOf(d, p), [d, p]);
  return (
    <Card title="Season timeline" icon={Milestone} className={className}>
      {rows.length ? (
        <ol className="relative ml-1.5 space-y-3 border-l border-ink-700 pl-4">
          {rows.map((x) => {
            const date = d.gameById.get(x.game)?.date;
            return (
              <li key={`${x.game}${x.title}`} className="relative text-sm">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-amber" aria-hidden />
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-ink-100">{x.title}</span>
                  <span className="shrink-0 text-[11px] text-ink-500">{date && `${formatGameDate(date)} · `}<Link to={`/game/${x.game}`} className="font-mono hover:text-amber">#{x.game}</Link></span>
                </div>
                {x.detail && <div className="text-xs text-ink-400">{x.detail}</div>}
              </li>
            );
          })}
        </ol>
      ) : <Empty>No games played yet.</Empty>}
    </Card>
  );
}

function DuoList({ rows, value }) {
  if (!rows.length) return <Empty>Nobody qualifies yet.</Empty>;
  return (
    <ol className="space-y-2">
      {rows.map((x) => (
        <li key={x.a + x.b} className="flex items-baseline gap-3 text-sm">
          <span className="min-w-0 flex-1"><PlayerLink name={x.pa.name} /> <span className="text-ink-500">and</span> <PlayerLink name={x.pb.name} /></span>
          <span className="shrink-0">{value(x)}</span>
        </li>
      ))}
    </ol>
  );
}

export function DuoBoards({ d }) {
  const duos = useMemo(() => allDuos(d), [d]);
  const value = (x) => <><Record rec={x} /> <Diff x={x} /></>;
  const note = `${MIN_DUO_BOARD}+ decided games on the same side. The last number is percentage points compared with how often their side usually wins.`;
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Card title="Better together"><DuoList rows={duoBoard(d, { duos })} value={value} /><p className="mt-3 text-[11px] text-ink-500">{note}</p></Card>
      <Card title="Worse together"><DuoList rows={duoBoard(d, { duos, worst: true })} value={value} /><p className="mt-3 text-[11px] text-ink-500">{note}</p></Card>
      <Card title="Nation partners"><DuoList rows={partnerBoard(d, { duos })} value={(x) => <Record rec={x.partners} />} /><p className="mt-3 text-[11px] text-ink-500">Most games sharing one nation as main and co-op, {MIN_PARTNERS}+ games.</p></Card>
    </div>
  );
}
