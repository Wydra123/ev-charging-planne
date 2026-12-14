# EV Charging Planner

Aplikacja dla kierowcy auta elektrycznego w Wielkiej Brytanii. Pokazuje, jak „zielony” będzie prąd w najbliższych trzech dniach, wskazuje najczystszy moment na ładowanie i pozwala zarezerwować ładowarkę. Zadanie rekrutacyjne Codibly IT Academy 2026/27.

- **Aplikacja:** https://ev-charging-planne.vercel.app
- **API (Swagger):** https://ev-charging-planne.vercel.app/api/docs
- **Wszystkie decyzje ze szczegółami:** [docs/DECISIONS.md](docs/DECISIONS.md)

> **Jak obejrzeć:** „Zaloguj się” → „Wejdź na konto demo”. Bez rejestracji, z przykładowymi rezerwacjami.
> Backend działa na darmowym planie Rendera i usypia po 15 minutach bez ruchu, więc pierwsze otwarcie może trwać do minuty.

## Co robi aplikacja

| Wymaganie | Realizacja |
|---|---|
| Miks energii na 3 dni | Strona główna: karty „dziś”, „jutro”, „pojutrze” ze średnim udziałem każdego źródła, procentem czystej energii i odznaką najczystszego dnia (`GET /api/energy/mix`). |
| Najlepsze okno ładowania 1–6 h | Ekran „Okno ładowania”: początek, koniec i średni udział czystej energii. Okno może przechodzić przez północ (`GET /api/energy/best-window?hours=3`). |
| Ładowarki | 5 przykładowych ładowarek z nazwą, kodem i lokalizacją, wstawianych skryptem `db:seed` (`GET /api/chargers`). |
| Rezerwacje | Wybór ładowarki z listy albo mapy, formularz z kalendarzem zajętości, „Moje rezerwacje” z anulowaniem (`POST`, `GET`, `DELETE /api/reservations`). |
| Zrozumiałe błędy | Każdy błąd API ma kod (np. `SLOT_TAKEN`), a interfejs pokazuje konkretny komunikat, np. godziny rezerwacji, która zajmuje termin. |

## Stack i struktura

React 19 + TypeScript + Vite, NestJS 11, PostgreSQL w Neon (Drizzle ORM), monorepo pnpm. Wdrożenie: Vercel (frontend), Render (backend w Dockerze), Neon (baza).

```
apps/web         frontend: src/features/<ekran> = komponenty, hooki zapytań i testy obok siebie
apps/api         backend: REST API i CLI na tych samych serwisach; src/*/domain = czyste funkcje
packages/shared  schematy Zod, typy i stałe wspólne dla api, web i CLI
docs/            decyzje projektowe i projekt ekranów
```

## Uruchomienie lokalnie

Potrzebne: Node.js 26, pnpm 12.28 (`npm install -g pnpm@12.28.0`), Docker.

```bash
git clone https://github.com/Wydra123/ev-charging-planne.git
cd ev-charging-planne
pnpm install
cp apps/api/.env.example apps/api/.env   # wartości pasują do docker-compose.yml
docker compose up -d db                  # PostgreSQL 17 na localhost:5432
pnpm --filter @ev/api db:migrate
pnpm --filter @ev/api db:seed            # 5 ładowarek i konto demo
pnpm dev                                 # web na :5173, api na :3000
```

- Aplikacja: http://localhost:5173, Swagger: http://localhost:3000/api/docs. Lokalnie e-maile trafiają tylko do logów api.
- Testy: `pnpm test` (jednostkowe) i `pnpm test:int` (integracyjne, wymagają Dockera). Poza tym `pnpm lint`, `pnpm typecheck` i `pnpm build`.
- CLI (po `pnpm build`): `pnpm ev mix`, `pnpm ev window --hours 3`, `pnpm ev chargers`, `pnpm ev login`, `pnpm ev reserve`, `pnpm ev reservations`, `pnpm ev cancel <id>`.
- Rola admina (panel `/admin`) jest nadawana w bazie: `docker compose exec db psql -U ev ev -c "UPDATE users SET role = 'ADMIN' WHERE email = '…';"`.

