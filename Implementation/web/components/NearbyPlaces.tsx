"use client";
import { useState } from "react";
import { STRINGS, type Lang } from "@/lib/i18n";
import { KIND_KEYS, type Kind, type Nearby } from "@/lib/nearby";
import { focusFor, type Mood } from "@/lib/placemood";

// Live Google Places results around the visitor; only asked for when a button is pressed.
export default function NearbyPlaces({ me, lang }: { me: { lat: number; lng: number }; lang: Lang }) {
  const t = STRINGS[lang];
  const [kind, setKind] = useState<Kind | null>(null);
  const [places, setPlaces] = useState<Nearby[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [moods, setMoods] = useState<Record<string, Mood | "loading" | "error">>({});

  async function loadMood(id: string, k: Kind | null) {
    setMoods((m) => ({ ...m, [id]: "loading" }));
    try {
      const res = await fetch("/api/nearby/mood", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, kind: k }) });
      if (!res.ok) throw new Error();
      const mood = (await res.json()) as Mood;
      setMoods((m) => ({ ...m, [id]: mood }));
    } catch {
      setMoods((m) => ({ ...m, [id]: "error" }));
    }
  }

  async function load(k: Kind) {
    setKind(k);
    setLoading(true);
    setError(null);
    setPlaces(null);
    setMoods({});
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
            <li key={p.url} className="place">
              {p.photo ? <img className="pphoto" src={`/api/nearby/photo?name=${encodeURIComponent(p.photo)}`} alt={p.name} loading="lazy" /> : <div className="pphoto none" aria-hidden="true" />}
              <div className="pbody">
                <a href={p.url} target="_blank" rel="noopener noreferrer"><strong>{p.name}</strong></a>
                <span className="meta">
                  {p.rating != null && <>★ {p.rating.toFixed(1)}{p.count ? ` (${p.count.toLocaleString("en-CA")})` : ""}</>}
                  {p.km != null && <> · {p.km < 10 ? p.km.toFixed(1) : Math.round(p.km)} km</>}
                  {p.openNow != null && <> · {p.openNow ? t.openNow : t.closedNow}</>}
                </span>
                {p.address && <small>{p.address}</small>}
                {p.id && (() => {
                  const m = moods[p.id];
                  if (!m) return <button className="moodbtn" onClick={() => loadMood(p.id!, kind)}>{t.showMood}</button>;
                  if (m === "loading") return <small>{t.checking}</small>;
                  if (m === "error") return <small>Google did not answer right now.</small>;
                  return (
                    <small className={`mood ${m.mood}`}>
                      <strong>{t.moodTitle}: {t.moods[m.mood]}</strong>
                      {m.found && ` (${m.score!.toFixed(2)}) · ${t.moodBasis(m.reviews)}`}
                      {m.highlights?.length > 0 && kind && (
                        <span className="hl">
                          <em>{t.highlightsTitle[focusFor(kind)]}</em>
                          <ol>{m.highlights.map((h) => <li key={h}>{h}</li>)}</ol>
                        </span>
                      )}
                    </small>
                  );
                })()}
              </div>
            </li>
          ))}
        </ul>
      )}
      {places && <p className="attrib">{t.googleMaps}</p>}
    </section>
  );
}
