import { isPhotoName } from "@/lib/placemood";

export const dynamic = "force-dynamic";

// Streams one Google place photo so the API key never reaches the browser.
export async function GET(request: Request) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  const name = new URL(request.url).searchParams.get("name");
  if (!apiKey || !isPhotoName(name)) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=400`, { headers: { "X-Goog-Api-Key": apiKey }, cache: "no-store" });
    if (!res.ok) return new Response("Not found", { status: 404 });
    return new Response(await res.arrayBuffer(), {
      headers: { "Content-Type": res.headers.get("content-type") ?? "image/jpeg", "Cache-Control": "private, max-age=300" },
    });
  } catch {
    return new Response("Not found", { status: 502 });
  }
}
