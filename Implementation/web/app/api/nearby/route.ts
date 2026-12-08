import { NextResponse } from "next/server";
import { fetchNearby, isKind } from "@/lib/nearby";

export const dynamic = "force-dynamic";

// The visitor's position is sent only when they press a "show nearby" button, rounded to about 1 km,
// used for this one Google lookup and not stored or logged.
export async function POST(request: Request) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Nearby places are not set up yet." }, { status: 503 });

  let body: { kind?: unknown; lat?: unknown; lng?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    /* fall through */
  }
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!isKind(body.kind) || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  try {
    const places = await fetchNearby(body.kind, Math.round(lat * 100) / 100, Math.round(lng * 100) / 100, apiKey);
    return NextResponse.json({ places });
  } catch {
    return NextResponse.json({ error: "Google did not answer right now." }, { status: 502 });
  }
}
