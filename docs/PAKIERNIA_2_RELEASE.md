# Pakiernia 2.0.0 Graphite Teal Lite

## Pakiernia 2.1.0

Kod bazowy to [tag `v2.0.0`](https://github.com/KenyDeploy/PAKIERNIAUX/tree/v2.0.0) oraz commit `9a990b2d5fbcfe9442049b1244a4a815f7b7b341`. Punkt powrotu w Vercel to [wdrożenie `dpl_BCBDa6THo3HFG1r3HZFSxV4Dzu2h`](https://vercel.com/keny-dev/pakierniaux/BCBDa6THo3HFG1r3HZFSxV4Dzu2h). Plik `PAKIERNIAUX-v2.0.0-before-2.1.bundle` zawiera pełną historię Git.

1. Zbuduj 2.1.0 w istniejącym projekcie `keny-dev/pakierniaux`. Przed przypisaniem domeny sprawdź stan `READY`, właściwy commit `main`, konfigurację Supabase i wersję powłoki w `sw.js`.
2. Sprawdź logowanie i synchronizację na odrębnym koncie testowym. Pozostaw obecny schemat i granty Supabase. Rekordy, mapa oraz analiza są projekcjami istniejących danych. Nowe właściwości w snapshocie, w tym `trainingMetadata` i `confirmedAt`, są opcjonalne.
3. Na stałej domenie potwierdź wersję `2.1.0`, odczyt danych konta oraz nagłówki pamięci podręcznej manifestu i service workera.

W razie krytycznej regresji użyj [Instant Rollback](https://vercel.com/docs/instant-rollback) i wybierz wskazane wdrożenie 2.0.0. Zweryfikuj domenę, logowanie i synchronizację. Oba wydania korzystają z tej samej funkcji `pakiernia_save`; cofnięcie aplikacji nie wymaga cofania bazy. Po zapisaniu treningu zamknij wszystkie karty Pakierni i okno PWA, a następnie otwórz aplikację online, aby aktywować właściwą wersję pamięci podręcznej. Zachowaj lokalny cache, dopóki oczekujące zapisy nie zostaną zsynchronizowane.

Jeśli Vercel pokazuje wyłącznie ostatnie wdrożenie na liście Instant Rollback, odtwórz produkcyjny build z taga `v2.0.0` w tym samym projekcie i przypisz stałą domenę po sprawdzeniu konfiguracji Supabase. Zachowaj bieżącą bazę i uprawnienia.

## Archiwum procedury 2.0.0

Produkcja działa pod adresem [pakierniaux.vercel.app](https://pakierniaux.vercel.app/) w istniejącym projekcie Vercel `keny-dev/pakierniaux`. Projekt Supabase Pakiernia ma identyfikator `tilajhubcuvibkwqxfpy`. Build produkcyjny wymaga adresu tego projektu i publicznego klucza klienta. Preview pozostaje izolowany w trybie urządzenia.

## Punkt powrotu

| Obszar | Referencja |
|---|---|
| Wcześniejszy commit produkcyjny | [`b66812fba7e937a9c6ae4f4812c12910defce6d1`](https://github.com/KenyDeploy/PAKIERNIAUX/commit/b66812fba7e937a9c6ae4f4812c12910defce6d1) |
| Wcześniejsze wdrożenie | [`dpl_6DoozztC9nyQnPVvtp6riwUQTcGH`](https://vercel.com/keny-dev/pakierniaux/dpl_6DoozztC9nyQnPVvtp6riwUQTcGH) |
| Kopia repozytorium | `PAKIERNIAUX-main-b66812f.bundle`, pełna historia sprawdzona przez `git bundle verify` |
| Tag poprzedniego wydania | `pre-v2.0.0-production` |

## Publikacja

1. Porównaj `main` z wdrożeniem pod stałą domeną. Potwierdź dostępność punktu powrotu i kopii. Sprawdź produkcyjne zmienne Vercel bez umieszczania kluczy w raporcie ani w logach.
2. Przetestuj aktualizację na kopii lub syntetycznych danych w izolacji. Wykonaj migracje `revisioned_sync`, `progress_photo_storage` i `guard_legacy_relationships` z `supabase/migrations/`, w tej kolejności. Ich pierwsze wdrożenie zachowuje istniejące rekordy i dodaje rewizję 0. Porównaj sumy kontrolne snapshotów i liczniki kont oraz pozostałych tabel. Dostęp do historycznej tabeli `products` ma oddzielną instrukcję w `supabase/release/products_access.sql`.
3. Przed przełączeniem domeny sprawdź logowanie hasłem na osobnym koncie testowym i synchronizację w dwóch niezależnych kontekstach. Sprawdź ponowny odczyt zapisu, ponowienie po przerwaniu połączenia, izolację kont i prywatne zdjęcia.
4. Zapisz SHA przetestowanego wydania i scal `codex/pakiernia-2-lite` z `main`. Jeśli automatyczne przypisywanie domeny jest włączone, wstrzymaj je na czas testu etapowego wdrożenia. Po uzyskaniu stanu `READY` i potwierdzeniu konfiguracji produkcyjnej zastosuj `supabase/release/stop_legacy_writes.sql`, a następnie przełącz domenę. Ten skrypt odcina bezwarunkowe zapisy starych klientów, aby otwarte stare okna nie nadpisały nowszych danych.
5. Na domenie produkcyjnej potwierdź SHA z `main`, zaloguj konto testowe i ponów odczyt oraz zapis. Sprawdź brak trybu lokalnego, nagłówki `sw.js` i manifestu, status migracji i dzienniki. Oznacz wydanie tagiem `v2.0.0`.

## Cofnięcie wydania

1. W istniejącym projekcie Vercel użyj **Instant Rollback** dla wdrożenia `dpl_6DoozztC9nyQnPVvtp6riwUQTcGH`. Zweryfikuj, że domena znów wskazuje commit `b66812f`. [Instrukcja Vercel](https://vercel.com/docs/instant-rollback)
2. Zachowaj schemat i dane Supabase. Po migracji rewizji poprzedni klient nadal może zalogować się i odczytać konto, lecz jego zapis do `user_data` odkłada się w lokalnym cache. To chroni nowsze wyniki przed nadpisaniem. Pełny zapis można przywrócić przez opublikowanie klienta zgodnego z `pakiernia_save`. Przed ewentualną zmianą grantów trzeba uzgodnić tryb synchronizacji i zabezpieczyć późniejsze dane z chmury oraz urządzeń.
3. W razie problemu z aktualizacją PWA dokończ zapis treningu, zamknij wszystkie karty Pakierni i okno PWA, po czym otwórz aplikację online ze stałego adresu. W razie dalszego konfliktu synchronizacji zachowaj lokalną kopię z **Ustawień**. Czyszczenie danych Safari może usunąć lokalne zapisy oczekujące na synchronizację.
4. Przed dalszą publikacją sprawdź stan automatycznego przypisywania domeny. Instant Rollback może przełączyć kolejne wdrożenia na publikację ręczną.
