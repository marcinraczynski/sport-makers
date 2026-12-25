"""Zdjęcia do sekcji „Zobacz swoją markę w grze”.
Użycie: python3 tools/build-w-grze.py <folder ze zdjęciami ze stocku> <alpha.npy zawodnika> assets/img
alpha.npy: maska zawodnika w rozmiarze oryginału (model ISNet, 0–1).
Tworzy: tło stadionu bez krawędzi zawodnika, zawodnika z przezroczystością i telebim po zmroku."""
import sys
import cv2
import numpy as np
from PIL import Image

src, alpha, out = sys.argv[1:4]
rd = lambda n: cv2.imread(f'{src}/{n}')
def save(a, name, w, q=80):
    im = Image.fromarray(cv2.cvtColor(a, cv2.COLOR_BGRA2RGBA if a.shape[2] == 4 else cv2.COLOR_BGR2RGB))
    if w and w < im.width: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(f'{out}/{name}', quality=q, method=6); print(name, im.size)

# 1. Koszulka: zawodnik osobno, stadion osobno
im = rd('351266669-koszulka.jpg'); A = np.load(alpha)
ball = np.zeros(A.shape, 'uint8'); cv2.ellipse(ball, (2217, 1677), (108, 112), 0, 0, 360, 255, -1)
A = np.maximum(A, cv2.GaussianBlur(ball, (0, 0), 1.5) / 255.)
A = np.clip((A - .06) / .88, 0, 1)
x0, x1, y0 = 1380, 2480, 640
s = .5
hole = cv2.dilate((cv2.resize(A, None, fx=s, fy=s) > .02).astype('uint8') * 255, np.ones((11, 11)))
hole[-1:] = 0
bg = cv2.inpaint(cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), hole, 6, cv2.INPAINT_TELEA)
bg = cv2.resize(bg, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC)
m = cv2.GaussianBlur(cv2.resize(hole, (im.shape[1], im.shape[0])), (0, 0), 2)[..., None] / 255.
save((bg * m + im * (1 - m)).astype('uint8'), 'gra-stadion.webp', 2600, 76)
save(np.dstack([im, (A * 255).astype('uint8')])[y0:, x0:x1], 'gra-zawodnik.webp', None, 84)

# 2. Telebim: ta sama scena po zmroku
im = rd('393242198-telebim.jpg').astype('float32') / 255; H, W = im.shape[:2]; f = W / 1500
board = np.zeros((H, W), 'uint8')
cv2.fillPoly(board, [np.int32(np.array([(520,123),(592,98),(1216,309),(1241,811),(1100,800),(1100,860),(480,768),(526,732)]) * f)], 255)
yy, xx = np.mgrid[0:H, 0:W].astype('float32'); xx /= f; yy /= f
rail = np.interp(xx[0], [0, 520, 1100, 1500], [585, 700, 800, 836])   # linia barierki: wyżej jest niebo
seat = np.interp(xx[0], [0, 400, 1100, 1500], [686, 762, 858, 896])
sky = np.clip((rail[None] + (seat - rail)[None] - yy) / 3, 0, 1) * (1 - cv2.GaussianBlur(board, (0, 0), 1.2) / 255.)
g = im.mean(2, keepdims=True); im = g + (im - g) * .55                      # mniej jaskrawe flagi i krzesełka
ref = cv2.GaussianBlur(cv2.erode(cv2.dilate(im.mean(2), np.ones((61, 61))), np.ones((61, 61))), (0, 0), 60)[..., None]
t = np.clip(yy / 830, 0, 1)[..., None]
c = lambda h: np.array([int(h[i:i + 2], 16) for i in (4, 2, 0)], 'float32') / 255
night = c('0A1230') * (1 - t) ** 1.3 + c('2A4A86') * t ** 1.6 + c('0F1D47') * (t * (1 - t) * 1.6)
skyimg = np.clip(im / ref, 0, 1.05) ** 1.5 * night
rest = im ** 1.25 * np.array([.50, .36, .30], 'float32')
o = skyimg * sky[..., None] + rest * (1 - sky[..., None])
o += np.random.default_rng(1).normal(0, .006, (H, W, 1))
save((np.clip(o, 0, 1) * 255).astype('uint8'), 'gra-telebim.webp', 2400, 78)
