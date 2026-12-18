import { Link, useParams } from "react-router-dom";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Crown, Flag, Trophy, Users } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { kindOf, nameKey } from "../lib/stats.js";
import { recordsSetIn } from "../lib/recap.js";
import { sideStrength } from "../lib/compare.js";
import { formatGameDate } from "../lib/discordTime.js";
import GameReport from "../components/GameReport.jsx";
import { Card, Empty, FactionTag, GameOutcome, KindTag, PlayerLink, RankBadge, ResultPill } from "../components/ui.jsx";

/** Groups one side's rows by nation: the Main first, co-ops under it. */
function groupSide(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!by.has(r.nation)) by.set(r.nation, { nation: r.nation, main: [], coop: [], kind: null });
    const g = by.get(r.nation);
    if (r.role === "Co-Op") g.coop.push(r); else { g.main.push(r); g.kind = r.power; }
  }
  const list = [...by.values()];
  for (const g of list) if (!g.kind) g.kind = g.coop[0]?.power || "Minor";
  return {
    majors: list.filter((g) => g.kind === "Major"),
    minors: list.filter((g) => g.kind !== "Major"),
  };
}

function Delta({ d, name, game }) {
  const t = d.byKey.get(nameKey(name))?.timeline?.find((x) => x.game === game);
  if (!t) return null;
  return <span className={`font-mono text-[11px] ${t.delta > 0 ? "text-win-ink" : t.delta < 0 ? "text-loss-ink" : "text-ink-500"}`}>{t.delta > 0 ? "+" : ""}{t.delta}</span>;
}

function Side({ faction, rows, won, draw, d, game }) {
  const allied = faction === "Allies";
  const { majors, minors } = groupSide(rows);
  const Row = ({ r, indent }) => {
    const p = d.byKey.get(nameKey(r.name));
    return (
      <li className={`flex items-center gap-2 py-1 ${indent ? "pl-6 text-ink-300" : ""}`}>
        {indent && <span className="text-ink-600">↳</span>}
        <RankBadge rank={p?.rank} />
        <PlayerLink name={r.name} className={indent ? "font-normal text-ink-300" : ""} />
        {indent && <KindTag kind="Coop" />}
        <span className="ml-auto"><Delta d={d} name={r.name} game={game} /></span>
      </li>
    );
  };
  return (
    <Card className={`${won ? (allied ? "ring-1 ring-allied/50" : "ring-1 ring-axis/50") : ""}`} bodyClass="p-0">
      <div className={`flex items-center justify-between rounded-t-xl px-4 py-3 ${allied ? "bg-allied-soft/60" : "bg-axis-soft/60"}`}>
        <h2 className={`font-display text-xl font-semibold uppercase tracking-[0.12em] ${allied ? "text-allied-ink" : "text-axis-ink"}`}>{allied ? "Allies" : "Axis"}</h2>
        <div className="flex items-center gap-2 text-xs text-ink-300"><Users size={13} />{rows.length}
          <ResultPill result={draw ? "Draw" : won ? "Win" : "Loss"} /></div>
      </div>
      <div className="p-4">
        <h3 className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">Majors</h3>
        {majors.length ? majors.map((g) => (
          <div key={g.nation} className="mb-2 border-l-2 border-ink-700 pl-3">
            <div className={`font-display text-sm font-semibold uppercase tracking-wider ${allied ? "text-allied-ink" : "text-axis-ink"}`}>{g.nation}</div>
            <ul>{g.main.map((r) => <Row key={r.name} r={r} />)}{g.coop.map((r) => <Row key={r.name} r={r} indent />)}</ul>
          </div>
        )) : <p className="text-xs text-ink-500">None logged</p>}
        <h3 className="mb-1 mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">Minors</h3>
        {minors.length ? (
          <ul>
            {minors.map((g) => [...g.main, ...g.coop].map((r) => (
              <li key={r.name} className="flex items-center gap-2 py-1">
                <span className="w-28 shrink-0 truncate text-xs text-ink-400" title={g.nation}>{g.nation}</span>
                <PlayerLink name={r.name} />
                {r.role === "Co-Op" && <KindTag kind="Coop" />}
                <span className="ml-auto"><Delta d={d} name={r.name} game={game} /></span>
              </li>
            )))}
          </ul>
        ) : <p className="text-xs text-ink-500">None logged</p>}
      </div>
    </Card>
  );
}

