import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Bar, CartesianGrid, ComposedChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Dot } from "recharts";
import { BarChart3, BookOpen, Crown, Flag, History, ListOrdered, Swords } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { MIN_GAMES_SPLIT, histogram, nameKey, niceDomain, played, undatedGames, winRate } from "../lib/stats.js";
import { gameAxis, withDates } from "../components/gameAxis.js";
import { Card, ChartTip, GameOutcome, PageTitle, PlayerLink, RankBadge, Stat, WinRate, fmt, pct } from "../components/ui.jsx";
import NextGame from "../components/NextGame.jsx";
import { formatGameDate } from "../lib/discordTime.js";

// Validated categorical order (dark surface). Holders get a slot in order of their
// first time at #1, so a colour never moves when new games arrive.
const SLOTS = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef"];
const OTHER = "#7b8597";

function RaceForFirst({ history, topCounts, gameById }) {
  const colors = useMemo(() => {
    const m = new Map();
    for (const h of history) if (!m.has(nameKey(h.top))) m.set(nameKey(h.top), m.size < SLOTS.length ? SLOTS[m.size] : OTHER);
    return m;
  }, [history]);
  const data = withDates(history.map((h) => ({ game: h.game, mmr: h.mmr, top: h.top })), gameById);
  const missing = data.filter((x) => !x.date).length;
  const byDate = missing === 0;
  if (!data.length) return <p className="text-sm text-ink-400">No history yet.</p>;
  return (
    <>
      <div className="h-64">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} />
            <XAxis {...gameAxis(byDate)} tickLine={false} axisLine={{ stroke: "#283142" }} minTickGap={14} />
            <YAxis tickLine={false} axisLine={false} domain={niceDomain(data.map((x) => x.mmr), 20)} width={52} />
            <Tooltip cursor={{ stroke: "#566176", strokeDasharray: "3 3" }} content={<ChartTip render={(pl) => {
              const t = pl[0].payload;
              return <><div className="font-semibold text-ink-100">After game {t.game}{t.date && <span className="ml-1 font-normal text-ink-400">· {formatGameDate(t.date)}</span>}</div><div><span style={{ color: colors.get(nameKey(t.top)) }}>■</span> {t.top} · {t.mmr}</div></>;
            }} />} />
            <Line type="stepAfter" dataKey="mmr" stroke="#3a4558" strokeWidth={2} isAnimationActive={false}
              dot={(props) => <Dot key={props.index} cx={props.cx} cy={props.cy} r={4.5} fill={colors.get(nameKey(props.payload.top))} stroke="#111620" strokeWidth={2} />}
              activeDot={{ r: 7, stroke: "#111620", strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {!byDate && missing < data.length && <p className="mt-1 text-[11px] text-ink-500">Spaced by game number until every game has a date ({missing} still {missing === 1 ? "doesn't" : "don't"}).</p>}
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
        {topCounts.map((t) => (
          <li key={t.name} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors.get(nameKey(t.name)) }} />
            <PlayerLink name={t.name} className="text-xs" /><span className="font-mono text-ink-400">{t.n} game{t.n === 1 ? "" : "s"} at #1</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Distribution({ players }) {
  const { bins, mean, sd } = useMemo(() => histogram(players.map((p) => p.total_mmr).filter((v) => v != null), 50), [players]);
  return (
    <>
      <div className="h-64">
        <ResponsiveContainer>
          <ComposedChart data={bins} margin={{ top: 10, right: 8, bottom: 0, left: -16 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#283142" }} minTickGap={10} />
            <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={44} />
            <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={<ChartTip render={(pl) => {
              const b = pl[0].payload;
              return <><div className="font-semibold text-ink-100">{b.from}–{b.to} MMR</div><div>{b.count} player{b.count === 1 ? "" : "s"}</div><div className="text-ink-400">Curve: {b.curve}</div></>;
            }} />} />
            <Bar dataKey="count" fill="#d9a441" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Line type="monotone" dataKey="curve" stroke="#d3d9e3" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 text-[11px] text-ink-400">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber" />Players per 50 MMR</span>
        <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-ink-200" />Normal curve fitted to the data (mean {Math.round(mean)}, SD {Math.round(sd)})</span>
      </p>
    </>
  );
}

function Nations({ nations }) {
  const list = nations.slice(0, 16);
  const max = Math.max(...list.map((n) => n.rows));
  return (
    <div className="overflow-x-auto scroll-thin">
      <table className="w-full min-w-[520px] text-sm">
        <thead><tr className="text-[11px] uppercase tracking-wider text-ink-400">
          <th className="py-1.5 text-left">Nation</th><th className="py-1.5 text-left">Times picked</th>
          <th className="py-1.5 text-right">Games present</th><th className="py-1.5 text-right">As major</th><th className="py-1.5 text-right">Win %</th>
        </tr></thead>
        <tbody>
          {list.map((n) => (
            <tr key={n.nation} className="border-t border-ink-800">
              <td className="py-1.5"><span className="flex items-center gap-2"><span className={`h-2 w-2 rounded-sm ${n.faction === "Allies" ? "bg-allied" : "bg-axis"}`} />{n.nation}</span></td>
              <td className="w-2/5 py-1.5 pr-4">
                <span className="flex items-center gap-2">
                  <span className="h-2 rounded-sm bg-ink-500" style={{ width: `${(n.rows / max) * 100}%` }} />
                  <span className="font-mono text-xs text-ink-300">{n.rows}</span>
                </span>
              </td>
              <td className="py-1.5 text-right font-mono">{played(n)}</td>
              <td className="py-1.5 text-right font-mono text-ink-400">{played(n.byKind.Major) ? "Yes" : "—"}</td>
              <td className="py-1.5 text-right"><WinRate rec={n} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard({ onRules }) {
  const { d, raw, season } = useData();
  const { Allies, Axis } = d.factionTotals;
  const ranked = d.players.filter((p) => p.onSheet);
  const top = ranked[0];
  const decided = Allies.w + Allies.l;

  return (
    <>
      <PageTitle kicker={`${raw.season} · Hearts of Iron IV · The Final Battle`} title="Season overview">
        <button onClick={onRules} className="flex items-center gap-2 rounded-lg border border-amber/40 bg-amber-soft px-3 py-2 text-sm font-semibold text-amber hover:bg-amber/20">
          <BookOpen size={16} /> Disclaimer & rules
        </button>
      </PageTitle>

      <NextGame />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Games played" value={fmt(d.games.length)} />
        <Stat label="Players" value={fmt(ranked.length)} />
        <Stat label="Allied wins" value={Allies.w} accent="text-allied-ink" sub={`${pct(winRate(Allies))} of ${decided} decided`} />
        <Stat label="Axis wins" value={Axis.w} accent="text-axis-ink" sub={`${pct(winRate(Axis))} of ${decided} decided`} />
        <Stat label="Draws" value={Allies.d} accent="text-draw-ink" />
        <Stat label={season ? "Champion" : "Current #1"} value={top ? <Link to={`/player/${encodeURIComponent(top.name)}`} className="hover:text-amber">{top.name}</Link> : "—"} accent="text-gold" sub={top ? `${fmt(top.total_mmr)} MMR` : ""} />
      </div>

      <div className="mb-6">
        <div className="mb-1 flex justify-between font-mono text-[11px] uppercase tracking-widest">
          <span className="text-allied-ink">Allies {pct(winRate(Allies))}</span><span className="text-axis-ink">Axis {pct(winRate(Axis))}</span>
        </div>
        <div className="flex h-3 gap-[2px] overflow-hidden rounded">
          <div className="bg-allied" style={{ width: `${(winRate(Allies) || 0) * 100}%` }} />
          <div className="flex-1 bg-axis" />
        </div>
        <div className="mt-3 flex flex-wrap gap-[3px]" aria-label="Every game's winner, in order">
          {d.games.map((g) => (
            <Link key={g.id} to={`/game/${g.id}`} title={`Game ${g.id}: ${g.result === "Draw" ? "Draw" : `${g.result === "Allies" ? "Allied" : "Axis"} win`}`}
              className={`flex h-6 min-w-[1.6rem] items-center justify-center rounded-[3px] px-1 font-mono text-[10px] font-bold text-ink-950 hover:ring-2 hover:ring-ink-100/70 ${g.result === "Allies" ? "bg-allied" : g.result === "Axis" ? "bg-axis" : "bg-draw"}`}>
              {g.id}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Race for #1" icon={Crown}><RaceForFirst history={d.history} topCounts={d.topCounts} gameById={d.gameById} /></Card>
        <Card title="MMR distribution" icon={BarChart3}><Distribution players={ranked} /></Card>

        <Card title="Top 10" icon={ListOrdered} action={<Link to="/leaderboard" className="text-xs text-amber hover:underline">Full leaderboard →</Link>}>
          <ol className="space-y-1.5">
            {ranked.slice(0, 10).map((p) => (
              <li key={p.key} className="flex items-center gap-3 text-sm">
                <RankBadge rank={p.rank} /><PlayerLink name={p.name} />
                <span className="ml-auto flex items-center gap-4">
                  <WinRate rec={p.record} className="hidden sm:inline" />
                  <span className="w-14 text-right font-mono font-semibold text-ink-100">{fmt(p.total_mmr)}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Recent matches" icon={History} action={<Link to="/games" className="text-xs text-amber hover:underline">All matches →</Link>}>
          <ul className="divide-y divide-ink-800">
            {[...d.games].reverse().slice(0, 8).map((g) => (
              <li key={g.id} className="flex items-center gap-3 py-2 text-sm">
                <Link to={`/game/${g.id}`} className="w-12 font-display text-base font-semibold text-ink-100 hover:text-amber">#{g.id}</Link>
                <GameOutcome result={g.result} />
                {g.date && <span className="text-xs text-ink-500">{formatGameDate(g.date)}</span>}
                <span className="ml-auto flex items-center gap-1 text-xs text-ink-400"><Swords size={12} />{g.players.length} players</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Most-played nations" icon={Flag} className="lg:col-span-2">
          <Nations nations={d.nations} />
          <p className="mt-3 text-[11px] text-ink-500">“Times picked” counts every player slot (a main plus its co-ops). A nation's win % counts each game once, so a major's record follows its side's record in the games it was in.</p>
        </Card>
      </div>
    </>
  );
}
