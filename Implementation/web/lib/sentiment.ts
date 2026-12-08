// Server-side "Show rating": search r/vancouver for the event (then the venue),
// score what comes back with VADER. Mirrors backend/sentiment.py.
// Only public post/comment text and a permalink are kept. Usernames are never read.
import { SentimentIntensityAnalyzer } from "vader-sentiment";
import { labelFor } from "./buzz";
import type { Buzz } from "./types";

export const DEFAULT_SUBREDDIT = "vancouver";

// Which local subreddit to read for an event's city
export function subredditFor(city: string | null): string {
  const c = (city ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (c.includes("montreal") || c.includes("laval") || c.includes("longueuil")) return "montreal";
  if (c.includes("quebec")) return "QuebecCity";
  return DEFAULT_SUBREDDIT;
}
const MAX_POSTS = 10;
const COMMENT_POSTS = 3;
const COMMENTS_PER_POST = 5;

const STOPWORDS = new Set([
  "the", "and", "with", "live", "tour", "tickets", "ticket", "presents", "show", "night", "vancouver", "feat", "for", "from", "vs",
]);

export type Doc = { text: string; url: string };
export type RedditPost = { id: string; title: string; selftext: string; permalink: string };
export type RedditComment = { body: string; permalink: string };
export type RedditApi = {
  search(query: string): Promise<RedditPost[]>;
  comments(postId: string): Promise<RedditComment[]>;
};
export type RawBuzz = Pick<Buzz, "score" | "mentions" | "snippet" | "url" | "matchedOn">;

export class RatingError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export function significantWords(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  return [...new Set(words)].filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

// A post counts only if it shares at least half of the query's key words.
export function isRelevant(text: string, query: string): boolean {
  const words = significantWords(query);
  if (words.length === 0) return true;
  const haystack = text.toLowerCase();
  const hits = words.filter((w) => haystack.includes(w)).length;
  return hits >= Math.ceil(words.length / 2);
}

export async function collectDocuments(api: RedditApi, query: string): Promise<Doc[]> {
  const docs: Doc[] = [];
  const posts: RedditPost[] = [];
  for (const post of (await api.search(query)).slice(0, MAX_POSTS)) {
    const text = `${post.title}. ${post.selftext ?? ""}`.slice(0, 600);
    if (!isRelevant(text, query)) continue;
    posts.push(post);
    docs.push({ text, url: `https://www.reddit.com${post.permalink}` });
  }
  // Comments carry most of the opinion; read them only for the top few posts (best effort)
  const commentSets = await Promise.all(
    posts.slice(0, COMMENT_POSTS).map((p) => api.comments(p.id).catch(() => [] as RedditComment[])),
  );
  for (const comments of commentSets) {
    for (const c of comments.slice(0, COMMENTS_PER_POST)) {
      const body = (c.body ?? "").trim();
      if (body && body !== "[deleted]" && body !== "[removed]") {
        docs.push({ text: body.slice(0, 400), url: `https://www.reddit.com${c.permalink}` });
      }
    }
  }
  return docs;
}

export function analyze(docs: Doc[]): Omit<RawBuzz, "matchedOn"> {
  if (docs.length === 0) return { score: null, mentions: 0, snippet: null, url: null };
  const scored = docs.map((d) => ({ s: SentimentIntensityAnalyzer.polarity_scores(d.text).compound, d }));
  const avg = scored.reduce((sum, x) => sum + x.s, 0) / scored.length;

  // Representative quote: a readable line that leans the same way as the average
  const direction = avg >= 0 ? 1 : -1;
  const readable = scored.filter((x) => x.d.text.length >= 20 && x.d.text.length <= 300);
  const pool = readable.length ? readable : scored;
  const pick = pool.reduce((best, x) => (x.s * direction > best.s * direction ? x : best));
  let snippet = pick.d.text.replace(/\s+/g, " ").trim();
  if (snippet.length > 200) snippet = `${snippet.slice(0, 197).trimEnd()}...`;
  return { score: Math.round(avg * 1000) / 1000, mentions: docs.length, snippet, url: pick.d.url };
}

export async function fetchBuzz(api: RedditApi, title: string, venue: string | null): Promise<RawBuzz> {
  const queries: Array<["event" | "venue", string]> = [["event", title]];
  if (venue && venue.trim().toLowerCase() !== title.trim().toLowerCase()) queries.push(["venue", venue]);
  for (const [matchedOn, query] of queries) {
    const docs = await collectDocuments(api, query.slice(0, 80));
    if (docs.length) return { ...analyze(docs), matchedOn };
  }
  return { ...analyze([]), matchedOn: null };
}

export function withLabel(raw: RawBuzz, checkedAt: Date): Buzz {
  return { ...raw, label: labelFor(raw.score, raw.mentions), checkedAt: checkedAt.toISOString(), cached: false };
}

// ---- Real Reddit client (app-only OAuth, read-only) ----
let tokenCache: { value: string; expires: number } | null = null;

function userAgent() {
  return process.env.REDDIT_USER_AGENT || "Nabby/0.1 (Douglas College student project)";
}

async function redditToken(): Promise<string> {
  const id = process.env.REDDIT_CLIENT_ID;
  const secret = process.env.REDDIT_CLIENT_SECRET;
  if (!id || !secret) throw new RatingError("Ratings are not set up on the server yet (missing Reddit keys).", 503);
  if (tokenCache && tokenCache.expires > Date.now() + 30_000) return tokenCache.value;

  const res = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": userAgent(),
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) throw new RatingError("Reddit did not accept the server's keys.", 502);
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new RatingError("Reddit did not return a token.", 502);
  tokenCache = { value: data.access_token, expires: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return data.access_token;
}

async function redditGet(path: string, params: Record<string, string>): Promise<unknown> {
  const token = await redditToken();
  const url = `https://oauth.reddit.com${path}?${new URLSearchParams({ ...params, raw_json: "1" })}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, "User-Agent": userAgent() }, cache: "no-store" });
  if (!res.ok) throw new RatingError("Reddit is not answering right now.", 502);
  return res.json();
}

type Listing<T> = { data?: { children?: Array<{ data: T }> } };

export function realRedditApi(subreddit: string = DEFAULT_SUBREDDIT): RedditApi {
  return {
    async search(query) {
      const json = (await redditGet(`/r/${subreddit}/search`, {
        q: query, restrict_sr: "1", sort: "relevance", t: "year", limit: String(MAX_POSTS),
      })) as Listing<RedditPost>;
      return (json.data?.children ?? []).map((c) => c.data);
    },
    async comments(postId) {
      const json = (await redditGet(`/comments/${postId}`, {
        limit: String(COMMENTS_PER_POST), depth: "1", sort: "top",
      })) as Array<Listing<RedditComment>>;
      return (json[1]?.data?.children ?? []).map((c) => c.data);
    },
  };
}
