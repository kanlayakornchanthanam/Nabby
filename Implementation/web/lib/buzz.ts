import type { Buzz, Item } from "./types";

export const CACHE_DAYS = 3;

export function labelFor(score: number | null, mentions: number): string {
  if (!mentions || score === null) return "No Reddit chatter yet";
  if (score >= 0.2) return "Positive buzz";
  if (score <= -0.2) return "Negative buzz";
  return "Mixed buzz";
}

// A saved rating that is still fresh. Saved by an earlier click, so no new Reddit call is needed.
export function cachedBuzz(item: Item, now: Date = new Date()): Buzz | null {
  if (!item.buzz_checked_at) return null;
  const hasZone = /([zZ]|[+-]\d\d:?\d\d)$/.test(item.buzz_checked_at);
  const checked = new Date(hasZone ? item.buzz_checked_at : `${item.buzz_checked_at}Z`);
  if (Number.isNaN(checked.getTime())) return null;
  if (now.getTime() - checked.getTime() > CACHE_DAYS * 24 * 3600 * 1000) return null;
  const mentions = item.buzz_mentions ?? 0;
  return {
    score: item.buzz_score,
    mentions,
    snippet: item.buzz_snippet,
    url: item.buzz_url,
    matchedOn: item.buzz_matched_on === "event" || item.buzz_matched_on === "venue" ? item.buzz_matched_on : null,
    label: labelFor(item.buzz_score, mentions),
    checkedAt: checked.toISOString(),
    cached: true,
  };
}
