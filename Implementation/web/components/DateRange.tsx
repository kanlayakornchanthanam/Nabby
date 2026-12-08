"use client";
import { useState } from "react";
import { keyLabel, monthGrid, monthLabel } from "@/lib/calendar";
import { CalendarIcon, ChevronLeft, ChevronRight } from "./Icons";

export type Range = { from: string | null; to: string | null };
const DOW = ["S", "M", "T", "W", "T", "F", "S"];

export default function DateRange({ value, onChange, todayKey }: { value: Range; onChange: (r: Range) => void; todayKey: string }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(() => Number(todayKey.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(todayKey.slice(5, 7)) - 1);

  function step(delta: number) {
    const d = new Date(Date.UTC(year, month + delta, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth());
  }

  function pick(key: string) {
    const { from, to } = value;
    if (!from || to) return onChange({ from: key, to: null });
    if (key < from) return onChange({ from: key, to: null });
    onChange({ from, to: key });
    setOpen(false);
  }

  function today() {
    setYear(Number(todayKey.slice(0, 4)));
    setMonth(Number(todayKey.slice(5, 7)) - 1);
    onChange({ from: todayKey, to: todayKey });
    setOpen(false);
  }

  const text = !value.from
    ? "Any date"
    : value.to === value.from
      ? (value.from === todayKey ? "Today" : keyLabel(value.from))
      : `${keyLabel(value.from)}  –  ${value.to ? keyLabel(value.to) : "pick an end date"}`;

  return (
    <div className="daterange">
      <button type="button" className="dr-input" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <CalendarIcon /> <span>{text}</span>
      </button>
      {value.from && (
        <button type="button" className="dr-clear" onClick={() => onChange({ from: null, to: null })} aria-label="Clear dates">×</button>
      )}
      {open && (
        <>
          <div className="dr-backdrop" onClick={() => setOpen(false)} />
          <div className="dr-pop" role="dialog" aria-label="Choose dates">
            <div className="dr-head">
              <button type="button" onClick={() => step(-1)} aria-label="Previous month"><ChevronLeft /></button>
              <span>{monthLabel(year, month)}</span>
              <button type="button" onClick={() => step(1)} aria-label="Next month"><ChevronRight /></button>
            </div>
            <div className="dr-grid dr-dow">{DOW.map((d, i) => <span key={i}>{d}</span>)}</div>
            <div className="dr-grid">
              {monthGrid(year, month).map((c) => {
                const end = value.to ?? value.from;
                const inRange = value.from && end && c.key >= value.from && c.key <= end;
                const cls = ["dr-cell", c.inMonth ? "" : "out", inRange ? "in" : "", c.key === value.from ? "start" : "", c.key === end && value.from ? "end" : "", c.key === todayKey ? "today" : ""].join(" ");
                return <button type="button" key={c.key} className={cls} onClick={() => pick(c.key)}>{c.day}</button>;
              })}
            </div>
            <div className="dr-foot">
              <button type="button" onClick={today}>Today</button>
              <button type="button" onClick={() => { onChange({ from: null, to: null }); setOpen(false); }}>Any date</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
