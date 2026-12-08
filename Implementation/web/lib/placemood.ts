// "Review mood" for one place: Google returns up to 5 recent reviews, each is scored with VADER
// (the same tool used for Reddit) and averaged. Fetched live on a button press and never saved.
import { SentimentIntensityAnalyzer } from "vader-sentiment";

export type Mood = { found: boolean; score: number | null; reviews: number; stars: number | null; mood: "positive" | "mixed" | "negative" | "none" };

export const isPlaceId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{10,200}$/.test(v);
export const isPhotoName = (v: unknown): v is string => typeof v === "string" && /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(v) && v.length < 600;

export function moodFor(score: number | null, reviews: number): Mood["mood"] {
  if (score === null || reviews === 0) return "none";
  if (score >= 0.35) return "positive";
  if (score <= 0.05) return "negative";
  return "mixed";
}

type Details = { reviews?: Array<{ rating?: number; text?: { text?: string } }> };

export async function fetchPlaceMood(id: string, apiKey: string, doFetch: typeof fetch = fetch): Promise<Mood> {
  const res = await doFetch(`https://places.googleapis.com/v1/places/${id}?languageCode=en`, {
    headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": "reviews.rating,reviews.text" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Places HTTP ${res.status}`);
  const reviews = ((await res.json()) as Details).reviews ?? [];
  const scored = reviews
    .map((r) => ({ text: (r.text?.text ?? "").trim(), stars: r.rating ?? null }))
    .filter((r) => r.text.length > 0)
    .map((r) => ({ s: SentimentIntensityAnalyzer.polarity_scores(r.text).compound, stars: r.stars }));
  if (scored.length === 0) return { found: false, score: null, reviews: 0, stars: null, mood: "none" };
  const score = Math.round((scored.reduce((a, x) => a + x.s, 0) / scored.length) * 100) / 100;
  const starVals = scored.map((x) => x.stars).filter((x): x is number => x != null);
  const stars = starVals.length ? Math.round((starVals.reduce((a, b) => a + b, 0) / starVals.length) * 10) / 10 : null;
  return { found: true, score, reviews: scored.length, stars, mood: moodFor(score, scored.length) };
}
