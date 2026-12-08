export type Lang = "en" | "fr";
export const LOCALE: Record<Lang, string> = { en: "en-CA", fr: "fr-CA" };

const en = {
  freeEvents: "Free events", nearMe: "Near me", about: "About",
  crumb: "British Columbia · Montréal · Metro Vancouver and free events first",
  lookingFor: "Looking for a", any: "All", anyCategory: "All categories", other: "Other", eventIn: "event in",
  anyCity: "any city", clearCity: "Clear city", freeOnly: "Free only", maxPrice: "Max price", noLimit: "No limit",
  within: "Within", showEverywhere: "Show everywhere", locating: "Locating…",
  hideMap: "Hide map", viewMap: "View in map", gridView: "Grid view", listView: "List view",
  event: "event", events: "events", showing: "showing", showMore: "Show 10 more",
  noMatch: "No events match. Try other dates or loosen the filters.",
  closest: (km: string) => `The closest match to you is ${km} km away. Try a larger distance or “Show everywhere”.`,
  hidden: (n: number) => `${n} events have no map location and are hidden while Near me is on.`,
  noGeo: "Your browser cannot share its location.", denied: "Location permission was declined. Showing events everywhere.",
  noPos: "Could not get your location.", metro: "Metro Vancouver",
  anyDate: "Any date", today: "Today", pickEnd: "pick an end date", chooseDates: "Choose dates", clearDates: "Clear dates",
  prevMonth: "Previous month", nextMonth: "Next month", dow: ["S", "M", "T", "W", "T", "F", "S"],
  free: "Free", from: "From ", priceNA: "Price not listed", source: "source", tba: "Location to be announced", in: "in ",
  until: "Until", away: "km away", showRating: "⭐ Show rating", checking: "Checking…",
  reddit: "Reddit", mention: "mention", mentions: "mentions", onReddit: "on Reddit", google: "Google", reviewsOf: "reviews of",
  noGoogle: "No Google rating found for this venue.", dateTba: "Date TBA", nowThrough: "Now through",
  origIn: (l: string) => `Original text in ${l === "fr" ? "French" : "English"}`,
  dealsTitle: "New openings & deals", posted: "posted",
  nearbyTitle: "Wellness, cafés and food near you", kinds: { wellness: "Wellness", cafe: "Cafés", restaurant: "Restaurants" },
  nothingNearby: "Nothing found close by.", openNow: "Open now", closedNow: "Closed now", googleMaps: "Places from Google Maps, shown live and not saved.",
  aboutTitle: "About Nabby", explore: "Explore", upcoming: "Upcoming events", top: "Back to top",
  dataFrom: "Where the data comes from", credits: "Credits",
};
type Dict = typeof en;

const fr: Dict = {
  freeEvents: "Événements gratuits", nearMe: "Près de moi", about: "À propos",
  crumb: "Colombie-Britannique · Montréal · Grand Vancouver et gratuit d’abord",
  lookingFor: "Je cherche des", any: "Tous", anyCategory: "Toutes catégories", other: "Autres", eventIn: "événement à",
  anyCity: "toute ville", clearCity: "Effacer la ville", freeOnly: "Gratuit seulement", maxPrice: "Prix max", noLimit: "Sans limite",
  within: "Dans un rayon de", showEverywhere: "Tout afficher", locating: "Localisation…",
  hideMap: "Masquer la carte", viewMap: "Voir la carte", gridView: "Vue grille", listView: "Vue liste",
  event: "événement", events: "événements", showing: "affichés", showMore: "Afficher 10 de plus",
  noMatch: "Aucun événement ne correspond. Essayez d’autres dates ou allégez les filtres.",
  closest: (km: string) => `Le plus proche est à ${km} km. Essayez un rayon plus grand ou « Tout afficher ».`,
  hidden: (n: number) => `${n} événements n’ont pas de position sur la carte et sont masqués avec « Près de moi ».`,
  noGeo: "Votre navigateur ne peut pas partager sa position.", denied: "Localisation refusée. Affichage de tous les événements.",
  noPos: "Impossible d’obtenir votre position.", metro: "Grand Vancouver",
  anyDate: "Toutes les dates", today: "Aujourd’hui", pickEnd: "choisir une date de fin", chooseDates: "Choisir les dates", clearDates: "Effacer les dates",
  prevMonth: "Mois précédent", nextMonth: "Mois suivant", dow: ["D", "L", "M", "M", "J", "V", "S"],
  free: "Gratuit", from: "À partir de ", priceNA: "Prix non indiqué", source: "source", tba: "Lieu à confirmer", in: "à ",
  until: "Jusqu’au", away: "km", showRating: "⭐ Voir la note", checking: "Vérification…",
  reddit: "Reddit", mention: "mention", mentions: "mentions", onReddit: "sur Reddit", google: "Google", reviewsOf: "avis pour",
  noGoogle: "Aucune note Google trouvée pour ce lieu.", dateTba: "Date à confirmer", nowThrough: "Jusqu’au",
  origIn: (l: string) => `Texte original en ${l === "fr" ? "français" : "anglais"}`,
  dealsTitle: "Nouveautés et offres", posted: "publié le",
  nearbyTitle: "Bien-être, cafés et restos près de vous", kinds: { wellness: "Bien-être", cafe: "Cafés", restaurant: "Restaurants" },
  nothingNearby: "Rien trouvé à proximité.", openNow: "Ouvert", closedNow: "Fermé", googleMaps: "Lieux de Google Maps, affichés en direct et non conservés.",
  aboutTitle: "À propos de Nabby", explore: "Explorer", upcoming: "Événements à venir", top: "Haut de page",
  dataFrom: "Sources des données", credits: "Crédits",
};

export const STRINGS: Record<Lang, Dict> = { en, fr };
export type T = Dict;
