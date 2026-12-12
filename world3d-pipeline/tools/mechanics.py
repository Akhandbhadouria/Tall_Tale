#!/usr/bin/env python3
"""World3D mechanics stage: build a planar rigid-body scenario, simulate it with
BoneDry's 2D XPBD solver (simulate_2d), and bake the result to data/physics.json.

The scenario is described in <project>/mechanics.json (see kit/mechanics.json).
Everything here is in the action plane: +x along the road, +y up (metres).
The film maps that plane into the 3D world (film.html reads data/physics.json).

Usage:
  python3 world3d-pipeline/tools/mechanics.py projects/<slug>
"""
import json, math, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
BONEDRY = ROOT / "world3d-pipeline" / "vendor" / "bonedry" / "npm" / "bin" / "bonedry.mjs"


def polygon_boulder(b):
    n, rx, ry, cx = b["sides"], b["rx"], b["ry"], b.get("x", 0.0)
    rot0 = -math.pi / 2 + math.pi / n          # flat facet at the bottom
    pts = []
    for i in range(n):
        a = rot0 + 2 * math.pi * i / n
        pts.append((cx + rx * math.cos(a), ry + ry * math.sin(a)))
    ymin = min(p[1] for p in pts)
    lift = b.get("ground_y", 0.0) + 0.004 - ymin
    return [(round(x, 4), round(y + lift, 4)) for x, y in pts]


def slab(name, x0, y0, x1, y1, thick=1.0, friction=0.75):
    """Static ground slab whose top surface runs from (x0,y0) to (x1,y1)."""
    L = math.hypot(x1 - x0, y1 - y0)
    ang = math.atan2(y1 - y0, x1 - x0)
    cx = (x0 + x1) / 2 + math.sin(ang) * thick / 2
    cy = (y0 + y1) / 2 - math.cos(ang) * thick / 2
    return (f'  | part_rect("{name}", size=({L + 0.02:.4f},{thick}), at=({cx:.4f},{cy:.4f}), '
            f'angle={math.degrees(ang):.4f}, static=true, friction={friction})')


def build_script(m):
    b, lv, fu, hd = m["boulder"], m["lever"], m["fulcrum"], m["hand"]
    lines = ["asm = assembly_2d()"]
    g = m["ground"]
    for i in range(len(g) - 1):
        lines.append(slab(f"ground_{i}", *g[i], *g[i + 1]))
    fx, fw, fh = fu["x"], fu["w"], fu["h"]
    fy = fu.get("y", 0.0)
    lines.append(f'  | part_poly("fulcrum", pts=[({fx - fw/2:.3f},{fy:.3f}),({fx + fw/2:.3f},{fy:.3f}),'
                 f'({fx + fw*0.32:.3f},{fy + fh:.3f}),({fx - fw*0.36:.3f},{fy + fh*0.96:.3f})], static=true, friction=0.95)')
    pts = ",".join(f"({x},{y})" for x, y in polygon_boulder(b))
    lines.append(f'  | part_poly("boulder", pts=[{pts}], friction={b.get("friction", 0.85)}, restitution={b.get("restitution", 0.04)})')
    # lever: tip under the boulder, resting over the fulcrum top
    tx, ty = lv["tip"]
    top = (fx, fy + fh + lv["thick"] / 2 + 0.004)
    ang = math.atan2(top[1] - ty, top[0] - tx)      # direction tip -> fulcrum (points left/up)
    L = lv["length"]
    cx, cy = tx + math.cos(ang) * L / 2, ty + math.sin(ang) * L / 2
    lever_deg = math.degrees(ang) - 180.0
    lines.append(f'  | part_rect("lever", size=({L},{lv["thick"]}), at=({cx:.4f},{cy:.4f}), angle={lever_deg:.4f}, friction=0.95)')
    ex, ey = tx + math.cos(ang) * (L - hd["from_end"]), ty + math.sin(ang) * (L - hd["from_end"])
    # James's push is a real applied force: a contact body whose weight equals the effort force
    # (mass = effort_N / g). Its radius follows from the rig density so BoneDry computes that mass.
    dens = b.get("density", 2700)
    hr = math.sqrt((hd["effort_N"] / 9.81) / dens / math.pi)
    hy = ey + lv["thick"] / 2 + hr + 0.005
    lines.append(f'  | part_circle("hand", r={hr:.4f}, at=({ex:.4f},{hy:.4f}), friction=0.9)')
    lines.append(f'  | part_rect("anchor", size=(0.1,0.1), at=({ex:.4f},{hy + 2.0:.4f}), static=true)')
    lines.append(f'rig = asm | rig_2d(root="anchor", name="pry", density={b.get("density", 2700)}, gravity=(0,-9.81), ground_y=-30.0)')
    lines.append(f'  | joint("j_hand", parent="anchor", child="hand", type="prismatic", at=({ex:.4f},{hy:.4f}), axis=(0,-1), range=(0,3.0))')
    lines.append("clip = rig")
    lines.append(f'  | animate(name="pry", duration={m["duration"]}, fps={m["fps"]}, loop=false)')
    lines.append(f'  | simulate_2d(substeps={m.get("substeps", 20)}, damping={m.get("damping", 0.02)})')
    lines.append('  | lint(swept_collision=false)')
    meta = {"lever_rest_deg": lever_deg, "lever_rest_center": [cx, cy], "hand_rest": [ex, hy], "hand_r": hr}
    return "\n".join(lines) + "\n", meta


