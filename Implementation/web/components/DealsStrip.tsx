import { LOCALE, STRINGS, type Lang } from "@/lib/i18n";
import type { Item } from "@/lib/types";

// New restaurant openings and food deals taken from a publisher's feed: headline, short excerpt and a link back.
export default function DealsStrip({ deals, lang }: { deals: Item[]; lang: Lang }) {
  const t = STRINGS[lang];
  if (deals.length === 0) return null;
  const day = new Intl.DateTimeFormat(LOCALE[lang], { month: "short", day: "numeric", timeZone: "America/Vancouver" });
  return (
    <section className="deals" aria-label={t.dealsTitle}>
      <h2>{t.dealsTitle}</h2>
      <div className="deal-row">
        {deals.map((d) => (
          <a key={d.id} className="deal" href={d.url ?? "#"} target="_blank" rel="noopener noreferrer">
            {d.image_url
              ? <img src={d.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />
              : <div className="noimg" aria-hidden><span>🍴</span></div>}
            <div className="deal-body">
              <strong>{d.title}</strong>
              {d.description && <p>{d.description}</p>}
              <small>{d.conditions ?? ""}{d.date_start ? ` · ${t.posted} ${day.format(new Date(`${d.date_start}Z`))}` : ""}</small>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
