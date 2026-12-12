# Decyzje projektowe

> **Status:** decyzje D-01…D-60 to propozycje startowe. Przejrzyj je przed etapem 2 i zmień, co chcesz — Claude Code traktuje ten plik jako źródło prawdy.
> Nowe decyzje podjęte w trakcie trafiają do sekcji „Log decyzji” na dole. README na końcu streszcza najważniejsze z nich.

## Architektura

**D-01 Monorepo pnpm** — `apps/api`, `apps/web`, `packages/shared`.
Dlaczego: jeden kontrakt typów i schematów dla FE, BE i CLI, jeden CI; zadanie dopuszcza monorepo z wyraźnie rozdzielonymi aplikacjami (R-TECH-4).

**D-02 NestJS 11 + nestjs-zod** — moduły, DI i Swagger „z pudełka”, łatwe testy, struktura czytelna dla kolejnego programisty (R-GEN-2).
Wersja 11, a nie 12: `nestjs-zod` (walidacja + Swagger ze schematów Zod) ma peer deps tylko na Nest 10/11. Nest 12 wymagałby własnego pipe'a i ręcznego opisu Swaggera.

**D-03 Drizzle ORM + pg** — migracje w czystym SQL (potrzebne `btree_gist` i `EXCLUDE`, których ORM-y nie modelują), bezpośredni dostęp do kodów błędów Postgresa (`23P01`).

**D-04 Wspólne schematy Zod w `packages/shared`** — walidują wejście API (nestjs-zod) i odpowiedzi w FE. Jedno źródło prawdy o kształcie danych.

**D-05 CLI jako drugi punkt wejścia backendu** (`nest-commander`) na tych samych serwisach co HTTP. Pokazuje, że logika nie zależy od transportu; serwisy nie mogą znać obiektów HTTP.

## Energia

**D-10 Granice dni w strefie `Europe/London`** — to siatka brytyjska, więc „dziś” to dzień kalendarzowy w Londynie w chwili zapytania. Dzień ma zwykle 48 slotów, **46** w dniu przejścia na czas letni (np. 2027-03-28) i **50** w dniu powrotu na zimowy (np. 2026-10-25).

**D-11 Pobieranie danych** — jedno zapytanie `/generation/{start dziś}/{start dziś + 3 dni}` (granice z D-10, w UTC). Potem: odrzucamy sloty z `from` poza `[start, end)` (API dokłada slot kończący się w `from`), deduplikujemy po `from`, sortujemy rosnąco.

**D-12 Średnia dnia** — średnia arytmetyczna z dostępnych slotów danego dnia (wszystkie mają po 30 min, więc to jednocześnie średnia ważona czasem). Udział czystej energii dnia = suma średnich pięciu czystych źródeł. Nie normalizujemy do 100% — API zwraca sumy 99,8–100,1 przez zaokrąglenia.

**D-13 Kompletność danych (R-FAQ-1)** — każdy dzień zwraca `slotsAvailable`, `slotsExpected`, `isComplete`. Dzień bez żadnego slotu ma `cleanShare: null` i puste `fuels`. Najczystszy dzień = najwyższy `cleanShare` wśród dni z danymi; przy remisie wcześniejszy. FE ostrzega, gdy najczystszy dzień jest niepełny.

**D-14 Horyzont okna** — „dwa kolejne dni” interpretujemy jako **48 h od teraz**, a nie „jutro + pojutrze”: użytkownik dostaje też dzisiejsze wieczorne okna, a prognoza API i tak sięga ok. 48 h. Kandydaci: sloty z `from >= now` (czyli najbliższy pełny slot; okno nie zaczyna się w przeszłości) i `to <= now + 48 h`, w ramach dostępnej prognozy.

**D-15 Algorytm okna** — okno = `2 × hours` kolejnych **ciągłych** slotów (`poprzedni.to === następny.from`); okno nie przeskakuje dziur w danych. Przesuwamy okno po slotach (sumy prefiksowe). Porównujemy **sumy w całkowitych dziesiątych częściach procenta** (`Math.round(perc * 10)`), żeby uniknąć błędów float przy remisach; remis → najwcześniejsze okno. Brak pasującego okna → `503 INSUFFICIENT_DATA`.

**D-16 Cache i awarie API** — odpowiedź zewnętrznego API trzymamy w pamięci 10 min (klucz = zakres). Timeout 8 s, jedno ponowienie przy błędzie sieci lub 5xx. Gdy API nie odpowiada, a jest cache: zwracamy przeterminowane dane z `stale: true`. Bez cache: `503 UPSTREAM_UNAVAILABLE`.

**D-17 `generatedAt`** — odpowiedzi energii mają czas pobrania danych, żeby FE mógł pokazać „dane z 14:30”.

## Rezerwacje

**D-20 Przedziały półotwarte `[start, end)`** — 10:00–12:00 i 12:00–14:00 nie kolidują.

**D-21 Reguły terminu (R-BE-5)** — start jest wielokrotnością 30 min (zgodnie ze slotami energii), `start >= now` według zegara serwera, najwyżej 30 dni naprzód; `hours` to liczba całkowita 1–6; `end = start + hours`. Walidacja zawsze na serwerze; FE tylko ją powiela dla wygody.

**D-22 Brak nakładania (R-BE-6)** — ograniczenie `EXCLUDE USING gist (charger_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE (status = 'ACTIVE')` z rozszerzeniem `btree_gist`. Odporne na wyścigi (dwa równoległe żądania), w przeciwieństwie do „najpierw SELECT, potem INSERT”. Błąd `23P01` → `409 SLOT_TAKEN`; w `details` zwracamy kolidujący przedział (bez danych klienta).

**D-23 Anulowanie** — miękkie: `status = 'CANCELLED'` + `cancelled_at`. Tylko własna rezerwacja (cudza lub nieistniejąca → `404`, nie zdradzamy istnienia) i tylko przed jej startem (inaczej `409 RESERVATION_STARTED`).

**D-24 Tożsamość: anonimowy `X-Client-Id`** *(zastąpione przez D-143 i D-144: konta i sesje)* (UUID v4) — FE generuje go i trzyma w `localStorage`, CLI w pliku konfiguracyjnym w katalogu domowym. Logowanie nie było wymagane; to świadome uproszczenie, łatwe do zastąpienia prawdziwym uwierzytelnianiem. Brak/niepoprawny nagłówek → `400 MISSING_CLIENT_ID`.

**D-25 Zajętość ładowarki** *(`mine` z sesji zamiast `X-Client-Id`, D-144)* — `GET /api/chargers/:id/bookings` zwraca same przedziały z flagą `mine` (liczoną z `X-Client-Id`, jeśli jest), bez danych innych klientów.

## API

**D-30 Endpointy** (prefiks `/api`) *(rezerwacje wymagają sesji zamiast `X-Client-Id`, nowe endpointy kont: D-143)*

| Metoda | Ścieżka | Opis | Sukces |
|---|---|---|---|
| GET | `/health` | status API i bazy | 200 |
| GET | `/energy/mix` | miks na 3 dni | 200 |
| GET | `/energy/best-window?hours=1..6` | najczystsze okno | 200 |
| GET | `/chargers` | lista ładowarek | 200 |
| GET | `/chargers/:id` | szczegóły ładowarki | 200 |
| GET | `/chargers/:id/bookings?from=&to=` | zajęte przedziały (z `mine`) | 200 |
| POST | `/reservations` | utwórz (`X-Client-Id`) | 201 |
| GET | `/reservations` | moje rezerwacje (`X-Client-Id`) | 200 |
| DELETE | `/reservations/:id` | anuluj (`X-Client-Id`) | 204 |
| GET | `/docs` | Swagger UI | 200 |

Przykład `GET /api/energy/mix` (wartości z fixture z 2026-12-09):

```json
{
  "generatedAt": "2026-12-09T13:40:00Z",
  "stale": false,
  "cleanestDate": "2026-12-10",
  "days": [
    {
      "date": "2026-12-09",
      "fuels": { "biomass": 6.56, "coal": 0, "imports": 1.97, "gas": 38.18, "nuclear": 11.36, "other": 0.43, "hydro": 0.32, "solar": 0.79, "wind": 40.35 },
      "cleanShare": 59.39,
      "slotsAvailable": 48,
      "slotsExpected": 48,
      "isComplete": true,
      "slots": [
        { "from": "2026-12-09T00:00:00.000Z", "cleanShare": 74.3 },
        { "from": "2026-12-09T00:30:00.000Z", "cleanShare": 74.9 }
      ]
    }
  ]
}
```

`slots` skrócone do dwóch: pełna lista ma `slotsAvailable` półgodzin (D-169).

Przykład `GET /api/energy/best-window?hours=3`:

```json
{
  "generatedAt": "2026-12-09T13:40:00Z",
  "stale": false,
  "window": { "start": "2026-12-10T03:00:00Z", "end": "2026-12-10T06:00:00Z", "hours": 3, "cleanShare": 79.17 }
}
```

Wartości procentowe w API zaokrąglamy do 2 miejsc dopiero przy serializacji; FE pokazuje 1 miejsce.

**D-31 Błędy** *(nowe kody kont w D-143; `MISSING_CLIENT_ID` usunięty w T3.20c, D-144)* — `{ "error": { "code": "SLOT_TAKEN", "message": "…", "details": { … } } }`. FE tłumaczy komunikat po `code` (i18n), `message` jest awaryjny i dla CLI. Kody (`ErrorCode` w `packages/shared`):

| Kod | HTTP | CLI exit |
|---|---|---|
| `VALIDATION_ERROR` | 400 | 1 |
| `UNAUTHENTICATED` | 401 | 1 |
| `INVALID_CREDENTIALS` | 401 | 1 |
| `FORBIDDEN` | 403 | 1 |
| `EMAIL_TAKEN` | 409 | 1 |
| `RESERVATION_IN_PAST` | 422 | 1 |
| `INVALID_DURATION` | 422 | 1 |
| `INVALID_START_ALIGNMENT` | 422 | 1 |
| `RESERVATION_TOO_FAR` | 422 | 1 |
| `NOT_FOUND` | 404 | 1 |
| `SLOT_TAKEN` | 409 | 2 |
| `RESERVATION_STARTED` | 409 | 2 |
| `INSUFFICIENT_DATA` | 503 | 3 |
| `UPSTREAM_UNAVAILABLE` | 503 | 3 |
| `INTERNAL_ERROR` | 500 | 4 |

**D-32 Czasy** — API przyjmuje i zwraca ISO 8601 UTC z `Z`. FE pokazuje czas lokalny użytkownika, a gdy strefa różni się od brytyjskiej — dodatkowo czas UK.

## Frontend

**D-40 Wizualizacja miksu** — 3 karty dni (donut udziałów, duża liczba „% czystej energii”, odznaka „najczystszy dzień”, odznaka „niepełne dane: x/48”) + wykres porównawczy dni. Kolory paliw stałe w całej aplikacji i czytelne dla daltonistów.

**D-41 Kalendarz** — własny widok tygodnia (dni × godziny) dla wybranej ładowarki. Pełna kontrola nad wyglądem, brak płatnych pluginów (widoki zasobów w FullCalendar są płatne). Pozycjonowanie bloków liczy czysta funkcja z testami.

**D-42 i18n (PL/EN) i motyw jasny/ciemny od początku** *(motywy i personalizacja: D-147)* — dodane na starcie kosztują chwilę, doklejane na końcu wymagają przeróbki wszystkich komponentów.

## Infrastruktura

**D-50 Wdrożenie** — web → Vercel (statyczny build; Vercel przekazuje `/api/*` do api, więc przeglądarka widzi jedną witrynę), api → Render (web service z obrazu Docker, plan darmowy, Frankfurt, auto-deploy z `main` po zielonym CI), baza → Neon (Frankfurt). Darmowy Render usypia api po 15 min bez ruchu (pierwsze żądanie ok. minuty). Health check Rendera i opcjonalny zewnętrzny monitoring patrzą na `GET /api/health/live`. Gdy API jest nieosiągalne, FE pokazuje baner zamiast pustego ekranu. Wariant z własnym VPS i Coolify (D-131) jest odłożony, bo przy tworzeniu projektu nie było wolnych maszyn (D-168).

**D-51 Migracje i seed** — migracje uruchamiane automatycznie przy wdrożeniu; seed idempotentny (upsert po kodzie ładowarki).

## Język

**D-60** Kod, komentarze, commity: angielski. README: polski. UI: polski i angielski.

---

## Log decyzji

Format:

```
### D-100 Tytuł (RRRR-MM-DD, T…)   ← kolejne: D-101, D-102…
Kontekst: …
Decyzja: …
Alternatywy: …
Konsekwencje: …
```

<!-- Nowe decyzje dopisuj poniżej. -->

### D-100 pnpm instalowany bez corepack (2026-12-09, T0.3)
Kontekst: Node 26 (obecny LTS) nie zawiera już `corepack`, więc `corepack enable` nie zadziała.
Decyzja: wersję pnpm przypinamy w `packageManager` (`pnpm@12.28.0`); pnpm 12 zapisuje ją też w `pnpm-lock.yaml`. Lokalnie instalacja przez `npm i -g pnpm@12.28.0`, w CI przez `pnpm/action-setup` (czyta `packageManager`).
Alternatywy: osobna instalacja `corepack` z npm — dodatkowy krok bez korzyści.
Konsekwencje: README (T8.1) musi podać polecenie instalacji pnpm.

### D-101 TypeScript 6.0 zamiast 7 (2026-12-10, T0.4)
Kontekst: najnowsza stabilna wersja to TypeScript 7 (kompilator przepisany od nowa), ale `typescript-eslint` 8.75 wymaga `typescript <6.1.0`, a narzędzia korzystające z API kompilatora (lint z typami, generowanie d.ts) jeszcze go nie obsługują.
Decyzja: `typescript@~6.0.3` — ostatnia linia zgodna z całym stackiem; `~` przepuszcza tylko poprawki.
Alternatywy: TS 7 bez lintowania z typami — tracimy reguły typu `no-floating-promises`.
Konsekwencje: przejście na TS 7, gdy `typescript-eslint` i tsup go obsłużą (osobne zadanie).

### D-102 Jeden ESLint i Prettier w katalogu głównym (2026-12-10, T0.4)
Kontekst: monorepo z trzema pakietami; T0.3 przekazywał `lint` do pakietów.
Decyzja: `pnpm lint` = `eslint .` z jednym `eslint.config.mjs` (`recommendedTypeChecked`, `projectService` sam znajduje `tsconfig.json` każdego pakietu). Pakiety nie mają własnych skryptów `lint`. Prettier pomija Markdown (dokumenty pisane ręcznie) i fixtures. `.gitattributes` wymusza LF niezależnie od `core.autocrlf`.
Alternatywy: `lint` w każdym pakiecie — trzy uruchomienia i więcej konfiguracji bez korzyści.
Konsekwencje: nowa reguła lub wyjątek dla pakietu trafia do wspólnego configu (blok z `files: ['apps/web/**']`).

### D-103 Kształt odpowiedzi `GET /api/health` (2026-12-10, T1.1)
Kontekst: T1.5 podaje tylko pola `{ status, db, version }`, bez wartości `status`.
Decyzja: `{ status: 'ok' | 'degraded', db: 'ok' | 'error', version: string }` (`HealthResponseSchema` w `@ev/shared`). `degraded` = API działa, ale baza nie odpowiada.
Alternatywy: samo `status: 'ok'` — FE nie odróżniłby „API żyje, baza nie” bez czytania `db`.
Konsekwencje: kod HTTP przy `degraded` (200 czy 503) ustalamy w T1.5.

### D-104 Zgoda na skrypty instalacyjne tylko z listy (2026-12-10, T1.1)
Kontekst: pnpm 12 domyślnie blokuje skrypty `postinstall` zależności i wtedy `pnpm install` kończy się kodem 1 (zablokowałoby to CI).
Decyzja: dozwolone pakiety wpisujemy jawnie w `allowBuilds` w `pnpm-workspace.yaml` (`pnpm approve-builds <pakiet>`). Na start tylko `esbuild` (używany przez tsup; skrypt sprawdza binarkę platformy).
Alternatywy: zezwolenie na wszystkie skrypty — gorsze dla bezpieczeństwa łańcucha dostaw.
Konsekwencje: każda nowa zależność ze skryptem (np. `@swc/core`) wymaga świadomego dopisania do listy.

### D-105 Budowanie i uruchamianie api bez Nest CLI (2026-12-10, T1.2)
Kontekst: szkielet Nest bez `nest new`; Nest CLI i ts-node nie są w Stacku.
Decyzja: `build` = `tsc -p tsconfig.build.json` (CommonJS przez `module: NodeNext` bez `"type": "module"`). `dev` = jednorazowy `tsc`, potem równolegle `tsc --watch` i `node --watch --env-file-if-exists=.env dist/main.js` (`pnpm run "/^dev:/"` — działa w cmd/PowerShell i bashu). `.env` wczytuje sam Node, bez `dotenv`. Konfiguracja: `parseEnv` (Zod) w `common/config`, jedyne miejsce czytające `process.env`, wstrzykiwana tokenem `APP_CONFIG`; błędna konfiguracja zatrzymuje start z listą złych zmiennych.
Alternatywy: `@nestjs/cli` (`nest start --watch`) — znany Nestowcom, ale ciężki (webpack, fork-ts-checker) i spoza Stacku.
Konsekwencje: zero dodatkowych zależności; usunięte pliki źródłowe zostają w `dist/` do ręcznego wyczyszczenia.

### D-106 Testy jednostkowe api obok kodu (2026-12-10, T1.3)
Kontekst: CLAUDE.md przewiduje `apps/api/test/` dla testów integracyjnych/e2e, ale nie mówi, gdzie leżą testy jednostkowe.
Decyzja: testy jednostkowe jako `src/**/*.spec.ts` obok testowanego pliku (`pnpm test`); `tsconfig.build.json` je wyklucza, więc nie trafiają do `dist/`. Integracyjne i e2e w `test/` z osobnym wzorcem (`test:int`, od T3.5). Vitest przez `unplugin-swc`, bo domyślna transformacja Vite gubi metadane dekoratorów. Config to `vitest.config.mts`, bo pakiet api jest CommonJS. Importy z `vitest` jawne, bez `globals`.
Alternatywy: wszystkie testy w `test/` — dalej od kodu, łatwiej o nieaktualny test.
Konsekwencje: `tsconfig.json` (typecheck, lint) obejmuje testy; `rootDir`/`outDir` są tylko w `tsconfig.build.json`.

### D-107 Drizzle 0.45 i miejsce migracji (2026-12-10, T1.4)
Kontekst: Drizzle ORM 1.0 jest dopiero w RC; najnowsza stabilna to 0.45.
Decyzja: `drizzle-orm@^0.45` + `drizzle-kit@^0.31`. Schemat w `src/database/schema.ts`, migracje SQL w `src/database/migrations/` (generowane `db:generate`, ręczny SQL z D-22 dopisywany do wygenerowanych plików). `drizzle.config.ts` sam wczytuje `.env` (`process.loadEnvFile`), bo drizzle-kit działa poza Nestem. `DatabaseModule` (globalny) udostępnia `PG_POOL` i `DRIZZLE`, a przy zamknięciu aplikacji woła `pool.end()`, żeby CLI i testy kończyły się bez wiszących połączeń.
Alternatywy: Drizzle 1.0 RC — nowsze API, ale niestabilne przed oddaniem projektu.
Konsekwencje: uruchamianie migracji na produkcji (drizzle-kit to devDependency) rozstrzygamy w T3.16.

### D-108 `@swc/core` przypięty do 1.15 (2026-12-11, po T1.4)
Kontekst: `@swc/core` 1.16 nie ładuje binarki z `node_modules`, tylko kopiuje ją do `C:\ProgramData\swc-native-…` i ładuje kopię. Na Windows z włączonym Smart App Control taka kopia (nowy plik bez reputacji) jest blokowana („Zasady kontroli aplikacji zablokowały ten plik”, Code Integrity 3077/3033) i `pnpm test` w api nie startuje. Wersja 1.15.47 ładuje binarkę bezpośrednio z pakietu i działa przy włączonym Smart App Control (sprawdzone, łącznie z metadanymi dekoratorów).
Decyzja: `"@swc/core": "~1.15.47"` w `apps/api` (poprawki 1.15.x tak, 1.16 nie). `unplugin-swc` bez zmian.
Alternatywy: wyłączenie Smart App Control (decyzja o bezpieczeństwie maszyny, na wielu wersjach Windows nieodwracalna); rezygnacja z `unplugin-swc` na rzecz transformatora oxc w Vite (zmiana Stacku).
Konsekwencje: CI (Linux) nie ma tego problemu. Wracamy do najnowszej wersji, gdy SWC przestanie kopiować binarkę albo projekt nie będzie rozwijany na Windows ze Smart App Control.

