# Pakiernia u Matiego

Prywatny dziennik treningowy: plany z bazy ćwiczeń, zapisywanie serii, historia i statystyki na rzeczywistych danych, pomiary sylwetki i konta Supabase.

Baza zawiera 72 polskie ćwiczenia w 7 grupach, z filtrami partii i sprzętu oraz realistycznymi wizualizacjami AI. Pochodzenie zdjęć: [EXERCISE_IMAGES.md](EXERCISE_IMAGES.md). Ręczne oznaczenia w kalendarzu liczą się do frekwencji i historii, a serie i objętość pochodzą tylko z zapisanych wyników. Zakończenie treningu pozwala sprawdzić serie, świadomie zatwierdzić wypełnione pola lub odrzucić pustą sesję.

Własne zdjęcie można dodać lub zmienić przy tworzeniu i edycji ćwiczenia. Kompresja odbywa się na urządzeniu; zdjęcie zapisuje się w prywatnym snapshocie konta. Błąd lokalnego zapisu zachowuje otwarty formularz i poprzednie dane. Zakończenie sesji i formularze zdjęć mają osobno przewijaną treść oraz stale widoczne przyciski.

## Uruchomienie

Node.js 22.12+ (produkcja Vercel używa Node 24).

```sh
npm ci
npm run dev
npm test
npm run build
```

W `.env.local` ustaw `VITE_SUPABASE_URL` i `VITE_SUPABASE_PUBLISHABLE_KEY`. Nie commituj tego pliku. Bez konfiguracji Supabase działa lokalny tryb urządzenia. Brak klucza serwisowego w aplikacji klienckiej.

## Zapis danych

Pakiernia 2.0.0 używa Supabase Auth, tabeli `user_data` z RLS według `user_id` oraz funkcji `pakiernia_save` zapisującej zmiany z kontrolą rewizji. Snapshot obejmuje m.in. plany, ćwiczenia, treningi, rozpoczętą sesję, pomiary, żywienie i metadane prywatnych zdjęć. Cache jest odrębny dla każdego konta. Synchronizacja rozpoczyna się po odczycie bazy. Błędy pozostawiają lokalny szkic, a równoległe zmiany tego samego rekordu wymagają świadomego rozstrzygnięcia.

Na istniejącej instalacji użyj migracji wymienionych w [instrukcji wydania i cofnięcia](docs/PAKIERNIA_2_RELEASE.md). `supabase/schema.sql` jest schematem instalacyjnym.

## PWA i testy

Build generuje service worker z wersjonowanym cache powłoki. Nowy worker czeka na zamknięcie poprzednich okien, żeby nie wymieniać aplikacji w trakcie treningu. Po pierwszej udanej synchronizacji urządzenie może otworzyć kopię danych konta offline. Zmiany oczekują na połączenie, a prywatne zdjęcia z chmury wymagają dostępu do sieci.

`npm test` uruchamia testy obliczeń i interfejsu w Happy DOM, wraz z testem atrap synchronizacji. `tests/browser.mjs` jest osobnym scenariuszem dla Playwright (zainstaluj Playwright i Chromium i uruchom przy działającym serwerze). Opcjonalnie ustaw `PLAYWRIGHT_MODULE` na ścieżkę modułu oraz `APP_URL` na adres lokalnego trybu testowego bez Supabase. Test wymaga pustego profilu przeglądarki i nie powinien być uruchamiany na prawdziwym koncie użytkownika.

Pełne ustalenia, zakres weryfikacji, ograniczenia i plan dalszego rozwoju: [AUDIT.md](AUDIT.md).

Test w zainstalowanym Chromium można uruchomić bez pobierania przeglądarki:

```sh
CHROMIUM_PATH=/usr/bin/chromium node tests/browser.mjs
```

Wymaga modułu `playwright` (lub `PLAYWRIGHT_MODULE` wskazującego jego plik wejściowy) i działającego serwera lokalnego bez konfiguracji Supabase. Scenariusz korzysta z osobnego, pustego kontekstu przeglądarki. Obejmuje własny plan, cele serii, zapis i wznowienie treningu oraz przerw, historię, wykres, pomiary, 36 kombinacji zakładek i szerokości oraz 4 szerokości modalu planu. To symulacja telefonu w Chromium, nie test Safari ani fizycznego iPhone’a.

Po `npm run build` uruchom `npm run preview`. Scenariusz `node tests/pwa.mjs` sprawdza instalację service workera, cache ilustracji i wznowienie lokalnego treningu offline. `node tests/pwa-update.mjs <poprzedni-build> <nowy-build>` sprawdza przejście między wydaniami; ustaw `BROWSER_ENGINE=webkit`, aby użyć WebKit.

`node tests/mobile-forms.mjs` z tymi samymi zmiennymi sprawdza krótkie widoki, stale widoczne działania zakończenia, formularze zdjęć, edycję i obsługę błędu zapisu. Plan kolejnych małych etapów: [ROADMAP.md](ROADMAP.md).
