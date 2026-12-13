# Decyzje projektowe

Najważniejsze decyzje i ich powody, pogrupowane tematycznie. Numery w nawiasach (np. *D-152*) to identyfikatory z dziennika prowadzonego w trakcie budowy. Używają ich komentarze w kodzie, więc wyszukanie numeru w tym pliku prowadzi do właściwej decyzji. Pełny dziennik ze wszystkimi szczegółami i odrzuconymi wariantami jest w historii gita (`git log -p -- docs/DECISIONS.md`).

## Stack: co i dlaczego

| Narzędzie | Do czego | Dlaczego to, a nie coś innego |
|---|---|---|
| **pnpm workspaces** (monorepo) | `apps/api`, `apps/web`, `packages/shared` w jednym repo | Jeden kontrakt typów dla backendu, frontendu i CLI, jeden CI. Zadanie dopuszcza monorepo z wyraźnie rozdzielonymi aplikacjami. pnpm instalowany jest bez corepacka, którego Node 26 już nie ma (*D-100*). |
| **TypeScript strict** | cały kod | Bez `any`; dane z zewnątrz są `unknown`, dopóki nie przejdą przez Zod. |
| **Zod 4** w `packages/shared` | schematy żądań i odpowiedzi, kody błędów, stałe | Jedno źródło prawdy o kształcie danych: waliduje wejście API, odpowiedzi w przeglądarce i dane w CLI. Pakiet budowany do ESM i CJS, bo Nest kompiluje do CommonJS, a Vite używa ESM. |
| **NestJS 11** + nestjs-zod | API i CLI | Moduły i wstrzykiwanie zależności dają strukturę czytelną dla kolejnego programisty, łatwe podmienianie zegara, poczty czy bazy w testach i Swaggera ze schematów Zod. Wersja 11, bo nestjs-zod nie wspiera jeszcze 12. |
| **Drizzle ORM** + `pg` | baza | Migracje w czystym SQL (potrzebne `btree_gist` i `EXCLUDE`, których ORM-y nie modelują) i bezpośredni dostęp do kodów błędów Postgresa. |
| **PostgreSQL 17** (Neon) | dane | Relacyjna baza w chmurze z wymagań; ograniczenie `EXCLUDE` rozwiązuje nakładanie się rezerwacji w samej bazie. |
| **nest-commander** | CLI `ev` | Drugi punkt wejścia na tych samych modułach i serwisach co HTTP. Pokazuje, że logika nie zależy od transportu (*D-05*). |
| **React 19 + Vite** | frontend | Wymagany React; Vite daje szybki dev server z proxy do api i podział kodu na pliki. |
| **TanStack Query** | pobieranie danych w web | Cache, ponawianie, odświeżanie po zmianach; komponenty nie wołają `fetch`, robią to hooki. |
| **Tailwind CSS 4 + shadcn/ui** | wygląd | Tokeny z projektu ekranów (`docs/design/tokens.css`) jako klasy; dostępne komponenty (Radix) bez gotowego „wyglądu biblioteki”. |
| **Recharts** | wykresy | Wykresy w SVG sterowane danymi z Reacta. |
| **react-i18next** | PL / EN | Klucze typowane na podstawie `pl.json`: literówka w kluczu nie przechodzi kompilacji. |
| **React Hook Form** | formularze | Walidacja tymi samymi schematami Zod co w API. |
| **date-fns + @date-fns/tz** | czas | Strefa `Europe/London` przy granicach dni i w prezentacji, bez własnej arytmetyki stref. |
| **Vitest, Testing Library, MSW, supertest, Testcontainers** | testy | Jeden runner wszędzie; testy UI jak użytkownik (role, nazwy); prawdziwy Postgres w testach integracyjnych zamiast atrapy bazy (*D-129*). |
| **`crypto.scrypt`** z Node | hasła | Bez natywnych zależności (bcrypt, argon2) spoza stacku (*D-151*). |
| **Resend** przez zwykłe HTTP | e-maile | Jedno żądanie `POST`, bez SDK i bez SMTP, którego darmowe hostingi często nie przepuszczają (*D-191*). |

