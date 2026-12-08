// The database stores every start/end time as UTC without a zone ("2026-12-08T03:00:00").
export function parseUtc(value: string | null | undefined): Date | null {
  if (!value) return null;
  const hasZone = /([zZ]|[+-]\d\d:?\d\d)$/.test(value);
  const date = new Date(hasZone ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

const TZ = "America/Vancouver";
const startFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, month: "short", day: "numeric" });

export function formatWhen(start: Date | null, end: Date | null, now: Date): string {
  if (start && start < now && end) return `Now through ${dayFmt.format(end)}`;
  if (start) return startFmt.format(start);
  return "Date TBA";
}

// Already-running events sort as "now", so they sit with the soonest ones.
export function sortTime(start: Date | null, now: Date): number {
  return start ? Math.max(start.getTime(), now.getTime()) : now.getTime();
}
