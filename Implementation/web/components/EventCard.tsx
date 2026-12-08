"use client";
import { useState } from "react";
import { cachedBuzz } from "@/lib/buzz";
import { formatWhen, parseUtc } from "@/lib/time";
import type { Buzz, Item } from "@/lib/types";

export default function EventCard({ item, now }: { item: Item; now: Date }) {
  const [buzz, setBuzz] = useState<Buzz | null>(() => cachedBuzz(item, now));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = parseUtc(item.date_start);
  const end = parseUtc(item.date_end);
  const price = item.is_free ? "Free" : item.price != null ? `$${item.price.toFixed(2)}` : "Price not listed";

  async function showRating() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/rating", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not get the rating.");
      setBuzz(data as Buzz);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not get the rating.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <article className="card">
      {item.image_url ? <img src={item.image_url} alt="" loading="lazy" /> : <div className="noimg" />}
      <div>
        <h3>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}</h3>
        <div className="meta">{formatWhen(start, end, now)}{item.venue ? ` · ${item.venue}` : ""}</div>
        <div className={`price ${item.is_free ? "free" : ""}`}>{price}</div>
        {!buzz && (
          <button className="btn" onClick={showRating} disabled={loading}>
            {loading ? "Checking Reddit…" : "⭐ Show rating"}
          </button>
        )}
        {error && <div className="buzz err">{error}</div>}
        {buzz && (
          <div className="buzz">
            <strong>{buzz.label}</strong>
            {buzz.score !== null && ` (${buzz.score.toFixed(2)} from ${buzz.mentions} Reddit ${buzz.mentions === 1 ? "mention" : "mentions"})`}
            {buzz.snippet && (
              <blockquote>
                “{buzz.snippet}”{buzz.url && <> — <a href={buzz.url} target="_blank" rel="noopener noreferrer">r/vancouver</a></>}
              </blockquote>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
