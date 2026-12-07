#!/usr/bin/env python3
"""Upload a finished topic video to YouTube via Data API v3, set thumbnail, and optionally schedule for 4:00 PM IST.

Usage:
  .venv/bin/python3 tools/upload_youtube.py --project projects/my-topic --at-4pm
  .venv/bin/python3 tools/upload_youtube.py --project projects/my-topic --privacy public
"""
import argparse
import datetime
import json
import os
import pathlib
import sys

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]


def find_secrets(proj: pathlib.Path, explicit: str | None) -> pathlib.Path:
    for p in filter(None, [
        pathlib.Path(explicit) if explicit else None,
        pathlib.Path(os.environ["YOUTUBE_CLIENT_SECRETS"]) if os.environ.get("YOUTUBE_CLIENT_SECRETS") else None,
        proj / "client_secret.json",
        ROOT / "client_secret.json",
    ]):
        if p.exists():
            return p
    sys.exit(f"Missing client_secret.json (place at {ROOT / 'client_secret.json'}).")


def get_service(secrets_path: pathlib.Path, token_path: pathlib.Path):
    creds = Credentials.from_authorized_user_file(str(token_path), SCOPES) if token_path.exists() else None
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(str(secrets_path), SCOPES)
            creds = flow.run_local_server(port=0, prompt="consent")
        token_path.write_text(creds.to_json())
    return build("youtube", "v3", credentials=creds)


def next_4pm_ist() -> str:
    ist = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    now = datetime.datetime.now(ist)
    target = now.replace(hour=16, minute=0, second=0, microsecond=0)
    if target <= now + datetime.timedelta(minutes=2):
        target += datetime.timedelta(days=1)
    return target.isoformat()


def next_daily_slot(yt, hour: int = 19) -> str:
    """The next 7 PM IST on a day that has no other video going public (one Short a day, same time: channel audit, Dec 2026)."""
    ist = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
    up = yt.channels().list(part="contentDetails", mine=True).execute()["items"][0]["contentDetails"]["relatedPlaylists"]["uploads"]
    ids = [i["contentDetails"]["videoId"] for i in yt.playlistItems().list(part="contentDetails", playlistId=up, maxResults=50).execute()["items"]]
    taken = set()
    for v in yt.videos().list(part="snippet,status", id=",".join(ids)).execute()["items"] if ids else []:
        st = v["status"]
        when = st.get("publishAt") if st.get("privacyStatus") == "private" else (v["snippet"]["publishedAt"] if st.get("privacyStatus") == "public" else None)
        if when:
            taken.add(datetime.datetime.fromisoformat(when.replace("Z", "+00:00")).astimezone(ist).date())
    t = datetime.datetime.now(ist).replace(hour=hour, minute=0, second=0, microsecond=0)
    if t <= datetime.datetime.now(ist) + datetime.timedelta(minutes=10):
        t += datetime.timedelta(days=1)
    while t.date() in taken:
        t += datetime.timedelta(days=1)
    return t.isoformat()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--project", required=True)
    ap.add_argument("--video", default="out/final_dual.mp4")
    ap.add_argument("--package", default="youtube_package.json")
    ap.add_argument("--secrets", default=None)
    ap.add_argument("--privacy", default="public", choices=["private", "unlisted", "public"])
    ap.add_argument("--at-4pm", action="store_true", help="schedule publishAt for next 4:00 PM IST")
    ap.add_argument("--daily-slot", action="store_true", help="schedule for the next 7:00 PM IST on a day with no other video going live (channel default)")
    ap.add_argument("--publish-at", default=None, help="RFC 3339 timestamp e.g. 2026-12-03T16:00:00+05:30")
    ap.add_argument("--thumb", default=None)
    a = ap.parse_args()

    proj = pathlib.Path(a.project).resolve()
    pkg = json.loads((proj / a.package).read_text())
    video_path = pathlib.Path(a.video) if pathlib.Path(a.video).is_absolute() else (proj / a.video)
    if not video_path.exists():
        sys.exit(f"Video file not found: {video_path}")

    secrets = find_secrets(proj, a.secrets)
    yt = get_service(secrets, ROOT / ".youtube_token.json")

    ch = yt.channels().list(part="snippet", mine=True).execute().get("items") or []
    if ch:
        s = ch[0]["snippet"]
        print(f"Authenticated channel: {s.get('title')} ({s.get('customUrl', ch[0]['id'])})")

    publish_at = next_4pm_ist() if a.at_4pm else (next_daily_slot(yt) if a.daily_slot else a.publish_at)
    status = {
        "privacyStatus": "private" if publish_at else a.privacy,
        "selfDeclaredMadeForKids": False,
        "embeddable": True,
        "license": "youtube",
    }
    if publish_at:
        status["publishAt"] = publish_at
        print(f"Scheduling publishAt: {publish_at}")

    body = {
        "snippet": {
            "title": pkg["en"]["title"],
            "description": pkg["en"]["description"],
            "tags": pkg.get("tags", []),
            "categoryId": str(pkg.get("category_id", "27")),
            "defaultLanguage": "en",
            "defaultAudioLanguage": "en",
        },
        "status": status,
    }

    import socket
    socket.setdefaulttimeout(180)
    media = MediaFileUpload(str(video_path), chunksize=2 * 1024 * 1024, resumable=True, mimetype="video/mp4")
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = None
    print(f"Uploading {video_path.name} ({video_path.stat().st_size / 1e6:.1f} MB)...")
    while resp is None:
        prog, resp = req.next_chunk(num_retries=5)
        if prog:
            print(f"  {int(prog.progress() * 100)}%", flush=True)

    vid = resp["id"]
    print(f"Uploaded! Video ID: {vid}")
    print(f"Watch URL:  https://www.youtube.com/watch?v={vid}")
    print(f"Studio Dub: https://studio.youtube.com/video/{vid}/translations")

    thumb_arg = pathlib.Path(a.thumb) if a.thumb else None
    thumb_path = (thumb_arg if thumb_arg.is_absolute() else (proj / thumb_arg)) if thumb_arg else (proj / pkg.get("thumbnail", ""))
    if thumb_path.exists():
        yt.thumbnails().set(videoId=vid, media_body=MediaFileUpload(str(thumb_path))).execute()
        print(f"Thumbnail set: {thumb_path.name}")


if __name__ == "__main__":
    main()