### D-109 `@ev/shared` budowany przy instalacji (2026-12-11, T1.5)
Kontekst: api importuje `@ev/shared` z `dist/` (CJS + `.d.cts`). Na świeżym klonie i w CI `dist/` nie istnieje, więc typecheck, lint i testy api by padały; przy `pnpm dev` `tsup --watch` czyścił `dist/` w chwili, gdy api je czytało.
Decyzja: root `postinstall` = `pnpm --filter @ev/shared build` (po świeżej instalacji shared jest gotowy); w `tsup.config.ts` `clean` tylko przy jednorazowym buildzie, nie w trybie watch.
Alternatywy: warunek eksportu `source` wskazujący `src/` (+ `customConditions` w tsconfig i Vitest) — bez budowania dla typecheck/testów, ale więcej konfiguracji do zrozumienia, a runtime i tak potrzebuje `dist/`.
Konsekwencje: po zmianie w shared bez uruchomionego `pnpm dev` trzeba wywołać `pnpm --filter shared build`. pnpm 12 pomija `postinstall`, gdy instalacja nic nie zmienia.

### D-110 `GET /api/health` zawsze zwraca 200 (2026-12-11, T1.5)
Kontekst: D-103 odłożyło kod HTTP dla `status: 'degraded'`.
Decyzja: 200, gdy proces żyje; stan bazy w body (`db: 'error'`, `status: 'degraded'`). Sprawdzenie bazy to `select 1`; pula ma `connectionTimeoutMillis: 5000`, więc niedostępna baza daje odpowiedź w ≤ 5 s zamiast zawieszenia. `version` z `apps/api/package.json`.
Alternatywy: 503 przy `degraded` (readiness) — health check Rendera restartowałby api przy awarii lub uśpieniu bazy (Neon), co nic nie naprawia.
Konsekwencje: monitoring i FE patrzą na pole `db`, nie na kod HTTP.

### D-111 Szkielet web: jeden tsconfig, `VITE_API_URL` jako origin, react-hooks w ESLint (2026-12-11, T1.6)
Kontekst: szablon Vite tworzy trzy tsconfigi z referencjami; web musi znać adres api; reguły hooków nie są w Stacku.
Decyzja: jeden `apps/web/tsconfig.json` (Bundler, `react-jsx`, DOM) — prościej dla `projectService` w ESLint. `VITE_API_URL` = origin api **bez** `/api`, walidowany Zodem przy starcie (`src/lib/env.ts`); lokalnie bez proxy Vite — api ma `localhost:5173` w `CORS_ORIGIN`, więc dev działa jak produkcja. `eslint-plugin-react-hooks` (`recommended-latest`) dla `apps/web/**`. Zapytania przez hooki TanStack Query w folderze feature'a (`use-health.ts`), parsowane schematem z shared.
Alternatywy: proxy `/api` w Vite — ukrywa problemy z CORS do czasu wdrożenia.
Konsekwencje: brak `VITE_API_URL` przy buildzie produkcyjnym kończy się błędem w konsoli przy starcie aplikacji (ustawiamy go w Vercel, T1.10).

### D-112 Testy web: jsdom, MSW 3 i twardy błąd przy żądaniu bez handlera (2026-12-11, T1.7)
Kontekst: Testing Library potrzebuje DOM; MSW 3 zmienił opcję `onUnhandledRequest` na `onUnhandledFrame`, a strategia `'error'` tylko odrzuca `fetch` — komponent pokazuje wtedy stan błędu i test **przechodzi**, choć żądanie nie miało handlera.
Decyzja: Vitest w `vite.config.ts` (`jsdom`, `src/**/*.spec.{ts,tsx}` jak w api, `VITE_API_URL=http://api.test`). `src/test/setup.ts`: własny `onUnhandledFrame` zapisuje żądanie i je odrzuca (nie idzie do sieci), a `afterEach` failuje test z listą takich żądań. Handlery MSW definiuje każdy test (`server.use`); `renderWithProviders` daje świeży `QueryClient` bez ponowień.
Alternatywy: `happy-dom` — szybszy, ale mniej zgodny z Testing Library; strategia `'error'` — przepuszcza błędy jak opisano wyżej.
Konsekwencje: test, który zapomni o handlerze, zawsze jest czerwony z URL-em żądania w komunikacie.

### D-113 Nie omijamy `minimumReleaseAge` pnpm (2026-12-11, T1.7)
Kontekst: pnpm 12 nie instaluje wersji młodszych niż 1 dzień (ochrona przed świeżo podmienionymi paczkami). Przy `pnpm add jsdom@^31.2.0` (wydany kilka godzin wcześniej) pnpm sam dopisał `minimumReleaseAgeExclude: jsdom@31.2.0` do `pnpm-workspace.yaml`.
Decyzja: wyjątków nie dodajemy. Zakres wersji podajemy tak, by pasowała dojrzała wersja (tu `jsdom@^31.0.1` → 31.0.1); nowsze wejdą przy kolejnej aktualizacji.
Alternatywy: wyjątek dla konkretnej wersji — tylko świadomie, z uzasadnieniem w tym logu (np. krytyczna poprawka bezpieczeństwa).
Konsekwencje: „najnowsza stabilna” w praktyce znaczy „najnowsza starsza niż 1 dzień”. Po `pnpm add` sprawdzamy diff `pnpm-workspace.yaml`.

### D-114 CI: jeden job, push na `main` + PR (2026-12-11, T1.8)
Kontekst: CI ma pilnować, by każdy commit był zielony (CLAUDE.md).
Decyzja: `.github/workflows/ci.yml` — `push` tylko na `main` i każdy `pull_request` (bez podwójnych przebiegów na gałęziach z PR), `concurrency` anuluje starszy przebieg. Jeden job: `pnpm install --frozen-lockfile` → `lint` → `format:check` → `typecheck` → `test` → `build`, każdy jako osobny krok (od razu widać, co padło). Wersje pnpm i Node z `packageManager` i `.nvmrc`; cache pnpm przez `setup-node`.
Alternatywy: macierz/joby per pakiet — szybsze przy dużym repo, tu niepotrzebna złożoność.
Konsekwencje: `test:int` (Testcontainers) dochodzi do CI w T3.5.

### D-115 Obraz api przez `pnpm deploy`, Render z `checksPass`, Vercel z jawnym pnpm (2026-12-11, T1.9)
Kontekst: api jest częścią monorepo (lockfile i `packages/shared` w root); Node 26 nie ma corepack; darmowe usługi z D-50.
Decyzja: `apps/api/Dockerfile` budowany z kontekstem w root: etap build instaluje tylko `@ev/api...`, buduje shared + api i robi `pnpm deploy --prod` (samodzielny katalog z `dist` i produkcyjnymi zależnościami; `"files": ["dist"]` w api, bo `dist/` jest w `.gitignore`); etap runtime `node:26-alpine` jako użytkownik `node`. Render: Blueprint (`render.yaml`), region Frankfurt (jak Neon), `healthCheckPath: /api/health`, `autoDeployTrigger: checksPass` (wdraża tylko po zielonym CI), `buildFilter` pomija zmiany samego web. Vercel: Root Directory `apps/web`, `installCommand` instaluje `pnpm@12.28.0` jawnie (bez corepack Vercel wziąłby własną wersję), build `pnpm --filter @ev/web... build`, rewrite SPA. Neon: połączenie bezpośrednie (bez poolera).
Alternatywy: obraz z całym repo i `node_modules` — większy i z devDependencies; natywny runtime Node na Render — wymaga zgadywania wersji pnpm i budowania shared w komendzie startowej.
Konsekwencje: migracje w obrazie dojdą w T3.16 (`files` w api do rozszerzenia). Wsparcie Node 26 na Vercel do potwierdzenia w T1.10.

### D-116 Kształt schematów energii i błędów w shared (2026-12-11, T2.1)
Kontekst: D-13, D-15, D-30–D-32 opisują odpowiedzi, ale nie ich typy w Zod.
Decyzja: `fuels` to `z.partialRecord(Fuel, %)` — pełny przy danych, `{}` dla dnia bez danych (D-13); nieznane paliwo jest odrzucane. Instanty `z.iso.datetime()` (tylko `Z`), daty `z.iso.date()`. `hours` w query: `z.coerce.number().pipe(int 1–6)` — `"1.5"`, `""`, `"abc"` odrzucane. Brak okna to błąd `INSUFFICIENT_DATA`, nie `window: null`. `ErrorCode` jest jednocześnie typem i obiektem wartości (`ErrorCode.NOT_FOUND`); w T2.1 tylko kody ogólne i energii, kody rezerwacji w T3.1. Stałe `MIN/MAX_CHARGING_HOURS` wspólne dla okna i rezerwacji. Shared ma własne testy Vitest (`src/**/*.spec.ts`, poza bundlem tsup).
Alternatywy: `fuels: null` dla dnia bez danych — sprzeczne z D-13.
Konsekwencje: FE musi obsłużyć brak paliwa w `fuels` (typ `number | undefined`).

### D-117 Zegar, `DomainError` i jeden filtr wyjątków (2026-12-11, T2.2)
Kontekst: CLAUDE.md wymaga wstrzykiwanego czasu, błędów z `code` i mapowania na HTTP w jednym miejscu (D-31).
Decyzja: `Clock` to klasa abstrakcyjna (token DI) z `SystemClock` (jedyne `new Date()`) i `FixedClock` do testów; `ClockModule` globalny. `DomainError` (abstrakcyjny, `code` + opcjonalne `details` dla klienta); konkretne błędy powstają przy kodzie, który je zgłasza. `ERROR_HTTP_STATUS: Record<ErrorCode, HttpStatus>` — wyczerpujący, nowy kod nie skompiluje się bez statusu. `AllExceptionsFilter` (`@Catch()`, odpowiedź przez `HttpAdapterHost`) rejestrowany w `configureApp`, więc testy HTTP mają ten sam format błędów: `DomainError` → status z tabeli; `ZodError` → `400 VALIDATION_ERROR` z `details.issues: [{ path, message }]`; `HttpException` Nesta: 404 → `NOT_FOUND`, inne 4xx → `VALIDATION_ERROR` z oryginalnym statusem, 5xx → `INTERNAL_ERROR`; reszta → `500 INTERNAL_ERROR` z ogólnym komunikatem, a pełny błąd ze stackiem tylko w logu serwera.
Alternatywy: filtr jako `APP_FILTER` w `AppModule` — testy budujące mały moduł by go nie miały.
Konsekwencje: kody wyjścia CLI mapujemy osobno (T2.11), z tej samej tabeli D-31.

### D-118 Klient Carbon Intensity: kiedy ponawiać i co z nieznanym paliwem (2026-12-11, T2.3)
Kontekst: D-16 mówi „timeout 8 s, jedno ponowienie przy błędzie sieci lub 5xx”, ale nie rozstrzyga timeoutu ani zmian w liście paliw.
Decyzja: ponawiamy raz, natychmiast, tylko po błędzie sieci i 5xx. **Timeout nie jest ponawiany** (najgorszy przypadek 8 s zamiast 16 s; potem i tak działa fallback na cache z `stale: true`, T2.8). 4xx i zły kształt odpowiedzi — bez ponowienia (wynik byłby ten sam). Każda porażka → `UpstreamUnavailableError` (503) z ogólnym komunikatem; przyczyna tylko w logu. Slot musi mieć wszystkie 9 znanych paliw; **nieznane paliwa są ignorowane** z ostrzeżeniem w logu, żeby nowe źródło w API nie wyłączyło aplikacji. Czasy API mają format `YYYY-MM-DDThh:mmZ` (bez sekund) — `z.iso.datetime({ precision: -1 })`. Klient zwraca `GenerationSlot { from: Date, to: Date, fuels: Record<Fuel, number> }` — wejście czystych funkcji z T2.4–T2.7. Fixture przeniesiony do `apps/api/test/fixtures/`.
Alternatywy: ścisłe odrzucanie nieznanego paliwa — 503 aż do poprawki kodu.
Konsekwencje: rejestracja klienta w Nest (`useFactory`) razem z `EnergyModule` w T2.8.

### D-119 `normalizeSlots`: duplikaty i helper fixture (2026-12-11, T2.4)
Kontekst: D-11 każe deduplikować po `from`, ale nie mówi, który duplikat zostaje.
Decyzja: zostaje **pierwsze wystąpienie** (wynik deterministyczny; w realnych odpowiedziach duplikatów nie widzieliśmy). Funkcja nie uzupełnia dziur — brakujące sloty uwzględniają `dailyMix` (kompletność) i `bestWindow` (ciągłość). Typ `TimeRange { start, end }` (półotwarty) mieszka w `normalize-slots.ts`. Testy domenowe ładują fixture przez `test/fixtures/generation-fixture.ts`; `apps/api/tsconfig.json` obejmuje `test/`, a Prettier pomija w `test/fixtures/` tylko pliki `*.json`.
Alternatywy: ostatnie wystąpienie („świeższe”) — API nie gwarantuje kolejności, więc nie byłoby to bardziej poprawne.
Konsekwencje: brak.

### D-120 `EnergyService`: jeden zakres, jeden wpis cache, odpowiedzi w kształcie kontraktu (2026-12-11, T2.8)
Kontekst: D-16 mówi „cache 10 min, klucz = zakres, `stale` przy awarii”, ale nie mówi, jaki zakres pobierają miks i okno, ile wpisów trzymać ani gdzie zaokrąglać (D-30).
Decyzja: miks i okno korzystają z **jednego pobrania** trzech dni UK (`ukDayRanges(now)`: dziś 00:00 – pojutrze 24:00 czasu UK), które obejmuje też horyzont 48 h okna (wyjątek: zmiana czasu na letni w ciągu tych dni skraca zakres o 1 h, ale prognoza API i tak tam nie sięga). Cache w pamięci ma **jeden wpis** `{ zakres, sloty, fetchedAt }`, świeży przez 10 min. Po tym czasie dane pobieramy ponownie, a przy `UpstreamUnavailableError` zwracamy wpis z `stale: true`, ale **tylko dla tego samego zakresu**: po północy w UK wczorajsze dni byłyby złymi dniami, więc bez nowych danych leci 503. Równoległe wywołania w trakcie pobierania czekają na to samo `Promise` (FE ładuje miks i okno naraz). `generatedAt` = czas pobrania (D-17), przy `stale` czas starego pobrania. Serwis zwraca typy kontraktu z shared (`EnergyMixResponse`, `BestWindowResponse`): procenty zaokrąglone `Math.round(x * 100) / 100`, instanty jako ISO — HTTP (T2.9) i `--json` w CLI (T2.11) dostają ten sam format. Brak okna → `InsufficientDataError` (503, `details: { hours }`).
Alternatywy: osobne zakresy dla miksu (3 dni) i okna (`now … now + 48 h`) — dwa pobrania, a miks i okno mogłyby pokazywać dane z różnych chwil; cache wielu zakresów — rośnie bez limitu i wymaga sprzątania.
Konsekwencje: w czasie awarii API każde żądanie z przeterminowanym cache czeka na timeout klienta (≤ 8 s), zanim dostanie `stale`. Cache jest per proces (Render ma jedną instancję).

### D-121 Walidacja DTO przez globalny `ZodValidationPipe` (2026-12-11, T2.9)
Kontekst: `nestjs-zod` waliduje parametry typowane klasą z `createZodDto`, ale rzuca własny `ZodValidationException` (zwykły 400 Nesta), bez listy błędów w formacie D-31.
Decyzja: `ZodValidationPipe` rejestrowany globalnie w `configureApp` (jak filtr w D-117), więc testy HTTP mają tę samą walidację co produkcja. `AllExceptionsFilter` rozpakowuje `ZodValidationException` (`getZodError()`) i odpowiada jak przy `ZodError`: `400 VALIDATION_ERROR` z `details.issues: [{ path, message }]`. DTO zapytań (np. `BestWindowQueryDto`) to cienkie klasy nad schematami z `@ev/shared`. Testy endpointów supertestem leżą w `src/` obok kontrolera i działają w `pnpm test` (bez Dockera); `test/` zostaje dla testów z bazą (D-106).
Alternatywy: własny `createValidationException` w pipe rzucający surowy `ZodError` — działa, ale ukrywa zależność od nestjs-zod w konfiguracji pipe’a zamiast w jednym miejscu mapowania błędów.
Konsekwencje: każdy kolejny endpoint (rezerwacje, ładowarki) dostaje walidację, gdy tylko parametr ma typ DTO z `createZodDto`.

### D-122 Swagger: `@nestjs/swagger` 11, opis odpowiedzi bez walidacji w runtime, telemetria zablokowana (2026-12-11, T2.10)
Kontekst: Stack przewiduje `@nestjs/swagger` 11; najnowszy 12.x wymaga Nest 12. `swagger-ui-dist` ciągnie `@scarf/scarf`, którego skrypt instalacyjny wysyła telemetrię, a pnpm 12 przerywa instalację przy niezatwierdzonym skrypcie (D-104). Schemat `hours` zaczyna się od `z.coerce.number()`, więc wygenerowana dokumentacja mówiłaby tylko „number”.
Decyzja: `@nestjs/swagger@^11.4.8`. `setupOpenApi` (`src/openapi.ts`, wołane w `main.ts`) serwuje UI pod `/api/docs` i JSON pod `/api/docs-json`, także na produkcji (D-30); dokument przechodzi przez `cleanupOpenApiDoc` (wymóg nestjs-zod). Odpowiedzi opisujemy `@ApiOkResponse` / `@ApiResponse` z `Dto.Output` (DTO z `createZodDto` nad schematami z shared), a błędy wspólnym `ErrorResponseDto` z opisem kodów. Bez `@ZodResponse` i `ZodSerializerInterceptor`: dodałyby walidację odpowiedzi w runtime (zmiana zachowania), a typy zwracane i tak pochodzą z tych samych schematów. `hours` w dokumentacji uzupełnia `@ApiQuery` (`integer`, 1–6 ze stałych shared). `@scarf/scarf` w `allowBuilds` ustawiony na `false` (skrypt świadomie zablokowany; Swagger UI działa bez niego).
Alternatywy: `@ZodResponse` — jedno źródło dla typu, serializacji i dokumentacji, ale dokłada walidację odpowiedzi; do rozważenia osobno. `.meta({ id })` w schematach shared — nazwy `…Dto_Output` są wystarczająco czytelne.
Konsekwencje: nowy endpoint dostaje dokumentację przez DTO + `@ApiOkResponse`; parametry z koercją wymagają ręcznego `@ApiQuery`/`@ApiParam`.

### D-123 CLI: wyjście, błędy i kody wyjścia (2026-12-11, T2.11)
Kontekst: D-05 i D-31 opisują CLI i kody wyjścia, ale nie to, jak je ustawiać. `nest-commander` łapie wyjątek rzucony z `run()`, wypisuje go na stderr i kończy proces z kodem **0**.
Decyzja: komendy nie rzucają dalej — łapią błąd i przekazują go do `CliOutput.fail()`, które wypisuje komunikat na stderr (`Error: … (KOD)`, przy nieoczekiwanym błędzie tylko „Unexpected error.”, a stack w logu) i ustawia `process.exitCode` z `ERROR_EXIT_CODE: Record<ErrorCode, number>` (`cli/exit-codes.ts`, wyczerpujący jak tabela HTTP). Wyniki idą na stdout (`CliOutput.print`), a Nest loguje tylko błędy i tylko na stderr (`logger: ['error']`), więc `--json` można przekierować do pliku lub `jq`. `--json` wypisuje dokładnie kontrakt API (D-120). Błędne wywołanie (nieznana komenda/opcja) obsługuje commander: komunikat i kod 1. Formatowanie tabeli to czysta funkcja z kolorami w parametrze (`createColors(false)` w testach). `CliModule` importuje tylko moduły potrzebne komendom (na razie bez bazy). `pnpm ev …` = `node … apps/api/dist/cli.js` bezpośrednio (bez zagnieżdżonego `pnpm --filter`, który dokładał własny komunikat błędu), więc wymaga zbudowanego api (`pnpm build` albo działający `pnpm dev`).
Alternatywy: `serviceErrorHandler` w `CommandFactory.run` — jedno miejsce, ale poza DI, więc testy przez `CommandTestFactory` by go nie miały; `process.exit()` w komendzie — urywa zamykanie aplikacji i nieopróżnione stdout.
Konsekwencje: każda nowa komenda kończy `run()` blokiem `try … catch → output.fail(error)`; testy komend podmieniają `CliOutput` na rejestrującą podklasę.

