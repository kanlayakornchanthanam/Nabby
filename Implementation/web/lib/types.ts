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

