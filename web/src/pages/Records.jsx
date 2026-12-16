import { Link } from "react-router-dom";
import { Crown, Flame, Medal, Swords, TrendingDown, Zap } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { nameKey, played, streaksOf } from "../lib/stats.js";
import { Card, Empty, FactionTag, PageTitle, PlayerLink, fmt } from "../components/ui.jsx";

function RecordTile({ icon: Icon, label, value, who, detail }) {
  return (
    <div className="rounded-xl border border-ink-700/70 bg-ink-900/80 p-4">
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-400"><Icon size={13} className="text-amber" />{label}</div>
      <div className="mt-2 font-display text-3xl font-semibold text-ink-100">{value}</div>
      <div className="mt-1 text-sm">{who}</div>
      {detail && <div className="mt-0.5 text-xs text-ink-500">{detail}</div>}
    </div>
  );
}

const names = (list) => list.map((p, i) => <span key={p.name}>{i ? ", " : ""}<PlayerLink name={p.name} /></span>);
function leaders(players, get) {
  let best = -Infinity, who = [];
  for (const p of players) {
    const v = get(p);
    if (v == null) continue;
    if (v > best) { best = v; who = [p]; } else if (v === best) who.push(p);
  }
  return { best, who };
}

export default function Records() {
  const { d } = useData();
  const ps = d.players.filter((p) => p.onSheet);

  const winS = leaders(ps, (p) => p.streaks.bestWin?.len);
  const lossS = leaders(ps, (p) => p.streaks.worstLoss?.len);
  const games = leaders(ps, (p) => p.games);
  const nationsPlayed = leaders(ps, (p) => p.nationList.length);
  const peak = d.history.length ? d.history.reduce((a, b) => (b.mmr > a.mmr ? b : a)) : null;
  const biggest = d.games.reduce((a, b) => (b.players.length > a.players.length ? b : a), d.games[0]);
  const factionRuns = streaksOf(d.games.map((g) => ({ game: g.id, result: g.result === "Draw" ? "Draw" : g.result === "Allies" ? "Win" : "Loss" })));
  const hot = ps.filter((p) => p.streaks.current && p.streaks.current.len >= 2)
    .sort((a, b) => b.streaks.current.len - a.streaks.current.len || a.rank - b.rank);
  const hotW = hot.filter((p) => p.streaks.current.type === "Win").slice(0, 8);
  const hotL = hot.filter((p) => p.streaks.current.type === "Loss").slice(0, 8);
  const wins = leaders(ps, (p) => p.record.w);

  // Iron men: most consecutive season games played.
  const ids = d.games.map((g) => g.id);
  const iron = leaders(ps, (p) => {
    const set = new Set(p.history.map((h) => h.game));
    let run = 0, bestRun = 0;
    for (const id of ids) { run = set.has(id) ? run + 1 : 0; bestRun = Math.max(bestRun, run); }
    return bestRun;
  });

  return (
    <>
      <PageTitle kicker="All-season bests" title="Records & streaks" />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <RecordTile icon={Flame} label="Longest win streak" value={winS.best > 0 ? winS.best : "—"} who={names(winS.who)} detail={winS.who.length === 1 ? `Games ${winS.who[0].streaks.bestWin.from}–${winS.who[0].streaks.bestWin.to}` : `${winS.who.length} players share it`} />
        <RecordTile icon={TrendingDown} label="Longest losing streak" value={lossS.best > 0 ? lossS.best : "—"} who={names(lossS.who)} detail={lossS.who.length === 1 ? `Games ${lossS.who[0].streaks.worstLoss.from}–${lossS.who[0].streaks.worstLoss.to}` : `${lossS.who.length} players share it`} />
        <RecordTile icon={Crown} label="Most games at #1" value={d.topCounts[0]?.n ?? "—"} who={d.topCounts[0] && <PlayerLink name={d.topCounts[0].name} />} detail="From MMR_History_Log" />
        <RecordTile icon={Crown} label="Longest reign at #1" value={d.bestReign?.len ?? "—"} who={d.bestReign && <PlayerLink name={d.bestReign.name} />} detail={d.bestReign && `Games ${d.bestReign.from}–${d.bestReign.to} in a row`} />
        <RecordTile icon={Medal} label="Highest #1 MMR" value={peak ? fmt(peak.mmr) : "—"} who={peak && <PlayerLink name={peak.top} />} detail={peak && `After game ${peak.game}`} />
        <RecordTile icon={Swords} label="Most games played" value={games.best} who={names(games.who)} detail="DNF not counted" />
        <RecordTile icon={Zap} label="Most consecutive games" value={iron.best} who={names(iron.who.slice(0, 4))} detail={iron.who.length > 4 ? `+${iron.who.length - 4} more` : "Without missing a game"} />
        <RecordTile icon={Swords} label="Most nations played" value={nationsPlayed.best} who={names(nationsPlayed.who)} />
        <RecordTile icon={Swords} label="Biggest game" value={biggest ? `${biggest.players.length} players` : "—"} who={biggest && <Link className="text-ink-100 hover:text-amber" to={`/game/${biggest.id}`}>Game {biggest.id}</Link>} />
        <RecordTile icon={Flame} label="Longest Allied run" value={factionRuns.bestWin?.len ?? 0} who={<FactionTag faction="Allies" />} detail={factionRuns.bestWin && `Games ${factionRuns.bestWin.from}–${factionRuns.bestWin.to}`} />
        <RecordTile icon={Flame} label="Longest Axis run" value={factionRuns.worstLoss?.len ?? 0} who={<FactionTag faction="Axis" />} detail={factionRuns.worstLoss && `Games ${factionRuns.worstLoss.from}–${factionRuns.worstLoss.to}`} />
        <RecordTile icon={Medal} label="Most wins" value={wins.best} who={names(wins.who)} detail={wins.who.length === 1 ? `Record ${wins.who[0].record.w}-${wins.who[0].record.l}${wins.who[0].record.d ? `-${wins.who[0].record.d}` : ""}` : `${wins.who.length} players share it`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="On a winning streak" icon={Flame}>
          {hotW.length ? <ul className="space-y-1.5">{hotW.map((p) => <li key={p.key} className="flex items-center gap-3 text-sm"><PlayerLink name={p.name} /><span className="ml-auto font-mono text-win-ink">{p.streaks.current.len} W</span></li>)}</ul> : <Empty>Nobody has won their last two games.</Empty>}
        </Card>
        <Card title="On a losing streak" icon={TrendingDown}>
          {hotL.length ? <ul className="space-y-1.5">{hotL.map((p) => <li key={p.key} className="flex items-center gap-3 text-sm"><PlayerLink name={p.name} /><span className="ml-auto font-mono text-loss-ink">{p.streaks.current.len} L</span></li>)}</ul> : <Empty>Nobody has lost their last two games.</Empty>}
        </Card>
      </div>
      <p className="mt-4 text-[11px] text-ink-500">Streaks count each player's own games in order; a draw ends a streak. Ties list every player who shares the record.</p>
    </>
  );
}
