"use client";
import { useState } from "react";
import { cachedBuzz } from "@/lib/buzz";
import { cleanVenue } from "@/lib/city";
import { formatWhen, monthDay, parseUtc, sortTime, tzOf } from "@/lib/time";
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

  const tz = tzOf(item);
  const when = (a: Date | null, b: Date | null) => formatWhen(a, b, now, tz);
  const start = parseUtc(item.date_start);
  const end = parseUtc(item.date_end);
  const ongoing = !!start && start < now && !!end;
  // Big date: the day it starts, or for events already running, the day they end
  const bigDate = ongoing && end ? end : start ? new Date(sortTime(start, now)) : null;
  const hasPrice = item.price != null;
  const price = item.is_free ? "Free" : hasPrice ? `${item.price_source_url ? "From " : ""}$${item.price!.toFixed(2)}` : "Price not listed";
  const place1 = cleanVenue(item.venue).split(", ").filter((p) => !/^(QC|BC|Canada)$/i.test(p)).slice(0, 2).join(", ");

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
      <div className="card-img">
        {item.image_url
          ? <img src={item.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />
          : <div className="noimg" aria-hidden><span>{(item.category ?? item.title).slice(0, 1).toUpperCase()}</span></div>}
        {item.is_free && <span className="badge">Free</span>}
      </div>
      <div className="card-body">
        <div className="card-top">
          <div>
            <h3>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}</h3>
            <div className="where">{place1 ? `in ${place1}` : "Location to be announced"}</div>
          </div>
          {bigDate && (
            <div className="bigdate" aria-label={when(start, end)}>
              <span>{ongoing ? "Until" : monthDay(bigDate, tz).month}</span>
              <strong>{monthDay(bigDate, tz).day}</strong>
              {ongoing && <span className="mon">{monthDay(bigDate, tz).month}</span>}
            </div>
          )}
        </div>
        <div className="when">{when(start, end)}</div>
        {item.description && <p className="desc">{item.description}</p>}
        <div className="facts">
          <span className={item.is_free ? "free" : ""}>
            {price}
            {item.price_source_url && (
              <> <a className="src" href={item.price_source_url} target="_blank" rel="noopener noreferrer" title={item.price_quote ?? undefined}>source</a></>
            )}
          </span>
          {item.category && <><i /><span>{item.category}</span></>}
          {distanceKm != null && <><i /><span>{distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} km away</span></>}
          {!done && (
            <button className="link-btn" onClick={showRating} disabled={loading}>{loading ? "Checking…" : "⭐ Show rating"}</button>
          )}
        </div>
        {errors.map((e) => <div key={e} className="buzz err">{e}</div>)}
        {buzz && (
          <div className="buzz">
            <strong>Reddit: {buzz.label}</strong>
            {buzz.score !== null && ` (${buzz.score.toFixed(2)} from ${buzz.mentions} ${buzz.mentions === 1 ? "mention" : "mentions"})`}
            {buzz.snippet && (
              <blockquote>
                “{buzz.snippet}”{buzz.url && <> — <a href={buzz.url} target="_blank" rel="noopener noreferrer">on Reddit</a></>}
              </blockquote>
            )}
          </div>
        )}
        {place && (
          <div className="buzz">
            {place.found
              ? <><strong>Google: ★ {place.rating!.toFixed(1)}</strong> ({place.count!.toLocaleString("en-CA")} reviews of {place.name}) · <a href={place.url} target="_blank" rel="noopener noreferrer">Google Maps</a></>
              : <span className="muted">No Google rating found for this venue.</span>}
          </div>
        )}
      </div>
    </article>
  );
}
