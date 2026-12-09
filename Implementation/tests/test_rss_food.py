from datetime import datetime, timezone

from backend.collectors.rss_food import parse_feed

FEED = """<rss><channel>
<item><title>{title}</title><link>https://example.com/a</link><pubDate>Tue, 09 Dec 2026 17:00:00 +0000</pubDate>
<description>{text}</description></item></channel></rss>""".encode()
NOW = datetime(2026, 12, 10, tzinfo=timezone.utc)


def run(title, text):
    xml = FEED.decode().format(title=title, text=text).encode()
    return parse_feed(xml, "vancitybuzz", "Vancity Buzz", now=NOW)


def test_vancouver_opening_is_kept():
    assert len(run("New restaurant opening in Vancouver next week", "The restaurant is opening in Gastown.")) == 1


def test_other_city_opening_is_skipped():
    assert run("Calgary's newest McDonald's restaurant is set to open next week", "Headed to Calgary's Kensington neighbourhood.") == []


def test_other_city_named_with_vancouver_is_kept():
    assert len(run("Toronto restaurant opening its first Vancouver location", "The restaurant opens next week.")) == 1
