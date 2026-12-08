export type Lang = "en" | "fr";
export const LOCALE: Record<Lang, string> = { en: "en-CA", fr: "fr-CA" };

const en = {
  freeEvents: "Free events", nearMe: "Near me", about: "About",
  crumb: "British Columbia · Montréal · Metro Vancouver and free events first",
  lookingFor: "Looking for a", any: "All", anyCategory: "All categories", other: "Other", eventIn: "event in",
  anyCity: "any city", clearCity: "Clear city", freeOnly: "Free only", savedOnly: "Saved", save: "Save event", unsave: "Remove from saved", share: "Share", copied: "Link copied", noSaved: "You have not saved any events yet. Tap the heart on an event.", maxPrice: "Max price", noLimit: "No limit",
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
  nearbyTitle: "Places near you", kinds: { yoga: "Yoga & Pilates", spa: "Spa & Massage", gym: "Gyms", cafe: "Cafés", restaurant: "Restaurants", bubbletea: "Bubble tea", bakery: "Bakeries & Desserts", bar: "Bars & Pubs", museum: "Museums & Galleries", park: "Parks & Trails" },
  showMood: "💬 Review mood", moodTitle: "Review mood", moods: { positive: "Mostly positive", mixed: "Mixed", negative: "Mostly negative", none: "No review text to read" },
  moodBasis: (n: number) => `from ${n} recent Google review${n === 1 ? "" : "s"}, scored with sentiment analysis`,
  nothingNearby: "Nothing found close by.", openNow: "Open now", closedNow: "Closed now", googleMaps: "Places from Google Maps, shown live and not saved.",
  aboutTitle: "About Nabby", explore: "Explore", upcoming: "Upcoming events", top: "Back to top",
  dataFrom: "Where the data comes from", credits: "Credits",
};
type Dict = typeof en;

const fr: Dict = {
  freeEvents: "Événements gratuits", nearMe: "Près de moi", about: "À propos",
  crumb: "Colombie-Britannique · Montréal · Grand Vancouver et gratuit d’abord",
  lookingFor: "Je cherche des", any: "Tous", anyCategory: "Toutes catégories", other: "Autres", eventIn: "événement à",
  anyCity: "toute ville", clearCity: "Effacer la ville", freeOnly: "Gratuit seulement", savedOnly: "Favoris", save: "Enregistrer l’événement", unsave: "Retirer des favoris", share: "Partager", copied: "Lien copié", noSaved: "Aucun événement enregistré. Touchez le cœur sur un événement.", maxPrice: "Prix max", noLimit: "Sans limite",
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
  nearbyTitle: "Lieux près de vous", kinds: { yoga: "Yoga et pilates", spa: "Spa et massage", gym: "Gyms", cafe: "Cafés", restaurant: "Restaurants", bubbletea: "Thé aux perles", bakery: "Boulangeries et desserts", bar: "Bars et pubs", museum: "Musées et galeries", park: "Parcs et sentiers" },
  showMood: "💬 Ambiance des avis", moodTitle: "Ambiance des avis", moods: { positive: "Surtout positifs", mixed: "Mitigés", negative: "Surtout négatifs", none: "Aucun avis écrit à lire" },
  moodBasis: (n: number) => `d’après ${n} avis Google récent${n === 1 ? "" : "s"}, analysés par analyse de sentiment`,
  nothingNearby: "Rien trouvé à proximité.", openNow: "Ouvert", closedNow: "Fermé", googleMaps: "Lieux de Google Maps, affichés en direct et non conservés.",
  aboutTitle: "À propos de Nabby", explore: "Explorer", upcoming: "Événements à venir", top: "Haut de page",
  dataFrom: "Sources des données", credits: "Crédits",
};

export const STRINGS: Record<Lang, Dict> = { en, fr };
export type T = Dict;