## Najważniejsze decyzje

1. **Jeden kontrakt danych dla całego monorepo.** Schematy Zod z `packages/shared` walidują wejście API, odpowiedzi w przeglądarce i dane w CLI. Zmiana kształtu danych nie skompiluje się, dopóki nie dopasują się wszystkie trzy strony.
2. **Obliczenia jako czyste funkcje.** `normalizeSlots`, `ukDayRanges`, `dailyMix` i `bestWindow` nie znają Nesta, bazy ani zegara, a „teraz” dostają parametrem. Najważniejszą część aplikacji testuje się dzięki temu szybko i bez atrap.
3. **„Dziś” według czasu w Londynie.** To brytyjska sieć, więc granice dni liczone są w strefie `Europe/London`: dzień zmiany czasu ma 46 albo 50 półgodzin zamiast 48. Poza tym API przyjmuje i zwraca czas wyłącznie w UTC.
4. **Okno ładowania z kolejnych 48 godzin, licząc od teraz.** Prognoza i tak sięga ok. 48 godzin, a użytkownik dostaje też dzisiejsze wieczorne okna. Okno to `2 × godziny` kolejnych półgodzin, które nie zaczyna się w przeszłości i nie przeskakuje dziur w danych. Przy remisie wygrywa wcześniejsze okno.
5. **Nakładanie rezerwacji blokuje baza, nie kod.** Ograniczenie `EXCLUDE` w PostgreSQL nie pozwala na dwie aktywne rezerwacje tej samej ładowarki w nachodzących przedziałach `[start, end)`. W przeciwieństwie do sprawdzania w kodzie działa też przy dwóch równoległych żądaniach. Przedziały są półotwarte, więc 10:00–12:00 i 12:00–14:00 nie kolidują.
6. **Reguły terminu w jednej funkcji.** Start o pełnej godzinie albo wpół do, nie w przeszłości, najwyżej 30 dni naprzód, 1–6 pełnych godzin. Każde naruszenie ma własny kod błędu (422), który interfejs tłumaczy na komunikat.
7. **Konta zamiast anonimowych rezerwacji.** „Moje rezerwacje” wymagają tożsamości, więc jest rejestracja e-mailem i hasłem oraz sesja w ciasteczku `HttpOnly`. Wybrana zamiast JWT, bo wylogowanie i blokadę konta da się wymusić od razu. Dla oceniających jest konto demo na jedno kliknięcie.
8. **Niepełne dane i awarie Carbon Intensity** (pytanie z FAQ). Każdy dzień ma liczbę dostępnych i oczekiwanych półgodzin, a interfejs oznacza dzień niepełny. Odpowiedź API jest trzymana 10 minut. Gdy API nie działa, aplikacja pokazuje ostatnie dane z oznaczeniem, że są nieaktualne. Gdy danych nie ma wcale, pokazuje czytelny błąd.
9. **Hosting na darmowych planach.** Vercel przekazuje `/api/*` do Rendera, więc przeglądarka rozmawia z jedną domeną, a ciasteczko sesji nie jest blokowane jako ciasteczko z obcej domeny (robi tak m.in. Safari). Początkowo serwer miał stać na VPS w Oracle Cloud z Coolify, ale Oracle nie miał wolnych maszyn.

## Testy: co i dlaczego

Ok. 1230 testów jednostkowych i 280 integracyjnych. CI (GitHub Actions) uruchamia je przy każdym pushu razem z lintem, typecheckiem i buildem, a Render wdraża backend dopiero po zielonym CI. Testy są deterministyczne: zegar jest podmieniany, a prawdziwa sieć jest wyłączona (fałszywy klient Carbon Intensity w api, MSW w web).

