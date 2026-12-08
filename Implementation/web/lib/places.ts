// Google Places (New) text search for a venue's star rating.
// Google's terms do not allow keeping ratings, so these are fetched live and never saved.
import { significantWords } from "./sentiment";
import type { PlaceRating } from "./types";

export function venueQuery(venue: string | null, title: string): string {
  const first = (venue ?? "").split(",")[0].trim();
  // "20340 Fraser Highway, Langley" starts with a street number: use the whole address
  if (!first || /^\d/.test(first)) return (venue ?? title).trim();
  return first;
}

export function namesMatch(placeName: string, ...wanted: string[]): boolean {
  const have = new Set(significantWords(placeName));
  return wanted.some((w) => significantWords(w).some((word) => have.has(word)));
}

type PlacesResponse = {
  places?: Array<{
    displayName?: { text?: string };
    rating?: number;
    userRatingCount?: number;
    googleMapsUri?: string;
  }>;
};

export async function fetchPlaceRating(
  venue: string | null,
  title: string,
  apiKey: string,
  doFetch: typeof fetch = fetch,
  where: { city?: string | null; lat?: number | null; lng?: number | null } = {},
): Promise<PlaceRating> {
  const query = venueQuery(venue, title);
  const res = await doFetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.displayName,places.rating,places.userRatingCount,places.googleMapsUri",
    },
    body: JSON.stringify({
      textQuery: where.city ? `${query} ${where.city}` : query,
      maxResultCount: 1,
      // Prefer results near the event itself; fall back to Vancouver
      locationBias: {
        circle: {
          center: { latitude: where.lat ?? 49.2827, longitude: where.lng ?? -123.1207 },
          radius: where.lat != null ? 30000 : 60000,
        },
      },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Places HTTP ${res.status}`);
  const place = ((await res.json()) as PlacesResponse).places?.[0];
  const name = place?.displayName?.text;
  if (!place || !name || place.rating == null || !place.googleMapsUri) return { found: false };
  if (!namesMatch(name, query, title)) return { found: false }; // a different place: do not show it
  return { found: true, name, rating: place.rating, count: place.userRatingCount ?? 0, url: place.googleMapsUri };
}
