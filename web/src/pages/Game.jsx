import { Link, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { useData } from "../lib/data.jsx";
import { kindOf, nameKey } from "../lib/stats.js";
import { formatGameDate } from "../lib/discordTime.js";
import { Card, Empty, GameOutcome, KindTag, PlayerLink, RankBadge, ResultPill } from "../components/ui.jsx";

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
        <span className="font-mono text-xs text-ink-400">{g.date && <time dateTime={g.date}>{formatGameDate(g.date, { time: true })} · </time>}{g.players.length} players · {g.players.filter((r) => kindOf(r) === "Major").length} major mains</span>
      </div>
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
    </>
  );
}
