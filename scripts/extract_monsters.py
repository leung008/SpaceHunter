#!/usr/bin/env python3
"""
Connected-component sprite extractor & atlas packer for SpaceHunter Monster_Sheet.jpeg.
Uses pure Python + Pillow (no numpy dependency).

Handles overlapping horizontal extents (spears, claws, wings, scythe arcs) by isolating
each sprite's 8-connected body + nearby satellite fragments (slashes, shards, smoke, rubble)
before running exterior + enclosed-pocket background removal and luminous glow un-premultiplication.

Outputs:
  public/assets/sprites/monsters/stage1_monsters.png
  src/data/monsterAtlas.json
  Verification contact sheet at scratch/monster_verify.png
"""

from __future__ import annotations

import json
import math
import sys
from collections import Counter, deque
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_SHEET = ROOT / "assets_raw" / "Monster_Sheet.jpeg"
OUT_ATLAS_PNG = ROOT / "public" / "assets" / "sprites" / "monsters" / "stage1_monsters.png"
OUT_ATLAS_JSON = ROOT / "src" / "data" / "monsterAtlas.json"
DEFAULT_VERIFY_PATH = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "3b7a3ccd-9729-46e3-850b-242da465464f/scratch/monster_verify.png"
)

MONSTER_SPECS = [
    {
        "id": "ghoul_stalker",
        "y0": 64,
        "y1": 196,
        "expected_count": 12,
        "scale": 0.72,
        "hitbox": (40, 74, 0),
        "anchor_mode": "ground",
        "animations": {
            "idle": {"fps": 4, "loop": True, "indices": [0, 1]},
            "move": {"fps": 9, "loop": True, "indices": [2, 3, 4, 5]},
            "attack": {"fps": 10, "loop": False, "indices": [6, 7, 8]},
            "death": {"fps": 6, "loop": False, "indices": [9, 10, 11]},
        },
        "phase2_animations": None,
        "glow_kind": "smoke",
    },
    {
        "id": "crimson_bat",
        "y0": 276,
        "y1": 389,
        "expected_count": 12,
        "scale": 0.56,
        "hitbox": (46, 34, -16),
        "anchor_mode": "bat_air",
        "animations": {
            "idle": {"fps": 6, "loop": True, "indices": [0, 1]},
            "move": {"fps": 11, "loop": True, "indices": [2, 3, 4, 5]},
            "attack": {"fps": 11, "loop": False, "indices": [6, 7, 8]},
            "death": {"fps": 6, "loop": False, "indices": [9, 10, 11]},
        },
        "phase2_animations": None,
        "glow_kind": "crimson",
    },
    {
        "id": "bone_knight",
        "y0": 461,
        "y1": 615,
        "expected_count": 12,
        "scale": 0.76,
        "hitbox": (48, 96, 0),
        "anchor_mode": "ground",
        "animations": {
            "idle": {"fps": 4, "loop": True, "indices": [0, 1]},
            "move": {"fps": 9, "loop": True, "indices": [2, 3, 4, 5]},
            "attack": {"fps": 8, "loop": False, "indices": [6, 7, 8]},
            "death": {"fps": 6, "loop": False, "indices": [9, 10, 11]},
        },
        "phase2_animations": None,
        "glow_kind": "smoke",
    },
    {
        "id": "gargoyle_lancer",
        "y0": 686,
        "y1": 829,
        "expected_count": 13,
        "scale": 0.74,
        "hitbox": (54, 86, -8),
        "anchor_mode": "gargoyle",
        # Index 2 includes a stone ledge plinth under its feet; skip it so mid-air hover is clean.
        "animations": {
            "idle": {"fps": 3, "loop": True, "indices": [0, 1]},
            "move": {"fps": 8, "loop": True, "indices": [3, 4, 5]},
            "attack": {"fps": 10, "loop": False, "indices": [6, 7, 8, 9]},
            "death": {"fps": 6, "loop": False, "indices": [10, 11, 12]},
        },
        "phase2_animations": None,
        "glow_kind": "smoke",
    },
    {
        "id": "dread_archon",
        "y0": 899,
        "y1": 1086,
        "expected_count": 11,
        "scale": 0.95,
        "hitbox": (78, 148, 0),
        "anchor_mode": "ground",
        "animations": {
            "idle": {"fps": 4, "loop": True, "indices": [0, 1]},
            "move": {"fps": 6, "loop": True, "indices": [2, 3]},
            "attack": {"fps": 8, "loop": False, "indices": [4, 5, 8, 9]},
            "death": {"fps": 4, "loop": False, "indices": [10]},
        },
        "phase2_animations": {
            "idle": {"fps": 6, "loop": True, "indices": [6, 7]},
            "move": {"fps": 6, "loop": True, "indices": [6, 7]},
            "attack": {"fps": 9, "loop": False, "indices": [8, 9, 4, 5]},
            "death": {"fps": 4, "loop": False, "indices": [10]},
        },
        "glow_kind": "violet",
    },
]


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def estimate_row_bg(img: Image.Image, y0: int, y1: int) -> Tuple[int, int, int]:
    w, _ = img.size
    px = img.load()
    samples: List[Tuple[int, int, int]] = []
    for x in range(36, w - 36, 10):
        samples.append(px[x, y0])
        samples.append(px[x, y1])
    for y in range(y0, y1 + 1, 4):
        samples.append(px[36, y])
        samples.append(px[w - 37, y])
    return Counter(samples).most_common(1)[0][0]


