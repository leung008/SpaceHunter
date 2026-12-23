#!/usr/bin/env python3
"""
High-precision sprite extractor & atlas packer for SpaceHunter character sheets.
Uses pure Python + Pillow (no numpy dependency).

Outputs:
  public/assets/sprites/player_normal.png
  public/assets/sprites/player_enhanced.png
  src/data/playerAtlas.json
  Verification image (when --verify-path is passed or default scratch path exists)
"""

from __future__ import annotations

import json
import math
import os
import sys
from collections import Counter, deque
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets_raw"
OUT_SPRITES_DIR = ROOT / "public" / "assets" / "sprites"
OUT_ATLAS_JSON = ROOT / "src" / "data" / "playerAtlas.json"
DEFAULT_VERIFY_PATH = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "3b7a3ccd-9729-46e3-850b-242da465464f/scratch/sprite_verify.png"
)

ROWS = [
    {"name": "idle", "y0": 30, "y1": 212, "count": 6, "fps": 8, "loop": True, "foot_y": 202},
    {"name": "run", "y0": 220, "y1": 388, "count": 8, "fps": 14, "loop": True, "foot_y": 379},
    {"name": "jump", "y0": 390, "y1": 582, "count": 6, "fps": 11, "loop": True, "foot_y": 574},
    {"name": "fly", "y0": 586, "y1": 728, "count": 6, "fps": 14, "loop": True, "foot_y": 715},
    {"name": "melee", "y0": 745, "y1": 920, "count": 6, "fps": 18, "loop": False, "foot_y": 909},
    {"name": "shoot", "y0": 925, "y1": 1105, "count": 6, "fps": 18, "loop": False, "foot_y": 1091},
]

# Approximate body center X positions verified against visor alignment on both sheets
# These guarantee Normal & Enhanced align within ~1px when transforming!
DEFAULT_SLOT_CENTERS_6 = [388.0, 621.0, 854.5, 1087.5, 1320.5, 1553.0]
DEFAULT_SLOT_CENTERS_8 = [398.0, 574.0, 749.0, 924.0, 1104.0, 1280.0, 1455.0, 1629.0]
DEFAULT_FLY_CENTERS_6 = [421.0, 656.5, 892.0, 1127.5, 1363.0, 1598.5]


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def estimate_border_bg(rgb_img: Image.Image) -> Tuple[int, int, int]:
    w, h = rgb_img.size
    px = rgb_img.load()
    samples: List[Tuple[int, int, int]] = []
    for x in range(w):
        samples.append(px[x, 0])
        samples.append(px[x, h - 1])
    for y in range(1, h - 1):
        samples.append(px[0, y])
        samples.append(px[w - 1, y])
    rs = sorted(c[0] for c in samples)
    gs = sorted(c[1] for c in samples)
    bs = sorted(c[2] for c in samples)
    mid = len(samples) // 2
    return (rs[mid], gs[mid], bs[mid])


def detect_row_frame_bounds(
    img: Image.Image, row: dict, bg: Tuple[int, int, int]
) -> List[Tuple[int, int, int, int]]:
    """Detect tight (x0, y0, x1, y1) horizontal bounds for each frame in a row."""
    w, _ = img.size
    px = img.load()
    y0, y1 = row["y0"], row["y1"]
    br, bg_g, bb = bg

    # Find columns with foreground content
    col_hits = [0] * w
    for x in range(w):
        hits = 0
        for y in range(y0, y1 + 1, 2):
            r, g, b = px[x, y]
            if max(abs(r - br), abs(g - bg_g), abs(b - bb)) > 16:
                hits += 1
        col_hits[x] = hits

    segs: List[Tuple[int, int]] = []
    in_s = False
    sx = 0
    for x, c in enumerate(col_hits):
        if c > 1 and not in_s:
            sx = x
            in_s = True
        elif c <= 1 and in_s:
            if x - sx > 22:
                segs.append((sx, x - 1))
            in_s = False
    if in_s and w - sx > 22:
        segs.append((sx, w - 1))

    # If more segments than expected, merge closest gap pairs
    expected = row["count"]
    while len(segs) > expected:
        gaps = [segs[i + 1][0] - segs[i][1] for i in range(len(segs) - 1)]
        min_i = gaps.index(min(gaps))
        segs[min_i] = (segs[min_i][0], segs[min_i + 1][1])
        segs.pop(min_i + 1)

    if len(segs) != expected:
        raise RuntimeError(
            f"Row {row['name']}: expected {expected} frames, detected {len(segs)}: {segs}"
        )

    # Pad each frame cleanly without overlapping neighbor midpoint
    boxes: List[Tuple[int, int, int, int]] = []
    for i, (ax, bx) in enumerate(segs):
        left_limit = 0 if i == 0 else (segs[i - 1][1] + ax) // 2 + 1
        right_limit = w - 1 if i == expected - 1 else (bx + segs[i + 1][0]) // 2 - 1
        px0 = max(left_limit, ax - 10)
        px1 = min(right_limit, bx + 10)
        boxes.append((px0, y0, px1, y1))
    return boxes


