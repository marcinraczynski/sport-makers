# sportmakers.pl – one-pager

Statyczny HTML/CSS/JS według `design/V8.html` i `design/brief.md`.

## Struktura
- `index.html` – strona
- `assets/css/main.css` – wszystkie style (tokeny na górze pliku)
- `assets/js/main.js` – menu, animacje, suwak, oś czasu, formularz
- `assets/js/vendor/` – GSAP 3.12.5 + ScrollTrigger (lokalnie)
- `assets/fonts/` – Barlow Condensed (kursywa 700 i 800, tylko nagłówki) i Inter, woff2, latin + latin-ext
- `assets/img/` – logo, przecięte O, zdjęcia (oryginały + WebP/AVIF 800/1400/2200), favicon, og-image
- `tools/build-images.py` – generuje WebP/AVIF; uruchom ponownie po podmianie zdjęć (`python3 tools/build-images.py`)

## Podgląd lokalny
`python3 -m http.server` w tym katalogu i otwórz http://localhost:8000 (fonty nie ładują się z `file://`).

## Sekcja „Zobacz swoją markę w grze” (`#w-grze`)
- Nazwa i kolor wpisane przez gościa trafiają na koszulkę, telebim i ekran telefonu (`[data-brand]`, zmienne `--brand` / `--on-brand`). Nazwa przechodzi też do pola „Firma lub organizacja” w formularzu.
- Każda scena ma stały układ współrzędnych zdjęcia (szerokość 1600), JS tylko ją skaluje i kadruje (`data-x`, `data-y`, `data-zoom`). Perspektywa telebimu i telefonu to gotowe `matrix3d` w HTML: po zmianie zdjęcia trzeba je policzyć od nowa.
- Zdjęcia: darmowa kolekcja Adobe Stock 351266669, 393242198, 1216697688. Rękawy koszulki: `tools/build-koszulka.py`.
