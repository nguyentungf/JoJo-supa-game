"""Sprite strip chroma-key removal, connected-component slicing, and bottom-center pivot locker."""

import argparse
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

CROUCH_STATES = {"crouch", "block_low", "hitstun_low", "2L", "2M"}
AIR_STATES = {"jump_n", "jump_f", "jump_b", "jL", "jM", "jH", "hitstun_air"}
KNOCKDOWN_STATES = {"knockdown", "ko"}
TALL_APEX_STATES = {"2H", "victory", "super_3"}


def remove_green_bg(img: Image.Image) -> Image.Image:
    """Remove #00FF00 chroma-key background via edge flood-fill + fringe cleanup."""
    rgba = np.array(img.convert("RGBA"))
    h, w, _ = rgba.shape
    r = rgba[:, :, 0].astype(np.int16)
    g = rgba[:, :, 1].astype(np.int16)
    b = rgba[:, :, 2].astype(np.int16)

    max_rb = np.maximum(r, b)
    is_green = (g > 115) & ((g - max_rb) > 35)

    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_green[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_green[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        rgba[cy, cx, 3] = 0
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_green[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = rgba[:, :, 3]
    enclosed_green = (alpha > 0) & (g > 140) & ((g - max_rb) > 55)
    rgba[enclosed_green, 3] = 0

    alpha = rgba[:, :, 3]
    pad = np.pad(alpha == 0, 1, mode="constant", constant_values=True)
    adj_bg = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    fringe = (alpha > 0) & adj_bg & (g > 95) & ((g - max_rb) > 22)
    rgba[fringe, 3] = 0

    alpha = rgba[:, :, 3]
    pad = np.pad(alpha == 0, 1, mode="constant", constant_values=True)
    adj_bg = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    tint = (alpha > 0) & adj_bg & (g > max_rb) & (g > 40)
    rgba[tint, 1] = max_rb[tint].clip(0, 255).astype(np.uint8)

    return Image.fromarray(rgba)


def extract_frames_by_components(rgba_img: Image.Image, expected_n: int):
    """Segment N separate poses left-to-right using 8-connected components."""
    arr = np.array(rgba_img)
    fg = arr[:, :, 3] > 0
    h, w = fg.shape

    labels = np.zeros((h, w), dtype=np.int32)
    comps = []
    lbl = 0
    for y in range(h):
        for x in range(w):
            if fg[y, x] and labels[y, x] == 0:
                lbl += 1
                q: deque[tuple[int, int]] = deque([(y, x)])
                labels[y, x] = lbl
                miny = maxy = y
                minx = maxx = x
                area = 0
                sumx = 0
                while q:
                    cy, cx = q.popleft()
                    area += 1
                    sumx += cx
                    if cy < miny:
                        miny = cy
                    if cy > maxy:
                        maxy = cy
                    if cx < minx:
                        minx = cx
                    if cx > maxx:
                        maxx = cx
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            if dy == 0 and dx == 0:
                                continue
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and labels[ny, nx] == 0:
                                labels[ny, nx] = lbl
                                q.append((ny, nx))
                comps.append([lbl, area, miny, minx, maxy + 1, maxx + 1, sumx / area])

    comps = [c for c in comps if c[1] >= 40]
    comps.sort(key=lambda c: c[1], reverse=True)
    if len(comps) < expected_n:
        cell_w = w // expected_n
        frames = [
            rgba_img.crop((i * cell_w, 0, (i + 1) * cell_w if i < expected_n - 1 else w, h))
            for i in range(expected_n)
        ]
        return frames, f"grid_fallback (comps={len(comps)} < {expected_n})"

    majors = comps[:expected_n]
    minors = comps[expected_n:]
    majors.sort(key=lambda c: c[6])

    groups = [[m[0]] for m in majors]
    for m in minors:
        mx = m[6]
        best_i = min(range(expected_n), key=lambda i: abs(mx - majors[i][6]))
        groups[best_i].append(m[0])

    frames = []
    for g_ids in groups:
        mask = np.isin(labels, g_ids)
        ys, xs = np.where(mask)
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        sub = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
        sub_mask = mask[y0:y1, x0:x1]
        sub[sub_mask] = arr[y0:y1, x0:x1][sub_mask]
        frames.append(Image.fromarray(sub))
    return frames, "components_ok"


def place_frames_on_canvas(
    frames: list[Image.Image],
    state_id: str,
    canvas_w: int = 192,
    canvas_h: int = 192,
) -> list[Image.Image]:
    """Scale frames uniformly per state and lock bottom-center stance pivot."""
    bboxes = [f.getbbox() for f in frames]
    trimmed = [f.crop(b) if b else Image.new("RGBA", (1, 1), (0, 0, 0, 0)) for f, b in zip(frames, bboxes)]

    heights = [im.height for im in trimmed]
    widths = [im.width for im in trimmed]
    max_h = max(heights) if heights else 1

    if state_id in CROUCH_STATES:
        target_h = 104
    elif state_id in AIR_STATES:
        target_h = 122
    elif state_id in KNOCKDOWN_STATES:
        target_h = 138 if max_h >= max(widths) else int(round(138 * max_h / max(widths)))
    elif state_id in TALL_APEX_STATES:
        target_h = 160 if max_h > heights[0] * 1.18 else 136
    else:
        target_h = 136

    scale = target_h / max(max_h, 1)
    max_scaled_w = max(w * scale for w in widths)
    if max_scaled_w > canvas_w - 8:
        scale = min(scale, (canvas_w - 8) / max(widths))

    pivot_x = canvas_w // 2
    out_frames = []
    for im in trimmed:
        nw = max(1, int(round(im.width * scale)))
        nh = max(1, int(round(im.height * scale)))
        resized = im.resize((nw, nh), Image.Resampling.NEAREST)

        arr = np.array(resized)
        bot_start = max(0, int(nh * 0.78))
        _, fxs = np.where(arr[bot_start:, :, 3] > 0)
        if len(fxs) > 0:
            foot_mid_x = int((int(fxs.min()) + int(fxs.max())) // 2)
        else:
            foot_mid_x = nw // 2

        paste_x = max(2, min(canvas_w - nw - 2, pivot_x - foot_mid_x))
        paste_y = max(4, canvas_h - 14 - nh) if state_id in AIR_STATES else max(2, canvas_h - nh)

        canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        canvas.paste(resized, (paste_x, paste_y), resized)
        out_frames.append(canvas)

    return out_frames


def process_strip(
    strip_paths: list[str],
    strip_counts: list[int],
    out_dir: str,
    state_id: str,
    canvas_w: int = 192,
    canvas_h: int = 192,
):
    all_raw = []
    modes = []
    for sp, cnt in zip(strip_paths, strip_counts):
        cleaned = remove_green_bg(Image.open(sp))
        frames, mode = extract_frames_by_components(cleaned, cnt)
        all_raw.extend(frames)
        modes.append(mode)

    final_frames = place_frames_on_canvas(all_raw, state_id, canvas_w=canvas_w, canvas_h=canvas_h)
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    for i, fr in enumerate(final_frames, 1):
        fr.save(out / f"{i:02d}.png")
    return len(final_frames), modes


def main():
    parser = argparse.ArgumentParser(description="Slice chroma-key sprite strips into pivot-locked PNG frames.")
    parser.add_argument("--char", required=True, help="Character ID (e.g., jonathan, dio)")
    parser.add_argument("--state", required=True, help="State ID (e.g., 2L, special_1)")
    parser.add_argument("--inputs", nargs="+", required=True, help="Input strip path(s) in frame order")
    parser.add_argument("--counts", nargs="+", type=int, required=True, help="Frame count per input strip")
    parser.add_argument("--width", type=int, default=192, help="Canvas width (192 standard, 256 extended)")
    parser.add_argument("--height", type=int, default=192, help="Canvas height (192)")
    args = parser.parse_args()

    out_dir = Path("assets") / "character" / args.char / args.state
    n, modes = process_strip(args.inputs, args.counts, str(out_dir), args.state, args.width, args.height)
    print(f"{args.char}/{args.state}: {n} PNGs written to {out_dir} (canvas={args.width}x{args.height}, mode={modes})")


if __name__ == "__main__":
    main()
