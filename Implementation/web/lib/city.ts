// Pulls the city out of a venue address such as
// "Burnaby Village Museum, 6501 Deer Lake Ave, Burnaby, BC, V5G 3T6, Canada".
const PROVINCE = /^((bc|b\.c\.|british columbia|qc|québec|quebec)|(bc|b\.c\.)\s+[a-z]\d[a-z].*)$/i; // also "BC V6B 6G1"
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const BLANK = /^(nan|none|null|n\/a|undefined)$/i;

// Venue text without empty placeholder parts such as "nan"
export function cleanVenue(venue: string | null): string {
  return (venue ?? "").split(",").map((p) => p.trim().replace(/^[-–—:\s]+/, "")).filter((p) => p && !BLANK.test(p)).join(", ");
}

export function cityOf(venue: string | null): string | null {
  if (!venue) return null;
  const parts = cleanVenue(venue).split(", ").filter(Boolean);
  let i = parts.findIndex((p) => PROVINCE.test(p));
  if (i < 0) i = parts.findIndex((p) => /^canada$/i.test(p)); // "Granville Island, Vancouver, Canada"
  const city = i > 0 ? parts[i - 1] : null;
  return city && !/^\d/.test(city) ? city : null;
}

export function matchesPlace(venue: string | null, typed: string): boolean {
  const q = plain(typed.trim());
  if (!q) return true;
  if (isMetroQuery(typed)) return inMetro(venue);
  if (isBcQuery(typed)) return inBc(venue);
  return plain(cityOf(venue) ?? "").includes(q) || plain(venue ?? "").includes(q); // "montreal" finds "Montréal"
}

// Cities of Metro Vancouver (and neighbours) that count as "Metro Vancouver"
const METRO = new Set([
  "vancouver", "north vancouver", "west vancouver", "burnaby", "new westminster", "richmond", "coquitlam",
  "port coquitlam", "port moody", "surrey", "delta", "tsawwassen", "ladner", "white rock", "langley",
  "fort langley", "aldergrove", "maple ridge", "pitt meadows", "anmore", "belcarra", "lions bay",
  "bowen island", "university endowment lands", "ubc",
]);

export const METRO_NAME = "Metro Vancouver";
export const isMetroQuery = (typed: string) => /^(metro|greater|grand)\s+vancouver$/.test(plain(typed.trim()));
const METRO_RE = new RegExp(`\\b(${[...METRO].sort((a, b) => b.length - a.length).join("|")})\\b`);
const QUEBEC_RE = /\b(qc|quebec)\b/;
// Venue text is free-form, so look for a Metro Vancouver place name anywhere in it
export const inMetro = (venue: string | null) => {
  const text = plain(cleanVenue(venue));
  if (!text || QUEBEC_RE.test(text)) return false;
  return METRO.has(plain(cityOf(venue) ?? "")) || METRO_RE.test(text);
};

export const BC_NAME = "British Columbia";
export const isBcQuery = (typed: string) => /^(bc|b\.c\.|british columbia|colombie.britannique)$/.test(plain(typed.trim()));
// the venue text names BC as its province, or its city is in Metro Vancouver
export const inBc = (venue: string | null) =>
  /\b(bc|b\.c\.|british columbia)\b/.test(plain(cleanVenue(venue))) || inMetro(venue);
