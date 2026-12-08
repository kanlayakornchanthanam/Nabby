"""On-demand Reddit sentiment for one event (the "Show rating" button).

Flow: user clicks the button -> search r/vancouver for the event (then the venue
as a fallback) -> score the matching posts and top comments with VADER ->
cache the result on the items row so the next click costs no Reddit calls.

Only public post/comment text and a permalink are kept. Usernames are never read.

Quick test without the dashboard:
    python -m backend.sentiment "Event title" "Venue name"
"""
import math
import os
import re
import sys
from datetime import datetime, timedelta, timezone

import praw
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

SUBREDDITS = "vancouver"
CACHE_DAYS = 3
MAX_POSTS = 10
COMMENT_POSTS = 3
COMMENTS_PER_POST = 5

# Words too common in event titles to prove a post is about this event
STOPWORDS = {
    "the", "and", "with", "live", "tour", "tickets", "ticket", "presents",
    "show", "night", "vancouver", "feat", "for", "from", "vs",
}

_analyzer = SentimentIntensityAnalyzer()


def get_reddit_client():
    try:
        return praw.Reddit(
            client_id=os.environ["REDDIT_CLIENT_ID"],
            client_secret=os.environ["REDDIT_CLIENT_SECRET"],
            user_agent=os.environ.get("REDDIT_USER_AGENT", "Nabby/0.1 (student project)"),
        )
    except KeyError as missing:
        raise RuntimeError(f"Missing Reddit credential: {missing}") from None


def significant_words(text):
    words = re.findall(r"[a-z0-9']+", text.lower())
    return [w for w in dict.fromkeys(words) if len(w) >= 3 and w not in STOPWORDS]


def is_relevant(text, query):
    """A post counts only if it shares at least half of the query's key words."""
    words = significant_words(query)
    if not words:
        return True
    haystack = text.lower()
    hits = sum(1 for w in words if w in haystack)
    return hits >= math.ceil(len(words) / 2)


def collect_documents(reddit, query):
    docs, posts = [], []
    results = reddit.subreddit(SUBREDDITS).search(
        query, sort="relevance", time_filter="year", limit=MAX_POSTS
    )
    for post in results:
        text = f"{post.title}. {post.selftext or ''}"[:600]
        if not is_relevant(text, query):
            continue
        posts.append(post)
        docs.append({"text": text, "url": f"https://www.reddit.com{post.permalink}"})

    # Comments carry most of the opinion; read them only for the top few posts
    for post in posts[:COMMENT_POSTS]:
        try:
            post.comments.replace_more(limit=0)
            for comment in list(post.comments)[:COMMENTS_PER_POST]:
                body = (getattr(comment, "body", "") or "").strip()
                if body and body not in ("[deleted]", "[removed]"):
                    docs.append({
                        "text": body[:400],
                        "url": f"https://www.reddit.com{comment.permalink}",
                    })
        except Exception:
            continue  # comments are best-effort; the posts alone still give a score
    return docs


def analyze(docs):
    if not docs:
        return {"score": None, "mentions": 0, "snippet": None, "url": None}
    scored = [(_analyzer.polarity_scores(d["text"])["compound"], d) for d in docs]
    avg = sum(s for s, _ in scored) / len(scored)

    # Representative quote: a readable line that leans the same way as the average
    direction = 1 if avg >= 0 else -1
    readable = [(s, d) for s, d in scored if 20 <= len(d["text"]) <= 300] or scored
    _, pick = max(readable, key=lambda sd: sd[0] * direction)
    snippet = pick["text"].replace("\n", " ").strip()
    if len(snippet) > 200:
        snippet = snippet[:197].rstrip() + "..."
    return {
        "score": round(avg, 3),
        "mentions": len(docs),
        "snippet": snippet,
        "url": pick["url"],
    }


def label_for(score, mentions):
    if not mentions or score is None:
        return "No Reddit chatter yet"
    if score >= 0.2:
        return "Positive buzz"
    if score <= -0.2:
        return "Negative buzz"
    return "Mixed buzz"


def fetch_buzz(title, venue=None, reddit=None):
    """Search Reddit for the event, then the venue, and score what comes back."""
    reddit = reddit or get_reddit_client()
    queries = [("event", title)]
    if venue and venue.strip().lower() != title.strip().lower():
        queries.append(("venue", venue))

    for matched_on, query in queries:
        docs = collect_documents(reddit, query[:80])
        if docs:
            result = analyze(docs)
            result["matched_on"] = matched_on
            return result
    result = analyze([])
    result["matched_on"] = None
    return result


def _parse_ts(value):
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def cached_buzz(item, max_age_days=CACHE_DAYS):
    """Return the stored result if it is fresh enough, otherwise None."""
    checked = _parse_ts(item.get("buzz_checked_at"))
    if checked is None:
        return None
    if datetime.now(timezone.utc) - checked > timedelta(days=max_age_days):
        return None
    mentions = item.get("buzz_mentions") or 0
    score = item.get("buzz_score")
    return {
        "score": score,
        "mentions": mentions,
        "snippet": item.get("buzz_snippet"),
        "url": item.get("buzz_url"),
        "matched_on": item.get("buzz_matched_on"),
        "label": label_for(score, mentions),
        "checked_at": checked,
        "cached": True,
    }


def get_or_fetch_buzz(client, item, reddit=None):
    """Serve the cached rating, or make one Reddit lookup and cache it."""
    cached = cached_buzz(item)
    if cached:
        return cached

    result = fetch_buzz(item["title"], item.get("venue"), reddit)
    checked_at = datetime.now(timezone.utc)
    client.table("items").update({
        "buzz_score": result["score"],
        "buzz_mentions": result["mentions"],
        "buzz_snippet": result["snippet"],
        "buzz_url": result["url"],
        "buzz_matched_on": result["matched_on"],
        "buzz_checked_at": checked_at.isoformat(),
    }).eq("id", item["id"]).execute()

    result["label"] = label_for(result["score"], result["mentions"])
    result["checked_at"] = checked_at
    result["cached"] = False
    return result


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit('Usage: python -m backend.sentiment "Event title" ["Venue name"]')
    out = fetch_buzz(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    print(label_for(out["score"], out["mentions"]), out)
