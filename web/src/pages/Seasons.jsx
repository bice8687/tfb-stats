import { Archive, Crown } from "lucide-react";
import { BASE, useData, useSeasons } from "../lib/data.jsx";
import { seasonBase, seasonSummary } from "../lib/seasons.js";
import { formatGameDate } from "../lib/discordTime.js";
import { Card, Empty, PageTitle, RankBadge, fmt, pct } from "../components/ui.jsx";

function dates(s) {
  if (s.first_date && s.last_date) return `${formatGameDate(s.first_date)} – ${formatGameDate(s.last_date)}`;
  return s.last_date ? `Last game ${formatGameDate(s.last_date)}` : "";
}

function SeasonCard({ s, live, viewing }) {
  const decided = s.allied_wins + s.axis_wins;
  return (
    <Card className={live ? "ring-1 ring-amber/30" : ""}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold uppercase tracking-wide text-ink-100">{s.season}</h2>
        <span className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${live ? "bg-amber-soft text-amber" : "bg-ink-800 text-ink-300"}`}>{live ? "In progress" : "Final"}</span>
      </div>
      <p className="mt-1 text-xs text-ink-400">{dates(s)}</p>
      <div className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">{live ? "Top three so far" : "Final podium"}</div>
      <ol className="mt-2 space-y-2">
        {(s.podium || []).map((p, i) => (
          <li key={p.name} className="flex items-center gap-3 text-sm">
            <RankBadge rank={i + 1} /><span className={i ? "text-ink-200" : "font-semibold text-ink-100"}>{p.name}</span>
            {i === 0 && !live && <span className="flex items-center gap-1 text-xs text-gold"><Crown size={13} aria-hidden />Champion</span>}
            <span className="ml-auto font-mono text-ink-300">{fmt(p.total_mmr)}</span>
          </li>
        ))}
      </ol>
      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-ink-800 pt-3 text-center">
        {[["Games", fmt(s.total_games)], ["Players", fmt(s.players)], ["Allied wins", decided ? pct(s.allied_wins / decided, 0) : "—"]].map(([k, v]) => (
          <div key={k}><dt className="text-[11px] text-ink-500">{k}</dt><dd className="font-mono text-ink-100">{v}</dd></div>
        ))}
      </dl>
      {viewing
        ? <p className="mt-4 text-center text-xs text-ink-500">You're viewing this season</p>
        : <a href={seasonBase(BASE, live ? null : s.id)} className="mt-4 block rounded-md border border-ink-700 py-2 text-center text-sm font-medium text-ink-200 hover:border-amber/50 hover:text-amber">Open {s.season}</a>}
    </Card>
  );
}

export default function Seasons() {
  const { d, season } = useData();
  const { seasons, liveSeason, loaded, error } = useSeasons();
  const current = season ? liveSeason : seasonSummary(d);
  // Between seasons the site still shows the finished one, until the next season's first game.
  const live = current && loaded && seasons.some((s) => s.season === current.season) ? null : current;
  return (
    <>
      <PageTitle kicker="This season and every finished one" title="Seasons" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {live && <SeasonCard s={live} live viewing={!season} />}
        {seasons.map((s) => <SeasonCard key={s.id} s={s} viewing={season === s.id || (!season && s.season === d.raw.season)} />)}
      </div>
      {error && <p className="mt-4 text-xs text-amber">Couldn't load the list of finished seasons. Reload the page to try again.</p>}
      {loaded && !seasons.length && (
        <div className="mt-4"><Empty><Archive className="mx-auto mb-2 text-ink-500" aria-hidden />No finished seasons yet. When this one ends, its standings, games and player pages are kept here.</Empty></div>
      )}
      <p className="mt-4 text-[11px] text-ink-500">A finished season opens as the full site: leaderboard, matches, records and player pages as they stood after its last game.</p>
    </>
  );
}
