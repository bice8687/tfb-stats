import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Factory, Hammer, MapPin, ScrollText } from "lucide-react";
import { useReport } from "../lib/data.jsx";
import { MAX_PICKS, METRICS, buildRows, gameDay, nationRows, nationSeries, placeText, placesByArea, sideSeries, tableColumns, togglePick } from "../lib/report.js";
import { Card, ChartTip, PlayerLink, Segmented, fmt } from "./ui.jsx";

const ALLIED = "#338ced", AXIS = "#eb6263";
const LINES = ["#e76624", "#00a888", "#d28e05", "#e24d8b", "#9887ef", "#338ced"]; // one per pick (MAX_PICKS); blue last, since it means Allied elsewhere
const chip = (on) => `inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition disabled:opacity-40 ${on ? "border-ink-500 bg-ink-700 font-semibold text-ink-100" : "border-ink-700 bg-ink-850 text-ink-300 enabled:hover:text-ink-100"}`;
const Dot = ({ faction }) => <span className={`h-2 w-2 shrink-0 rounded-sm ${faction === "Allies" ? "bg-allied" : faction === "Axis" ? "bg-axis" : "bg-ink-600"}`} aria-hidden />;
const Names = ({ names }) => names.map((n, i) => <span key={n}>{i ? ", " : ""}<PlayerLink name={n} className="font-normal text-ink-300" /></span>);

function Timeline({ r }) {
  return (
    <Card title="War timeline" icon={ScrollText}>
      <ol className="relative ml-1 space-y-2.5 border-l border-ink-700 pl-4">
        {r.events.map((e) => (
          <li key={e.key} className="relative flex items-baseline gap-3 text-sm">
            <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-amber" aria-hidden />
            <time dateTime={e.date} className="w-24 shrink-0 font-mono text-xs text-ink-400">{gameDay(e.date)}</time>
            <span className="text-ink-100">{e.text}</span>
          </li>
        ))}
      </ol>
      {r.soviet_surrender != null && <p className="mt-4 text-xs text-ink-400">Closest the USSR came to surrender: <b className="font-mono text-ink-100">{r.soviet_surrender}%</b></p>}
    </Card>
  );
}

function Places({ r }) {
  const areas = placesByArea(r);
  if (!areas.length) return null;
  return (
    <Card title="Key places" icon={MapPin}>
      <div className="space-y-4">
        {areas.map((a) => (
          <div key={a.area}>
            <h3 className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">{a.area}</h3>
            {a.fell.length > 0 && (
              <ul className="divide-y divide-ink-800">
                {a.fell.map((p) => (
                  <li key={p.name} className="flex items-baseline justify-between gap-3 py-1 text-sm">
                    <span className="text-ink-100">{p.name}</span><span className="text-right text-xs text-ink-300">{placeText(p)}</span>
                  </li>
                ))}
              </ul>
            )}
            {a.held.length > 0 && <p className="mt-1 text-xs text-ink-400"><span className="text-win-ink">Held:</span> {a.held.map((p) => p.name).join(", ")}</p>}
          </div>
        ))}
      </div>
    </Card>
  );
}