## Hosting

**Render (api) + Vercel (web) + Neon (baza)** (*D-50, D-168*). Na początku serwer miał stać na darmowym VPS w Oracle Cloud z Coolify (obrazy Docker dla api i web, *D-131*). Przy zakładaniu projektu Oracle nie miał wolnych maszyn, więc wariant został porzucony. Zamiast niego wybrane zostały platformy z darmowymi planami: Render uruchamia api z tego samego obrazu Docker, Vercel serwuje statyczny build, Neon to PostgreSQL w chmurze. Z wariantu z VPS został `apps/web/Dockerfile` z `nginx.conf` (frontend jako obraz Docker); obecne wdrożenie z niego nie korzysta.

- **Vercel przekazuje `/api/*` do Rendera** (*D-168, D-181*). Sesja to ciasteczko `SameSite=Lax`, a `*.vercel.app` i `*.onrender.com` to dla przeglądarki dwie różne witryny: ciasteczko nie poszłoby z jednej do drugiej. Przez proxy przeglądarka rozmawia tylko z adresem Vercela. Frontend woła `/api` zawsze na adresie strony, więc nie ma żadnej zmiennej z adresem api, którą dałoby się źle ustawić (*D-111, D-181*). Odrzucone: ciasteczko `SameSite=None` (blokowane przez Safari i tryb incognito) i własna domena (wymaga zakupu).
- **Migracje przy starcie kontenera** (*D-51, D-142*). Darmowy Render nie ma kroku przed wdrożeniem, więc kontener najpierw migruje bazę, a dopiero potem startuje serwer. Nieudana migracja zatrzymuje nową wersję, stara działa dalej. Dlatego migracje muszą być wstecznie zgodne.
- **Health check bez bazy** (*D-110, D-130*). Render woła `/api/health/live` co kilka sekund. Gdyby to zapytanie dotykało bazy, Neon nigdy by nie zasypiał i darmowy limit obliczeń skończyłby się w połowie miesiąca. `/api/health` pokazuje stan bazy i zawsze odpowiada 200, ze stanem w treści.
- **Auto-deploy api po zielonym CI.** Vercel wdraża od razu, więc przez kilka minut nowy frontend może rozmawiać ze starym api: zmiany w API muszą być wstecznie zgodne.
- **Seed z własnego komputera** (*D-51, D-128*). Darmowy Render nie ma terminala w kontenerze. Seed jest idempotentny (upsert po kodzie ładowarki i e-mailu konta demo).
- **Harmonogram w GitHub Actions** (*D-192, D-195*). Render usypia api, więc nic nie działa w tle. Co 15 minut zadanie GitHub Actions woła chronione sekretem endpointy przypomnień i nieobecności. Koszt: przypomnienie może przyjść kilkanaście minut później, gdy GitHub opóźnia zadania.

## Dane o energii

