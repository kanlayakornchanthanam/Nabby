import { NextResponse } from "next/server";
import { cityOf } from "@/lib/city";
import { fetchPlaceRating } from "@/lib/places";
import { publicClient } from "@/lib/supabase";
import type { Item } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Google ratings are not set up yet." }, { status: 503 });

  let id: string | undefined;
  try {
    const body = (await request.json()) as { id?: unknown };
    if (typeof body.id === "string" || typeof body.id === "number") id = String(body.id);
  } catch {
    /* fall through */
  }
  if (!id) return NextResponse.json({ error: "Missing event id." }, { status: 400 });

  try {
    const { data } = await publicClient().from("items").select("title,venue,lat,lng").eq("id", id).maybeSingle();
    const item = data as Pick<Item, "title" | "venue" | "lat" | "lng"> | null;
    if (!item) return NextResponse.json({ error: "Event not found." }, { status: 404 });
    return NextResponse.json(await fetchPlaceRating(item.venue, item.title, apiKey, fetch, { city: cityOf(item.venue), lat: item.lat, lng: item.lng }));
  } catch {
    return NextResponse.json({ error: "Google did not answer right now." }, { status: 502 });
  }
}
