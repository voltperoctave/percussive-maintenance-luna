#!/usr/bin/env python3
"""Prepare generated art for the game: trim the transparent margins (shared across each set of
animation frames so they stay aligned), scale to what the game draws, and cover-crop the
background to the playfield's shape. Needs Pillow (pip install pillow).

    python3 tools/prepare-sprites.py <folder of generated PNGs> [assets/sprites]

Originals are never modified. Sprite names are listed in assets/sprites/SPRITES.md.
"""
import sys
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1]).expanduser()
DST = Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'assets' / 'sprites')

# Frames that must share one crop so they don't jump between frames.
GROUPS = {
    'tape': ['tape-a', 'tape-b', 'tape-hit'], 'comp': ['comp-a', 'comp-b', 'comp-hit'],
    'rack': ['rack-a', 'rack-b', 'rack-hit'], 'tube': ['tube-a', 'tube-b', 'tube-hit'],
    'client': ['client-a', 'client-b', 'client-hit', 'client-defeated'],
    'player': ['player-idle', 'player-throw', 'player-hit'],
    'explosion': ['explosion-1', 'explosion-2', 'explosion-3', 'explosion-4'],
    'gobo': ['gobo-1', 'gobo-2', 'gobo-3', 'gobo-4'],
}
# Longest side after trimming: about 4x the size drawn, for sharp Retina rendering.
MAX = {'client': 640, 'player': 420, 'tape': 256, 'comp': 256, 'rack': 256, 'tube': 256,
       'explosion': 256, 'gobo': 320, 'life-icon': 128, 'mic': 160, 'note': 128, 'tape-loop': 128,
       'vu-needle': 128, 'spark': 128, 'pu-coffee': 160, 'pu-gaffer': 160, 'pu-cable': 160, 'pu-talkback': 160,
       'title': 1200, 'game-over': 1000, 'avatar': 512}
PLAYFIELD = (600, 660)   # background is cover-cropped to this shape, at 2x
PAD = 4                  # keep a few pixels around the art so outlines aren't clipped

def bbox(img):
    return img.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()

def union(boxes):
    boxes = [b for b in boxes if b]
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))

def fit(img, longest):
    w, h = img.size
    k = min(1.0, longest / max(w, h))
    return img if k == 1.0 else img.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)

def save(img, name):
    DST.mkdir(parents=True, exist_ok=True)
    img.save(DST / f'{name}.png', optimize=True)

def main():
    done = set()
    for group, names in GROUPS.items():
        imgs = {n: Image.open(SRC / f'{n}.png').convert('RGBA') for n in names if (SRC / f'{n}.png').exists()}
        if not imgs:
            continue
        x0, y0, x1, y1 = union([bbox(i) for i in imgs.values()])
        W, H = next(iter(imgs.values())).size
        box = (max(0, x0 - PAD), max(0, y0 - PAD), min(W, x1 + PAD), min(H, y1 + PAD))
        for n, img in imgs.items():
            save(fit(img.crop(box), MAX[group]), n)
            done.add(n)
    for path in sorted(SRC.glob('*.png')):
        n = path.stem
        if n in done:
            continue
        img = Image.open(path).convert('RGBA')
        if n == 'background':
            tw, th = PLAYFIELD[0] * 2, PLAYFIELD[1] * 2
            k = max(tw / img.width, th / img.height)
            img = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
            left, top = (img.width - tw) // 2, (img.height - th) // 2
            save(img.crop((left, top, left + tw, top + th)).convert('RGB'), n)
        elif n == 'avatar':
            save(fit(img, MAX[n]), n)  # stays square: it is also the Add On icon
        else:
            b = bbox(img)
            if b:
                img = img.crop((max(0, b[0] - PAD), max(0, b[1] - PAD), min(img.width, b[2] + PAD), min(img.height, b[3] + PAD)))
            save(fit(img, MAX.get(n, 256)), n)
        done.add(n)
    print(f'{len(done)} sprites written to {DST}')

if __name__ == '__main__':
    main()