- **Granice dni w strefie `Europe/London`** (*D-10*). To brytyjska sieć, więc „dziś” to dzień kalendarzowy w Londynie. Dzień ma zwykle 48 półgodzin, 46 w dniu przejścia na czas letni i 50 w dniu powrotu na zimowy.
- **Jedno zapytanie na trzy dni i normalizacja** (*D-11*). API dokłada półgodzinę kończącą się w punkcie `from` (sprawdzone na prawdziwej odpowiedzi), więc odrzucamy wszystko spoza zakresu, usuwamy duplikaty i sortujemy.
- **Średnia dnia** (*D-12*). Średnia arytmetyczna z dostępnych półgodzin (wszystkie trwają tyle samo, więc to też średnia ważona czasem). Udział czystej energii to suma średnich pięciu czystych źródeł. Nie normalizujemy do 100 %, bo API przez zaokrąglenia zwraca sumy 99,8–100,1.
- **Niepełne dane** (*D-13*, wymaganie R-FAQ-1). Każdy dzień ma `slotsAvailable`, `slotsExpected` i `isComplete`. Dzień bez danych ma `cleanShare: null` i nie może być najczystszy. Przy remisie wygrywa wcześniejszy dzień.
- **Horyzont okna: 48 godzin od teraz** (*D-14*), a nie „jutro i pojutrze”. Użytkownik dostaje też dzisiejsze wieczorne okna, a prognoza i tak sięga ok. 48 godzin. Okno zaczyna się od najbliższej pełnej półgodziny, nigdy w przeszłości.
- **Algorytm okna** (*D-15*). Okno to `2 × godziny` kolejnych **ciągłych** półgodzin, przesuwane po danych. Nie przeskakuje dziur. Sumy porównujemy w całkowitych dziesiątych procenta, żeby remisy nie zależały od błędów float; przy remisie wygrywa najwcześniejsze okno. Brak okna danej długości daje `503 INSUFFICIENT_DATA`.
- **Cache i awarie API** (*D-16, D-17*). Odpowiedź Carbon Intensity trzymamy 10 minut. Timeout 8 s, jedno ponowienie przy błędzie sieci albo 5xx. Gdy API nie odpowiada, a mamy starsze dane, zwracamy je z `stale: true`; bez nich `503 UPSTREAM_UNAVAILABLE`. Każda odpowiedź ma `generatedAt`.
- **Półgodziny w odpowiedzi miksu** (*D-169*). `GET /api/energy/mix` zwraca też udział czystej energii w każdej półgodzinie. Z nich powstają wykres dnia, wykres kolejnych 48 godzin (*D-183*) i porównanie okna z ładowaniem od razu (*D-185*), bez dodatkowych zapytań.

## Rezerwacje

- **Przedziały półotwarte `[start, end)`** (*D-20*): 10:00–12:00 i 12:00–14:00 nie kolidują.
- **Reguły terminu w czystej funkcji** (*D-21, D-125, D-133*). Start o pełnej godzinie albo wpół do (zgodnie z półgodzinami prognozy), nie w przeszłości, najwyżej 30 dni naprzód, 1–6 pełnych godzin. Schemat Zod sprawdza tylko kształt (400), a reguły czysta funkcja `validateReservation` z kodami 422. Frontend powiela je tylko dla wygody.
- **Brak nakładania pilnuje baza** (*D-22, D-127, D-135*). Ograniczenie `EXCLUDE USING gist (charger_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE status = 'ACTIVE'`. W przeciwieństwie do „najpierw SELECT, potem INSERT” jest odporne na dwa równoległe żądania. Błąd bazy zamienia się na `409 SLOT_TAKEN` z godzinami kolidującej rezerwacji, bez danych jej właściciela.
- **Anulowanie miękkie** (*D-23, D-137*). `status = 'CANCELLED'` i `cancelled_at`; jeden warunkowy `UPDATE`. Cudza albo nieistniejąca rezerwacja daje `404` (nie zdradzamy, że istnieje), rozpoczęta `409 RESERVATION_STARTED`, ponowne anulowanie nie jest błędem.
- **Zajętość ładowarki bez danych innych osób** (*D-25, D-138*). `GET /api/chargers/:id/bookings?from=&to=` zwraca same przedziały z flagą `mine`. Okno jest wymagane i ograniczone do 31 dni. Kalendarze liczą pozycje bloków czystymi funkcjami (*D-41*).
- **Lista „Moje rezerwacje”** (*D-136*): wszystkie rezerwacje konta, także minione i anulowane, z danymi ładowarki.
- **Najczystsze wolne okno ładowarki** (*D-182*). Osobny zasób `GET /api/chargers/:id/best-window`, który pomija okna nachodzące na rezerwacje tej ładowarki. Moduł rezerwacji korzysta z modułu energii, a nie odwrotnie.
- **Ładowarki** (*D-132, D-186, D-187*). 5 przykładowych ładowarek w seedzie. Lista może być posortowana według odległości (`?near=lat,lng`, odległość haversine w `packages/shared`, ta sama funkcja w api i w web).

