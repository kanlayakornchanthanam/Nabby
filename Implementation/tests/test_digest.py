"""Run:  python tests/test_digest.py   (from the Implementation folder)"""
import os
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend import digest  # noqa: E402

now = datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc)
iso = lambda d: (now + timedelta(hours=d)).strftime("%Y-%m-%dT%H:%M:%S")
row = lambda i, title, **k: {"id": i, "title": title, "type": "event", "is_free": False, "price": None, "venue": "Hall, Surrey",
                              "url": f"https://x/{i}", "source": "604now", "category": "Music", "timezone": "America/Vancouver",
                              "date_start": iso(30), "date_end": None, "created_at": iso(-2), **k}
rows = [
    row(1, "Paid concert", price=25),
    row(2, "Free market", is_free=True, date_start=iso(48)),
    row(3, "Old listing", created_at=iso(-100), date_start=iso(500)),                 # not new, not this week
    row(4, "Free skate", is_free=True, created_at=iso(-100), date_start=iso(40)),    # free this week
    row(5, "Montreal thing", source="montreal"),
    row(6, "Already over", date_start=iso(-30), date_end=iso(-20)),
    row(7, "Opening deal", type="deal", is_free=False, date_start=iso(-5), date_end=iso(500), category="Food & Drink"),
]
new, week, deals = digest.select_items(rows, now)
assert [r["title"] for r in new] == ["Free market", "Opening deal", "Paid concert"], [r["title"] for r in new]
assert [r["title"] for r in week] == ["Free skate"]
text = digest.build_digest(new, week, "Plenty free this week.", now, deals)
assert "3 new in the last 24 h (1 free, 1 deal)" in text and "FREE THIS WEEK" in text and "Plenty free" in text
assert "Montreal" not in text and "Already over" not in text and "Free · " in text
assert "Nothing new" in digest.build_digest([], [], None, now)
assert deals == [] and "OPENINGS" not in text  # the one deal is new, so it is listed under NEW
old_deal = row(8, "Old deal", type="deal", created_at=iso(-100), date_start=iso(-200), date_end=iso(300))
_, _, d2 = digest.select_items([old_deal], now)
assert [r["title"] for r in d2] == ["Old deal"] and "OPENINGS & DEALS" in digest.build_digest([], [], None, now, d2)

# Claude overview: failure means no overview, never a crash
assert digest.claude_overview(new, week, llm=lambda p: "  Nice day.  ") == "Nice day."
assert "<events>" in (lambda box: (digest.claude_overview(new, week, llm=lambda p: box.append(p) or "x"), box[0])[1])([])
def boom(p): raise RuntimeError("api down")
assert digest.claude_overview(new, week, llm=boom) is None

# senders do nothing without settings, and send with them
for k in ("TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "SMTP_USER", "SMTP_PASSWORD"):
    os.environ.pop(k, None)
assert digest.send_telegram("hi") is False and digest.send_email("hi", "s") is False
calls = {}
class S:
    def post(self, url, json, timeout):
        calls["url"], calls["json"] = url, json
        class R:
            def raise_for_status(self): pass
        return R()
os.environ.update(TELEGRAM_BOT_TOKEN="T", TELEGRAM_CHAT_ID="42")
assert digest.send_telegram("x" * 5000, S()) is True and len(calls["json"]["text"]) == digest.TELEGRAM_MAX and calls["url"].endswith("botT/sendMessage")
class Smtp:
    sent = None
    def __init__(self, host, port, timeout): Smtp.host = (host, port)
    def __enter__(self): return self
    def __exit__(self, *a): pass
    def starttls(self): Smtp.tls = True
    def login(self, u, p): Smtp.login = (u, p)
    def send_message(self, m): Smtp.sent = m
os.environ.update(SMTP_USER="me@gmail.com", SMTP_PASSWORD="pw")
assert digest.send_email("body", "Subj", Smtp) is True and Smtp.tls and Smtp.sent["To"] == "me@gmail.com" and Smtp.host == ("smtp.gmail.com", 587)
print("ALL DIGEST TESTS PASSED")
