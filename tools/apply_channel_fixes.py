#!/usr/bin/env python3
"""Apply the channel audit's fixes (review/channel_audit/changes.json) to YouTube, saving every old value first.

  .venv/bin/python tools/apply_channel_fixes.py [--dry] [--delete A13HXwrII1A]

Does: channel description/keywords/trailer/language (+ banner from channel/branding/banner_2560x1440.jpg),
video titles/tags/language, unlisting of off-lane videos, a question comment on each in-lane Short, and deletes only
the ids passed with --delete (the user confirmed each). The before-state goes to review/channel_audit/before.json.
Needs the edit scope: run tools/youtube_reauth.py once first.
"""
import argparse
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import upload_youtube as u  # noqa: E402
from googleapiclient.http import MediaFileUpload  # noqa: E402

AUD = ROOT / "review" / "channel_audit"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true")
    ap.add_argument("--delete", nargs="*", default=[])
    a = ap.parse_args()
    ch = json.loads((AUD / "changes.json").read_text(encoding="utf-8"))
    yt = u.get_service(ROOT / "client_secret.json", ROOT / ".youtube_token.json")
    log = []

    # ---- before-state
    me = yt.channels().list(part="brandingSettings,snippet", mine=True).execute()["items"][0]
    ids = list(ch["videos"]) + list(ch["unlist"]) + list(ch["comments"]) + a.delete
    vids = {}
    for i in range(0, len(ids), 50):
        for v in yt.videos().list(part="snippet,status", id=",".join(dict.fromkeys(ids[i:i + 50]))).execute()["items"]:
            vids[v["id"]] = v
    before = AUD / "before.json"
    if not before.exists():
        before.write_text(json.dumps({"channel": me, "videos": vids}, indent=1, ensure_ascii=False), encoding="utf-8")

    # ---- channel
    c = ch["channel"]
    bs = me["brandingSettings"]
    bs.setdefault("channel", {}).update({"description": c["description"], "keywords": c["keywords"],
                                         "unsubscribedTrailer": c["trailer"], "defaultLanguage": c["defaultLanguage"],
                                         "country": c["country"]})
    banner = ROOT / "channel" / "branding" / "banner_2560x1440.jpg"
    if not a.dry:
        if banner.exists():
            url = yt.channelBanners().insert(media_body=MediaFileUpload(str(banner), mimetype="image/jpeg")).execute()["url"]
            bs.setdefault("image", {})["bannerExternalUrl"] = url
            log.append("banner uploaded")
        yt.channels().update(part="brandingSettings", body={"id": me["id"], "brandingSettings": bs}).execute()
    log.append("channel description, keywords, trailer, language set")

    # ---- video metadata
    for vid, chg in ch["videos"].items():
        v = vids[vid]
        sn = {k: v["snippet"][k] for k in ("title", "description", "categoryId", "tags", "defaultLanguage", "defaultAudioLanguage") if k in v["snippet"]}
        sn["title"] = chg["title"]
        if "tags" in chg:
            sn["tags"] = chg["tags"]
        sn["defaultLanguage"] = chg["lang"]
        sn["defaultAudioLanguage"] = chg["lang"]
        if not a.dry:
            yt.videos().update(part="snippet", body={"id": vid, "snippet": sn}).execute()
        log.append(f"title  {vid}: {v['snippet']['title'][:50]!r} -> {chg['title']!r}")

    # ---- unlist
    for vid, why in ch["unlist"].items():
        st = {k: vids[vid]["status"][k] for k in ("embeddable", "license", "publicStatsViewable", "selfDeclaredMadeForKids") if k in vids[vid]["status"]}
        st["privacyStatus"] = "unlisted"
        if not a.dry:
            yt.videos().update(part="status", body={"id": vid, "status": st}).execute()
        log.append(f"unlisted {vid}: {why}")

    # ---- comments (pin them in Studio: the API can't pin)
    for vid, text in ch["comments"].items():
        if not a.dry:
            yt.commentThreads().insert(part="snippet", body={"snippet": {"videoId": vid, "topLevelComment": {"snippet": {"textOriginal": text}}}}).execute()
        log.append(f"comment {vid}: {text}")

    # ---- deletes (only ids the user confirmed)
    for vid in a.delete:
        if vid not in ch.get("delete_needs_ok", {}):
            sys.exit(f"{vid} is not listed in delete_needs_ok: refusing")
        if not a.dry:
            yt.videos().delete(id=vid).execute()
        log.append(f"deleted {vid}: {ch['delete_needs_ok'][vid]}")

    (AUD / ("applied_dry.log" if a.dry else "applied.log")).write_text("\n".join(log) + "\n", encoding="utf-8")
    print("\n".join(log))


if __name__ == "__main__":
    main()
