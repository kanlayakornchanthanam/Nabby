import type { Lang } from "./i18n";

// Sources use their own words (English from 604 Now, French from Montréal), so raw categories are
// folded into a few groups shown in the chosen language.
const plain = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const GROUPS = [
  { id: "music", en: "Music & Shows", fr: "Musique et spectacles", keys: ["music", "musique", "concert", "spectacle", "show", "dj", "live", "band", "opera"] },
  { id: "arts", en: "Arts & Film", fr: "Arts et cinéma", keys: ["art", "exhib", "exposition", "theat", "danse", "dance", "film", "cinema", "projection", "museum", "musee", "galler", "culture", "comedy", "humour", "literature", "litterature"] },
  { id: "food", en: "Food & Drink", fr: "Gastronomie", keys: ["food", "drink", "beer", "biere", "wine", "vin", "culinar", "gastronom", "cuisine", "restaurant", "dining"] },
  { id: "wellness", en: "Wellness", fr: "Bien-être", keys: ["wellness", "bien-etre", "spa\\b", "yoga", "meditat", "mindful", "pilates", "health", "sante", "massage", "self-care", "sound bath", "retreat", "fitness"] },
  { id: "festivals", en: "Festivals & Markets", fr: "Festivals et marchés", keys: ["festival", "market", "marche", "fair", "foire", "fete", "parade", "defile"] },
  { id: "family", en: "Family & Kids", fr: "Famille", keys: ["family", "famille", "kid", "child", "enfant", "jeunesse", "youth", "teen"] },
  { id: "outdoors", en: "Sports & Outdoors", fr: "Sports et plein air", keys: ["sport", "outdoor", "plein air", "hike", "run", "course", "swim", "skat", "patin", "ski", "nature", "garden", "jardin"] },
  { id: "learning", en: "Learn & Community", fr: "Ateliers et communauté", keys: ["workshop", "atelier", "talk", "conference", "class", "cours", "learn", "communit", "tour", "visite", "volunteer", "benevol", "networking", "lecture"] },
] as const;

export type GroupId = (typeof GROUPS)[number]["id"] | "other";

export function groupOf(category: string | null | undefined): GroupId {
  const c = plain(category ?? "");
  if (!c) return "other";
  for (const g of GROUPS) if (g.keys.some((k) => new RegExp(`\\b${k}`).test(c))) return g.id;
  return "other";
}

export function groupLabel(id: string, lang: Lang, otherLabel: string): string {
  const g = GROUPS.find((x) => x.id === id);
  return g ? g[lang] : otherLabel;
}
