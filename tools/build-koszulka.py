"""Warstwa rękawów i karczku koszulki (sekcja „Zobacz swoją markę w grze”).
Użycie: python3 tools/build-koszulka.py kadr-1600x1440.png assets/img/gra-koszulka-rekawy.webp
Wynik: rozjaśniona faktura materiału z przezroczystością; kolor nakłada CSS (mask + multiply)."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

P = [(703,643),(720,629),(735,622),(752,619),(785,620),(808,624),(832,633),(846,651),(870,666),(900,680),(935,690),(965,700),(985,712),(1000,723),(1017,744),(1032,770),(1048,804),(1065,836),(1080,866),(1097,895),
     (1060,914),(1020,938),(996,955),(985,940),(975,920),(966,895),(958,876),(953,880),(955,850),(957,820),(955,795),(930,775),(900,752),(870,735),(840,715),(820,696),(797,678),(774,660),(750,670),(715,688),(680,706),(640,726),(600,746),(585,755),(576,765),(574,800),(575,840),(582,875),(587,902),
     (565,904),(530,898),(505,890),(484,878),(498,845),(510,818),(524,785),(532,760),(540,728),(550,712),(565,701),(583,692),(592,682),(625,680),(650,672),(678,663),(695,650)]
im = Image.open(sys.argv[1]).convert('RGB')
m = Image.new('L', (im.width * 2, im.height * 2))
ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in P], fill=255)
m = m.resize(im.size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(1))
lum = np.asarray(im.convert('L')).astype(float)
t = np.clip(95 + lum * 2.4, 0, 255).astype('uint8')
Image.fromarray(np.dstack([t, t, t, np.asarray(m)])).save(sys.argv[2], quality=82, method=6)
