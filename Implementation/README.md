
## Language, Metro Vancouver and map fixes
- EN / FR switch in the top bar (remembers your choice; first visit follows the browser language).
- The default city is "Metro Vancouver" (Vancouver, North Vancouver, Burnaby, Richmond, Surrey, Coquitlam and neighbours). Type another city, or clear it for everywhere.
- Near me ignores the city box, starts at 50 km, and still lists Metro Vancouver events that have no map point.
- The geocoder now accepts a result only if it is in the city named in the address, so a venue in North Vancouver cannot land in Coquitlam. To fix points saved earlier, run in Supabase:
  `update items set lat = null, lng = null where source in ('604now','coquitlam');` then `python -m backend.run_collectors`.
