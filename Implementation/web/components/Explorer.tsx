"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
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

  const categories = useMemo(
    () => ["All", ...[...new Set(items.map((i) => i.category).filter((c): c is string => !!c))].sort()],
    [items],
  );

  const shown = useMemo(() => {
    const list = items.filter((i) => {
      const last = parseUtc(i.date_end) ?? parseUtc(i.date_start);
      if (last && last < now) return false;
      if (freeOnly && !i.is_free) return false;
      if (category !== "All" && i.category !== category) return false;
      if (!i.is_free && i.price != null && i.price > maxPrice) return false;
      return true;
    });
    list.sort((a, b) => {
      if (!!a.is_free !== !!b.is_free) return a.is_free ? -1 : 1;
      return sortTime(parseUtc(a.date_start), now) - sortTime(parseUtc(b.date_start), now);
    });
    return list.slice(0, count);
  }, [items, now, freeOnly, category, maxPrice, count]);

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
      </div>
      <MapView items={shown} />
      {shown.length === 0 ? <div className="empty">No events match. Try loosening the filters.</div>
        : shown.map((i) => <EventCard key={i.id} item={i} now={now} />)}
    </>
  );
}
