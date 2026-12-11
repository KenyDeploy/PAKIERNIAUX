# Status Pakierni 2.0

Gałąź robocza `codex/pakiernia-2-lite`. Graphite Teal Lite stosuje dwa wzorce użytkownika do ekranu Dziś i sesji oraz wspólne powierzchnie, odstępy i separatory do pozostałych modułów. Punktem wyjścia jest `791395c`. Zweryfikowany bundle przed zmianą zapisano w katalogu roboczym poza repozytorium.

- Dziś korzysta z rzeczywistych danych planu, tygodnia, żywienia, masy i nawodnienia. Rozbudowana regularność, woda, kalendarz i XP są dostępne w Progresie.
- Aktywny trening ma oryginalny, pełny kadr obok nazwy, zwijaną listę wyników, kompaktową przerwę i jeden otwarty edytor. Zapis przygotowuje szkic do celu i nie zwiększa wyniku o niezatwierdzony wiersz. Edycja zatwierdzonej serii nie zmienia przerwy.
- Baza zachowuje filtry w rozwijanej sekcji. Plany i raporty zachowują dotychczasowe operacje, a eksport raportu jest w kontekstowej sekcji.
- Fotoatlasy, modele, formaty danych, motywy, projekty Supabase i produkcyjne wdrożenie poza zakresem zmian.

Wznowienie prac i ustawienie testów opisano w `docs/PAKIERNIA_AUDYT02_ODBIOR.md`. Użyj `npm test`, `npm run build` i lokalnego Preview. Scenariusz `tests/graphite-lite.mjs` sprawdza realny zapis 1/4/8 serii oraz zachowanie wyników. Odbiór fizycznego iPhone'a i test hostowanych usług pozostają osobnymi krokami przed publikacją. Plan publikacji i wycofania jest w `docs/PAKIERNIA_2_RELEASE.md`.
