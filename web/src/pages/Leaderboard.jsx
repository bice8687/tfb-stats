import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { INACTIVE_DAYS, isInactive, lastPlayed, winRate } from "../lib/stats.js";
import { formatGameDate, relativeTime } from "../lib/discordTime.js";
import { Card, Empty, FormStrip, PageTitle, PlayerLink, RankBadge, Record, Segmented, WinRate, fmt } from "../components/ui.jsx";

const COLS = [
  { key: "rank", label: "#", get: (p) => p.rank ?? 1e9, align: "left" },
  { key: "name", label: "Player", get: (p) => p.name.toLowerCase(), align: "left" },
  { key: "total", label: "Total MMR", get: (p) => p.total_mmr ?? -1 },
  { key: "allied", label: "Allied", get: (p) => p.allied_mmr ?? -1 },
  { key: "axis", label: "Axis", get: (p) => p.axis_mmr ?? -1 },
  { key: "majw", label: "Major W", get: (p) => p.major_wins },
  { key: "games", label: "Games", get: (p) => p.games, title: "Games played from Game_Log (DNF not counted)" },
  { key: "rec", label: "W-L-D", get: (p) => p.record.w, title: "Wins-Losses-Draws" },
  { key: "wr", label: "Win %", get: (p) => p.wr ?? -1, title: "Wins / (Wins + Losses). Draws excluded. Sample size in brackets." },
  { key: "awr", label: "Allied %", get: (p) => winRate(p.faction.Allies) ?? -1 },
  { key: "xwr", label: "Axis %", get: (p) => winRate(p.faction.Axis) ?? -1 },
  { key: "mvp", label: "MVP", get: (p) => p.mvp },
  { key: "cap", label: "Capt.", get: (p) => p.captain_wins, title: "Winning draft captain" },
  { key: "pen", label: "Pen.", get: (p) => p.penalty, title: "MMR penalty" },
  { key: "last", label: "Last game", get: (p) => p.last?.game ?? -1, title: `Game number and date of their last game. Amber = none in the last ${INACTIVE_DAYS} days.` },
  { key: "form", label: "Last 10", get: () => 0, sortable: false, align: "left" },
];