### D-124 `ev window`: sparkline całego horyzontu, walidacja `--hours`, czasy w UTC (2026-12-11, T2.12)
Kontekst: T2.12 każe pokazać „sparkline udziału czystej energii”, ale kontrakt `BestWindowResponse` nie ma udziałów poszczególnych półgodzin, a PLAN nie mówi, jaki zakres ma pokazywać.
Decyzja (wybór użytkownika): sparkline obejmuje **cały horyzont okna (48 h, D-14), jeden znak na pełną godzinę UTC** (48 znaków mieści się w 80 kolumnach), skala od minimum do maksimum prognozy, godziny okna na zielono i oznaczone `^`, brak danych = spacja. Dane: czysta funkcja `cleanShareSeries(slots, now)` (ta sama reguła horyzontu co `bestWindow`, wydzielona jako `isInWindowHorizon`) i `EnergyService.getCleanShareForecast()` z tego samego cache, więc sparkline pokazuje dane, z których wybrano okno. Kontrakt HTTP bez zmian; `--json` wypisuje tylko `BestWindowResponse`. `--hours` jest wymagane (brak → commander, kod 1) i parsowane tym samym `BestWindowQuerySchema` co zapytanie HTTP; `ZodError` w CLI = `VALIDATION_ERROR`, kod 1, z listą problemów na stderr (odpowiednik 400 w filtrze). CLI pokazuje czasy w UTC, jak API i `ev mix`.
Alternatywy: sparkline tylko półgodzin wewnątrz okna (2–12 znaków) — mało mówi, bo okno jest z definicji równo czyste; rozszerzenie `BestWindowResponse` o serię — zmiana kontraktu dla jednej funkcji CLI.
Konsekwencje: seria (`getCleanShareForecast`) jest gotowa do użycia przez FE (wykres „zmiana udziału czystej energii w czasie”), jeśli dostanie endpoint. Testy CLI używają wspólnego `test/run-cli.ts` (zapis wyjścia bez kolorów, przechwycenie `process.exit` commandera).

### D-125 Schematy rezerwacji: kształt w Zod, reguły terminu w API (2026-12-11, T3.1)
Kontekst: D-21 opisuje reguły terminu, a D-31 daje im osobne kody 422 (`INVALID_DURATION`, `INVALID_START_ALIGNMENT`, `RESERVATION_IN_PAST`, `RESERVATION_TOO_FAR`). Gdyby schemat żądania sprawdzał `hours` 1–6, `hours=7` dawałoby 400 i część kodów z D-31 byłaby nieosiągalna przez HTTP.
Decyzja (wybór użytkownika, wariant A): `CreateReservationRequestSchema { chargerId: uuid, start: instant z Z, hours: number }` sprawdza tylko kształt i typy (błąd → 400 `VALIDATION_ERROR`); reguły D-21 sprawdza czysta funkcja w api (T3.7) i zwraca kody 422. `Reservation` zawiera skrót ładowarki `{ id, code, name, city }` (lista „z danymi ładowarki”, T3.10), `cancelledAt` jest `null` dla aktywnej. `Booking { start, end, mine }` bez danych innych klientów (D-25). `Charger` ma pola tabeli z T3.2 w camelCase (`powerKw`), z zakresami współrzędnych. Wspólne prymitywy (`InstantSchema`, `DateSchema`, `PercentSchema`, `ChargingHoursSchema`, `MIN/MAX_CHARGING_HOURS`) przeniesione do `primitives.ts` i eksportowane. Nowe kody błędów od razu zmapowane w api: HTTP 400/422/409 i kody wyjścia CLI 1/2 z tabeli D-31.
Alternatywy: wariant B — `hours` 1–6 w schemacie (400), a `INVALID_DURATION` tylko dla CLI i domeny.
Konsekwencje: formularz web (T5.9) powiela reguły ze wspólnych stałych (`MIN/MAX_CHARGING_HOURS`, krok 30 min), a nie z `CreateReservationRequestSchema`.

### D-126 Tabela `chargers`: typy i ograniczenia w bazie (2026-12-11, T3.2)
Kontekst: T3.2 podaje kolumny, ale nie typy; `ChargerSchema` (D-125) ma zakresy współrzędnych i dodatnią moc.
Decyzja: `id uuid DEFAULT gen_random_uuid()` (wbudowane w PG 13+, bez rozszerzeń), `code text UNIQUE` (klucz dla upsertu seeda, D-51, i wyboru w CLI), teksty `text NOT NULL`, `lat`/`lng`/`power_kw` jako `double precision` (`numeric` `pg` zwraca jako string; moce bywają ułamkowe, np. 7,4 kW). Te same limity co w Zod są też `CHECK`-ami w bazie (`chargers_lat_range`, `chargers_lng_range`, `chargers_power_kw_positive`), żeby seed ani ręczny SQL nie zapisały złych danych. Migracje generuje `db:generate --name <opis>` bez ręcznej edycji (wyjątek: SQL z D-22 w T3.3).
Alternatywy: walidacja tylko w API — baza przyjęłaby złe dane z seeda lub ręcznego SQL.
Konsekwencje: zmiana limitu w `ChargerSchema` wymaga też nowej migracji z `CHECK`.

### D-127 Tabela `reservations`: ograniczenia w bazie i ręczny SQL w migracji (2026-12-11, T3.3)
Kontekst: D-22 wymaga `EXCLUDE … WHERE status = 'ACTIVE'`, którego Drizzle nie umie wyrazić; T3.3 nie przesądza typów `status` ani reguł usuwania.
Decyzja: migracja `0001_add_reservations.sql` jest wygenerowana przez drizzle-kit i **uzupełniona ręcznie** o dwa oznaczone komentarzem fragmenty: `CREATE EXTENSION IF NOT EXISTS btree_gist` na początku i `reservations_no_overlap EXCLUDE USING gist (charger_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE (status = 'ACTIVE')` na końcu. Snapshot drizzle-kit nie zna `EXCLUDE`, więc kolejne `db:generate` go nie usuwa (sprawdzone: „No schema changes”). `status` to `text` + `CHECK` (łatwiej zmienić niż enum Postgresa), wartości z krotki `RESERVATION_STATUSES` w shared (jak `FUELS`). Dodatkowy `CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL))` pilnuje D-23, a `CHECK (end_at > start_at)` pustych przedziałów. `client_id uuid` (D-24), czasy `timestamptz`. Klucz obcy do `chargers` bez kaskady: ładowarki z rezerwacjami nie da się usunąć. Indeks na `client_id` pod „moje rezerwacje”; indeks GiST z `EXCLUDE` posłuży też zapytaniom o zajętość ładowarki.
Alternatywy: enum Postgresa (`pgEnum`) — trudniejsze migracje; `ON DELETE CASCADE` — ciche kasowanie historii; sprawdzanie kolizji w kodzie („SELECT, potem INSERT”) — podatne na wyścigi (D-22).
Konsekwencje: przy każdej zmianie tabeli `reservations` trzeba sprawdzić, czy wygenerowana migracja nie dotyka `reservations_no_overlap`. Automatyczne testy ograniczeń w T3.5.

### D-128 Seed: upsert po `code`, osobny punkt wejścia bez Nesta (2026-12-11, T3.4)
Kontekst: D-51 wymaga seeda idempotentnego; w Stacku nie ma ts-node/tsx, a seed ma działać też na produkcji (T3.16).
Decyzja: dane w `SAMPLE_CHARGERS` (5 ładowarek przy dworcach w Londynie, Manchesterze, Bristolu, Edynburgu i Cardiff; prawdziwe ulice i współrzędne, nazwy ogólne, bez marek operatorów). `seedChargers(db)` robi `INSERT … ON CONFLICT (code) DO UPDATE` wszystkich pól poza `id` — `id` się nie zmienia (wskazują na nie rezerwacje), ładowarki spoza listy zostają. `src/database/seed.ts` działa bez Nesta, czyta tylko `DATABASE_URL` (`EnvSchema.pick`) i zamyka pulę. `db:seed` = `tsc` + `node dist/database/seed.js` (na produkcji wystarczy drugie polecenie).
Alternatywy: seed jako komenda CLI (`ev seed`) — wymagałby bazy w `CliModule` przed zadaniami rezerwacji; usuwanie ładowarek spoza listy — kasowałoby dane dodane ręcznie i łamało klucze obce rezerwacji.
Konsekwencje: zmiana danych w `SAMPLE_CHARGERS` trafia do bazy przy następnym seedzie; usunięcie ładowarki z listy jej nie usuwa z bazy.

### D-129 Testy integracyjne bazy: jeden kontener Testcontainers na przebieg (2026-12-11, T3.5)
Kontekst: T3.5 wymaga sprawdzenia `reservations_no_overlap` (D-22) na prawdziwym Postgresie; Stack przewiduje `@testcontainers/postgresql` i osobne `pnpm test:int`.
Decyzja: `vitest.int.config.mts` zbiera `test/**/*.int.spec.ts`; `globalSetup` startuje **jeden** kontener `postgres:17-alpine` (ta sama wersja co Docker Compose), wykonuje migracje migratorem Drizzle z `src/database/migrations` (czyli dokładnie ten SQL, który idzie na produkcję, łącznie z ręcznym `EXCLUDE`) i przekazuje adres testom przez `provide`/`inject`. Pliki testowe działają po kolei (`fileParallelism: false`), a każdy test zaczyna od `TRUNCATE reservations, chargers`. Kod błędu Postgresa (`23P01`) jest szukany w łańcuchu `cause`, bo Drizzle opakowuje błąd `pg`. Skrypty instalacyjne zależności testcontainers (`cpu-features`, `ssh2`, `protobufjs`) są zablokowane w `allowBuilds` — to opcjonalne natywne przyspieszenia, działa wariant JS. W CI krok `pnpm test:int` po `pnpm test` (runner GitHuba ma Dockera).
Alternatywy: kontener na każdy plik — wolniej przy kolejnych plikach; `drizzle-kit push` zamiast migracji — pominąłby ręczny `EXCLUDE`; transakcja wycofywana po teście — nie pozwala sprawdzić dwóch równoległych insertów z osobnych połączeń.
Konsekwencje: `pnpm test:int` wymaga działającego Dockera. Nowe tabele trzeba dopisać do `TRUNCATE` w `test/db/test-database.ts`.

### D-130 `GET /api/health/live`: żywotność bez bazy (2026-12-11, T1.5)
Kontekst: plan wdrożenia na Coolify (T1.9, T1.10) potrzebuje adresu dla `HEALTHCHECK` kontenera i zewnętrznego monitoringu; `GET /api/health` odpytuje bazę i może odpowiadać do 5 s (D-110).
Decyzja: `GET /api/health/live` zwraca zawsze `200 { "status": "ok" }` bez żadnego zapytania; schemat `LivenessResponseSchema` w shared, opisany w Swaggerze. `GET /api/health` zostaje bez zmian i nadal raportuje stan bazy (FE, ręczna diagnostyka).
Alternatywy: healthcheck na `/api/health` — wolna lub uśpiona baza (Neon) opóźniałaby albo psuła sprawdzenia i mogła prowadzić do restartów, które nic nie naprawiają; endpoint poza prefiksem `/api` — wyjątek od reguły, że całe api jest pod `/api`.
Konsekwencje: `/live` mówi tylko, że proces odpowiada; awarię bazy widać w `/api/health` (`db: 'error'`).

### D-131 Obrazy api i web pod Coolify (2026-12-11, T1.9; zastępuje część D-115 o Render i Vercel)
Kontekst: D-50 zmieniło hosting na VPS z Coolify; web potrzebuje własnego obrazu zamiast Vercela, a api adresu health checku.
Decyzja: oba obrazy budowane z kontekstem w root repo. `apps/api/Dockerfile` jak w D-115 (multi-stage, `pnpm deploy --prod`, użytkownik `node`) plus `HEALTHCHECK` na `/api/health/live` przez `wget` z busyboxa (bez doinstalowywania `curl`). `apps/web/Dockerfile`: etap build z `ARG VITE_API_URL` (build przerywa się, gdy jej brak, bo Vite wpisuje adres w bundle — D-111), runtime `nginxinc/nginx-unprivileged:alpine` (bez roota, port 8080). `apps/web/nginx.conf`: fallback SPA na `index.html`, `/assets/*` z `immutable` na rok (nazwy z hashem), `index.html` z `no-cache`, gzip. `render.yaml` i `apps/web/vercel.json` usunięte. Coolify: dwie aplikacje z GitHub App, health check włączony, bez mapowania portów na hosta (ruch tylko przez proxy Coolify).
Alternatywy: `nginx:alpine` — działa jako root na porcie 80; serwowanie web przez api (jeden kontener) — miesza odpowiedzialności i wymaga zmian w Nest; Nixpacks zamiast Dockerfile — mniej kontroli w monorepo z pnpm 12 bez corepack; zostawienie `render.yaml`/`vercel.json` — dwie sprzeczne konfiguracje dla następnej osoby.
Konsekwencje: Coolify wdraża po pushu bez czekania na CI (inaczej niż `checksPass` w Render), więc na `main` trafia tylko zielony kod. Zmiana `VITE_API_URL` wymaga przebudowania obrazu web. Bez health checku Coolify nie robi wdrożeń bez przerwy, dlatego jest włączony dla obu aplikacji.

### D-132 Endpointy ładowarek: kształt listy, walidacja `id`, kolejność (2026-12-11, T3.6)
Kontekst: D-30 wymienia `GET /chargers` i `GET /chargers/:id`, ale nie kształt listy, odpowiedź na `id`, które nie jest UUID, ani kolejność.
Decyzja: `GET /api/chargers` zwraca gołą tablicę `Charger[]`, posortowaną po `code` rosnąco (stabilna kolejność dla FE i CLI). `:id` walidowane DTO `z.uuid()` — inny format daje `400 VALIDATION_ERROR` (jak pozostałe parametry, D-121), nieznany UUID — `404 NOT_FOUND` z `details: { chargerId }` (`ChargerNotFoundError`). Warstwy: `ChargersRepository` (Drizzle, wiersze już w kształcie `Charger`), `ChargersService` (bez HTTP, do użycia też w CLI), kontroler. Testy e2e na Postgresie z Testcontainers; `testDatabaseModule(db)` w `test/db` podstawia bazę testową pod token `DRIZZLE` zamiast `DatabaseModule`.
Alternatywy: `{ chargers: [...] }` — łatwiej dodać pola, ale przy kilku ładowarkach bez paginacji niepotrzebne; 404 dla nie-UUID — zapytanie z takim `id` i tak wywróciłoby się w Postgresie (`uuid`), więc walidacja jest potrzebna, a 400 lepiej mówi, co jest nie tak.
Konsekwencje: dodanie paginacji w przyszłości zmieni kształt odpowiedzi listy.

### D-133 Walidacja reguł rezerwacji: kolejność, granice, błędy (2026-12-11, T3.7)
Kontekst: D-21 podaje reguły terminu, ale nie kolejność ich sprawdzania, granicy limitu 30 dni ani sposobu zgłaszania błędów.
Decyzja: czysta funkcja `validateReservation({ start, hours }, now)` w `reservations/domain/` zwraca `{ start, end }` (`end = start + hours × 1 h`, liczone na instantach UTC, więc zmiana czasu w UK nie zmienia długości). Przy złamaniu reguły **rzuca** `DomainError` (`InvalidDurationError`, `InvalidStartAlignmentError`, `ReservationInPastError`, `ReservationTooFarError`; wszystkie 422), bo filtr HTTP i CLI już je mapują. Kolejność: `hours` (całkowite 1–6) → wyrównanie do 30 min (w UTC, łącznie z sekundami i milisekundami) → przeszłość (`start < now`; `start == now` dozwolone) → limit (`start ≤ now + 30 × 24 h`, granica włącznie, liczony dla startu). Zgłaszany jest pierwszy złamany warunek. `details` niosą dane do komunikatu w FE: `{ hours, min, max }`, `{ start, slotMinutes }`, `{ start }`, `{ start, latestStart }`.
Alternatywy: zwracanie wyniku `{ ok: false, error }` — niespójne z resztą api; limit liczony dla końca rezerwacji albo w dniach kalendarzowych UK — trudniejszy do wyjaśnienia, bez korzyści dla użytkownika; zbieranie wszystkich błędów naraz — FE i tak pokazuje jeden komunikat.
Konsekwencje: FE powiela te reguły tylko dla wygody (D-21); źródłem prawdy jest ta funkcja.

### D-134 `X-Client-Id`: dekorator parametru, tylko UUID v4, małe litery (2026-12-11, T3.8)
Kontekst: D-24 mówi, że klienta rozpoznaje nagłówek `X-Client-Id` (UUID v4), a brak lub zła wartość to `400 MISSING_CLIENT_ID`; nie mówi, jak to podłączyć w Nest.
Decyzja: dekorator parametru `@ClientId()` (`common/client-id/`) czyta nagłówek, sprawdza go `ClientIdSchema` (`z.uuidv4()`, inne wersje UUID odrzucane) i zwraca id **małymi literami** (Postgres zwraca `uuid` małymi, a flaga `mine` z D-25 porównuje oba). Błąd to `MissingClientIdError` (`DomainError`), więc idzie przez wspólny filtr. Serwisy dostają zwykły `clientId: string`, bez wiedzy o HTTP (CLI poda id z pliku). `CLIENT_ID_HEADER` i `ClientIdSchema` są w shared, bo tego samego kontraktu użyje FE (T5.4). Typ żądania to `IncomingMessage` z `node:http` (`express` nie jest bezpośrednią zależnością api). Opis nagłówka w Swaggerze dojdzie z pierwszym endpointem, który go wymaga (T3.9), a wariant opcjonalny — z `bookings` (D-25).
Alternatywy: guard — tylko sprawdza, wartość i tak trzeba by czytać drugi raz; przyjmowanie każdej wersji UUID — luźniejsze niż D-24.
Konsekwencje: endpoint wymagający klienta deklaruje to w sygnaturze (`@ClientId() clientId: string`), bez osobnej konfiguracji.

### D-135 Tworzenie rezerwacji: kolejność sprawdzeń, `details` przy 409, `createdAt` z zegara (2026-12-11, T3.9)
Kontekst: D-21, D-22 i D-31 opisują reguły i kody, ale nie kolejność sprawdzeń, kształtu `details` przy `SLOT_TAKEN` ani źródła `createdAt`.
Decyzja: `ReservationsService.create(clientId, request)` sprawdza po kolei: kształt body (400, globalny pipe), `X-Client-Id` (400), reguły D-21 przez `validateReservation` (422, bez zapytań do bazy), ładowarkę przez `ChargersService.get` (404), a nakładanie rozstrzyga sam `INSERT` — błąd `23P01` zamienia się na `SlotTakenError` (409). `details` to `{ conflict: { start, end } }`: najwcześniejsza aktywna kolidująca rezerwacja z osobnego zapytania, bez danych jej klienta; gdyby w międzyczasie została anulowana, `details` nie ma. `createdAt` (i `now` dla reguł) pochodzi z `Clock` — jedno źródło czasu w api, deterministyczne testy; `defaultNow()` w bazie zostaje dla ręcznego SQL. Odpowiedź `201` to `Reservation` ze skrótem ładowarki. `pgErrorCode` i `PG_EXCLUSION_VIOLATION` przeniesione do `src/database/pg-error.ts` (testy importują je stamtąd).
Alternatywy: sprawdzenie kolizji `SELECT` przed `INSERT` — podatne na wyścigi (D-22); wszystkie kolidujące przedziały w `details` — przy rezerwacji do 6 h zwykle jest jeden, FE pokazuje jeden komunikat; 404 przed 422 — wymagałoby zapytania do bazy dla żądań, które i tak są złe.
Konsekwencje: test „dwa równoległe żądania → jedno 201, jedno 409” sprawdza odporność na wyścigi na prawdziwym Postgresie.

