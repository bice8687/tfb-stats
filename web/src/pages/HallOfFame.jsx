import { Skull, Trophy } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { MIN_GAMES_OVERALL, MIN_GAMES_SPLIT, played, rateBoard, winRate } from "../lib/stats.js";
import { Card, Empty, PageTitle, PlayerLink, RankBadge, WinRate, fmt } from "../components/ui.jsx";

function Board({ title, note, rows, value }) {
  return (
    <Card title={title}>
      {rows.length ? (
        <ol className="space-y-1.5">
          {rows.map((r, i) => (
            <li key={r.p.key} className="flex items-center gap-3 text-sm">
              <span className="w-5 text-right font-mono text-xs text-ink-500">{i + 1}</span>
              <PlayerLink name={r.p.name} />
              <span className="ml-auto">{value(r)}</span>
            </li>
          ))}
        </ol>
      ) : <Empty>Nobody qualifies yet.</Empty>}
      {note && <p className="mt-3 text-[11px] text-ink-500">{note}</p>}
    </Card>
  );
}

const wrValue = (r) => <WinRate wr={r.wr} n={r.n} />;

function boards(d, worst) {
  const ps = d.players.filter((p) => p.onSheet);
  const split = { min: MIN_GAMES_SPLIT, worst };
  return [
    { title: worst ? "Worst win rate" : "Best win rate", note: `${MIN_GAMES_OVERALL}+ decided games.`, rows: rateBoard(ps, (p) => p.record, { min: MIN_GAMES_OVERALL, worst }), value: wrValue },
    { title: worst ? "Worst as Allies" : "Best as Allies", note: `${MIN_GAMES_SPLIT}+ decided Allied games.`, rows: rateBoard(ps, (p) => p.faction.Allies, split), value: wrValue },
    { title: worst ? "Worst as Axis" : "Best as Axis", note: `${MIN_GAMES_SPLIT}+ decided Axis games.`, rows: rateBoard(ps, (p) => p.faction.Axis, split), value: wrValue },
    { title: worst ? "Worst major main" : "Best major main", note: `${MIN_GAMES_SPLIT}+ decided games as a Major.`, rows: rateBoard(ps, (p) => p.kind.Major, split), value: wrValue },
    { title: worst ? "Worst co-op" : "Best co-op", note: `${MIN_GAMES_SPLIT}+ decided co-op games.`, rows: rateBoard(ps, (p) => p.kind.Coop, split), value: wrValue },
    { title: worst ? "Worst minor" : "Best minor", note: `${MIN_GAMES_SPLIT}+ decided minor games.`, rows: rateBoard(ps, (p) => p.kind.Minor, split), value: wrValue },
  ];
}

function NationMasters({ d, worst }) {
  const rows = [];
  for (const n of d.nations) {
    const best = rateBoard(d.players.filter((p) => p.onSheet), (p) => p.nations.get(n.nation), { min: MIN_GAMES_SPLIT, worst, limit: 1 })[0];
    if (best && (worst ? best.wr < 0.5 : best.wr > 0.5)) rows.push({ nation: n.nation, faction: n.faction, ...best });
  }
  rows.sort((a, b) => (worst ? a.wr - b.wr : b.wr - a.wr) || b.n - a.n);
  return (
    <Card title={worst ? "Nation nightmares" : "Nation masters"} className="md:col-span-2 xl:col-span-3">
      {rows.length ? (
        <div className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <div key={r.nation} className="flex items-center gap-2 text-sm">
              <span className={`h-2 w-2 shrink-0 rounded-sm ${r.faction === "Allies" ? "bg-allied" : "bg-axis"}`} />
              <span className="w-28 shrink-0 truncate text-ink-400" title={r.nation}>{r.nation}</span>
              <PlayerLink name={r.p.name} />
              <span className="ml-auto"><WinRate wr={r.wr} n={r.n} /></span>
            </div>
          ))}
        </div>
      ) : <Empty>Nobody has {MIN_GAMES_SPLIT}+ decided games on one nation yet.</Empty>}
      <p className="mt-3 text-[11px] text-ink-500">{worst ? "Lowest" : "Highest"} win rate on each nation, {MIN_GAMES_SPLIT}+ decided games on it ({worst ? "below" : "above"} 50% only).</p>
    </Card>
  );
}

