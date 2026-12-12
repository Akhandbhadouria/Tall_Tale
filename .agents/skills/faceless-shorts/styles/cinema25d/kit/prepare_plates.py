#!/usr/bin/env python3
"""Prepare clean 9:16 painted background plates for a Cinema 2.5D project.

Takes raw AI-generated background images, center-crops/resizes them to 1080x1920,
optionally inpaints corner AI watermarks, writes assets/plate_1.jpg..plate_N.jpg,
and outputs a visual verification strip at review/plates_check.jpg.

Usage:
  .venv/bin/python prepare_plates.py raw_1.png raw_2.png ... [--no-watermark-clean]
"""
import argparse
import pathlib
import sys
from PIL import Image, ImageOps

TW, TH = 1080, 1920


def clean_watermark(img: Image.Image) -> Image.Image:
    try:
        import cv2
        import numpy as np
    except ImportError:
        return img
    bgr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    h, w = bgr.shape[:2]
    m = np.zeros((h, w), np.uint8)
    m[int(h * 0.93):int(h * 0.985), int(w * 0.89):int(w * 0.975)] = 255
    cleaned = cv2.inpaint(bgr, m, 9, cv2.INPAINT_TELEA)
    return Image.fromarray(cv2.cvtColor(cleaned, cv2.COLOR_BGR2RGB))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("inputs", nargs="+", help="Input background image paths in plate order (plate_1..plate_N)")
    ap.add_argument("--out-dir", default="assets", help="Output folder for plate_N.jpg")
    ap.add_argument("--no-watermark-clean", action="store_true", help="Skip bottom-right watermark inpaint")
    a = ap.parse_args()

    out_dir = pathlib.Path(a.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    review_dir = pathlib.Path("review")
    review_dir.mkdir(parents=True, exist_ok=True)

    thumbs = []
    for idx, src in enumerate(a.inputs, 1):
        im = Image.open(src).convert("RGB")
        im = ImageOps.fit(im, (TW, TH), method=Image.LANCZOS)
        if not a.no_watermark_clean:
            im = clean_watermark(im)
        dest = out_dir / f"plate_{idx}.jpg"
        im.save(dest, quality=94)
        thumbs.append(im.resize((270, 480), Image.LANCZOS))
        print(f"Saved {dest} ({TW}x{TH})")

    if thumbs:
        strip = Image.new("RGB", (270 * len(thumbs), 480), (15, 15, 18))
        for i, th in enumerate(thumbs):
            strip.paste(th, (i * 270, 0))
        check_path = review_dir / "plates_check.jpg"
        strip.save(check_path, quality=90)
        print(f"Saved {check_path}")


if __name__ == "__main__":
    main()