## API

- **Kształt endpointów** (*D-30*). Prefiks `/api`, zasoby `energy`, `chargers`, `reservations`, `auth`, `me`, `admin`. Pełna lista z przykładami w Swaggerze (`/api/docs`), generowanym ze schematów Zod; przykłady błędów to prawdziwe obiekty błędów z kodu (*D-122, D-139*).
- **Jeden format błędu** (*D-31*). `{ "error": { "code", "message", "details?" } }`. Kod jest maszynowy (`SLOT_TAKEN`, `RESERVATIONS_BLOCKED`…), web tłumaczy go na komunikat w języku użytkownika, a `message` po angielsku służy CLI i jako zapas. Status HTTP i kod wyjścia CLI dla każdego kodu są w jednej mapie, wyczerpującej: nowy kod nie skompiluje się bez obu.
- **Czas zawsze w UTC** (*D-32*). API przyjmuje i zwraca ISO 8601 z `Z`. Web pokazuje czas UK, a gdy użytkownik jest w innej strefie, także jego lokalny.

## Konta i sesje

Zadanie nie wymagało logowania. Pierwotnie rezerwacje miały należeć do anonimowego identyfikatora przeglądarki (*D-24*), ale projekt ekranów ma logowanie, konto i panel admina, więc aplikacja dostała prawdziwe konta (*D-143, D-144, D-155*).

- **E-mail i hasło, sesja w ciasteczku** (*D-143, D-150–D-152*). Hasło: 8–128 znaków, wielka litera, cyfra i znak specjalny; e-mail zapisywany małymi literami. Hasła haszowane `scrypt`. Sesja to losowy token w ciasteczku `HttpOnly`, `SameSite=Lax`, `Secure`, a w bazie tylko jego skrót, ważna 30 dni. Wybrane zamiast JWT, bo wylogowanie i blokadę konta da się wymusić od razu. Złe hasło i nieznany e-mail dają tę samą odpowiedź w podobnym czasie, żeby nie dało się sprawdzać, kto ma konto. Żądania zmieniające dane muszą mieć `Content-Type: application/json`, co chroni przed formularzami z obcych stron.
- **Publiczne zostają** miks, okno, ładowarki i ich zajętość; rezerwacje i konto wymagają sesji (*D-143, D-154*).
- **Konto demo** (*D-146, D-157*). Wspólne konto wpuszczane jednym przyciskiem, bez hasła. Jego dane osobowe są tylko do odczytu, nie dostaje e-maili (adres jest przykładowy) i nie jest blokowane za nieobecności. Ponowny seed przywraca je do stanu początkowego.
- **Ustawienia konta** (*D-147, D-156, D-160*). Motyw (Klasyczny, Sakura, Paryż) i tryb (jasny, ciemny, systemowy) zapisane na koncie; gość widzi motyw domyślny. Motyw jest ustawiany przed pierwszym renderem, bez mignięcia. Język wybiera każdy, także gość.
- **Rola admina nadawana ręcznie w bazie** (*D-148*). Nikt nie zostanie adminem przez rejestrację. 2FA z projektu ekranów jest odłożone.
- **Blokada konta przez admina** (*D-209, D-221, D-222*). Zablokowane konto jest od razu wylogowane (sesje usunięte), nie może się zalogować (`403 ACCOUNT_BLOCKED`, ale dopiero po poprawnym haśle, żeby nie zdradzać, czy konto istnieje), a jego rezerwacje, które się jeszcze nie zaczęły, są anulowane. Bez e-maili o anulowaniu: link prowadziłby do aplikacji, do której konto i tak nie wejdzie. Admina nie da się zablokować, więc zawsze zostaje ktoś, kto odblokuje.
- **Walidacja e-maila w rejestracji od razu po wyjściu z pola** (*D-224*), tym samym schematem co przy wysyłce i w API.

## CLI

