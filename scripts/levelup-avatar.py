"""Pixel-art avatar for the Level Up theme, made from public/portrait.jpg.
Usage: python3 scripts/levelup-avatar.py public/portrait.jpg public/media/levelup-avatar.png 72 20
(writes the 72x72 sprite and an 8x preview *-big.png next to it; delete the preview)."""
import sys
from collections import deque
from PIL import Image, ImageEnhance, ImageFilter
src, out, N, K = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
im = Image.open(src).convert('RGB')
W, H = im.size
px = im.load()
# background = near-white, flood-filled from the top/left/right edges (keeps the white shirt)
def bg(c):
    r, g, b = c
    return min(r, g, b) > 228 and max(r, g, b) - min(r, g, b) < 22
mask = [[False]*W for _ in range(H)]
q = deque()
for x in range(W): q.append((x, 0))
for y in range(H): q.append((0, y)); q.append((W-1, y))
while q:
    x, y = q.popleft()
    if x < 0 or y < 0 or x >= W or y >= H or mask[y][x] or not bg(px[x, y]): continue
    mask[y][x] = True
    q.extend(((x+1, y), (x-1, y), (x, y+1), (x, y-1)))
alpha = Image.new('L', (W, H))
alpha.putdata([0 if mask[y][x] else 255 for y in range(H) for x in range(W)])
alpha = alpha.filter(ImageFilter.MinFilter(9))
CROP = (70, 30, 650, 610)
im = im.crop(CROP); alpha = alpha.crop(CROP)
im = im.filter(ImageFilter.UnsharpMask(radius=4, percent=70, threshold=2))
# a little punch so the posterized colours read like a game sprite
im = ImageEnhance.Contrast(im).enhance(1.08)
im = ImageEnhance.Color(im).enhance(1.2)
small = im.resize((N, N), Image.Resampling.LANCZOS)
# tame the shiny cheek/forehead highlights: warm, bright pixels drop to mid skin (the shirt is neutral, untouched)
sp = small.load()
for yy in range(N):
    for xx in range(N):
        r, g, b = sp[xx, yy]
        lum = 0.3*r + 0.59*g + 0.11*b
        if r - b > 28 and lum > 150:
            k = 150 / lum
            sp[xx, yy] = (int(r*k*1.04), int(g*k), int(b*k))
a = alpha.resize((N, N), Image.Resampling.BOX).point(lambda v: 255 if v > 150 else 0)
pal = small.quantize(colors=K, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
rgba = pal.convert('RGBA')
rgba.putalpha(a)
# 1-px black outline around the silhouette (bottom edge open: the body runs off the frame)
P = rgba.load()
A = a.load()
for y in range(N):
    for x in range(N):
        if A[x, y]: continue
        if any(0 <= x+dx < N and 0 <= y+dy < N and A[x+dx, y+dy] for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))):
            P[x, y] = (0, 0, 0, 255)
rgba.save(out, optimize=True)
rgba.resize((N*8, N*8), Image.Resampling.NEAREST).save(out.replace('.png', '-big.png'))
