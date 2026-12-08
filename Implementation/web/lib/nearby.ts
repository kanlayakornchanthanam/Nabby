// Places around the visitor (yoga studios, spas, cafés, restaurants) from Google Places (New).
// Google's terms do not allow keeping this data, so it is fetched live and never saved.
import { distanceKm } from "./geo";

// Each kind is a text query; where Google has a matching place type it is also used as a filter,
// so photos and results match the chosen category (a "Cafés" result is a café, not a bakery that mentions coffee).
export const KINDS = {
  yoga: { query: "yoga studio pilates meditation" },
  spa: { query: "spa massage", type: "spa" },
  gym: { query: "gym fitness studio", type: "gym" },
  cafe: { query: "cafe coffee shop", type: "cafe" },
  restaurant: { query: "restaurant", type: "restaurant" },
  bubbletea: { query: "bubble tea" },
  bakery: { query: "bakery dessert", type: "bakery" },
  bar: { query: "bar pub", type: "bar" },
  museum: { query: "museum art gallery", type: "museum" },
  park: { query: "park trail viewpoint", type: "park" },
} as const;
export type Kind = keyof typeof KINDS;
export const KIND_KEYS = Object.keys(KINDS) as Kind[];
export const isKind = (v: unknown): v is Kind => typeof v === "string" && Object.prototype.hasOwnProperty.call(KINDS, v);

export type Nearby = {
  id: string | null;
  photo: string | null;
  name: string;
  address: string | null;
  rating: number | null;
  count: number | null;
  url: string;
  openNow: boolean | null;
  km: number | null;
};

type Response = {
  places?: Array<{
    id?: string;
    photos?: Array<{ name?: string }>;
    displayName?: { text?: string };
    formattedAddress?: string;
    rating?: number;
    userRatingCount?: number;
    googleMapsUri?: string;
    location?: { latitude?: number; longitude?: number };
    currentOpeningHours?: { openNow?: boolean };
  }>;
};

export async function fetchNearby(kind: Kind, lat: number, lng: number, apiKey: string, doFetch: typeof fetch = fetch, radiusM = 5000): Promise<Nearby[]> {
  const res = await doFetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask":
        "places.id,places.photos,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri,places.location,places.currentOpeningHours",
    },
    body: JSON.stringify({
      textQuery: KINDS[kind].query,
      ...("type" in KINDS[kind] ? { includedType: KINDS[kind].type } : {}),
      maxResultCount: 10,
      rankPreference: "DISTANCE",
      locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusM } },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Places HTTP ${res.status}`);
  const out: Nearby[] = [];
  for (const p of ((await res.json()) as Response).places ?? []) {
    const name = p.displayName?.text;
    if (!name || !p.googleMapsUri) continue;
    const km = p.location?.latitude != null && p.location.longitude != null ? distanceKm(lat, lng, p.location.latitude, p.location.longitude) : null;
    out.push({
      id: p.id ?? null,
      photo: p.photos?.[0]?.name ?? null,
      name,
      address: p.formattedAddress ?? null,
      rating: p.rating ?? null,
      count: p.userRatingCount ?? null,
      url: p.googleMapsUri,
      openNow: p.currentOpeningHours?.openNow ?? null,
      km,
    });
  }
  return out.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
}
