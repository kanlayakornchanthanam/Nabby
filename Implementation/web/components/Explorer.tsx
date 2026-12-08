"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { dayKey, overlaps, vanKey } from "@/lib/calendar";
import { cityOf, matchesPlace } from "@/lib/city";
import { distanceKm } from "@/lib/geo";
import { parseUtc, sortTime, tzOf } from "@/lib/time";
import type { Item } from "@/lib/types";
import DateRange, { type Range } from "./DateRange";
import EventCard from "./EventCard";
import { ChevronDown, GridIcon, ListIcon, Logo, PinIcon } from "./Icons";

const MapView = dynamic(() => import("./MapView"), { ssr: false });
const PAGE = 10;

export default function Explorer({ items, nowIso }: { items: Item[]; nowIso: string }) {
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const todayKey = useMemo(() => vanKey(now), [now]);

  const [freeOnly, setFreeOnly] = useState(false);
  const [category, setCategory] = useState("All");
  const [maxPriceText, setMaxPriceText] = useState(""); // empty = no limit
  const [place, setPlace] = useState("Vancouver");
  const maxPrice = maxPriceText === "" ? Infinity : Number(maxPriceText);
  const [range, setRange] = useState<Range>({ from: null, to: null });
  const [count, setCount] = useState(PAGE);
  const [view, setView] = useState<"list" | "grid">("list");
  const [showMap, setShowMap] = useState(false);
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
        setLocError(err.code === err.PERMISSION_DENIED ? "Location permission was declined. Showing events everywhere." : "Could not get your location.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  const categories = useMemo(
    () => ["All", ...[...new Set(items.map((i) => i.category).filter((c): c is string => !!c))].sort()],
    [items],
  );

  const cities = useMemo(
    () => [...new Set(items.map((i) => cityOf(i.venue)).filter((c): c is string => !!c))].sort(),
    [items],
  );

  const away = (i: Item) => (me && i.lat != null && i.lng != null ? distanceKm(me.lat, me.lng, i.lat, i.lng) : null);

  const { matches, hiddenNoLocation, nearest } = useMemo(() => {
    let hidden = 0;
    let nearestKm = null as number | null;
    const list = items.filter((i) => {
      const start = parseUtc(i.date_start);
      const end = parseUtc(i.date_end);
      const last = end ?? start;
      if (last && last < now) return false;
      if (freeOnly && !i.is_free) return false;
      if (category !== "All" && i.category !== category) return false;
      if (!i.is_free && i.price != null && i.price > maxPrice) return false;
      if (!matchesPlace(i.venue, place)) return false;
      if (range.from) {
        if (!start) return false;
        const tz = tzOf(i);
        const s = dayKey(start, tz);
        const e = end ? dayKey(end, tz) : s;
        if (!overlaps(s, e, range.from, range.to ?? range.from)) return false;
      }
      if (me) {
        const d = away(i);
        if (d === null) { hidden += 1; return false; }
        nearestKm = nearestKm === null ? d : Math.min(nearestKm, d);
        if (d > radius) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      if (!!a.is_free !== !!b.is_free) return a.is_free ? -1 : 1;
      if (me) return (away(a) ?? 0) - (away(b) ?? 0);
      return sortTime(parseUtc(a.date_start), now) - sortTime(parseUtc(b.date_start), now);
    });
    return { matches: list, hiddenNoLocation: hidden, nearest: nearestKm };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, now, freeOnly, category, maxPrice, range, me, radius, place]);

  useEffect(() => setCount(PAGE), [freeOnly, category, maxPrice, range, me, radius, place]);
  const shown = matches.slice(0, count);

  return (
    <>
      <header className="hero">
        <div className="hero-inner">
          <nav className="topnav">
            <a className="brand" href="#top"><Logo /> Nabby</a>
            <div className="navlinks">
              <button onClick={() => { setFreeOnly(true); document.getElementById("results")?.scrollIntoView({ behavior: "smooth" }); }}>Free events</button>
              <button onClick={findMe}>Near me</button>
              <a href="#about">About</a>
            </div>
          </nav>
          <p className="crumb">Vancouver · Montréal · free events first</p>
          <h1>
            <span>Looking for a</span>
            <label className="chip">
              <strong>{category === "All" ? "Any" : category}</strong> <ChevronDown />
              <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
                {categories.map((c) => <option key={c} value={c}>{c === "All" ? "Any category" : c}</option>)}
              </select>
            </label>
            <span>event in</span>
            <span className="cityfield">
              <input list="cities" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="any city" aria-label="City" autoComplete="off" enterKeyHint="search" />
              <datalist id="cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
              {place && <button type="button" onClick={() => setPlace("")} aria-label="Clear city">×</button>}
            </span>
          </h1>
        </div>
      </header>

      <main className="wrap" id="results">
        <div className="toolbar">
          <label className="toggle">
            <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} />
            <span>Free only</span>
          </label>
          <DateRange value={range} onChange={setRange} todayKey={todayKey} />
          <label className="field">Max price
            <span className="money">
              <i>$</i>
              <input type="text" inputMode="decimal" placeholder="No limit" value={maxPriceText}
                onChange={(e) => setMaxPriceText(e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1"))} />
            </span>
          </label>
          {me ? (
            <div className="field-row">
              <label className="field">Within
                <select value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                  {[5, 10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} km</option>)}
                </select>
              </label>
              <button className="link-btn" onClick={() => setMe(null)}>Show everywhere</button>
            </div>
          ) : (
            <button className="ghost" onClick={findMe} disabled={locating}><PinIcon /> {locating ? "Locating…" : "Near me"}</button>
          )}
          <div className="view-tools">
            <button className={`link-btn ${showMap ? "on" : ""}`} onClick={() => setShowMap((s) => !s)}>{showMap ? "Hide map" : "View in map"}</button>
            <button className={`icon-btn ${view === "grid" ? "on" : ""}`} onClick={() => setView("grid")} aria-label="Grid view"><GridIcon /></button>
            <button className={`icon-btn ${view === "list" ? "on" : ""}`} onClick={() => setView("list")} aria-label="List view"><ListIcon /></button>
          </div>
        </div>

        {locError && <div className="notice err">{locError}</div>}
        {me && hiddenNoLocation > 0 && <div className="notice">{hiddenNoLocation} events have no map location and are hidden while Near me is on.</div>}
        {showMap && <MapView items={shown} />}

        <p className="count">{matches.length} {matches.length === 1 ? "event" : "events"}{matches.length > shown.length ? ` · showing ${shown.length}` : ""}</p>
        {shown.length === 0 ? (
          <div className="empty">
            No events match. Try other dates or loosen the filters.
            {me && nearest !== null && <div>The closest match to you is {nearest < 10 ? nearest.toFixed(1) : Math.round(nearest)} km away. Try a larger distance or “Show everywhere”.</div>}
          </div>
        ) : (
          <div className={view === "grid" ? "cards grid" : "cards"}>
            {shown.map((i) => <EventCard key={i.id} item={i} now={now} distanceKm={away(i)} />)}
          </div>
        )}
        {matches.length > shown.length && (
          <div className="more"><button className="ghost" onClick={() => setCount((c) => c + PAGE)}>Show 10 more</button></div>
        )}
      </main>
    </>
  );
}
