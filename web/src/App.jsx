import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Activity, AlertTriangle, BookOpen, Crosshair, GitCompare, ListOrdered, Medal, Swords, Trophy } from "lucide-react";
import { ago, useData, useNow } from "./lib/data.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Leaderboard from "./pages/Leaderboard.jsx";
import Player from "./pages/Player.jsx";
import Games from "./pages/Games.jsx";
import Game from "./pages/Game.jsx";
import HallOfFame from "./pages/HallOfFame.jsx";
import Records from "./pages/Records.jsx";
import HeadToHead from "./pages/HeadToHead.jsx";
import RulesModal from "./pages/RulesModal.jsx";
import { Empty } from "./components/ui.jsx";

const NAV = [
  { to: "/", label: "Dashboard", icon: Activity, end: true },
  { to: "/leaderboard", label: "Leaderboard", icon: ListOrdered },
  { to: "/games", label: "Matches", icon: Swords },
  { to: "/hall-of-fame", label: "Hall of Fame", icon: Trophy },
  { to: "/records", label: "Records", icon: Medal },
  { to: "/head-to-head", label: "Compare", icon: GitCompare },
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Freshness() {
  const { raw, error, checkedAt, changedAt } = useData();
  const now = useNow();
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
  const { d, raw, error } = useData();
  const [rulesOpen, setRulesOpen] = useState(false);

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
          <nav className="order-3 grid w-full grid-cols-3 gap-1 sm:order-none sm:flex sm:w-auto sm:flex-wrap" aria-label="Main">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex min-w-0 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition sm:justify-start sm:px-3 ${isActive ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:bg-ink-850 hover:text-ink-200"}`}>
                <Icon size={15} className="hidden shrink-0 sm:inline" aria-hidden /> <span className="truncate">{label}</span>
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

      <main className="mx-auto max-w-7xl px-4 py-8">
        {!d && !error && <div className="py-24 text-center font-mono text-sm text-ink-400">Loading season data…</div>}
        {!d && error && (
          <Empty><AlertTriangle className="mx-auto mb-2 text-amber" />Couldn't load the stats file ({error}). It retries every minute.</Empty>
        )}
        {d && (
          <Routes>
            <Route path="/" element={<Dashboard onRules={() => setRulesOpen(true)} />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/player/:name" element={<Player />} />
            <Route path="/games" element={<Games />} />
            <Route path="/game/:id" element={<Game />} />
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
        {" "}· Not to be taken seriously
      </footer>
      {d && <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />}
    </div>
  );
}
