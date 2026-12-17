import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeftRight, Flag, Handshake, Scale, Swords, Users } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { MIN_GAMES_OVERALL, MIN_GAMES_SPLIT, findPlayer, headToHead, nameKey, played, winRate } from "../lib/stats.js";
import { compareRows, nationRows } from "../lib/compare.js";
import { formatGameDate } from "../lib/discordTime.js";
import { Card, Empty, FactionTag, PageTitle, PlayerLink, RankBadge, Record, ResultPill, WinRate, fmt, pct } from "../components/ui.jsx";

function Picker({ id, label, value, onChange, names }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.2em] text-ink-400">{label}</span>
      <input
        list={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Type a player's name"
        className="w-full rounded-lg border border-ink-700 bg-ink-850 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-500 focus:border-amber/60 focus:outline-none"
      />
      <datalist id={id}>{names.map((n) => <option key={n} value={n} />)}</datalist>
    </label>
  );
}

/** The players someone has shared the most games with, split by same side / other side. */
function Partners({ d, p, onPick }) {
  const list = useMemo(() => {
    const counts = new Map();
    for (const h of p.history) {
      const g = d.gameById.get(h.game);
      for (const r of g.players) {
        const k = nameKey(r.name);
        if (k === p.key) continue;
        if (!counts.has(k)) counts.set(k, { name: r.name, with: 0, vs: 0 });
        counts.get(k)[r.faction === h.faction ? "with" : "vs"]++;
      }
    }
    return [...counts.values()].sort((a, b) => b.with + b.vs - (a.with + a.vs) || a.name.localeCompare(b.name)).slice(0, 12);
  }, [d, p]);
  return (
    <Card title={`Most shared games with ${p.name}`} icon={Users}>
      <ul className="grid gap-x-6 sm:grid-cols-2">
        {list.map((x) => (
          <li key={x.name} className="flex items-center justify-between border-b border-ink-800 py-1.5 text-sm">
            <button type="button" onClick={() => onPick(x.name)} className="font-medium text-ink-100 hover:text-amber">{x.name}</button>
            <span className="font-mono text-xs text-ink-400">{x.with} with · {x.vs} against</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-ink-500">Pick a name to compare.</p>
    </Card>
  );
}

function Summary({ title, icon, rec, children }) {
  return (
    <Card title={title} icon={icon}>
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="font-display text-3xl font-semibold text-ink-100"><Record rec={rec} /></div>
          <div className="mt-1 text-xs text-ink-400">{played(rec)} game{played(rec) === 1 ? "" : "s"}</div>
        </div>
        <div className="text-right text-sm"><WinRate rec={rec} /></div>
      </div>
      {children && <div className="mt-3 text-sm text-ink-300">{children}</div>}
    </Card>
  );
}

/** One side's value in the comparison table. */
function Value({ row, side }) {
  const v = row[side];
  const win = row.better === side;
  const cls = `font-mono tabular-nums ${win ? "font-semibold text-amber" : "text-ink-200"}`;
  const mark = win ? <span className="sr-only"> (better)</span> : null;
  if (row.kind === "rate") {
    if (!v || v.value == null) return <span className="font-mono text-ink-600">—</span>;
    const low = v.n < v.min;
    return (
      <span className={low ? "font-mono tabular-nums text-ink-500" : cls} title={low ? `Only ${v.n} decided game${v.n === 1 ? "" : "s"}: below the ${v.min}-game minimum, so not compared` : `${v.n} decided games`}>
        {pct(v.value, 0)}<span className="ml-1 text-[10px] text-ink-500">({v.n})</span>{mark}
      </span>
    );
  }
  if (row.kind === "avg") {
    if (!v) return <span className="font-mono text-ink-600">—</span>;
    return <span className={cls} title={`Average over ${v.n} replayed games`}>{v.value > 0 ? "+" : ""}{v.value.toFixed(1)}<span className="ml-1 text-[10px] text-ink-500">({v.n})</span>{mark}</span>;
  }
  if (row.key === "record") return <Record rec={v} />;
  if (v == null) return <span className="font-mono text-ink-600">—</span>;
  if (row.key === "rank") return <span className={cls}>#{v}{mark}</span>;
  if (row.key === "pen") return <span className={cls}>{v ? `-${v}` : 0}{mark}</span>;
  return <span className={cls}>{fmt(v)}{mark}</span>;
}

function CompareTable({ a, b }) {
  const rows = useMemo(() => compareRows(a, b), [a, b]);
  const groups = [...new Set(rows.map((r) => r.group))];
  return (
    <Card title="Side by side" icon={Scale} bodyClass="p-0">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-ink-700/60 text-[11px] uppercase tracking-wider text-ink-400">
            <th className="w-[34%] px-3 py-2 text-right font-semibold"><span className="block truncate normal-case tracking-normal text-sm text-ink-100">{a.name}</span></th>
            <th className="px-2 py-2 text-center font-semibold" />
            <th className="w-[34%] px-3 py-2 text-left font-semibold"><span className="block truncate normal-case tracking-normal text-sm text-ink-100">{b.name}</span></th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g}>
            <tr><th colSpan={3} className="bg-ink-850/60 px-3 py-1.5 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">{g}</th></tr>
            {rows.filter((r) => r.group === g).map((r) => (
              <tr key={r.key} className="border-t border-ink-800/80">
                <td className="px-3 py-1.5 text-right"><Value row={r} side="a" /></td>
                <td className="px-2 py-1.5 text-center text-xs text-ink-400">{r.label}</td>
                <td className="px-3 py-1.5 text-left"><Value row={r} side="b" /></td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      <p className="border-t border-ink-700/60 px-4 py-3 text-[11px] text-ink-500">
        <span className="font-semibold text-amber">Amber</span> marks the better value in each row. Win rates are W/(W+L), sample in brackets, and are only
        compared when both players have {MIN_GAMES_OVERALL}+ decided games overall or {MIN_GAMES_SPLIT}+ for one side, role or nation (grey = too few).
        Avg MMR change is each game's Allied/Axis change from the sheet's point table. Rank, MMR and awards come from the MMR tab.
      </p>
    </Card>
  );
}

function NationTable({ a, b }) {
  const rows = useMemo(() => nationRows(a, b), [a, b]);
  return (
    <Card title="By nation" icon={Flag} bodyClass="p-0">
      <div className="max-h-96 overflow-y-auto scroll-thin">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-ink-900">
            <tr className="border-b border-ink-700/60 text-[11px] uppercase tracking-wider text-ink-400">
              <th className="px-3 py-2 text-right font-semibold"><span className="block truncate normal-case tracking-normal">{a.name}</span></th>
              <th className="px-2 py-2 text-center font-semibold">Nation</th>
              <th className="px-3 py-2 text-left font-semibold"><span className="block truncate normal-case tracking-normal">{b.name}</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.nation} className="border-t border-ink-800/80">
                <td className="px-3 py-1.5 text-right">{played(r.a.rec) ? <><span className="mr-2"><Record rec={r.a.rec} /></span><Value row={r} side="a" /></> : <span className="text-ink-600">—</span>}</td>
                <td className="px-2 py-1.5 text-center text-xs"><span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-sm ${r.faction === "Allies" ? "bg-allied" : "bg-axis"}`} />{r.nation}</span></td>
                <td className="px-3 py-1.5 text-left">{played(r.b.rec) ? <><Value row={r} side="b" /><span className="ml-2"><Record rec={r.b.rec} /></span></> : <span className="text-ink-600">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-ink-700/60 px-4 py-3 text-[11px] text-ink-500">Every nation either has played. Compared only when both have {MIN_GAMES_SPLIT}+ decided games on it.</p>
    </Card>
  );
}

export default function HeadToHead() {
  const { d } = useData();
  const [params, setParams] = useSearchParams();
  const aName = params.get("a") || "";
  const bName = params.get("b") || "";
  const set = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    setParams(next, { replace: true });
  };
  const names = useMemo(() => d.players.filter((p) => p.games > 0).map((p) => p.name).sort((x, y) => x.localeCompare(y)), [d]);
  const a = findPlayer(d, aName);
  const b = findPlayer(d, bName);
  const h = useMemo(() => (a && b ? headToHead(d, a, b) : null), [d, a, b]);

  const vsA = h?.against.w ?? 0, vsB = h?.against.l ?? 0;
  const leader = vsA > vsB ? a : vsB > vsA ? b : null;

  return (
    <>
      <PageTitle kicker="Side by side and head-to-head" title="Compare players" />
      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-3">
          <Picker id="h2h-a" label="Player A" value={aName} onChange={(v) => set({ a: v })} names={names} />
          <button type="button" title="Swap" aria-label="Swap players" onClick={() => set({ a: bName, b: aName })}
            className="mb-0.5 rounded-md border border-ink-700 p-2 text-ink-300 hover:border-amber/50 hover:text-amber">
            <ArrowLeftRight size={16} />
          </button>
          <Picker id="h2h-b" label="Player B" value={bName} onChange={(v) => set({ b: v })} names={names} />
        </div>
        {aName && !a && <p className="mt-2 text-xs text-amber">No player called “{aName}”.</p>}
        {bName && !b && <p className="mt-2 text-xs text-amber">No player called “{bName}”.</p>}
      </Card>

      {!a && !b && <Empty>Pick two players to compare their standings, records, nations and awards side by side, and see how they do together and against each other.</Empty>}
      {a && !b && <Partners d={d} p={a} onPick={(n) => set({ b: n })} />}
      {!a && b && <Partners d={d} p={b} onPick={(n) => set({ a: n })} />}
      {a && b && a.key === b.key && <Empty>That's the same player twice. Pick someone else for player B.</Empty>}

      {h && a.key !== b.key && (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-center gap-4 text-center">
            <div className="flex items-center gap-2"><RankBadge rank={a.rank} /><PlayerLink name={a.name} className="font-display text-2xl" /></div>
            <span className="font-mono text-xs uppercase tracking-[0.25em] text-ink-500">vs</span>
            <div className="flex items-center gap-2"><RankBadge rank={b.rank} /><PlayerLink name={b.name} className="font-display text-2xl" /></div>
          </div>

          <div className="mb-6 grid gap-6 lg:grid-cols-2">
            <CompareTable a={a} b={b} />
            <NationTable a={a} b={b} />
          </div>

          <h2 className="mb-3 font-display text-xl font-semibold uppercase tracking-[0.12em] text-ink-100">Head-to-head</h2>
          {h.games.length === 0 ? (
            <Empty>{a.name} and {b.name} haven't played in the same game yet.</Empty>
          ) : (
            <>
              <div className="mb-6 grid gap-6 md:grid-cols-2">
                <Summary title={`${a.name}’s record against ${b.name}`} icon={Swords} rec={h.against}>
                  {played(h.against) === 0 ? "Never on opposite sides."
                    : <>{a.name} won <b className="text-win-ink">{vsA}</b>, {b.name} won <b className="text-win-ink">{vsB}</b>
                      {h.against.d ? <>, {h.against.d} drawn</> : null}
                      {leader ? <>. <b className="text-ink-100">{leader.name}</b> leads.</> : ". All square."}</>}
                </Summary>
                <Summary title="Record as teammates" icon={Handshake} rec={h.together}>
                  {played(h.together) === 0 ? "Never on the same side."
                    : <>Together they win {pct(winRate(h.together), 0)} of decided games. {a.name} overall: {pct(a.wr, 0)}, {b.name}: {pct(b.wr, 0)}.</>}
                </Summary>
              </div>

              <Card title={`${h.games.length} shared game${h.games.length === 1 ? "" : "s"}`} icon={Users} bodyClass="p-0">
                <div className="overflow-x-auto scroll-thin">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-ink-700/60 text-[11px] uppercase tracking-wider text-ink-400">
                        <th className="px-3 py-2 text-left">Game</th>
                        <th className="px-3 py-2 text-left">{a.name}</th>
                        <th className="px-3 py-2 text-left">{b.name}</th>
                        <th className="px-3 py-2 text-left">Sides</th>
                        <th className="px-3 py-2 text-left">{a.name}'s result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...h.games].reverse().map((g) => (
                        <tr key={g.game} className="border-b border-ink-800/80 hover:bg-ink-850/60">
                          <td className="px-3 py-2">
                            <Link to={`/game/${g.game}`} className="font-mono text-ink-100 hover:text-amber">#{g.game}</Link>
                            {g.date && <span className="ml-2 whitespace-nowrap text-[11px] text-ink-500">{formatGameDate(g.date)}</span>}
                          </td>
                          <td className="px-3 py-2"><span className="mr-2">{g.a.nation}</span><FactionTag faction={g.a.faction} /></td>
                          <td className="px-3 py-2"><span className="mr-2">{g.b.nation}</span><FactionTag faction={g.b.faction} /></td>
                          <td className="px-3 py-2 text-xs text-ink-300">{g.same ? "Same side" : "Opposite"}</td>
                          <td className="px-3 py-2"><ResultPill result={g.result} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </>
  );
}
