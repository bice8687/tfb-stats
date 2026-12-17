// Discord timestamp tags (<t:UNIX:STYLE>) shown the way Discord shows them: in the
// reader's own time zone and language. Pure, so it can be tested.

export const TIME_TAG_RE = /<t:(\d{1,13})(?::([tTdDfFR]))?>/g;

// The locale's own styles, so 24-hour places get "19:00" and 12-hour places "7:00 PM".
const FORMATS = {
  t: { timeStyle: "short" },
  T: { timeStyle: "medium" },
  d: { year: "numeric", month: "2-digit", day: "2-digit" },
  D: { dateStyle: "long" },
  f: { dateStyle: "long", timeStyle: "short" },
  F: { dateStyle: "full", timeStyle: "short" },
};

/** "in 2 hours" / "3 days ago", like Discord's R style. */
export function relativeTime(ms, now = Date.now(), locale) {
  const s = Math.round((ms - now) / 1000);
  const abs = Math.abs(s);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (abs < 45) return rtf.format(s, "second");
  if (abs < 45 * 60) return rtf.format(Math.round(s / 60), "minute");
  if (abs < 22 * 3600) return rtf.format(Math.round(s / 3600), "hour");
  if (abs < 26 * 86400) return rtf.format(Math.round(s / 86400), "day");
  if (abs < 320 * 86400) return rtf.format(Math.round(s / (30 * 86400)), "month");
  return rtf.format(Math.round(s / (365 * 86400)), "year");
}

export function formatTimeTag(unix, style = "f", { now = Date.now(), locale, timeZone } = {}) {
  const ms = Number(unix) * 1000;
  if (!Number.isFinite(ms)) return "";
  if (style === "R") return relativeTime(ms, now, locale);
  return new Intl.DateTimeFormat(locale, { ...(FORMATS[style] || FORMATS.f), timeZone }).format(new Date(ms));
}

/** Splits text into plain strings and { unix, style } pieces for each time tag. */
export function splitTimeTags(text) {
  const out = [];
  let last = 0;
  for (const m of String(text || "").matchAll(TIME_TAG_RE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ unix: Number(m[1]), style: m[2] || "f" });
    last = m.index + m[0].length;
  }
  if (last < String(text || "").length) out.push(String(text).slice(last));
  return out;
}

/** A game's date for tables: "Dec 4, 2026" in the reader's locale and time zone; "" if unknown. */
export function formatGameDate(iso, { time = false, locale, timeZone } = {}) {
  const ms = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(ms)) return "";
  const opts = time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" };
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone }).format(new Date(ms));
}
