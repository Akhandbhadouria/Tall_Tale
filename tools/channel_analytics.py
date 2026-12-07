#!/usr/bin/env python3
"""Pull the channel's YouTube Analytics (retention, engaged vs swiped views, traffic sources, countries) per video.

  .venv/bin/python tools/channel_analytics.py [--days 28]

Writes review/channel_audit/analytics.json and prints a table. Needs the yt-analytics.readonly scope
(tools/youtube_reauth.py) and the "YouTube Analytics API" enabled in the Google Cloud project of client_secret.json.
"""
import argparse
import datetime
import json
import pathlib

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "review" / "channel_audit" / "analytics.json"

QUERIES = {
    "per_video": dict(metrics="views,engagedViews,averageViewPercentage,averageViewDuration,likes,subscribersGained",
                      dimensions="video", sort="-views", maxResults=50),
    "traffic": dict(metrics="views", dimensions="insightTrafficSourceType", sort="-views"),
    "country": dict(metrics="views", dimensions="country", sort="-views", maxResults=10),
    "content_type": dict(metrics="views,engagedViews,averageViewPercentage", dimensions="creatorContentType"),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=28)
    a = ap.parse_args()
    creds = Credentials.from_authorized_user_file(str(ROOT / ".youtube_token.json"))
    ya = build("youtubeAnalytics", "v2", credentials=creds)
    yt = build("youtube", "v3", credentials=creds)
    end = datetime.date.today()
    q = dict(ids="channel==MINE", startDate=str(end - datetime.timedelta(days=a.days)), endDate=str(end))
    out = {k: ya.reports().query(**q, **kw).execute() for k, kw in QUERIES.items()}
    rows = out["per_video"].get("rows", [])
    titles = {}
    ids = [r[0] for r in rows]
    for i in range(0, len(ids), 50):
        for v in yt.videos().list(part="snippet", id=",".join(ids[i:i + 50])).execute()["items"]:
            titles[v["id"]] = v["snippet"]["title"]
    out["titles"] = titles
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"{'views':>6} {'stayed%':>7} {'avg%':>6} {'avg s':>6} {'subs':>4}  title")
    for vid, views, engaged, avgpct, avgdur, likes, subs in rows:
        stayed = 100 * engaged / views if views else 0
        print(f"{views:>6} {stayed:>6.0f}% {avgpct:>5.0f}% {avgdur:>6} {subs:>4}  {titles.get(vid, vid)[:55]}")
    print("\ntraffic:", [(r[0], r[1]) for r in out["traffic"].get("rows", [])])
    print("country:", [(r[0], r[1]) for r in out["country"].get("rows", [])])
    print(f"\nsaved {OUT.relative_to(ROOT)}  (stayed% = engaged views / views: YouTube's 'viewed vs swiped away')")


if __name__ == "__main__":
    main()