function Economy({ r, players }) {
  const [metric, setMetric] = useState("mil");
  const [picks, setPicks] = useState([]); // nation per color slot; null = a free slot
  const chosen = picks.map((nation, k) => ({ nation, key: `n${k}`, color: LINES[k] })).filter((c) => c.nation);
  const bySide = chosen.length === 0;
  const data = useMemo(() => (bySide ? sideSeries(r, metric) : nationSeries(r, metric, picks)), [r, metric, picks, bySide]);
  const rows = useMemo(() => nationRows(r, players, metric), [r, players, metric]);
  const cols = tableColumns(r);
  const shown = bySide ? rows : rows.filter((n) => picks.includes(n.nation));
  const series = bySide
    ? [{ key: "allies", name: "Allied majors", color: ALLIED }, { key: "axis", name: "Axis majors", color: AXIS }]
    : chosen.map((c) => ({ ...c, name: c.nation }));
  const last = data[data.length - 1];
  const val = (v) => (v == null ? "–" : fmt(v));
  const years = data.filter((x) => x.date.endsWith("-01-01")).map((x) => x.ts);
  return (
    <Card title="Factories" icon={Factory} className="mt-6">
      <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-ink-300">
        <Segmented label="Factory type" options={METRICS} value={metric} onChange={setMetric} />
        {series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: s.color }} />{s.name} <b className="font-mono text-ink-100">{val(last[s.key])}</b></span>)}
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label={`Nations on the chart, up to ${MAX_PICKS}`}>
        <button type="button" aria-pressed={bySide} onClick={() => setPicks([])} className={chip(bySide)}>Both sides</button>
        {rows.map((n) => {
          const on = chosen.find((c) => c.nation === n.nation);
          const full = !on && chosen.length >= MAX_PICKS;
          return (
            <button key={n.nation} type="button" aria-pressed={!!on} disabled={full} title={full ? `Up to ${MAX_PICKS} at once` : undefined}
              onClick={() => setPicks((p) => togglePick(p, n.nation))} className={chip(!!on)}>
              {on ? <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: on.color }} aria-hidden /> : <Dot faction={n.faction} />}{n.nation}
            </button>
          );
        })}
      </div>
      <div className="h-56" role="img" aria-label={`Factories over the game. Last: ${series.map((s) => `${s.name} ${last[s.key] ?? "none listed"}`).join(", ")}.`}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="ts" type="number" scale="time" domain={["dataMin", "dataMax"]} ticks={years} tickFormatter={(t) => new Date(t).getUTCFullYear()} tickLine={false} axisLine={{ stroke: "#283142" }} />
            <YAxis tickLine={false} axisLine={false} width={52} />
            <Tooltip cursor={{ stroke: "#566176", strokeDasharray: "3 3" }} content={<ChartTip render={(pl) => {
              const t = pl[0].payload;
              return (<>
                <div className="mb-1 font-semibold text-ink-100">{gameDay(t.date)}{t.label && <span className="ml-1 font-normal text-ink-400">· {t.label}</span>}</div>
                {series.map((s) => <div key={s.key} className="flex items-center gap-1.5 text-ink-200"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name} <b className="font-mono text-ink-100">{val(t[s.key])}</b></div>)}
              </>);
            }} />} />
            {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={{ r: 2.5, fill: s.color, strokeWidth: 0 }} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-ink-700 text-left text-[11px] uppercase tracking-wider text-ink-400">
            <th className="py-1.5">Nation</th>
            {cols.map((c) => <th key={c.date} className="whitespace-nowrap py-1.5 pl-4 text-right" title={gameDay(c.date)}>{c.date.endsWith("-01-01") ? `Jan ${c.date.slice(0, 4)}` : "End"}</th>)}
          </tr></thead>
          <tbody>
            {shown.map((n) => (
              <tr key={n.nation} className="border-b border-ink-800">
                <td className="min-w-[9rem] py-1.5"><span className="flex items-center gap-2 text-ink-100"><Dot faction={n.faction} />{n.nation}</span><span className="block pl-4 text-xs text-ink-400"><Names names={n.players} /></span></td>
                {n.values.map((v, i) => <td key={i} className="py-1.5 pl-4 text-right font-mono text-ink-200">{v ?? <span className="text-ink-600">–</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-ink-500">
        {bySide ? "Pick nations to compare them. " : ""}Majors are the USA, UK, USSR and France against Germany, Italy and Japan, counted from the start, including before they join the war. – means the nation had 24 factories or fewer in total, or was gone.{r.summary && ` End is the last save, ${gameDay(r.eco[r.eco.length - 1].date)}.`}
      </p>
    </Card>
  );
}

function Builds({ r, players }) {
  const [all, setAll] = useState(false);
  const rows = useMemo(() => buildRows(r, players), [r, players]);
  if (!rows.length) return null;
  const shown = all ? rows : rows.filter((b) => b.major);
  return (
    <Card title="Builds" icon={Hammer} className="mt-6"
      action={rows.length > shown.length || all ? <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="font-mono text-[11px] uppercase tracking-wider text-amber hover:underline">{all ? "Majors only" : `All ${rows.length} nations`}</button> : null}>
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        {shown.map((b) => (
          <div key={b.nation} className="min-w-0">
            <h3 className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-ink-100"><Dot faction={b.faction} />{b.nation}<span className="text-xs font-normal text-ink-400"><Names names={b.players} /></span></h3>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {b.picks.map((p) => <li key={p.text} className="rounded bg-ink-800 px-2 py-0.5 text-xs text-ink-200">{p.text}{p.date && <span className="ml-1 text-ink-400">{gameDay(p.date)}</span>}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-ink-500">Focus, army and economy choices as the mod names them. Choices a nation didn't make aren't listed.</p>
    </Card>
  );
}

/** The war itself, from the host's game.log. Shows nothing for a game without a report. */
export default function GameReport({ game }) {
  const r = useReport(game.id);
  if (!r) return null;
  return (
    <section className="mt-8" aria-label="Game report">
      <h2 className="mb-3 font-display text-xl font-semibold uppercase tracking-[0.14em] text-amber">How the war went</h2>
      <div className="grid items-start gap-6 md:grid-cols-2">
        {r.events.length > 0 && <Timeline r={r} />}
        <Places r={r} />
      </div>
      {r.eco.length > 0 && <Economy r={r} players={game.players} />}
      <Builds r={r} players={game.players} />
      {r.rules?.length > 0 && <p className="mt-3 text-xs text-ink-400">Non-standard game rules: {r.rules.join(" · ")}</p>}
      <p className="mt-3 text-[11px] text-ink-500">
        From the host's game log. Dates are in-game.{r.reloads > 0 && ` The game was reloaded ${r.reloads === 1 ? "once" : r.reloads === 2 ? "twice" : `${r.reloads} times`}; anything undone by a reload is left out.`}
      </p>
    </section>
  );
}
