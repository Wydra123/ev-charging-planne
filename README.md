# EV Charging Planner

Aplikacja webowa (i narzędzie w terminalu) dla kierowcy auta elektrycznego w Wielkiej Brytanii. Pokazuje, z jakich źródeł będzie pochodził prąd w sieci przez najbliższe trzy dni, podpowiada, kiedy ładować, żeby energia była jak najczystsza, i pozwala zarezerwować ładowarkę na wybrany termin.

Projekt powstał jako zadanie rekrutacyjne Codibly IT Academy 2026/27.

| | |
|---|---|
| **Aplikacja** | https://ev-charging-planne.vercel.app |
| **Dokumentacja API (Swagger)** | https://ev-charging-planne.vercel.app/api/docs |
| **Repozytorium** | https://github.com/Wydra123/ev-charging-planne |
| **Decyzje projektowe** | [docs/DECISIONS.md](docs/DECISIONS.md) |

> Najszybciej obejrzeć wszystko na koncie demo: **Zaloguj się → „Wejdź na konto demo”**. Konto ma przykładowe rezerwacje, które można anulować.
>
> Backend działa na darmowym planie Rendera, który usypia usługę po 15 minutach bez ruchu. Pierwsze otwarcie po przerwie może trwać do minuty.

## Spis treści