### D-136 Lista „moje rezerwacje”: wszystko klienta, jedna kolejność (2026-12-11, T3.10)
Kontekst: T3.10 wymaga listy „nadchodzących i przeszłych, posortowanych”, ale nie mówi, czy z anulowanymi, ani według czego sortować.
Decyzja: `GET /api/reservations` (wymaga `X-Client-Id`) zwraca gołą tablicę `Reservation[]` (jak D-132) ze **wszystkimi** rezerwacjami klienta — nadchodzącymi, przeszłymi i anulowanymi (`status`, `cancelledAt`). Kolejność: `start` rosnąco, przy równym starcie `createdAt` rosnąco (anulowana i nowa rezerwacja mogą mieć ten sam termin). Jedno zapytanie z `JOIN` do `chargers`. Podział na „nadchodzące / przeszłe” robi klient (FE w T5.12, CLI w T3.14) względem bieżącego czasu. Testy e2e podstawiają czas przez `testClockModule` (`test/test-clock.ts`), wspólny dla testów rezerwacji.
Alternatywy: najpierw nadchodzące rosnąco, potem przeszłe malejąco — api musiałoby znać `now` i przejmować pracę widoku; tylko `ACTIVE` — FE i CLI nie mogłyby pokazać historii anulowań.
Konsekwencje: przy dużej liczbie rezerwacji jednego klienta przydałaby się paginacja albo filtr `from` — dziś niepotrzebne.

### D-137 Anulowanie: jeden warunkowy UPDATE, ponowne anulowanie bez błędu (2026-12-11, T3.11)
Kontekst: D-23 mówi, kto i kiedy może anulować, ale nie co z rezerwacją już anulowaną ani jak uniknąć wyścigu „sprawdź, potem zapisz”.
Decyzja: `DELETE /api/reservations/:id` (wymaga `X-Client-Id`, `:id` jako UUID — inny format to 400 jak w D-132) odpowiada `204` bez treści. O anulowaniu decyduje jeden `UPDATE … WHERE id, client_id, status = 'ACTIVE', start_at > now RETURNING`; dopiero gdy nic się nie zmieniło, `SELECT` własnej rezerwacji ustala powód: brak (także cudza) → `404 NOT_FOUND` z `details.reservationId`; już `CANCELLED` → `204` bez zmian (pierwsze `cancelled_at` zostaje); `start <= now` → `409 RESERVATION_STARTED` z `details.start`. „Przed startem” to ściśle `start > now`, więc rezerwacja zaczynająca się właśnie teraz już trwa. `now` i `cancelled_at` z `Clock`.
Alternatywy: `404` albo `409` przy ponownym anulowaniu — powtórzone żądanie (podwójne kliknięcie, ponowienie po zerwanym połączeniu) kończyłoby się błędem, choć stan jest taki, jakiego chciał klient; `SELECT` przed `UPDATE` — między sprawdzeniem a zapisem rezerwacja mogłaby się zacząć albo zostać anulowana równolegle.
Konsekwencje: anulowana rezerwacja zostaje w bazie i na liście klienta (D-136); jej termin od razu jest wolny dla innych (`EXCLUDE … WHERE status = 'ACTIVE'`).

### D-138 Zajętość ładowarki: wymagane okno, opcjonalny klient, kontroler przy rezerwacjach (2026-12-11, T3.12)
Kontekst: D-25 opisuje `GET /api/chargers/:id/bookings` (przedziały z `mine`, bez danych innych klientów), ale nie parametry `from`/`to`, zachowanie bez nagłówka ani miejsca w kodzie.
Decyzja: `from` i `to` (instanty z `Z`) są **wymagane**, `from < to`, okno najwyżej 31 dni (`BookingsQuerySchema`, `MAX_BOOKINGS_RANGE_DAYS` w shared; inaczej 400 `VALIDATION_ERROR`). Zwracane są rezerwacje `ACTIVE` nachodzące na `[from, to)` (`start < to AND end > from`), w całości (bez przycinania do okna), po `start`, jako goła tablica `Booking[]` z samymi `start`, `end`, `mine`. `X-Client-Id` jest opcjonalny (`@OptionalClientId()`): brak → wszystkie `mine: false`; obecny, ale nie UUID v4 → 400 `MISSING_CLIENT_ID` jak wszędzie (D-134). `mine` liczy SQL (`client_id = $1`). Nieznana ładowarka → 404. Endpoint obsługuje `ChargerBookingsController` w module rezerwacji (dane to rezerwacje, a `ReservationsModule` już zależy od `ChargersModule`), w Swaggerze pod tagiem `chargers`.
Alternatywy: domyślne okno (np. 7 dni od teraz) — api musiałoby zgadywać, co pokazuje kalendarz; brak limitu okna — jedno żądanie mogłoby czytać całą historię ładowarki; ignorowanie złego nagłówka — niespójne z resztą api i ukrywa błędy klienta.
Konsekwencje: kalendarz FE (D-41) pyta o widoczny tydzień i dostaje przedziały wystające poza niego w całości — przycina je przy rysowaniu.

### D-139 Przykłady w Swaggerze z prawdziwych błędów, `X-Client-Id` jako parametr nagłówka (2026-12-11, T3.13)
Kontekst: T3.13 wymaga opisu nagłówka `X-Client-Id` i przykładów błędów; ręcznie wpisane przykłady szybko rozjeżdżają się z kodem.
Decyzja: dekorator `ApiErrorResponse(status, opis, ...wyjątki)` buduje przykłady z **prawdziwych** wyjątków (klasy `DomainError` i błędy Zod z `Dto.schema.safeParse(zła wartość)`) przez tę samą funkcję `toErrorReply` co filtr wyjątków — kod, komunikat i `details` w dokumentacji są tym, co odpowiada API. Przykłady nazwane kodem błędu; dekorator przy starcie odrzuca przykład z innym statusem (np. brak przykładu → 500) i dwa przykłady z tym samym kodem. Przykłady trzymamy w `*/openapi-examples.ts` (stałe daty, więc dokument się nie zmienia). `X-Client-Id` zostaje parametrem nagłówka (`ApiClientIdHeader(required)`) z przykładową wartością UUID v4 — Swagger UI wypełnia go sam przy „Try it out”; przy `bookings` jest opcjonalny. Body `POST /reservations` ma przykład, tagi mają opisy.
Alternatywy: przykłady jako ręcznie wpisany JSON — rozjeżdżają się z komunikatami; `X-Client-Id` jako schemat bezpieczeństwa `apiKey` (przycisk Authorize) — wygodniejszy, ale sugeruje logowanie, którego nie ma (D-24), i trudno nim wyrazić opcjonalność.
Konsekwencje: zmiana komunikatu w klasie błędu od razu zmienia dokumentację; nowy błąd endpointu wymaga dopisania przykładu w `ApiErrorResponse` (testy OpenAPI sprawdzają kody przykładów dla każdej odpowiedzi).

### D-140 CLI z bazą: własna konfiguracja, plik z id klienta, stan rezerwacji (2026-12-11, T3.14)
Kontekst: `ev chargers` i `ev reservations` potrzebują bazy, a `ConfigModule` api wymaga też `CORS_ORIGIN`; D-24 mówi, że CLI trzyma id klienta w pliku w katalogu domowym, ale nie jak go tworzyć ani co z uszkodzonym plikiem.
Decyzja: `DatabaseModule` wstrzykuje `DATABASE_CONFIG` (`EnvSchema.pick({ DATABASE_URL })`) zamiast całego `AppConfig`; `ConfigModule` api dostarcza go z `APP_CONFIG`, a `CliConfigModule` czyta z env tylko `DATABASE_URL` i ścieżkę pliku konfiguracji. `DATABASE_URL` jest wymagany przy każdej komendzie CLI (`pnpm ev` wczytuje `apps/api/.env`); pula łączy się leniwie, więc `ev mix`/`ev window` nie otwierają połączenia. Id klienta (`ClientIdStore`): `$XDG_CONFIG_HOME/ev-cli/config.json`, domyślnie `~/.config/ev-cli/config.json`, treść `{ "clientId": "<uuid v4>" }`; brak pliku → nowy `crypto.randomUUID()` zapisany z flagą `wx` (bez nadpisania pliku utworzonego równolegle); uszkodzony plik lub zły id → błąd z kodem wyjścia 1, ścieżką i podpowiedzią, **bez nadpisywania** (nowy id odciąłby istniejące rezerwacje). `ev reservations` pokazuje pełne `id` (dla `ev cancel`), ładowarkę, czas w UTC (jak reszta CLI) i stan liczony z `Clock` (`Upcoming` / `In progress` / `Finished` / `Cancelled`, przedziały `[start, end)`), a pod tabelą id klienta i ścieżkę pliku. Obie komendy mają `--json` z odpowiedzią jak w API.
Alternatywy: `DATABASE_URL` tylko dla komend bazodanowych — wymagałby leniwej konfiguracji; nowy id przy uszkodzonym pliku — po cichu „gubi” rezerwacje użytkownika; ścieżka z `os.homedir()` bez XDG — ignoruje standard na Linuksie.
Konsekwencje: testy CLI (`test/run-cli.ts`) nadpisują konfigurację bazy i ścieżkę pliku, więc nie czytają środowiska ani katalogu domowego; testy z bazą podają `database`.

### D-141 `ev reserve` i `ev cancel`: czas UK na wejściu, kreator tylko w terminalu (2026-12-12, T3.15)
Kontekst: T3.15 każe podawać `--start` w czasie UK i uruchamiać kreator bez flag; nie mówi, co z częścią flag, ze skryptem bez terminala ani z godzinami przy zmianie czasu.
Decyzja (wybór użytkownika): `--start "YYYY-MM-DD HH:mm"` to czas ścienny w Londynie, zamieniany na instant UTC czystą funkcją `parseUkTime` (`cli/uk-time.ts`): sprawdza kolejno offset BST (+1 h) i GMT, więc godzina występująca dwa razy (koniec października, 01:00–01:59) oznacza **pierwsze** wystąpienie, a godzina pominięta (koniec marca) i nieistniejąca data to `VALIDATION_ERROR` (kod 1). Kod ładowarki porównywany bez wielkości liter; nieznany → `NOT_FOUND` z listą kodów. Dalej ten sam `CreateReservationRequestSchema` i `ReservationsService.create` co w HTTP, więc reguły i kody (422 → 1, `SLOT_TAKEN` → 2) są te same; przy konflikcie pod komunikatem jest linia z zajętym przedziałem (`SlotTakenError.conflict`, `CliOutput.fail(error, hint)`). Potwierdzenie pokazuje czas w UTC (jak reszta CLI) i w UK (jak wejście). Brakujące flagi zadaje kreator (`@QuestionSet` z nest-commander, inquirer z jego zależności; pyta tylko o brakujące, na końcu potwierdzenie y/N, domyślny start = najbliższe pół godziny), ale tylko gdy stdin jest terminalem (`CLI_INTERACTIVE`); bez terminala → `VALIDATION_ERROR` z listą brakujących flag, żeby skrypt się nie zawiesił. Przy komplecie flag nie ma pytań. `ev cancel <id>`: id sprawdzane jak w ścieżce HTTP (`z.uuid()`), potem `ReservationsService.cancel` (cudza/nieznana → 1, rozpoczęta → 2, ponowne anulowanie → sukces), bez pytania o potwierdzenie.
Alternatywy: błąd przy niepełnych flagach — kreator i tak umie dopytać; odrzucanie dwuznacznej godziny — nie da się jej wtedy w ogóle zarezerwować w tym formacie; `@types/inquirer` — niepotrzebny, typ odpowiedzi opisuje `ReserveAnswers`.
Konsekwencje: `test/run-cli.ts` przyjmuje `answers` (tryb „terminal” + `CommandTestFactory.setAnswers`, dopasowanie po pozycji pytania); bez nich CLI w testach działa jak bez terminala.

### D-142 Migracje przy starcie kontenera api, seed ręcznie z terminala Coolify (2026-12-12, T3.16)
Kontekst: D-51 wymaga migracji przy wdrożeniu; `drizzle-kit` jest devDependency i nie trafia do obrazu (D-107, D-126); stary i nowy kontener chwilę działają razem (D-131).
Decyzja: `CMD` obrazu api to `sh -c "node dist/database/migrate.js && exec node dist/main.js"`. `migrate.js` (bez Nesta, jak `seed.js`) sprawdza `DATABASE_URL` tym samym schematem i woła `runMigrations(url, folder)` — migrator z `drizzle-orm` (zależność produkcyjna), wszystkie zaległe migracje w jednej transakcji, wykonane pomijane (`drizzle.__drizzle_migrations`), timeout połączenia 10 s (budzenie Neona). Błąd → log `Database migration failed: … (przyczyna z cause)`, kod 1, serwer nie startuje, więc Coolify zostawia stary kontener. `exec` robi z Node PID 1 (dostaje SIGTERM). SQL zostaje w jednym miejscu, `src/database/migrations` (dodany do `files` w `package.json`, więc `pnpm deploy` kopiuje go do obrazu); `migrate.js` liczy ścieżkę względem `dist/`. Testy integracyjne migrują tą samą funkcją (`global-setup.ts`), a osobny test sprawdza pustą bazę i ponowne uruchomienie. Tylko migracje wstecznie zgodne (dodawanie; zmiana nazwy/usunięcie w dwóch wdrożeniach) — reguła opisana w `docs/DEPLOYMENT.md`. Seed produkcyjny jednorazowo: Coolify → api → **Terminal** → `node dist/database/seed.js`.
Alternatywy: „Pre-deployment command” w Coolify — działa tylko na tej platformie, lokalny `docker run` by go nie miał; migracje w `main.ts` przed `NestFactory` — miesza start serwera z migracją bazy; kopiowanie SQL do `dist` w buildzie — dodatkowy krok budowania dla tego samego efektu.
Konsekwencje: przy więcej niż jednej instancji api migracje trzeba przenieść do osobnego kroku wdrożenia (brak blokady między równoległymi startami).

