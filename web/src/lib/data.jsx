import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { derive } from "./stats.js";

export const POLL_MS = 60_000;

// Where the site lives. Built files sit in <base>/assets/, so the base is one level up
// from this script. In dev (vite) the base is "/".
export const BASE = import.meta.env.DEV ? "/" : new URL(/* @vite-ignore */ "../", import.meta.url).pathname;
export const DATA_URL = (import.meta.env.VITE_DATA_URL || `${BASE}data/season.json`);
// The next game's roster, published by the bot's /upcoming command (see DATA_FORMAT.md).
export const UPCOMING_URL = (import.meta.env.VITE_UPCOMING_URL || `${BASE}data/upcoming.json`);
const bust = (url) => `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;

const DataCtx = createContext(null);

export function DataProvider({ children }) {
  const [raw, setRaw] = useState(null);
  const [error, setError] = useState(null);
  const [checkedAt, setCheckedAt] = useState(null);
  const [changedAt, setChangedAt] = useState(null);
  const lastStamp = useRef(null);
  const [upcoming, setUpcoming] = useState(null);
  const upcomingStamp = useRef(undefined);

  // Optional file: missing (404) or unreadable just means no "Next game" card.
  const loadUpcoming = useCallback(async () => {
    try {
      const res = await fetch(bust(UPCOMING_URL), { cache: "no-store" });
      if (res.status === 404) { upcomingStamp.current = null; setUpcoming(null); return; }
      if (!res.ok) return; // keep what we have
      const json = await res.json();
      if (!json || json.generated_at === upcomingStamp.current) return;
      upcomingStamp.current = json.generated_at;
      setUpcoming(json.active && json.sides ? json : null);
    } catch { /* keep what we have */ }
  }, []);

  const load = useCallback(async () => {
    loadUpcoming();
    try {
      const res = await fetch(bust(DATA_URL), { cache: "no-store" });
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
  }, [loadUpcoming]);

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);

  const derived = useMemo(() => (raw ? derive(raw) : null), [raw]);
  const value = useMemo(() => ({ d: derived, raw, upcoming, error, checkedAt, changedAt, reload: load }), [derived, raw, upcoming, error, checkedAt, changedAt, load]);
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export const useData = () => useContext(DataCtx);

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
