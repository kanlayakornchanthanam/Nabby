"""Which events to look at first when a run can only handle a few.

Nabby's main audience is in Metro Vancouver, so Vancouver-area events go first and Montréal
fills any room that is left. Within each group, the soonest events come first.
"""
OTHER_CITY_SOURCES = ("montreal",)


def pick_rows(build_query, limit):
    """build_query() must return a fresh, already-filtered query; rows come back in priority order."""
    rows = []
    local = build_query()
    for source in OTHER_CITY_SOURCES:
        local = local.neq("source", source)
    rows += local.order("date_start").limit(limit).execute().data or []
    for source in OTHER_CITY_SOURCES:
        if len(rows) >= limit:
            break
        rows += build_query().eq("source", source).order("date_start").limit(limit - len(rows)).execute().data or []
    return rows
