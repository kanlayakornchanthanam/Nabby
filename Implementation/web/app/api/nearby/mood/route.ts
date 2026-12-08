import { NextResponse } from "next/server";
import { fetchPlaceMood, isPlaceId } from "@/lib/placemood";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Nearby places are not set up yet." }, { status: 503 });
  let id: unknown;
  try {
    id = ((await request.json()) as { id?: unknown }).id;
  } catch {
    /* fall through */
  }
  if (!isPlaceId(id)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  try {
    return NextResponse.json(await fetchPlaceMood(id, apiKey));
  } catch {
    return NextResponse.json({ error: "Google did not answer right now." }, { status: 502 });
  }
}
