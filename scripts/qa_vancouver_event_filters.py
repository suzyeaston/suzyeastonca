#!/usr/bin/env python3
"""Read-only HTTP smoke test for the deployed event guide; no analytics or writes."""
import argparse
import concurrent.futures
import datetime as dt
import html
import json
import re
import urllib.parse
import urllib.request


def fetch(base, params):
    url = base + '?' + urllib.parse.urlencode({**params, 'yve_debug': '1'})
    req = urllib.request.Request(url, headers={'User-Agent': 'Vancouver Events filter QA'})
    with urllib.request.urlopen(req, timeout=45) as response:
        page = response.read().decode('utf-8')
    match = re.search(r'<pre id="yve-filter-trace"[^>]*>(.*?)</pre>', page, re.S)
    if not match:
        raise ValueError('missing diagnostic trace')
    return page, json.loads(html.unescape(match[1]))


def verify(base, name, query):
    page, trace = fetch(base, query)
    ctx = trace['context']
    rows = trace['rows']
    shown = [r for r in rows if r['id'] in trace['displayed_ids']]
    matched = [r for r in rows if r['reason'] == 'match']
    assert sum(trace['reason_counts'].values()) == trace['evaluated'], 'reason accounting'
    assert trace['displayed'] == len(shown), 'displayed IDs'
    assert trace['rows_omitted'] or len(matched) == trace['matched'], 'match accounting'
    assert all(r['reason'] == 'match' for r in shown), 'excluded result displayed'
    if 'yve_mood' in query:
        mood, when = query['yve_mood'], query['yve_when']
        assert (ctx['mode'], ctx['mood'], ctx['when']) == ('guide', mood, when), 'guide parameters'
        assert not re.search(r'<details id="(?:new-years-eve|cinema|events|filters)"', page), 'unrelated drawer'
        now = dt.datetime.fromisoformat(trace['evaluated_at_local'])
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        if when == 'tonight':
            start, end = today.replace(hour=17), today + dt.timedelta(days=1)
        elif when == 'today':
            start, end = today, today + dt.timedelta(days=1)
        elif when == 'tomorrow':
            start, end = today + dt.timedelta(days=1), today + dt.timedelta(days=2)
        elif when == 'weekend':
            start = today + dt.timedelta(days=5 - today.weekday())
            end = start + dt.timedelta(days=2)
        else:
            start, end = today, today + dt.timedelta(days=7)
        start = max(now, start)
        assert dt.datetime.fromisoformat(ctx['from_inclusive_local']) == start, 'window start'
        assert dt.datetime.fromisoformat(ctx['until_exclusive_local']) == end, 'window end'
        for row in matched:
            topics = set(row['topics'])
            assert start <= dt.datetime.fromisoformat(row['start_local']) < end, 'out of window'
            assert row['neighbourhood'] not in {'unknown', 'online', 'other'}, 'nonlocal result'
            assert not ctx['wanted_topics'] or topics.intersection(ctx['wanted_topics']), 'wrong mood facet'
            if mood == 'hockey':
                assert 'sports:hockey' in topics and 'sports' in row['tracks'], 'not hockey'
            if mood not in ('hockey', 'wildcard'):
                assert 'sports' not in row['tracks'], 'sports leaked into unrelated mood'
            if mood == 'weird' and 'culture:comedy' in topics:
                assert topics.intersection({'culture:experimental','culture:music-tech','culture:immersive','culture:electronic'}), 'ordinary comedy in weird'
            if mood == 'quiet':
                assert topics.intersection({'culture:classical','culture:acoustic','culture:jazz','culture:poetry'}), 'not a quiet activity'
            if mood == 'noise' and 'culture:comedy' in topics:
                assert topics.intersection({'culture:punk','culture:metal','culture:indie','culture:rock','culture:music','culture:hiphop','culture:electronic','culture:jazz','culture:acoustic','culture:classical'}), 'comedy-only open mic in music'
        assert trace['displayed'] <= 3, 'too many featured cards'
        assert len({r['title'].casefold() for r in shown}) == len(shown), 'duplicate featured title'
        assert ctx['remaining_matching_starts'] + trace['displayed'] == trace['matched'], 'inaccessible matches'
        # Compare actual server-rendered event data attributes, not just trace metadata.
        ids = [json.loads(html.unescape(v))['id'] for v in re.findall(r'data-yve-event="([^"]+)"', page)]
        assert len(ids) == len(set(ids)) == trace['matched'], 'missing/duplicate rendered matches'
        assert trace['rows_omitted'] or set(ids) == {r['id'] for r in matched}, 'rendered IDs differ from matches'
    else:
        assert ctx['mode'] == 'calendar' and 'id="suzy-guide"' not in page, 'calendar/guide contamination'
        for row in matched:
            if 'yve_day' in query:
                assert row['start_local'][:10] == query['yve_day'], 'specific date mismatch'
            if 'yve_hood' in query:
                assert row['neighbourhood'] == query['yve_hood'], 'neighbourhood mismatch'
            if 'yve_topic' in query:
                assert query['yve_topic'] in row['topics'], 'topic mismatch'
            if 'yve_track' in query:
                assert query['yve_track'] in row['tracks'], 'scene mismatch'
            if 'yve_year' in query:
                assert row['start_local'][:7] == query['yve_year'] + '-' + query['yve_month'].zfill(2), 'archive month mismatch'
        if name == 'calendar-empty':
            assert trace['matched'] == 0, 'no-match query broadened'
    return trace['matched'], trace['displayed']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', default='https://suzyeaston.ca/vancouver-events/')
    args = parser.parse_args()
    _, baseline = fetch(args.base_url, {'yve_mood': 'wildcard', 'yve_when': 'today'})
    now = dt.datetime.fromisoformat(baseline['evaluated_at_local'])
    day = (now.date() + dt.timedelta(days=5)).isoformat()
    previous_month = now.date().replace(day=1) - dt.timedelta(days=1)
    cases = [(m + '/' + w, {'yve_mood': m, 'yve_when': w})
             for m in ('wildcard', 'noise', 'nerd', 'weird', 'film', 'laugh', 'quiet', 'hockey')
             for w in ('tonight', 'today', 'tomorrow', 'weekend', 'week')]
    cases += [
        ('calendar-date', {'yve_browse': '1', 'yve_day': day, 'yve_period': '7'}),
        ('calendar-tech', {'yve_track': 'tech', 'yve_period': '7'}),
        ('calendar-sports', {'yve_track': 'sports'}),
        ('calendar-canucks', {'yve_topic': 'sports:canucks'}),
        ('calendar-goldeneyes', {'yve_topic': 'sports:goldeneyes'}),
        ('calendar-gastown', {'yve_hood': 'gastown', 'yve_period': '7'}),
        ('calendar-punk', {'yve_topic': 'culture:punk', 'yve_period': '7'}),
        ('calendar-rio', {'yve_topic': 'culture:film', 'yve_q': 'Rio Theatre', 'yve_period': '7'}),
        ('calendar-empty', {'yve_q': 'zzzz-no-event-zzzz'}),
        ('calendar-page2', {'yve_browse': '1', 'yve_page': '2'}),
        ('calendar-archive', {'yve_view': 'archive', 'yve_year': str(previous_month.year), 'yve_month': str(previous_month.month)}),
        ('calendar-grassroots', {'yve_focus': 'grassroots', 'yve_period': '7'}),
    ]
    failures = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        work = {pool.submit(verify, args.base_url, name, query): name for name, query in cases}
        for future in concurrent.futures.as_completed(work):
            try:
                matches, displayed = future.result()
                print(f"PASS {work[future]}: {matches} matches, {displayed} featured/page")
            except Exception as exc:
                failures += 1
                print(f"FAIL {work[future]}: {exc}")
    print(f'{len(cases) - failures}/{len(cases)} checks passed')
    return bool(failures)


if __name__ == '__main__':
    raise SystemExit(main())