### D-143 Konta: e-mail i hasło, sesja w ciasteczku (2026-12-12, po T4.1)
Kontekst: projekt ekranów (`docs/design/`) ma logowanie, rejestrację i „Moje konto”; rezerwować może tylko zalogowany użytkownik. Zadanie tego nie wymagało — to świadome rozszerzenie (wybór użytkownika).
Decyzja: **publiczne** zostają miks, okno ładowania, lista ładowarek i ich zajętość; **wymagają sesji** rezerwacje, „Moje rezerwacje” i konto. Logowanie e-mailem i hasłem (rejestracja: imię, e-mail, hasło min. 8 znaków). Hasło haszowane `crypto.scrypt` z Node (sól per użytkownik, porównanie `timingSafeEqual`) — bez nowych zależności. Sesja: losowy token (32 bajty) w ciasteczku `httpOnly`, `Secure`, `SameSite=Lax`, w bazie tylko jego skrót SHA-256 (tabela `sessions` z `expires_at`, 30 dni), więc wylogowanie i blokada konta działają od razu. Web (`ev.<domena>`) i api (`api.ev.<domena>`) są w tej samej witrynie, więc wystarcza CORS z `credentials: true` i dokładnym `CORS_ORIGIN`; żądania zmieniające dane muszą mieć `Content-Type: application/json` (formularz z innej strony go nie wyśle bez preflightu). Endpointy: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`, `PATCH /api/me`. Nowe kody błędów: `UNAUTHENTICATED` (401), `INVALID_CREDENTIALS` (401), `FORBIDDEN` (403), `EMAIL_TAKEN` (409); w CLI kod wyjścia 1. FE przy wejściu w rezerwację pyta `GET /api/me`; 401 → `/login?next=…`. Bez potwierdzania e-maila i bez resetu hasła (nie ma ich w projekcie) — znane ograniczenie do README. E-mail jest adresem logowania i nie da się go zmienić (jak w „Moje konto”).
Alternatywy: JWT — wylogowania i blokady nie da się wymusić przed wygaśnięciem tokenu; `argon2`/`bcrypt` — natywne zależności spoza Stacku, a `scrypt` jest w Node; anonimowy `X-Client-Id` (D-24) — niezgodny z projektem.
Konsekwencje: endpointy z T3.8–T3.15 przechodzą na sesję (D-144), CLI loguje się osobno (D-145).

### D-144 Rezerwacje należą do użytkownika (2026-12-12, po T4.1)
Decyzja: kolumnę `reservations.client_id` zastępuje `user_id` (klucz obcy do `users`); `X-Client-Id`, `@ClientId()`, `@OptionalClientId()` i kod `MISSING_CLIENT_ID` znikają. Brak sesji przy rezerwacjach → `401 UNAUTHENTICATED`; „cudza = 404” (D-23) liczone po `user_id`; `mine` w zajętości (D-25) z sesji, bez sesji `false`. Migracja usuwa istniejące rezerwacje i zamienia kolumnę — to wyjątek od reguły migracji wstecznie zgodnych (D-142), dopuszczalny, bo aplikacja nie ma jeszcze wdrożenia z prawdziwymi danymi (T1.10 niewykonane). Gdyby było, migrację trzeba rozbić na dwa wdrożenia.

### D-145 CLI: `ev login` i `ev logout` (2026-12-12, po T4.1)
Decyzja: `ev login` pyta o e-mail i hasło (hasło ukryte; flagi `--email` i hasło z promptu albo `EV_PASSWORD` dla skryptów), tworzy sesję tym samym serwisem co HTTP i zapisuje token w pliku konfiguracyjnym CLI z D-140 (`{ "sessionToken": … }`, uprawnienia 0600) zamiast `clientId`. `ev logout` usuwa sesję w bazie i token z pliku. `ev reservations`, `ev reserve`, `ev cancel` bez sesji → `UNAUTHENTICATED` (kod 1) z podpowiedzią `ev login`; `ev mix`, `ev window`, `ev chargers` działają bez logowania. Rejestracja tylko w aplikacji webowej.

### D-146 Konto demo (2026-12-12, po T4.1)
Decyzja: seed tworzy (upsertem po e-mailu) użytkownika demo i kilka jego rezerwacji liczonych od chwili uruchomienia seeda; przycisk „Wejdź na konto demo” woła `POST /api/auth/demo` (sesja demo bez podawania hasła). Konto jest wspólne: odwiedzający mogą anulować te same rezerwacje, a dane konta demo (imię, telefon) są tylko do odczytu. Świeże rezerwacje przywraca ponowne uruchomienie seeda, nie automat — opis w README i `docs/DEPLOYMENT.md`.

### D-147 Motywy i personalizacja tylko dla zalogowanych (2026-12-12, po T4.1)
Decyzja (wybór użytkownika): 3 motywy z `docs/design/tokens.css` (Klasyczny, Sakura, Paryż) × tryb (jasny, ciemny, systemowy) zapisane na koncie (`users.theme`, `users.color_mode`) i zmieniane tylko w „Moje konto”. Niezalogowany widzi motyw Klasyczny w trybie systemowym, bez przełącznika. Kolory paliw i czystej energii są stałe we wszystkich motywach. Język (PL/EN) pozostaje dla wszystkich w menu na górze strony i w `localStorage` (jak w projekcie: „Język zmienisz w menu na górze strony”).

### D-148 Admin bez 2FA na razie (2026-12-12, po T4.1)
Decyzja (wybór użytkownika): rola `users.role` (`USER` | `ADMIN`); admin to zwykłe konto, któremu rolę nadaje się ręcznie w bazie (`UPDATE users SET role = 'ADMIN' WHERE email = …`, opis w `docs/DEPLOYMENT.md`). Admin loguje się zwykłym logowaniem; endpointy i trasy admina bez tej roli → `403 FORBIDDEN`. 2FA (TOTP, kody zapasowe) z ekranu `AdminLogin` jest **odłożone** — osobne zadanie na końcu etapu 7, do decyzji później. Panel admina (przegląd z ruchem API i dziennikiem, rezerwacje z nieobecnościami, użytkownicy z blokadą i e-mailem) to dodatek w etapie 7.

### D-149 Potwierdzenie przybycia i nieobecności (2026-12-12, po T4.1)
Decyzja: dodatek w etapie 7 według ekranu `Checkin`: potwierdzenie od 15 min przed startem do 15 min po nim, lokalizacją (≤ 150 m od ładowarki, `distanceKm` z T7.8, lokalizacji nie zapisujemy) albo 4-cyfrowym kodem ładowarki. Prawdziwych ładowarek nie ma, więc kod liczy api jak TOTP (HMAC z sekretu ładowarki, zmiana co 5 min) i pokazuje go adminowi oraz na stronie „ekran ładowarki” dla dema. Brak potwierdzenia do 15 min po starcie → status `NO_SHOW`, ładowarka wraca do puli (EXCLUDE dotyczy tylko `ACTIVE`). Blokada za nieobecności: projekt ma dwie wersje (`Checkin`: 3 w 30 dni → blokada na 7 dni; panel admina: 3 → ostrzeżenie e-mailem, kolejna → blokada) — **do rozstrzygnięcia przy zadaniu**.

### D-150 Schematy kont i reguły hasła (2026-12-12, T3.17)
Kontekst: D-143 opisuje konta, ale nie kształt danych ani wymagania co do hasła.
Decyzja: `packages/shared/src/accounts.ts`. E-mail obcinany i zamieniany na małe litery już w schemacie (jedno konto bez względu na wielkość liter), max 254 znaki. Hasło przy rejestracji (wybór użytkownika): 8–128 znaków, co najmniej jedna wielka litera, cyfra i znak specjalny (`PASSWORD_RULES`: `\p{Lu}`, `\p{Nd}`, cokolwiek poza literą, cyfrą i odstępem — spacja nie liczy się jako znak specjalny). Każda złamana reguła to osobny błąd, więc formularz pokaże wszystkie naraz, a FE tłumaczy je po `id` reguły (podpowiedź „min. 8 znaków” z projektu trzeba rozszerzyć o te reguły). Logowanie wymaga tylko niepustego hasła (≤ 128), żeby reguły nie zdradzały niczego przy złym haśle. Rejestracja: `firstName`, `email`, `password` (jak formularz z projektu); nazwisko i telefon (`^\+?[0-9 ()-]{7,20}$`, jak w projekcie) w „Moje konto”. `MeSchema` ma `role`, `theme`, `colorMode` i `isDemo` (D-146). `UpdateMeRequestSchema` to ścisły obiekt z polami opcjonalnymi (co najmniej jedno): próba zmiany `email` daje 400, a `null` czyści nazwisko lub telefon. Stałe `THEMES` (`classic`, `sakura`, `paris` jak w `tokens.css`), `COLOR_MODES`, `USER_ROLES` z wartościami domyślnymi `classic` + `system`. Nowe kody błędów zmapowane: HTTP 401/401/403/409, w CLI kod 1 (tabela D-31).
Alternatywy: tylko długość hasła (zalecenie NIST) — użytkownik wybrał reguły znaków; ignorowanie nieznanych pól w `PATCH /api/me` — próba zmiany e-maila przeszłaby po cichu.

### D-151 Tabele `users` i `sessions`, haszowanie `scrypt` (2026-12-12, T3.18)
Decyzja: `users` — `email` z `UNIQUE` i `CHECK (email = lower(email))` (api zamienia na małe litery, D-150, a baza pilnuje tego też przy ręcznym SQL, więc zwykły `UNIQUE` daje unikalność bez względu na wielkość liter), `first_name`, opcjonalne `last_name` i `phone`, `role`/`theme`/`color_mode` jako `text` + `CHECK` z listą budowaną z tych samych stałych co schematy Zod (`oneOf()` w `schema.ts`; wartości domyślne `USER`, `DEFAULT_THEME`, `DEFAULT_COLOR_MODE`), `is_demo` (D-146), `password_hash`, `created_at`. `sessions` — `user_id` z `ON DELETE CASCADE` (sesja nie jest historią, w przeciwieństwie do rezerwacji), `token_hash` unikalny (skrót tokenu, nie token), `created_at`, `expires_at`, indeks na `user_id`. Migracja `0002_add_users_and_sessions.sql` wygenerowana bez ręcznej edycji. Hasła: `auth/password.ts` — asynchroniczny `scrypt` (nie blokuje serwera), N = 2^15, r = 8, p = 1 (ok. 32 MiB, 50–100 ms), 16 bajtów soli, 64 bajty klucza, zapis `scrypt$N$r$p$<sól>$<hash>` (base64): parametry i długość klucza są czytane z zapisu, więc koszt można podnieść bez psucia starych haseł. Porównanie `timingSafeEqual`; nieznany format zapisu to błąd (uszkodzony wiersz), a nie „złe hasło”.
Alternatywy: unikalny indeks na `lower(email)` — działa też bez normalizacji w api, ale wyszukiwanie musiałoby zawsze używać `lower()`; enumy Postgresa — trudniejsze migracje (jak w D-127); `bcrypt`/`argon2` — zależności spoza Stacku.

### D-152 Logowanie i sesje w api (2026-12-12, T3.19)
Decyzja: moduł `auth/` — `POST /api/auth/register` (201 + `Me`, od razu zalogowany), `POST /api/auth/login` (200 + `Me`), `POST /api/auth/logout` (204, także bez sesji), `GET /api/me` (200 albo 401). Token sesji: 32 losowe bajty w base64url, w bazie jego SHA-256 (szybki skrót wystarcza, bo token jest losowy). Ciasteczko `ev_session`: `Path=/`, `Expires` = koniec sesji, `HttpOnly`, `SameSite=Lax`, `Secure` tylko przy `NODE_ENV=production` (token `SESSION_COOKIE_SECURE`; Safari odrzuca `Secure` na `http://localhost`). Sesja trwa stałe 30 dni od zalogowania (bez przedłużania), czas z `Clock`; przy logowaniu usuwane są wygasłe sesje tego użytkownika. Zajęty e-mail rozpoznawany po błędzie unikalności z bazy (23505 → `409 EMAIL_TAKEN`), więc dwie równoległe rejestracje dają jedno konto. Nieznany e-mail i złe hasło to ten sam `401 INVALID_CREDENTIALS`, a przy nieznanym e-mailu api i tak sprawdza hasło z hashem „na niby”, żeby czas odpowiedzi nie zdradzał, które e-maile mają konto. `SessionGuard` + `@CurrentUser()` chronią trasy (eksportowane dla rezerwacji, D-144); serwis nie zna HTTP (kontroler ustawia `Set-Cookie`). Ciasteczko czytane małą funkcją `readCookie` zamiast `cookie-parser`. Globalny `JsonOnlyGuard` (w `configureApp`, więc działa też w testach) wymaga `Content-Type: application/json` dla POST/PUT/PATCH, także bez treści (np. wylogowanie) — inaczej `400 VALIDATION_ERROR`: formularz z innej strony nie wyśle takiego typu bez preflightu CORS, którego api nie przepuszcza dla obcych originów. CORS z `credentials: true`. Swagger: tag `auth`, schemat bezpieczeństwa `cookie` (`ev_session`) przy `GET /api/me`.
Alternatywy: przedłużanie sesji przy każdym użyciu — dodatkowy zapis przy każdym żądaniu; kod `415` przy złym `Content-Type` — nowy kod błędu dla jednego przypadku; `@nestjs/throttler` (limit prób logowania) — zależność spoza Stacku.
Konsekwencje: brak limitu prób logowania i resetu hasła — znane ograniczenia do README (T8.1). Klient web musi wysyłać `Content-Type: application/json` także przy wylogowaniu (T5.4).

### D-153 Logowanie w CLI (2026-12-12, T3.20a)
Decyzja: `ev login [--email <e-mail>]` loguje tym samym `AuthService.login` co `POST /api/auth/login` (te same reguły, ten sam `401 INVALID_CREDENTIALS`, e-mail normalizowany schematem `LoginRequestSchema`) i wypisuje, do kiedy trwa sesja. Hasło tylko z ukrytego pytania (maska `*`) albo ze zmiennej `EV_PASSWORD` — bez flagi `--password`, bo flaga zostaje w historii powłoki i jest widoczna na liście procesów. Brakujące dane CLI dopytuje tylko w terminalu; bez terminala kończy kodem 1 (`VALIDATION_ERROR`) z nazwą tego, czego brakuje (jak `ev reserve`, D-141). Token sesji trafia do pliku konfiguracyjnego CLI jako `sessionToken` obok `clientId` (`CliSessionStore`): zapis do pliku tymczasowego z uprawnieniami 0600 i `rename`, więc przerwany zapis nie zostawia połowy pliku, a token nie jest czytelny dla innych użytkowników systemu; magazyn zmienia tylko swój klucz i zachowuje resztę pliku; uszkodzony plik jest odrzucany i zostaje nietknięty (jak w D-140). Ponowne logowanie kończy poprzednią sesję w bazie, żeby stary token nie był ważny jeszcze 30 dni. `ev logout` usuwa sesję w bazie i token z pliku; bez zapisanej sesji wypisuje „Not signed in.” i kończy kodem 0. CLI nie ładuje kontrolerów HTTP: dostawcy logowania są w `AuthCoreModule` (repozytoria, `AuthService`, `SessionGuard`), a `AuthModule` dokłada do niego kontrolery i ustawienia ciasteczka. Hash „na niby” dla nieznanego e-maila (D-152) liczony jest dopiero przy pierwszej takiej próbie, a nie przy starcie — inaczej każda komenda CLI płaciłaby za jeden scrypt.
Alternatywy: flaga `--password` — wygodna w skryptach, ale hasło wycieka do historii; osobny plik na token — dwa pliki do pilnowania, a `clientId` i tak zniknie w T3.20c; logowanie CLI przez HTTP — CLI korzysta z tych samych serwisów bez serwera (D-145).
Konsekwencje: na Windows uprawnienia 0600 nie mają skutku (plik chroni profil użytkownika). Komendy rezerwacji jeszcze nie używają sesji — przejdą na nią w T3.20b.

### D-154 Rezerwacje na koncie: sesja w api i CLI (2026-12-12, T3.20b)
Decyzja: `reservations.user_id` to klucz obcy do `users` **bez kaskady** (jak `charger_id`): konta z rezerwacjami nie da się usunąć, więc historia nie znika po cichu (panel admina ma konta blokować, nie usuwać — D-148). Migracja `0003` usuwa istniejące rezerwacje i zamienia kolumnę (wyjątek opisany w D-144); drizzle-kit przy zamianie kolumny pyta w terminalu, czy to zmiana nazwy, więc migracja powstała w dwóch krokach (usunięcie, dodanie) połączonych w jeden plik i jeden snapshot. `GET`/`POST /api/reservations` i `DELETE /api/reservations/:id` są za `SessionGuard`: bez sesji albo z wygasłą `401 UNAUTHENTICATED`, zanim api sprawdzi treść żądania (guard działa przed walidacją); „cudza = 404” liczone po `user_id`. `GET /api/chargers/:id/bookings` zostaje publiczne: `OptionalSessionGuard` dołącza użytkownika tylko przy ważnej sesji, a brak, nieznane albo wygasłe ciasteczko znaczy „niezalogowany” (`mine: false`), nigdy 401 — nieaktualne ciasteczko nie może zepsuć publicznej strony (`AuthService.findSignedIn` zwraca `undefined`, `authenticate` rzuca 401). Swagger: rezerwacje z ciasteczkiem `cookie` i odpowiedzią 401, zajętość z `security: [{}, { cookie: [] }]` (ciasteczko opcjonalne), opis tagu `reservations` mówi o sesji. CLI: `CliSession.user()` sprawdza token z pliku tak jak ciasteczko, więc sesja wygasła albo zakończona gdzie indziej nie działa i tu. `ev reservations`, `ev reserve` i `ev cancel` sprawdzają sesję najpierw (`ev reserve` przed kreatorem, żeby nie pytał na próżno); bez niej kod 1, a podpowiedź „Run `ev login` first.” dopisuje `CliOutput.fail` przy każdym `UNAUTHENTICATED`, więc komendy jej nie powtarzają. Stopka `ev reservations` pokazuje „Signed in as e-mail” zamiast id klienta; komunikat o uszkodzonym pliku konfiguracyjnym mówi, że jego usunięcie traci tylko sesję. Martwy kod `X-Client-Id` (dekoratory, `MISSING_CLIENT_ID`, `ClientIdStore`) usuwa T3.20c.
Alternatywy: `ON DELETE CASCADE` — usunięcie konta kasowałoby historię rezerwacji; 401 przy nieważnym ciasteczku w zajętości — publiczny kalendarz nie działałby po wygaśnięciu sesji, dopóki przeglądarka nie usunie ciasteczka; czyszczenie wygasłego tokenu z pliku CLI — zbędne, bo następne `ev login` go zastępuje.
Konsekwencje: usunięcie konta (np. w panelu admina, etap 7) wymaga najpierw decyzji, co z jego rezerwacjami.

### D-155 Bez anonimowego id klienta (2026-12-12, T3.20c)
Decyzja: z kodu znika wszystko, co dotyczyło `X-Client-Id` (D-24): dekoratory `@ClientId`, `@OptionalClientId`, `ApiClientIdHeader`, błąd i kod `MISSING_CLIENT_ID` (także z tabeli D-31 i z kontraktu API — żaden klient go nie obsługiwał), `ClientIdSchema` i `CLIENT_ID_HEADER` w shared oraz `ClientIdStore` w CLI. Plik konfiguracyjny CLI zawiera już tylko `sessionToken`; `CliSessionStore` sam tworzy folder przy pierwszym zapisie, a jego schemat pomija nieznane klucze, więc plik starszej wersji z `clientId` jest nadal przyjmowany, a `clientId` znika przy najbliższym `ev login` albo `ev logout` — bez osobnej migracji pliku. Komentarz w migracji `0003` zostaje (migracji się nie zmienia). W `CLAUDE.md` linia o `lib/api/` mówi o sesji w ciasteczku (zmiana za zgodą użytkownika).
Alternatywy: odrzucanie pliku z nieznanym kluczem (`z.strictObject`) — każdy, kto używał CLI przed T3.20b, musiałby ręcznie usunąć plik; zachowywanie nieznanych kluczy (`z.looseObject`) — martwy `clientId` zostałby w plikach na zawsze.

### D-156 `PATCH /api/me` (2026-12-12, T3.21)
Decyzja: `PATCH /api/me` (za `SessionGuard`) zmienia tylko przesłane pola (`firstName`, `lastName`, `phone`, `theme`, `colorMode`; `null` czyści nazwisko lub telefon) i odpowiada `200` z całym `Me`, więc FE od razu ma aktualne konto. Częściowe zmiany pasują do obu sposobów zapisu z projektu: „Dane osobowe” zapisuje przycisk „Zapisz zmiany”, a „Personalizacja” zapisuje się od razu po wyborze. Walidacja to schemat z D-150: nieznane pola (`email`, `role`, `isDemo`, `password`) dają `400 VALIDATION_ERROR`, także obok poprawnych pól — nikt nie nada sobie roli ani nie zmieni e-maila po cichu. Reguła „nothing to update” działa tylko wtedy, gdy nie ma innych błędów (`when` w Zod), żeby `{ email }` dawało jeden błąd (nieznane pole), a nie dwa. Konto usunięte między sprawdzeniem sesji a zapisem → `401` (jego sesje znikają razem z nim). Zapis to jedno `UPDATE … WHERE id RETURNING`. Konto demo jest tu jeszcze zwykłym kontem — jego dane tylko do odczytu wchodzą w T3.23 (D-146).
Alternatywy: `PUT` z całym kontem — formularz personalizacji musiałby wysyłać też dane osobowe; `204` bez treści — FE musiałby osobno pytać `GET /api/me`.

### D-157 Konto demo: seed, `POST /api/auth/demo`, dane tylko do odczytu (2026-12-12, T3.23)
Decyzja: seed (po ładowarkach) tworzy konto demo z danymi z projektu (Kasia Dąbrowska, `kasia.demo@example.com`, `+44 7700 900123` — numer z puli Ofcom „do filmów”, do nikogo nie dzwoni). Hasło to hash losowego UUID, którego nikt nie zna: na konto demo wchodzi się tylko przez `POST /api/auth/demo`, a `POST /api/auth/login` zawsze daje `401`. Konto jest upsertowane po e-mailu, a każde uruchomienie seeda przywraca dane, domyślny motyw i tryb oraz `isDemo` (także zwykłemu kontu założonemu wcześniej na ten e-mail — adres jest zarezerwowany dla demo). Rezerwacje demo są usuwane i tworzone od nowa względem chwili seeda: 3 nadchodzące (najbliższa 3 h po następnej pełnej godzinie, potem za 2 i 3 dni) i 2 minione (wczoraj; 3 dni temu anulowana), tylko na ładowarkach z seeda, wszystkie zgodne z regułami D-21. Każda jest wstawiana osobno: jeśli inny użytkownik zajął już ładowarkę w tym czasie (`23P01`), ta jedna jest pomijana i seed to wypisuje, zamiast padać. `POST /api/auth/demo` (JSON, D-152) → `200` z `Me` i ciasteczkiem; `404 NOT_FOUND`, gdy seed nie był uruchomiony albo konto z tym e-mailem nie jest kontem demo. Sesja demo trwa 24 h (nie 30 dni): konto jest wspólne, a każde wejście tworzy nową sesję, więc przy każdym wejściu usuwamy wygasłe sesje konta demo, żeby tabela nie rosła. `PATCH /api/me` na koncie demo → `403 FORBIDDEN` z `details.fields`, gdy zmienia `firstName`, `lastName` lub `phone` (nic się nie zapisuje); motyw i tryb wolno zmieniać — to tylko wygląd, kolejny odwiedzający zobaczy ostatni wybór, a seed go przywraca. Bez limitu żądań na `POST /api/auth/demo` (rate limiting wymagałby zależności spoza stacku).
Alternatywy: osobne konto demo dla każdego odwiedzającego — trzeba by sprzątać konta i rezerwacje; odświeżanie demo automatem (cron) — D-146 wybrało ręczne uruchomienie seeda; sesja 30 dni jak zwykła — przy wspólnym koncie zostawiałaby w bazie tysiące długich sesji; blokada także motywu — projekt pokazuje personalizację jako część demo.

