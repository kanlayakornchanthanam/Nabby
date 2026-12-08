import { NextResponse } from "next/server";
import { cachedBuzz } from "@/lib/buzz";
import { cityOf } from "@/lib/city";
import { fetchBuzz, realRedditApi, RatingError, subredditFor, withLabel } from "@/lib/sentiment";
import { adminClient, publicClient } from "@/lib/supabase";
import type { Item } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let id: string | undefined;
  try {
    const body = (await request.json()) as { id?: unknown };
    if (typeof body.id === "string" || typeof body.id === "number") id = String(body.id);
  } catch {
    /* fall through */
  }
  if (!id) return NextResponse.json({ error: "Missing event id." }, { status: 400 });

  try {
    const { data, error } = await publicClient().from("items").select("*").eq("id", id).maybeSingle();
    if (error) throw new RatingError("Could not load the event.", 502);
    if (!data) return NextResponse.json({ error: "Event not found." }, { status: 404 });
    const item = data as Item;

    const cached = cachedBuzz(item);
    if (cached) return NextResponse.json(cached);

    const raw = await fetchBuzz(realRedditApi(subredditFor(cityOf(item.venue))), item.title, item.venue);
    const buzz = withLabel(raw, new Date());

    const admin = adminClient();
    if (admin) {
      await admin
        .from("items")
        .update({
          buzz_score: buzz.score,
          buzz_mentions: buzz.mentions,
          buzz_snippet: buzz.snippet,
          buzz_url: buzz.url,
          buzz_matched_on: buzz.matchedOn,
          buzz_checked_at: buzz.checkedAt.replace("Z", ""),
        })
        .eq("id", id);
    }
    return NextResponse.json(buzz);
  } catch (e) {
    if (e instanceof RatingError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Something went wrong getting the rating." }, { status: 500 });
  }
}
