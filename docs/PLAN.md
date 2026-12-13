# Plan pracy

Zasady: **1 zadanie = 1 commit.** Claude Code bierze jedno zadanie naraz (`/next` albo `/next T2.4`), pokazuje plan, po akceptacji implementuje, odhacza `[x]` i proponuje commit. Zadania `[ręczne]` robisz Ty.
Przy każdym zadaniu: **R-…** = wymagania z `REQUIREMENTS.md`, **D-…** = decyzje z `DECISIONS.md`.

---

## Etap 0 — Repozytorium

- [x] **T0.1** `[ręczne]` Utwórz puste repo na GitHubie, sklonuj, skopiuj do niego pliki z tego zestawu, zrób pierwszy commit.
  Commit: `chore(repo): add project docs and claude code setup`

- [x] **T0.2** Podstawy repo: `.gitignore` (node, dist, .env, coverage, playwright), `.editorconfig`, `.nvmrc` z aktualnym Node LTS, krótki `README.md` (nazwa + „w budowie” + link do `docs/`).
  Commit: `chore(repo): add base repository config`

- [x] **T0.3** pnpm workspace: root `package.json` (`private`, `packageManager`, `engines`), `pnpm-workspace.yaml` (`apps/*`, `packages/*`), skrypty root delegujące do pakietów (`dev`, `build`, `lint`, `typecheck`, `test`, `test:int`). (R-TECH-4, D-01)
  Commit: `chore(repo): set up pnpm workspace`

- [x] **T0.4** Wspólna konfiguracja: `tsconfig.base.json` (strict), ESLint flat config z typescript-eslint, Prettier, skrypty `lint` i `format`.
  Commit: `chore(repo): add typescript, eslint and prettier config`

## Etap 1 — Szkielet wdrożony end-to-end

- [x] **T1.1** `packages/shared`: pakiet budowany tsupem do ESM + CJS + d.ts, eksport `HealthResponseSchema` (Zod) jako pierwszy kontrakt. (D-04)
  Gotowe gdy: `pnpm --filter shared build` tworzy oba formaty.
  Commit: `build(shared): set up shared package with dual esm/cjs build`

