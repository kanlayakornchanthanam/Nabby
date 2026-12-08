// Pulls the city out of a venue address such as
// "Burnaby Village Museum, 6501 Deer Lake Ave, Burnaby, BC, V5G 3T6, Canada".
const PROVINCE = /^(bc|b\.c\.|british columbia|qc|québec|quebec)$/i;
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const BLANK = /^(nan|none|null|n\/a|undefined)$/i;

// Venue text without empty placeholder parts such as "nan"
export function cleanVenue(venue: string | null): string {
  return (venue ?? "").split(",").map((p) => p.trim()).filter((p) => p && !BLANK.test(p)).join(", ");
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
  return plain(cityOf(venue) ?? "").includes(q) || plain(venue ?? "").includes(q); // "montreal" finds "Montréal"
}