def main():
    proj = pathlib.Path(sys.argv[1]).resolve()
    m = json.loads((proj / "mechanics.json").read_text())
    script, meta = build_script(m)
    mech = proj / "mechanics"
    mech.mkdir(exist_ok=True)
    (mech / "pry.bd").write_text(script)
    out_json = mech / "pry.bd2d.json"
    cmd = ["node", str(BONEDRY), "eval", str(mech / "pry.bd"), "--out", str(mech / "pry_contact.png"), "--out", str(out_json)]
    print("+", " ".join(cmd))
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.stderr.write(r.stdout + r.stderr)
        raise SystemExit("BoneDry simulate_2d failed")
    d = json.loads(out_json.read_text())
    clip = d["clip"]
    tracks = {}
    for tr in clip["link_tracks"]:
        name = tr["link_name"]
        if name in ("boulder", "lever", "hand"):
            tracks[name] = [[round(p["x"], 5), round(p["y"], 5), round(a, 6)] for p, a in zip(tr["positions"], tr["angles"])]
    # rest-frame data the film needs to rebuild meshes in the same frame
    links = {l["name"]: l for l in d["rig"]["links"]}
    bpoly = [[v["x"], v["y"]] for v in links["boulder"]["colliders"][0]["ConvexPoly"]["verts"]]
    com = links["boulder"]["inertial"]["com_local"]
    out = {
        "source": "bonedry simulate_2d (XPBD)",
        "fps": clip["fps"], "duration": clip["duration"], "frames": len(tracks["boulder"]),
        "boulder": {"poly": bpoly, "com": [com["x"], com["y"]], "mass": links["boulder"]["inertial"]["mass"]},
        "lever": {"length": m["lever"]["length"], "thick": m["lever"]["thick"], **meta},
        "fulcrum": m["fulcrum"], "ground": m["ground"],
        "tracks": tracks,
    }
    (proj / "data").mkdir(exist_ok=True)
    (proj / "data" / "physics.json").write_text(json.dumps(out))
    # quick physical sanity report
    B = tracks["boulder"]
    maxdeg = max(abs(math.degrees(a)) for _, _, a in B)
    print(f"PHYSICS: {out['frames']} frames @ {out['fps']}fps; boulder mass {out['boulder']['mass']:.0f} kg; "
          f"final pos ({B[-1][0]:.2f},{B[-1][1]:.2f}); max rotation {maxdeg:.1f} deg")


if __name__ == "__main__" and "--qa" not in sys.argv:
    main()


def ground_y_at(ground, x):
    for (x0, y0), (x1, y1) in zip(ground, ground[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return ground[-1][1] if x > ground[-1][0] else ground[0][1]


def qa(phys):
    """Physical plausibility report + hard checks (used by tests/regress.py)."""
    poly, com = phys["boulder"]["poly"], phys["boulder"]["com"]
    g = phys["ground"]
    rows, worst_pen = [], 0.0
    for i, (x, y, a) in enumerate(phys["tracks"]["boulder"]):
        c, s = math.cos(a), math.sin(a)
        cx, cy = c * com[0] - s * com[1] + x, s * com[0] + c * com[1] + y
        pen = 0.0
        for vx, vy in poly:
            wx, wy = c * vx - s * vy + x, s * vx + c * vy + y
            pen = max(pen, ground_y_at(g, wx) - wy)
        worst_pen = max(worst_pen, pen)
        rows.append((i, cx, cy, math.degrees(a), pen))
    return rows, worst_pen


if __name__ == "__main__" and len(sys.argv) > 2 and sys.argv[2] == "--qa":
    phys = json.loads((pathlib.Path(sys.argv[1]) / "data" / "physics.json").read_text())
    rows, pen = qa(phys)
    for r in rows[::int(sys.argv[3]) if len(sys.argv) > 3 else 15]:
        print("f%03d  com=(%.2f, %.2f)  rot=%.1f  pen=%.3f" % r)
    print("max ground penetration %.3f m" % pen)
