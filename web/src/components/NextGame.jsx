import { useMemo, useState } from "react";
import { CalendarClock, Clock, Crown, Flag, Medal, Trophy, Users } from "lucide-react";
import { ago, useData, useNow } from "../lib/data.jsx";
import { formatTimeTag, relativeTime, splitTimeTags } from "../lib/discordTime.js";
import { recordsAtStake } from "../lib/stakes.js";
import { nameKey } from "../lib/stats.js";
import Scouting from "./Scouting.jsx";
import { Card, FactionTag, KindTag, PlayerLink, RankBadge } from "./ui.jsx";

/** One player on the upcoming roster: linked with their rank if they're on the sheet. */
function Who({ name, d, coop }) {
  const p = d.byKey.get(nameKey(name));
  return (
    <li className={`flex min-w-0 items-center gap-2 py-0.5 ${coop ? "pl-6" : ""}`}>
      {coop && <span className="text-ink-600" aria-hidden>↳</span>}
      {p ? <RankBadge rank={p.rank} /> : <span className="inline-block w-7 shrink-0" />}
      {p ? <PlayerLink name={p.name} className={`truncate ${coop ? "font-normal text-ink-300" : ""}`} />
        : <span className={`truncate ${name === "Unknown player" ? "italic text-ink-500" : coop ? "text-ink-300" : "font-medium text-ink-100"}`}>{name}</span>}
      {coop && <KindTag kind="Coop" />}
      {!p && name !== "Unknown player" && <span className="rounded bg-amber-soft px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber">New</span>}
    </li>
  );
}

