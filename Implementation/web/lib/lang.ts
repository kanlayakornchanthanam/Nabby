import type { Lang } from "./i18n";

// Descriptions come straight from each source (Montréal writes French, 604 Now English).
// A quick stop-word count tells which one a text is, so the card can label it.
const FR = new Set("le la les des du de un une et est pour avec dans sur au aux qui que ce cette ces vous nous votre notre sont par ou ne pas plus l d qu en à".split(" "));
const EN = new Set("the and of to for with in on is are you your this that at by from our we will be as it an or not".split(" "));

export function detectLang(text: string): Lang {
  const words = text.toLowerCase().match(/[a-zàâçéèêëîïôûùüÿœ]+/g) ?? [];
  let fr = 0, en = 0;
  for (const w of words) { if (FR.has(w)) fr += 1; if (EN.has(w)) en += 1; }
  return fr > en ? "fr" : "en";
}
