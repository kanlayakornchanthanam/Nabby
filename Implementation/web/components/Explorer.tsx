"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { dayKey, overlaps, vanKey } from "@/lib/calendar";
import { GROUPS, groupLabel, groupOf } from "@/lib/categories";
import { BC_NAME, cityOf, inMetro, isBcQuery, isMetroQuery, matchesPlace, METRO_NAME } from "@/lib/city";
import { distanceKm } from "@/lib/geo";
import { LOCALE, STRINGS, type Lang } from "@/lib/i18n";
import { DEFAULT_TZ, parseUtc, sortTime, tzOf } from "@/lib/time";
import type { Item } from "@/lib/types";
import DateRange, { type Range } from "./DateRange";
import DealsStrip from "./DealsStrip";
import { useSaved } from "@/lib/saved";
import EventCard from "./EventCard";
import NearbyPlaces from "./NearbyPlaces";
import { ChevronDown, GridIcon, ListIcon, Logo, PinIcon } from "./Icons";

const MapView = dynamic(() => import("./MapView"), { ssr: false });
const PAGE = 10;

export default function Explorer({ items: allItems, nowIso }: { items: Item[]; nowIso: string }) {
  // restaurant openings and deals come from a news feed and get their own strip
  const items = useMemo(() => allItems.filter((i) => i.type !== "deal"), [allItems]);
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const todayKey = useMemo(() => vanKey(now), [now]);

  const [freeOnly, setFreeOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const savedIds = useSaved();
  const [category, setCategory] = useState("All");
  const [maxPriceText, setMaxPriceText] = useState(""); // empty = no limit
  const [place, setPlace] = useState(BC_NAME); // all of BC, with Metro Vancouver listed first
  const [cityOpen, setCityOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const t = STRINGS[lang];

  // Remember the language; first visit follows the browser language
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("nabby-lang"); } catch {}
    const next: Lang = saved === "fr" || saved === "en" ? saved : navigator.language?.toLowerCase().startsWith("fr") ? "fr" : "en";
    setLang(next);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("nabby-lang", lang); } catch {}
  }, [lang]);
  const maxPrice = maxPriceText === "" ? Infinity : Number(maxPriceText);
  const [range, setRange] = useState<Range>({ from: null, to: null });
  const [count, setCount] = useState(PAGE);
  const [view, setView] = useState<"list" | "grid">("list");
  const [showMap, setShowMap] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(50); // about the size of Metro Vancouver
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  // Asks the browser for permission. The position stays in this tab and is never sent anywhere.
  function findMe() {
    if (!("geolocation" in navigator)) return setLocError(t.noGeo);
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocating(false); },
      (err) => {
        setLocating(false);
        setLocError(err.code === err.PERMISSION_DENIED ? t.denied : t.noPos);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  // a handful of groups instead of every raw category
  const categories = useMemo(() => {
    const hasOther = items.some((i) => groupOf(i.category) === "other");
    return ["All", ...GROUPS.map((g) => g.id), ...(hasOther ? ["other"] : [])];
  }, [items]);
  const deals = useMemo(() => {
    const placeText = place.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/montr|quebec/.test(placeText) || (category !== "All" && category !== "food")) return [];
    return allItems.filter((i) => i.type === "deal" && i.url && (parseUtc(i.date_end)?.getTime() ?? 0) >= now.getTime())
      .sort((a, b) => (parseUtc(b.date_start)?.getTime() ?? 0) - (parseUtc(a.date_start)?.getTime() ?? 0)).slice(0, 8);
  }, [allItems, place, category, now]);
  const catName = (id: string) => (id === "All" ? t.anyCategory : groupLabel(id, lang, t.other));

  const cities = useMemo(
    () => [BC_NAME, METRO_NAME, ...[...new Set(items.map((i) => cityOf(i.venue)).filter((c): c is string => !!c))].sort()],
    [items],
  );

  // Suggestions follow what is typed; a complete name shows the full list so it is easy to switch
  const suggestions = useMemo(() => {
    const q = place.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const plainName = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (!q || cities.some((c) => plainName(c) === q)) return cities.slice(0, 12);
    return cities.filter((c) => plainName(c).includes(q)).slice(0, 12);
  }, [place, cities]);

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
      if (savedOnly && !savedIds.includes(String(i.id))) return false;
      if (category !== "All" && groupOf(i.category) !== category) return false;
      if (!i.is_free && i.price != null && i.price > maxPrice) return false;
      // With Near me on, distance replaces the city filter
      if (!me && !matchesPlace(i.venue, place) && !((isMetroQuery(place) || isBcQuery(place)) && tzOf(i) === DEFAULT_TZ && !cityOf(i.venue))) return false;
      if (range.from) {
        if (!start) return false;
        const tz = tzOf(i);
        const s = dayKey(start, tz);
        const e = end ? dayKey(end, tz) : s;
        if (!overlaps(s, e, range.from, range.to ?? range.from)) return false;
      }
      if (me) {
        const d = away(i);
        if (d === null) {
          // no coordinates: still show Metro Vancouver events (at the end, without a distance)
          if (tzOf(i) === DEFAULT_TZ && (inMetro(i.venue) || !cityOf(i.venue))) return true;
          hidden += 1;
          return false;
        }
        nearestKm = nearestKm === null ? d : Math.min(nearestKm, d);
        if (d > radius) return false;
      }
      return true;
    });
    list.sort((a, b) => {
      if (!me && inMetro(a.venue) !== inMetro(b.venue)) return inMetro(a.venue) ? -1 : 1; // nearest region first
      if (!!a.is_free !== !!b.is_free) return a.is_free ? -1 : 1;
      if (me) return (away(a) ?? Infinity) - (away(b) ?? Infinity);
      return sortTime(parseUtc(a.date_start), now) - sortTime(parseUtc(b.date_start), now);
    });
    return { matches: list, hiddenNoLocation: hidden, nearest: nearestKm };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, now, freeOnly, savedOnly, savedIds, category, maxPrice, range, me, radius, place]);

  useEffect(() => setCount(PAGE), [freeOnly, savedOnly, category, maxPrice, range, me, radius, place]);
  const shown = matches.slice(0, count);

  return (
    <>
      <header className="hero">
        <div className="hero-inner">
          <nav className="topnav">
            <a className="brand" href="#top"><Logo /> Nabby</a>
            <div className="navlinks">
              <button onClick={() => { setFreeOnly(true); document.getElementById("results")?.scrollIntoView({ behavior: "smooth" }); }}>{t.freeEvents}</button>
              <button onClick={findMe}>{t.nearMe}</button>
              <a href="#about">{t.about}</a>
              <span className="langsw" role="group" aria-label="Language">
                <button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")} aria-pressed={lang === "en"}>EN</button>
                <button className={lang === "fr" ? "on" : ""} onClick={() => setLang("fr")} aria-pressed={lang === "fr"}>FR</button>
              </span>
            </div>
          </nav>
          <p className="crumb">{t.crumb}</p>
          <h1>
            <span>{t.lookingFor}</span>
            <label className="chip">
              <strong>{category === "All" ? t.any : catName(category)}</strong> <ChevronDown />
              <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
                {categories.map((c) => <option key={c} value={c}>{catName(c)}</option>)}
              </select>
            </label>
            <span>{t.eventIn}</span>
            <span className="cityfield">
              <input value={place} onChange={(e) => { setPlace(e.target.value); setCityOpen(true); }}
                onFocus={(e) => { e.target.select(); setCityOpen(true); }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") { setCityOpen(false); (e.target as HTMLInputElement).blur(); }
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const exact = suggestions.find((c) => c.toLowerCase() === place.trim().toLowerCase());
                    const pick = exact ?? (place.trim() ? suggestions[0] : undefined);
                    if (pick) setPlace(pick);
                    setCityOpen(false);
                    (e.target as HTMLInputElement).blur();
                    document.getElementById("results")?.scrollIntoView({ behavior: "smooth" });
                  }
                }} onBlur={() => setTimeout(() => setCityOpen(false), 120)}
                placeholder={t.anyCity} aria-label="City" autoComplete="off" enterKeyHint="search" />
              {place && <button type="button" onClick={() => { setPlace(""); setCityOpen(true); }} aria-label={t.clearCity}>×</button>}
              {cityOpen && suggestions.length > 0 && (
                <ul className="suggest" role="listbox">
                  {suggestions.map((c) => (
                    <li key={c}><button type="button" role="option" aria-selected={c === place} onMouseDown={(e) => e.preventDefault()}
                      onClick={() => { setPlace(c); setCityOpen(false); }}>{c}</button></li>
                  ))}
                </ul>
              )}
            </span>
          </h1>
        </div>
      </header>

      <main className="wrap" id="results">
        <div className="toolbar">
          <label className="toggle">
            <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} />
            <span>{t.freeOnly}</span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={savedOnly} onChange={(e) => setSavedOnly(e.target.checked)} />
            <span>♥ {t.savedOnly}{savedIds.length ? ` (${savedIds.length})` : ""}</span>
          </label>
          <DateRange value={range} onChange={setRange} todayKey={todayKey} lang={lang} />
          <label className="field">{t.maxPrice}
            <span className="money">
              <i>$</i>
              <input type="text" inputMode="decimal" placeholder={t.noLimit} value={maxPriceText}
                onChange={(e) => setMaxPriceText(e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1"))} />
            </span>
          </label>
          {me ? (
            <div className="field-row">
              <label className="field">{t.within}
                <select value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                  {[5, 10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} km</option>)}
                </select>
              </label>
              <button className="link-btn" onClick={() => setMe(null)}>{t.showEverywhere}</button>
            </div>
          ) : (
            <button className="ghost" onClick={findMe} disabled={locating}><PinIcon /> {locating ? t.locating : t.nearMe}</button>
          )}
          <div className="view-tools">
            <button className={`link-btn ${showMap ? "on" : ""}`} onClick={() => setShowMap((s) => !s)}>{showMap ? t.hideMap : t.viewMap}</button>
            <button className={`icon-btn ${view === "grid" ? "on" : ""}`} onClick={() => setView("grid")} aria-label={t.gridView}><GridIcon /></button>
            <button className={`icon-btn ${view === "list" ? "on" : ""}`} onClick={() => setView("list")} aria-label={t.listView}><ListIcon /></button>
          </div>
        </div>

        {locError && <div className="notice err">{locError}</div>}
        {me && hiddenNoLocation > 0 && <div className="notice">{t.hidden(hiddenNoLocation)}</div>}
        {showMap && <MapView items={shown} />}
        <DealsStrip deals={deals} lang={lang} />
        {me && <NearbyPlaces me={me} lang={lang} />}

        <p className="count">{matches.length} {matches.length === 1 ? t.event : t.events}{matches.length > shown.length ? ` · ${t.showing} ${shown.length}` : ""}</p>
        {shown.length === 0 ? (
          <div className="empty">
            {savedOnly && savedIds.length === 0 ? t.noSaved : t.noMatch}
            {me && nearest !== null && <div>{t.closest(nearest < 10 ? nearest.toFixed(1) : String(Math.round(nearest)))}</div>}
          </div>
        ) : (
          <div className={view === "grid" ? "cards grid" : "cards"}>
            {shown.map((i) => <EventCard key={i.id} item={i} now={now} distanceKm={away(i)} lang={lang} />)}
          </div>
        )}
        {matches.length > shown.length && (
          <div className="more"><button className="ghost" onClick={() => setCount((c) => c + PAGE)}>{t.showMore}</button></div>
        )}
      </main>
    </>
  );
}
