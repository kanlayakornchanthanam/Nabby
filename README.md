# Nabby
An agentic AI system that discovers, verifies, and ranks free and paid local events, deals, and freebies near the user, delivered through Telegram and a web dashboard.

## Problems
Free and discounted local offerings — pop-up events, food giveaways, deals, markets — are scattered across Reddit, forums, ticketing sites, and social media. Listings are often messy, time-sensitive, and missing key details (conditions, expiry, exact location). No single tool curates and personalizes these for a specific user in Metro Vancouver / BC.

## What it does
- Collects events and deals from multiple online sources
- Extracts structured details (price, date, location, conditions) from unstructured text
- Verifies offers are still valid by checking source pages
- Ranks items by relevance, distance, timing, and value — free items surface first, paid items are ranked by worth
- Delivers a personalized digest via Telegram, with a companion web dashboard
- Learns from user feedback (thumbs up/down) to improve future ranking
- Shows community sentiment on demand: a "Show rating" button on each event searches Reddit once, scores the posts with VADER, and caches the result

## Data sources
- 604 Now events calendar (public iCal feed; credit and link back to 604now.com)
- Reddit (via official API) for on-demand community sentiment
- RedFlagDeals Freebies forum (planned)
- Small Instagram sample via Apify (secondary/optional, due to ToS constraints)

## Tech stack
- Language	Python 3.11
- Scraping	requests, BeautifulSoup, Playwright
- APIs	Reddit (PRAW), Google Places, Anthropic
- Storage	Supabase (Postgres + pgvector)
- NLP	spaCy, sentence-transformers, scikit-learn, dateparser
- Agent	Claude API, LangGraph
- Location	Geopy / Google Geocoding API
- Delivery	python-telegram-bot, Streamlit, pydeck/Folium
- Scheduling	GitHub Actions (cron)
- Hosting	Streamlit Community Cloud, Railway/Render (optional)

### Author
Kandy Chanthanam
Post-Baccalaureate Diploma in Data Analytics, Douglas College


## Hosting the website on Vercel

The public site lives in `Implementation/web` (Next.js). Streamlit in `Implementation/frontend` is the local demo.

1. Run `002_unique_url.sql`, then (after switching your local `.env` `SUPABASE_KEY` to the **service_role** key) `003_enable_rls.sql` in the Supabase SQL editor.
2. Run the collectors locally: `python -m backend.run_collectors`.
3. On vercel.com: **Add New > Project**, import this GitHub repo, set **Root Directory** to `Implementation/web`, framework **Next.js**.
4. Under **Environment Variables**, enter (see `Implementation/web/.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `REDDIT_USER_AGENT`. Never put the service role key in a `NEXT_PUBLIC_` variable.
5. Deploy. Without Reddit keys the site still works; "Show rating" explains ratings are not set up yet.

## Finding ticket prices on official pages

The 604 Now feed has no prices. `python -m backend.price_finder --limit 10` opens each event's listing, follows the link to the official page (respecting robots.txt, one request at a time), and asks Claude to read the price. A price is saved only if the sentence Claude quotes appears word-for-word on the page and contains the number; otherwise the event stays "Price not listed". Saved prices show "From $X" with a link to the source. Needs `ANTHROPIC_API_KEY` in `.env` and migration `004_price_lookup.sql`.

## Near me and Google rating

- **Near me** asks the browser for location permission; the position stays in the visitor's browser and is never sent to or stored by Nabby.
- **Show rating** now shows Reddit sentiment and, if `GOOGLE_PLACES_API_KEY` is set on Vercel, the venue's Google Maps star rating (fetched live, never stored, per Google's terms).

## Montréal

`backend/collectors/montreal.py` reads the City of Montréal "Événements publics" open dataset (GeoJSON, daily, CC BY 4.0, credit: City of Montréal open data). It already includes coordinates and a free/paid flag. Each event stores its own time zone (`timezone` column, migration `005_timezone.sql`): Vancouver events use America/Vancouver, Montréal events use America/Toronto, and times are shown in the event's own zone. Reddit ratings read r/montreal for Montréal events. Type a city after "in" on the site to filter.

## More cities

`backend/collectors/civicplus_ical.py` reads city calendars that publish an iCal feed (Coquitlam so far, "City Calendar" only, council meetings skipped). To add another city, find its `/iCalendar.aspx` page, copy the feed URL into `CITY_FEEDS`, and add its fetch function to `run_collectors.py`. 604 Now already lists events across Metro Vancouver (Burnaby, Surrey, Richmond, Langley, North Vancouver and more). Checked and left out: City of Vancouver's events RSS (titles and dates only, mostly planning notices), Burnaby (no feed, HTML only).

## Pictures and details

- 604 Now events come with a picture and a description from the feed. The City of Montréal data has no pictures, so `python -m backend.page_details --limit 40` reads each event page's preview picture and summary (the og:image and og:description tags). It respects robots.txt, pauses between requests, and looks at each page once. Pictures are hot-linked with a link back to the organizer's page. Needs migration `006_description_page.sql`.
- Pictures from earlier years' editions are not reused: a past poster can show the wrong dates, so events without a picture show a coloured placeholder instead.

## Places near you (Google Places, live)
- After pressing **Near me**, pick a category: Yoga & Pilates, Spa & Massage, Gyms, Cafés, Restaurants, Bubble tea, Bakeries & Desserts, Bars & Pubs, Museums & Galleries, Parks & Trails. Where Google has a matching place type it is used as a filter, so results and photos match the category.
- Each place shows a photo (streamed through `/api/nearby/photo` so the API key stays on the server), rating, distance and open/closed.
- **Review mood** (button per place): reads up to 5 recent Google reviews, scores them with VADER sentiment analysis and shows Mostly positive / Mixed / Mostly negative. Only the aggregate is shown, nothing is stored.
- Cost: photos and review lookups are billed by Google per call, which is why mood is on demand. Requires **Places API (New)** enabled.

## Cards: save and share
- Each card has a share button (phone share sheet, or copies the link) and a ♥ button. Saved events are kept in this browser only (localStorage), and the **♥ Saved** filter shows just those.
- The price (or Free) badge sits on the image; in grid view the date is a column to the left of the title.

- **Review mood** also lists the top 3 things people talk about: dishes/drinks for cafés and restaurants, services and add-ons for spas, yoga and gyms. This needs `ANTHROPIC_API_KEY` on Vercel (Claude Haiku reads the 5 reviews); without it only the sentiment label shows. Reviews are summarized in our own words and not stored.
- A card shows a price badge on its image only when it is free or the price is known.

## Daily digest (Telegram and email)
After each daily refresh, `python -m backend.digest` sends a summary of what was collected in the last 24 hours: counts, new events (free first) and free events coming up this week. If `ANTHROPIC_API_KEY` is set, Claude Haiku adds a short overview written only from those items. Montréal items are left out; the digest is for BC.

Try it first without sending: `cd Implementation && python -m backend.digest --dry-run`

**Telegram:** in Telegram open **@BotFather**, send `/newbot`, copy the token. Send any message to your new bot, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and copy `chat` → `id`. Add GitHub secrets `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.

**Email (Gmail):** turn on 2-Step Verification, then Google Account → Security → **App passwords** and create one. Add GitHub secrets `SMTP_USER` (your Gmail address) and `SMTP_PASSWORD` (the app password). Optional: `DIGEST_EMAIL_TO` to send to a different address, `SMTP_HOST` / `SMTP_PORT` for another provider.

Either channel works alone. Keys stay in GitHub Secrets (or your local `.env`), never in the repo. Tests: `python tests/test_digest.py`.
