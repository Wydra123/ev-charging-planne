# EV Charging Planner — zadanie rekrutacyjne Codibly IT Academy 2026/27

Aplikacja webowa dla kierowcy auta elektrycznego:
1. miks energetyczny Wielkiej Brytanii na 3 dni (dziś, jutro, pojutrze),
2. najczystsze okno ładowania (1–6 h),
3. rezerwacje ładowarek (tworzenie, lista, anulowanie, kalendarz).

Backend ma też CLI do tych samych funkcji. Oceniane są czytelność kodu („projekt przejmie inny programista”), decyzje opisane w README, testy i działające wdrożenie.

## Źródła prawdy — czytaj przed każdym zadaniem

- `docs/REQUIREMENTS.md` — wymagania z treści zadania (ID `R-…`).
- `docs/DECISIONS.md` — przyjęte decyzje, reguły domenowe, kształt API (ID `D-…`). **Jeśli czegoś tu nie ma — pytasz, nie zgadujesz.**
- `docs/PLAN.md` — lista zadań (ID `T…`). **1 zadanie = 1 commit.**

## Sposób pracy (najważniejsza sekcja)

Użytkownik chce mieć pełną kontrolę nad kodem i historię wielu małych, sensownych commitów.

1. Pracujesz nad **jednym** zadaniem z `docs/PLAN.md` naraz: tym, które wskaże użytkownik, albo pierwszym nieodhaczonym (komenda `/next`).
2. **Zanim napiszesz kod**, przedstaw plan w 3–6 punktach: pliki do utworzenia/zmiany, podejście, testy, ewentualne pytania. **Czekaj na „ok”**, chyba że użytkownik napisał `go`.
3. Robisz **wyłącznie** zakres zadania. Żadnych refaktorów „przy okazji”, przeformatowań niezwiązanych plików ani funkcji „na zapas”. Problem spoza zakresu dopisz do sekcji „Zauważone po drodze” w `docs/PLAN.md` i wspomnij o nim w podsumowaniu.
4. Zależności tylko z sekcji **Stack**. Każdą inną najpierw uzasadnij i zapytaj.
5. Jeśli zadanie przekracza ~300 zmienionych linii (bez lockfile i plików generowanych) albo dotyka kilku niezależnych obszarów — zatrzymaj się i zaproponuj podział (np. `T2.7a`, `T2.7b`).
6. Przed końcem uruchom `pnpm lint`, `pnpm typecheck` i testy dotkniętych pakietów. Nie kończ z czerwonymi testami; jeśli nie umiesz czegoś naprawić, opisz problem.
7. Odhacz zadanie w `docs/PLAN.md`. Każdą decyzję podjętą w trakcie dopisz do `docs/DECISIONS.md` (sekcja „Log decyzji”).
8. Zakończ podsumowaniem: co zrobione (2–5 punktów), jak sprawdzić ręcznie, wynik lint/typecheck/testów, `git status --short`, proponowany komunikat commita. **Potem STOP.**
9. **Nie commitujesz, nie pushujesz i nie zaczynasz kolejnego zadania bez wyraźnego polecenia.** Commit robi użytkownik albo komenda `/commit`. Nigdy: `git push --force`, `git reset --hard`, `git rebase`, `--amend` cudzych commitów, `--no-verify`.
10. Zadania oznaczone `[ręczne]` wykonuje użytkownik (konta, panele w chmurze, design). Ty najwyżej przygotowujesz pliki konfiguracyjne i instrukcję krok po kroku.
11. Nie edytuj `CLAUDE.md` ani `docs/REQUIREMENTS.md` bez prośby.
12. Sekrety (`DATABASE_URL` itd.) tylko w `.env` (w `.gitignore`); w repo trzymamy `.env.example`.

## Stack

Instaluj najnowsze stabilne wersje, chyba że niżej jest inaczej.

- **Repo:** pnpm workspaces, Node.js LTS (wersja w `.nvmrc` i `engines`), TypeScript `strict`, ESLint (flat config + typescript-eslint), Prettier.
- **packages/shared:** Zod 4; build przez tsup do **ESM + CJS + d.ts** (Nest kompiluje do CommonJS, Vite używa ESM — uważaj na tę pułapkę).
- **apps/api:** **NestJS 11** (nie 12 — `nestjs-zod` ma peer deps tylko na Nest 10/11), `nestjs-zod`, `@nestjs/swagger` 11, Drizzle ORM + drizzle-kit + `pg`, `nest-commander` (CLI, z promptami), `cli-table3`, `picocolors`, `date-fns` + `@date-fns/tz`.
- **apps/web:** React 19, Vite, React Router, TanStack Query, Tailwind CSS 4 + shadcn/ui (z `sonner` do toastów), Recharts, react-i18next, React Hook Form + `@hookform/resolvers` (Zod), `date-fns` + `@date-fns/tz`.
- **Testy:** Vitest wszędzie (w api przez `unplugin-swc`, bo dekoratory Nest potrzebują metadanych), `supertest`, `@testcontainers/postgresql`, `nest-commander-testing`, Testing Library (`react`, `user-event`, `jest-dom`), MSW, Playwright.
- **Infra:** Docker Compose (lokalny Postgres 17), GitHub Actions, Neon (DB), Render (api jako obraz Docker, auto-deploy z `main` po zielonym CI), Vercel (web; proxy `/api/*` do Rendera). Wariant z VPS i Coolify odłożony (D-168).
- **Dopiero w zadaniach dodatków:** `three`, `@react-three/fiber`, `@react-three/drei`, `leaflet`, `react-leaflet`.

