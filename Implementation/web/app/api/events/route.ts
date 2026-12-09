import { NextResponse } from "next/server";
import { publicClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Public, read-only list of Nabby events as JSON.
// GET /api/events?limit=100&offset=0&free=true&type=event&source=604now&upcoming=true
// No Google Places data is included (Google does not allow storing or sharing it).
const COLUMNS = [
  "id", "title", "type", "category", "is_free", "price", "date_start", "date_end", "lat", "lng", "source",
  "url", "venue", "image_url", "description", "price_source_url", "price_quote",
].join(",");

const CORS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" };

function intParam(v: string | null, fallback: number, min: number, max: number): number {
  const n = Number(v);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const limit = intParam(q.get("limit"), 100, 1, 500);
  const offset = intParam(q.get("offset"), 0, 0, 100000);
  const upcoming = q.get("upcoming") !== "false"; // default: only events that have not ended
  const nowDb = new Date().toISOString().slice(0, 19);

  try {
    let query = publicClient().from("items").select(COLUMNS, { count: "exact" });
    if (upcoming) query = query.or(`date_start.gte.${nowDb},date_end.gte.${nowDb},date_start.is.null`);
    if (q.get("free") === "true") query = query.eq("is_free", true);
    const type = q.get("type");
    if (type) query = query.eq("type", type.slice(0, 40));
    const source = q.get("source");
    if (source) query = query.eq("source", source.slice(0, 40));
    const { data, count, error } = await query.order("date_start", { ascending: true }).range(offset, offset + limit - 1);
    if (error) return NextResponse.json({ error: "Could not load events right now." }, { status: 502, headers: CORS });
    return NextResponse.json({ count: count ?? null, limit, offset, items: data ?? [] }, { headers: CORS });
  } catch {
    return NextResponse.json({ error: "The service is not connected to its database yet." }, { status: 503, headers: CORS });
  }
}