1. **Obliczenia energii**, bo tu błąd jest niewidoczny: zły procent wygląda równie wiarygodnie jak dobry. Testy liczą na zapisanej prawdziwej odpowiedzi API i porównują z wynikami policzonymi niezależnie od kodu ([tabele](docs/DECISIONS.md#testy)). Do tego przypadki, których w tej odpowiedzi nie ma: zmiana czasu, dziury w danych, remisy, okno przez północ, zaokrąglenia.
2. **Reguły rezerwacji i brak nakładania**, bo konflikt terminów to najgorsze, co może spotkać kierowcę. Testy integracyjne działają na prawdziwym Postgresie (Testcontainers), także z dwoma równoległymi żądaniami o ten sam termin: przechodzi dokładnie jedno.
3. **Kontrakt API**: statusy, kształt błędów, sesje i uprawnienia. Z tego samego API korzystają web i CLI.
4. **Ścieżki użytkownika w web** (Testing Library + MSW): rezerwacja, anulowanie, komunikat dla każdego kodu błędu. Testy szukają elementów po rolach i nazwach, tak jak czytnik ekranu, więc pilnują też dostępności.

## Dodatki od siebie

- **PL / EN**, tryb jasny i ciemny, **3 motywy kolorystyczne**, układ na telefon.
- **Wykres dnia co pół godziny** i porównanie trzech dni przy miksie.
- **Porównanie okna z ładowaniem od razu** i wykres czystej energii w kolejnych 48 godzinach.
- **Najczystsze wolne okno konkretnej ładowarki**, które pomija jej rezerwacje.
- **Mapa ładowarek** i sortowanie od najbliższej.
- **Kalendarz miesiąca i tygodnia** z zajętością ładowarki.
- **Eksport rezerwacji** do kalendarza (.ics) i CSV.
- **E-maile**: potwierdzenie rezerwacji i przypomnienie przed startem.
- **Potwierdzanie przybycia** lokalizacją albo kodem z ekranu ładowarki oraz blokada rezerwacji po 3 nieobecnościach.
- **Panel admina**: ruch API, dziennik zdarzeń na żywo, rezerwacje, blokowanie kont, e-maile do użytkowników.
- **CLI** z tymi samymi funkcjami co aplikacja.
- **Swagger** z przykładami wszystkich odpowiedzi błędów.
- **Dostępność**: obsługa klawiaturą, opisy dla czytników ekranu, test kontrastu kolorów we wszystkich motywach.

## Wdrożenie

Push na `main` wdraża frontend na Vercelu od razu, a backend na Renderze po zielonym CI. Kontener api przy starcie najpierw migruje bazę. Konfiguracja: [`render.yaml`](render.yaml), [`apps/api/Dockerfile`](apps/api/Dockerfile), [`apps/web/vercel.json`](apps/web/vercel.json).

| Zmienna api | Opis |
|---|---|
| `DATABASE_URL` | connection string Neona (wymagana) |
| `CORS_ORIGIN` | adres frontendu (wymagana) |
| `RESEND_API_KEY`, `MAIL_FROM` | wysyłka e-maili; bez klucza e-maile trafiają tylko do logów |
| `CRON_SECRET` | sekret harmonogramu; ten sam musi być w sekretach GitHub Actions, inaczej przypomnienia nie wychodzą, a nieobecności nie są oznaczane |
| `APP_URL` | adres aplikacji w linkach w e-mailach; domyślnie pierwszy `CORS_ORIGIN` |

Ładowarki i konto demo wstawia się z własnego komputera: `DATABASE_URL="…" pnpm --filter @ev/api db:seed`. Przypomnienia i nieobecności obsługuje zadanie GitHub Actions co 15 minut (`.github/workflows/reminders.yml`).

## Ograniczenia

- Bez własnej domeny Resend dostarcza e-maile tylko na adres właściciela konta Resend. Harmonogram GitHub Actions bywa opóźniony.
- Nie ma limitu prób logowania, resetu hasła ani drugiego składnika logowania dla admina.
- Nie ma testów end-to-end w prawdziwej przeglądarce. Wysyłkę e-maili, lokalizację na telefonie i wybudzanie api na Renderze sprawdza się ręcznie.
- Prognoza sięga ok. 48 godzin, więc „pojutrze” jest zwykle niepełne.
