
## Language, Metro Vancouver and map fixes
- EN / FR switch in the top bar (remembers your choice; first visit follows the browser language).
- The default city is "Metro Vancouver" (Vancouver, North Vancouver, Burnaby, Richmond, Surrey, Coquitlam and neighbours). Type another city, or clear it for everywhere.
- Near me ignores the city box, starts at 50 km, and still lists Metro Vancouver events that have no map point.
- The geocoder now accepts a result only if it is in the city named in the address, so a venue in North Vancouver cannot land in Coquitlam. To fix points saved earlier, run in Supabase:
  `update items set lat = null, lng = null where source in ('604now','coquitlam');` then `python -m backend.run_collectors`.

## Daily refresh (GitHub Actions)
`.github/workflows/refresh-events.yml` runs every morning (about 6 am Vancouver) and by hand from the Actions tab. In the GitHub repo go to Settings → Secrets and variables → Actions → New repository secret and add:
- `SUPABASE_URL` — the project URL
- `SUPABASE_KEY` — the Supabase **Secret** key (sb_secret_…)
- `ANTHROPIC_API_KEY` — optional; only needed for the ticket-price lookup (skipped when missing)

## New openings and deals
`backend/collectors/rss_food.py` reads the public feeds of Vancouver Foodster and Vancity Buzz and keeps recent posts about restaurant/cafe openings and food deals (headline, short excerpt, picture, link back; listed for 30 days, stored as type `deal`). They appear in the "New openings & deals" strip above the events. `python -m backend.run_collectors` fetches them with the other sources. Daily Hive, Vancouver Is Awesome, Scout Magazine and Vancouver Magazine were checked and are blocked (403) or not updated, so they are not used.

## Wellness, cafés and food near you
After pressing Near me, a panel offers Wellness / Cafés / Restaurants buttons. Pressing one asks Google Places (live, never saved) for places around the visitor and lists name, rating, distance, open-now and a Google Maps link. It needs `GOOGLE_PLACES_API_KEY` in Vercel (Project → Settings → Environment Variables, then Redeploy). Only the rounded position (about 1 km) is sent, and only when a button is pressed.
