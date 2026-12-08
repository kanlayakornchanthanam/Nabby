// Pulls the city out of a venue address such as
// "Burnaby Village Museum, 6501 Deer Lake Ave, Burnaby, BC, V5G 3T6, Canada".
const PROVINCE = /^(bc|b\.c\.|british columbia)$/i;

export function cityOf(venue: string | null): string | null {
  if (!venue) return null;
  const parts = venue.split(",").map((p) => p.trim()).filter(Boolean);
  let i = parts.findIndex((p) => PROVINCE.test(p));
  if (i < 0) i = parts.findIndex((p) => /^canada$/i.test(p)); // "Granville Island, Vancouver, Canada"
  const city = i > 0 ? parts[i - 1] : null;
  return city && !/^\d/.test(city) ? city : null;
}

export function matchesPlace(venue: string | null, typed: string): boolean {
  const q = typed.trim().toLowerCase();
  if (!q) return true;
  const city = cityOf(venue)?.toLowerCase() ?? "";
  return city.includes(q) || (venue ?? "").toLowerCase().includes(q);
}