- [x] **T1.2** `apps/api`: ręczny scaffold NestJS 11 (bez `nest new`, żeby nie tworzył własnego gita), konfiguracja env walidowana Zodem (`PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `NODE_ENV`), globalny prefiks `/api`, CORS, `.env.example`. (R-TECH-2, D-02)
  Commit: `feat(api): scaffold nestjs application with validated config`

- [x] **T1.3** Vitest w api (`unplugin-swc`), pierwszy test: walidacja konfiguracji odrzuca brak `DATABASE_URL`.
  Commit: `test(api): set up vitest with swc`

- [x] **T1.4** `docker-compose.yml` z Postgresem 17 (`db`), `DatabaseModule` z Drizzle + `pg` Pool, `drizzle.config.ts`, skrypty `db:generate`, `db:migrate`.
  Commit: `feat(db): add database module and local postgres`

- [x] **T1.5** `GET /api/health` → `{ status, db: 'ok' | 'error', version }` (sprawdza `select 1`), odpowiedź zgodna ze schematem z shared; `GET /api/health/live` → `{ status: 'ok' }` bez zapytania do bazy (healthcheck i monitoring, D-50). Testy z zamockowaną bazą.
  Commit: `feat(api): add health endpoints`

- [x] **T1.6** `apps/web`: Vite + React + TS + Tailwind 4, `VITE_API_URL`, strona pokazuje „API: ok / DB: ok” z `/api/health`. (R-TECH-1)
  Commit: `feat(web): scaffold react app with api health status`

- [x] **T1.7** Vitest + Testing Library + MSW w web; test komponentu statusu (ok / błąd).
  Commit: `test(web): set up vitest, testing library and msw`

- [x] **T1.8** GitHub Actions: pnpm z cache, `lint`, `typecheck`, `test`, `build` dla wszystkich pakietów (na push i PR).
  Commit: `ci: add github actions workflow`

- [x] **T1.9** Konfiguracja wdrożenia: `apps/api/Dockerfile` (multi-stage, `pnpm deploy --filter api`, użytkownik bez roota, `HEALTHCHECK` na `/api/health/live`), `apps/web/Dockerfile` (build Vite z `ARG VITE_API_URL`, nginx z fallbackiem SPA na `index.html`), `.dockerignore`, `docs/DEPLOYMENT.md` krok po kroku (serwer, Coolify, domeny, zmienne env z podziałem build/runtime, monitoring, aktualizacje). Kontekst budowania obu obrazów: katalog główny repo. (D-50)
  Gotowe gdy: oba obrazy budują się lokalnie, a uruchomiony kontener api odpowiada na `/api/health/live`.
  Commit: `chore(repo): add deployment configuration`
  Wariant z Coolify odłożony (D-168); instrukcja w `docs/DEPLOYMENT-COOLIFY.md`.

- [x] **T1.9a** Zmiana planu wdrożenia na Render (api z obrazu Docker) + Vercel (web) + Neon: `render.yaml` (Blueprint, health check `/api/health/live`, auto-deploy po zielonym CI), `apps/web/vercel.json` (proxy `/api/*` do Rendera, fallback SPA na `index.html`), `.dockerignore` bez testów i dokumentacji, nowy `docs/DEPLOYMENT.md` krok po kroku (Neon, Render, Vercel, zmienne env). Pliki Coolify bez zmian. (D-50, D-168)
  Gotowe gdy: obraz api buduje się lokalnie, a uruchomiony kontener wykonuje migracje i odpowiada na `/api/health/live` i `/api/health` (`"db": "ok"`).
  Commit: `chore(repo): add deployment configuration`

- [ ] **T1.10** `[ręczne]` Wdrożenie według `docs/DEPLOYMENT.md`: (R-DEPLOY-1, R-TECH-3)
  1. Neon: projekt we Frankfurcie, Postgres 17, połączenie bez poolingu, `DATABASE_URL` z `sslmode=require`.
  2. Render: Blueprint z `render.yaml`, w panelu `DATABASE_URL` i `CORS_ORIGIN` (adres frontendu na Vercelu); adres usługi zgodny z `rewrites` w `apps/web/vercel.json`.
  3. Vercel: projekt z repo, Root Directory `apps/web`, Node 26.x, `VITE_API_URL` = adres frontendu na Vercelu.
  4. Seed z własnego komputera na bazie Neon (`DATABASE_URL=… pnpm --filter @ev/api db:seed`).
  5. Opcjonalnie UptimeRobot albo Better Stack co 5 min na `/api/health/live` Rendera (api nie zasypia, Neon tak).
  ✅ **Checkpoint:** link do wdrożonego FE pokazuje miks energii na trzy dni, „Wejdź na konto demo” loguje i sesja przetrwa odświeżenie strony, a `/api/health` zwraca `"db": "ok"`.

## Etap 2 — Domena energii + CLI

- [x] **T2.1** shared: `FUELS`, `CLEAN_FUELS`, schematy `DayMix`, `EnergyMixResponse`, `BestWindowQuery` (`hours` całkowite 1–6, z koercją ze stringa), `BestWindowResponse`, enum `ErrorCode` i schemat `ErrorResponse`. (R-DATA-3, D-30, D-31)
  Commit: `feat(shared): add energy schemas and error codes`

- [x] **T2.2** api/common: interfejs `Clock` + `SystemClock` + `FixedClock` (do testów), klasa `DomainError` z `code`, globalny filtr wyjątków (mapowanie `code` → HTTP, Zod → `400 VALIDATION_ERROR`, nieznane → `500 INTERNAL_ERROR` bez wycieku stack trace). Testy filtra. (D-31)
  Commit: `feat(api): add clock, domain errors and exception filter`

- [x] **T2.3** Przenieś fixture do `apps/api/test/fixtures/`. `CarbonIntensityClient`: `GET /generation/{from}/{to}`, walidacja surowej odpowiedzi Zodem, timeout 8 s, jedno ponowienie przy błędzie sieci/5xx, `UpstreamUnavailableError`. Testy z MSW (sukces, 500 → retry, timeout, zły kształt). (R-DATA-1, D-16)
  Commit: `feat(api): add carbon intensity api client`

- [x] **T2.4** `domain/normalize-slots.ts` (czysta funkcja, D-11) + testy.
  Wyrocznia dla fixture i zakresu `[2026-12-09T00:00Z, 2026-12-12T00:00Z)`: wejście 127 slotów → **126**; pierwszy `from` = `2026-12-09T00:00Z`; ostatni `to` = `2026-12-11T15:00Z`; brak dziur. Plus testy syntetyczne: duplikaty, zła kolejność.
  Commit: `feat(api): normalize generation slots`

- [x] **T2.5** `domain/uk-day-ranges.ts`: dla `now` → 3 dni (`date`, `start`, `end` w UTC, `slotsExpected`). (D-10)
  Wyrocznia: `now = 2026-12-09T13:40Z` → dni 2026-12-09/10/11, start pierwszego `2026-12-09T00:00Z`, po 48 slotów · dzień **2026-10-25 → 50** slotów (start `2026-10-24T23:00Z`) · dzień **2027-03-28 → 46** slotów · `now = 2026-07-01T23:30Z` → „dziś” = **2026-07-02** (start `2026-07-01T23:00Z`).
  Commit: `feat(api): compute uk day ranges with dst handling`

- [x] **T2.6** `domain/daily-mix.ts`: średnie paliw per dzień, `cleanShare`, kompletność, `cleanestDate`. (R-BE-1, D-12, D-13)
  Wyrocznia (fixture, `now = 2026-12-09T13:40Z`, porównuj `toBeCloseTo(x, 1)`):
  | dzień | sloty | cleanShare | wind | gas |
  |---|---|---|---|---|
  | 2026-12-09 | 48/48 | 59.39 | 40.35 | 38.18 |
  | 2026-12-10 | 48/48 | 66.70 | 50.71 | 30.03 |
  | 2026-12-11 | 30/48 (niepełny) | 56.29 | 36.16 | 40.51 |
  `cleanestDate` = **2026-12-10**. Plus testy syntetyczne: dzień bez danych → `cleanShare: null`, remis → wcześniejszy dzień.
  Commit: `feat(api): calculate daily energy mix`

- [x] **T2.7** `domain/best-window.ts`: przesuwane okno po ciągłych slotach, sumy w dziesiątych częściach procenta, remis → najwcześniejsze, `null` gdy brak okna. (R-BE-2, R-DATA-2, D-14, D-15)
  Wyrocznia (fixture, `now = 2026-12-09T13:40Z`, horyzont `now + 48 h`; pierwszy kandydat to slot `14:00Z`):
  | h | start | end | cleanShare |
  |---|---|---|---|
  | 1 | 2026-12-10T04:00Z | 05:00Z | 80.70 |
  | 2 | 2026-12-10T03:30Z | 05:30Z | 79.78 |
  | 3 | 2026-12-10T03:00Z | 06:00Z | 79.17 |
  | 4 | 2026-12-10T02:30Z | 06:30Z | 77.93 |
  | 5 | 2026-12-10T02:00Z | 07:00Z | 76.82 |
  | 6 | 2026-12-10T01:30Z | 07:30Z | 75.86 |
  Plus testy syntetyczne: okno przez północ, dziura w danych przerywa okno, slot trwający w chwili `now` jest pominięty, okno nie wychodzi poza `now + 48 h`, za mało danych → `null`, wszystkie równe → najwcześniejsze.
  Commit: `feat(api): find cleanest charging window`

- [x] **T2.8** `EnergyService`: składa klienta, normalizację i funkcje domenowe; cache 10 min, `stale` przy awarii API, `generatedAt`, `INSUFFICIENT_DATA` gdy brak okna. Testy z fałszywym klientem i `FixedClock`. (D-16, D-17)
  Commit: `feat(api): add energy service with caching`

- [x] **T2.9** `EnergyController`: `GET /api/energy/mix`, `GET /api/energy/best-window` (DTO przez `createZodDto`). Testy e2e supertestem z fałszywym klientem: 200, `hours=0` / `7` / `abc` → 400, awaria → 503. (D-30)
  Commit: `feat(api): expose energy endpoints`

- [x] **T2.10** Swagger pod `/api/docs` (nestjs-zod + `@nestjs/swagger`) dla endpointów energii i health.
  Commit: `docs(api): add openapi documentation`

- [x] **T2.11** CLI: `cli.ts` z `nest-commander`, skrypt root `pnpm ev`, komenda `ev mix` (tabela `cli-table3`, kolory `picocolors`, oznaczenie najczystszego dnia i niepełnych danych), flaga `--json`, mapowanie błędów na kody wyjścia (D-31). (D-05)
  Commit: `feat(cli): add mix command`

- [x] **T2.12** `ev window --hours <1-6>`: wynik + sparkline udziału czystej energii (`▁▂▃▄▅▆▇█`), `--json`. Testy obu komend przez `nest-commander-testing` (wyjście, kody wyjścia).
  Commit: `feat(cli): add window command`

## Etap 3 — Rezerwacje

- [x] **T3.1** shared: schematy `Charger`, `CreateReservationRequest` (`chargerId`, `start`, `hours`), `Reservation`, `Booking` (`start`, `end`, `mine`); nowe kody błędów rezerwacji. (D-21, D-25, D-31)
  Commit: `feat(shared): add charger and reservation schemas`

- [x] **T3.2** Tabela `chargers` (`id` uuid, `code` unikalny, `name`, `city`, `address`, `lat`, `lng`, `power_kw`) + migracja.
  Commit: `feat(db): add chargers table`

- [x] **T3.3** Tabela `reservations` (`id`, `charger_id` FK, `client_id`, `start_at`, `end_at` timestamptz, `status`, `created_at`, `cancelled_at`) + migracja z ręcznym SQL: `CREATE EXTENSION btree_gist`, `CHECK (end_at > start_at)`, `EXCLUDE` z D-22, indeks po `client_id`. (R-BE-6, R-BE-7, D-22)
  Commit: `feat(db): add reservations table with overlap constraint`

- [x] **T3.4** Seed idempotentny (`pnpm --filter api db:seed`): 4–5 ładowarek w różnych miastach UK z prawdziwymi współrzędnymi. (R-BE-3, D-51)
  Commit: `feat(db): seed sample chargers`

- [x] **T3.5** Testy integracyjne bazy (`pnpm test:int`, Testcontainers): helper startujący Postgresa i migracje; ograniczenie blokuje nakładanie na tej samej ładowarce, przepuszcza stykające się terminy, przepuszcza ten sam czas na różnych ładowarkach, ignoruje anulowane.
  Commit: `test(db): verify reservation overlap constraint on real postgres`

- [x] **T3.6** `ChargersModule`: repozytorium, serwis, `GET /api/chargers`, `GET /api/chargers/:id` (404 `NOT_FOUND`). Testy e2e.
  Commit: `feat(api): expose chargers endpoints`

- [x] **T3.7** `reservations/domain/validate-reservation.ts` (czysta funkcja): przeszłość, wyrównanie do 30 min, `hours` 1–6, limit 30 dni. Testy brzegowe (start == now, start = now − 1 min, 10:15, hours 0/7/1.5, dokładnie 30 dni). (R-BE-5, D-21)
  Commit: `feat(api): validate reservation rules`

- [x] **T3.8** Dekorator/guard `X-Client-Id` (UUID v4, brak → `400 MISSING_CLIENT_ID`). Testy. (D-24)
  Commit: `feat(api): identify clients by x-client-id header`

- [x] **T3.9** `ReservationsService.create` + `POST /api/reservations`: walidacja, zapis, `23P01` → `409 SLOT_TAKEN` z kolidującym przedziałem w `details`, nieistniejąca ładowarka → 404. Testy integracyjne, w tym **dwa równoległe żądania na ten sam termin → dokładnie jedno 201, drugie 409**. (R-BE-4, D-22)
  Commit: `feat(api): create reservations`

- [x] **T3.10** `GET /api/reservations` — moje rezerwacje (nadchodzące i przeszłe, z danymi ładowarki), posortowane. Testy: cudze nie są widoczne.
  Commit: `feat(api): list client reservations`

- [x] **T3.11** `DELETE /api/reservations/:id` — miękkie anulowanie według D-23. Testy: własna przed startem → 204, cudza → 404, rozpoczęta → 409, po anulowaniu termin znów wolny.
  Commit: `feat(api): cancel reservations`

- [x] **T3.12** `GET /api/chargers/:id/bookings?from=&to=` — zajęte przedziały z flagą `mine`, bez danych innych klientów. Testy. (R-FE-5, D-25)
  Commit: `feat(api): expose charger bookings`

- [x] **T3.13** Swagger dla ładowarek i rezerwacji (nagłówek `X-Client-Id`, przykłady błędów).
  Commit: `docs(api): document reservation endpoints`

- [x] **T3.14** CLI: `ev chargers`, `ev reservations`; identyfikator klienta generowany przy pierwszym użyciu i zapisywany w `~/.config/ev-cli/config.json`. (D-24)
  Commit: `feat(cli): add chargers and reservations commands`

- [x] **T3.15** CLI: `ev reserve --charger <code> --start "<YYYY-MM-DD HH:mm>" --hours <n>` (czas UK; bez flag → interaktywny kreator) i `ev cancel <id>`. Testy: konflikt → kod wyjścia 2 i czytelny komunikat.
  Commit: `feat(cli): add reserve and cancel commands`

- [x] **T3.16** Migracje przy starcie kontenera api (skrypt `migrate` z Drizzle uruchamiany przed `main`; przy jednej instancji wystarcza). Tylko migracje wstecznie zgodne (dodawanie, nie zmiana nazw), bo przy wdrożeniu stary i nowy kontener chwilę działają razem. W `docs/DEPLOYMENT.md` instrukcja jednorazowego seeda produkcyjnego przez terminal kontenera w Coolify. (D-51)
  Commit: `chore(api): run migrations on container start`

### Konta (D-143–D-147)

- [x] **T3.17** shared: schematy kont (`RegisterRequest`, `LoginRequest`, `Me`, `UpdateMeRequest` z motywem i trybem), nowe `ErrorCode` (`UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `FORBIDDEN`, `EMAIL_TAKEN`) zmapowane na HTTP i kody wyjścia CLI. Testy schematów. (D-143, D-147)
  Commit: `feat(shared): add account schemas`

- [x] **T3.18** db: tabele `users` (e-mail unikalny bez względu na wielkość liter, imię, nazwisko, telefon, `role`, `theme`, `color_mode`, `password_hash`) i `sessions` (skrót tokenu, `expires_at`); haszowanie hasła `crypto.scrypt` jako mały moduł z testami. (D-143, D-147, D-148)
  Commit: `feat(db): add users and sessions`

- [x] **T3.19** api: `POST /api/auth/register`, `/login`, `/logout`, `GET /api/me`; ciasteczko sesji, guard i dekorator `@CurrentUser()`, CORS z `credentials`, wymóg `Content-Type: application/json` dla zmian. Testy e2e: rejestracja, zajęty e-mail, złe hasło (bez zdradzania, czy konto istnieje), wylogowanie, wygasła sesja → 401. (D-143)
  Commit: `feat(api): add accounts and sessions`

<!-- T3.20 podzielone na a/b/c (2026-12-12): CLI potrzebuje logowania, zanim rezerwacje przejdą na użytkownika, inaczej `ev reserve` przestałby działać między commitami. Dawne T3.22 jest w T3.20a i T3.20b. -->

- [x] **T3.20a** CLI: `ev login`, `ev logout` — logowanie tym samym `AuthService`, token sesji w pliku konfiguracyjnym CLI (obok `clientId`, uprawnienia 0600); e-mail z `--email` albo z pytania, hasło z ukrytego pytania albo z `EV_PASSWORD`. Komendy rezerwacji jeszcze bez zmian. Testy. (D-145)
  Commit: `feat(cli): log in from the cli`

- [x] **T3.20b** Rezerwacje należą do użytkownika — migracja `client_id` → `user_id` (z ręcznym `DELETE FROM reservations`), endpointy rezerwacji za `SessionGuard` (401), `mine` w zajętości z sesji (nieważne ciasteczko = niezalogowany), Swagger z ciasteczkiem; komendy CLI rezerwacji używają zalogowanego użytkownika (bez sesji → kod 1 z podpowiedzią `ev login`). Przeróbka testów api i CLI. (D-144, D-145)
  Commit: `refactor(api): tie reservations to user accounts`

- [x] **T3.20c** Usunięcie martwego kodu `X-Client-Id` (od T3.20b nic go nie używa, a Swagger opisuje już sesję): dekoratory `@ClientId`, `@OptionalClientId`, `ApiClientIdHeader` i ich testy, przykład `MISSING_CLIENT_ID` w `openapi-examples`, `client-id.ts` w shared, kod `MISSING_CLIENT_ID`, `ClientIdStore` i `clientId` w pliku CLI. (D-144, D-154)
  Commit: `refactor: remove anonymous client id`

- [x] **T3.21** api: `PATCH /api/me` — imię, nazwisko, telefon, motyw, tryb (e-mail niezmienny). Testy. (D-143, D-147)
  Commit: `feat(api): update account settings`

- [x] **T3.23** Konto demo: seed tworzy użytkownika demo i jego rezerwacje, `POST /api/auth/demo`, dane konta demo tylko do odczytu; opis w `docs/DEPLOYMENT.md`. Testy. (D-146)
  Commit: `feat(api): add demo account`

## Etap 4 — Design

- [x] **T4.1** `[ręczne]` Projekt w Claude Design albo Figmie: tokeny (kolory paliw, kolor „czystej” i „brudnej” energii, typografia, odstępy, jasny/ciemny) + ekrany: miks, okno ładowania, nowa rezerwacja z kalendarzem, moje rezerwacje — mobile i desktop. Limit: 1 dzień. Wynik zapisz w `docs/design/` (zrzuty, link).
  Wynik: `docs/design/` (zaczyna się od README). Projekt dodał konta, „Moje konto”, 3 motywy, panel admina i potwierdzenie przybycia — plan i decyzje dopasowane w D-143–D-149.

- [x] **T4.2** Tokeny w kodzie według `docs/design/tokens.css`: 3 motywy (Klasyczny, Sakura, Paryż) × jasny/ciemny jako zmienne CSS w Tailwind 4 (`@theme`, przełączane atrybutami na `<html>`), czcionki (Bricolage Grotesque, Geist, Geist Mono), stała mapa kolorów paliw w `shared/ui`, inicjalizacja shadcn/ui. (D-147)
  Commit: `feat(web): add design tokens and ui primitives`

## Etap 5 — Frontend wymaganych funkcji

- [x] **T5.1** Szkielet aplikacji: React Router (`/` miks, `/window`, `/reservations`, `/reservations/new`, `/login`, `/account`), layout z nawigacją według projektu (poniżej 960 px menu), strona 404.
  Commit: `feat(web): add app shell and routing`

- [x] **T5.2** Stosowanie motywu: niezalogowany → Klasyczny w trybie systemowym; zalogowany → motyw i tryb z konta (`GET /api/me`), tryb systemowy śledzi `prefers-color-scheme`. Bez przełącznika w nagłówku — wybór jest w „Moje konto” (T5.12a). (D-42, D-147)
  Commit: `feat(web): apply account theme`

- [x] **T5.3** i18n (react-i18next): `pl.json`, `en.json`, przełącznik języka, wykrywanie języka przeglądarki, formatowanie dat i liczb zależne od języka. Od teraz zero tekstów na sztywno. (D-42)
  Commit: `feat(web): add polish and english translations`

- [x] **T5.4** Klient API: wrapper na `fetch` parsujący odpowiedzi schematami z shared, `ApiError` z `code`, `credentials: 'include'` (ciasteczko sesji), `QueryClientProvider`; przenieść na niego `useHealth` i `useMe` (T5.2). Testy (parsowanie, mapowanie błędu). (D-31, D-143)
  Commit: `feat(web): add typed api client`

- [x] **T5.4a** Sesja w web: na hooku `useMe` z T5.2 (`GET /api/me`), ekran `/login` według projektu (logowanie, rejestracja, „Wejdź na konto demo”, „przejdź dalej bez logowania”), wylogowanie, przejście do rezerwacji wymaga sesji (401 → `/login?next=…`, po zalogowaniu powrót). Testy (MSW). (D-143, D-146)
  Commit: `feat(web): add login and session handling`

- [x] **T5.5** Brak połączenia z API: baner „Nie możemy połączyć się z serwerem” zamiast pustego ekranu, ponowienia przez TanStack Query. (D-50)
  Commit: `feat(web): handle api connection errors`

- [x] **T5.6** Widok miksu: 3 karty dni (donut, % czystej energii, odznaki „najczystszy” i „niepełne dane x/y”), stany ładowania / błędu / `stale`. Testy: oznaczenie najczystszego dnia, odznaka niepełnych danych. (R-FE-1, D-13, D-40)
  Commit: `feat(web): show three-day energy mix`

- [x] **T5.6a** Udział czystej energii w każdej półgodzinie dnia w `GET /api/energy/mix`: pole `slots: { from, cleanShare }[]` w `DayMix` (schemat w shared), liczone w `dailyMix` z tych samych slotów co średnie, zaokrąglone jak reszta odpowiedzi. Testy z wyrocznią z fixture (2026-12-09: najczyściej 04:30, 79,9%; pojutrze 30 półgodzin do 14:30). Zadanie podzielone, bo z wykresem przekraczało ~300 linii. (D-165, D-169)
  Commit: `feat(api): add half-hour clean shares to energy mix`

- [x] **T5.6b** Wykres „W ciągu dnia” w karcie dnia (projekt `Main`) na danych z T5.6a: słupek na każdą półgodzinę dnia (`slotsExpected`, zwykle 48) w kolorach skali `heat-lo`–`heat-hi`, najczystszy slot („Najczyściej ok. 04:30 · 79,9%”), znacznik „teraz” na dziś, kreskowanie półgodzin bez prognozy, oś 00:00–24:00 w czasie UK. Pozycje i kolory słupków jako czysta funkcja z testami. Te same dane mogą zasilić chip „Teraz X%” z T5.8a. (D-165, D-169)
  Commit: `feat(web): show intraday clean share`

- [x] **T5.7** Wykres porównawczy dni (np. słupki skumulowane paliw lub czysta vs reszta) pod kartami.
  Commit: `feat(web): add day comparison chart`

- [x] **T5.8** Widok okna: wybór 1–6 h (przyciski segmentowe), karta wyniku (start, koniec, czas trwania, % czystej energii; czas lokalny + UK, gdy różny), stany `INSUFFICIENT_DATA` i błędu. Testy. (R-FE-2, D-32)
  Commit: `feat(web): find best charging window`

- [x] **T5.8a** Chipy z danymi na panelu logowania (projekt `Login`): „Teraz X% czystej energii” i „Najczystsze okno: czw 03:00–06:00”, na hookach miksu i okna z T5.6/T5.8. Api nie podaje udziału czystej energii „teraz” (tylko średnie dni i najlepsze okno) — źródło pierwszego chipu do rozstrzygnięcia przy zadaniu. (D-164)
  Commit: `feat(web): show live figures on login screen`

- [x] **T5.9** Formularz rezerwacji: wybór ładowarki (nazwa + miasto), data, godzina co 30 min, 1–6 h; walidacja schematem z shared; toast sukcesu; błędy po `code` przetłumaczone, dla `SLOT_TAKEN` z kolidującym przedziałem. Testy (w tym komunikat 409). (R-FE-3, R-FE-6)
  Commit: `feat(web): create reservations`

- [x] **T5.10** „Zarezerwuj to okno” w widoku okna → formularz wypełniony przez parametry URL.
  Commit: `feat(web): prefill reservation from best window`

- [x] **T5.11** Kalendarz tygodnia dla wybranej ładowarki: bloki zajętości (własne wyróżnione), nawigacja między tygodniami, kliknięcie wolnego pola → formularz z tym terminem. Pozycjonowanie bloków jako czysta funkcja z testami. (R-FE-5, D-41)
  Commit: `feat(web): add charger availability calendar`

- [x] **T5.12** Moje rezerwacje: zakładki nadchodzące/przeszłe, anulowanie z dialogiem potwierdzenia, odświeżenie listy i kalendarza, stan pusty. Testy. (R-FE-4)
  Commit: `feat(web): list and cancel reservations`

- [x] **T5.12a** Moje konto (`/account`): dane osobowe (e-mail tylko do odczytu), personalizacja (motyw i tryb, zapis na koncie), wylogowanie. Konto demo tylko do odczytu. Testy. (D-146, D-147)
  Commit: `feat(web): add account settings`

- [x] **T5.13** Przegląd dostępności: etykiety pól, focus, obsługa klawiaturą, kontrast we wszystkich motywach (3 × jasny/ciemny), `aria-live` dla komunikatów.
  Commit: `fix(web): improve accessibility`

- [ ] **T5.14** E2E Playwright na lokalnym stosie: miks się ładuje → znajdź okno 3 h → zarezerwuj (przekierowanie do logowania, rejestracja nowego konta) → rezerwacja na liście i w kalendarzu → anuluj. Skrypt `test:e2e` (+ job w CI, jeśli nie spowalnia za bardzo).
  Commit: `test(e2e): add reservation happy path`

## Etap 6 — Wersja do oddania

- [ ] **T6.1** `[ręczne]` Przejdź listę `REQUIREMENTS.md` punkt po punkcie na **wdrożonej** wersji (także na telefonie i w trybie incognito). Popraw braki w osobnych zadaniach `fix`. Potem `git tag v1.0.0` i push tagu.
  ✅ **Od tej chwili zawsze masz co oddać.**

## Etap 7 — Dodatki (w tej kolejności, każdy osobno)

- [x] **T7.1** Najczystsze **wolne** okno dla wybranej ładowarki: `GET /api/energy/best-window?hours=3&chargerId=…` pomija okna kolidujące z rezerwacjami; FE pokazuje je obok ogólnego najlepszego okna. Testy domenowe. → Zrobione jako `GET /api/chargers/:id/best-window?hours=3` i podpowiedź „Najczystsze wolne okno” w formularzu rezerwacji, jak w projekcie (D-182).
  Commit: `feat: suggest cleanest available window for a charger`

- [x] **T7.2** Heatmapa 48 h: `GET /api/energy/slots` (udział czystej energii per slot); w FE pasek slotów pokolorowany wg udziału, suwak 1–6 h przesuwa podświetlone najlepsze okno na żywo. → Wykres „Czysta energia w kolejnych 48 h” z projektu `Okno`; długość wybierają przyciski 1–6 h (D-183).
  Commit: `feat: add 48h clean energy heatmap`

- [x] **T7.3** Eksport: plik `.ics` dla jednej rezerwacji i wszystkich nadchodzących + CSV listy. Generowanie jako czyste funkcje z testami. (D-184)
  Commit: `feat(web): export reservations to ics and csv`

- [ ] **T7.4** Szacunek CO₂: endpoint `/intensity` (gCO₂/kWh) z tego samego API; użytkownik podaje energię do naładowania (kWh), aplikacja pokazuje kg CO₂ w najlepszym oknie i przy ładowaniu od razu oraz różnicę. → Porównanie z ładowaniem od razu w udziałach czystej energii, jak w projekcie `Okno`, zrobione (D-185); część z CO₂ i polem kWh czeka na decyzję — projektu na nią nie ma.
  Commit: `feat: estimate co2 savings for charging window`

- [ ] **T7.5** Scena 3D (limit: 1 dzień): `@react-three/fiber` + `drei`, ładowana leniwie; własny model EV z Blendera (GLB, skompresowany); wiatraki kręcą się proporcjonalnie do udziału wiatru, jasność słońca zależy od solaru, bateria ładuje się w wybranym oknie. Statyczny fallback, obsługa `prefers-reduced-motion`, WebGL zamockowany w testach.
  Commit: `feat(web): add interactive 3d energy scene`

- [ ] **T7.6** Mapa ładowarek (`react-leaflet` + kafelki OSM z atrybucją), kliknięcie pinezki → wybór ładowarki w formularzu.
  Commit: `feat(web): add chargers map`

- [ ] **T7.7** (opcjonalnie) Trafność prognozy: porównanie prognozy z wartością rzeczywistą dla ostatnich 24 h (`/intensity` ma `forecast` i `actual`).
  Commit: `feat: show forecast accuracy`

- [x] **T7.8** shared: `distanceKm(a, b)` (haversine) + testy (znane pary miast, ±1 km). (D-186)
  Commit: `feat(shared): add distance helper`
- [x] **T7.9** `GET /api/chargers?near=<lat>,<lng>` — lista posortowana z `distanceKm`; walidacja zakresów współrzędnych; lokalizacji nie zapisujemy. Testy e2e. (D-187)
  Commit: `feat(api): sort chargers by distance`
- [x] **T7.10** web: hook `useGeolocation` (idle/asking/granted/denied/outside-UK → fallback Londyn), mapa SVG UK z pinezkami (klik = wybór), sortowanie listy, odznaka „Najbliżej Ciebie”. Testy hooka i sortowania.
  Commit: `feat(web): add nearest charger map` → podzielone (D-188):
  - [x] **T7.10a** `useGeolocation`, sortowanie listy w przeglądarce, odległości i „Najbliżej Ciebie”, pole lokalizacji z projektu (poza UK bez podmiany na Londyn). Commit: `feat(web): sort chargers by the visitor's location`
  - [x] **T7.10b** mapa SVG UK z pinezkami (klik = wybór), „Ty”, linia do najbliższej, przybliżanie, grupy pinezek. Commit: `feat(web): add nearest charger map`

- [x] **T7.11** db: `users.remind_lead_min` (null = wyłączone, domyślnie 60), `reservations.remind_at`, `reminder_sent_at` + indeks częściowy po `remind_at` (status ACTIVE, nie wysłane). `remind_at` liczony przy tworzeniu rezerwacji i przeliczany przy zmianie ustawień (tylko niewysłane). (D-190; przeliczanie przy zmianie ustawień razem z ich endpointem w T7.14)
  Commit: `feat(db): add reminder columns`
- [x] **T7.12** api: interfejs `Mailer` + `ResendMailer` (HTTP API, klucz z env) + `FakeMailer`; szablon maila HTML + wersja tekstowa, czas Europe/London. (D-191)
  Commit: `feat(api): add mailer`
- [x] **T7.13** `POST /api/internal/reminders/run` (nagłówek `X-Cron-Secret`): atomowe „zajęcie” należnych przypomnień (`UPDATE … RETURNING`), wysyłka, cofnięcie przy błędzie. Testy z `FixedClock` + `FakeMailer`: wysyła raz, dwa równoległe wywołania → bez duplikatów, pomija anulowane i już rozpoczęte. (D-192)
  Commit: `feat(api): dispatch reservation reminders`
- [x] **T7.14** `PATCH /api/me/notifications`, pole `remind` w `CreateReservationRequest`, `PATCH /api/reservations/:id/reminder`; FE: karta Powiadomienia, checkbox w formularzu, dzwonek w Moich rezerwacjach. Testy.
  Commit: `feat: reservation email reminders` → podzielone (ponad 300 linii, D-193):
  - [x] **T7.14a** api: `remindLeadMin` w `Me`, `PATCH /api/me/notifications` (z przeliczeniem przypomnień), `remind` przy tworzeniu, `remindAt` / `reminderSentAt` w rezerwacji, `PATCH /api/reservations/:id/reminder`, przypomnienia w danych demo. Commit: `feat(api): manage reservation reminders`
  - [x] **T7.14b** web: karta „Powiadomienia” w Moim koncie, checkbox „Przypomnij mi e-mailem” w formularzu, dzwonek i „Przypomnienie …” w Moich rezerwacjach. (D-194) Commit: `feat(web): manage reservation reminders`
- [x] **T7.15** `.github/workflows/reminders.yml` (cron co 15 min → endpoint z sekretem) + opis w `docs/DEPLOYMENT.md` (Resend: klucz, domena lub tryb testowy). (D-195)
  Commit: `ci: schedule reminder dispatch`

- [x] **T7.16** web: ekran „Rezerwacja potwierdzona” z animacją podłączenia (`/reservations/:id/confirmed`) po „Zarezerwuj i podłącz”; `prefers-reduced-motion` → wersja statyczna. (D-196)
  Commit: `feat(web): add reservation confirmed screen`

- [x] **T7.17** api: potwierdzenie przybycia — `POST /api/reservations/:id/check-in` (lokalizacja ≤ 150 m albo kod ładowarki), okno od −15 do +15 min względem startu, kod ładowarki jako czysta funkcja (HMAC, zmiana co 5 min). Testy domenowe z `FixedClock`. (D-149, D-197)
  Commit: `feat(api): confirm arrival at the charger`

- [x] **T7.18** api: nieobecności — po 15 min od startu bez potwierdzenia status `NO_SHOW` (ładowarka wolna), blokada rezerwacji według reguły rozstrzygniętej przy zadaniu; uruchamiane jak przypomnienia (endpoint z sekretem + cron). Testy. (D-149, D-198)
  Commit: `feat(api): mark no-shows`

- [x] **T7.19** web: ekran „Potwierdź przybycie” według projektu + przycisk w Moich rezerwacjach; strona „ekran ładowarki” z kodem dla dema. Testy. (D-149) Razem z tym blok „Na miejscu potwierdź przybycie w aplikacji — między … a …” w mailu przypomnienia (D-191).
  Podział (ponad ~300 linii i trzy obszary):
  - [x] **T7.19a** api: `GET /api/chargers/:id/screen` — kod z ekranu ładowarki dla dema i kiedy się zmieni. Testy. (D-199)
  - [x] **T7.19b** web: ekran `/reservations/:id/check-in` (lokalizacja albo kod, stany z projektu, zasady) + link „Potwierdź przybycie” w Moich rezerwacjach. Testy. (D-200)
  - [x] **T7.19c** web: strona „ekran ładowarki” z kodem i odliczaniem do zmiany, link do niej z kroku „kod”. Testy. (D-201)
  - [x] **T7.19d** api: blok z oknem potwierdzenia w mailu przypomnienia (D-191, D-202). Testy.
  Commit: `feat(web): add arrival check-in`

- [x] **T7.20** api: rola admina (nadawana w bazie, opis w `docs/DEPLOYMENT.md`), guard 403, dziennik zdarzeń (`audit_log`) i licznik ruchu API per godzina. Testy. (D-148)
  Podział (dwa niezależne obszary):
  - [x] **T7.20a** api: `AdminGuard` (403), tabela `audit_log`, `ActivityLog` i wpisy z logowania, rejestracji, przypomnień, nieobecności i konfliktów rezerwacji; opis nadawania roli w `docs/DEPLOYMENT.md`. Testy. (D-203)
  - [x] **T7.20b** api: licznik ruchu API per godzina i ostatnie żądania w pamięci. Testy. (D-204)
  Commit: `feat(api): add admin role and activity log`

- [x] **T7.21** api: endpointy panelu admina — przegląd (ruch 24 h, stan usług, dziennik), rezerwacje (oznaczenie obecności, anulowanie), użytkownicy (blokada, e-mail przez `Mailer`); każda akcja w dzienniku. Testy e2e. (D-148)
  Podział (trzy widoki panelu, każdy z własnymi zapytaniami i testami):
  - [x] **T7.21a** api: `GET /api/admin/overview` (ruch 24 h, baza, rezerwacje dziś, poczta, wersja, Carbon Intensity, zadania) i `GET /api/admin/activity` (dziennik z ostatnimi żądaniami, filtr źródła). Testy. (D-205)
  - [x] **T7.21b** api: rezerwacje w panelu — lista (30 dni wstecz i później, z klientem), „był(a) na miejscu” dla nieobecności (zdejmuje blokadę poniżej limitu), kto anulował; wpis w dzienniku. Testy. (D-206)
  - [x] **T7.21c** api: anulowanie rezerwacji przez admina z mailem do klienta; wpis w dzienniku. Testy. (D-207)
  - [x] **T7.21d** api: użytkownicy w panelu — lista z liczbą rezerwacji i nieobecności, ostatnią aktywnością i blokadą po nieobecnościach. Testy. (D-208)
  - [x] **T7.21e** api + web: blokada i odblokowanie konta przez admina (blokuje nowe rezerwacje, komunikat w formularzu); wpisy w dzienniku. Testy. (D-209)
  - [x] **T7.21f** api: e-mail od admina do użytkownika (szablony w web); wpis w dzienniku. Testy. (D-210)
  Commit: `feat(api): add admin endpoints`

- [x] **T7.22** web: panel admina (`/admin`, `/admin/reservations`, `/admin/users`) według projektu; trasy tylko dla roli admin. Testy. (D-148)
  Podział (pięć części panelu, każda z testami):
  - [x] **T7.22a** web: rama panelu (pasek boczny, `RequireAdmin`, wejście z „Moje konto”), przegląd — kafelki i usługi. Testy. (D-211)
  - [x] **T7.22b** web: wykres ruchu 24 h. Testy. (D-212)
  - [x] **T7.22c** web: dziennik aktywności na żywo (filtry źródeł, wstrzymanie). Testy. (D-213)
  - [x] **T7.22d** web: rezerwacje w panelu — lista (wyszukiwanie, ładowarka, zakładki ze stanami, obecność), licznik nieobecności w pasku bocznym. Testy. (D-214)
  - [x] **T7.22e** web: akcje na rezerwacjach — „Był(a) na miejscu” i anulowanie. Testy. (D-215)
  - [x] **T7.22f** web: użytkownicy w panelu — lista (wyszukiwanie, zakładki, nieobecności, stan blokady). Testy. (D-216)
  - [x] **T7.22g** web: blokowanie i odblokowanie kont z panelu. Testy. (D-217)
  - [x] **T7.22h** web: okno „Wyślij e-mail” z szablonami (z rezerwacji i kont). Testy. (D-218)
  Commit: `feat(web): add admin panel`

- [ ] **T7.23** (odłożone, do decyzji) 2FA dla admina: TOTP + kody zapasowe, ekran `AdminLogin`. (D-148)

- [x] **T7.24** web: wybór dnia w rezerwacji według projektu `Rezerwacja` (zgłoszone przez użytkownika: na telefonie kalendarz nie był taki jak w projekcie).
  - [x] **T7.24a** web: poniżej 760 px karta „Wolne godziny” (pasek doby wybranego dnia) zamiast tygodniowego kalendarza zajętości. Testy. (D-219)
  - [x] **T7.24b** web: przełącznik „Miesiąc / Tydzień” w wyborze dnia (tydzień z paskami zajętości) i kropki przy dniach z rezerwacjami. Testy. (D-220)
- [x] **T7.25** api, web, cli: konto zablokowane przez admina nie loguje się (zgłoszone przez użytkownika: blokada „nic nie dawała”). Logowanie, wejście na demo i `ev login` odpowiadają 403 `ACCOUNT_BLOCKED`, blokada usuwa sesje konta, sesja zablokowanego konta przestaje działać; komunikaty w web i w dzienniku. Testy. (D-221)
- [x] **T7.26** api, web: blokada konta anuluje jego rezerwacje, które się jeszcze nie zaczęły (decyzja użytkownika). Liczba anulowanych w dzienniku. Testy. (D-222)
- [x] **T7.27** web: w menu na telefonie przełącznik języka „PL / EN” jak w nagłówku, bez napisu „Język” (prośba użytkownika). Testy. (D-223)
- [x] **T7.28** web: e-mail w formularzu rejestracji sprawdzany od razu po wyjściu z pola, nie dopiero po wysłaniu (prośba użytkownika). Testy. (D-224)
- [x] **T7.29** api, web: e-mail od razu po rezerwacji z oknem potwierdzenia przybycia i linkiem do niego; przypomnienie przed startem zostaje (decyzja użytkownika). Wpis w dzienniku. Testy. (D-225)

## Etap 8 — Szlif i oddanie

- [ ] **T8.1** README (po polsku): opis i linki (aplikacja, Swagger, repo), zrzuty ekranu/GIF, stack, uruchomienie lokalne (Docker Compose i pnpm), zmienne env, użycie CLI, architektura (diagram Mermaid), najważniejsze decyzje (skrót + link do `DECISIONS.md`), testy z uzasadnieniem i tabelą przypadków brzegowych, lista dodatków, znane ograniczenia. (R-DOC-1, R-TEST-1, R-GEN-3)
  Commit: `docs: write project readme`

- [ ] **T8.2** `[ręczne]` Test świeżego klona: sklonuj repo do pustego katalogu i uruchom wyłącznie według README. Każdy problem → zadanie `fix`.

- [ ] **T8.3** `[ręczne]` Ostatni przegląd wdrożenia: Lighthouse, mobile, tryb ciemny, EN, pierwsze wejście w incognito, monitoring działa, zużycie Neona (CU-h) z zapasem do końca miesiąca. Tag `v1.x.0`, oddanie. Od kilku dni przed oddaniem aż do oceny nie zmieniaj ustawień Render, Vercel i Neon i nie ruszaj `main` (R-FAQ-2).


---

## Zauważone po drodze

<!-- Claude Code dopisuje tu problemy spoza zakresu bieżącego zadania. Format: - (T…, data) opis -->
- (T0.2, 2026-12-09) Lokalnie `core.autocrlf=true` (Windows), a `.editorconfig` wymusza LF — git ostrzega o zamianie LF→CRLF. Warto dodać `.gitattributes` z `* text=auto eol=lf`, zanim Prettier (T0.4) zacznie sprawdzać końce linii. → **Rozwiązane w T0.4** (`.gitattributes`).
- (T1.2, 2026-12-10) Gdy api zacznie importować `@ev/shared` (T1.5), `pnpm dev` na świeżym klonie może wystartować `tsc` w api, zanim tsup zbuduje `packages/shared/dist` (oba `dev` ruszają równolegle). Do rozwiązania w T1.5, np. root `dev` = `pnpm --filter shared build && pnpm -r --parallel dev`.  → **Rozwiązane w T1.5** (root `postinstall` buduje shared, `tsup --watch` nie czyści `dist/`; D-109).


- (T2.2, 2026-12-11) `nestjs-zod` (T2.9) rzuca własny `ZodValidationException` (HttpException 400). Filtr zmapuje go już teraz na `400 VALIDATION_ERROR`, ale bez listy `issues` w `details` — w T2.9 dopisać obsługę (`getZodError()`), żeby błąd walidacji DTO miał ten sam kształt co `ZodError`. → **Rozwiązane w T2.9** (filtr rozpakowuje `ZodValidationException`).
- (T2.7, 2026-12-11) Okno 4 h z fixture ma średnią dokładnie 77,925 % (6234 dziesiątych / 80). Przy zaokrąglaniu do 2 miejsc (D-30, T2.8/T2.9) `Math.round(x * 100) / 100` daje 77.93 jak wyrocznia, a `x.toFixed(2)` daje 77.92 (binarny zapis 77.925 jest odrobinę mniejszy). Używać `Math.round`. → **Rozwiązane w T2.8** (`roundPercent` w `EnergyService`, test 77.925 → 77.93).
- (T2.10, 2026-12-11) Lokalny `docker build` z katalogu w OneDrive kończy się błędem `invalid file request apps/api/test/fixtures/carbon-generation-2026-12-09.json`: plik jest placeholderem OneDrive (reparse point „tylko w chmurze”), a BuildKit takich nie czyta. Render buduje z gita, więc go to nie dotyczy. Obejścia: „Zawsze zachowuj na tym urządzeniu” dla folderu repo albo dopisanie `apps/*/test` do `.dockerignore` (testy i fixtures nie są potrzebne w obrazie). → **Rozwiązane w T1.9a:** `.dockerignore` pomija `apps/*/test`, `apps/*/e2e` i `docs` (D-168).
- (T5.1, 2026-12-12) Linia „API: ok · DB: ok” (`HealthStatus`) jest na razie na tymczasowej stronie `/`, bo checkpoint w `docs/DEPLOYMENT.md` (krok „7. Checkpoint”) na niej polega. W T5.6 ekran miksu zastąpi tę stronę — wtedy trzeba zmienić checkpoint (np. na „widać karty 3 dni”) albo przenieść status w inne miejsce. → **Rozwiązane w T5.6** (checkpoint sprawdza karty miksu, bazę — `/api/health`; `HealthStatus` usunięty, D-165).
- (T5.3, 2026-12-12) Testy web drukują `Not implemented: Window's scrollTo() method` (jsdom nie ma `scrollTo`, a woła je `ScrollRestoration` z T5.1). Testy przechodzą, to tylko szum w wyniku. Poprawka: atrapa `window.scrollTo = () => {}` w `apps/web/src/test/setup.ts`. → **Rozwiązane w T5.3** (atrapa w `setup.ts`).
- (T5.3, 2026-12-12) Pojedyncze `pnpm test` padło na `EBUSY: resource busy or locked` przy czytaniu pliku z `node_modules` (zod) — Windows/OneDrive zablokował plik w trakcie; ponowne uruchomienie przechodzi. Prawdopodobnie to samo, co jednorazowy błąd w T3.21. Jak przy T2.10: pomaga „Zawsze zachowuj na tym urządzeniu” dla folderu repo albo trzymanie repo poza OneDrive.
- (T5.4a, 2026-12-12) Jedno z pięciu uruchomień `pnpm test` z katalogu głównego (api i web równolegle) dało 2 błędy w api (`energy.controller.spec`, `health.controller.spec`), których kodu zadanie nie dotyka; osobno i w kolejnych przebiegach przechodzą. Przyczyny nie złapałem — prawdopodobnie limit czasu pod obciążeniem, jak test logowania w web, który z tego powodu wypełnia pola wklejaniem zamiast pisania znak po znaku. Gdyby wracało: podnieść `testTimeout` w api albo uruchamiać pakiety po kolei. W T5.6 wróciło raz (te same dwa testy, ~7–9 s); web dostał w tym zadaniu dłuższe limity (D-165), api jeszcze nie. → **Rozwiązane po T5.6** (`testTimeout: 15_000` w `apps/api/vitest.config.mts`; 5 przebiegów `pnpm test` z rzędu zielonych).
- (T5.6, 2026-12-12) `vite build` ostrzega, że jedyny plik JS aplikacji ma ~660 kB (> 500 kB) — wszystkie ekrany i biblioteki są w jednym pliku. Będzie rósł z kolejnymi ekranami (Recharts w T5.7, mapa w dodatkach). Poprawka: leniwe ładowanie tras (`lazy` w React Router), osobne zadanie. → **Rozwiązane po T5.6** (strony z własnym kodem ładowane na żądanie, React i router w osobnym pliku; największy plik 319 kB, D-166).
- (T5.6, 2026-12-12) W projekcie treść stron ma 1200 px szerokości (`<main>` bez `box-sizing: border-box`, padding na zewnątrz), a nagłówek 1136 px; layout z T5.1 daje obu 1136 px. Przez to przy 1440 px zdanie w karcie „Najczystszy dzień” łamie się na dwie linie, a w projekcie mieści się w jednej. Do decyzji, czy poszerzyć `<main>` do projektu (wtedy treść nie będzie równo z logo w nagłówku). → **Rozwiązane po T5.6** (`max-w-page`, D-167).
- (T5.6b, 2026-12-12) `pnpm --filter @ev/web add <pakiet>` dopisał zależność do `package.json` i lockfile, ale usunął `packages/shared/node_modules`, przez co root `postinstall` (`pnpm --filter @ev/shared build`) padł na „'tsup' is not recognized”. Pomogło zwykłe `pnpm install` w katalogu głównym (lockfile bez dodatkowych zmian). Po dodaniu zależności do jednego pakietu warto od razu uruchomić `pnpm install`; ewentualnie opisać to w README (T8.1).
- (T5.7, 2026-12-12) Raz padł pierwszy test `mix-page.spec.tsx` („shows today first…”) w pełnym przebiegu testów web, uruchomionym zaraz po `typecheck` i zapisie plików przez Prettiera. Komunikatu nie zapisałem. Kolejne 4 przebiegi web i `pnpm test` z katalogu głównego były zielone. Najpewniej znany limit czasu pierwszego testu pliku pod obciążeniem (D-165, D-166); strona miksu renderuje teraz więcej (3 × 48 słupków, tabela). Gdyby wracało: podnieść `testTimeout` (10 s) w `apps/web/vite.config.ts` albo podzielić `mix-page.spec.tsx`. Wróciło w T5.12a (ten sam test, 6,1 s, przy 37 plikach testów); dwa kolejne pełne przebiegi zielone.
- (T5.8, 2026-12-12) Projekt `Okno` ma też elementy spoza T5.8: wiersz „Ładowanie od razu (14:00–17:00) X%” i „+X pp vs od razu” w karcie wyniku — potrzebują udziału czystej energii „teraz”, którego api nie podaje, czyli tego samego źródła co chip z T5.8a (do rozstrzygnięcia razem, np. z półgodzin miksu z D-169); przyciski „Zarezerwuj to okno” i „Wybierz inny termin” — T5.10 (zrobione, D-176); wykres „Czysta energia w kolejnych 48 h” — T7.2. → **Źródło „teraz” rozstrzygnięte w T5.8a** (półgodzina miksu, D-174). Porównanie „od razu” w karcie okna nie jest w żadnym zadaniu planu — do decyzji, czy dopisać osobne (np. średnia z najbliższych półgodzin miksu od pierwszego pełnego slotu, jak w D-14). → **Rozwiązane w ramach T7.4** (D-185).
- (T5.9, 2026-12-12) Projekt `Rezerwacja` ma też elementy spoza T5.9: mapa z lokalizacją, sortowanie po odległości i „Najbliżej Ciebie” — T7.10 (mapa leaflet: T7.6); przełącznik „Miesiąc / Tydzień” z paskami zajętości pod dniami, kropki „ładowarka ma tego dnia rezerwacje”, karta „Wolne godziny” na telefonie, sprawdzanie kolizji przed wysłaniem („Termin wolny — możesz rezerwować”, „Najbliższy wolny”, „X wolna w tym czasie”) — wszystkie potrzebują zajętości ładowarki, więc T5.11 (wtedy też zdanie wstępu wraca do wersji z „kliknij wolne pole w kalendarzu zajętości”, a formularz traci `max-w`, bo kalendarz stanie obok); „Najczystsze wolne okno” — T7.1; „Przypomnij mi e-mailem” — T7.14; auto przy przycisku i „Zarezerwuj i podłącz” — T7.16. Odświeżenie listy i kalendarza po utworzeniu rezerwacji dopiszą T5.11 i T5.12 razem ze swoimi zapytaniami (teraz nie ma czego odświeżać). → **Częściowo w T5.11:** kalendarz zajętości tygodnia obok formularza (kliknięcie wolnego pola wypełnia dzień i godzinę, wybrany termin rysowany na siatce i oznaczony, gdy nachodzi na rezerwację), zdanie wstępu i szerokość formularza jak w projekcie, odświeżenie kalendarza po rezerwacji (D-177). Zostają bez zadania w planie: przełącznik „Miesiąc / Tydzień” z paskami zajętości pod dniami, kropki rezerwacji w kalendarzu miesiąca, karta „Wolne godziny” na telefonie (teraz tydzień przewija się w poziomie także na wąskim ekranie) i komunikaty przed wysłaniem („Termin wolny — możesz rezerwować”, „Najbliższy wolny”, „X wolna w tym czasie”) — do decyzji, czy dopisać osobne zadanie. Odświeżenie listy — T5.12 (zrobione, D-178).
- (T5.12, 2026-12-12) Projekt `Moje` ma też elementy spoza T5.12: „Eksport do kalendarza (.ics)”, „CSV” i ikona .ics w wierszu — T7.3; dzwonek i linia „Przypomnienie …” / „Bez przypomnienia” — T7.14; „Potwierdź przybycie (od 18:45)” — T7.19. Zdanie wstępu w projekcie („Rezerwacje zrobione na tym urządzeniu”) pochodzi sprzed kont (D-143); w aplikacji „Rezerwacje Twojego konta · godziny w czasie UK”.
- (T5.12a, 2026-12-12) Projekt `Konto` ma też kartę „Powiadomienia” (przełącznik przypomnień e-mail i „Kiedy przypomnieć”) — T7.14. Notka „Zapisano zmiany” nad kartami z projektu jest w aplikacji toastem, jak potwierdzenia rezerwacji (D-175, D-178).
- (T5.13, 2026-12-12) Po przeglądzie dostępności zostały dwie drobne rzeczy, bez poprawki: krótki przełącznik języka „PL / EN” ma nazwy dostępne „Polski” / „English”, które nie zawierają widocznego „PL” / „EN” (WCAG 2.5.3, sterowanie głosem); po przejściu na inną stronę fokus zostaje na klikniętym linku (czytnik słyszy nowy tytuł karty, ale nie jest przenoszony do treści). Kratki kalendarza zajętości mają 24 px wysokości i są poza kolejnością Tab — wolno, bo ten sam wybór daje formularz (D-177).
- (po T5.13, 2026-12-12) Na wdrożeniu logowanie od razu wracało do ekranu logowania: `VITE_API_URL` na Vercelu wskazywała inny adres niż strona, więc przeglądarka odrzucała ciasteczko sesji. → **Rozwiązane** (D-181): frontend woła `/api` na własnym adresie, proxy Vite lokalnie. Starą `VITE_API_URL` w panelu Vercela można usunąć.
