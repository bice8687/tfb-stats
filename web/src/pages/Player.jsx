import { Link, useParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, CalendarClock, ChevronLeft, ChevronRight, Flame, GitCompare, LineChart as LineIcon, Map, Medal, Shield, Swords } from "lucide-react";
import { useMemo } from "react";
import { personalRecords } from "../lib/compare.js";
import { achievementsFor, context } from "../lib/achievements.js";
import { AchievementTile, CopyLink } from "../components/Achievements.jsx";
import { CareerCard, TeammatesCard } from "../components/Teammates.jsx";
import { useData, useNow } from "../lib/data.jsx";
import { INACTIVE_DAYS, KIND_LABEL, findPlayer, isInactive, lastPlayed, niceDomain, undatedGames, winRate } from "../lib/stats.js";
import { formatGameDate, relativeTime } from "../lib/discordTime.js";
import { gameAxis, withDates } from "../components/gameAxis.js";
import { Card, ChartTip, Empty, FactionTag, FormStrip, KindTag, NationLink, PageTitle, RankBadge, Record, ResultPill, Stat, WinRate, fmt, pct, playerPath } from "../components/ui.jsx";

const ALLIED = "#338ced", AXIS = "#eb6263";

function MmrChart({ timeline, rules, d }) {
  const data = withDates(timeline, d.gameById);
  const missing = undatedGames(d, timeline.map((t) => t.game)).length;
  const byDate = missing === 0;
  const last = data[data.length - 1];
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-ink-300">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-allied" />Allied MMR <b className="font-mono text-ink-100">{last.allied}</b></span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-axis" />Axis MMR <b className="font-mono text-ink-100">{last.axis}</b></span>
      </div>
      <div className="h-64">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} />
            <XAxis {...gameAxis(byDate)} tickLine={false} axisLine={{ stroke: "#283142" }} minTickGap={12} />
            <YAxis tickLine={false} axisLine={false} domain={niceDomain(data.flatMap((t) => [t.allied, t.axis]))} width={52} />
            <Tooltip cursor={{ stroke: "#566176", strokeDasharray: "3 3" }} content={<ChartTip render={(pl) => {
              const t = pl[0].payload;
              return (<>
                <div className="mb-1 font-semibold text-ink-100">Game {t.game}{t.dnf ? " (DNF)" : ""}{t.date && <span className="ml-1 font-normal text-ink-400">· {formatGameDate(t.date)}</span>}</div>
                <div>Change: <b className={t.delta > 0 ? "text-win-ink" : t.delta < 0 ? "text-loss-ink" : ""}>{t.delta > 0 ? "+" : ""}{t.delta}</b></div>
                <div className="text-allied-ink">Allied {t.allied}</div>
                <div className="text-axis-ink">Axis {t.axis}</div>
              </>);
            }} />} />
            <Line type="stepAfter" dataKey="allied" stroke={ALLIED} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "#111620", strokeWidth: 2 }} isAnimationActive={false} />
            <Line type="stepAfter" dataKey="axis" stroke={AXIS} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: "#111620", strokeWidth: 2 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-ink-500">
        Rebuilt game by game with the sheet's own point table ({rules?.threshold_note}). The end values match the MMR tab exactly. MVP, captain and penalty adjustments only apply to Total MMR.
        {!byDate && ` Spaced by game number: it switches to real dates once every game here has one (${missing} still ${missing === 1 ? "doesn't" : "don't"}).`}
      </p>
    </div>
  );
}

