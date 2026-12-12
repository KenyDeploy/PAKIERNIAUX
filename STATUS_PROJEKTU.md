# Status Pakierni

## Pakiernia 2.1.0 Performance Update

Gałąź `codex/pakiernia-2-1` wywodzi się z produkcyjnego tagu `v2.0.0` i commita `9a990b2`. Pięć nowych funkcji korzysta z istniejących danych konta.

- Aktywny trening porównuje zatwierdzoną serię z odpowiednim rzeczywistym wierszem poprzedniego treningu. Wskazuje brak odpowiednika i pokazuje RIR oraz różnicę objętości, gdy znane są oba obciążenia.
- Mapa mięśni i zamienniki korzystają ze wspólnych metadanych 72 ćwiczeń. Pola własnych ćwiczeń zapisują się w istniejącym snapshocie konta. Prywatne zdjęcia i oryginalne atlasy pozostają w dotychczasowych ścieżkach.
- Analiza sylwetki korzysta z zapisanych pomiarów, posiłków i sesji. Średnia 7-dniowa używa co najmniej dwóch faktycznych pomiarów. Raport GPT zawiera zagregowane dane analizy, rekordy i zaangażowanie mięśni.
- Rekordy są wyliczane z historii, bez oddzielnej tabeli i bez przyznawania dodatkowego XP. Rekordy serii w aktywnej sesji są prowizoryczne; objętość całej sesji liczy się po jej zapisaniu. Edycja, usunięcie i przywrócenie aktualizują wyniki według źródła.
- Nowe pola są opcjonalne. Wydanie korzysta z dotychczasowej synchronizacji rewizyjnej Supabase i nie wymaga migracji SQL.

Główne próby uruchamiają `npm test`, `tests/performance-update.mjs` i `tests/pwa-update.mjs`. Buildy porównawcze oraz zrzuty odbiorowe są przygotowywane poza repozytorium. Procedura publikacji i cofnięcia jest w [dokumentacji wydania](docs/PAKIERNIA_2_RELEASE.md#pakiernia-210).

Gałąź robocza `codex/pakiernia-2-lite`. Graphite Teal Lite stosuje dwa wzorce użytkownika do ekranu Dziś i sesji oraz wspólne powierzchnie, odstępy i separatory do pozostałych modułów. Punktem wyjścia jest `791395c`. Zweryfikowany bundle przed zmianą zapisano w katalogu roboczym poza repozytorium.

- Dziś korzysta z rzeczywistych danych planu, tygodnia, żywienia, masy i nawodnienia. Rozbudowana regularność, woda, kalendarz i XP są dostępne w Progresie.
- Aktywny trening ma oryginalny, pełny kadr obok nazwy, zwijaną listę wyników, kompaktową przerwę i jeden otwarty edytor. Zapis przygotowuje szkic do celu i nie zwiększa wyniku o niezatwierdzony wiersz. Edycja zatwierdzonej serii nie zmienia przerwy.
- Baza zachowuje filtry w rozwijanej sekcji. Plany i raporty zachowują dotychczasowe operacje, a eksport raportu jest w kontekstowej sekcji.
- Fotoatlasy, modele, formaty danych, motywy, projekty Supabase i produkcyjne wdrożenie poza zakresem zmian.

## Final Polish 02

Poprzednie zatwierdzone serie są wyświetlane osobno od podpowiedzi bieżącego szkicu. Nowy wspólny katalog służy do przeglądu, planów i zamiany; parametry, notatka stała i zdjęcie są w odrębnym trybie edycji. Zakończenie przerwy poprzedniego ćwiczenia jest dostępne bez przechodzenia do ustawień timera. Główny scenariusz regresji: tests/final-polish02.mjs.

Wznowienie prac i ustawienie testów opisano w `docs/PAKIERNIA_AUDYT02_ODBIOR.md`. Użyj `npm test`, `npm run build` i lokalnego Preview. Scenariusz `tests/graphite-lite.mjs` sprawdza realny zapis 1/4/8 serii oraz zachowanie wyników. Odbiór fizycznego iPhone'a i test hostowanych usług pozostają osobnymi krokami przed publikacją. Plan publikacji i wycofania jest w `docs/PAKIERNIA_2_RELEASE.md`.
