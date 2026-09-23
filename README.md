# Nabby
An agentic AI system that discovers, verifies, and ranks free and paid local events, deals, and freebies near the user, delivered through Telegram and a web dashboard.

## Problems
Free and discounted local offerings — pop-up events, food giveaways, deals, markets — are scattered across Reddit, forums, Eventbrite, Meetup, and social media. Listings are often messy, time-sensitive, and missing key details (conditions, expiry, exact location). No single tool curates and personalizes these for a specific user in Metro Vancouver / BC.

## What it does
- Collects events and deals from multiple online sources
- Extracts structured details (price, date, location, conditions) from unstructured text
- Verifies offers are still valid by checking source pages
- Ranks items by relevance, distance, timing, and value — free items surface first, paid items are ranked by worth
- Delivers a personalized digest via Telegram, with a companion web dashboard
- Learns from user feedback (thumbs up/down) to improve future ranking

## Data sources
- RedFlagDeals Freebies forum
- Reddit (via official API)
- Eventbrite API
- Meetup API
- Small Instagram sample via Apify (secondary/optional, due to ToS constraints)

## Tech stack
- Language	Python 3.11
- Scraping	requests, BeautifulSoup, Playwright
- APIs	Reddit (PRAW), Eventbrite, Meetup, Apify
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
