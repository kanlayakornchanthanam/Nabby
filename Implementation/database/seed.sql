insert into items (title, type, category, is_free, price, conditions, date_start, lat, lng, source, url)
values
('Richmond Night Market', 'event', 'market', false, 8, null, now() + interval '3 days', 49.1666, -123.1336, 'eventbrite', 'https://example.com/1'),
('Free coffee opening day - Blenz', 'deal', 'food', true, 0, 'first 100 customers', now() + interval '1 day', 49.2827, -123.1207, 'reddit', 'https://example.com/2'),
('40% off 60-min massage', 'deal', 'wellness', false, 32, 'Groupon, ends Sunday', now() + interval '4 days', 49.2260, -122.9950, 'redflagdeals', 'https://example.com/3'),
('Vancouver Data Meetup', 'event', 'tech', true, 0, null, now() + interval '2 days', 49.2827, -123.1207, 'meetup', 'https://example.com/4'),
('Free yoga in the park', 'event', 'wellness', true, 0, 'bring your own mat', now() + interval '5 days', 49.2488, -123.1225, 'reddit', 'https://example.com/5');
