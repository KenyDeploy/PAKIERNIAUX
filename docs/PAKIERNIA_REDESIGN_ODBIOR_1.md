# Pakiernia 2.0 · odbiór redesignu Dziś i aktywnego treningu

Punktem wyjścia jest `67ddd4b`. Gałąź robocza zawiera ukończone wcześniej moduły Pakierni 2.0. Przed zmianami zweryfikowano lokalną kopię Git oraz wersje gałęzi na GitHub. Porównanie z wcześniejszym lokalnym podglądem używa tych samych izolowanych wpisów testowych.

- Dziś ma kartę startu lub wznowienia z oryginalnym zdjęciem ćwiczenia, cel tygodnia, skrót do jedzenia, masę i ostatni trening. Poniżej są istniejące statystyki, woda, odznaki i kalendarz ręczny.
- Sesja ma kompaktowy nagłówek z timerem i minimalizacją, rzeczywisty postęp z wyborem ćwiczenia, poziome zdjęcie i trzy ustawienia widoczności. Zapis serii, poprzedni wynik, RIR i przerwa mają osobne miejsca. Pomijanie, cofanie, zmiana parametrów i dodawanie ćwiczeń są w opcjach ćwiczenia. Zapisany szkic można otworzyć ponownie.
- Graphite Teal jest domyślny bez zapisanej preferencji. Jedenaście motywów obejmuje wcześniejsze warianty, w tym Ice Blue i Arctic Teal. Wcześniejszy wybór konta jest respektowany.
- Zachowano mapowanie 72 zdjęć, modele sylwetek i formaty danych. Podgląd działa lokalnie i nie korzysta z kont produkcyjnych.

Build oraz 79 testów jednostkowych zaliczone. Playwright Chromium i WebKit sprawdziły 320, 375, 390 i 430 px, zapis, przerwę, wznowienie oraz pełną widoczność zapisu przy 375 i 390 px. Test regresyjny obu silników objął zdjęcia, import, trening/RIR, odświeżenie, historię i kosz, posiłki z porcjami, pomiary, zdjęcia lokalne, raporty i motyw. Zrzuty przy 375 × 812 i 390 × 844 zawierają siedem stanów. Zrzut z klawiaturą symuluje zmniejszony obszar widoku.

Odbiór fizycznego iPhone'a oraz regresja końcowa po przebudowie pozostałych ekranów są osobnymi krokami. Zmiany w kolejnych ekranach zależą od akceptacji Dziś i aktywnego treningu. Publikacja produkcyjna wymaga osobnej zgody.
