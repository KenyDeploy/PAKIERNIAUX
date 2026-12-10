# Pakiernia 2.0 · audyt etapu 1

10 grudnia 2026 r. · audyt aktualnego kodu, weryfikacja schematu i podgląd UX

## Stan bazowy i kopia

- GitHub `main` i wdrożenie przypisane do domeny produkcyjnej wskazują ten sam commit `b66812fba7e937a9c6ae4f4812c12910defce6d1` z PR #4. Vercel zwrócił status `READY`, a domena produkcyjna HTTP 200. Wcześniejszy PR #1 został scalony 2 listopada 2026 roku. [Aktualny commit](https://github.com/KenyDeploy/PAKIERNIAUX/commit/b66812fba7e937a9c6ae4f4812c12910defce6d1) · [PR #1](https://github.com/KenyDeploy/PAKIERNIAUX/pull/1) · [Aplikacja](https://pakierniaux.vercel.app)
- Oryginalny lokalny katalog na Pulpicie miał czysty `main` na `aedfc600e16c02c833d513fc7e5e795e500823f5`. Jego śledzenie `origin/main` było stare. Audyt działał w osobnym klonie. Gałęzi `codex/pakiernia-2-lite` nie było w lokalnych ani zdalnych referencjach. Utworzono ją od aktualnego `main`.
- `work/PAKIERNIAUX-main-b66812f.bundle` zawiera całą historię dostępną z `main`. `git bundle verify` potwierdził kompletność, a próbne odtworzenie w `work/rollback-verification/` zwróciło dokładny SHA. SHA-256 pakietu `8999fac7357aab11a9924baa69bebbbeb4d398fe86ba84f941aa27e42c54b6c0`.
- Wejście podglądu to `ux-preview/index.html`. Zmiany w klonie ograniczają się do `ux-preview/`. Zwykły build aplikacji nadal używa `index.html` i `src/main.jsx`. Kopia bazy i odtworzenie danych produkcyjnych pozostają do uzgodnienia przed zmianą modelu. Audyt używał wyłącznie odczytu metadanych bazy Pakiernia i odczytu wdrożenia. Podgląd i testy nie używały kont ani poświadczeń produkcyjnych.

## Ustalenia z audytu

| Priorytet | Ustalenie | Dowód i proponowana zmiana |
|---|---|---|
| Krytyczne | `public.products` ma wyłączone RLS, bez własnych polityk. Role `anon` i `authenticated` mają granty m.in. `SELECT`, `INSERT`, `UPDATE`, `DELETE` oraz `TRUNCATE`. | Odczyt katalogów PostgreSQL w transakcji read-only. App i wersjonowany SQL Pakierni nie odwołują się do tabeli ani do publicznego bucketa `product-images`. Cel biznesowy, konsumenci spoza repo i ekspozycja przez Data API wymagają potwierdzenia. Po ustaleniu dozwolonego dostępu przygotować granty minimalne i jawne polityki, sprawdzić istniejących klientów i odwracalny skrypt. `products` nie stanowi podstawy nowego dziennika żywienia. |
| Wysokie | Dwa urządzenia mogą nadpisać wzajemnie zapisy w `user_data`. | `useTrainingData.js` odczytuje tylko `data`, preferuje lokalne `pending`, a następnie wysyła pełny snapshot przez `upsert`. Licznik w komponencie chroni kolejkę jednej instancji, bez współdzielonego warunku rewizji. `updated_at` pochodzi z zegara przeglądarki. Izolacja cache dodaje identyfikator konta do klucza. Cache pozostaje w magazynie po wylogowaniu, a uzyskanie gotowości na starcie wymaga udanego odczytu z chmury. Konieczne są rewizja serwerowa, bezpieczna lokalna kolejka i testy konfliktów. |
| Wysokie | Odtworzono 33 887 min w zapisie i średnią 16 944 min przy drugiej sesji trwającej 1 min. | `trainingClock.js` liczy od daty startu do końca, z odjęciem jawnych pauz. Brak rozpoznania długiej bezczynności pozwala zapisać ten wynik. `completeSession` go zachowuje, a `App` uwzględnia bez walidacji w średniej. To wystarczająca ścieżka reprodukcji, bez odczytu konkretnej prywatnej sesji z nagrania. Dodać oznaczenie i jawny wybór wznowienia, korekty lub odrzucenia; surową wartość zachować. |
| Wysokie | Brak edycji i usuwania zapisanego treningu z historii. | Historia w `App.jsx` renderuje wyniki i `details` z seriami. Po dodaniu edycji przeliczać rekordy i statystyki jako projekcję potwierdzonych danych. Ręczny i wygenerowany ślad kalendarza wymagają rozróżnienia pochodzenia. Przy starych, niejednoznacznych wpisach zachować datę i oznaczyć wątpliwość do rozstrzygnięcia. |
| Średnie | Pasek postępu odpowiada indeksowi ćwiczenia. | Na planie z jednym ćwiczeniem bazowy UI pokazuje 100% przed zapisem serii. Rozdzielić pozycję i wykonanie. Podgląd pokazuje wykonane serie względem celu i skróconą liczbę ukończonych celów. |
| Średnie | Powłoka PWA pobiera wszystkie atlasy i modele przy instalacji. | `vite.config.js`, `sw.js` i zaliczony test offline. Same atlasy to 2 262 102 B, cztery modele 213 392 B. Zachować ścieżkę offline, ale zbadać ładowanie zasobów na żądanie z cache i zaplanować aktywację aktualizacji poza sesją. |

