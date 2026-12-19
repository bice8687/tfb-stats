import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { AlertTriangle, Archive, BookOpen, Crosshair } from "lucide-react";
import { BASE, ago, useData, useNow } from "./lib/data.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Leaderboard from "./pages/Leaderboard.jsx";
import Player from "./pages/Player.jsx";
import Games from "./pages/Games.jsx";
import Game from "./pages/Game.jsx";
import HallOfFame from "./pages/HallOfFame.jsx";
import Records from "./pages/Records.jsx";
import HeadToHead from "./pages/HeadToHead.jsx";
import Nations from "./pages/Nations.jsx";
import Nation from "./pages/Nation.jsx";
import Seasons from "./pages/Seasons.jsx";
import RulesModal from "./pages/RulesModal.jsx";
import { Empty } from "./components/ui.jsx";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/leaderboard", label: "Leaderboard" },
  { to: "/games", label: "Matches" },
  { to: "/nations", label: "Nations" },
  { to: "/hall-of-fame", label: "Hall of Fame" },
  { to: "/records", label: "Records" },
  { to: "/head-to-head", label: "Compare" },
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Freshness() {
  const { raw, season, error, checkedAt, changedAt } = useData();
  const now = useNow();
  if (season) return null; // finished: nothing to keep up with
  const fresh = changedAt && now - changedAt.getTime() < 10_000;
  return (
    <div className="flex items-center gap-2 font-mono text-[11px] text-ink-400" title={checkedAt ? `Checked for new data ${ago(checkedAt, now)}` : ""}>
      <span className={`relative inline-flex h-2 w-2 rounded-full ${error ? "bg-amber" : "bg-win"}`}>
        {!error && <span className="absolute inset-0 animate-ping rounded-full bg-win/60" />}
      </span>
      {error ? (
        <span className="text-amber">Can't reach new data — showing last update</span>
      ) : (
        <span className={fresh ? "text-win-ink" : ""}>
          Last updated {raw ? ago(raw.generated_at, now) : "…"}
        </span>
      )}
    </div>
  );
}

export default function App() {
  const { d, raw, season, error } = useData();
  const [rulesOpen, setRulesOpen] = useState(false);
  useEffect(() => {
    if (raw?.season) document.title = `TFB Stats — Relaxed Server ${raw.season}`;
  }, [raw?.season]);

  return (
    <div className="min-h-screen">
      <ScrollToTop />
      <header className="sticky top-0 z-40 border-b border-ink-700/70 bg-ink-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <NavLink to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-allied to-axis text-ink-950"><Crosshair size={18} strokeWidth={2.5} /></span>
            <span className="leading-tight">
              <span className="block font-display text-base font-semibold uppercase tracking-[0.18em] text-ink-100">TFB Stats</span>
              <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-ink-400">Relaxed Server · {raw?.season || "Season 1"}</span>
            </span>
          </NavLink>
          <nav className="order-3 grid w-full grid-cols-4 gap-1 sm:order-none sm:flex sm:w-auto sm:flex-wrap" aria-label="Main">
            {NAV.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex min-w-0 shrink-0 items-center justify-center gap-1.5 rounded-md px-1 py-1.5 text-xs font-medium transition sm:justify-start sm:px-2.5 sm:text-sm ${isActive ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:bg-ink-850 hover:text-ink-200"}`}>
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Freshness />
            <button onClick={() => setRulesOpen(true)} className="flex items-center gap-1.5 rounded-md border border-amber/40 bg-amber-soft px-2.5 py-1.5 text-xs font-semibold text-amber hover:bg-amber/20">
              <BookOpen size={14} aria-hidden /> Rules
            </button>
          </div>
        </div>
      </header>

      {season && (
        <div className="border-b border-gold/30 bg-gold/10 px-4 py-2 text-center text-sm text-ink-200" role="status">
          <Archive size={14} className="mr-1.5 inline text-gold" aria-hidden />
          {raw ? <>You're viewing <b>{raw.season}</b>, a finished season.</> : "Finished season."}{" "}
          <a href={BASE} className="whitespace-nowrap text-amber underline">Go to the current season</a>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8">
        {!d && !error && <div className="py-24 text-center font-mono text-sm text-ink-400">Loading season data…</div>}
        {!d && error && season && <Empty>Couldn't open a finished season at this address ({error}).</Empty>}
        {!d && error && !season && (
          <Empty><AlertTriangle className="mx-auto mb-2 text-amber" />Couldn't load the stats file ({error}). It retries every minute.</Empty>
        )}
        {d && (
          <Routes>
            <Route path="/" element={<Dashboard onRules={() => setRulesOpen(true)} />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/player/:name" element={<Player />} />
            <Route path="/games" element={<Games />} />
            <Route path="/game/:id" element={<Game />} />
            <Route path="/nations" element={<Nations />} />
            <Route path="/nation/:name" element={<Nation />} />
            <Route path="/seasons" element={<Seasons />} />
            <Route path="/hall-of-fame" element={<HallOfFame />} />
            <Route path="/records" element={<Records />} />
            <Route path="/head-to-head" element={<HeadToHead />} />
            <Route path="*" element={<Empty>That page doesn't exist. Try the leaderboard.</Empty>} />
          </Routes>
        )}
      </main>

      <footer className="border-t border-ink-800 py-6 text-center font-mono text-[11px] text-ink-500">
        Made and managed by <span className="text-ink-300">bice8687</span>
        {raw?.sheet_url && <> · Data from the <a className="text-ink-300 underline hover:text-amber" href={raw.sheet_url} target="_blank" rel="noreferrer">Relaxed Server TFB Stats sheet</a></>}
        {" "}· <Link className="text-ink-300 underline hover:text-amber" to="/seasons">All seasons</Link>
        {" "}· Not to be taken seriously
      </footer>
      {d && <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />}
    </div>
  );
}