def bbox_dist(ax0: int, ay0: int, ax1: int, ay1: int, bx0: int, by0: int, bx1: int, by1: int) -> float:
    dx = max(0, max(ax0 - bx1, bx0 - ax1))
    dy = max(0, max(ay0 - by1, by0 - ay1))
    return math.hypot(dx, dy)


def segment_row_components(
    img: Image.Image, spec: dict, bg: Tuple[int, int, int]
) -> Tuple[List[dict], List[List[int]], int, int]:
    """
    Find 8-connected components inside the row's sprite band.
    Returns (major_clusters, owner_grid, x_off, y0) where owner_grid[ly][lx] is the
    major cluster index (0..N-1) or -1.
    """
    w, _ = img.size
    px = img.load()
    x_off = 30
    bw = w - 60
    y0, y1 = spec["y0"], spec["y1"]
    bh = y1 - y0 + 1
    br, bg_g, bb = bg

    fg = [[False] * bw for _ in range(bh)]
    for y in range(bh):
        yy = y + y0
        fg_r = fg[y]
        for x in range(bw):
            r, g, b = px[x + x_off, yy]
            if max(abs(r - br), abs(g - bg_g), abs(b - bb)) > 16:
                fg_r[x] = True

    comp_id = [[-1] * bw for _ in range(bh)]
    comps: List[dict] = []
    cid = 0

    for y in range(bh):
        for x in range(bw):
            if fg[y][x] and comp_id[y][x] == -1:
                q: deque[Tuple[int, int]] = deque([(x, y)])
                comp_id[y][x] = cid
                pixels: List[Tuple[int, int]] = []
                mnx = mxx = x
                mny = mxy = y
                while q:
                    cx, cy = q.popleft()
                    pixels.append((cx, cy))
                    if cx < mnx:
                        mnx = cx
                    if cx > mxx:
                        mxx = cx
                    if cy < mny:
                        mny = cy
                    if cy > mxy:
                        mxy = cy
                    for dx in (-1, 0, 1):
                        nx = cx + dx
                        if nx < 0 or nx >= bw:
                            continue
                        for dy in (-1, 0, 1):
                            if dx == 0 and dy == 0:
                                continue
                            ny = cy + dy
                            if 0 <= ny < bh and fg[ny][nx] and comp_id[ny][nx] == -1:
                                comp_id[ny][nx] = cid
                                q.append((nx, ny))
                comps.append(
                    {
                        "cid": cid,
                        "area": len(pixels),
                        "pixels": pixels,
                        "bbox": (mnx, mny, mxx, mxy),
                    }
                )
                cid += 1

    majors = [c for c in comps if c["area"] >= 2400]
    majors.sort(key=lambda c: c["bbox"][0])

    if len(majors) != spec["expected_count"]:
        info = [(c["bbox"][0] + x_off, c["bbox"][2] + x_off, c["area"]) for c in majors]
        raise RuntimeError(
            f"{spec['id']}: expected {spec['expected_count']} major bodies, got {len(majors)}: {info}"
        )

    owner = [[-1] * bw for _ in range(bh)]
    clusters: List[dict] = []
    for mi, m in enumerate(majors):
        clusters.append(
            {
                "major_idx": mi,
                "pixels": list(m["pixels"]),
                "core_bbox": m["bbox"],
                "bbox": list(m["bbox"]),
            }
        )
        for lx, ly in m["pixels"]:
            owner[ly][lx] = mi

    # Attach smaller satellite components (slashes, detached shards, smoke wisps, rubble)
    for c in comps:
        if c["area"] >= 2400 or c["area"] < 12:
            continue
        cx0, cy0, cx1, cy1 = c["bbox"]
        best_mi: Optional[int] = None
        best_d = 60.0
        for mi, m in enumerate(majors):
            mx0, my0, mx1, my1 = m["bbox"]
            d = bbox_dist(cx0, cy0, cx1, cy1, mx0, my0, mx1, my1)
            if d < best_d:
                best_d = d
                best_mi = mi
        if best_mi is not None:
            cl = clusters[best_mi]
            cl["pixels"].extend(c["pixels"])
            cl["bbox"][0] = min(cl["bbox"][0], cx0)
            cl["bbox"][1] = min(cl["bbox"][1], cy0)
            cl["bbox"][2] = max(cl["bbox"][2], cx1)
            cl["bbox"][3] = max(cl["bbox"][3], cy1)
            for lx, ly in c["pixels"]:
                owner[ly][lx] = best_mi

    return clusters, owner, x_off, y0


