"use client";
// Saved events live only in this browser (localStorage); nothing is sent to a server.
import { useSyncExternalStore } from "react";

const KEY = "nabby-saved";
const listeners = new Set<() => void>();
let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(v) ? v.map(String) : [];
  } catch {
    cache = [];
  }
  return cache;
}

export function toggleSaved(id: string) {
  const cur = read();
  cache = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* private mode: stays saved until the page is closed */
  }
  listeners.forEach((l) => l());
}

const EMPTY: string[] = [];
export function useSaved(): string[] {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    read,
    () => EMPTY,
  );
}
