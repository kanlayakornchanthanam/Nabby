// Small text helper used by the Google Places matching in places.ts.
const STOPWORDS = new Set([
  "the", "and", "with", "live", "tour", "tickets", "ticket", "presents", "show", "night", "vancouver", "feat", "for", "from", "vs",
]);

export function significantWords(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  return [...new Set(words)].filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}
