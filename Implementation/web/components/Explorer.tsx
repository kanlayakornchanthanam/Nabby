"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { distanceKm } from "@/lib/geo";
import { parseUtc, sortTime } from "@/lib/time";
import type { Item } from "@/lib/types";
import EventCard from "./EventCard";

const MapView = dynamic(() => import("./MapView"), { ssr: false });

export default function Explorer({ items, nowIso }: { items: Item[]; nowIso: string }) {
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const [freeOnly, setFreeOnly] = useState(false);
  const [category, setCategory] = useState("All");
  const [maxPrice, setMaxPrice] = useState(100);
  const [count, setCount] = useState(10);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(25);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  // Asks the browser for permission. The position stays in this tab and is never sent anywhere.
  function findMe() {
    if (!("geolocation" in navigator)) return setLocError("Your browser cannot share its location.");
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocating(false); },
      (err) => {
        setLocating(false);
        setLocError(err.code === err.PERMISSION_DENIED ? "Location permission was declined. Showing all of Metro Vancouver." : "Could not get your location.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  const categories = useMemo(
    () => ["All", ...[...new Set(items.map((i) => i.category).filter((c): c is string => !!c))].sort()],
    [items],
  );

  const away = (i: Item) => (me && i.lat != null && i.lng != null ? distanceKm(me.lat, me.lng, i.lat, i.lng) : null);

  const { shown, hiddenNoLocation } = useMemo(() => {
    let hidden = 0;
    const list = items.filter((i) => {
      const last = parseUtc(i.date_end) ?? parseUtc(i.date_start);
      if (last && last < now) return false;
      if (freeOnly && !i.is_free) return false;
      if (category !== "All" && i.category !== category) return false;
      if (!i.is_free && i.price != null && i.price > maxPrice) return false;
      if (me) {
        const d = away(i);
        if (d === null) { hidden += 1; return false; }
        if (d > radius) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      if (!!a.is_free !== !!b.is_free) return a.is_free ? -1 : 1;
      if (me) return (away(a) ?? 0) - (away(b) ?? 0);
      return sortTime(parseUtc(a.date_start), now) - sortTime(parseUtc(b.date_start), now);
    });
    return { shown: list.slice(0, count), hiddenNoLocation: hidden };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, now, freeOnly, category, maxPrice, count, me, radius]);

  return (
    <>
      <div className="filters">
        <label className="check"><input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} /> Free only</label>
        <label>Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Max price ($)
          <input type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value) || 0)} />
        </label>
        <label>Events to show
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <div className="nearme">
          {me ? (
            <>
              <label>Within
                <select value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                  {[5, 10, 25, 50].map((n) => <option key={n} value={n}>{n} km</option>)}
                </select>
              </label>
              <button className="btn" onClick={() => setMe(null)}>Show everywhere</button>
            </>
          ) : (
            <button className="btn" onClick={findMe} disabled={locating}>{locating ? "Locating…" : "📍 Near me"}</button>
          )}
        </div>
      </div>
      {locError && <div className="empty err">{locError}</div>}
      {me && hiddenNoLocation > 0 && (
        <div className="meta" style={{ marginBottom: 12 }}>{hiddenNoLocation} events have no map location and are hidden while Near me is on.</div>
      )}
      <MapView items={shown} />
      {shown.length === 0 ? <div className="empty">No events match. Try loosening the filters.</div>
        : shown.map((i) => <EventCard key={i.id} item={i} now={now} distanceKm={away(i)} />)}
    </>
  );
}
