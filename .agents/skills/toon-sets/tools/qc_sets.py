"""Background quality check for Toon Film sets: measures what the reference frames were measured on, and fails a
frame that falls outside the reference band. Characters are part of the picture but cover a small share; the checks
are about the set (lighting range, detail spread, depth, repetition, blur).

  .venv/bin/python .agents/skills/toon-sets/tools/qc_sets.py <png|jpg|webp|folder> [...] [--crop x0,y0,x1,y1] [--json out.json]
  .venv/bin/python .agents/skills/toon-sets/tools/qc_sets.py projects/<slug>/out/stills --kind ext

Render stills without captions first (kit: node scripts/stills.mjs <frames> --id <Film> --nocaps --out out/stills).
--crop takes a box in source pixels (used for the reference screenshots: the video sat inside a YouTube page).
--kind ext|int|space picks the depth check (exteriors must show aerial perspective; interiors and space don't).

Every frame is resized to 540x960 and the caption band (62-78 % of the height) and the top 6 % (player UI on the
references) are left out, so a render and a YouTube screenshot read on the same scale. Needs numpy, pillow, scipy.
Targets: reference/targets.json (measured on the 18 reference frames by this same script, --calibrate).
"""
from __future__ import annotations

import json
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
TARGETS = HERE.parent / 'reference' / 'targets.json'
W, H = 540, 960
EXTS = {'.png', '.jpg', '.jpeg', '.webp'}


def load(p: pathlib.Path, crop=None) -> np.ndarray:
    im = Image.open(p).convert('RGB')
    if crop:
        im = im.crop(crop)
    return np.asarray(im.resize((W, H), Image.LANCZOS), dtype=np.float32) / 255.0


def mask_rows() -> np.ndarray:
    m = np.ones(H, bool)
    m[: int(0.06 * H)] = False
    m[int(0.62 * H): int(0.78 * H)] = False
    return m