Pozostałe 11 tabel `public` ma włączony RLS. Cztery nakładające się polityki `user_data` używają `auth.uid() = user_id`. Odczyt obejmował także kolumny oraz ograniczenia, w tym klucz `user_id` snapshotu i relacje historycznych tabel znormalizowanych. Własne zdjęcia ćwiczeń pozostają obecnie małymi wartościami `customPhoto` w danych konta. Jedyny widoczny bucket `product-images` jest publiczny. Audyt metadanych pozostawia do sprawdzenia izolację A/B w działającym API i zewnętrznych klientów tabeli produktów.

Organizacja Supabase jest w planie Free. Cennik podaje 1 GB Storage, 5 GB transferu i 5 GB transferu z cache oraz limit dwóch aktywnych projektów. Podgląd lokalny jest dostępny bez bazy i bez dodatkowego hostingu. Przy przykładowym limicie 250 KiB na ujęcie trzy zdjęcia tygodniowo zajmą około 38 MiB na konto rocznie przed narzutem. Ostateczny limit, faktyczne wolne miejsce, transfer podpisanych URL i retencję należy zmierzyć na etapie 5 przed udostępnieniem funkcji. Bazowy Storage wymaga osobnego zabezpieczenia obiektów, bo backup Postgresa przechowuje ich metadane. [Cennik Supabase](https://supabase.com/pricing) · [Dokumentacja kopii](https://supabase.com/docs/guides/platform/backups) · [Polityki Storage](https://supabase.com/docs/guides/storage/security/access-control)

## Podgląd do akceptacji

[Otwórz podgląd lokalny](http://127.0.0.1:4182/). Galeria zrzutów i przenośna paczka podglądu są w plikach wynikowych tej sesji.

- Dziś, Moje plany, katalog z oryginalnymi miniaturami, własny panel szczegółów ćwiczenia, edycja i podgląd importu planu, aktywny trening, zapis serii i przerwa, historia, siła i sylwetka, porównanie zdjęć, jedzenie, ulubione porcje, raporty i ustawienia.
- Większość interakcji używa roboczego stanu w pamięci zakładki. Zakres podglądu ma pokazać hierarchię i przepływ na telefonie. Test izolacji potwierdza brak żądań do zewnętrznych usług. Pełny model zapisu, semantyka importu, prywatny Storage, historia i zaawansowane raporty są zakresami kolejnych etapów.
- Repo ma faktyczny Electric Lime `#C9FF31`. Makieta i specyfikacja podają różne warianty. Podgląd pokazuje Ice Blue `#70B5FF`, Emerald `#4DDDB0` i proponowany Electric Lime `#CEFA38` na tej samej palecie grafitu. Siedem istniejących preferencji jest nadal dostępnych. Ice Blue to ustawienie wejściowe demonstracji. Zapisany motyw konta i nowy domyślny akcent pozostają odrębnymi decyzjami.
- W podglądzie są oryginalne cztery ilustracje M/K z punktami pomiarowymi, osobny wariant neutralny i neutralny stan „Brak zdjęcia” przy porównaniu. Plik użytkownika wybrany do demonstracji zostaje w pamięci przeglądarki. Nie użyto prywatnych zdjęć w zrzutach. Mapę 72 ID i SHA-256 atlasów podano w `MAPA_ZDJEC.md`.

## Weryfikacja

- `npm ci` z lockfile, Node 24.20.0 i npm 11.19.0, zaliczone. `npm test`: 71/71. Bazowy `npm run build`: zaliczony. Osobny build podglądu: zaliczony.
- Playwright 1.58.2. Chromium: `browser`, `pwa`, `ux-refinement`, `measurements-v3`, `settings`. WebKit 26.0: `ux-refinement`, `measurements-v3`. Początkowa izolacja sieci wykazała zależność obecnego klienta od Google Fonts. Pomiary i ustawienia zaliczyły ponowną próbę z dostępem do fontów w czystych profilach i nadal bez Supabase.
- Test `ux-preview/verify.mjs`: izolowane fixtury, widoki 320/375/390/430 px, krótki viewport 360 px z fokusem w polu serii i test klikalności akcji, zapis i wznowienie w demonstrowanej sesji, trzy rozmiary zdjęcia, cztery modele, lokalny obraz testowy, posiłek bez makro, porcja ×1,5, eksport JSON, 7 motywów i 3 propozycje, kontrola zapytań i zgodność zasobów. Efekty w pamięci demonstracji nie są dowodem zachowania danych po odświeżeniu.
- Dwa wcześniejsze scenariusze bazowe, `mobile-forms` i `session-management`, przerwały się na nieaktualnych selektorach. Pierwszy dopasował dwa przyciski zakończenia, drugi oczekiwał przycisku w zwiniętym panelu zdjęcia. Ukierunkowany `verify-custom-photo.mjs` zaliczył dodanie i kompresję własnego zdjęcia, odczyt po przeładowaniu, wymianę, pełny widok w aktywnym treningu oraz usunięcie. Przeglądarka korzystała z oryginalnego atlasu jako pliku demonstracyjnego. Zakres nawigacji, serii, przerwy i wznowienia obejmują pozostałe zaliczone scenariusze.
- W obu porównywanych widokach załadowano te same plany, ćwiczenia, trzy sesje, dwa wpisy ręczne, pomiary i wodę. Zrzuty wykonano w 390 × 844 px. Dodatkowe dane żywieniowe są tylko w demonstracji. Pomiar lokalny korzystał z czystego kontekstu i pojedynczego załadowania Dziś/Pulpit, bez fontów zewnętrznych i z wyłączonym service workerem dla bazy. Wynik dotyczy kosztu tego pojedynczego widoku w danym przebiegu lokalnym.
- Pozostają do sprawdzenia fizyczny iPhone Safari i zainstalowana PWA (w tym natywna klawiatura, safe-area, blokada telefonu i VoiceOver), rzeczywista izolacja dwóch kont i zdjęć Storage, odzyskiwanie danych z uzgodnionej kopii, konflikty dwu urządzeń i dokładne limity projektu. Testy istniejącej logiki kont korzystają z atrapy. Nie odczytywano rzeczywistych snapshotów użytkowników.

| Silnik i widok | DOMContentLoaded | Load | Pierwsza treść (FCP) | Transfer lokalny |
|---|---:|---:|---:|---:|
| Chromium · Pulpit bazowy | 132 ms | 134 ms | 680 ms | 125 394 B |
| Chromium · Dziś w podglądzie | 91 ms | 91 ms | 252 ms | 89 528 B |
| WebKit · Pulpit bazowy | 93 ms | 96 ms | 303 ms | 125 546 B |
| WebKit · Dziś w podglądzie | 111 ms | 111 ms | 239 ms | 89 035 B |

## Następne etapy i punkty powrotu

| Etap | Zakres i istniejące elementy do ponownego użycia | Warunek odbioru |
|---|---|---|
| 2 · niezawodność | 2a. `trainingClock`, `completeSession`, `exerciseHistory`, `trainingAttendance`: status czasu, edycja historii, pochodzenie wpisów, przeliczenie bez dublowania. 2b. `useTrainingData`, trwała kolejka, rewizje, usunięcia i obsługa konfliktów. | Długa i zwykła sesja, odświeżenie i pauza, dwa urządzenia, usunięcie kontra starszy zapis, błędy zapisu, zachowane legacy. Zmiana modelu do osobnej akceptacji. |
| 3 · nawigacja | Przenieść istniejące widoki pod docelowe zakładki w `App`. Zostawić skróty z `HomeDashboard`, ustawienia, motywy, wodę, statystyki i dostępny powrót do sesji. | Przejścia 320–430 px we wszystkich motywach, zachowana pozycja katalogu i sesji. |
| 4 · trening | Rozwijać `ActiveSetEditor`, `ExerciseHistorySheet`, `SessionExerciseMenu`, `ExercisePhotoViewer`, `WorkoutNavigation`, `PlanEditor`; import do istniejących ID, notatki, parametry, 0 kg i masę ciała. | Zgodność zdjęć 72/72 we wszystkich wymaganych miejscach, seria po serii, zapis wyłącznie jawny, zamiana chroniąca wyniki, niejednoznaczny import, błędny format i wersjonowany JSON. |
| 5 · progres | `MeasurementsPage`, `BodyModelView`, `BodyMeasurementEditor`, `SmoothChart`; opcjonalne przypomnienie i prywatne obiekty Storage z właścicielem i krótkotrwałym dostępem. | Test dwóch kont w izolacji, test starego pomiaru, kompresji, podejrzenia i usuwania zdjęć, porównanie dwóch dat i tryb in-app. Udokumentować test przywrócenia zdjęć. |
| 6 · jedzenie | Dziennik według dat, cele per użytkownik i wersjonowane ulubione porcje z zachowaniem wcześniej zapisanej wartości. Minimalny model bez integracji płatnych. | Pokrycie danych kcal/makro, brak ≠ 0, porcja ×1,5, edycja i kopiowanie, izolacja, offline i synchronizacja. |
| 7 · raporty | Wykorzystać projekcje treningu, pomiarów i posiłków. Markdown/JSON, kopiowanie i opcjonalne udostępnienie iOS. Wersjonowany pełny eksport i walidowane przywracanie. | Rzeczywiste serie i braki, prawidłowe okresy i pokrycie dni, raport częściowy/końcowy, eksport i odtworzenie starszej wersji w izolacji. |
| 8 · regresja i odbiór | Pełna checklista A–H, przeglądarki i iPhone, ponowny audyt obrazów, pomiary wydajności i test dwóch kont. | Odbiór właściciela, zweryfikowana kopia i rollback. Osobna zgoda obejmująca migrację produkcyjną, scalenie i wdrożenie. |

### Zmiana zapisu i kopia danych

1. Najpierw odwzorować stan w izolacji. Przed zmianą modelu uzgodnić z właścicielem miejsce i zakres kopii, uwzględniając Auth, schemat, dane, polityki i oddzielny backup obiektów Storage. Sprawdzić odtworzenie do izolowanej bazy i dopasowanie powiązań właściciel–rekord. Do repozytorium i materiałów do akceptacji trafią tylko metadane i wyniki testów. W tej fazie klon produkcyjnych danych nie powstał.
2. Najpierw wprowadzić zmiany addytywne i czytnik zgodny z v2. W nowej ścieżce zapis z oczekiwaną rewizją serwera i stabilnym ID operacji ma być warunkowy i idempotentny. Akceptacja starszego klienta musi mieć ograniczony okres. Po przełączeniu serwer powinien odrzucać ślepe nadpisania z v2 z jasną ścieżką aktualizacji i odzyskania lokalnych wpisów. Stary klient nie może nadpisać nowszych danych.
3. Przechowywać zmiany do wysłania per konto i wznawiać je po połączeniu. Zapewnić lokalne zabezpieczenie, retry oraz status odróżniający zapis lokalny od zdalnego. Konflikt zachować do rozstrzygnięcia z użytkownikiem. Rewizja i znaczniki usunięć chronią przed ponownym dopisaniem z innego urządzenia. Testować również przerwane zapisy, zmianę konta, jedną sesję zapisaną dwukrotnie i wielokrotne otwieranie starego eksportu.
4. Cofnięcie kodu po zmianie schematu wymaga wersji klienta zgodnej z mechanizmem ochrony zapisu. Dane dodane po migracji powinny pozostać możliwe do odczytu i eksportu. Cofnięcie w Vercel nie cofa bazy. Odtworzenie danych lub odwrócenie migracji wymaga świadomej decyzji po sprawdzeniu zmian od momentu backupu.

### Cofnięcie bieżącego etapu

Ten etap można odłożyć, zamykając podgląd i wracając do bazowego klonu odtworzonego z bundle. Gałąź podglądu pozostaje oddzielna. Kolejny etap zaczyna się po akceptacji audytu i podglądu.