/** Same record and outcome for several players becomes one line listing them all. */
function groupRecords(items) {
  const groups = new Map();
  for (const it of items) {
    const firstNation = it.title.startsWith("First time as ");
    const key = firstNation ? "first-nation" : `${it.type}|${it.title}|${it.done}|${it.who ? "" : it.faction || ""}`;
    if (!groups.has(key)) {
      groups.set(key, { ...it, title: firstNation ? "First time on a nation" : it.title, people: [] });
    }
    if (it.who) groups.get(key).people.push({ name: it.who, note: firstNation ? it.nation : null });
  }
  return [...groups.values()];
}

function People({ people }) {
  const [all, setAll] = useState(false);
  const shown = all ? people : people.slice(0, 6);
  return (
    <span>
      {shown.map((x, i) => <span key={x.name}>{i ? ", " : ""}<PlayerLink name={x.name} className="font-normal" />{x.note && <span className="text-ink-500"> ({x.note})</span>}</span>)}
      {people.length > shown.length && <button type="button" onClick={() => setAll(true)} className="ml-1 text-amber hover:underline">+{people.length - shown.length} more</button>}
    </span>
  );
}

function RecordsSet({ d, gameId }) {
  const groups = useMemo(() => groupRecords(recordsSetIn(d, gameId)), [d, gameId]);
  if (!groups.length) return null;
  const records = groups.filter((g) => g.type !== "milestone");
  const milestones = groups.filter((g) => g.type === "milestone");
  const Row = ({ g }) => {
    const Icon = g.type === "mmr" ? Crown : g.type === "record" ? Trophy : Flag;
    return (
      <li className="flex items-start gap-3 py-2 text-sm">
        <Icon size={15} className={`mt-0.5 shrink-0 ${g.type === "milestone" ? "text-ink-400" : "text-amber"}`} aria-hidden />
        <div className="min-w-0">
          <div><span className="font-semibold text-ink-100">{g.title}</span>{g.done && <span className="text-ink-300"> · {g.done}</span>}</div>
          <div className="text-xs text-ink-400">
            {g.people.length ? <People people={g.people} /> : g.faction ? <FactionTag faction={g.faction} /> : g.detail}
          </div>
        </div>
      </li>
    );
  };
  return (
    <Card title="Records & milestones" icon={Trophy} className="mb-6">
      <div className="grid gap-x-6 md:grid-cols-2">
        {records.length > 0 && <div><h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">Records</h3><ul className="divide-y divide-ink-800">{records.map((g, i) => <Row key={i} g={g} />)}</ul></div>}
        {milestones.length > 0 && <div><h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">Milestones</h3><ul className="divide-y divide-ink-800">{milestones.map((g, i) => <Row key={i} g={g} />)}</ul></div>}
      </div>
      <p className="mt-2 text-[11px] text-ink-500">Compared with every game before this one, using the Records page's rules. #1 changes come from the sheet's MMR history.</p>
    </Card>
  );
}

/** Each side's average pre-game MMR and the MMR it gained or lost, from the replay. */
function Strength({ d, g }) {
  const s = sideStrength(d, g);
  if (!s.Allies.counted && !s.Axis.counted) return null;
  const a = s.Allies.avgBefore, x = s.Axis.avgBefore;
  const share = a != null && x != null ? a / (a + x) : 0.5;
  const missing = s.Allies.missing + s.Axis.missing;
  const side = (f, v) => (
    <div className={f === "Allies" ? "" : "text-right"}>
      <div className={`font-mono text-[10px] uppercase tracking-widest ${f === "Allies" ? "text-allied-ink" : "text-axis-ink"}`}>{f} avg before</div>
      <div className="font-display text-2xl font-semibold text-ink-100">{v.avgBefore != null ? Math.round(v.avgBefore).toLocaleString("en-US") : "—"}</div>
      <div className={`font-mono text-xs ${v.net > 0 ? "text-win-ink" : v.net < 0 ? "text-loss-ink" : "text-ink-400"}`}>{v.net > 0 ? "+" : ""}{v.net} MMR in this game</div>
    </div>
  );
  return (
    <section className="mb-6 rounded-xl border border-ink-700/70 bg-ink-900/80 p-4" aria-label="Side strength">
      <div className="flex items-end justify-between gap-4">
        {side("Allies", s.Allies)}
        <div className="hidden text-center text-[11px] text-ink-500 sm:block">Side strength going in</div>
        {side("Axis", s.Axis)}
      </div>
      <div className="mt-3 flex h-2 gap-[2px] overflow-hidden rounded" aria-hidden>
        <div className="bg-allied" style={{ width: `${share * 100}%` }} /><div className="flex-1 bg-axis" />
      </div>
      <p className="mt-2 text-[11px] text-ink-500">
        Average Allied MMR of the Allied players and Axis MMR of the Axis players just before this game, and the total change each side took from it.
        {missing ? ` ${missing} player${missing === 1 ? "" : "s"} without a game-by-game replay ${missing === 1 ? "is" : "are"} left out.` : ""}
      </p>
    </section>
  );
}

export default function Game() {
  const { id } = useParams();
  const { d } = useData();
  const gid = Number(id);
  const g = d.gameById.get(gid);
  if (!g) return <Empty>There's no game #{id} yet. <Link className="text-amber underline" to="/games">All matches</Link></Empty>;
  const ids = d.games.map((x) => x.id);
  const at = ids.indexOf(gid);
  const prev = ids[at - 1], next = ids[at + 1];
  const allies = g.players.filter((r) => r.faction === "Allies");
  const axis = g.players.filter((r) => r.faction === "Axis");
  const draw = g.result === "Draw";

  return (
    <>
      <div className="mb-4 flex items-center justify-between text-xs">
        <Link to="/games" className="text-ink-400 hover:text-amber">← All matches</Link>
        <div className="flex gap-2">
          {prev != null && <Link to={`/game/${prev}`} className="flex items-center gap-1 rounded-md border border-ink-700 px-2 py-1 text-ink-300 hover:border-amber/50 hover:text-amber"><ChevronLeft size={14} />Game {prev}</Link>}
          {next != null && <Link to={`/game/${next}`} className="flex items-center gap-1 rounded-md border border-ink-700 px-2 py-1 text-ink-300 hover:border-amber/50 hover:text-amber">Game {next}<ChevronRight size={14} /></Link>}
        </div>
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <h1 className="font-display text-4xl font-semibold uppercase tracking-wide text-ink-100">Game {g.id}</h1>
        <GameOutcome result={g.result} />
        <span className="font-mono text-xs text-ink-400">{g.date && <time dateTime={g.date}>{formatGameDate(g.date, { time: true })} · </time>}{g.players.length} players · {g.players.filter((r) => kindOf(r) === "Major").length} major mains{g.version && ` · TFB ${g.version}`}{g.ending && ` · Ended: ${g.ending}`}</span>
      </div>
      <Strength d={d} g={g} />
      <div className="grid gap-6 md:grid-cols-2">
        <Side faction="Allies" rows={allies} won={g.result === "Allies"} draw={draw} d={d} game={g.id} />
        <Side faction="Axis" rows={axis} won={g.result === "Axis"} draw={draw} d={d} game={g.id} />
      </div>
      {g.dnf?.length > 0 && (
        <p className="mt-4 text-xs text-ink-400">
          Did not finish (not counted as a game played): {g.dnf.map((r, i) => <span key={r.name}>{i ? ", " : ""}<PlayerLink name={r.name} /></span>)}
        </p>
      )}
      <p className="mt-4 text-[11px] text-ink-500">Numbers on the right are each player's Allied/Axis MMR change for this game, rebuilt from the sheet's point table.</p>
      <GameReport key={g.id} game={g} />
      <div className="mt-6"><RecordsSet d={d} gameId={g.id} /></div>
    </>
  );
}