export default function Leaderboard() {
  const { d } = useData();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const min = Number(params.get("min") || 0);
  const active = params.get("active") === "1";
  const now = Date.now();
  const sort = params.get("sort") || "rank";
  const dir = params.get("dir") || (sort === "rank" || sort === "name" ? "asc" : "desc");

  const set = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v === "" || v == null ? next.delete(k) : next.set(k, v));
    setParams(next, { replace: true });
  };
  const sortBy = (key) => {
    if (key === sort) set({ dir: dir === "asc" ? "desc" : "asc" });
    else set({ sort: key === "rank" ? "" : key, dir: "" });
  };

  const rows = useMemo(() => {
    const col = COLS.find((c) => c.key === sort) || COLS[0];
    const needle = q.trim().toLowerCase();
    const list = d.players
      .filter((p) => p.onSheet && p.games >= min && (!needle || p.name.toLowerCase().includes(needle)))
      .map((p) => { const last = lastPlayed(d, p); return Object.assign(Object.create(p), { last, inactive: isInactive(last, now) }); })
      .filter((p) => !active || !p.inactive);
    const mul = dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const va = col.get(a), vb = col.get(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * mul || (a.rank ?? 1e9) - (b.rank ?? 1e9);
    });
  }, [d, q, min, sort, dir, active]);

  const mmrSort = ["allied", "axis"].includes(sort) ? sort : sort === "total" ? "total" : "";

  return (
    <>
      <PageTitle kicker={`${d.players.filter((p) => p.onSheet).length} players · ${d.games.length} games`} title="Leaderboard" />
      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-700/60 p-3">
          <label className="relative min-w-[200px] flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" aria-hidden />
            <input
              value={q}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Search players"
              aria-label="Search players"
              className="w-full rounded-lg border border-ink-700 bg-ink-850 py-2 pl-9 pr-3 text-sm text-ink-100 placeholder:text-ink-500 focus:border-amber/60 focus:outline-none"
            />
          </label>
          <Segmented label="Minimum games" value={String(min)} onChange={(v) => set({ min: v === "0" ? "" : v })}
            options={[{ value: "0", label: "All" }, { value: "10", label: "10+ games" }, { value: "20", label: "20+ games" }]} />
          <Segmented label="Activity" value={active ? "1" : "0"} onChange={(v) => set({ active: v === "1" ? "1" : "" })}
            options={[{ value: "0", label: "Everyone" }, { value: "1", label: `Active (${INACTIVE_DAYS} days)` }]} />
          <Segmented label="Sort by MMR" value={mmrSort} onChange={(v) => set({ sort: v, dir: "" })}
            options={[{ value: "total", label: "Total" }, { value: "allied", label: "Allied MMR" }, { value: "axis", label: "Axis MMR" }]} />
        </div>
        {rows.length === 0 ? (
          <div className="p-4"><Empty>No players match.</Empty></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[1300px] text-sm">
              <thead>
                <tr className="border-b border-ink-700/60 text-[11px] uppercase tracking-wider text-ink-400">
                  {COLS.map((c) => (
                    <th key={c.key} scope="col" title={c.title}
                      className={`whitespace-nowrap px-3 py-2.5 font-semibold ${c.align === "left" ? "text-left" : "text-right"} ${c.key === "name" ? "sticky left-0 z-10 bg-ink-900" : ""}`}
                      aria-sort={sort === c.key ? (dir === "asc" ? "ascending" : "descending") : undefined}>
                      {c.sortable === false ? c.label : (
                        <button onClick={() => sortBy(c.key)} className={`inline-flex items-center gap-1 hover:text-ink-100 ${sort === c.key ? "text-amber" : ""}`}>
                          {c.label}
                          {sort === c.key && (dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.key} className="group border-b border-ink-800/80 hover:bg-ink-850/70">
                    <td className="px-3 py-2"><RankBadge rank={p.rank} /></td>
                    <td className="sticky left-0 z-10 bg-ink-900 px-3 py-2 group-hover:bg-ink-850"><PlayerLink name={p.name} /></td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-ink-100">{fmt(p.total_mmr)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-allied-ink">{fmt(p.allied_mmr)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-axis-ink">{fmt(p.axis_mmr)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{p.major_wins}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{p.games}{p.dnf.length ? <span className="text-amber" title={`${p.dnf.length} DNF not counted`}>*</span> : null}</td>
                    <td className="px-3 py-2 text-right"><Record rec={p.record} /></td>
                    <td className="px-3 py-2 text-right"><WinRate rec={p.record} /></td>
                    <td className="px-3 py-2 text-right"><WinRate rec={p.faction.Allies} /></td>
                    <td className="px-3 py-2 text-right"><WinRate rec={p.faction.Axis} /></td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{p.mvp || <span className="text-ink-600">0</span>}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{p.captain_wins || <span className="text-ink-600">0</span>}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{p.penalty ? <span className="text-loss-ink">-{Math.abs(p.penalty)}</span> : <span className="text-ink-600">0</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right text-xs" title={p.last?.date ? formatGameDate(p.last.date) : undefined}>
                      {p.last ? <span className={p.inactive ? "text-amber" : "text-ink-300"}>
                        <span className="font-mono">#{p.last.game}</span>
                        {p.last.date && <span className="ml-1.5">{p.last.before ? `before ${formatGameDate(p.last.date)}` : relativeTime(Date.parse(p.last.date), now)}</span>}
                      </span> : "—"}
                    </td>
                    <td className="px-3 py-2"><FormStrip history={p.history} last={10} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-ink-700/60 px-4 py-3 text-[11px] text-ink-400">
          <span>Rank, MMR, Major Wins, MVP, Captain and Penalty come from the MMR tab. Records and win rates come from Game_Log.</span>
          <span>Win % = W/(W+L), draws excluded; (n) is the sample size.</span>
          <span><span className="text-amber">Amber</span> last game: none in the last {INACTIVE_DAYS} days.</span>
          <span>Strip: green win, red loss, gray draw; underline blue = Allies, amber = Axis.</span>
          {d.players.some((p) => p.dnf.length) && <span><span className="text-amber">*</span> has a DNF game that isn't counted.</span>}
        </div>
      </Card>
    </>
  );
}