## Struktura

```
apps/
  api/
    src/
      common/          clock, DomainError, filtr wyjątków, konfiguracja (env przez Zod)
      database/        moduł Drizzle, schema, migracje, seed
      energy/
        domain/        CZYSTE funkcje: normalizeSlots, ukDayRanges, dailyMix, bestWindow
        carbon-intensity.client.ts
        energy.service.ts
        energy.controller.ts
      chargers/
      reservations/
        domain/        CZYSTE funkcje: walidacja reguł rezerwacji
      cli/             komendy nest-commander (cienkie: parsują, wołają serwis, formatują)
      main.ts          start serwera HTTP
      cli.ts           start CLI (te same moduły i serwisy, bez HTTP)
    test/              testy integracyjne/e2e + fixtures
  web/
    src/
      app/             router, providery, layout
      features/        energy/, window/, reservations/ (komponenty, hooki, testy obok)
      shared/ui/       komponenty shadcn i wspólne
      lib/api/         klient API (sesja w ciasteczku)
      i18n/            pl.json, en.json
    e2e/               Playwright
packages/
  shared/src/          schematy Zod, typy, ErrorCode, stałe (FUELS, CLEAN_FUELS)
docs/
```

## Konwencje kodu

- Bez `any` (użyj `unknown` + parsowanie Zodem). Bez `!` (non-null) bez komentarza dlaczego.
- **Logika domenowa = czyste funkcje** w `*/domain/`: zero importów z Nest, zero I/O, `now` przekazywane parametrem. `new Date()` / `Date.now()` wolno wołać tylko w `SystemClock`.
- **Czas:** w kodzie i API zawsze instant UTC; API przyjmuje i zwraca ISO 8601 z `Z`. Strefa `Europe/London` pojawia się tylko w `ukDayRanges` i w warstwie prezentacji.
- **Walidacja na brzegach** wspólnymi schematami z `packages/shared` (w api: `createZodDto` z nestjs-zod; w web: parsowanie odpowiedzi tymi samymi schematami).
- **Błędy:** klasy dziedziczące po `DomainError` z polem `code: ErrorCode`. Mapowanie na HTTP w jednym miejscu (filtr wyjątków), na kody wyjścia CLI w jednym miejscu. Format odpowiedzi błędu: `{ "error": { "code", "message", "details?" } }`.
- Serwisy nie znają obiektów HTTP (`Request`, `Response`), bo używa ich też CLI.
- Web: komponenty nie wołają `fetch` — robią to hooki TanStack Query w folderze feature'a. Od zadania T5.3 wszystkie teksty UI przez i18n (bez stringów na sztywno).
- Pliki `kebab-case`, klasy i komponenty `PascalCase`, reszta `camelCase`.
- Kod, komentarze, nazwy testów i commity **po angielsku**. Komentarze wyjaśniają „dlaczego”, nie „co”. JSDoc na publicznych funkcjach domenowych.

## Testy

- Każde zadanie z logiką ma testy **w tym samym commicie**.
- Testy są deterministyczne: `FixedClock`, fixtures, zero prawdziwej sieci (MSW / fake client).
- `pnpm test` = szybkie testy jednostkowe; `pnpm test:int` = integracyjne z Testcontainers (wymaga Dockera).
- Nazwy opisują zachowanie: `it('rejects a reservation that starts in the past')`.
- Fixture z prawdziwą odpowiedzią API: `apps/api/test/fixtures/carbon-generation-2026-12-09.json`. Wartości oczekiwane („wyrocznia”, policzone niezależnie) są w `docs/PLAN.md` przy zadaniach T2.x.

## Commity

Conventional Commits, po angielsku, tryb rozkazujący, temat ≤ 72 znaki:
`type(scope): subject` — typy: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `ci`, `build`; scope: `api`, `web`, `shared`, `cli`, `db`, `e2e`, `repo`.
Opcjonalne body wyjaśnia „dlaczego”. Stopka: `Refs: T2.4`. Każdy commit: build i testy zielone.

## Komendy (powstają w etapach 0–1)

```bash
pnpm install
docker compose up -d db          # lokalny Postgres
pnpm dev                         # api + web równolegle
pnpm lint | pnpm typecheck | pnpm test | pnpm test:int | pnpm build
pnpm --filter api db:generate    # migracja z diffu schematu
pnpm --filter api db:migrate
pnpm --filter api db:seed
pnpm ev <komenda>                # CLI, np. pnpm ev window --hours 3
pnpm --filter web test:e2e
```
- **Wygląd UI:** według `docs/design/` (zacznij od README). Dane w projekcie ekranów są przykładowe — w aplikacji zawsze z API. Nie kopiuj stylów inline 1:1: przekładaj je na tokeny Tailwind i komponenty shadcn.
