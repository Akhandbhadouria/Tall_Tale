#!/usr/bin/env python3
"""Re-authorise the channel's saved YouTube login with edit + Analytics access (one browser approval).

  .venv/bin/python tools/youtube_reauth.py

Scopes: upload, read, manage (titles, privacy, comments, branding) and YouTube Analytics (read-only).
Writes .youtube_token.json (gitignored); the old token is kept as .youtube_token_upload_only.json.
"""
import pathlib
from google_auth_oauthlib.flow import InstalledAppFlow

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
    "https://www.googleapis.com/auth/youtube.force-ssl",
    "https://www.googleapis.com/auth/yt-analytics.readonly",
]
flow = InstalledAppFlow.from_client_secrets_file(str(ROOT / "client_secret.json"), SCOPES)
creds = flow.run_local_server(port=0, prompt="consent", open_browser=True)
(ROOT / ".youtube_token.json").write_text(creds.to_json())
print("AUTH OK:", creds.scopes)
