export type Item = {
  id: string;
  title: string;
  type: string | null;
  category: string | null;
  is_free: boolean | null;
  price: number | null;
  conditions: string | null;
  date_start: string | null;
  date_end: string | null;
  lat: number | null;
  lng: number | null;
  source: string | null;
  url: string | null;
  venue: string | null;
  image_url: string | null;
  buzz_score: number | null;
  buzz_mentions: number | null;
  buzz_snippet: string | null;
  buzz_url: string | null;
  buzz_matched_on: string | null;
  buzz_checked_at: string | null;
  price_source_url: string | null;
  price_quote: string | null;
  timezone: string | null;
  description: string | null;
};

export type PlaceRating = {
  found: boolean;
  name?: string;
  rating?: number;
  count?: number;
  url?: string;
};

export type Buzz = {
  score: number | null;
  mentions: number;
  snippet: string | null;
  url: string | null;
  matchedOn: "event" | "venue" | null;
  label: string;
  checkedAt: string;
  cached: boolean;
};