- [Co robi aplikacja](#co-robi-aplikacja)
- [Wymagania zadania i ich realizacja](#wymagania-zadania-i-ich-realizacja)
- [Dodatki ponad wymagania](#dodatki-ponad-wymagania)
- [Stack](#stack)
- [Architektura](#architektura)
- [Uruchomienie lokalne](#uruchomienie-lokalne)
- [CLI](#cli)
- [Testy](#testy)
- [Wdrożenie](#wdrożenie)
- [Konwencje w kodzie](#konwencje-w-kodzie)
- [Znane ograniczenia](#znane-ograniczenia)

## Co robi aplikacja

**Miks energii** (strona główna). Trzy karty: dziś, jutro i pojutrze. Każda ma udział poszczególnych źródeł (wykres kołowy), procent energii z czystych źródeł (biomasa, atom, woda, wiatr, słońce) i wykres zmian w ciągu dnia co pół godziny. Najczystszy dzień ma odznakę. Prognoza sięga ok. 48 godzin, więc „pojutrze” jest zwykle niepełne: karta mówi wtedy, z ilu półgodzin policzono średnią. Pod kartami jest porównanie trzech dni.

**Okno ładowania.** Użytkownik wybiera czas ładowania od 1 do 6 godzin, a aplikacja szuka w prognozie na kolejne 48 godzin terminu z najwyższym średnim udziałem czystej energii. Pokazuje początek, koniec i ten udział, porównanie z ładowaniem od razu oraz wykres czystej energii w kolejnych 48 godzinach. Przycisk „Zarezerwuj to okno” przenosi termin do formularza rezerwacji.

**Rezerwacja ładowarki.** Ładowarkę wybiera się z listy albo z mapy. Po udostępnieniu lokalizacji lista układa się od najbliższej. Dzień wybiera się w kalendarzu miesiąca albo tygodnia: kropki i paski pokazują, kiedy ładowarka jest zajęta. Obok formularza jest tygodniowy kalendarz zajętości (na telefonie zastępuje go pasek „Wolne godziny” wybranego dnia). Formularz podpowiada najczystsze **wolne** okno tej ładowarki. Po rezerwacji użytkownik widzi ekran potwierdzenia i dostaje e-mail z informacją, kiedy potwierdzić przybycie.

**Moje rezerwacje.** Rezerwacje nadchodzące i przeszłe (także anulowane) z anulowaniem, eksportem do kalendarza (.ics) i CSV oraz włącznikiem przypomnienia e-mailem.

**Potwierdzenie przybycia.** Od 15 minut przed startem do 15 minut po nim kierowca potwierdza, że jest przy ładowarce: lokalizacją (do 150 m) albo czterocyfrowym kodem z ekranu ładowarki. Prawdziwych ładowarek nie ma, więc ich ekran udaje strona `/chargers/:id/screen`. Bez potwierdzenia rezerwacja przepada i ładowarka wraca do puli. Po 3 nieobecnościach w 30 dni konto przez 7 dni nie może robić nowych rezerwacji.

**Moje konto.** Dane osobowe, jeden z trzech motywów (Klasyczny, Sakura, Paryż) w trybie jasnym, ciemnym albo systemowym i ustawienia przypomnień.

**Panel admina** (`/admin`, tylko konta z rolą `ADMIN`):
- przegląd: ruch API, stan usług, ostatnie zdarzenia;
- dziennik zdarzeń na żywo;
- lista rezerwacji z poprawianiem nieobecności i anulowaniem;
- lista kont z blokowaniem i wysyłaniem e-maili.

Zablokowane konto jest od razu wylogowane, nie może się zalogować, a jego przyszłe rezerwacje są anulowane.

**CLI** `ev`: miks, okno, ładowarki, logowanie i rezerwacje w terminalu, na tych samych serwisach co API.

Interfejs jest po polsku i po angielsku i działa na telefonie.

## Wymagania zadania i ich realizacja

Identyfikatory `R-…` pojawiają się w komentarzach w kodzie.

| ID | Wymaganie | Realizacja |
|---|---|---|
| R-DATA-1 | Dane z Carbon Intensity API, `GET /generation/{from}/{to}` | `apps/api/src/energy/carbon-intensity.client.ts`: jedno zapytanie na trzy dni, walidacja odpowiedzi Zodem, timeout, ponowienie, cache |
| R-DATA-2 | Interwały 30-minutowe (3 h = 6 interwałów) | okno to `2 × godziny` kolejnych, ciągłych półgodzin (`energy/domain/best-window.ts`) |
| R-DATA-3 | Czysta energia = biomass, nuclear, hydro, wind, solar | `CLEAN_FUELS` w `packages/shared` |
| R-BE-1 | Miks na 3 dni: średnie źródeł i udział czystej energii | `GET /api/energy/mix`, czyste funkcje `uk-day-ranges.ts` i `daily-mix.ts` |
| R-BE-2 | Najczystsze okno 1–6 h w prognozie na dwa dni, także przez północ | `GET /api/energy/best-window?hours=3`, `best-window.ts` |
| R-BE-3 | Co najmniej 3 ładowarki w bazie, lista z API | 5 ładowarek wstawianych seedem (`db:seed`), `GET /api/chargers` |
| R-BE-4 | Rezerwacja, lista, anulowanie | `POST`, `GET`, `DELETE /api/reservations` (konto i sesja, patrz decyzje) |
| R-BE-5 | Nie w przeszłości, 1–6 pełnych godzin, termin wybiera użytkownik | czysta funkcja `reservations/domain/validate-reservation.ts` (`422`) |
| R-BE-6 | Terminy jednej ładowarki się nie nakładają | ograniczenie `EXCLUDE` w Postgresie, odporne na równoległe żądania (`409 SLOT_TAKEN`) |
| R-BE-7 | Rezerwacje trwale w bazie | PostgreSQL (Neon), migracje Drizzle |
| R-FE-1 | Miks 3 dni, widać najczystszy dzień | ekran „Miks energii” |
| R-FE-2 | Okno: wejście 1–6 h, czytelny wynik | ekran „Okno ładowania” |
| R-FE-3 | Wybór ładowarki i rezerwacja | ekran „Rezerwacja” |
| R-FE-4 | Lista rezerwacji z anulowaniem | ekran „Moje rezerwacje” |
| R-FE-5 | Kalendarz z zarezerwowanymi terminami | tygodniowy kalendarz zajętości, kalendarz miesiąca i tygodnia przy wyborze dnia |
| R-FE-6 | Zrozumiałe komunikaty błędów | każdy błąd API ma kod, a web tłumaczy go na konkretny komunikat (np. przy zajętym terminie podaje godziny kolidującej rezerwacji); baner przy braku połączenia |
| R-FAQ-1 | Niepełne dane z API | dzień ma `slotsAvailable` / `slotsExpected`, okno nie przeskakuje dziur, przy awarii API zwracamy ostatnie dane z `stale: true` |
| R-TECH-1–4 | TypeScript + React, Node.js, relacyjna baza w chmurze, monorepo | `apps/web`, `apps/api`, Neon, pnpm workspaces |
| R-TEST-1 | Testy backendu i frontendu z uzasadnieniem | [Testy](#testy) |
| R-DEPLOY-1 | Aplikacja online, baza w chmurze | Vercel + Render + Neon, [Wdrożenie](#wdrożenie) |
| R-GEN-3 | Opis decyzji projektowych | [docs/DECISIONS.md](docs/DECISIONS.md) |

## Dodatki ponad wymagania

- **Konta użytkowników** (e-mail i hasło, sesja w ciasteczku) i **konto demo** jednym kliknięciem.
- **PL / EN**, **tryb jasny i ciemny**, **3 motywy kolorystyczne**, układ na telefon.
- **Wykres zmian w ciągu dnia** w karcie miksu i **porównanie 3 dni**.
- **Porównanie z ładowaniem od razu** i **wykres czystej energii w kolejnych 48 h** przy oknie ładowania.
- **Najczystsze wolne okno konkretnej ładowarki**, które pomija jej rezerwacje.
- **Mapa ładowarek** i sortowanie po odległości od użytkownika.
- **Eksport rezerwacji** do kalendarza (.ics) i CSV.
- **E-maile**: potwierdzenie rezerwacji z oknem potwierdzenia przybycia i przypomnienie przed startem (wyprzedzenie ustawiane w koncie).
- **Potwierdzanie przybycia i nieobecności** z blokadą po 3 nieobecnościach, z ekranem ładowarki z kodem do dema.
- **Panel admina**: ruch API, dziennik zdarzeń na żywo, rezerwacje, konta, blokady, e-maile.
- **CLI** z tymi samymi funkcjami co aplikacja.
- **Swagger** z przykładami wszystkich odpowiedzi błędów.
- Dostępność: role i opisy dla czytników ekranu, obsługa klawiaturą, test kontrastu kolorów.

## Stack

| Część | Technologie |
|---|---|
| Repozytorium | pnpm workspaces, Node.js 26, TypeScript (strict), ESLint, Prettier |
| `packages/shared` | Zod 4: schematy żądań i odpowiedzi, kody błędów, stałe; build ESM + CJS (tsup) |
| `apps/api` | NestJS 11, nestjs-zod, Swagger, Drizzle ORM + PostgreSQL, nest-commander (CLI), date-fns |
| `apps/web` | React 19, Vite, React Router, TanStack Query, Tailwind CSS 4 + shadcn/ui, Recharts, react-i18next, React Hook Form |
| Testy | Vitest, Testing Library, MSW, supertest, Testcontainers |
| Infrastruktura | Docker Compose (lokalny Postgres), GitHub Actions, Vercel, Render, Neon, Resend (e-maile) |

Dlaczego te narzędzia, opisuje [docs/DECISIONS.md](docs/DECISIONS.md#stack-co-i-dlaczego).

## Architektura

```mermaid
flowchart LR
  browser[Przeglądarka] -->|HTTPS| vercel["Vercel<br/>apps/web (statyczny build)"]
  vercel -->|"/api/* (proxy)"| render["Render<br/>apps/api (NestJS w Dockerze)"]
  render --> db[("Neon<br/>PostgreSQL 17")]
  render -->|prognoza| carbon[Carbon Intensity API]
  render -->|e-maile| resend[Resend]
  cron["GitHub Actions<br/>co 15 min"] -->|przypomnienia, nieobecności| render
  cli["CLI ev"] --> db
  cli -->|prognoza| carbon
```

- **Jeden kontrakt danych.** Schematy Zod z `packages/shared` walidują wejście API, odpowiedzi w przeglądarce i dane w CLI. Zmiana kształtu danych nie skompiluje się, dopóki nie dopasują się wszystkie trzy strony.
- **Logika domenowa to czyste funkcje** (`apps/api/src/*/domain/`): bez Nesta, bez bazy i sieci, z czasem „teraz” podawanym parametrem. Dzięki temu najważniejsze obliczenia testuje się szybko i bez atrap.
- **Serwisy nie znają HTTP.** Kontrolery i komendy CLI są cienkie: parsują wejście, wołają ten sam serwis i formatują wynik.
- **Czas.** W kodzie i w API zawsze UTC (ISO 8601 z `Z`). Strefa `Europe/London` pojawia się tylko przy liczeniu granic dni i w warstwie prezentacji.
- **Błędy.** Serwisy rzucają klasy dziedziczące po `DomainError` z kodem. Kod zamienia się na status HTTP w jednym miejscu (filtr wyjątków), a na kod wyjścia CLI w drugim. Odpowiedź błędu ma zawsze kształt `{ "error": { "code", "message", "details?" } }`.

```
apps/
  api/src/
    common/        zegar, DomainError, filtr wyjątków, konfiguracja z env (Zod)
    database/      schemat Drizzle, migracje SQL, seed
    energy/        klient Carbon Intensity, serwis, domain/ (normalizeSlots, ukDayRanges, dailyMix, bestWindow)
    chargers/      ładowarki, odległość, ekran ładowarki
    reservations/  rezerwacje, zajętość, potwierdzanie przybycia, domain/ (reguły terminu, kod ładowarki)
    auth/          konta, sesje, strażnicy tras
    reminders/     przypomnienia e-mail (endpoint wołany z harmonogramu)
    no-shows/      oznaczanie nieobecności i blokady
    admin/         API panelu admina
    activity/      dziennik zdarzeń, traffic/ licznik ruchu
    mail/          wysyłka przez Resend, szablony
    cli/           komendy nest-commander
    main.ts        serwer HTTP;  cli.ts  CLI (te same moduły, bez HTTP)
  api/test/        testy integracyjne (prawdziwy Postgres) i fixture z odpowiedzią API
  web/src/
    app/           router, providery, layout
    features/      energy, reservations, account, admin… (komponenty, hooki, testy obok)
    shared/ui/     komponenty shadcn i wspólne
    lib/api/       klient API
    i18n/          pl.json, en.json
packages/shared/src/  schematy Zod, typy, ErrorCode, stałe (FUELS, CLEAN_FUELS, reguły rezerwacji)
docs/
  DECISIONS.md     decyzje projektowe
  design/          projekt ekranów (wzór wyglądu)
```

## Uruchomienie lokalne

Potrzebne: **Node.js 26** (wersja w `.nvmrc`), **pnpm 12.28** (`npm install -g pnpm@12.28.0`) i **Docker** (lokalna baza i testy integracyjne).

```bash
git clone https://github.com/Wydra123/ev-charging-planne.git
cd ev-charging-planne
pnpm install                                  # buduje też packages/shared
cp apps/api/.env.example apps/api/.env        # wartości domyślne pasują do docker-compose.yml
docker compose up -d db                       # PostgreSQL 17 na localhost:5432
pnpm --filter @ev/api db:migrate              # tabele
pnpm --filter @ev/api db:seed                 # 5 ładowarek i konto demo
pnpm dev                                      # api na :3000, web na :5173
```

- Aplikacja: http://localhost:5173. Serwer Vite przekazuje `/api` do http://localhost:3000.
- Swagger: http://localhost:3000/api/docs.
- Bez `RESEND_API_KEY` e-maile nie są wysyłane, tylko zapisywane w logach api. Lokalnie to wystarcza.
- Admin: załóż konto w aplikacji i nadaj mu rolę w bazie:
  ```bash
  docker compose exec db psql -U ev ev -c "UPDATE users SET role = 'ADMIN' WHERE email = 'ty@example.com';"
  ```

| Komenda | Co robi |
|---|---|
| `pnpm dev` | api i web równolegle, z przeładowaniem |
| `pnpm lint` / `pnpm typecheck` / `pnpm format:check` | ESLint, TypeScript, Prettier |
| `pnpm test` | szybkie testy jednostkowe wszystkich pakietów |
| `pnpm test:int` | testy integracyjne api na prawdziwym Postgresie (wymaga Dockera) |
| `pnpm build` | build wszystkich pakietów |
| `pnpm --filter @ev/api db:generate` | nowa migracja z różnicy w `schema.ts` |
| `pnpm ev <komenda>` | CLI (po `pnpm build` albo `pnpm dev`) |

Po dodaniu zależności do jednego pakietu (`pnpm --filter … add`) uruchom jeszcze `pnpm install` w katalogu głównym, bo inaczej może się nie zbudować `packages/shared`.

## CLI

CLI łączy się bezpośrednio z bazą (`DATABASE_URL` z `apps/api/.env`) i używa tych samych serwisów co API. Przed pierwszym użyciem trzeba zbudować api (`pnpm build`).

```bash
pnpm ev mix                                   # miks na 3 dni (tabela)
pnpm ev window --hours 3                      # najczystsze okno 3 h w kolejnych 48 h
pnpm ev chargers                              # lista ładowarek
pnpm ev login --email kasia@example.com       # hasło z promptu albo ze zmiennej EV_PASSWORD
pnpm ev reserve --charger LDN-01 --start "2026-12-20 18:00" --hours 2   # czas UK
pnpm ev reservations                          # moje rezerwacje
pnpm ev cancel <id>                           # id z ev reservations
pnpm ev logout
```

- Każda komenda z danymi ma `--json`, które wypisuje odpowiedź w formacie API.
- `ev reserve` bez opcji pyta o brakujące dane, jeśli działa w terminalu.
- Rejestracja konta jest tylko w aplikacji webowej.
- Rezerwacja z CLI nie wysyła e-maila, bo CLI nie ma konfiguracji poczty.
- Kody wyjścia: `0` sukces, `1` błędne dane albo problem z kontem, `2` konflikt (np. zajęty termin), `3` brak danych o energii, `4` nieoczekiwany błąd.

## Testy

```bash
pnpm test        # jednostkowe: shared, api, web (ok. 1230 testów, kilkadziesiąt sekund)
pnpm test:int    # integracyjne api: Postgres w Testcontainers (ok. 280 testów, wymaga Dockera)
```

Testy są deterministyczne: zegar jest podmieniany (`FixedClock` w api, sztuczny czas w web), a nic nie łączy się z prawdziwą siecią (fałszywy klient Carbon Intensity w api, MSW w web, `FakeMailer` zamiast Resend). CI (GitHub Actions) uruchamia lint, typecheck, oba rodzaje testów i build przy każdym pushu. Render wdraża api dopiero po zielonym CI.

### Co jest najważniejsze do przetestowania i dlaczego

1. **Obliczenia energii** (`normalizeSlots`, `ukDayRanges`, `dailyMix`, `bestWindow`). To główna wartość aplikacji, a błąd jest tu niewidoczny: zły procent wygląda równie wiarygodnie jak dobry. Dlatego to czyste funkcje testowane na zapisanej **prawdziwej odpowiedzi API** (`apps/api/test/fixtures/carbon-generation-2026-12-09.json`) z wynikami policzonymi niezależnie od kodu (tabele niżej). Do tego przypadki, których w tej odpowiedzi nie ma: zmiana czasu (dzień ma 46 albo 50 półgodzin), dziury w danych, remisy, okno przez północ, zaokrąglenia.
2. **Reguły rezerwacji i brak nakładania.** Konflikt terminów to najgorsze, co może spotkać użytkownika. Reguły terminu mają testy jednostkowe. Brak nakładania pilnuje baza (`EXCLUDE`), więc testują go testy integracyjne na prawdziwym Postgresie, także dwa równoległe żądania o ten sam termin: przechodzi dokładnie jedno.
3. **Kontrakt API.** Testy integracyjne (supertest i prawdziwa baza) sprawdzają statusy, kształt błędów, sesje, uprawnienia admina i dziennik zdarzeń. To ten sam kontrakt, z którego korzystają web i CLI.
4. **Ścieżki użytkownika w web.** Testing Library i MSW: rezerwacja, anulowanie, komunikat dla każdego kodu błędu, logowanie, panel admina. Testy szukają elementów po rolach i nazwach dostępnych, tak jak czytnik ekranu, więc pilnują też dostępności. Osobne testy sprawdzają, że `pl.json` i `en.json` mają te same klucze, i kontrast kolorów we wszystkich motywach.
5. **CLI.** Komendy uruchamiane na prawdziwej bazie: wynik, kody wyjścia, sesja w pliku.

### Przypadki brzegowe

| Przypadek | Oczekiwane zachowanie |
|---|---|
| API dokłada półgodzinę kończącą się w punkcie `from` | odrzucona |
| Powtórzone albo pomieszane półgodziny | deduplikacja i sortowanie |
| Dzień przejścia na czas letni / zimowy | 46 / 50 półgodzin zamiast 48 |
| „Pojutrze” niepełne (prognoza ok. 48 h) | średnia z dostępnych półgodzin, `isComplete: false`, odznaka w UI |
| Dzień bez danych | `cleanShare: null`, nie może być najczystszym dniem |
| Remis dni albo okien | wcześniejszy dzień / najwcześniejsze okno; porównanie w całkowitych dziesiątych procenta, bez błędów float |
| Dziura w danych | okno jej nie przeskakuje |
| Brak okna danej długości | `503 INSUFFICIENT_DATA` |
| Awaria Carbon Intensity API | ostatnie dane z `stale: true`; bez nich `503 UPSTREAM_UNAVAILABLE` i komunikat w UI |
| Rezerwacja w przeszłości, 0 h, 7 h, 2,5 h, start o 10:15 | `422` z konkretnym kodem |
| Rezerwacja 10:00–12:00 i 12:00–14:00 | obie przechodzą (przedziały półotwarte) |
| Dwa równoległe żądania o ten sam termin | dokładnie jedno `201`, drugie `409 SLOT_TAKEN` |
| Anulowanie cudzej albo nieistniejącej rezerwacji | `404` (nie zdradzamy istnienia) |
| Anulowanie rozpoczętej rezerwacji | `409 RESERVATION_STARTED` |
| Złe hasło i nieznany e-mail | ta sama odpowiedź `401` i podobny czas |
| Zablokowane konto | `403 ACCOUNT_BLOCKED` dopiero po poprawnym haśle, stare sesje nie działają |

### Wartości oczekiwane z prawdziwej odpowiedzi API

Policzone niezależnie od kodu dla fixture z 2026-12-09 i chwili `now = 2026-12-09T13:40Z`. Testy `normalize-slots.spec.ts`, `uk-day-ranges.spec.ts`, `daily-mix.spec.ts` i `best-window.spec.ts` (api) oraz dane testowe web (`apps/web/src/test/best-window.ts`) sprawdzają dokładnie te liczby.

- **normalizeSlots**, zakres `[2026-12-09T00:00Z, 2026-12-12T00:00Z)`: 127 półgodzin na wejściu, **126** po normalizacji; pierwsza od `2026-12-09T00:00Z`, ostatnia do `2026-12-11T15:00Z`, bez dziur.
- **ukDayRanges**: dni 2026-12-09, 10 i 11 po 48 półgodzin; 2026-10-25 → 50 (start `2026-10-24T23:00Z`); 2027-03-28 → 46; dla `now = 2026-07-01T23:30Z` „dziś” to 2026-07-02.
- **dailyMix**:

  | Dzień | Półgodziny | Czysta energia | Wiatr | Gaz |
  |---|---|---|---|---|
  | 2026-12-09 | 48/48 | 59,39 % | 40,35 % | 38,18 % |
  | 2026-12-10 | 48/48 | 66,70 % | 50,71 % | 30,03 % |
  | 2026-12-11 | 30/48 (niepełny) | 56,29 % | 36,16 % | 40,51 % |

  Najczystszy dzień: 2026-12-10.
- **bestWindow** (horyzont `now + 48 h`, pierwszy kandydat to półgodzina od 14:00Z):

  | Godziny | Start | Koniec | Czysta energia |
  |---|---|---|---|
  | 1 | 2026-12-10T04:00Z | 05:00Z | 80,70 % |
  | 2 | 2026-12-10T03:30Z | 05:30Z | 79,78 % |
  | 3 | 2026-12-10T03:00Z | 06:00Z | 79,17 % |
  | 4 | 2026-12-10T02:30Z | 06:30Z | 77,93 % |
  | 5 | 2026-12-10T02:00Z | 07:00Z | 76,82 % |
  | 6 | 2026-12-10T01:30Z | 07:30Z | 75,86 % |

  Okno 4 h ma średnią dokładnie 77,925 %. Zaokrąglamy przez `Math.round(x * 100) / 100` (77,93), bo `toFixed(2)` dałoby 77,92 przez zapis binarny.

## Wdrożenie

| Część | Gdzie | Konfiguracja |
|---|---|---|
| Frontend | Vercel, statyczny build | [`apps/web/vercel.json`](apps/web/vercel.json) |
| Backend | Render, obraz Docker, plan darmowy, Frankfurt | [`render.yaml`](render.yaml), [`apps/api/Dockerfile`](apps/api/Dockerfile) |
| Baza | Neon, PostgreSQL 17, Frankfurt | — |
| E-maile | Resend | klucz w zmiennych Rendera |
| Harmonogram | GitHub Actions co 15 minut | [`.github/workflows/reminders.yml`](.github/workflows/reminders.yml) |

Push na `main` wdraża frontend od razu, a backend po zielonym CI. Przeglądarka rozmawia tylko z adresem Vercela, który przekazuje `/api/*` do Rendera. Dzięki temu ciasteczko sesji należy do tej samej witryny co strona (szczegóły w decyzjach).

Kontener api przy każdym starcie najpierw wykonuje migracje bazy, a dopiero potem uruchamia serwer. Nieudana migracja zatrzymuje start, a ruch dalej obsługuje poprzednia wersja. Migracje muszą być wstecznie zgodne (tylko dodają kolumny i tabele), bo przez chwilę działają naraz stara i nowa wersja api.

**Zmienne środowiskowe api** (Render; lokalnie `apps/api/.env`, wzór w `.env.example`):

| Zmienna | Wymagana | Opis |
|---|---|---|
| `DATABASE_URL` | tak | connection string Neona, bez poolingu, z `sslmode=require` |
| `CORS_ORIGIN` | tak | adres frontendu, np. `https://ev-charging-planne.vercel.app` |
| `RESEND_API_KEY` | nie | klucz Resend; bez niego e-maile trafiają tylko do logów |
| `MAIL_FROM` | nie | nadawca; domyślnie testowy adres Resend, który dostarcza tylko na adres właściciela konta Resend |
| `CRON_SECRET` | nie | wspólny sekret harmonogramu (min. 16 znaków), ten sam w Renderze i w sekretach GitHub Actions; bez niego przypomnienia nie wychodzą, a nieobecności nie są oznaczane |
| `APP_URL` | nie | adres aplikacji w linkach w e-mailach; domyślnie pierwszy `CORS_ORIGIN` |

Frontend na Vercelu nie potrzebuje żadnych zmiennych.

**Jednorazowo po pierwszym wdrożeniu:**
- **Ładowarki i konto demo.** Darmowy Render nie ma terminala, więc seed uruchamia się z własnego komputera na bazie produkcyjnej: `DATABASE_URL="<connection string z Neona>" pnpm --filter @ev/api db:seed`. Seed jest idempotentny. Ponowne uruchomienie przywraca konto demo do stanu początkowego i nie rusza innych danych.
- **Admin.** Rolę nadaje się ręcznie w bazie (Neon → SQL Editor): `UPDATE users SET role = 'ADMIN' WHERE email = '…';`. W aplikacji nie ma takiego przycisku, więc nikt nie zostanie adminem przez rejestrację.
- **Przypomnienia i nieobecności.** `RESEND_API_KEY` i `CRON_SECRET` w Renderze oraz sekret `CRON_SECRET` w GitHubie (Settings → Secrets and variables → Actions). Zadanie `Reminders` co 15 minut woła `POST /api/internal/reminders/run` i `POST /api/internal/no-shows/run` z nagłówkiem `X-Cron-Secret`.

**Darmowe plany.** Render usypia api po 15 minutach bez ruchu, a obudzenie trwa ok. minuty. Neon ma miesięczny limit obliczeń. Dlatego health check Rendera używa `/api/health/live`, który nie pyta bazy. Stan bazy pokazuje `/api/health`.

## Konwencje w kodzie

- Kod, komentarze, testy i commity po angielsku; interfejs po polsku i angielsku, wszystkie teksty przez i18n (`apps/web/src/i18n`).
- Bez `any` (zamiast tego `unknown` i parsowanie Zodem) i bez `!` bez komentarza.
- `new Date()` / `Date.now()` tylko w `SystemClock` (api) i `useNow` (web). Wszystko inne dostaje czas z zewnątrz.
- Walidacja na brzegach wspólnymi schematami (`createZodDto` w api, parsowanie odpowiedzi w web).
- Komponenty web nie wołają `fetch`: robią to hooki TanStack Query w folderze feature'a.
- Pliki `kebab-case`, klasy i komponenty `PascalCase`, reszta `camelCase`.
- Komentarze wyjaśniają „dlaczego”, nie „co”. Odwołania typu `D-152` w komentarzach prowadzą do [docs/DECISIONS.md](docs/DECISIONS.md).
- Commity według Conventional Commits, np. `feat(api): …`, `fix(web): …`.

## Znane ograniczenia

- **Bezpieczeństwo kont:** brak limitu prób logowania, resetu hasła i potwierdzania adresu e-mail. Admin nie ma drugiego składnika logowania (2FA z projektu ekranów jest odłożone).
- **E-maile:** bez własnej domeny w Resend przychodzą tylko na adres właściciela konta Resend. Przypomnienia wysyła harmonogram GitHub Actions, który bywa opóźniony o kilkanaście minut.
- **Prognoza** sięga ok. 48 godzin, więc „pojutrze” jest zwykle niepełne, a okno ładowania nie wybiega dalej.
- **Jedna instancja api:** cache prognozy, licznik ruchu i lista ostatnich żądań są w pamięci, a migracje działają przy starcie kontenera.
- **Podglądy Vercela** (gałęzie, pull requesty) korzystają z produkcyjnego api i bazy.
- **Brak testów end-to-end** (Playwright): ścieżki są pokryte testami komponentów i integracyjnymi, ale nie w prawdziwej przeglądarce.
- **Niezrobione pomysły:** szacunek CO₂ w kg, scena 3D, porównanie prognozy z rzeczywistością.
- Repozytorium w folderze OneDrive potrafi zablokować plik w trakcie testów (`EBUSY`) albo przerwać lokalny `docker build`. Pomaga trzymanie repo poza OneDrive.
