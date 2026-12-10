# Pakiernia 2.0 · publikacja i cofnięcie

Gałąź codex/pakiernia-2-lite bazuje na b66812fba7e937a9c6ae4f4812c12910defce6d1. Podgląd Vercel działa w lokalnym trybie urządzenia. Funkcje zapisują rzeczywiste wpisy z formularzy w danej przeglądarce. Publikacja pod adresem produkcyjnym wymaga osobnej akceptacji po próbie na fizycznym iPhonie.

## Przed publikacją

1. Zapisz identyfikator bieżącego wdrożenia i dokładny SHA na GitHub. Sprawdź podgląd w Safari i po dodaniu do ekranu początkowego. Uzyskaj zgodę obejmującą migrację, scalenie i wdrożenie.
2. Przed oknem migracji pozwól użytkownikom zsynchronizować urządzenia. Uzgodnij szyfrowane miejsce docelowe kopii. W projekcie Pakiernia wykonaj eksport danych, Auth, schematu, grantów, polityk, funkcji i metadanych Storage. Osobno skopiuj binaria bucketów z manifestem i hashami. [Kopie Supabase](https://supabase.com/docs/guides/platform/backups) · [Pobieranie obiektów Storage](https://supabase.com/docs/guides/storage/management/download-objects)
3. Odtwórz kopię w izolacji. Porównaj liczby i klucze rekordów, właścicieli, odwołania do plików i hash próbek. Przećwicz trzy migracje w kolejności revisioned_sync, progress_photo_storage, guard_legacy_relationships. Skrypt products_access pozostaje osobnym krokiem. Przed wybraniem private lub public_read ustal legalnych odbiorców tabeli i uzgodnij dostęp ewentualnych integracji zapisujących.
4. W uzgodnionym oknie przełącz schemat i klienta. Pierwsza migracja odbiera staremu klientowi możliwość bezwarunkowego zapisu snapshotu. Nowy klient pozwala zachować lokalną wersję lub wersję z chmury w przypadku konfliktu z dawnym urządzeniem. Sprawdź na kontach testowych zapis, dwa równoczesne urządzenia, odłączenie sieci i ponowne połączenie oraz prywatność zdjęć.
5. Scal zatwierdzoną gałąź do main i potwierdź dokładny SHA na domenie pakierniaux.vercel.app. Porównaj liczbę rekordów, powiązania i mapowania zdjęć. Weryfikuj błędy synchronizacji i wykorzystanie Storage po przełączeniu.

## Cofnięcie

Cofnięcie Vercel pozostawia schemat w bieżącym stanie. Poprzedni klient zachowa ścieżkę odczytu, lecz próba zapisu starego snapshotu będzie odrzucona po zmianie grantów. Preferowana jest wersja naprawcza klienta zgodna z chronionym zapisem.

Przed cofnięciem bazy zatrzymaj mutacje i zabezpiecz dane oraz zdjęcia powstałe od momentu backupu. Przywróć kopię w izolacji i porównaj ją z późniejszymi wpisami, w tym z lokalnym cache po konflikcie. Przywrócenie produkcyjnej bazy lub cofnięcie grantów wymaga potwierdzenia właściciela.