def find_visor_center(
    img: Image.Image, box: Tuple[int, int, int, int], is_fly: bool
) -> Optional[Tuple[float, float]]:
    px = img.load()
    x0, y0, x1, y1 = box
    sy0 = y0
    sy1 = y0 + int((y1 - y0) * (0.65 if is_fly else 0.36))
    xs: List[int] = []
    ys: List[int] = []
    for y in range(sy0, sy1):
        for x in range(x0, x1 + 1):
            if is_fly and x < x0 + (x1 - x0) * 0.62:
                continue
            r, g, b = px[x, y]
            if b > 175 and g > 155 and r < 145 and (b - r) > 55:
                xs.append(x)
                ys.append(y)
    if len(xs) < 12:
        return None
    return (sum(xs) / len(xs), sum(ys) / len(ys))


def remove_bg_with_glow(crop: Image.Image, mode: str) -> Image.Image:
    """
    Remove charcoal background cleanly:
      1) Local border median bg estimation
      2) Outer border 4-connected BFS flood-fill (protects dark outlines)
      3) Enclosed flat 5x5 background pocket flood-fill (clears leg gaps & arcs)
      4) Bounded outward luminous glow un-premultiplication for thruster/muzzle flames
      5) Gentle 1-2px dark AA fringe feathering
    """
    rgb = crop.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    bg = estimate_border_bg(rgb)
    br, bg_g, bb = bg
    bg_lum = 0.299 * br + 0.587 * bg_g + 0.114 * bb

    # Precompute pixel channels for speed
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
        bg_row = b_grid[y]
        md = max_diff[y]
        ch = chroma[y]
        lm = lum[y]
        eu = euclid[y]
        for x in range(w):
            r, g, b = px[x, y]
            rg[x] = r
            gg[x] = g
            bg_row[x] = b
            dr = r - br
            dg = g - bg_g
            db = b - bb
            adr = -dr if dr < 0 else dr
            adg = -dg if dg < 0 else dg
            adb = -db if db < 0 else db
            m = adr if adr > adg else adg
            if adb > m:
                m = adb
            md[x] = m
            mx = r if r > g else g
            if b > mx:
                mx = b
            mn = r if r < g else g
            if b < mn:
                mn = b
            ch[x] = mx - mn
            lm[x] = 0.299 * r + 0.587 * g + 0.114 * b
            eu[x] = math.sqrt(dr * dr + dg * dg + db * db)

    is_bg = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()

    def can_flood_outer(x: int, y: int) -> bool:
        return max_diff[y][x] <= 13 and chroma[y][x] <= 10

    # Step 2: Seed outer border BFS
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
        if cx > 0 and not is_bg[cy][cx - 1] and can_flood_outer(cx - 1, cy):
            is_bg[cy][cx - 1] = True
            q.append((cx - 1, cy))
        if cx + 1 < w and not is_bg[cy][cx + 1] and can_flood_outer(cx + 1, cy):
            is_bg[cy][cx + 1] = True
            q.append((cx + 1, cy))
        if cy > 0 and not is_bg[cy - 1][cx] and can_flood_outer(cx, cy - 1):
            is_bg[cy - 1][cx] = True
            q.append((cx, cy - 1))
        if cy + 1 < h and not is_bg[cy + 1][cx] and can_flood_outer(cx, cy + 1):
            is_bg[cy + 1][cx] = True
            q.append((cx, cy + 1))

    # Step 3: Enclosed flat 5x5 background pocket detection (clear gaps inside legs/wings/arcs)
    pocket_seeds: List[Tuple[int, int]] = []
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
                pocket_seeds.append((x, y))

    for sx, sy in pocket_seeds:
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

    # Initialize output RGBA arrays
    out_r = [row[:] for row in r_grid]
    out_g = [row[:] for row in g_grid]
    out_b = [row[:] for row in b_grid]
    out_a = [[0 if is_bg[y][x] else 255 for x in range(w)] for y in range(h)]

    # Compute distance map from bg (up to 16px) for glow un-premultiplication & edge cleanup
    dist_bg = [[-1] * w for _ in range(h)]
    dq: deque[Tuple[int, int]] = deque()
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                dist_bg[y][x] = 0
                dq.append((x, y))

    def is_glow_pixel(x: int, y: int) -> bool:
        r, g, b = r_grid[y][x], g_grid[y][x], b_grid[y][x]
        # Must be brighter than background (never dark armor outlines)
        if lum[y][x] <= bg_lum + 3:
            return False
        if euclid[y][x] >= 120:
            return False
        if mode == "normal":
            return (b - r > 7) or (g - r > 6)
        else:
            # Enhanced armor has gold flames AND cyan helmet visor (keep visor opaque!)
            if b > 140 and g > 130 and r < 150:
                return False
            return (r - b > 9) or (g - b > 8 and r >= g - 15)

    # Bounded BFS strictly through glow pixels so solid armor is untouched
    while dq:
        cx, cy = dq.popleft()
        d = dist_bg[cy][cx]
        if d >= 16:
            continue
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and dist_bg[ny][nx] == -1:
                # Never enter dark outline pixels
                if lum[ny][nx] < bg_lum - 6:
                    continue
                if d == 0 or is_glow_pixel(nx, ny):
                    dist_bg[ny][nx] = d + 1
                    if is_glow_pixel(nx, ny):
                        dq.append((nx, ny))

    # Step 4: Smooth glow alpha + color un-premultiplication
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                continue
            d = dist_bg[y][x]
            if d > 0 and is_glow_pixel(x, y):
                e = euclid[y][x]
                if e < 98:
                    a = clamp((e - 10.0) / 76.0, 0.0, 1.0)
                    # Un-premultiply RGB against charcoal background
                    denom = max(a, 0.08)
                    nr = clamp((r_grid[y][x] - (1.0 - a) * br) / denom, 0.0, 255.0)
                    ng = clamp((g_grid[y][x] - (1.0 - a) * bg_g) / denom, 0.0, 255.0)
                    nb = clamp((b_grid[y][x] - (1.0 - a) * bb) / denom, 0.0, 255.0)
                    out_r[y][x] = int(nr)
                    out_g[y][x] = int(ng)
                    out_b[y][x] = int(nb)
                    out_a[y][x] = int(a * 255)

    # Step 5: Remove 1-2px charcoal AA fringe directly bordering alpha == 0
    edge_adjust: List[Tuple[int, int, int, int, int, int]] = []
    for y in range(h):
        for x in range(w):
            if is_bg[y][x] or out_a[y][x] < 255:
                continue
            neighbors_bg = 0
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and is_bg[ny][nx]:
                    neighbors_bg += 1
            if neighbors_bg == 0:
                continue
            e = euclid[y][x]
            l = lum[y][x]
            ch = chroma[y][x]
            # Charcoal anti-aliased fringe close to bg color
            if e < 24 and l <= bg_lum + 6 and ch <= 14:
                if e < 14 and l >= bg_lum - 7:
                    # Pure background halo pixel
                    edge_adjust.append((x, y, out_r[y][x], out_g[y][x], out_b[y][x], 0))
                else:
                    # Darken slightly toward black ink outline and feather alpha
                    scale = 0.45 if l < bg_lum - 3 else 0.7
                    na = int(clamp((e - 10.0) / 14.0, 0.35, 0.92) * 255)
                    edge_adjust.append(
                        (
                            x,
                            y,
                            int(out_r[y][x] * scale),
                            int(out_g[y][x] * scale),
                            int(out_b[y][x] * scale),
                            na,
                        )
                    )

    for x, y, r, g, b, a in edge_adjust:
        out_r[y][x] = r
        out_g[y][x] = g
        out_b[y][x] = b
        out_a[y][x] = a

    # Second subtle 1px fringe cleanup pass for remaining gray specks adjacent to newly cleared pixels
    cleanup2: List[Tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            if out_a[y][x] == 0:
                continue
            if euclid[y][x] < 18 and chroma[y][x] <= 10 and lum[y][x] > bg_lum - 8 and lum[y][x] < bg_lum + 6:
                adj = False
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and out_a[ny][nx] == 0:
                        adj = True
                        break
                if adj:
                    cleanup2.append((x, y))
    for x, y in cleanup2:
        out_a[y][x] = 0

    # Remove tiny isolated orphan specks (area <= 10px, e.g. JPEG compression dust)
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
                if len(comp) <= 10:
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


def find_muzzle_offset(shoot_f0: Image.Image, anchor_x: float, anchor_y: float) -> Tuple[float, float]:
    """Find opaque steel gun barrel tip from Shoot frame 0 (ignoring faint glow pixels)."""
    w, h = shoot_f0.size
    px = shoot_f0.load()
    y_start = int(h * 0.22)
    y_end = int(h * 0.44)
    best_x = 0
    ys_at_tip: List[int] = []
    for y in range(y_start, y_end):
        for x in range(w - 1, int(anchor_x), -1):
            r, g, b, a = px[x, y]
            # Require solid opaque barrel pixel, not bright glow flare
            if a > 220 and not (r > 200 and g > 170 and b < 130) and not (b > 200 and g > 190 and r < 140):
                if x > best_x:
                    best_x = x
                    ys_at_tip = [y]
                elif x >= best_x - 3:
                    ys_at_tip.append(y)
                break
    tip_y = sum(ys_at_tip) / len(ys_at_tip) if ys_at_tip else h * 0.30
    return (round(best_x - anchor_x + 2, 1), round(tip_y - anchor_y, 1))


def pack_frames(
    frames_data: List[dict], pad: int = 4, max_row_width: int = 1024
) -> Tuple[Image.Image, List[dict]]:
    """Shelf-pack extracted RGBA frames tightly into a single transparent atlas PNG."""
    # Sort by height desc for efficient packing while keeping index mapping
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


def process_sheet(mode: str, src_path: Path, out_png: Path) -> dict:
    print(f"\nProcessing {mode} sheet: {src_path.name}")
    img = Image.open(src_path).convert("RGB")
    bg = estimate_border_bg(img)
    print(f"  Border median BG: {bg}")

    all_frames: List[dict] = []
    anim_indices: Dict[str, List[int]] = {}
    shoot_f0_info = None

    for row in ROWS:
        name = row["name"]
        boxes = detect_row_frame_bounds(img, row, bg)
        is_fly = name == "fly"
        anim_indices[name] = []
        print(f"  Row '{name}': {len(boxes)} frames")

        for fi, box in enumerate(boxes):
            x0, y0, x1, y1 = box
            crop = img.crop((x0, y0, x1 + 1, y1 + 1))
            clean = remove_bg_with_glow(crop, mode)
            trimmed, tx0, ty0 = trim_alpha(clean, alpha_thresh=8, pad=2)

            # Determine sheet-space anchor X using cyan visor when visible (aligns Normal & Enhanced within 1px)
            visor = find_visor_center(img, box, is_fly=is_fly)
            if is_fly:
                default_cx = DEFAULT_FLY_CENTERS_6[fi]
                if visor is not None:
                    # Verified on Row 3 f0-f2: visor sits ~61px ahead of body center
                    anchor_sheet_x = visor[0] - 60.0
                else:
                    # Keep uniform slot progression matching f0-f2
                    anchor_sheet_x = default_cx
                anchor_sheet_y = float(row["foot_y"])
            elif name == "run":
                default_cx = DEFAULT_SLOT_CENTERS_8[fi]
                if visor is not None:
                    anchor_sheet_x = visor[0] - 25.0
                else:
                    anchor_sheet_x = default_cx
                anchor_sheet_y = float(row["foot_y"])
            else:
                default_cx = DEFAULT_SLOT_CENTERS_6[fi]
                if name == "shoot":
                    # Shoot stance leans forward slightly in f1-f4; anchor on body/back-foot
                    anchor_sheet_x = (visor[0] - 13.0) if (visor and fi == 0) else default_cx
                elif name == "melee":
                    # Melee leans forward in f4-f5; anchor steadily on stance center
                    anchor_sheet_x = (visor[0] - 13.0) if (visor and fi <= 2) else default_cx
                elif visor is not None:
                    anchor_sheet_x = visor[0] - 13.0
                else:
                    anchor_sheet_x = default_cx
                anchor_sheet_y = float(row["foot_y"])

            # Convert sheet-space anchor into trimmed frame-space
            local_ax = round(anchor_sheet_x - (x0 + tx0), 1)
            local_ay = round(anchor_sheet_y - (y0 + ty0), 1)

            idx = len(all_frames)
            fd = {
                "anim": name,
                "frame": fi,
                "img": trimmed,
                "w": trimmed.width,
                "h": trimmed.height,
                "anchorX": local_ax,
                "anchorY": local_ay,
            }
            all_frames.append(fd)
            anim_indices[name].append(idx)
            if name == "shoot" and fi == 0:
                shoot_f0_info = fd

    assert shoot_f0_info is not None
    stand_mx, stand_my = find_muzzle_offset(
        shoot_f0_info["img"], shoot_f0_info["anchorX"], shoot_f0_info["anchorY"]
    )
    print(f"  Measured stand muzzle offset from anchor: ({stand_mx}, {stand_my})")

    atlas, all_frames = pack_frames(all_frames, pad=4, max_row_width=1024)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(out_png, "PNG", optimize=True)
    print(f"  Saved atlas {out_png.name}: {atlas.size[0]}x{atlas.size[1]} ({out_png.stat().st_size // 1024} KB)")

    animations_json = {}
    for row in ROWS:
        name = row["name"]
        frames_out = []
        for idx in anim_indices[name]:
            fd = all_frames[idx]
            frames_out.append(
                {
                    "x": fd["atlas_x"],
                    "y": fd["atlas_y"],
                    "w": fd["w"],
                    "h": fd["h"],
                    "anchorX": fd["anchorX"],
                    "anchorY": fd["anchorY"],
                }
            )
        animations_json[name] = {
            "fps": row["fps"],
            "loop": row["loop"],
            "frames": frames_out,
        }

    return {
        "image": f"./assets/sprites/{out_png.name}",
        "width": atlas.width,
        "height": atlas.height,
        "muzzleOffset": {
            "standX": stand_mx,
            "standY": stand_my,
            "flyX": round(stand_mx + 6.0, 1),
            "flyY": -62.0,
        },
        "animations": animations_json,
        "_frames": all_frames,
        "_indices": anim_indices,
    }


def render_verification_sheet(normal_res: dict, enhanced_res: dict, out_path: Path) -> None:
    """Render side-by-side extracted frames on mid-blue sky & dark gothic stone with anchors."""
    samples = [
        ("idle", 0),
        ("run", 1),
        ("jump", 2),
        ("fly", 3),
        ("melee", 4),
        ("shoot", 3),
    ]
    cell_w = 240
    cell_h = 205
    cols = len(samples)
    rows_n = 4  # normal sky, normal stone, enhanced sky, enhanced stone
    canvas = Image.new("RGBA", (cols * cell_w, rows_n * cell_h), (20, 26, 38, 255))
    draw = ImageDraw.Draw(canvas)

    bg_configs = [
        ("normal", (62, 108, 162, 255), "NORMAL / SKY"),
        ("normal", (26, 29, 38, 255), "NORMAL / STONE"),
        ("enhanced", (62, 108, 162, 255), "ENHANCED / SKY"),
        ("enhanced", (26, 29, 38, 255), "ENHANCED / STONE"),
    ]

    for ri, (mode, bg_col, label) in enumerate(bg_configs):
        res = normal_res if mode == "normal" else enhanced_res
        ry = ri * cell_h
        draw.rectangle((0, ry, cols * cell_w, ry + cell_h), fill=bg_col)
        # Subtle stone blocks on stone rows
        if "STONE" in label:
            for by in range(ry, ry + cell_h, 32):
                offset = 0 if ((by // 32) % 2 == 0) else 28
                for bx in range(-offset, cols * cell_w, 56):
                    draw.rectangle(
                        (bx, by, bx + 54, by + 30),
                        outline=(45, 50, 62, 255),
                        fill=(31, 35, 46, 255),
                    )
        # Baseline floor line
        anchor_y = ry + cell_h - 24
        draw.line((0, anchor_y, cols * cell_w, anchor_y), fill=(110, 120, 140, 160), width=1)
        draw.text((8, ry + 6), label, fill=(240, 240, 240, 255))

        for ci, (anim_name, fi) in enumerate(samples):
            idx = res["_indices"][anim_name][fi]
            fd = res["_frames"][idx]
            cx = ci * cell_w + cell_w // 2
            paste_x = int(round(cx - fd["anchorX"]))
            paste_y = int(round(anchor_y - fd["anchorY"]))
            canvas.alpha_composite(fd["img"], (paste_x, paste_y))

            # Red crosshair at anchorX, anchorY
            draw.line((cx - 8, anchor_y, cx + 8, anchor_y), fill=(255, 55, 55, 255), width=2)
            draw.line((cx, anchor_y - 8, cx, anchor_y + 8), fill=(255, 55, 55, 255), width=2)

            # Green dot at muzzle on shoot row
            if anim_name == "shoot":
                mx = int(round(cx + res["muzzleOffset"]["standX"]))
                my = int(round(anchor_y + res["muzzleOffset"]["standY"]))
                draw.ellipse((mx - 4, my - 4, mx + 4, my + 4), fill=(40, 255, 110, 255))

            draw.text((ci * cell_w + 8, ry + cell_h - 18), f"{anim_name}[{fi}]", fill=(220, 230, 255, 255))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out_path, "PNG")
    print(f"\nSaved verification sheet: {out_path}")


def main() -> None:
    normal_src = RAW_DIR / "Normal_Armor_Character.jpeg"
    enhanced_src = RAW_DIR / "Enhanced_Armor_Character.jpeg"
    if not normal_src.exists() or not enhanced_src.exists():
        print("ERROR: Raw character sheets not found in assets_raw/", file=sys.stderr)
        sys.exit(1)

    normal_res = process_sheet("normal", normal_src, OUT_SPRITES_DIR / "player_normal.png")
    enhanced_res = process_sheet("enhanced", enhanced_src, OUT_SPRITES_DIR / "player_enhanced.png")

    # Strip internal PIL frames before writing JSON
    atlas_json = {
        "normal": {k: v for k, v in normal_res.items() if not k.startswith("_")},
        "enhanced": {k: v for k, v in enhanced_res.items() if not k.startswith("_")},
    }
    OUT_ATLAS_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_ATLAS_JSON.write_text(json.dumps(atlas_json, indent=2) + "\n", encoding="utf-8")
    print(f"Saved atlas JSON: {OUT_ATLAS_JSON}")

    render_verification_sheet(normal_res, enhanced_res, DEFAULT_VERIFY_PATH)


if __name__ == "__main__":
    main()