### D-158 Tokeny projektu w Tailwind 4 i inicjalizacja shadcn/ui (2026-12-12, T4.2)
Decyzja:
- **Kolory motywów** są w `apps/web/src/shared/ui/tokens.css`, przepisane z `docs/design/tokens.css` z tymi samymi nazwami i wartościami (Prettier tylko zmienił hex na małe litery), żeby zmianę w projekcie dało się porównać i wkleić. Motyw to atrybut `data-palette` na `<html>`, tryb ciemny to klasa `.dark` (wariant `dark:` Tailwinda idzie za klasą, nie za systemem; ustawia je T5.2). Test pilnuje, że każdy z 6 wariantów ma ten sam zestaw zmiennych, a motywy w CSS to dokładnie `THEMES` z shared.
- **Klasy** powstają w `@theme inline` (`bg-surface`, `text-ink`, `bg-cta`…): klasa używa `var(--…)`, więc zmiana motywu na `<html>` od razu przemalowuje stronę. Kod aplikacji używa nazw z projektu, z dwoma wyjątkami, bo w shadcn/ui te nazwy znaczą co innego: `muted` z projektu (szary tekst) → `text-muted-foreground`, `accent`/`accent-text`/`accent-soft` → `brand`/`brand-text`/`brand-soft`. Nazwy shadcn wskazują kolory projektu: `background` = `bg`, `card`/`popover` = `surface`, `primary` = `sel-bg` (limonka na białym jest za słaba dla zaznaczonego pola czy dnia), `secondary`/`muted`/`accent` = `chip`, `destructive` = `danger`, `border` = `line`, `input` = `field`. Komponenty shadcn działają bez poprawek. Test pilnuje, że każdy kolor motywu ma klasę i każda klasa ma zdefiniowany kolor.
- **Stałe** (takie same w każdym motywie) są wprost w `@theme`: czcionki (`font-display` = Bricolage Grotesque, `font-sans` = Geist jako domyślna, `font-mono` = Geist Mono), kolor fokusu `ring` (#2456E6, ramka 3 px z odstępem 2 px jak w projekcie, globalnie dla `:focus-visible`) i promienie `sm` 8, `md` 10, `lg` 12, `xl` 16, `2xl` 20 px — najczęstsze w projekcie.
- **Kolory paliw** są tylko w `FUEL_COLORS` (`shared/ui/fuel-colors.ts`, hex), nie w CSS: Recharts wpisuje kolor w atrybut SVG, gdzie `var()` nie działa pewnie we wszystkich przeglądarkach.
- **Czcionki** z pakietów Fontsource (`@fontsource-variable/*`, wybór użytkownika), dołączane do builda: przeglądarka nie łączy się z Google (adres IP odwiedzającego nie trafia do Google), e2e i CI działają bez sieci, pliki są cache'owane z resztą aplikacji. Przeglądarka pobiera tylko potrzebne zakresy znaków (łaciński i łaciński rozszerzony dla polskich liter). Bricolage z osią rozmiaru optycznego, jak w projekcie.
- **shadcn/ui**: `apps/web/components.json` (styl `new-york`, komponenty w `@/shared/ui`, `cn` w `@/lib/utils`), alias `@/` w `tsconfig.json` (`paths`), który Vite czyta przez `resolve.tsconfigPaths`. Zależności to te, których używa kod shadcn: `clsx`, `tailwind-merge`, `class-variance-authority`, `radix-ui`; `lucide-react`, `tw-animate-css` i `sonner` dojdą z pierwszym komponentem, który ich potrzebuje. Uwaga: `pnpm dlx shadcn@latest add` (4.24) nie rozwiązał aliasu `@/lib/utils` (tsconfig bez `baseUrl`, który TS 6 oznacza jako przestarzały) i zaimportował `cn` z pakietu npm `cn`. Po każdym `add` popraw import na `@/lib/utils` i usuń pakiet `cn`, jeśli się pojawił.
- **Button** ma tylko warianty z projektu: `default` (główna akcja: limonka, 48 px, pogrubiony), `outline` (ramka `line`), rozmiary `default`, `sm` (44 px) i `icon` (44 × 44). Bez własnych klas fokusu (działa globalna ramka), etykiety mogą się zawijać (nic nie przewija się w bok przy 320 px). Kolejne komponenty dochodzą w zadaniach, które ich potrzebują.
- Vitest domyślnie zamienia importy CSS na pusty tekst; `css.include` przepuszcza `?raw`, żeby testy tokenów czytały arkusze.
Alternatywy: `<link>` do Google Fonts jak w projekcie (bez zależności, ale z zapytaniem do Google przy każdej wizycie); osobna warstwa zmiennych shadcn (`--background`…) powtórzona w 6 blokach motywów; zmiana nazw zmiennych CSS z projektu — trudniej porównać z projektem; kolory paliw jako zmienne CSS — niepewne w atrybutach SVG.

### D-159 Szkielet web: trasy, layout i menu (2026-12-12, T5.1)
Decyzja:
- **Router:** `createBrowserRouter` (React Router 8) z tablicą tras w `apps/web/src/app/routes.tsx`. Daje `ScrollRestoration` (nowa strona zaczyna się u góry, wstecz i dalej przywracają miejsce), a testy renderują te same trasy w pamięci (`renderAppAt` w `src/test/render.tsx`). Loadery i akcje nie są używane — dane pobierają hooki TanStack Query w folderach funkcji (CLAUDE.md).
- **Trasy:** w layoucie z nagłówkiem `/`, `/window`, `/reservations`, `/reservations/new`, `/account` i `*` (404); `/login` poza layoutem, bo w projekcie to osobny pełny ekran. Do czasu swoich zadań strony są tymczasowe (sam tytuł). Stopka z projektu jest tylko na ekranie miksu, więc należy do T5.6, nie do layoutu.
- **Nawigacja** według projektu: aktywny link to pigułka `bg-ink text-bg` z `aria-current="page"` (`NavLink`). „Miks energii” i „Moje rezerwacje” są aktywne tylko na swojej dokładnej ścieżce, więc `/reservations/new` podświetla tylko „Rezerwację”. Na ≤ 960 px (punkt przełamania `desktop:` = ≥ 961 px w `index.css`) linki chowają się do menu: przycisk 44 px z `aria-expanded` i `aria-controls`, panel pod nagłówkiem z ikonami lucide i dodatkowo „Moje konto”. Menu zamyka się po zmianie strony (także przyciskiem wstecz — pamięta stronę, na której je otwarto), po kliknięciu linku do bieżącej strony i po Escape (fokus wraca na przycisk). Nagłówek jest przyklejony u góry i ma cień po przewinięciu strony, jak w projekcie.
- **Strona 404** (brak w projekcie, wybór użytkownika): w layoucie, z nagłówkiem strony z projektu (etykieta „Błąd 404”, tytuł „Nie ma takiej strony”, zdanie wyjaśnienia) i przyciskiem CTA „Wróć do miksu energii”. Nagłówek stron (etykieta monospace, tytuł 46 px w Bricolage, zdanie wstępu) jest wspólnym komponentem `PageHeader` w `shared/ui` — tak zaczyna się każdy ekran projektu.
- Przełącznik języka dojdzie w T5.3, a awatar lub wejście do logowania w nagłówku w T5.4a (wymaga sesji). Teksty są na razie po polsku na sztywno, do i18n przechodzą w T5.3. Linia „API: ok · DB: ok” zostaje na tymczasowej stronie `/` do T5.6 (checkpoint wdrożenia, „Zauważone po drodze”).
Alternatywy: tryb deklaratywny (`<BrowserRouter>` + `<Routes>`) — bez `ScrollRestoration`; menu jako stan `true/false` zamykany efektem po zmianie adresu — dodatkowy render i efekt zamiast wyliczenia; menu jako osobny dialog (Sheet) — projekt pokazuje panel pod nagłówkiem, nie wysuwane okno.

### D-160 Motyw z konta w web i start bez mignięcia (2026-12-12, T5.2)
Decyzja:
- **Źródło:** `useMe` (`apps/web/src/features/account/use-me.ts`, zapytanie `['me']`, `GET /api/me` z `credentials: 'include'`; `401` → `null`, czyli gość) — zrobiony w T5.2 zwykłym `fetch` jak `useHealth`, bo klient API (T5.4) i sesja (T5.4a) są później w planie (wybór użytkownika zamiast zmiany kolejności). T5.4 przeniesie oba hooki na klienta, T5.4a dobuduje na `useMe` logowanie i wylogowanie.
- **Wygląd:** czysta funkcja `resolveAppearance(konto | null, systemCiemny)` → `{ palette, dark }`: gość ma Klasyczny w trybie systemowym, konto swój motyw i tryb; tryb systemowy idzie za `prefers-color-scheme` (`useSystemDark`, `matchMedia` przez `useSyncExternalStore`, więc zmiana w systemie działa od razu). `ThemeSync` (w `App`, poza trasami, więc także na `/login`) ustawia `data-palette` i `.dark` na `<html>` w efekcie układu, przed malowaniem. Zmiana danych konta w pamięci podręcznej `['me']` (np. zapis w „Moje konto”, T5.12a) przemalowuje stronę bez dodatkowego kodu.
- **Bez mignięcia przy starcie** (wybór użytkownika): skrypt w `<head>` w `index.html` ustawia wygląd przed pierwszym malowaniem — z kopii ostatniego wyglądu konta w `localStorage` (`ev.appearance`, tylko `{ theme, colorMode }`), a bez kopii Klasyczny według systemu; uszkodzona lub nieznana kopia → Klasyczny. `ThemeSync` zapisuje kopię po każdym wczytaniu konta i usuwa ją dla gościa. Źródłem prawdy zostaje konto (D-147): dopóki `/api/me` się wczytuje albo zwraca błąd (np. API niedostępne), `ThemeSync` niczego nie zmienia, więc zalogowany nie widzi po drodze przeskoku na motyw domyślny. Skrypt powtarza logikę `resolveAppearance` (nie może jej zaimportować); test uruchamia go z `index.html` w jsdom i pilnuje wspólnego klucza.
Alternatywy: zmiana kolejności zadań (T5.3, T5.4, T5.4a przed T5.2) — bez wczesnego `useMe`, ale motyw dopiero po sesji; bez skryptu startowego — gość z ciemnym systemem i każdy z motywem innym niż Klasyczny widziałby przy każdym wejściu mignięcie jasnej/Klasycznej strony; ciasteczko zamiast `localStorage` — wysyłane do serwera bez potrzeby, a statyczny nginx i tak go nie czyta.

### D-161 Tłumaczenia PL/EN, wykrywanie języka i formatowanie (2026-12-12, T5.3)
Decyzja:
- **i18next + react-i18next**, teksty w `apps/web/src/i18n/pl.json` i `en.json`, dołączone do builda (`initAsync: false`): gotowe od razu, bez stanu ładowania i Suspense. Polski jest językiem źródłowym: `i18next.d.ts` wiąże typy kluczy z `pl.json`, więc literówka w `t('…')` nie przechodzi typecheck, a test pilnuje, że `en.json` ma te same klucze, bez pustych tekstów i z tymi samymi zmiennymi `{{…}}`. Projekt nie ma angielskich tekstów — tłumaczenia napisane w zadaniu.
- **Język na start** (`detectLanguage`, własna funkcja zamiast `i18next-browser-languagedetector` spoza Stacku): wybór z poprzedniej wizyty (`localStorage` `ev.language`, zapisywany tylko przy świadomym wyborze), potem pierwszy obsługiwany język z `navigator.languages` po prefiksie (`pl-PL` → pl, `en-US` → en); przeglądarka tylko z innymi językami → angielski (wybór użytkownika), przeglądarka bez żadnego języka → polski. Zmiana języka ustawia `<html lang>`.
- **Przełącznik** według projektu: „PL / EN” w nagłówku (≥ 961 px) i „Polski / English” w menu; przyciski z `aria-pressed` w grupie z etykietą „Język”, języki nazwane w swoim języku (z atrybutem `lang`), „PL”/„EN” mają pełną nazwę jako `aria-label`.
- **Formatowanie** (`createFormat` / `useFormat`): `Intl` z lokalizacjami `pl-PL` i `en-GB` (24 h i dzień-miesiąc, jak w UK, zamiast `en-US`); `percent(59.4)` → „59,4%” / “59.4%”, `number`, `dateTime(instant, opcje)` z opcjonalną strefą (`Europe/London` dla godzin sieci UK, domyślnie strefa odwiedzającego). `date-fns` zostaje do rachunków na datach (kalendarz), nie do wyświetlania.
- Testy zawsze startują po polsku (`src/test/setup.ts`), niezależnie od języka maszyny, i po każdym teście wracają do polskiego.
Alternatywy: `i18next-browser-languagedetector` — zależność spoza Stacku dla kilku linii; formatowanie `date-fns` z lokalizacjami — więcej kodu, a `Intl` jest w przeglądarce; `en-US` — 12-godzinny zapis czasu, obcy dla użytkowników z UK; tłumaczenia doczytywane z sieci — dwa małe pliki nie są tego warte.

### D-162 Klient API w web (2026-12-12, T5.4)
Decyzja:
- **`apiFetch(path, { method, body, schema, signal })`** w `apps/web/src/lib/api/client.ts` to jedyne miejsce w web, które woła `fetch`. Zawsze `credentials: 'include'` (ciasteczko sesji api, D-143); `body` idzie jako JSON z `Content-Type: application/json` (api przyjmuje zmiany tylko tak); `signal` z TanStack Query przerywa żądanie anulowanego zapytania. Odpowiedź jest sprawdzana schematem z `packages/shared`; bez schematu treść jest pomijana (np. `204` przy anulowaniu).
- **Błędy:** odpowiedź w formacie API (`{ error: { code, message, details? } }`) → `ApiError` ze `status`, `code`, `message` i `details` — ekrany tłumaczą po `code` (D-31). Odpowiedź, jakiej api by nie wysłało (strona HTML 502 z proxy, zepsuty JSON, treść niezgodna ze schematem shared) → `ApiError` z `INTERNAL_ERROR` i przyczyną w `cause`: dla użytkownika „coś poszło nie tak”, dla programisty powód. Brak odpowiedzi (sieć, CORS, api wyłączone) → `NetworkError` — po nim baner z T5.5 rozpozna brak połączenia. Przerwanie (`AbortError`) przechodzi bez zmian (rozpoznawane po nazwie, bo `DOMException` może pochodzić z innego „świata”, np. jsdom w testach).
- **Ponawianie** (`shouldRetry` w `createQueryClient`): bez ponowień po 4xx (401, 404, 409… wróciłyby takie same, więc ekran pokazuje je od razu), inne błędy do 3 razy jak domyślnie w TanStack Query. Szczegóły dla braku połączenia — T5.5.
- `useHealth` i `useMe` korzystają z klienta; `useMe` zamienia `UNAUTHENTICATED` na `null` (gość), inne błędy przepuszcza, więc `ThemeSync` przy awarii api nie przełącza motywu na domyślny (D-160).
Alternatywy: osobne metody `api.get/post/…` — więcej kodu bez zysku, jedna funkcja z `method` wystarcza; nowy kod błędu w `ErrorCode` dla braku sieci — `ErrorCode` opisuje odpowiedzi api, a brak odpowiedzi to inna sytuacja (osobna klasa); `ky`/`axios` — zależność spoza Stacku dla ~80 linii.

### D-163 Baner braku połączenia z API (2026-12-12, T5.5)
Decyzja:
- **Co jest brakiem połączenia** (`isConnectionError` w `apps/web/src/lib/api/errors.ts`): brak odpowiedzi (`NetworkError`) albo strona błędu proxy przed api — `502/503/504`, które przyszły nie w formacie api (`INTERNAL_ERROR`; api samo wysyła `INTERNAL_ERROR` tylko jako `500`), np. Coolify, gdy kontener api leży. Własne `503` api (`UPSTREAM_UNAVAILABLE` przy awarii Carbon Intensity, `INSUFFICIENT_DATA`) to nie brak połączenia — tłumaczą je ekrany (T5.6, T5.8).
- **Skąd baner wie** (`useConnectionState` w `apps/web/src/app/connection/`): z pamięci zapytań TanStack Query, bez osobnego kanału błędów. Liczą się tylko zapytania aktywne (używane przez coś na ekranie); `useMe` jest aktywne na każdej stronie (`ThemeSync`), więc baner działa wszędzie. Zapytanie jest „odcięte”, gdy przeglądarka wstrzymała je offline (TanStack go wtedy nie wysyła, strona ładowałaby się bez końca) albo od próby bez odpowiedzi do próby z odpowiedzią (dane lub błąd api). Tę drugą rzecz hook pamięta sam (`WeakSet` aktualizowany zdarzeniami pamięci zapytań), bo nowa próba zapytania bez danych czyści jego `error` i baner znikałby na czas każdej próby (przycisk, powrót do karty, powrót sieci).
- **Kiedy:** baner pojawia się po pierwszej nieudanej próbie, w trakcie ponowień, a nie po nich (~7 s pustej strony). Stan `reconnecting` (próba w toku) zmienia przycisk na „Łączenie…” z `aria-disabled` (nie `disabled`, żeby fokus nie uciekał). Znika, gdy któraś próba dostanie odpowiedź.
- **Ponowienia** zostają w TanStack Query: `shouldRetry` z D-162 bez zmian (3 ponowienia po 1, 2 i 4 s), do tego domyślne odświeżenie po powrocie do karty i po powrocie sieci. „Spróbuj ponownie” odpytuje tylko odcięte zapytania, bez przerywania trwającej próby (`cancelRefetch: false`). Bez odpytywania co X s po wyczerpaniu ponowień (wybór użytkownika).
- **Wygląd** (brak w projekcie, zaakceptowana propozycja): pudełko na górze treści w `AppLayout`, pod nagłówkiem, nieprzyklejone; kolory ostrzeżenia z tokenów (`warn-bg`/`warn-ink`, jak odznaka „niepełne dane”), ikona `CloudOff`, tekst w `role="alert"`, przycisk `outline`; na wąskim ekranie przycisk pod tekstem. Ekran `/login` (poza layoutem) wstawi ten sam komponent w T5.4a.
- Mutacje (wysłanie formularza) nie włączają banera — ich błąd pokazuje formularz w swoim zadaniu.
Alternatywy: pasek na dole ekranu jak toast — widoczny też na `/login`, ale zasłania treść i rozmija się z „banerem” z zadania; `QueryCache({ onError })` i osobny magazyn stanu — `onError` przychodzi dopiero po wszystkich ponowieniach, a dochodzi drugie źródło prawdy; każde `503` jako brak połączenia — awaria Carbon Intensity mówiłaby „sprawdź internet”, choć nasz serwer działa.

### D-164 Sesja w web: ekran logowania, strażnik tras, wylogowanie (2026-12-12, T5.4a)
Decyzja:
- **Ekran `/login`** według projektu `Login`: ciemny panel z ilustracją (SVG z projektu jako komponent, animacje jako tokeny Tailwind `animate-turbine/flow/glow/ripple`, kolory „hero” z motywu) i karta z zakładkami „Logowanie / Rejestracja” (Radix Tabs przez shadcn), polem hasła z „Pokaż / Ukryj”, wejściem demo i linkiem „przejdź dalej” do `/`. Formularze: React Hook Form + `zodResolver` ze schematami z shared (`LoginRequestSchema`, `RegisterRequestSchema`), więc e-mail jest obcinany i zamieniany na małe litery przed wysłaniem. Komunikaty pól są po polu (nie z tekstów Zod); przy rejestracji pod hasłem jest lista wymagań (D-150) odhaczana w trakcie pisania, z tych samych `PASSWORD_RULES` co api. Błędy api po `code` (D-31): `INVALID_CREDENTIALS`, `EMAIL_TAKEN`, `NOT_FOUND` przy demo (brak seeda), brak połączenia (formularz mówi o nim sam, D-163), reszta ogólnie. Przyciski w trakcie wysyłki mają `aria-disabled` (jak baner, D-163). Chipy z danymi pod tekstem panelu przechodzą do T5.8a — wymagają hooków miksu i okna, a api nie podaje udziału „teraz”.
- **Powrót po zalogowaniu:** `?next=` sprawdza `safeNextPath` parserem URL (jak przeglądarka), więc `//evil.example`, `/\evil.example` czy `/\t/…` prowadzą do strony domyślnej, a nie na obcą stronę; strona domyślna to `/reservations/new` (w projekcie przycisk logowania prowadzi do rezerwacji). Udane logowanie, rejestracja albo demo zapisują konto w zapytaniu `[me]` i odświeżają pozostałe zapytania; ekran logowania widzi konto i sam przechodzi dalej — ta sama ścieżka obsługuje zalogowanego, który wejdzie na `/login`.
- **Strażnik tras** (`RequireSession`, trasa-rodzic w routerze): `/reservations`, `/reservations/new`, `/account` — gość → `/login?next=<ścieżka i query>`, w trakcie ładowania konta albo przy jego błędzie nic (brak połączenia tłumaczy baner). Miks i okno są publiczne (D-143). **Wygasła sesja:** każda odpowiedź `UNAUTHENTICATED` zapytania albo mutacji (`QueryCache`/`MutationCache` w `createQueryClient`) zeruje konto, więc strażnik odsyła do logowania i wraca po nim.
- **Nagłówek:** zalogowany — awatar z inicjałami (`bg-avatar`, link do „Moje konto”, z obwódką na tej stronie), jak w projekcie także na wąskim ekranie; gość — „Zaloguj się” (brak w projekcie) z powrotem na bieżącą stronę; do czasu odpowiedzi `/api/me` nic, żeby zalogowany nie widział mignięcia. Menu kończy się „Moje konto” albo „Zaloguj się”.
- **Wylogowanie:** karta „Sesja” z projektu na tymczasowej stronie `/account` (resztę ekranu buduje T5.12a). Po `204`: przejście na `/` z `flushSync` (router renderuje nową stronę w transition, a strona konta zdążyłaby odesłać na `/login`), konto `null` i `resetQueries` pozostałych danych, żeby następna osoba przy komputerze ich nie zobaczyła. Błąd → komunikat w karcie.
- **Klient api:** każda zmiana (nie-GET) ma `Content-Type: application/json`, także bez treści (wylogowanie, demo) — wymóg strażnika api (D-152).
- **Testy:** domyślny handler MSW odpowiada na `GET /api/me` jak dla gościa (nagłówek pyta o konto na każdej stronie); `signedInAs()` w `test/accounts.ts` zmienia to w teście. `renderWithProviders` używa `createQueryClient` (bez ponowień), żeby testy widziały reakcję na wygasłą sesję.
Alternatywy: ochrona tras w loaderach React Routera — aplikacja nie używa loaderów, a stan sesji i tak jest w TanStack Query; osobna strona `/register` — projekt ma zakładki na jednym ekranie; „Zaloguj się” tylko w menu — gość na komputerze nie widziałby wejścia do konta; `queryClient.clear()` przy wylogowaniu — usuwa też zapytania aktywne, których komponenty przestałyby dostawać odpowiedzi.

### D-165 Ekran miksu energii (2026-12-12, T5.6)
Decyzja:
- **Układ według projektu `Main`:** nagłówek strony z godziną pobrania danych w czasie UK (`generatedAt`, D-17), karta „Najczystszy dzień” (przycisk „Pokaż ten dzień”, link do okna ładowania) i karta wybranego dnia: zakładki Dziś / Jutro / Pojutrze z udziałem czystej energii i kropką przy najczystszym dniu, strzałki, przesunięcie palcem (≥ 50 px) i kropki postępu. Dni leżą obok siebie na torze, który przesuwa się do wybranego, jak w projekcie. Zakładki to Radix Tabs (role, strzałki na klawiaturze, panel na każdą zakładkę), a ukryte panele mają `inert` i `aria-hidden`, więc klawiatura i czytnik ekranu trafiają tylko do wybranego dnia. Strzałki na końcu mają `aria-disabled`, nie `disabled` (jak D-163). Nazwy „Dziś / Jutro / Pojutrze” wynikają z kolejności dni w odpowiedzi api (dni w UK), daty z pola `date` przez nowe `format.day` — zawsze ten sam dzień kalendarza, także u odwiedzającego na zachód od Greenwich.
- **Karta dnia:** donut to `conic-gradient` z czystej funkcji `donutGradient` (czyste paliwa najpierw; wycinek = udział w sumie wszystkich paliw, więc pierścień się domyka, gdy średnie z api nie sumują się do 100). Bez Recharts — statyczny pierścień nie potrzebuje osi ani podpowiedzi. Turbina w środku kręci się tym szybciej, im więcej wiatru (`120 / max(wiatr, 5)` s, jak w projekcie); animacje wejścia (pierścień, paski) to tokeny CSS `animate-pop` i `animate-grow`, wyłączane przez `prefers-reduced-motion`. Liczenia liczb od zera z projektu nie ma: `requestAnimationFrame` dla ozdobnika, a czytnik ekranu trafiałby na zmieniające się wartości. Odznaki „Najczystszy z 3 dni” (`date === cleanestDate`) i „Niepełne dane” (`!isComplete`, kolory ostrzeżenia, wspólny komponent `Badge` w `shared/ui`) oraz linia „30 z 48 slotów · niepełny dzień” razem dają „niepełne dane x/48” z D-40. Projekt pisze „prognoza do 15:00”, ale api nie mówi, których slotów brakuje, więc bez godziny. Paliwa w dwóch listach (czyste / pozostałe) w kolejności projektu; pełny pasek = 100% miksu (projekt mnoży ×1,6 i ucina powyżej 62,5%, co zrównałoby np. 65% i 90% wiatru). „Czyste źródła” pokazuje `cleanShare` z api (tę samą liczbę co duża), „Pozostałe” — sumę wierszy pod spodem.
- **Niepełny najczystszy dzień (D-13):** karta „Najczystszy dzień” dostaje ostrzeżenie, ile półgodzinnych slotów obejmuje prognoza i że średnia może się zmienić. Dzień bez danych: „—”, „brak danych”, szary pierścień z nieruchomą turbiną i zdanie zamiast list paliw. Gdy żaden dzień nie ma danych (`cleanestDate: null`), karty „Najczystszy dzień” nie ma.
- **Stany (brak w projekcie, w jego stylu):** ładowanie — pulsujące kształty kart w kolorze `chip` z `role="status"`; `stale: true` (D-16) — notka w kolorach ostrzeżenia z datą i godziną danych w czasie UK; `UPSTREAM_UNAVAILABLE` — karta „Prognoza jest chwilowo niedostępna” z „Spróbuj ponownie”, inne błędy — „Nie udało się wczytać prognozy”; brak połączenia — tylko baner z D-163, bez drugiego komunikatu. Dane, które już przyszły, zostają na ekranie, gdy późniejsze odświeżenie się nie uda.
- **Wykres „W ciągu dnia”** (48 słupków, „teraz”, najczystszy slot) potrzebuje udziału czystej energii w każdym slocie, a `GET /api/energy/mix` podaje tylko średnie dni — przechodzi do nowego zadania T5.6a (rozszerzenie api i wykres). „Podsumowanie 3 dni” i tabela „Średni udział źródeł” należą do T5.7. Do tego czasu prawa kolumna karty kończy się na listach paliw.
- **Stopka** z projektu („Dane: Carbon Intensity API…”, „Godziny w czasie UK (GMT)”) jest tylko na tym ekranie i ma pełną szerokość jak nagłówek: trasa podaje ją w `handle.footer` (`PageHandle`), a `AppLayout` renderuje ją pod `<main>`. Strefa (GMT albo BST, `ukZoneName`) to strefa `generatedAt`, czyli godziny podanej w nagłówku strony.
- **Checkpoint wdrożenia:** linia „API: ok · DB: ok” z T5.1 znika razem z `features/health`. `docs/DEPLOYMENT.md` sprawdza teraz karty miksu (web → api → Carbon Intensity API), a bazę — `/api/health` z kroku 6. W testach domyślny handler MSW odpowiada na `GET /api/energy/mix` prognozą z projektu (`test/energy-mix.ts`), bo wiele testów zaczyna albo kończy na stronie głównej; `renderWithProviders` zwraca też `queryClient`. Testy web mają dłuższe limity (`findBy…`/`waitFor` 3 s zamiast 1 s, test 10 s zamiast 5 s): pliki idą równolegle, a pierwszy test pliku przy obciążonym komputerze (OneDrive synchronizujący repo) przekraczał domyślne limity, choć osobno przechodził w ~1 s.
Alternatywy: Recharts `PieChart` — cięższy, a gradient wystarcza; w DOM tylko wybrany dzień — bez przesuwania z projektu; jeden `tabpanel` jak w projekcie — Radix daje panel na zakładkę z poprawnym `aria-labelledby`; „prognoza do HH:MM” wyliczona z liczby slotów — zakłada, że brakuje końca dnia; linia stanu api na stronie miksu — nie ma jej w projekcie, a stan bazy sprawdza `/api/health`.

### D-166 Podział paczki web na pliki (2026-12-12, poprawki po T5.6)
Decyzja:
- **Strony z własnym kodem ładowane na żądanie:** ekran miksu i ekran logowania (formularze z React Hook Form) to `lazy()` w `routes.tsx`, ładowane przy pierwszym wejściu; małe strony (tymczasowe, 404, strażnik sesji) zostają w pliku startowym. Kolejne ekrany z dużymi bibliotekami (wykresy w T5.7, mapa w dodatkach) dopisują się do `pageLoaders` tak samo. `React.lazy` zamiast `lazy` z React Routera: router przy pierwszym wejściu czeka na kod strony, zanim cokolwiek pokaże (także nagłówek), a tu nagłówek jest od razu. `Suspense` jest w `AppLayout` wokół `<Outlet />` (bez zastępczej treści — pliki stron mają kilkanaście–kilkadziesiąt kB); przy przejściu między stronami router renderuje w transition, więc stara strona zostaje do czasu wczytania nowej. `/login` nie ma własnego `Suspense`: nie ma layoutu do zachowania, React czeka na stronę.
- **React i router w osobnym pliku** (`codeSplitting.groups` w `vite.config.ts`): zmieniają się tylko przy aktualizacji, więc przeglądarka trzyma je w pamięci podręcznej między wdrożeniami aplikacji. Wynik: `react` 319 kB, wspólne biblioteki (zod, i18next, TanStack Query, tailwind-merge) 213 kB — Rolldown nazywa ten plik od pierwszego modułu (`detect-language-….js`), start 41 kB, logowanie 51 kB, miks 14 kB + zakładki Radix 24 kB. Było: jeden plik 660 kB z ostrzeżeniem Vite.
- **Testy:** `test/render.tsx` wczytuje wszystkie `pageLoaders` razem z plikiem testu, bo inaczej czas transformacji modułów strony wpadał w limit pierwszego testu pliku. `findBy…`/`waitFor` mają 5 s (zamiast 3 s z D-165): pierwszy test pliku przy obciążonym komputerze potrzebował do 4 s. Api: `testTimeout` 15 s w testach jednostkowych (start aplikacji Nest w testach kontrolerów, ~7–9 s pod obciążeniem).
Alternatywy: tylko `chunkSizeWarningLimit` wyżej — wycisza ostrzeżenie, nic nie zmienia; jeden plik `vendor` ze wszystkimi bibliotekami — wciągnąłby do pliku startowego biblioteki stron ładowanych na żądanie (React Hook Form); `lazy` w trasach React Routera — pusta strona bez nagłówka do czasu wczytania kodu.

### D-167 Szerokość treści stron jak w projekcie (2026-12-12, poprawki po T5.6)
Decyzja: `<main>` i stopka mają `max-w-page` (token `--container-page: 79rem` = 1264 px) z marginesami 32 px, czyli 1200 px treści — tak jak `<main>` na każdym ekranie projektu (`max-width: 1200px` bez `box-sizing: border-box`, padding na zewnątrz). Nagłówek zostaje przy 1136 px treści, także jak w projekcie, więc na szerokim ekranie logo jest 32 px w prawo od lewej krawędzi treści — tak wyglądają zrzuty projektu. Przy 1136 px treści zdanie w karcie „Najczystszy dzień” łamało się na dwie linie.
Alternatywy: treść równo z nagłówkiem (stan z T5.1) — czytelna siatka, ale układy projektu (karta najczystszego dnia, kolumny) są policzone na 1200 px; poszerzenie także nagłówka — rozjazd z projektem w drugą stronę.

### D-168 Wdrożenie na Render + Vercel + Neon, Coolify odłożone (2026-12-12, T1.9a; zastępuje część D-131 o hostingu i seed z D-142)
Kontekst: przy tworzeniu projektu nie było wolnych maszyn na VPS (Oracle), więc plan zmienia się na Render (api z obrazu Docker) + Vercel (web) + Neon. Sesja to ciasteczko `SameSite=Lax` bez `Domain` (D-152), a `*.vercel.app` i `*.onrender.com` są na Public Suffix List, czyli to dwie różne witryny: przeglądarka nie dołączyłaby ciasteczka do `fetch` z Vercela do Rendera.
Decyzja:
- **Vercel przekazuje `/api/*` do Rendera** (`rewrites` w `apps/web/vercel.json`, przed fallbackiem SPA). Przeglądarka rozmawia tylko z adresem Vercela, ciasteczko należy do tej samej witryny co strona, a `VITE_API_URL` to produkcyjny adres frontendu. Adres Rendera (`https://ev-charging-api.onrender.com`) jest wpisany na stałe, bo Vercel nie pozwala na zmienne w `destination`. Dla `/api/*` nagłówek `x-vercel-enable-rewrite-caching: 0` (Vercel respektuje `Cache-Control` z upstreamu, a odpowiedzi api zależą od sesji); `/assets/*` z `immutable` na rok; każda inna ścieżka → `index.html`.
- **Vercel: instalacja i build jak w D-115** — Root Directory `apps/web`, pnpm 12.28.0 instalowany jawnie, `pnpm install --frozen-lockfile --filter @ev/web...`, `pnpm --filter @ev/web... build` (z `packages/shared`).
- **`render.yaml` (Blueprint):** `runtime: docker`, kontekst `.`, `apps/api/Dockerfile`, plan free, region frankfurt (obok Neona; nie da się go potem zmienić), `autoDeployTrigger: checksPass`, `buildFilter` na pliki api, `packages/shared` i workspace'u, `PORT=3000` i `NODE_ENV=production` jawnie, `DATABASE_URL` i `CORS_ORIGIN` jako `sync: false` (wpisywane w panelu przy tworzeniu).
- **Health check `/api/health/live`, a nie `/api/health`** (polecenie wymieniało `/api/health`): Render woła go co kilka sekund, a zapytanie do bazy przy każdym wywołaniu trzymałoby Neona obudzonego bez przerwy — ok. 0,25 CU × 730 h ≈ 180 CU-h przy darmowym limicie 100 CU-h. Zgodne z D-130; stan bazy dalej pokazuje `/api/health`.
- **Dockerfile bez zmian zachowania** (multi-stage, `pnpm deploy --prod`, migracje przy starcie — D-142). Darmowy Render nie ma `preDeployCommand`, więc start kontenera to jedyne miejsce na migracje.
- **Seed z własnego komputera:** `DATABASE_URL=… pnpm --filter @ev/api db:seed` (zmienna z powłoki ma pierwszeństwo przed `.env`), bo darmowy Render nie ma terminala w kontenerze.
- **`.dockerignore`** pomija też `apps/*/test`, `apps/*/e2e` i `docs`: nie są potrzebne w żadnym obrazie, a pliki OneDrive „tylko w chmurze” nie przerywają lokalnego builda.
- Pliki Coolify (`apps/web/Dockerfile`, `apps/web/nginx.conf`) zostają bez zmian, a ich instrukcja — w `docs/DEPLOYMENT-COOLIFY.md`.
Alternatywy: przeglądarka woła Rendera bezpośrednio z ciasteczkiem `SameSite=None; Secure` — ciasteczko z innej witryny blokują Safari i tryb incognito Chrome, a ochrona przed CSRF zależałaby już tylko od CORS; własna domena dla obu (`ev.x` i `api.ev.x`) — ta sama witryna bez proxy, ale wymaga kupionej domeny; api jako funkcje Vercela — inna architektura niż obraz Docker i wspólne z CLI moduły Nest.
Konsekwencje: darmowy Render usypia api po 15 min bez ruchu (pierwsze żądanie ok. minuty, proxy Vercela czeka do 120 s); opcjonalny monitor co 5 min na `/api/health/live` trzyma je obudzone (750 h w miesiącu wystarcza na jedną usługę). Podglądy Vercela nie działają z api (inna witryna i origin spoza `CORS_ORIGIN`). Vercel wdraża bez czekania na CI, a Render po nim, więc przez kilka minut nowy frontend rozmawia ze starym api. Inny adres usługi na Renderze wymaga zmiany `vercel.json`.
### D-169 Udział czystej energii w każdej półgodzinie dnia w `GET /api/energy/mix` (2026-12-12, T5.6a)
Kontekst: wykres „W ciągu dnia” z projektu `Main` (T5.6b) pokazuje udział czystej energii w każdym półgodzinnym slocie dnia, a odpowiedź miksu miała tylko średnie dni. Zadanie T5.6a zostawiło kształt do decyzji i przewidywało podział na api i web przy > 300 liniach.
Decyzja:
- Każdy dzień (`DayMix`) ma pole `slots: { from, cleanShare }[]` (schemat `HalfHourShareSchema` w shared). `from` to początek półgodziny (instant UTC, koniec zawsze 30 min później), `cleanShare` to suma pięciu czystych źródeł w tym slocie, zaokrąglona do 2 miejsc jak reszta odpowiedzi (D-30). Lista jest rosnąca i zawiera tylko sloty z danymi, więc ma `slotsAvailable` elementów; brakującej półgodziny nie ma na liście (bez `null`). Dzień bez danych ma `slots: []`. Pole jest wymagane.
- Liczy je `dailyMix` z tych samych slotów dnia co średnie, więc słupki i średnia zawsze opisują te same dane. Suma czystych źródeł jednego slotu to funkcja `slotCleanShare` (`generation-slot.ts`), której używa też `cleanShareSeries` z CLI — reguła R-DATA-3 dla slotu jest w jednym miejscu.
- Podział: T5.6a to api i shared (z dopasowaniem danych testowych CLI i web; fixture web dostał krzywe z projektu, zgodne z fixture'em api), T5.6b — wykres w web.
- CLI (`ev mix`) nie pokazuje półgodzin; tabela się nie zmienia.
Alternatywy: tablica `(number | null)[]` o długości `slotsExpected`, indeks = numer półgodziny od północy UK — mniej bajtów i bez liczenia pozycji w web, ale indeks zamiast czasu: w dniach zmiany czasu (46 i 50 slotów) godzina słupka wymaga tej samej wiedzy o strefie, a API wszędzie indziej podaje instanty; obiekty z `to` — zawsze `from` + 30 min, więc tylko dłuższa odpowiedź; osobny endpoint z półgodzinami — drugie zapytanie z ekranu miksu o te same dane; `cleanShareSeries` (horyzont okna, 48 h od teraz) — nie pokrywa przeszłych godzin dzisiaj ani końca pojutrza.
Konsekwencje: odpowiedź miksu rośnie z ok. 1 KB do ok. 8 KB (do 144 półgodzin). Web liczy pozycję słupka z `from` i granic dnia w `Europe/London` (warstwa prezentacji); brakujące półgodziny (kreskowanie) to te, których nie ma na liście. Te same dane mogą zasilić chip „Teraz X%” (T5.8a).

### D-170 Wykres „W ciągu dnia” w karcie dnia (2026-12-12, T5.6b)
Decyzja:
- **Wspólna skala trzech dni** (wybór użytkownika): wysokość i kolor słupka liczy `shareScale` z najniższego i najwyższego udziału wśród wszystkich półgodzin odpowiedzi. Ten sam udział wygląda tak samo w każdej zakładce, a słupki wykorzystują całą wysokość jak w projekcie (tam 44–82% na sztywno, czyli w przybliżeniu zakres jego danych). Najniższy słupek ma 10 ze 104 px, żeby był widoczny; skala bez rozpiętości (wszystkie półgodziny równe) rysuje pełne słupki. Kolor to `color-mix` między tokenami `--heat-lo` i `--heat-hi` (zmieniają się z trybem ciemnym, nie z motywem), najczystsza półgodzina ma kolor `ink`, a przy remisie wygrywa wcześniejsza (jak w D-15).
- **Pozycje z czasu UK:** czysta funkcja `intradayChart` (`features/energy/mix/intraday-bars.ts`) daje `slotsExpected` słupków. Miejsce półgodziny to `(from − północ UK) / 30 min`; północ dnia i godziny osi 00/06/12/18/24 liczy `TZDate` z `@date-fns/tz` (pakiet ze Stacku, dodany do web w tej samej wersji co w api). Dzięki temu w dniach zmiany czasu (46 i 50 półgodzin) etykieta „06:00” stoi przy prawdziwej 06:00, a nie w ćwierci osi.
- **„Teraz”** to zegar przeglądarki z hooka `useNow` (odświeżany co minutę; jedyne miejsce w web, które czyta zegar, jak `SystemClock` w api), nie `generatedAt`, bo dane mogą mieć do 10 min (albo więcej przy `stale`). Znacznik pokazuje się w dniu, w którego granicach jest bieżąca chwila, zamiast na sztywno w pierwszej zakładce, więc strona otwarta po północy go nie przekłamie. Testy strony ustawiają zegar na chwilę z projektu (`vi.useFakeTimers({ toFake: ['Date'] })`, timery user-event i MSW działają dalej).
- **„brak prognozy po 15:00”** (wybór użytkownika) tylko wtedy, gdy brakuje wyłącznie końca dnia; dziura w środku albo na początku dnia jest tylko kreskowana, bez napisu. Linia „30 z 48 slotów · niepełny dzień” z D-165 zostaje bez zmian.
- **Bez Recharts:** słupki to zwykłe elementy w `flex`, jak donut w D-165. Czytnik ekranu dostaje jeden obraz (`role="img"`) z opisem i najczystszą półgodziną; znacznik „teraz” i oś są ukryte przed czytnikiem. Animacja wejścia `animate-rise` (słupki rosną po kolei co 10 ms, jak w projekcie) wyłącza się razem z innymi przy `prefers-reduced-motion`. Dzień bez danych nie ma wykresu.
Alternatywy: stała skala 0–100% — prosta, ale słupki 45–80% prawie się nie różnią; osobna skala każdego dnia — zakładek nie da się porównać; „teraz” z `generatedAt` — nie wymaga zegara, ale stoi w miejscu i się spóźnia; etykiety osi rozłożone równo (`justify-between` jak w projekcie) — przesunięte w dniach zmiany czasu; Recharts `BarChart` — osie i podpowiedzi, których projekt nie ma, za to cięższy plik strony.

### D-171 Adres api na Renderze: `ev-charging-planne.onrender.com` (2026-12-12, poprawka wdrożenia; zmienia adres z D-168)
Kontekst: usługa api w tym projekcie działa pod `https://ev-charging-planne.onrender.com`, a adres `ev-charging-api.onrender.com` z D-168 należy do obcej usługi (zwraca jej własną stronę 404). Proxy Vercela wysyłało tam wszystkie zapytania `/api/*`, także logowanie z hasłem i ciasteczko sesji.
Decyzja: `destination` w `apps/web/vercel.json` i adresy w `docs/DEPLOYMENT.md` wskazują `ev-charging-planne.onrender.com`. `name` w `render.yaml` zostaje bez zmian: zmiana nazwy w Blueprincie mogłaby utworzyć na Renderze drugą usługę. `apps/web/.env.example` wraca do `http://localhost:3000` — opisuje lokalny `.env`, a wdrożenie bierze `VITE_API_URL` z panelu Vercela.
Konsekwencje: po każdej zmianie usługi na Renderze trzeba sprawdzić, czy `destination` w `vercel.json` to jej adres (krok 2.4 w `docs/DEPLOYMENT.md`).

### D-172 Porównanie dni: „Podsumowanie 3 dni” i tabela średnich (2026-12-12, T5.7)
Decyzja:
- **Dwie karty z projektu `Main` pod kartą dnia**, obok siebie (zawijane przy 520 + 440 px, na wąskim ekranie jedna pod drugą). „Podsumowanie 3 dni” to wykres porównawczy z zadania, a tabela „Średni udział źródeł (%)” podaje te same dane jako liczby (D-165 przypisało obie do T5.7).
- **Paski skumulowane bez Recharts**, jak donut (D-165) i wykres dnia (D-170): trzy paski to zwykłe elementy, bez osi i podpowiedzi, których projekt nie ma. Recharts zostaje w Stacku na razie nieużywany. Szerokości liczy `mixSegments` (udział paliwa w sumie paliw, czyste najpierw), z której korzysta teraz też `donutGradient`, więc pasek i pierścień zawsze się domykają.
- **Wiersz dnia to przycisk z `aria-pressed`** (jak w projekcie): pokazuje dzień w karcie wyżej i sam podąża za wyborem w karcie. Bez przewijania do karty, bo projekt go nie ma. Paski i legenda są ukryte przed czytnikiem ekranu; przycisk ma etykietę z nazwą dnia, datą i udziałem czystej energii, a pełne liczby podaje tabela.
- **Tabela:** wartości z jednym miejscem po przecinku (D-30), bez znaku % (jest w tytule). Paliwo, którego api nie podało, to 0,0, a dzień bez danych ma „—”. Kolumna najczystszego dnia (`cleanestDate`, a nie wybranego) ma tło `cta-tint` jak w projekcie i dopisek „(najczystszy dzień)” dla czytnika ekranu. Tabela ma nazwę z tytułu karty i przewija się w swojej karcie, gdy brakuje miejsca.
- **Gwiazdka i przypis** dla dnia z częścią danych (0 < sloty < oczekiwane). Przypis podaje godzinę końca prognozy z `forecastEnd` — tej samej funkcji co napis na wykresie dnia (D-170), teraz eksportowanej z `intraday-bars.ts`. Przy dziurach w środku dnia podaje tylko liczbę półgodzin. Zdanie zaczyna się nazwą dnia („Pojutrze: prognoza sięga tylko do 15:00…”) zamiast „Prognoza na pojutrze…” z projektu, żeby jeden tekst pasował do każdego dnia w obu językach.
Alternatywy: Recharts `BarChart` (poziome słupki skumulowane) — cięższy plik strony, a wiersze nie byłyby przyciskami; wyróżnienie kolumny wybranego dnia — projekt wyróżnia najczystszy; osobne „na dziś / na jutro / na pojutrze” w przypisie — trzy odmiany w każdym języku dla jednego zdania.

### D-173 Ekran okna ładowania (2026-12-12, T5.8)
Decyzja:
- **Układ według projektu `Okno`:** nagłówek strony, karta „Ile godzin ładowania?” (sześć przycisków „1 h”–„6 h” z `aria-pressed` w grupie nazwanej tytułem karty, notka o oknie przez północ) i ciemna karta wyniku: „Najczystsze okno · 3 h” (czas trwania), start i koniec (godzina i dzień), udział czystej energii. Elementy spoza zadania czekają na swoje zadania: porównanie z „ładowaniem od razu” i „+X pp” na T5.8a (to samo źródło „teraz”, którego api nie podaje), przyciski rezerwacji na T5.10, wykres 48 h na T7.2. Projekt podaje w nagłówku zakres prognozy („od śr 9.12, 14:00 do pt 11.12, 13:30”), ale api go nie zwraca, a zegar przeglądarki nie musi zgadzać się z serwerem — nagłówek mówi „najbliższe 48 godzin” i godzinę pobrania danych, jak ekran miksu.
- **Liczba godzin w adresie** (`/window?hours=4`, sprawdzana `BestWindowQuerySchema` z shared; brak lub zła wartość → 3 jak w projekcie). Link i odświeżenie pokazują to samo okno, a wybór zastępuje wpis w historii (`replace`), więc „wstecz” wychodzi ze strony. Zapytanie ma klucz z liczbą godzin i `keepPreviousData`: poprzednie okno zostaje przygaszone (`aria-busy`) do czasu odpowiedzi, zamiast pustej karty.
- **Czas odwiedzającego, a czas UK obok, gdy zegary się różnią** (D-32): godziny i dni w strefie urządzenia; gdy `differsFromUk` (porównanie wskazań zegarów, nie nazw stref — Lizbona czy UTC zimą to czas UK) jest prawdą dla startu albo końca, każdy koniec dostaje linię „czw., 10.12, 03:00 czasu UK”, a etykieta karty zmienia się z „czas UK (GMT)” na „Twój czas (CET)”. Nazwy stref po angielsku (`zoneName`, jak w rozkładach UK).
- **Stany (brak w projekcie, w jego stylu):** ładowanie — pulsujący kształt karty; `INSUFFICIENT_DATA` — karta „Prognoza nie wystarcza na 6 h ładowania” obok aktywnego wyboru godzin (krótsze okno może się zmieścić); awaria Carbon Intensity API i inne błędy — ta sama karta z „Spróbuj ponownie” co na ekranie miksu; `stale` — ta sama notka; brak połączenia — baner (D-163). Notka i karta błędu przeszły z ekranu miksu do `features/energy/forecast-states.tsx` (klucze `energy.stale`, `energy.error.*`).
- **`INSUFFICIENT_DATA` bez ponowień** (`shouldRetry`): to 503, ale odpowiedź się nie zmieni przy kolejnej próbie, a trzy ponowienia opóźniłyby komunikat o ok. 7 s. `UPSTREAM_UNAVAILABLE` dalej jest ponawiane.
- Testy ustawiają strefę urządzenia przez `vi.stubEnv('TZ', …)` i po każdym teście przywracają poprzednią (usunięcie `TZ` w Node jej nie przywraca). Domyślny handler MSW odpowiada na `best-window` oknami z wyroczni T2.7 (`test/best-window.ts`), bo testy nagłówka i języka chodzą po `/window`.
Alternatywy: liczba godzin tylko w stanie komponentu — odświeżenie wraca do 3 h i nie da się podać linku; zawsze czas UK jak w projekcie — niezgodne z D-32; czas lokalny bez UK — kierowca spoza UK nie porówna z rozkładem sieci; zakres prognozy w nagłówku liczony z zegara przeglądarki — może rozjechać się z horyzontem liczonym przez serwer.

### D-174 Chipy z danymi na panelu logowania (2026-12-12, T5.8a)
Decyzja:
- **„Teraz X% czystej energii”** to udział czystej energii w półgodzinie miksu, w której jest bieżąca chwila (`halfHourAt`, początek półgodziny włącznie, koniec już w następnej). Api nie ma osobnego „teraz”, a półgodziny trzech dni z D-169 je pokrywają, więc nie trzeba nowego endpointu ani drugiego źródła. Bieżąca chwila to zegar przeglądarki (`useNow`, co minutę), jak znacznik „teraz” na wykresie dnia (D-170). Kropka pulsuje tokenem `animate-glow` z T5.4a.
- **„Najczystsze okno: czw. 03:00–06:00”** to okno 3 h (`DEFAULT_HOURS`, domyślne w projekcie i na ekranie okna), z tym samym zapytaniem i kluczem co `/window`, więc przejście na ekran okna nie pyta api drugi raz. Godziny w czasie odwiedzającego, a gdy jego zegar różni się od UK — czas UK w nawiasie (D-32, krótsza forma niż na ekranie okna).
- **Brak danych albo błąd api → chip znika** (oba — cała lista). To dodatek do panelu o aplikacji: komunikat o awarii Carbon Intensity API nie pomógłby w logowaniu, a brak połączenia i tak pokazuje baner (D-163).
- Chipy to komponent ekranu logowania (`features/account/login/live-figures.tsx`, teksty w `login.live`), który korzysta z hooków i czystych funkcji z `features/energy`. Testy ustawiają strefę urządzenia wspólnym helperem `test/time-zone.ts` (wcześniej tylko w testach okna).
Alternatywy: „teraz” z `generatedAt` zamiast zegara — dane mogą mieć do 10 min, a po półgodzinie chip pokazywałby poprzedni slot; średnia dnia jako „teraz” — inna liczba niż obiecuje napis; nowy endpoint `/intensity` (jak w T7.4) — drugie zapytanie do Carbon Intensity API dla jednej liczby, którą już mamy.

### D-175 Formularz nowej rezerwacji (2026-12-12, T5.9)
Decyzja:
- **Układ według projektu `Rezerwacja`, bez elementów innych zadań** (lista w „Zauważone po drodze”): karta formularza z grupami „Ładowarka”, „Dzień”, „Czas trwania”, polem „Godzina rozpoczęcia”, podsumowaniem i przyciskiem „Zarezerwuj”. Ładowarki to karty z polem wyboru („Bristol · Temple Meads”, „BRS-01 · 22 kW”) w kolejności api (D-132): najpierw trzy, przycisk „Pokaż wszystkie (5)” z `aria-expanded`; wybrana spoza trzech zostaje widoczna po zwinięciu („Pokazujemy 3 i wybraną z 5 ładowarek”). Dzień wybiera własny kalendarz miesiąca z projektu (siatka od poniedziałku jako czysta funkcja `monthGrid`), bez biblioteki: kalendarz shadcn wymaga `react-day-picker` spoza Stacku.
- **Dzień i godzina w czasie UK** (etykieta „Godzina rozpoczęcia (czas UK)”), jak w CLI (D-141) i w kalendarzu zajętości z projektu: ładowarki stoją w UK, więc kierowca umawia się według ich zegara. Gdy zegar odwiedzającego pokazuje co innego, podsumowanie dodaje linię „Twój czas (CET): czw., 10.12, 04:00–07:00” (D-32). Godziny dnia to czysta funkcja `startSlots`: półgodziny od północy do północy UK (46 albo 50 w dni zmiany czasu; powtórzona godzina w październiku z nazwą strefy, „01:00 BST” i „01:00 GMT”), wartością opcji jest instant UTC, więc dwuznaczności nie ma. Przeszłe i dalsze niż 30 × 24 h godziny są wyszarzone, a kalendarz pozwala wybrać tylko dni od dnia najbliższej półgodziny do dnia ostatniego dozwolonego startu (`bookableDays`) — to tylko wygoda, reguły sprawdza api (D-21, D-133). Zmiana dnia zachowuje wybraną godzinę, jeśli da się wtedy zacząć.
- **Walidacja:** React Hook Form + `zodResolver` ze schematem `CreateReservationRequestSchema` z shared, rozszerzonym o `hours: ChargingHoursSchema` (api przyjmuje dowolną liczbę i odpowiada 422, D-125) i pole pomocnicze `date`. Komunikaty po polu z tłumaczeń (jak D-164). „Zarezerwuj” ma `aria-disabled`, dopóki czegoś brakuje — kliknięcie pokazuje błędy pól i przenosi fokus do pierwszego; podsumowanie nad przyciskiem (`aria-live`) mówi „Wybierz jeszcze: ładowarkę, dzień, czas trwania, godzinę”.
- **Odmowy api po `code`** (`reservationProblem`, D-31): `SLOT_TAKEN` — „Ten termin jest już zajęty” i przedział z `details.conflict` (D-135) w czasie UK: „BRS-01 ma już rezerwację czw., 10.12, 04:00–06:00 czasu UK…”, bez `details` zdanie ogólne; `RESERVATION_IN_PAST`, `RESERVATION_TOO_FAR`, reszta 422/400 jako jeden komunikat o regułach terminu; `NOT_FOUND` — ładowarki już nie ma: lista ładowarek pobiera się od nowa, a wybór się czyści; brak połączenia mówi formularz sam (D-163); inne — ogólny. Komunikat (`role="alert"`) znika przy następnej zmianie formularza. `UNAUTHENTICATED` obsługuje strażnik sesji (D-164).
- **Sukces:** toast `sonner` „Zarezerwowano · BRS-01 · czw., 10.12, 03:00–06:00 czasu UK” z przyciskiem „Moje rezerwacje”; formularz zostaje z tą samą ładowarką i dniem, a godzina się czyści (ten sam termin drugi raz dałby 409). `Toaster` jest w layoucie aplikacji, a jego kolory to zmienne sonnera wskazujące na tokeny motywu — bez komponentu shadcn, który wymaga `next-themes` spoza Stacku. jsdom nie ma `setPointerCapture`, którego sonner używa przy kliknięciu w toast, więc `test/setup.ts` dodaje pustą wersję.
- Domyślny handler MSW odpowiada na `GET /api/chargers` przykładowymi ładowarkami z seeda (`test/chargers.ts`), bo logowanie prowadzi na ten ekran (D-164).
Alternatywy: dzień i godzina w czasie odwiedzającego — kierowca z Polski umawiałby się na godzinę, której nie ma na zegarze ładowarki, a dni kalendarza nie zgadzałyby się z dniami UK; `<input type="date">` — wygląd zależny od przeglądarki, niezgodny z projektem; `disabled` na przycisku do czasu kompletu — przycisk nie dostaje fokusu i nie powie, czego brakuje; przekierowanie do „Moich rezerwacji” po sukcesie — ekran to jeszcze zaślepka (T5.12), a toast z przyciskiem daje wybór.

### D-176 Formularz rezerwacji wypełniany z adresu (2026-12-12, T5.10)
Decyzja:
- **Parametry `?start=<instant UTC>&hours=<1–6>`** (`reservationPath` w `features/reservations/reservation-link.ts`). Instant znaczy ten sam termin w każdej strefie, więc link z okna działa tak samo u kierowcy w UK i w Polsce, a formularz sam zamienia go na dzień i godzinę UK (D-175). Ładowarki w adresie nie ma: okno jej nie zna, a parametr bez użytkownika byłby funkcją na zapas (T5.11 wybiera termin na tej samej stronie, bez adresu).
- **Przyciski w karcie okna według projektu:** „Zarezerwuj to okno →” (CTA) prowadzi do formularza z początkiem i długością okna, „Wybierz inny termin” (obrys na ciemnej karcie) — z samą długością, bo kierowca wybrał ją na tym ekranie, a dzień i godzinę chce wybrać sam. Gość trafia najpierw do logowania i wraca z tymi samymi parametrami (`?next=`, D-164).
- **Czytanie adresu** (`prefillFrom`, czysta funkcja): każdy parametr sprawdzany osobno schematami z shared (`InstantSchema`, `ChargingHoursSchema` z koercją), więc zły jeden nie unieważnia drugiego. Formularz bierze wartości raz, przy otwarciu (wartości startowe React Hook Form) — późniejsza zmiana pól nie zmienia adresu. Początek musi być jedną z półgodzin dnia UK, w które da się jeszcze zacząć; jeśli minął, wypada ponad 30 dni naprzód albo nie leży na pół godzinie, zostaje dzień (gdy da się go wybrać) i długość, a nad formularzem notka (`role="status"`) „Termin z linku jest już niedostępny…”, znikająca po wyborze godziny. Typy formularza pochodzą ze schematu (`z.input`/`z.output`), nie z wartości startowych, bo link może nie mieć godzin.
Alternatywy: data i godzina UK w adresie (`?date=2026-12-10&time=03:00`) — dwuznaczne przy zmianie czasu i zależne od strefy; zapis każdej zmiany formularza w adresie — nie wymagany, a przy powrocie po udanej rezerwacji podsuwałby zajęty termin; cicha zmiana nieaktualnego terminu na najbliższy wolny — kierowca mógłby zarezerwować coś, czego nie wybrał.

### D-177 Kalendarz zajętości ładowarki (2026-12-12, T5.11)
Decyzja:
- **Tydzień obok formularza rezerwacji, nie osobny ekran** (D-41, projekt `Rezerwacja`): siatka 7 dni × 24 godziny czasu UK (jak dzień i godzina w formularzu, D-175), tydzień od poniedziałku. Dane z `GET /api/chargers/:id/bookings?from&to` (D-135) dla widocznego tygodnia — od północy UK w poniedziałek do północy następnego poniedziałku — klucz zapytania `['chargers', id, 'bookings', from]`; bez wybranej ładowarki siatka jest przykryta prośbą „Wybierz ładowarkę w formularzu…”. Na wąskim ekranie tydzień przewija się w poziomie we własnym pudełku (karta „Wolne godziny” z projektu na telefon — „Zauważone po drodze”).
- **Pozycjonowanie jako czysta funkcja** `calendarWeek(monday, bookings, selected, now)` w `week-calendar.ts`: rezerwacja przecinająca północ dzieli się na dwa bloki, wystająca poza tydzień jest przycinana (api zwraca przedziały w całości); `top` i `height` to ułamki doby liczone w pełnych minutach zegara UK, więc w dni zmiany czasu blok stoi przy godzinie z zegara, a godzina, której w marcu nie ma, nie ma klikalnego pola. Bloki: „Twoja” (`mine`), „Zajęte”, „Wybrany” (termin z formularza, przerywana ramka) — a gdy wybrany nachodzi na rezerwację, „Wybrany (zajęty)” w kolorach błędu. Przeszłość i dni dalej niż ostatni dozwolony start są zakreskowane.
- **Kliknięcie wolnego pola** wypełnia dzień i godzinę formularza pełną godziną z siatki (czas trwania zostaje), a kalendarz miesiąca przeskakuje na ten miesiąc. Pole jest wolne, gdy jego początek mieści się w oknie rezerwacji (`startSlots`, D-175) i nie leży w rezerwacji. Pola mają `aria-label` („czwartek, 10 grudnia, 14:00”), ale `tabIndex={-1}`: klawiaturą wybiera się termin w formularzu, a siatka 168 przycisków w kolejności Tab tylko by przeszkadzała. Zmiana dnia w formularzu przenosi kalendarz na jego tydzień; strzałki tygodni kończą się na bieżącym tygodniu i tygodniu ostatniego dozwolonego dnia, „Dziś” wraca do bieżącego.
- **Odświeżenie po rezerwacji:** udane `POST /api/reservations` unieważnia zajętość tej ładowarki (wszystkie tygodnie), więc nowy blok „Twoja” pojawia się od razu.
- **Wydajność:** siatka liczy się w `useMemo`, komponent jest w `memo`, a formatery `Intl.DateTimeFormat` ze strefą są pamiętane w `format.ts` (kalendarz woła je kilkadziesiąt razy na render; bez tego testy formularza przekraczały limity czasu). Formaterów bez strefy nie pamiętamy, bo zapamiętałyby strefę urządzenia z chwili utworzenia.
Alternatywy: FullCalendar — widoki zasobów płatne, spoza Stacku (D-41); siatka co 30 minut — dwa razy więcej pól przy tym samym kliknięciu, a pół godziny i tak da się wybrać w formularzu; kalendarz w czasie odwiedzającego — inne dni i godziny niż w formularzu i na zegarze ładowarki.
