"use client";
import { useState } from "react";
import { cachedBuzz } from "@/lib/buzz";
import { detectLang } from "@/lib/lang";
import { groupLabel, groupOf } from "@/lib/categories";
import { cleanVenue } from "@/lib/city";
import { LOCALE, STRINGS, type Lang } from "@/lib/i18n";
import { formatWhen, monthDay, parseUtc, sortTime, tzOf } from "@/lib/time";
import { HeartIcon, ShareIcon } from "./Icons";
import { toggleSaved, useSaved } from "@/lib/saved";
import type { Buzz, Item, PlaceRating } from "@/lib/types";

async function post<T>(path: string, id: string): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data as T;
}

// The Reddit-based "Show rating" button is hidden: Reddit is not used in the final project.
// Set to true to bring it back.
const SHOW_RATING_BUTTON = false;

export default function EventCard({ item, now, distanceKm, lang = "en" }: { item: Item; now: Date; distanceKm?: number | null; lang?: Lang }) {
  const t = STRINGS[lang];
  const [buzz, setBuzz] = useState<Buzz | null>(() => cachedBuzz(item, now));
  const [place, setPlace] = useState<PlaceRating | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const saved = useSaved().includes(String(item.id));
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState(() => cachedBuzz(item, now) !== null);

  const tz = tzOf(item);
  const when = (a: Date | null, b: Date | null) => formatWhen(a, b, now, tz, lang);
  const start = parseUtc(item.date_start);
  const end = parseUtc(item.date_end);
  const ongoing = !!start && start < now && !!end;
  // Big date: the day it starts, or for events already running, the day they end
  const bigDate = ongoing && end ? end : start ? new Date(sortTime(start, now)) : null;
  const hasPrice = item.price != null;
  const price = item.is_free ? t.free : hasPrice ? `${item.price_source_url ? t.from : ""}$${item.price!.toFixed(2)}` : t.priceNA;
  const place1 = cleanVenue(item.venue).split(", ").filter((p) => !/^(QC|BC|Canada)$/i.test(p)).slice(0, 2).join(", ");

  async function share() {
    const url = item.url ?? (typeof location !== "undefined" ? location.href : "");
    try {
      if (navigator.share) await navigator.share({ title: item.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      /* the person closed the share sheet */
    }
  }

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
        {(item.is_free || hasPrice) && <span className={`badge ${item.is_free ? "free" : ""}`}>{price}</span>}
        <div className="card-actions">
          <button type="button" className="roundbtn" onClick={share} aria-label={t.share} title={copied ? t.copied : t.share}><ShareIcon /></button>
          <button type="button" className={`roundbtn heart ${saved ? "on" : ""}`} onClick={() => toggleSaved(String(item.id))} aria-pressed={saved} aria-label={saved ? t.unsave : t.save} title={saved ? t.unsave : t.save}><HeartIcon filled={saved} /></button>
        </div>
        {copied && <span className="copied" role="status">{t.copied}</span>}
      </div>
      <div className="card-body">
        <div className="card-top">
          <div>
            <h3>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}</h3>
            <div className="where">{place1 ? `${t.in}${place1}` : t.tba}</div>
          </div>
          {bigDate && (
            <div className="bigdate" aria-label={when(start, end)}>
              <span>{ongoing ? t.until : monthDay(bigDate, tz, lang).month}</span>
              <strong>{monthDay(bigDate, tz, lang).day}</strong>
              {ongoing && <span className="mon">{monthDay(bigDate, tz, lang).month}</span>}
            </div>
          )}
        </div>
        <div className="when">{when(start, end)}</div>
        {item.description && (() => {
          const dl = detectLang(item.description);
          return <p className="desc">{dl !== lang && <em className="orig">{t.origIn(dl)} · </em>}{item.description}</p>;
        })()}
        <div className="facts">
          <span className={item.is_free ? "free" : ""}>
            {price}
            {item.price_source_url && (
              <> <a className="src" href={item.price_source_url} target="_blank" rel="noopener noreferrer" title={item.price_quote ?? undefined}>{t.source}</a></>
            )}
          </span>
          {item.category && <><i /><span>{groupLabel(groupOf(item.category), lang, t.other)}</span></>}
          {distanceKm != null && <><i /><span>{distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm)} {t.away}</span></>}
          {SHOW_RATING_BUTTON && !done && (
            <button className="link-btn" onClick={showRating} disabled={loading}>{loading ? t.checking : t.showRating}</button>
          )}
        </div>
        {errors.map((e) => <div key={e} className="buzz err">{e}</div>)}
        {buzz && (
          <div className="buzz">
            <strong>Reddit: {buzz.label}</strong>
            {buzz.score !== null && ` (${buzz.score.toFixed(2)} · ${buzz.mentions} ${buzz.mentions === 1 ? t.mention : t.mentions})`}
            {buzz.snippet && (
              <blockquote>
                “{buzz.snippet}”{buzz.url && <> — <a href={buzz.url} target="_blank" rel="noopener noreferrer">{t.onReddit}</a></>}
              </blockquote>
            )}
          </div>
        )}
        {place && (
          <div className="buzz">
            {place.found
              ? <><strong>Google: ★ {place.rating!.toFixed(1)}</strong> ({place.count!.toLocaleString(LOCALE[lang])} {t.reviewsOf} {place.name}) · <a href={place.url} target="_blank" rel="noopener noreferrer">Google Maps</a></>
              : <span className="muted">{t.noGoogle}</span>}
          </div>
        )}
      </div>
    </article>
  );
}
