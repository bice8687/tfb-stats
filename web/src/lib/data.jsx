import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { seasonSlug, validReport } from "./report.js";
import { seasonRows, seasonSummary } from "./seasons.js";
import { derive } from "./stats.js";

export const POLL_MS = 60_000;

// Where the site lives. Built files sit in <base>/assets/, so the base is one level up
// from this script. In dev (vite) the base is "/".
export const BASE = import.meta.env.DEV ? "/" : new URL(/* @vite-ignore */ "../", import.meta.url).pathname;
export const DATA_URL = (import.meta.env.VITE_DATA_URL || `${BASE}data/season.json`);
// The next game's roster, published by the bot's /upcoming command (see DATA_FORMAT.md).
export const UPCOMING_URL = (import.meta.env.VITE_UPCOMING_URL || `${BASE}data/upcoming.json`);
export const SEASONS_URL = `${BASE}data/seasons/`;
export const REPORTS_URL = `${BASE}data/reports/`;
const bust = (url) => `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;

const DataCtx = createContext(null);

/** season: an archived season's id (its data never changes), or null for the live season. */
export function DataProvider({ season = null, children }) {
  const [raw, setRaw] = useState(null);
  const [error, setError] = useState(null);
  const [checkedAt, setCheckedAt] = useState(null);
  const [changedAt, setChangedAt] = useState(null);
  const lastStamp = useRef(null);
  const [upcoming, setUpcoming] = useState(null);
  const upcomingStamp = useRef(undefined);

  // Optional file: missing (404) or unreadable just means no "Next game" card.
  const loadUpcoming = useCallback(async () => {
    if (season) return;
    try {
      const res = await fetch(bust(UPCOMING_URL), { cache: "no-store" });
      if (res.status === 404) { upcomingStamp.current = null; setUpcoming(null); return; }
      if (!res.ok) return; // keep what we have
      const json = await res.json();
      if (!json || json.generated_at === upcomingStamp.current) return;
      upcomingStamp.current = json.generated_at;
      setUpcoming(json.active && json.sides ? json : null);
    } catch { /* keep what we have */ }
  }, [season]);

  const load = useCallback(async () => {
    loadUpcoming();
    try {
      const res = await fetch(bust(season ? `${SEASONS_URL}${season}.json` : DATA_URL), { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json || !Array.isArray(json.games) || !Array.isArray(json.players)) throw new Error("data file is incomplete");
      setCheckedAt(new Date());
      setError(null);
      // Only swap the data when it actually changed, so React keeps every filter,
      // search box and scroll position exactly where the reader left them.
      if (json.generated_at !== lastStamp.current) {
        const first = lastStamp.current === null;
        lastStamp.current = json.generated_at;
        setRaw(json);
        if (!first) setChangedAt(new Date());
      }
    } catch (e) {
      setCheckedAt(new Date());
      setError(e.message || String(e)); // keep showing the last good data
    }
  }, [loadUpcoming, season]);

  useEffect(() => {
    load();
    if (season) return; // a finished season doesn't change
    const id = setInterval(load, POLL_MS);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [load, season]);

  const derived = useMemo(() => (raw ? derive(raw) : null), [raw]);
  const value = useMemo(() => ({ d: derived, raw, season, upcoming, error, checkedAt, changedAt, reload: load }), [derived, raw, season, upcoming, error, checkedAt, changedAt, load]);
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export const useData = () => useContext(DataCtx);

/** Finished seasons, newest first. liveSeason is filled in only while viewing an archive. */
export function useSeasons() {
  const { season } = useData();
  const [state, setState] = useState({ seasons: [], liveSeason: null, loaded: false, error: false });
  useEffect(() => {
    let on = true;
    const get = async (url) => {
      const res = await fetch(bust(url), { cache: "no-store" });
      if (res.status === 404) return null; // nothing archived yet
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    };
    Promise.all([get(`${SEASONS_URL}index.json`), season ? get(DATA_URL) : null])
      .then(([index, live]) => on && setState({ seasons: seasonRows(index), liveSeason: live ? seasonSummary(derive(live)) : null, loaded: true, error: false }))
      .catch(() => on && setState((s) => ({ ...s, error: true })));
    return () => { on = false; };
  }, [season]);
  return state;
}

/** A game's report (timeline, economy, builds), or null. The season's index says which games have one. */
export function useReport(gameId) {
  const { raw } = useData();
  const folder = raw ? `${REPORTS_URL}${seasonSlug(raw.season)}/` : null;
  const [report, setReport] = useState(null);
  useEffect(() => {
    if (!folder) return;
    let on = true;
    const get = async (name) => {
      const res = await fetch(bust(folder + name), { cache: "no-store" });
      return res.ok ? res.json() : null;
    };
    get("index.json")
      .then((index) => (index?.games?.includes(gameId) ? get(`${gameId}.json`) : null))
      .then((r) => on && setReport(validReport(r)))
      .catch(() => {}); // optional: the page works without it
    return () => { on = false; };
  }, [folder, gameId]);
  return report;
}

export function useNow(ms = 15_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

export function ago(date, now = Date.now()) {
  if (!date) return "—";
  const s = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} hr ago`;
  return `${Math.round(h / 24)} days ago`;
}