function Side({ side, rows, open, d }) {
  const allied = side === "Allies";
  const ink = allied ? "text-allied-ink" : "text-axis-ink";
  const majors = rows.filter((r) => r.power === "Major");
  const minors = rows.filter((r) => r.power !== "Major");
  const count = rows.reduce((n, r) => n + r.mains.length + r.coops.length, 0);
  return (
    <div className="overflow-hidden rounded-lg border border-ink-700/70">
      <div className={`flex items-center justify-between px-4 py-2.5 ${allied ? "bg-allied-soft/60" : "bg-axis-soft/60"}`}>
        <h3 className={`font-display text-lg font-semibold uppercase tracking-[0.12em] ${ink}`}>{side}</h3>
        <span className="flex items-center gap-1.5 text-xs text-ink-300"><Users size={13} aria-hidden />{count} players</span>
      </div>
      <div className="p-4">
        <h4 className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">Majors</h4>
        {majors.map((r) => (
          <div key={r.nation} className="mb-2 border-l-2 border-ink-700 pl-3">
            <div className={`font-display text-sm font-semibold uppercase tracking-wider ${ink}`}>{r.nation}</div>
            <ul>
              {r.mains.map((n, i) => <Who key={`m${i}${n}`} name={n} d={d} />)}
              {r.coops.map((n, i) => <Who key={`c${i}${n}`} name={n} d={d} coop />)}
              {!r.mains.length && <li className="py-0.5 pl-9 text-xs text-ink-500">No main yet</li>}
            </ul>
          </div>
        ))}
        {open.map((n) => (
          <div key={n} className="mb-2 flex items-center gap-3 border-l-2 border-dashed border-ink-700 pl-3">
            <span className={`font-display text-sm font-semibold uppercase tracking-wider opacity-60 ${ink}`}>{n}</span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-500">Open</span>
          </div>
        ))}
        {!majors.length && !open.length && <p className="text-xs text-ink-500">None listed</p>}
        <h4 className="mb-1 mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">Minors</h4>
        {minors.length ? (
          <ul>
            {minors.map((r) => (
              <li key={r.nation} className="flex gap-2 py-1 text-sm">
                <span className="w-24 shrink-0 truncate pt-0.5 text-xs text-ink-400" title={r.nation}>{r.nation}</span>
                <span className="min-w-0 text-ink-200">
                  {[...r.mains.map((n) => [n, false]), ...r.coops.map((n) => [n, true])].map(([n, coop], i) => {
                    const p = d.byKey.get(nameKey(n));
                    return (
                      <span key={`${i}${n}`}>
                        {i ? ", " : ""}
                        {p ? <PlayerLink name={p.name} className="font-normal" /> : <span className={n === "Unknown player" ? "italic text-ink-500" : ""}>{n}</span>}
                        {coop && <span className="text-ink-500"> (co-op)</span>}
                      </span>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="text-xs text-ink-500">None listed</p>}
      </div>
    </div>
  );
}

const NEEDS = {
  win: { label: "with a win", cls: "bg-win-soft text-win-ink" },
  loss: { label: "with a loss", cls: "bg-loss-soft text-loss-ink" },
  play: { label: "by playing", cls: "bg-ink-800 text-ink-300" },
};
const STAKE_ICON = { mmr: Crown, record: Trophy, milestone: Flag };

function StakeRow({ item, d }) {
  const Icon = STAKE_ICON[item.type] || Medal;
  const p = item.who && d.byKey.get(nameKey(item.who));
  const needs = NEEDS[item.needs];
  return (
    <li className="flex items-start gap-3 py-2">
      <Icon size={15} className={`mt-0.5 shrink-0 ${item.type === "milestone" ? "text-ink-400" : "text-amber"}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {item.who ? (p ? <PlayerLink name={p.name} /> : <span className="font-medium text-ink-100">{item.who}</span>)
            : item.faction ? <FactionTag faction={item.faction} /> : null}
          <span className="font-semibold text-ink-100">{item.title}</span>
          {needs && <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${needs.cls}`}>{needs.label}</span>}
        </div>
        <div className="text-xs text-ink-400">
          {item.nation && <span className="text-ink-300">{item.nation} · </span>}{item.detail}
        </div>
      </div>
    </li>
  );
}

/** Records and milestones this game could change, worked out from the roster and the season so far. */
function AtStake({ d, u }) {
  const items = useMemo(() => recordsAtStake(d, u), [d, u]);
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const records = items.filter((i) => i.type !== "milestone");
  const milestones = items.filter((i) => i.type === "milestone");
  const shownRecords = all ? records : records.slice(0, 6);
  const shownMilestones = all ? milestones : milestones.slice(0, 6);
  const hidden = items.length - shownRecords.length - shownMilestones.length;
  return (
    <div className="mt-4 rounded-lg border border-ink-700/70 p-4">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-semibold uppercase tracking-[0.12em] text-ink-100">
          <Trophy size={16} className="text-amber" aria-hidden />Records at stake
        </h3>
        {(hidden > 0 || all) && (
          <button type="button" onClick={() => setAll(!all)} className="font-mono text-[11px] uppercase tracking-wider text-amber hover:underline">
            {all ? "Show fewer" : `Show all ${items.length}`}
          </button>
        )}
      </div>
      <div className="grid gap-x-6 md:grid-cols-2">
        {shownRecords.length > 0 && (
          <div>
            <h4 className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">Records</h4>
            <ul className="divide-y divide-ink-800">{shownRecords.map((it, i) => <StakeRow key={`r${i}`} item={it} d={d} />)}</ul>
          </div>
        )}
        {shownMilestones.length > 0 && (
          <div>
            <h4 className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-500">Milestones</h4>
            <ul className="divide-y divide-ink-800">{shownMilestones.map((it, i) => <StakeRow key={`m${i}`} item={it} d={d} />)}</ul>
          </div>
        )}
      </div>
      <p className="mt-2 text-[11px] text-ink-500">
        Worked out from the lineup and the season so far, with the same rules as the Records page.
        “Could take #1” uses the biggest MMR change from a single game so far, so it’s possible, not certain.
      </p>
    </div>
  );
}

/** A title with Discord time tags shown in the reader's own time zone, as Discord does. */
function TitleText({ text, now }) {
  return splitTimeTags(text).map((part, i) =>
    typeof part === "string" ? <span key={i}>{part}</span> : (
      <time key={i} dateTime={new Date(part.unix * 1000).toISOString()} title={formatTimeTag(part.unix, "F")}
        className="rounded bg-ink-800 px-1 text-amber">
        {formatTimeTag(part.unix, part.style, { now })}
      </time>
    ));
}

function StartsAt({ iso, now, short }) {
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return null;
  const started = ms <= now;
  return (
    <p className="mb-3 flex flex-wrap items-center gap-x-2 text-sm text-ink-300">
      <Clock size={14} className="text-amber" aria-hidden />
      {short ? (
        <span>{started ? "Started" : "Starts"} <time dateTime={iso} className="font-semibold text-ink-100">{relativeTime(ms, now)}</time></span>
      ) : (
        <span>{started ? "Started" : "Starts"} <time dateTime={iso} className="font-semibold text-ink-100">{formatTimeTag(ms / 1000, "F")}</time></span>
      )}
      <span className="font-mono text-xs text-ink-400">{short ? "· times shown in your time zone" : `(${relativeTime(ms, now)}, your time)`}</span>
    </p>
  );
}

export default function NextGame() {
  const { d, upcoming: u } = useData();
  const now = useNow();
  if (!u) return null;
  const changed = u.edited_at || u.posted_at || u.generated_at;
  return (
    <Card
      title="Next game"
      icon={CalendarClock}
      className="mb-6 ring-1 ring-amber/30"
      action={<span className="font-mono text-[11px] text-ink-400" title={new Date(changed).toLocaleString()}>Lineup updated {ago(changed, now)}</span>}
    >
      {u.title && <p className="mb-1 font-display text-xl font-semibold tracking-wide text-ink-100"><TitleText text={u.title} now={now} /></p>}
      {u.starts_at ? <StartsAt iso={u.starts_at} now={now} short={splitTimeTags(u.title).some((p) => typeof p !== "string")} /> : u.title && <div className="mb-3" />}
      <div className="grid gap-4 md:grid-cols-2">
        {["Allies", "Axis"].map((s) => <Side key={s} side={s} rows={u.sides[s] || []} open={u.open_majors?.[s] || []} d={d} />)}
      </div>
      <Scouting d={d} u={u} />
      <AtStake d={d} u={u} />
      {u.unknown_nations?.length > 0 && (
        <p className="mt-3 text-xs text-amber">Left out (not a nation the bot knows): {u.unknown_nations.join(", ")}</p>
      )}
      <p className="mt-3 text-[11px] text-ink-500">
        {u.players} players signed up. Taken from the lineup message in Discord: edits show here within about 2 minutes,
        and the card goes away once the game is logged. “New” means not on the MMR sheet yet.
      </p>
    </Card>
  );
}