def luma(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def saturation(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1)
    return np.where(mx > 1e-4, (mx - mn) / np.maximum(mx, 1e-4), 0)


def grad(y):
    gx = ndimage.sobel(y, 1)
    gy = ndimage.sobel(y, 0)
    return np.hypot(gx, gy)


def repetition(y):
    """Peak of the normalised autocorrelation away from the centre, on a high-passed picture: a tiled texture or a
    copy-pasted prop row makes a strong off-centre peak (0..1; references sit low)."""
    hp = y - ndimage.gaussian_filter(y, 6)
    hp = hp - hp.mean()
    f = np.fft.rfft2(hp)
    ac = np.fft.irfft2(f * np.conj(f), s=hp.shape)
    ac = np.fft.fftshift(ac) / max(ac.max(), 1e-9)
    cy, cx = np.array(ac.shape) // 2
    ac[cy - 12: cy + 13, cx - 12: cx + 13] = 0  # the centre and its immediate shoulder
    return float(ac.max())


def measure(rgb: np.ndarray) -> dict:
    rows = mask_rows()
    pic = rgb[rows]
    y = luma(pic)
    s = saturation(pic)
    g = grad(luma(rgb))[rows]
    edges = g > 0.35
    # 3x3 grid of detail: an empty cell is a generic, undressed patch of set
    hh, ww = y.shape
    cut = [(slice(i * hh // 3, (i + 1) * hh // 3), slice(j * ww // 3, (j + 1) * ww // 3)) for i in range(3) for j in range(3)]
    cells = [edges[c].mean() * 100 for c in cut]
    # a dead cell: almost no edges AND almost no tone change (a flat fill). A painted sky or a gradient is not dead
    dead = sum(1 for c in cut if edges[c].mean() * 100 < 0.5 and ndimage.gaussian_filter(y[c], 2).std() < 0.025)
    # local contrast: the median 24 px block std (flat lighting scores low)
    blocks = [y[i:i + 24, j:j + 24].std() for i in range(0, hh - 24, 24) for j in range(0, ww - 24, 24)]
    # blur: mean gradient on the strongest 2 % of edges (soft, smeared textures score low)
    acut = float(np.mean(np.sort(g.ravel())[-max(1, g.size // 50):]))
    # aerial perspective: contrast and saturation of the top third (far) vs the bottom third above the captions (near)
    top = luma(rgb[int(0.06 * H): int(0.30 * H)])
    low = luma(rgb[int(0.40 * H): int(0.62 * H)])
    stop = saturation(rgb[int(0.06 * H): int(0.30 * H)]).mean()
    slow = saturation(rgb[int(0.40 * H): int(0.62 * H)]).mean()
    # warm key, cool shade: (R - B) of the brightest fifth minus that of the darkest fifth
    q20, q80 = np.percentile(y, [20, 80])
    rb = pic[..., 0] - pic[..., 2]
    split = float(rb[y >= q80].mean() - rb[y <= q20].mean())
    r, gg, b = pic[..., 0], pic[..., 1], pic[..., 2]
    rg, yb = r - gg, 0.5 * (r + gg) - b
    colorful = float(np.hypot(rg.std(), yb.std()) + 0.3 * np.hypot(rg.mean(), yb.mean()))
    return {
        'bright': float(y.mean()),
        'p3': float(np.percentile(y, 3)),
        'p97': float(np.percentile(y, 97)),
        'range': float(np.percentile(y, 97) - np.percentile(y, 3)),
        'sat': float(s.mean()),
        'colorful': colorful,
        'edge': float(edges.mean() * 100),
        'edge_min_cell': float(min(cells)),
        'edge_max_cell': float(max(cells)),
        'dead_cells': float(dead),
        'local_contrast': float(np.median(blocks)),
        'acutance': acut,
        'haze_contrast': float(top.std() / max(low.std(), 1e-4)),
        'haze_sat': float(stop / max(slow, 1e-4)),
        'warm_split': split,
        'repeat': repetition(luma(rgb)[rows]),
    }


# check name -> (metric, low, high, why). Bounds come from targets.json (reference p10/p90 widened a little).
CHECKS = {
    'range': 'flat lighting: the darkest and brightest 3 % must be far apart (a key light and real shadows)',
    'local_contrast': 'flat lighting inside surfaces: textures, contact shadows and light falloff',
    'edge': 'detail overall: dressed sets, not empty walls (and not noise)',
    'dead_cells': 'a flat, empty ninth of the frame: dress it (a prop, a sign, a texture, clouds, a far silhouette)',
    'edge_max_cell': 'clutter: one cell is far busier than the references allow',
    'acutance': 'soft or smeared textures: raise texture size/anisotropy, lower DOF, check the bump scale',
    'sat': 'saturation outside the reference band',
    'repeat': 'a repeating pattern: a tiled texture or copy-pasted props (vary seeds, scale, rotation, colour)',
}


LOW_ONLY = ('range', 'local_contrast', 'acutance')  # only too little is a fault
HIGH_ONLY = ('edge_max_cell', 'repeat', 'dead_cells')  # only too much is a fault


def bounds(targets: dict) -> dict:
    out = {}
    for k in CHECKS:
        t = targets['metrics'][k]
        lo, hi = t['min'], t['max']
        pad = 0.1 * (hi - lo)
        out[k] = (-1e9 if k in HIGH_ONLY else lo - pad, 1e9 if k in LOW_ONLY else hi + pad)
    out['dead_cells'] = (-1e9, max(1.0, targets['metrics']['dead_cells']['max']))
    return out


def verdict(m: dict, b: dict, kind: str | None) -> list[str]:
    fails = []
    for k, why in CHECKS.items():
        lo, hi = b[k]
        if not (lo <= m[k] <= hi):
            fails.append(f'{k} {m[k]:.3f} outside [{lo:.3f}, {hi:.3f}]: {why}')
    if kind == 'ext' and m['haze_contrast'] > 1.0:
        fails.append(f"haze_contrast {m['haze_contrast']:.2f} > 1.0: the far part of an exterior is crisper than the near part; add fog/haze or a far layer in the sky's colour")
    return fails


def gather(args):
    files = []
    for a in args:
        p = pathlib.Path(a)
        if p.is_dir():
            files += sorted(q for q in p.iterdir() if q.suffix.lower() in EXTS)
        elif p.suffix.lower() in EXTS:
            files.append(p)
    return files


def main(argv):
    if not argv or argv[0] in ('-h', '--help'):
        sys.exit(__doc__)
    opt = lambda n: argv[argv.index(n) + 1] if n in argv else None
    crop = tuple(int(v) for v in opt('--crop').split(',')) if opt('--crop') else None
    kind = opt('--kind')
    skip = {opt(n) for n in ('--crop', '--json', '--kind')} | {'--crop', '--json', '--kind', '--calibrate'}
    files = gather([a for a in argv if a not in skip])
    if not files:
        sys.exit('no images found')
    res = {str(f): measure(load(f, crop)) for f in files}
    if '--calibrate' in argv:
        keys = next(iter(res.values())).keys()
        tg = {'source': 'reference frames, measured by qc_sets.py --calibrate', 'n': len(res), 'metrics': {}}
        for k in keys:
            v = np.array([r[k] for r in res.values()])
            tg['metrics'][k] = {q: round(float(np.percentile(v, p)), 4) for q, p in (('min', 0), ('p10', 10), ('median', 50), ('p90', 90), ('max', 100))}
        TARGETS.parent.mkdir(parents=True, exist_ok=True)
        TARGETS.write_text(json.dumps(tg, indent=2))
        print(f'wrote {TARGETS}')
    targets = json.loads(TARGETS.read_text())
    b = bounds(targets)
    nfail = 0
    cols = ['bright', 'range', 'local_contrast', 'sat', 'edge', 'dead_cells', 'acutance', 'haze_contrast', 'warm_split', 'repeat']
    print('frame'.ljust(28) + ''.join(c[:9].rjust(10) for c in cols))
    for f, m in res.items():
        print(pathlib.Path(f).name[:27].ljust(28) + ''.join(f'{m[c]:10.3f}' for c in cols))
    print('ref median'.ljust(28) + ''.join(f"{targets['metrics'][c]['median']:10.3f}" for c in cols))
    for f, m in res.items():
        fails = verdict(m, b, kind)
        if fails:
            nfail += 1
            print(f'\nFAIL {pathlib.Path(f).name}')
            for x in fails:
                print('  - ' + x)
    print(f'\n{len(res) - nfail}/{len(res)} frames pass')
    if opt('--json'):
        pathlib.Path(opt('--json')).write_text(json.dumps(res, indent=2))
    return 1 if nfail else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
