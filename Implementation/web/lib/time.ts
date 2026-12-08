// The database stores every start/end time as UTC without a zone ("2026-12-08T03:00:00").
export function parseUtc(value: string | null | undefined): Date | null {
  if (!value) return null;
  const hasZone = /([zZ]|[+-]\d\d:?\d\d)$/.test(value);
  const date = new Date(hasZone ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const DEFAULT_TZ = "America/Vancouver";
export const tzOf = (item: { timezone: string | null }) => item.timezone || DEFAULT_TZ;

import { LOCALE, STRINGS, type Lang } from "./i18n";

const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string, opts: Intl.DateTimeFormatOptions, lang: Lang = "en"): Intl.DateTimeFormat {
  const key = `${lang}|${tz}|${JSON.stringify(opts)}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(LOCALE[lang], { timeZone: tz, ...opts });
    cache.set(key, f);
  }
  return f;
}

// Times are shown in the zone the event happens in, so a Montreal show at 8 pm reads 8 pm.
export function formatWhen(start: Date | null, end: Date | null, now: Date, tz: string = DEFAULT_TZ, lang: Lang = "en"): string {
  const t = STRINGS[lang];
  if (start && start < now && end) return `${t.nowThrough} ${fmt(tz, { month: "short", day: "numeric" }, lang).format(end)}`;
  if (start) return fmt(tz, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }, lang).format(start);
  return t.dateTba;
}

export function monthDay(date: Date, tz: string = DEFAULT_TZ, lang: Lang = "en") {
  return {
    month: fmt(tz, { month: "short" }, lang).format(date),
    day: fmt(tz, { day: "2-digit" }).format(date),
  };
}

// Already-running events sort as "now", so they sit with the soonest ones.
export function sortTime(start: Date | null, now: Date): number {
  return start ? Math.max(start.getTime(), now.getTime()) : now.getTime();
}