- **Te same serwisy co API, bez HTTP** (*D-05, D-140*). CLI łączy się bezpośrednio z bazą i potrzebuje tylko `DATABASE_URL`. Komendy są cienkie: parsują opcje, wołają serwis, formatują wynik (tabela, tekst albo `--json`).
- **Logowanie** (*D-145, D-153*). `ev login` tworzy sesję tym samym serwisem co web i zapisuje token w pliku konfiguracyjnym w katalogu domowym (uprawnienia 0600); hasło z ukrytego promptu albo `EV_PASSWORD` dla skryptów. Rejestracja tylko w web.
- **Czas UK na wejściu** (*D-141*). `ev reserve --start "2026-12-20 18:00"` to godzina w Wielkiej Brytanii, jak w aplikacji. Brakujące opcje CLI dopytuje tylko w terminalu; w skrypcie kończy się błędem zamiast czekać.
- **Kody wyjścia** (*D-31*): 1 błędne dane albo konto, 2 konflikt, 3 brak danych o energii, 4 nieoczekiwany błąd.

## Frontend

- **Wygląd według projektu ekranów** (`docs/design`, *D-158*). Tokeny kolorów, typografia i odstępy przełożone na Tailwind; dane w projekcie są przykładowe, w aplikacji zawsze z API.
- **Miks** (*D-40, D-165, D-172*). Trzy karty dni z wykresem kołowym, dużą liczbą „% czystej energii”, odznaką najczystszego dnia i ostrzeżeniem o niepełnych danych, potem porównanie dni. Kolory paliw są stałe we wszystkich motywach i czytelne dla daltonistów.
- **Własne kalendarze** (*D-41, D-177, D-219, D-220*). Tygodniowy kalendarz zajętości, kalendarz miesiąca z kropkami rezerwacji, widok tygodnia z paskami doby i pasek „Wolne godziny” na telefonie. Własne, bo widoki zasobów w gotowych bibliotekach są płatne, a wszystkie liczą się z tej samej czystej funkcji.
- **i18n i motywy od pierwszego dnia** (*D-42, D-161*). Doklejane na końcu wymagałyby przeróbki wszystkich komponentów. Test pilnuje, żeby `en.json` miał te same klucze i zmienne co `pl.json`.
- **Błędy dla użytkownika** (*D-162, D-163*). Każdy kod błędu ma własny komunikat. Brak połączenia z serwerem pokazuje jeden baner zamiast pustych ekranów; własne `503` api (awaria Carbon Intensity) to nie brak połączenia i ma osobny komunikat.
- **Ładowanie stron na żądanie** (*D-166*). Ciężkie ekrany (wykresy, mapa, panel admina) są w osobnych plikach, więc pierwsze wejście pobiera mniej.
- **Lokalizacja i mapa** (*D-186–D-189*). Najbliższa ładowarka według lokalizacji gościa: współrzędne idą tylko w zapytaniu o listę ładowarek i nie są nigdzie zapisywane. Mapa ładowarek to SVG z projektu ekranów zamiast map z kafelkami: bez zewnętrznego serwera kafelków i jego limitów.
- **Eksport** (*D-184*). `.ics` i CSV generowane w przeglądarce z listy rezerwacji, bez dodatkowego endpointu.
- **Przełącznik języka PL / EN** wszędzie w tej samej postaci, także w menu na telefonie (*D-223*).

## E-maile i przypomnienia

- **Mail od razu po rezerwacji** (*D-225*). Termin, ładowarka, numer rezerwacji, okno potwierdzenia przybycia w czasie UK, skutki nieobecności i link do strony potwierdzenia. Zawsze, bez włącznika, bo to potwierdzenie, a nie przypomnienie. Nieudana wysyłka nie cofa rezerwacji, tylko trafia do dziennika.
- **Przypomnienie przed startem** (*D-190, D-193, D-194, D-202*). Wyprzedzenie (30 min – 24 h) ustawia się w koncie, a przy każdej rezerwacji można je wyłączyć. Czas przypomnienia jest zapisywany przy rezerwacji, więc harmonogram wybiera tylko należne wiersze.
- **Bez podwójnych maili** (*D-192*). Każde przypomnienie jest najpierw rezerwowane w bazie jednym `UPDATE … FOR UPDATE SKIP LOCKED`, więc dwa równoległe przebiegi harmonogramu nie wyślą go dwa razy.
- **Szablony w HTML i tekście** (*D-191*). Układ z projektu ekranów; każda wartość od użytkownika jest escapowana. Bez `RESEND_API_KEY` maile są tylko logowane, więc lokalnie i w testach nic nie wychodzi.

