# Pakiernia 2.0 — lokalny podgląd UX

Podgląd jest osobnym wejściem React/Vite. Używa zasobów aktualnego `main`, renderera atlasów zgodnego z istniejącym mapowaniem, modelu sylwetki z punktami i komponentu wykresu. Przykładowe dane żyją w pamięci zakładki. Podgląd nie importuje modułu Supabase ani service workera. Zapis serii, edycja planów, posiłki, zdjęcia wybrane do porównania oraz raporty działają w obrębie demonstracji.

Uruchom w katalogu repozytorium po `npm ci`.

```powershell
node node_modules/vite/bin/vite.js --config ux-preview/vite.config.js --host 127.0.0.1 --port 4182 --strictPort
```

Otwórz [podgląd lokalny](http://127.0.0.1:4182/). Wybierz ustawienia w nagłówku, aby porównać Ice Blue, Emerald i Electric Lime na tych samych ekranach. Odświeżenie przywraca dane demonstracyjne. Kompilacja osobnego wejścia działa poleceniem `node node_modules/vite/bin/vite.js build --config ux-preview/vite.config.js --outDir ../dist-ux-preview`.

Porównanie z aktualną aplikacją korzysta z tej samej próbki planów, katalogu, treningów, pomiarów i wody. Bazę uruchom na porcie 4180 w kopii bez plików `.env*` zawierających wartości oraz bez zmiennych Supabase. `verify.mjs` oczekuje obu adresów, lokalnego Playwright i zmiennych `PLAYWRIGHT_MODULE` oraz odpowiednio `CHROMIUM_PATH` lub `PLAYWRIGHT_BROWSERS_PATH`. Ustaw `BROWSER_ENGINE=webkit` dla WebKit. Opcjonalne `CAPTURE_DIR` wyznacza miejsce na zrzuty Chromium, a `MAP_PATH` miejsce zapisu mapy zdjęć.

Dokumentacja etapu jest w [audycie](AUDYT.md) i [rejestrze funkcji](REJESTR_FUNKCJI.md).
