const TZ = "America/Vancouver";
const keyFmts = new Map<string, Intl.DateTimeFormat>();
import { LOCALE, type Lang } from "./i18n";

const labelFmts = new Map<Lang, Intl.DateTimeFormat>();
const monthFmts = new Map<Lang, Intl.DateTimeFormat>();
function cached(map: Map<Lang, Intl.DateTimeFormat>, lang: Lang, opts: Intl.DateTimeFormatOptions) {
  let f = map.get(lang);
  if (!f) { f = new Intl.DateTimeFormat(LOCALE[lang], { timeZone: "UTC", ...opts }); map.set(lang, f); }
  return f;
}

// "2026-12-08": the calendar day in Vancouver. Keys compare correctly as plain strings.
export function dayKey(d: Date, tz: string = TZ): string {
  let f = keyFmts.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
    keyFmts.set(tz, f);
  }
  return f.format(d);
}

export const vanKey = (d: Date) => dayKey(d, TZ);

export function keyLabel(key: string, lang: Lang = "en"): string {
  return cached(labelFmts, lang, { year: "numeric", month: "short", day: "2-digit" }).format(new Date(`${key}T12:00:00Z`));
}

export function monthLabel(year: number, month: number, lang: Lang = "en"): string {
  return cached(monthFmts, lang, { month: "long", year: "numeric" }).format(new Date(Date.UTC(year, month, 1)));
}

export type Cell = { key: string; day: number; inMonth: boolean };

// Weeks start on Sunday. Trailing weeks that fall entirely in the next month are dropped.
export function monthGrid(year: number, month: number): Cell[] {
  const offset = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const cells: Cell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(Date.UTC(year, month, 1 - offset + i));
    cells.push({ key: d.toISOString().slice(0, 10), day: d.getUTCDate(), inMonth: d.getUTCMonth() === month });
  }
  return cells.slice(35).some((c) => c.inMonth) ? cells : cells.slice(0, 35);
}

// An event runs from startKey to endKey (same day if it has no end).
export function overlaps(startKey: string, endKey: string, from: string, to: string): boolean {
  return startKey <= to && endKey >= from;
}