function SplitTable({ title, rows }) {
  return (
    <table className="w-full text-sm">
      <thead><tr className="text-[11px] uppercase tracking-wider text-ink-400"><th className="py-1.5 text-left font-semibold">{title}</th><th className="py-1.5 text-right font-semibold">W-L-D</th><th className="py-1.5 text-right font-semibold">Win %</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-t border-ink-800">
            <td className="py-1.5 pr-2">{r.label}</td>
            <td className="py-1.5 text-right"><Record rec={r.rec} /></td>
            <td className="py-1.5 text-right"><WinRate rec={r.rec} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
const Row = ({ label, children }) => <div className="flex items-baseline justify-between gap-3"><dt className="text-ink-400">{label}</dt><dd className="text-right font-mono">{children}</dd></div>;
const GameRef = ({ id }) => <Link to={`/game/${id}`} className="text-[11px] text-ink-500 hover:text-amber">G{id}</Link>;

export default function Player() {
  const { name } = useParams();
  const { d, raw, season } = useData();
  const now = useNow();
  const p = findPlayer(d, name);
  const ach = useMemo(() => (p ? achievementsFor(p, context(d)) : []), [p, d]);
  if (!p) return <Empty>No player called “{name}”. <Link className="text-amber underline" to="/leaderboard">Back to the leaderboard</Link></Empty>;

  const ranked = d.players.filter((x) => x.onSheet);
  const i = ranked.indexOf(p);
  const prev = i > 0 ? ranked[i - 1] : null, next = i >= 0 && i < ranked.length - 1 ? ranked[i + 1] : null;
  const s = p.streaks;
  const lp = lastPlayed(d, p);
  const inactive = !season && isInactive(lp, now); // in a finished season nobody is playing
  const lean = p.faction.Allies.w + p.faction.Allies.l + p.faction.Allies.d >= p.faction.Axis.w + p.faction.Axis.l + p.faction.Axis.d ? "Allies" : "Axis";

  return (
    <>
      <div className="mb-4 flex items-center justify-between text-xs">
        <Link to="/leaderboard" className="text-ink-400 hover:text-amber">← Leaderboard</Link>
        <div className="flex gap-2">
          {prev && <Link to={playerPath(prev.name)} className="flex items-center gap-1 rounded-md border border-ink-700 px-2 py-1 text-ink-300 hover:border-amber/50 hover:text-amber"><ChevronLeft size={14} />#{prev.rank} {prev.name}</Link>}
          {next && <Link to={playerPath(next.name)} className="flex items-center gap-1 rounded-md border border-ink-700 px-2 py-1 text-ink-300 hover:border-amber/50 hover:text-amber">#{next.rank} {next.name}<ChevronRight size={14} /></Link>}
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <RankBadge rank={p.rank} size="lg" />
        <div className="min-w-0">
          <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-amber">{p.rank ? `Rank ${p.rank} of ${ranked.length}` : "Not on the MMR tab"}</div>
          <h1 className="truncate font-display text-4xl font-semibold tracking-wide text-ink-100">{p.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-400">
            <span>Plays mostly</span><FactionTag faction={lean} />
            {lp && (
              <span className={`flex items-center gap-1 ${inactive ? "text-amber" : ""}`} title={inactive ? `No games in the last ${INACTIVE_DAYS} days` : undefined}>
                <CalendarClock size={13} />Last game <Link to={`/game/${lp.game}`} className="font-mono text-ink-200 hover:text-amber">#{lp.game}</Link>
                {lp.date && <span>· {lp.before ? `before ${formatGameDate(lp.date)}` : relativeTime(Date.parse(lp.date), now)}</span>}
                {inactive && <span className="rounded bg-amber-soft px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider">Inactive</span>}
              </span>
            )}
            <Link to={`/head-to-head?a=${encodeURIComponent(p.name)}`} className="flex items-center gap-1 text-ink-300 hover:text-amber"><GitCompare size={13} />Compare</Link>
            <CopyLink />
            {s.current && <span className={`flex items-center gap-1 ${s.current.type === "Win" ? "text-win-ink" : "text-loss-ink"}`}><Flame size={13} />{s.current.len}-game {s.current.type === "Win" ? "win" : "losing"} streak</span>}
          </div>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total MMR" value={fmt(p.total_mmr)} accent="text-amber" />
        <Stat label="Allied MMR" value={fmt(p.allied_mmr)} accent="text-allied-ink" />
        <Stat label="Axis MMR" value={fmt(p.axis_mmr)} accent="text-axis-ink" />
        <Stat label="Record" value={<Record rec={p.record} />} sub={`${p.games} games${p.dnf.length ? ` · ${p.dnf.length} DNF not counted` : ""}`} />
        <Stat label="Win rate" value={pct(p.wr, 0)} sub={`${p.record.w + p.record.l} decided games`} />
        <Stat label="Major wins" value={p.major_wins} sub={`MVP ${p.mvp} · Capt. ${p.captain_wins} · Pen. ${p.penalty}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="MMR by game" icon={LineIcon} className="lg:col-span-2">
          {p.timeline ? <MmrChart timeline={p.timeline} rules={raw.rules} d={d} /> : <Empty>No game-by-game chart for this player: the rebuilt values don't match the sheet, so only the sheet totals are shown.</Empty>}
        </Card>
        <Card title="Personal records" icon={Medal}>
          {(() => {
            const r = personalRecords(p);
            return (
              <dl className="space-y-2.5 text-sm">
                <Row label="Longest win streak"><span className="text-win-ink">{s.bestWin ? s.bestWin.len : "—"}</span> {s.bestWin && <span className="text-[11px] text-ink-500">G{s.bestWin.from}–{s.bestWin.to}</span>}</Row>
                <Row label="Longest losing streak"><span className="text-loss-ink">{s.worstLoss ? s.worstLoss.len : "—"}</span> {s.worstLoss && <span className="text-[11px] text-ink-500">G{s.worstLoss.from}–{s.worstLoss.to}</span>}</Row>
                <Row label="Current streak">{s.current ? `${s.current.len} ${s.current.type === "Win" ? "W" : "L"}` : "—"}</Row>
                {r.peakAllied && <Row label="Peak Allied MMR"><span className="text-allied-ink">{fmt(r.peakAllied.allied)}</span> <GameRef id={r.peakAllied.game} /></Row>}
                {r.peakAxis && <Row label="Peak Axis MMR"><span className="text-axis-ink">{fmt(r.peakAxis.axis)}</span> <GameRef id={r.peakAxis.game} /></Row>}
                {r.bestGame && <Row label="Biggest gain"><span className="text-win-ink">{signed(r.bestGame.delta)}</span> <GameRef id={r.bestGame.game} /></Row>}
                {r.worstGame && <Row label="Biggest loss"><span className="text-loss-ink">{signed(r.worstGame.delta)}</span> <GameRef id={r.worstGame.game} /></Row>}
                {r.avg && <Row label="Avg change / game">{signed(Math.round(r.avg.avg * 10) / 10)}</Row>}
                <Row label="Best nation">{r.bestNation ? <>{r.bestNation.nation} <span className="text-[11px] text-ink-500">{pct(r.bestNation.wr, 0)} of {r.bestNation.decided}</span></> : "—"}</Row>
                <Row label="Nations played">{p.nationList.length}</Row>
              </dl>
            );
          })()}
          <p className="mt-3 text-[11px] text-ink-500">A draw ends a streak. Peaks and MMR changes come from the game-by-game replay{p.timeline ? "" : " (not available for this player)"}. Best nation needs 3+ decided games on it.</p>
        </Card>

        <Card title="By side and role" icon={Shield}>
          <SplitTable title="Side" rows={["Allies", "Axis"].map((f) => ({ key: f, label: <FactionTag faction={f} />, rec: p.faction[f] }))} />
          <div className="h-4" />
          <SplitTable title="Role" rows={["Major", "Coop", "Minor"].map((k) => ({ key: k, label: KIND_LABEL[k], rec: p.kind[k] }))} />
        </Card>
        <Card title="Nations" icon={Map} className="lg:col-span-2">
          <div className="max-h-80 overflow-y-auto scroll-thin pr-1">
            <SplitTable title="Nation" rows={p.nationList.map((n) => ({ key: n.nation, label: <NationLink nation={n.nation} faction={n.faction} />, rec: n }))} />
          </div>
        </Card>

        <CareerCard d={d} p={p} />
        <TeammatesCard d={d} p={p} className="lg:col-span-2" />

        <Card title={`Achievements · ${ach.filter((a) => a.tier >= 0).length} of ${ach.length}`} icon={Award} className="lg:col-span-3"
          action={<Link to="/hall-of-fame#achievements" className="text-xs text-amber hover:underline">Who has what →</Link>}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {[...ach].sort((x, y) => y.tier - x.tier).map((a) => <AchievementTile key={a.id} a={a} />)}
          </div>
          <p className="mt-3 text-[11px] text-ink-500">Bronze, silver and gold tiers. Each one is a count you can check on this site: games, wins and streaks from Game_Log, awards from the MMR tab, #1 from MMR_History_Log.</p>
        </Card>
        <Card title="Game history" icon={Swords} className="lg:col-span-3">
          <div className="mb-4"><FormStrip history={p.history} size="lg" /></div>
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-[11px] uppercase tracking-wider text-ink-400"><th className="py-1.5 text-left">Game</th><th className="py-1.5 text-left">Nation</th><th className="py-1.5 text-left">Side</th><th className="py-1.5 text-left">Role</th><th className="py-1.5 text-left">Result</th><th className="py-1.5 text-right">MMR change</th></tr></thead>
              <tbody>
                {[...p.history].reverse().map((h) => {
                  const t = p.timeline?.find((x) => x.game === h.game && !x.dnf);
                  return (
                    <tr key={h.game} className="border-t border-ink-800 hover:bg-ink-850/60">
                      <td className="py-1.5">
                        <Link to={`/game/${h.game}`} className="font-mono text-ink-100 hover:text-amber">#{h.game}</Link>
                        {d.gameById.get(h.game)?.date && <span className="ml-2 whitespace-nowrap text-[11px] text-ink-500">{formatGameDate(d.gameById.get(h.game).date)}</span>}
                      </td>
                      <td className="py-1.5"><NationLink nation={h.nation} dot={false} /></td>
                      <td className="py-1.5"><FactionTag faction={h.faction} /></td>
                      <td className="py-1.5"><KindTag kind={h.kind} /></td>
                      <td className="py-1.5"><ResultPill result={h.result} /></td>
                      <td className={`py-1.5 text-right font-mono ${t?.delta > 0 ? "text-win-ink" : t?.delta < 0 ? "text-loss-ink" : "text-ink-400"}`}>{t ? `${t.delta > 0 ? "+" : ""}${t.delta}` : "—"}</td>
                    </tr>
                  );
                })}
                {p.dnf.map((x) => (
                  <tr key={`dnf${x.game}`} className="border-t border-ink-800 text-ink-500">
                    <td className="py-1.5"><Link to={`/game/${x.game}`} className="font-mono hover:text-amber">#{x.game}</Link></td>
                    <td className="py-1.5" colSpan={5}>DNF — not counted as a game played</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
