#!/usr/bin/env python3
"""Environment analysis: measure the reference images so the code-built world matches them.

    .venv/bin/python world3d-pipeline/tools/analyze_refs.py projects/<slug>

References are NEVER used as backgrounds. This tool reads <proj>/references/*.png|jpg and writes
<proj>/references/analysis.json + analysis_palette.png with, per image and combined:

  palette        8 dominant colours (median-cut) with their share of the frame
  bands          mean colour of sky / horizon / midground / foreground thirds (vertical gradient)
  horizon        estimated horizon row (strongest vertical luminance edge), as a fraction of height
  key            luminance mean / contrast, warm-cool balance (R-B), saturation
  light_dir      left/right brightness asymmetry of the upper half -> which side the sun is on
  suggest        starting values for the engine: fog colour, sky turbidity hint, sun side, grass/dirt/stone tints

A free-text "notes" block in the existing analysis.json (geometry, materials, placement decisions taken
from the references by eye) is preserved across re-runs.
"""
import colorsys, json, pathlib, sys
from PIL import Image, ImageDraw


def hexc(c): return "#%02x%02x%02x" % tuple(int(v) for v in c[:3])


def lum(c): return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def mean(px):
    n = max(1, len(px)); return tuple(sum(p[i] for p in px) / n for i in range(3))


def analyze(path):
    im = Image.open(path).convert("RGB"); im.thumbnail((256, 256)); w, h = im.size
    px = list(im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata())
    q = im.quantize(colors=8, method=Image.Quantize.MEDIANCUT); pal = q.getpalette()[:24]
    counts = sorted(q.getcolors(), reverse=True)
    palette = [{"hex": hexc(pal[i * 3:i * 3 + 3]), "share": round(n / len(px), 3)} for n, i in counts]
    rows = [mean(px[y * w:(y + 1) * w]) for y in range(h)]
    lrows = [lum(r) for r in rows]
    edge = max(range(int(h * 0.15), int(h * 0.85)), key=lambda y: abs(sum(lrows[max(0, y - 4):y]) - sum(lrows[y:y + 4])))
    third = lambda a, b: mean([p for y in range(int(a * h), int(b * h)) for p in px[y * w:(y + 1) * w]])
    bands = {"sky": hexc(third(0, 0.25)), "horizon": hexc(third(0.3, 0.45)), "midground": hexc(third(0.45, 0.7)), "foreground": hexc(third(0.7, 1.0))}
    L = [lum(p) for p in px]; mu = sum(L) / len(L); sd = (sum((l - mu) ** 2 for l in L) / len(L)) ** 0.5
    sat = sum(colorsys.rgb_to_hsv(*(v / 255 for v in p))[1] for p in px) / len(px)
    warm = sum(p[0] - p[2] for p in px) / len(px)
    top = [px[y * w + x] for y in range(h // 2) for x in range(w)]
    left = sum(lum(p) for i, p in enumerate(top) if i % w < w // 2); right = sum(lum(p) for i, p in enumerate(top) if i % w >= w // 2)
    return {"file": path.name, "palette": palette, "bands": bands, "horizon": round(edge / h, 3),
            "key": {"lum_mean": round(mu, 1), "contrast": round(sd, 1), "saturation": round(sat, 3), "warm_minus_cool": round(warm, 1)},
            "light_dir": "left" if left > right * 1.03 else "right" if right > left * 1.03 else "frontal"}


def main():
    proj = pathlib.Path(sys.argv[1]).resolve(); ref = proj / "references"
    imgs = sorted([p for p in ref.glob("*") if p.suffix.lower() in (".png", ".jpg", ".jpeg") and not p.stem.startswith("analysis")])
    if not imgs: raise SystemExit(f"no reference images in {ref}")
    per = [analyze(p) for p in imgs]
    prev = ref / "analysis.json"
    notes = json.loads(prev.read_text()).get("notes", {}) if prev.exists() else {}
    hexrgb = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
    sky = mean([hexrgb(r["bands"]["horizon"]) for r in per]); fg = mean([hexrgb(r["bands"]["foreground"]) for r in per])
    sides = [r["light_dir"] for r in per]
    suggest = {"fog_color": hexc(tuple(0.6 * s + 0.4 * 215 for s in sky)), "sun_side": max(set(sides), key=sides.count),
               "foreground_tint": hexc(fg), "horizon_fraction": round(sum(r["horizon"] for r in per) / len(per), 3),
               "exposure_hint": round(1.0 + (128 - sum(r["key"]["lum_mean"] for r in per) / len(per)) / 400, 3)}
    out = {"references": per, "suggest": suggest, "notes": notes}
    prev.write_text(json.dumps(out, indent=1))
    sw = Image.new("RGB", (8 * 60, 60 * len(per)), "white"); d = ImageDraw.Draw(sw)
    for r, a in enumerate(per):
        for i, c in enumerate(a["palette"]): d.rectangle([i * 60, r * 60, i * 60 + 59, r * 60 + 59], fill=c["hex"])
    sw.save(ref / "analysis_palette.png")
    print(f"ANALYSIS: {len(per)} references -> {prev}"); print(json.dumps(suggest, indent=1))


if __name__ == "__main__":
    main()