export default function HallOfFame() {
  const { d } = useData();
  const ranked = d.players.filter((p) => p.onSheet);
  const podium = ranked.slice(0, 3);
  const bottom = ranked.slice(-3).reverse();
  const penalised = ranked.filter((p) => p.penalty).sort((a, b) => Math.abs(b.penalty) - Math.abs(a.penalty)).slice(0, 5);

  return (
    <>
      <PageTitle kicker="Best and worst of the season" title="Hall of Fame & Shame" />

      <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold uppercase tracking-[0.14em] text-gold"><Trophy size={20} />Hall of Fame</h2>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {podium.map((p) => (
          <div key={p.key} className={`rounded-xl border p-4 ${p.rank === 1 ? "border-gold/50 bg-gold/5" : p.rank === 2 ? "border-silver/40 bg-silver/5" : "border-bronze/40 bg-bronze/5"}`}>
            <div className="flex items-center gap-3"><RankBadge rank={p.rank} size="lg" /><div><PlayerLink name={p.name} className="font-display text-xl" /><div className="font-mono text-sm text-ink-300">{fmt(p.total_mmr)} MMR</div></div></div>
            <div className="mt-3 flex justify-between text-xs text-ink-400"><span>{p.major_wins} major wins</span><WinRate rec={p.record} /></div>
          </div>
        ))}
      </div>
      <div className="mb-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {boards(d, false).map((b) => <Board key={b.title} {...b} />)}
        <Board title="Most major wins" note="From the MMR tab." rows={[...ranked].sort((a, b) => b.major_wins - a.major_wins || (a.rank - b.rank)).slice(0, 5).map((p) => ({ p }))} value={(r) => <span className="font-mono text-ink-100">{r.p.major_wins}</span>} />
        <Board title="Most games" note="Games played from Game_Log." rows={[...ranked].sort((a, b) => b.games - a.games || a.rank - b.rank).slice(0, 5).map((p) => ({ p }))} value={(r) => <span className="font-mono text-ink-100">{r.p.games}</span>} />
        <Board title="Most MVPs" note="From the MMR tab." rows={ranked.filter((p) => p.mvp).sort((a, b) => b.mvp - a.mvp).slice(0, 5).map((p) => ({ p }))} value={(r) => <span className="font-mono text-ink-100">{r.p.mvp}</span>} />
        <NationMasters d={d} worst={false} />
      </div>

      <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold uppercase tracking-[0.14em] text-axis-ink"><Skull size={20} />Hall of Shame</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {boards(d, true).map((b) => <Board key={b.title} {...b} />)}
        <Board title="Bottom of the table" note="Lowest Total MMR." rows={bottom.map((p) => ({ p }))} value={(r) => <span className="font-mono text-ink-100">{fmt(r.p.total_mmr)}</span>} />
        <Board title="Longest losing streak" note="A draw ends a streak." rows={[...ranked].filter((p) => p.streaks.worstLoss).sort((a, b) => b.streaks.worstLoss.len - a.streaks.worstLoss.len || a.rank - b.rank).slice(0, 5).map((p) => ({ p }))} value={(r) => <span className="font-mono text-loss-ink">{r.p.streaks.worstLoss.len} <span className="text-[11px] text-ink-500">G{r.p.streaks.worstLoss.from}–{r.p.streaks.worstLoss.to}</span></span>} />
        <Board title="Penalties" note="From the MMR tab." rows={penalised.map((p) => ({ p }))} value={(r) => <span className="font-mono text-loss-ink">-{Math.abs(r.p.penalty)}</span>} />
        <NationMasters d={d} worst={true} />
      </div>
    </>
  );
}
