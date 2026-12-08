"use client";
import { useState } from "react";
import { STRINGS, type Lang } from "@/lib/i18n";
import type { Kind, Nearby } from "@/lib/nearby";

const KIND_KEYS: Kind[] = ["wellness", "cafe", "restaurant"];

// Live Google Places results around the visitor; only asked for when a button is pressed.
export default function NearbyPlaces({ me, lang }: { me: { lat: number; lng: number }; lang: Lang }) {
  const t = STRINGS[lang];
  const [kind, setKind] = useState<Kind | null>(null);
  const [places, setPlaces] = useState<Nearby[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load(k: Kind) {
    setKind(k);
    setLoading(true);
    setError(null);
    setPlaces(null);
    try {
      const res = await fetch("/api/nearby", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: k, lat: me.lat, lng: me.lng }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed.");
      setPlaces(data.places as Nearby[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    }
    setLoading(false);
  }

  return (
    <section className="nearby" aria-label={t.nearbyTitle}>
      <h2>{t.nearbyTitle}</h2>
      <div className="chips">
        {KIND_KEYS.map((k) => (
          <button key={k} className={`chipbtn ${kind === k ? "on" : ""}`} onClick={() => load(k)} disabled={loading}>{t.kinds[k]}</button>
        ))}
      </div>
      {loading && <p className="muted">{t.checking}</p>}
      {error && <div className="notice err">{error}</div>}
      {places && places.length === 0 && <p className="muted">{t.nothingNearby}</p>}
      {places && places.length > 0 && (
        <ul className="nearlist">
          {places.map((p) => (
            <li key={p.url}>
              <a href={p.url} target="_blank" rel="noopener noreferrer"><strong>{p.name}</strong></a>
              <span className="meta">
                {p.rating != null && <>★ {p.rating.toFixed(1)}{p.count ? ` (${p.count.toLocaleString("en-CA")})` : ""}</>}
                {p.km != null && <> · {p.km < 10 ? p.km.toFixed(1) : Math.round(p.km)} km</>}
                {p.openNow != null && <> · {p.openNow ? t.openNow : t.closedNow}</>}
              </span>
              {p.address && <small>{p.address}</small>}
            </li>
          ))}
        </ul>
      )}
      {places && <p className="attrib">{t.googleMaps}</p>}
    </section>
  );
}