def clean_sprite_crop(
    rgb_crop: Image.Image,
    bg: Tuple[int, int, int],
    glow_kind: str,
) -> Image.Image:
    """
    Remove background cleanly while preserving dark armor outlines, clearing enclosed
    flat bg pockets, and un-premultiplying soft glows (violet aura, red mist, smoke, slashes).
    """
    w, h = rgb_crop.size
    px = rgb_crop.load()
    br, bg_g, bb = bg
    bg_lum = 0.299 * br + 0.587 * bg_g + 0.114 * bb

    r_grid = [[0] * w for _ in range(h)]
    g_grid = [[0] * w for _ in range(h)]
    b_grid = [[0] * w for _ in range(h)]
    max_diff = [[0] * w for _ in range(h)]
    chroma = [[0] * w for _ in range(h)]
    lum = [[0.0] * w for _ in range(h)]
    euclid = [[0.0] * w for _ in range(h)]

    for y in range(h):
        rg = r_grid[y]
        gg = g_grid[y]
        b_row = b_grid[y]
        md = max_diff[y]
        ch = chroma[y]
        lm = lum[y]
        eu = euclid[y]
        for x in range(w):
            r, g, b = px[x, y]
            rg[x] = r
            gg[x] = g
            b_row[x] = b
            dr = r - br
            dg = g - bg_g
            db = b - bb
            m = max(abs(dr), abs(dg), abs(db))
            md[x] = m
            ch[x] = max(r, g, b) - min(r, g, b)
            lm[x] = 0.299 * r + 0.587 * g + 0.114 * b
            eu[x] = math.sqrt(dr * dr + dg * dg + db * db)

    is_bg = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()

    def can_flood_outer(x: int, y: int) -> bool:
        return max_diff[y][x] <= 13 and chroma[y][x] <= 10

    for x in range(w):
        for y in (0, h - 1):
            if not is_bg[y][x] and can_flood_outer(x, y):
                is_bg[y][x] = True
                q.append((x, y))
    for y in range(1, h - 1):
        for x in (0, w - 1):
            if not is_bg[y][x] and can_flood_outer(x, y):
                is_bg[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and not is_bg[ny][nx] and can_flood_outer(nx, ny):
                is_bg[ny][nx] = True
                q.append((nx, ny))

    # Enclosed flat 5x5 background pocket detection (arm/leg/wing gaps)
    seeds: List[Tuple[int, int]] = []
    for y in range(2, h - 2):
        for x in range(2, w - 2):
            if is_bg[y][x]:
                continue
            ok = True
            for dy in range(-2, 3):
                yy = y + dy
                md_r = max_diff[yy]
                ch_r = chroma[yy]
                for dx in range(-2, 3):
                    xx = x + dx
                    if md_r[xx] > 7 or ch_r[xx] > 7:
                        ok = False
                        break
                if not ok:
                    break
            if ok:
                seeds.append((x, y))

    for sx, sy in seeds:
        if is_bg[sy][sx]:
            continue
        is_bg[sy][sx] = True
        q.append((sx, sy))
        while q:
            cx, cy = q.popleft()
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h and not is_bg[ny][nx]:
                    if max_diff[ny][nx] <= 11 and chroma[ny][nx] <= 9:
                        is_bg[ny][nx] = True
                        q.append((nx, ny))

    out_r = [row[:] for row in r_grid]
    out_g = [row[:] for row in g_grid]
    out_b = [row[:] for row in b_grid]
    out_a = [[0 if is_bg[y][x] else 255 for x in range(w)] for y in range(h)]

    # Bounded outward soft-glow detection (up to 18px from alpha=0)
    dist_bg = [[-1] * w for _ in range(h)]
    dq: deque[Tuple[int, int]] = deque()
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                dist_bg[y][x] = 0
                dq.append((x, y))

    def is_glow_pixel(x: int, y: int) -> bool:
        if lum[y][x] <= bg_lum + 3:
            return False
        if euclid[y][x] >= 120:
            return False
        r, g, b = r_grid[y][x], g_grid[y][x], b_grid[y][x]
        if glow_kind == "violet":
            return (r > g + 7 and b > g + 7) or (b > r + 10 and lum[y][x] > bg_lum + 8) or (lum[y][x] > bg_lum + 5 and chroma[y][x] <= 18 and euclid[y][x] < 105)
        elif glow_kind == "crimson":
            return (r > b + 9 and r > g + 5) or (lum[y][x] > bg_lum + 5 and chroma[y][x] <= 16 and euclid[y][x] < 105)
        else:
            # Gray smoke wisps, dust clouds, and white slash streaks
            return lum[y][x] > bg_lum + 5 and chroma[y][x] <= 18 and euclid[y][x] < 105

    while dq:
        cx, cy = dq.popleft()
        d = dist_bg[cy][cx]
        if d >= 18:
            continue
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and dist_bg[ny][nx] == -1:
                if lum[ny][nx] < bg_lum - 7:
                    continue
                if d == 0 or is_glow_pixel(nx, ny):
                    dist_bg[ny][nx] = d + 1
                    if is_glow_pixel(nx, ny):
                        dq.append((nx, ny))

    # Smooth alpha + RGB un-premultiplication on glow pixels
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                continue
            d = dist_bg[y][x]
            if d > 0 and is_glow_pixel(x, y):
                e = euclid[y][x]
                if e < 108:
                    a = clamp((e - 10.0) / 78.0, 0.0, 1.0)
                    denom = max(a, 0.08)
                    out_r[y][x] = int(clamp((r_grid[y][x] - (1.0 - a) * br) / denom, 0.0, 255.0))
                    out_g[y][x] = int(clamp((g_grid[y][x] - (1.0 - a) * bg_g) / denom, 0.0, 255.0))
                    out_b[y][x] = int(clamp((b_grid[y][x] - (1.0 - a) * bb) / denom, 0.0, 255.0))
                    out_a[y][x] = int(a * 255)

    # 1-2px charcoal anti-aliased fringe cleanup
    adjust: List[Tuple[int, int, int, int, int, int]] = []
    for y in range(h):
        for x in range(w):
            if is_bg[y][x] or out_a[y][x] < 255:
                continue
            has_bg = False
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and is_bg[ny][nx]:
                    has_bg = True
                    break
            if not has_bg:
                continue
            e = euclid[y][x]
            l = lum[y][x]
            ch = chroma[y][x]
            if e < 24 and l <= bg_lum + 6 and ch <= 14:
                if e < 15 and l >= bg_lum - 8:
                    adjust.append((x, y, out_r[y][x], out_g[y][x], out_b[y][x], 0))
                else:
                    scale = 0.45 if l < bg_lum - 3 else 0.7
                    na = int(clamp((e - 10.0) / 14.0, 0.35, 0.92) * 255)
                    adjust.append(
                        (
                            x,
                            y,
                            int(out_r[y][x] * scale),
                            int(out_g[y][x] * scale),
                            int(out_b[y][x] * scale),
                            na,
                        )
                    )
    for x, y, r, g, b, a in adjust:
        out_r[y][x] = r
        out_g[y][x] = g
        out_b[y][x] = b
        out_a[y][x] = a

    # Second subtle 1px fringe cleanup
    cleanup2: List[Tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            if out_a[y][x] == 0:
                continue
            if euclid[y][x] < 18 and chroma[y][x] <= 10 and bg_lum - 8 < lum[y][x] < bg_lum + 6:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and out_a[ny][nx] == 0:
                        cleanup2.append((x, y))
                        break
    for x, y in cleanup2:
        out_a[y][x] = 0

    # Remove tiny orphan compression specks (area <= 6)
    vis = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if out_a[y][x] > 0 and not vis[y][x]:
                comp: List[Tuple[int, int]] = []
                cq: deque[Tuple[int, int]] = deque([(x, y)])
                vis[y][x] = True
                while cq:
                    cx, cy = cq.popleft()
                    comp.append((cx, cy))
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and not vis[ny][nx] and out_a[ny][nx] > 0:
                            vis[ny][nx] = True
                            cq.append((nx, ny))
                if len(comp) <= 6:
                    for cx, cy in comp:
                        out_a[cy][cx] = 0

    out = Image.new("RGBA", (w, h))
    out_px = out.load()
    for y in range(h):
        for x in range(w):
            a = out_a[y][x]
            if a == 0:
                out_px[x, y] = (0, 0, 0, 0)
            else:
                out_px[x, y] = (out_r[y][x], out_g[y][x], out_b[y][x], a)
    return out


def trim_alpha(rgba: Image.Image, alpha_thresh: int = 8, pad: int = 2) -> Tuple[Image.Image, int, int]:
    w, h = rgba.size
    px = rgba.load()
    min_x, min_y = w, h
    max_x, max_y = -1, -1
    for y in range(h):
        for x in range(w):
            if px[x, y][3] >= alpha_thresh:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y
    if max_x < min_x:
        return rgba, 0, 0
    tx0 = max(0, min_x - pad)
    ty0 = max(0, min_y - pad)
    tx1 = min(w, max_x + pad + 1)
    ty1 = min(h, max_y + pad + 1)
    return rgba.crop((tx0, ty0, tx1, ty1)), tx0, ty0


def compute_anchor(
    rgba: Image.Image,
    monster_id: str,
    anchor_mode: str,
    scale: float,
    anim_role: str,
) -> Tuple[float, float]:
    """
    Compute stable body-center anchorX and foot/hitbox anchorY so long spears,
    energy wings, and slash arcs never cause sprites to snap sideways.
    """
    w, h = rgba.size
    px = rgba.load()

    xs_all: List[int] = []
    ys_all: List[int] = []
    bottom_y = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a >= 180:
                if y > bottom_y:
                    bottom_y = y
                if a >= 200 and (r + g + b) < 690:
                    xs_all.append(x)
                    ys_all.append(y)

    if not xs_all:
        return (round(w * 0.5, 1), round(h - 2, 1))

    # Median X in lower-mid body band (45%..95% height) anchors feet/legs steadily!
    y_lo = int(h * 0.45)
    y_hi = int(h * 0.96)
    xs_band = [
        x
        for y in range(y_lo, y_hi)
        for x in range(w)
        if px[x, y][3] >= 200 and (px[x, y][0] + px[x, y][1] + px[x, y][2]) < 680
    ]
    xs_sorted = sorted(xs_band if len(xs_band) >= 40 else xs_all)
    ys_sorted = sorted(ys_all)

    # Special adjustment for wide horizontal attack poses (spear/lance/beam thrust extends right)
    med_x = float(xs_sorted[len(xs_sorted) // 2])
    med_y = float(ys_sorted[len(ys_sorted) // 2])

    if anchor_mode == "bat_air":
        # Hitbox is 46x34 offsetY=-16 -> hitbox vertical center sits at world (y - 33)
        return (round(med_x, 1), round(med_y + 33.0 / scale, 1))
    elif anchor_mode == "gargoyle":
        if anim_role in ("idle", "death"):
            return (round(med_x, 1), round(max(0, bottom_y - 2), 1))
        # Hover/dive hitbox h=86, offsetY=-8 -> hitbox center at world (y - 51)
        return (round(med_x, 1), round(med_y + 51.0 / scale, 1))
    else:
        # Grounded monsters: ghoul_stalker, bone_knight, dread_archon
        # If Bone Knight attack frame 2 has extended spear to right, lower-mid body band handles it nicely.
        if monster_id == "bone_knight" and anim_role == "attack" and w > 190:
            # Measure lower leg pixels only (65%..98%)
            xs_legs = sorted(
                x for y in range(int(h * 0.65), h) for x in range(w) if px[x, y][3] >= 200
            )
            if len(xs_legs) >= 30:
                med_x = float(xs_legs[len(xs_legs) // 2])
        return (round(med_x, 1), round(max(0, bottom_y - 2), 1))


def pack_frames(
    frames_data: List[dict], pad: int = 4, max_row_width: int = 1600
) -> Tuple[Image.Image, List[dict]]:
    indexed = list(enumerate(frames_data))
    indexed.sort(key=lambda pair: (-pair[1]["img"].height, pair[0]))

    placements: Dict[int, Tuple[int, int]] = {}
    cur_x = pad
    cur_y = pad
    row_h = 0
    used_w = 0

    for idx, fd in indexed:
        fw, fh = fd["img"].size
        if cur_x + fw + pad > max_row_width and cur_x > pad:
            cur_x = pad
            cur_y += row_h + pad
            row_h = 0
        placements[idx] = (cur_x, cur_y)
        cur_x += fw + pad
        if cur_x > used_w:
            used_w = cur_x
        if fh > row_h:
            row_h = fh

    total_h = cur_y + row_h + pad
    atlas = Image.new("RGBA", (used_w, total_h), (0, 0, 0, 0))
    for idx, fd in enumerate(frames_data):
        px, py = placements[idx]
        atlas.paste(fd["img"], (px, py))
        fd["atlas_x"] = px
        fd["atlas_y"] = py
    return atlas, frames_data


def build_anim_role_map(spec: dict) -> Dict[int, str]:
    role_map: Dict[int, str] = {}
    for role, cfg in spec["animations"].items():
        for idx in cfg["indices"]:
            role_map.setdefault(idx, role)
    if spec["phase2_animations"]:
        for role, cfg in spec["phase2_animations"].items():
            for idx in cfg["indices"]:
                role_map.setdefault(idx, role)
    return role_map


def render_verify_sheet(
    extracted_by_id: Dict[str, Dict[int, dict]], out_path: Path
) -> None:
    """Render sample idle, move, attack, death (+ Boss Phase 2) over sky & stone with hitboxes."""
    samples = [
        ("ghoul_stalker", [("idle", 0), ("move", 2), ("attack", 7), ("death", 9), ("death", 11)]),
        ("crimson_bat", [("idle", 0), ("move", 3), ("attack", 7), ("death", 10), ("death", 11)]),
        ("bone_knight", [("idle", 0), ("move", 3), ("attack", 8), ("death", 9), ("death", 11)]),
        ("gargoyle_lancer", [("idle", 0), ("move", 4), ("attack", 9), ("death", 10), ("death", 12)]),
        ("dread_archon", [("idle", 0), ("move", 3), ("atk", 5), ("p2", 6), ("sweep", 9)]),
    ]
    cell_w = 220
    cell_h = 200
    cols = 5
    rows_n = len(samples) * 2  # sky + stone pair per monster
    canvas = Image.new("RGBA", (cols * cell_w, rows_n * cell_h), (20, 26, 38, 255))
    draw = ImageDraw.Draw(canvas)

    spec_map = {s["id"]: s for s in MONSTER_SPECS}

    for si, (mid, items) in enumerate(samples):
        spec = spec_map[mid]
        hb_w, hb_h, hb_off_y = spec["hitbox"]
        scale = spec["scale"]
        for bg_i, (bg_col, bg_label) in enumerate(
            [((62, 108, 162, 255), "SKY"), ((26, 29, 38, 255), "STONE")]
        ):
            ry = (si * 2 + bg_i) * cell_h
            draw.rectangle((0, ry, cols * cell_w, ry + cell_h), fill=bg_col)
            if bg_label == "STONE":
                for by in range(ry, ry + cell_h, 32):
                    off = 0 if ((by // 32) % 2 == 0) else 28
                    for bx in range(-off, cols * cell_w, 56):
                        draw.rectangle(
                            (bx, by, bx + 54, by + 30),
                            outline=(45, 50, 62, 255),
                            fill=(31, 35, 46, 255),
                        )
            anchor_y = ry + cell_h - 26
            draw.line((0, anchor_y, cols * cell_w, anchor_y), fill=(130, 140, 160, 150), width=1)
            draw.text((8, ry + 5), f"{mid} / {bg_label} (scale={scale})", fill=(245, 245, 245, 255))

            for ci, (label, idx) in enumerate(items):
                fd = extracted_by_id[mid][idx]
                cx = ci * cell_w + cell_w // 2
                sw = max(1, int(round(fd["img"].width * scale)))
                sh = max(1, int(round(fd["img"].height * scale)))
                resized = fd["img"].resize((sw, sh), Image.Resampling.LANCZOS)
                px = int(round(cx - fd["anchorX"] * scale))
                py = int(round(anchor_y - fd["anchorY"] * scale))
                canvas.alpha_composite(resized, (px, py))

                # Green canonical hitbox rect
                hbx0 = cx - hb_w // 2
                hby1 = anchor_y + hb_off_y
                hby0 = hby1 - hb_h
                draw.rectangle((hbx0, hby0, hbx0 + hb_w, hby1), outline=(70, 255, 140, 220), width=1)

                # Red crosshair at anchor
                draw.line((cx - 7, anchor_y, cx + 7, anchor_y), fill=(255, 60, 60, 255), width=2)
                draw.line((cx, anchor_y - 7, cx, anchor_y + 7), fill=(255, 60, 60, 255), width=2)
                draw.text((ci * cell_w + 8, ry + cell_h - 17), f"{label}[{idx}]", fill=(235, 240, 255, 255))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out_path, "PNG")
    print(f"\nSaved monster verification sheet: {out_path}")


def main() -> None:
    if not RAW_SHEET.exists():
        print(f"ERROR: Raw monster sheet not found at {RAW_SHEET}", file=sys.stderr)
        sys.exit(1)

    src_img = Image.open(RAW_SHEET).convert("RGB")
    src_px = src_img.load()
    print(f"Loaded {RAW_SHEET.name}: {src_img.width}x{src_img.height}")

    all_frames: List[dict] = []
    extracted_by_id: Dict[str, Dict[int, dict]] = {}

    for spec in MONSTER_SPECS:
        mid = spec["id"]
        bg = estimate_row_bg(src_img, spec["y0"], spec["y1"])
        print(f"\nExtracting {mid} (y={spec['y0']}..{spec['y1']}, bg={bg}):")
        clusters, owner, x_off, y0 = segment_row_components(src_img, spec, bg)
        role_map = build_anim_role_map(spec)
        extracted_by_id[mid] = {}

        # Export only indices referenced by animations or phase2_animations
        used_indices = sorted(role_map.keys())
        for idx in used_indices:
            cl = clusters[idx]
            bx0, by0, bx1, by1 = cl["bbox"]
            pad = 6
            cx0 = max(0, bx0 - pad)
            cy0 = max(0, by0 - pad)
            cx1 = min(src_img.width - x_off - 1, bx1 + pad)
            cy1 = min(spec["y1"] - y0, by1 + pad)
            cw = cx1 - cx0 + 1
            ch = cy1 - cy0 + 1

            # Build isolated RGB crop replacing any pixel owned by another sprite (+2px halo) with row BG
            crop = Image.new("RGB", (cw, ch), bg)
            cpx = crop.load()
            for ly in range(ch):
                oy = cy0 + ly
                sy = y0 + oy
                for lx in range(cw):
                    ox = cx0 + lx
                    own = owner[oy][ox]
                    if own != -1 and own != idx:
                        continue
                    # Also blank immediate 1px neighbors of foreign sprites to stop JPEG bleed
                    foreign_adj = False
                    if own == -1:
                        for dy in (-2, -1, 0, 1, 2):
                            ny = oy + dy
                            if 0 <= ny < len(owner):
                                for dx in (-2, -1, 0, 1, 2):
                                    nx = ox + dx
                                    if 0 <= nx < len(owner[0]):
                                        n_own = owner[ny][nx]
                                        if n_own != -1 and n_own != idx:
                                            foreign_adj = True
                                            break
                            if foreign_adj:
                                break
                    if not foreign_adj:
                        cpx[lx, ly] = src_px[x_off + ox, sy]

            clean = clean_sprite_crop(crop, bg, spec["glow_kind"])
            trimmed, _, _ = trim_alpha(clean, alpha_thresh=8, pad=2)
            ax, ay = compute_anchor(
                trimmed, mid, spec["anchor_mode"], spec["scale"], role_map[idx]
            )
            fd = {
                "monster_id": mid,
                "idx": idx,
                "img": trimmed,
                "w": trimmed.width,
                "h": trimmed.height,
                "anchorX": ax,
                "anchorY": ay,
            }
            all_frames.append(fd)
            extracted_by_id[mid][idx] = fd
        print(f"  Extracted {len(used_indices)} frames ({used_indices})")

    atlas, _ = pack_frames(all_frames, pad=4, max_row_width=1600)
    OUT_ATLAS_PNG.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT_ATLAS_PNG, "PNG", optimize=True)
    print(
        f"\nSaved monster atlas {OUT_ATLAS_PNG.name}: {atlas.width}x{atlas.height} "
        f"({OUT_ATLAS_PNG.stat().st_size // 1024} KB, {len(all_frames)} frames)"
    )

    # Emit monsterAtlas.json conforming strictly to MonsterSpriteMapping
    atlas_json: Dict[str, dict] = {}
    for spec in MONSTER_SPECS:
        mid = spec["id"]

        def build_anim_dict(src_map: dict) -> dict:
            out_a = {}
            for state_name, cfg in src_map.items():
                out_a[state_name] = {
                    "fps": cfg["fps"],
                    "loop": cfg["loop"],
                    "frames": [
                        {
                            "x": extracted_by_id[mid][i]["atlas_x"],
                            "y": extracted_by_id[mid][i]["atlas_y"],
                            "w": extracted_by_id[mid][i]["w"],
                            "h": extracted_by_id[mid][i]["h"],
                            "anchorX": extracted_by_id[mid][i]["anchorX"],
                            "anchorY": extracted_by_id[mid][i]["anchorY"],
                        }
                        for i in cfg["indices"]
                    ],
                }
            return out_a

        entry = {
            "sheetUrl": "./assets/sprites/monsters/stage1_monsters.png",
            "scale": spec["scale"],
            "defaultFacingRight": True,
            "animations": build_anim_dict(spec["animations"]),
        }
        if spec["phase2_animations"]:
            entry["phase2Animations"] = build_anim_dict(spec["phase2_animations"])
        atlas_json[mid] = entry

    OUT_ATLAS_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_ATLAS_JSON.write_text(json.dumps(atlas_json, indent=2) + "\n", encoding="utf-8")
    print(f"Saved monster atlas JSON: {OUT_ATLAS_JSON}")

    render_verify_sheet(extracted_by_id, DEFAULT_VERIFY_PATH)


if __name__ == "__main__":
    main()