## Potwierdzenie przybycia i nieobecności

- **Okno potwierdzenia** (*D-149, D-197*). Od 15 minut przed startem do 15 minut po nim, lokalizacją (do 150 m od ładowarki; lokalizacji nie zapisujemy) albo czterocyfrowym kodem ładowarki.
- **Kod ładowarki jak TOTP** (*D-149, D-199*). Prawdziwych ładowarek nie ma, więc kod liczy api z sekretu ładowarki i zmienia go co 5 minut. Pokazuje go strona „ekran ładowarki” (dla dema) i panel admina. Po kilku złych kodach próby są blokowane.
- **Nieobecność i blokada** (*D-198*). Rezerwacja bez potwierdzenia 15 minut po starcie dostaje status `NO_SHOW` i ładowarka wraca do puli (ograniczenie nakładania dotyczy tylko aktywnych). 3 nieobecności w 30 dni blokują nowe rezerwacje na 7 dni. Projekt miał dwie wersje reguły; wybrana jest ta z ekranu potwierdzenia. Oznaczane są tylko świeże nieobecności, więc przerwa w działaniu harmonogramu nikogo nie karze.
- **Ekran potwierdzenia rezerwacji** (*D-196*) z animacją podłączania auta według projektu.

## Panel admina

- **Dziennik zdarzeń** (*D-203*). Tabela `audit_log` z kodem akcji i szczegółami (np. `auth.login`, `mail.booked`, `admin.block`), a nie gotowym zdaniem: panel układa tekst w języku admina. Strażnik admina odpowiada 403 dla kont bez roli.
- **Licznik ruchu API** (*D-204*). Liczby żądań, błędów i czasy odpowiedzi sumowane w pamięci i raz na minutę dopisywane do bazy, tylko gdy był ruch, żeby bezczynne api nie budziło bazy. Ostatnie żądania są tylko w pamięci.
- **Przegląd** (*D-205*). 24 godziny ruchu, stan bazy, Carbon Intensity i poczty, liczniki dnia. Średni czas odpowiedzi zamiast p95 z projektu, bo w bazie są tylko sumy na godzinę.
- **Rezerwacje** (*D-206, D-207*). Lista od 30 dni wstecz (okno reguły nieobecności); filtrowanie i wyszukiwanie w przeglądarce. Admin może poprawić nieobecność na „był(a) na miejscu” (zdejmuje też blokadę, jeśli to ona ją nałożyła) i anulować nierozpoczętą rezerwację, z mailem do klienta.
- **Konta** (*D-208–D-210*). Lista kont z liczbą rezerwacji i nieobecności, blokowanie i odblokowanie, e-mail do użytkownika z gotowych szablonów albo własny.

## Testy

- **Testy jednostkowe obok kodu**, integracyjne w `apps/api/test` (*D-106*). Integracyjne korzystają z jednego kontenera Postgresa na cały przebieg (Testcontainers), a każdy test czyści tabele (*D-129*).
- **Żadnej prawdziwej sieci** (*D-112*). W web żądanie bez handlera MSW kończy test błędem, więc nic nie przechodzi „przypadkiem”.
- **Wyrocznia z prawdziwych danych.** Obliczenia energii sprawdzane są na zapisanej odpowiedzi Carbon Intensity z wartościami policzonymi niezależnie (tabele w README).

## Język

- Kod, komentarze, testy i commity po angielsku; README i dokumentacja po polsku; interfejs po polsku i angielsku (*D-60*).
