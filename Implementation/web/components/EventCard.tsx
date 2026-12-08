"use client";
import { useState } from "react";
import { cachedBuzz } from "@/lib/buzz";
import { formatWhen, parseUtc } from "@/lib/time";
import type { Buzz, Item, PlaceRating } from "@/lib/types";

async function post<T>(path: string, id: string): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data as T;
}

export default function EventCard({ item, now, distanceKm }: { item: Item; now: Date; distanceKm?: number | null }) {
  const [buzz, setBuzz] = useState<Buzz | null>(() => cachedBuzz(item, now));
  const [place, setPlace] = useState<PlaceRating | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(() => cachedBuzz(item, now) !== null);

  const start = parseUtc(item.date_start);
  const end = parseUtc(item.date_end);
  const hasPrice = item.price != null;
  const price = item.is_free ? "Free" : hasPrice ? `${item.price_source_url ? "From " : ""}$${item.price!.toFixed(2)}` : "Price not listed";

  async function showRating() {
    setLoading(true);
    setErrors([]);
    const [reddit, google] = await Promise.allSettled([
      buzz ? Promise.resolve(buzz) : post<Buzz>("/api/rating", item.id),
      post<PlaceRating>("/api/place-rating", item.id),
    ]);
    const problems: string[] = [];
    if (reddit.status === "fulfilled") setBuzz(reddit.value);
    else problems.push(`Reddit: ${reddit.reason instanceof Error ? reddit.reason.message : "unavailable"}`);
    if (google.status === "fulfilled") setPlace(google.value);
    else if (reddit.status === "fulfilled") problems.push(`Google: ${google.reason instanceof Error ? google.reason.message : "unavailable"}`);
    setErrors(problems);
    setDone(reddit.status === "fulfilled" || google.status === "fulfilled");
    setLoading(false);
  }

  return (
    <article className="card">
      {item.image_url ? <img src={item.image_url} alt="" loading="lazy" /> : <div className="noimg" />}
      <div>
        <h3>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}</h3>
        <div className="meta">
          {formatWhen(start, end, now)}{item.venue ? ` · ${item.venue}` : ""}
          {distanceKm != null && ` · ${distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} km away`}
        </div>
        <div className={`price ${item.is_free ? "free" : ""}`}>
          {price}
          {item.price_source_url && (
            <> <a className="src" href={item.price_source_url} target="_blank" rel="noopener noreferrer" title={item.price_quote ?? undefined}>source</a></>
          )}
        </div>
        {!done && (
          <button className="btn" onClick={showRating} disabled={loading}>
            {loading ? "Checking…" : "⭐ Show rating"}
          </button>
        )}
        {errors.map((e) => <div key={e} className="buzz err">{e}</div>)}
        {buzz && (
          <div className="buzz">
            <strong>Reddit: {buzz.label}</strong>
            {buzz.score !== null && ` (${buzz.score.toFixed(2)} from ${buzz.mentions} ${buzz.mentions === 1 ? "mention" : "mentions"})`}
            {buzz.snippet && (
              <blockquote>
                “{buzz.snippet}”{buzz.url && <> — <a href={buzz.url} target="_blank" rel="noopener noreferrer">r/vancouver</a></>}
              </blockquote>
            )}
          </div>
        )}
        {place && (
          <div className="buzz">
            {place.found
              ? <><strong>Google: ★ {place.rating!.toFixed(1)}</strong> ({place.count!.toLocaleString("en-CA")} reviews of {place.name}) · <a href={place.url} target="_blank" rel="noopener noreferrer">Google Maps</a></>
              : <span className="meta">No Google rating found for this venue.</span>}
          </div>
        )}
      </div>
    </article>
  );
}
