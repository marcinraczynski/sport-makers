# sportmakers.pl – one-pager

Statyczny HTML/CSS/JS według `design/V8.html` i `design/brief.md`.

## Struktura
- `index.html` – strona
- `polityka-prywatnosci.html` – polityka prywatności; miejsca `<mark class="todo">` trzeba uzupełnić przed startem
- `assets/js/w-grze.js` – sekcja „Zobacz swoją markę w grze” (WebGL2)
- `assets/css/main.css` – wszystkie style (tokeny na górze pliku)
- `assets/js/main.js` – menu, animacje, suwak, oś czasu, formularz
- `assets/js/vendor/` – GSAP 3.12.5 + ScrollTrigger (lokalnie)
- `assets/fonts/` – Barlow Condensed (kursywa 700 i 800, tylko nagłówki) i Inter, woff2, latin + latin-ext
- `assets/img/` – logo, przecięte O, zdjęcia (oryginały + WebP/AVIF 800/1400/2200), ikony karty `ikona-sportmakers*` (po zmianie wyglądu zmienić też nazwę pliku, bo przeglądarki długo pamiętają starą), og-image
- `tools/build-images.py` – generuje WebP/AVIF; uruchom ponownie po podmianie zdjęć (`python3 tools/build-images.py`)

## Podgląd lokalny
`python3 -m http.server` w tym katalogu i otwórz http://localhost:8000 (fonty nie ładują się z `file://`).

## Sekcja „Zobacz swoją markę w grze” (`#w-grze`)
- Siedem scen: loft, mecz, tenis, golf, taras, billboard, gala. Opis pól i efektów jest na górze `assets/js/w-grze.js`.
- Każda scena to zdjęcie `gra-*.webp` i mapa `gra-*-mapa.webp`. Buduje je `tools/build-w-grze.py`.
- Obraz nie reaguje na kursor i się nie wygina. Logo gościa nie opuszcza przeglądarki, a nazwa przechodzi do pola „Firma lub organizacja”.
