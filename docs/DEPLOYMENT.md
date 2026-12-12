# Wdrożenie

```
przeglądarka ──► https://<projekt>.vercel.app                  (Vercel)
                   ├─ /api/*  ──proxy──► https://ev-charging-planne.onrender.com  (Render: obraz Docker z api)
                   │                         └──► Neon (PostgreSQL 17)
                   └─ reszta  ──► statyczny build Vite (apps/web)
```

| Element | Gdzie działa | Konfiguracja w repo |
|---|---|---|
| Frontend | Vercel (statyczny build) | [`apps/web/vercel.json`](../apps/web/vercel.json) |
| Backend | Render, web service z Dockera (plan darmowy, Frankfurt) | [`render.yaml`](../render.yaml), [`apps/api/Dockerfile`](../apps/api/Dockerfile) |
| Baza | Neon (PostgreSQL 17, Frankfurt) | — |

**Dlaczego Vercel przekazuje `/api/*` do Rendera.** Sesja to ciasteczko `ev_session` z `SameSite=Lax` (D-152). Gdyby przeglądarka wołała `*.onrender.com` bezpośrednio ze strony na `*.vercel.app`, byłyby to dwie różne witryny i przeglądarka nie dołączyłaby ciasteczka — logowanie by nie działało. Dzięki proxy przeglądarka rozmawia tylko z adresem Vercela, a ciasteczko należy do tej samej witryny co strona. Dlatego frontend woła `/api` zawsze na adresie, z którego został otwarty (D-181) — działa tak samo pod domeną produkcyjną, aliasem gałęzi i adresem pojedynczego wdrożenia — a adres Rendera jest wpisany tylko w `rewrites` w `vercel.json`. Web na Vercelu nie ma żadnej zmiennej z adresem api.

Decyzje: D-50 (architektura), D-168 (Render + Vercel), D-110 i D-130 (health), D-142 (migracje przy starcie). Odłożony wariant z własnym serwerem: [`DEPLOYMENT-COOLIFY.md`](DEPLOYMENT-COOLIFY.md).

## Zmienne środowiskowe

| Zmienna | Gdzie | Kiedy | Wartość / przykład | Uwagi |
|---|---|---|---|---|
| `DATABASE_URL` | Render (api) | runtime | `postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require` | z Neon, połączenie **bez** poolingu (host bez `-pooler`), **z** `sslmode=require`; sekret |
| `CORS_ORIGIN` | Render (api) | runtime | `https://<projekt>.vercel.app` | adres frontendu, bez `/` na końcu; kilka — po przecinku. Przeglądarka i tak woła api przez proxy na swoim adresie, więc CORS zostaje tylko dla innych konfiguracji |
| `NODE_ENV` | Render (api) | runtime | `production` | ustawia `render.yaml` (i `Dockerfile`); włącza m.in. `Secure` w ciasteczku |
| `PORT` | Render (api) | runtime | `3000` | ustawia `render.yaml`; Render kieruje ruch na ten port |
| `RESEND_API_KEY` | Render (api) | runtime | `re_…` | klucz [Resend](https://resend.com) do wysyłki maili (krok 6); bez niego maile trafiają tylko do logów; sekret |
| `MAIL_FROM` | Render (api) | runtime | `EV Charging Planner <przypomnienia@twoja-domena.pl>` | nadawca; domyślnie testowy `onboarding@resend.dev`, który dostarcza tylko na adres właściciela konta Resend (krok 6) |
| `CRON_SECRET` | Render (api) **i** GitHub (sekret Actions) | runtime | wynik `openssl rand -hex 32` | wspólny sekret zadania przypomnień, min. 16 znaków, w obu miejscach ta sama wartość; bez niego endpoint odrzuca każde wywołanie; sekret |
| `APP_URL` | Render (api) | runtime | `https://<projekt>.vercel.app` | adres aplikacji w linkach w mailach; domyślnie pierwszy `CORS_ORIGIN`, więc zwykle niepotrzebna |
| `API_ORIGIN` | GitHub (zmienna Actions) | przy każdym przebiegu | `https://ev-charging-planne.onrender.com` | adres api dla zadania przypomnień; ustaw tylko, jeśli Render nadał inny niż domyślny w [`reminders.yml`](../.github/workflows/reminders.yml) |

Sekrety wpisujemy tylko w panelach Render i Vercel, nigdy do repo. Api nie ma żadnych zmiennych potrzebnych przy buildzie, a web na Vercelu nie ma żadnych. Jeśli w projekcie Vercela została stara `VITE_API_URL`, aplikacja już jej nie czyta — można ją usunąć.

## Przed startem

- Kod jest wypchnięty na GitHub, a ostatni przebieg **Actions → CI** jest zielony.
- Konta w [Neon](https://neon.tech), [Render](https://render.com) i [Vercel](https://vercel.com) (najprościej logowanie przez GitHub).
- Ustal nazwę projektu na Vercelu — od niej zależy adres `https://<projekt>.vercel.app`, potrzebny już w kroku 2 (sprawdź w kroku 3.7, czy Vercel nie nadał innego: nazwa bywa zajęta). Dalej ten adres to `<web>`.

## 1. Neon — baza danych

1. **New Project**: nazwa np. `ev-charging-planner`, **Postgres 17**, region **AWS Europe Central 1 (Frankfurt)**.
2. Na stronie projektu: **Connect** → baza `neondb` → **wyłącz „Connection pooling”** (połączenie bezpośrednie: api ma własną pulę, a migracje przy starcie kontenera potrzebują zwykłego połączenia).
3. Skopiuj connection string. Musi zawierać `sslmode=require` (Neon dodaje to sam). To jest `DATABASE_URL`.

## 2. Render — api

1. **New → Blueprint** → połącz GitHub i wybierz to repozytorium, gałąź `main`. Render znajdzie [`render.yaml`](../render.yaml) i pokaże usługę `ev-charging-api` (Docker, plan Free, Frankfurt).
2. Render poprosi o zmienne oznaczone w pliku jako sekrety:
   - `DATABASE_URL` — z kroku 1,
   - `CORS_ORIGIN` — `<web>`, np. `https://<projekt>.vercel.app`.
3. **Apply**. Pierwszy build trwa kilka minut. Potem kontener najpierw wykonuje migracje bazy — w **Logs** pierwsza linia aplikacji to `Database migrations are up to date.` — a dopiero potem startuje serwer (patrz [Migracje bazy](#migracje-bazy)).
4. Sprawdź adres usługi (na górze jej strony). W tym projekcie to `https://ev-charging-planne.onrender.com` — adres `ev-charging-api.onrender.com` należy do obcej usługi. **Jeśli Render nadał inny**, popraw `destination` pierwszego wpisu `rewrites` w [`apps/web/vercel.json`](../apps/web/vercel.json) i wypchnij zmianę. Inaczej Vercel wysyła zapytania api, także logowanie, pod cudzy adres.
5. Otwórz `https://ev-charging-planne.onrender.com/api/health`:
   ```json
   { "status": "ok", "db": "ok", "version": "0.0.0" }
   ```
   `"db": "error"` → sprawdź `DATABASE_URL` (patrz [Problemy](#problemy)).

Co jest już ustawione w `render.yaml`:

- **Health check** `/api/health/live` — sprawdza, czy proces żyje, bez zapytania do bazy (D-130). Render woła go co kilka sekund; gdyby pytał bazę, Neon nigdy by nie zasnął i darmowy limit obliczeń skończyłby się przed końcem miesiąca. Stan bazy pokazuje `/api/health`.
- **Auto-deploy po zielonym CI** (`autoDeployTrigger: checksPass`): push na `main` wdraża api dopiero, gdy przejdzie GitHub Actions.
- **Filtr ścieżek** (`buildFilter`): commity zmieniające tylko frontend lub dokumentację nie przebudowują api.

## 3. Vercel — web

1. **Add New → Project** → zaimportuj to repozytorium.
2. **Project Name**: nazwa ustalona na początku (np. `ev-charging-planner`).
3. **Root Directory**: `apps/web`. Framework (Vite) wykryje się sam; komendy instalacji i builda Vercel bierze z [`vercel.json`](../apps/web/vercel.json) (pnpm z lockfile, tylko web i `packages/shared`) — nie zmieniaj ich w panelu.
4. **Environment Variables**: żadnych — frontend woła `/api` na swoim adresie, a `vercel.json` przekazuje to do Rendera.
5. **Deploy**.
6. **Settings → General**: **Node.js Version** ustaw **26.x** (jak w `.nvmrc`), jeśli jest inna. Przy **Root Directory** zostaw włączone „Include files outside the root directory in the Build Step” — build potrzebuje `packages/shared` i lockfile z katalogu głównego.
7. **Settings → Domains**: sprawdź, jaką domenę produkcyjną nadał Vercel — to `<web>`. Wpisz ją w `CORS_ORIGIN` (Render → **Environment**; zapis wdraża api ponownie). Nazwa projektu może być zajęta przez kogoś innego (wtedy Vercel dopisze coś do domeny), więc nie zakładaj adresu z góry.

Kolejne wdrożenia frontendu dzieją się same po pushu na `main`. Vercel **nie czeka** na wynik CI (Render czeka), więc przez kilka minut nowy frontend może rozmawiać ze starym api — zmiany w API muszą być wstecznie zgodne.

Co robi `vercel.json`:

- `/api/*` → proxy do Rendera (wyżej: dlaczego). Nagłówek `x-vercel-enable-rewrite-caching: 0` wyłącza cache Vercela dla odpowiedzi api — zależą od zalogowanego użytkownika.
- Każda inna ścieżka → `index.html`, żeby odświeżenie np. `/login` nie dawało 404 (trasy obsługuje React Router w przeglądarce).
- `/assets/*` (pliki z hashem w nazwie) — cache na rok.

## 4. Ładowarki i konto demo (seed) — raz, po pierwszym wdrożeniu

Darmowy plan Rendera nie ma terminala w kontenerze, więc seed uruchamiamy **z własnego komputera** na bazie Neon (w sklonowanym repo, po `pnpm install`):

```bash
# bash
DATABASE_URL="<connection string z Neon>" pnpm --filter @ev/api db:seed
```

```powershell
# PowerShell
$env:DATABASE_URL="<connection string z Neon>"; pnpm --filter @ev/api db:seed; Remove-Item Env:DATABASE_URL
```

Zmienna z powłoki ma pierwszeństwo przed lokalnym `apps/api/.env`. Wynik:

```
Seeded 5 chargers.
Seeded the demo account with 5 reservations.
```

Seed jest idempotentny (upsert po kodzie ładowarki, D-51; konto demo po e-mailu, D-157): ponowne uruchomienie aktualizuje dane ładowarek, odświeża konto demo (patrz [Konto demo](#konto-demo)) i nie rusza rezerwacji innych użytkowników. Sprawdź `<web>/api/chargers` — lista 5 ładowarek.

## 5. Checkpoint

Otwórz `<web>` (najlepiej w oknie incognito i na telefonie):

1. Strona pokazuje miks energii: kartę **„Najczystszy dzień”** i trzy dni (**Dziś, Jutro, Pojutrze**) z procentem czystej energii. Znaczy to, że proxy Vercela działa, a api pobiera prognozę z Carbon Intensity API. Pierwsze otwarcie po przerwie może trwać do minuty (patrz [Darmowe plany](#darmowe-plany-usypianie-i-limity)).
2. **Zaloguj się → „Wejdź na konto demo”** wpuszcza do aplikacji jako Kasia Dąbrowska, a odświeżenie strony nie wylogowuje. Znaczy to, że ciasteczko sesji przechodzi przez proxy.
3. `<web>/api/health` → `"db": "ok"`.

## 6. Przypomnienia e-mail — Resend i GitHub Actions

Przypomnienie przed rezerwacją (D-190–D-194) wysyła api, ale samo nie ma zegara: na darmowym planie Render usypia usługę, więc nic nie działałoby w tle. Co 15 minut wywołuje je zadanie [`reminders.yml`](../.github/workflows/reminders.yml) w GitHub Actions — `POST /api/internal/reminders/run` z nagłówkiem `X-Cron-Secret`. Api wysyła wtedy wszystkie przypomnienia, których czas już minął, i odpowiada np. `{"sent":2,"failed":0}`. Zaraz potem to samo zadanie woła `POST /api/internal/no-shows/run` (ten sam nagłówek): rezerwacje bez potwierdzonego przybycia 15 minut po starcie dostają status „nieobecność”, ładowarka wraca do puli, a konto z 3 nieobecnościami w 30 dni nie może przez 7 dni robić nowych rezerwacji (D-198); odpowiedź np. `{"marked":1,"blocked":0}`. Bez tego kroku aplikacja działa, tylko przypomnienia nie wychodzą, a nieobecności nie są oznaczane.

1. **Resend.** Załóż konto w [Resend](https://resend.com) → **API Keys → Create API Key**, uprawnienie **Sending access**. Klucz (`re_…`) to `RESEND_API_KEY`; Resend pokazuje go tylko raz.
   - **Tryb testowy** (bez własnej domeny): nie ustawiaj `MAIL_FROM` — nadawcą jest `onboarding@resend.dev`. Resend dostarcza wtedy maile **tylko na adres, na który założono konto Resend**. Żeby zobaczyć przypomnienie, załóż w aplikacji konto na ten sam adres. Maile do innych adresów Resend odrzuca, a api zapisuje to w logach i ponawia próbę przy kolejnych przebiegach, aż rezerwacja się zacznie.
   - **Własna domena**: **Domains → Add Domain**, dodaj u rejestratora domeny rekordy DNS, które pokaże Resend (SPF i DKIM), i poczekaj na **Verified**. Potem `MAIL_FROM`, np. `EV Charging Planner <przypomnienia@twoja-domena.pl>` — adres musi być w zweryfikowanej domenie.
2. **Sekret zadania.** Wygeneruj losową wartość `CRON_SECRET`:
   ```bash
   openssl rand -hex 32
   ```
   ```powershell
   -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })
   ```
3. **Render → `ev-charging-api` → Environment**: dodaj `RESEND_API_KEY` i `CRON_SECRET`, w razie potrzeby `MAIL_FROM` (i `APP_URL`, jeśli linki w mailach mają prowadzić gdzie indziej niż pierwszy `CORS_ORIGIN`). **Save** wdraża api ponownie. Klucz Resend ustaw najpóźniej razem z sekretem: bez klucza api „wysyła” przypomnienia tylko do logów i drugi raz już ich nie wyśle. `render.yaml` wymienia te zmienne, ale Render pyta o nie tylko przy tworzeniu Blueprintu — w istniejącej usłudze wpisz je ręcznie.
4. **GitHub → repozytorium → Settings → Secrets and variables → Actions**: **New repository secret** `CRON_SECRET` — ta sama wartość co w Renderze. Jeśli adres usługi na Renderze jest inny niż `https://ev-charging-planne.onrender.com`, dodaj w zakładce **Variables** zmienną `API_ORIGIN` z tym adresem.
5. **Sprawdzenie**: **Actions → Reminders → Run workflow**. W logu kroku „Call the internal endpoints” są odpowiedzi api, np. `reminders: {"sent":0,"failed":0}` i `no-shows: {"marked":0,"blocked":0}`. Potem w aplikacji: konto na adres z trybu testowego (albo dowolny przy własnej domenie), **Moje konto → Powiadomienia** — 30 min przed startem, rezerwacja zaczynająca się za 35–60 minut. Mail przychodzi przy pierwszym przebiegu po czasie przypomnienia.

Ręcznie, bez GitHuba:

```bash
curl -X POST https://ev-charging-planne.onrender.com/api/internal/reminders/run \
  -H "X-Cron-Secret: <CRON_SECRET>" -H "Content-Type: application/json" --data '{}'
```

Warto wiedzieć:

- **Spóźnienie.** Zadanie startuje co 15 minut, a GitHub w godzinach dużego ruchu uruchamia zadania z harmonogramu z opóźnieniem, czasem kilkunastominutowym. Przypomnienie może więc przyjść później niż wybrane wyprzedzenie (przy „30 min przed startem” — nawet kilka minut przed startem). Przypomnień, których czas minął, a rezerwacja jeszcze się nie zaczęła, api nie gubi: wyśle je przy najbliższym przebiegu.
- **Nieobecności tylko świeże.** Zadanie oznacza rezerwacje, które zaczęły się od 15 minut do 2 godzin 15 minut wcześniej. Jeśli przez dłuższy czas nie działało, starsze rezerwacje zostają, jak były — nikt nie dostaje nieobecności (ani blokady) za przerwę w zadaniu; dotyczy to też rezerwacji sprzed wprowadzenia potwierdzania przybycia. Konto demo nigdy nie jest blokowane (korzystają z niego wszyscy odwiedzający).
- **Bez podwójnych maili.** Każde przypomnienie api najpierw rezerwuje w bazie (D-192), więc dwa przebiegi naraz, ponowienie `curl` czy ręczne wywołanie nie wyślą go dwa razy. Konto demo nie dostaje przypomnień (jego adres jest przykładowy).
- **Wyłączanie.** Bez sekretu `CRON_SECRET` w GitHubie zadanie kończy się od razu z adnotacją „not set”. Na stałe: **Actions → Reminders → ⋯ → Disable workflow**. GitHub sam wyłącza zadania z harmonogramem w repozytorium publicznym po 60 dniach bez commitów — wtedy włącz je tym samym menu.

## Darmowe plany: usypianie i limity

- **Render** usypia usługę po 15 minutach bez ruchu z zewnątrz; pierwsze żądanie po przerwie budzi ją ok. minuty (proxy Vercela czeka do 120 s). Darmowe 750 godzin w miesiącu wystarcza na jedną usługę działającą bez przerwy. Render może też zrestartować usługę w dowolnej chwili — api trzyma w pamięci tylko licznik ruchu z ostatniej minuty i listę ostatnich żądań dla panelu admina (D-204), więc restart gubi najwyżej to.
- **Neon** usypia bazę po 5 minutach bez zapytań; obudzenie trwa ułamek sekundy. Darmowy plan ma miesięczny limit obliczeń (CU-h, zużycie w **Billing / Usage**); po jego wyczerpaniu baza stoi do następnego miesiąca. Dlatego nic nie powinno pytać bazy w kółko — stąd health check bez bazy.
- **Zadanie przypomnień (krok 6)** woła api co 15 minut, więc api prawie nie zasypia (to nadal jedna usługa, mieści się w 750 godzinach), a każdy przebieg budzi Neona, który zasypia dopiero po 5 minutach. Baza działa wtedy mniej więcej jedną trzecią doby. Sprawdzaj zużycie w **Billing / Usage**; gdyby limit się kończył, zmień `cron` w `reminders.yml` na rzadszy (np. `*/30 * * * *`) — przypomnienia będą wtedy przychodzić z większym opóźnieniem.
- **Opcjonalnie, żeby api nie zasypiało** (np. na czas oceny): w [UptimeRobot](https://uptimerobot.com) albo [Better Stack](https://betterstack.com) monitor HTTP(S) co 5 minut na `https://ev-charging-planne.onrender.com/api/health/live`, z powiadomieniem mailem. Ten adres nie dotyka bazy, więc Neon dalej zasypia. **Nie** monitoruj tak `/api/health` — budziłby bazę co 5 minut i zużył limit Neona.

## Podglądy (preview deployments)

Vercel buduje podgląd dla każdej gałęzi i pull requesta. Podgląd woła `/api` na swoim adresie, a `vercel.json` przekazuje to do **produkcyjnego** api na Renderze (D-181) — podgląd działa, ale na prawdziwych danych: rezerwacje zrobione w podglądzie są w produkcyjnej bazie, a zmiany api z gałęzi nie są w nim widoczne (api wdraża się tylko z `main`).

## Konto demo

Przycisk „Wejdź na konto demo” (ekran logowania, T5.4a) loguje na jedno wspólne konto (`POST /api/auth/demo`, D-157). Tworzy je seed z kroku 4: Kasia Dąbrowska, `kasia.demo@example.com`, hasło losowe i nikomu nieznane, 3 nadchodzące rezerwacje i 2 minione (jedna anulowana). Godziny rezerwacji liczone są od chwili uruchomienia seeda.

Odwiedzający mogą anulować te rezerwacje i zmienić motyw, a z czasem nadchodzące rezerwacje stają się minionymi. Żeby przywrócić konto do stanu początkowego (np. przed oceną), uruchom seed jeszcze raz, tak jak w kroku 4.

Seed usuwa rezerwacje konta demo, tworzy je od nowa i przywraca domyślny motyw. Jeśli ktoś inny zajął już ładowarkę w tym czasie, ta jedna rezerwacja jest pomijana: wynik to wtedy np. `Seeded the demo account with 4 reservations (1 skipped: the charger was taken).`

## Konto admina

Panel admina (`/admin`) widzi tylko konto z rolą `ADMIN` (D-148). Rolę nadaje się ręcznie w bazie — w aplikacji nie ma na to przycisku, więc nikt nie zostanie adminem przez rejestrację:

1. Załóż zwykłe konto w aplikacji (ekran logowania → **Rejestracja**).
2. W Neonie otwórz **SQL Editor** (baza `neondb`, gałąź produkcyjna) i wykonaj, z adresem tego konta:

   ```sql
   UPDATE users SET role = 'ADMIN' WHERE email = 'twoj.adres@example.com';
   ```

   Wynik `UPDATE 1` znaczy, że konto ma rolę. `UPDATE 0` — nie ma konta z tym adresem (adres zapisuje się małymi literami).

3. Wyloguj się i zaloguj ponownie albo odśwież stronę — rola jest czytana przy każdym żądaniu, więc nie trzeba nowej sesji.

Odebranie roli: to samo z `role = 'USER'`. Konto demo nie powinno być adminem — korzystają z niego wszyscy odwiedzający. Lokalnie zamiast Neona: `docker compose exec db psql -U ev ev` i to samo polecenie.

## Migracje bazy

Każdy start kontenera api to `node dist/database/migrate.js && exec node dist/main.js` (`CMD` w [`apps/api/Dockerfile`](../apps/api/Dockerfile), D-142). Na darmowym planie Rendera to jedyne miejsce na migracje — nie ma tam osobnego kroku przed wdrożeniem.

- Migracje to pliki SQL z [`apps/api/src/database/migrations`](../apps/api/src/database/migrations), wykonywane migratorem Drizzle w jednej transakcji. Już wykonane są pomijane (lista w tabeli `drizzle.__drizzle_migrations`), więc restart kontenera nic nie zmienia.
- **Nieudana migracja** (np. zły `DATABASE_URL`, błąd w SQL): w logach `Database migration failed: …`, kontener kończy się kodem 1, serwer nie startuje, nowa wersja nie przechodzi health checku i Render oznacza wdrożenie jako nieudane, a ruch dalej obsługuje poprzednia wersja. Transakcja jest wycofana, więc baza zostaje w poprzednim stanie.
- Wystarcza przy **jednej instancji** api. Przy kilku równoległych startach migracje trzeba by przenieść do osobnego kroku wdrożenia.

**Tylko migracje wstecznie zgodne.** Przez chwilę działają naraz stara wersja api (stary kod, już nowa baza) i nowa. Dlatego jedna migracja może tylko **dodawać**: nową tabelę, nową kolumnę z wartością domyślną albo `NULL`, nowy indeks. Zmiana nazwy lub usunięcie kolumny/tabeli to dwa wdrożenia: najpierw kod, który przestaje jej używać (i ewentualnie zapisuje do nowej), dopiero w następnym wdrożeniu migracja, która ją usuwa.

## Problemy

| Objaw | Przyczyna i rozwiązanie |
|---|---|
| Baner „Nie możemy połączyć się z serwerem”, a `<web>/api/health` zwraca 404 albo `ROUTER_EXTERNAL_TARGET_ERROR` | Adres Rendera w `rewrites` w `vercel.json` nie zgadza się z adresem usługi (krok 2.4) albo api nie działa — sprawdź **Logs** w Renderze. |
| Biała strona, w konsoli `VITE_API_ORIGIN must be the API origin…` | Na Vercelu ustawiono `VITE_API_ORIGIN` — usuń ją i zrób **Redeploy**. Na Vercelu frontend nie potrzebuje adresu api. |
| Logowanie się udaje, ale zaraz (albo po odświeżeniu) znowu jest ekran logowania | Przeglądarka nie zapisała ciasteczka, bo frontend woła api pod innym adresem niż strona (inna witryna, `SameSite=Lax`), a nie przez proxy. Tak było, gdy `VITE_API_URL` wskazywała Rendera; od D-181 frontend jej nie czyta. Na Vercelu nie ustawiaj `VITE_API_ORIGIN`. W DevTools → **Network** odpowiedź logowania ma wtedy przy `Set-Cookie` ostrzeżenie o `SameSite`. |
| Pierwsze otwarcie trwa ok. minuty | Render budził uśpioną usługę — normalne na darmowym planie (patrz [Darmowe plany](#darmowe-plany-usypianie-i-limity)). |
| Zamiast miksu „Prognoza jest chwilowo niedostępna” | Api nie może pobrać danych z Carbon Intensity API (`503 UPSTREAM_UNAVAILABLE`, D-16). Sprawdź `<web>/api/energy/mix` i logi api; przy awarii po stronie Carbon Intensity wystarczy poczekać. |
| `/api/health` zwraca `"db": "error"` | Zły `DATABASE_URL`, brak `sslmode=require` albo wyczerpany limit obliczeń Neona. Szczegóły w logach api: `Database check failed: …`. |
| Api nie startuje, w logach `Invalid environment configuration` | Brakuje zmiennej albo ma zły format — komunikat wymienia, której. |
| Api nie startuje, w logach `Database migration failed: …` | Przyczyna jest w nawiasie: np. `password authentication failed` → zły `DATABASE_URL`; błąd SQL → popraw migrację w nowym commicie. Poprzednia wersja działa dalej, baza jest bez zmian. |
| Render: wdrożenie kończy się przekroczeniem czasu health checku | Api nie słucha na porcie z `PORT` albo `/api/health/live` nie odpowiada — sprawdź logi startu. |
| Push na `main` nie wdraża api | CI na tym commicie nie przeszło (`checksPass`) albo commit nie zmienia plików z `buildFilter` w `render.yaml`. Ręcznie: **Manual Deploy**. |
| Build na Vercelu: `ERR_PNPM_OUTDATED_LOCKFILE` | `pnpm-lock.yaml` nie pasuje do `package.json` — uruchom lokalnie `pnpm install` i wypchnij lockfile. |
| **Actions → Reminders** kończy się błędem `401` (`reminders:` albo `no-shows:` w logu) | `CRON_SECRET` w GitHubie i w Renderze się różnią albo w Renderze go nie ma (krok 6). Po zmianie w Renderze poczekaj na ponowne wdrożenie. |
| **Actions → Reminders** kończy się przekroczeniem czasu albo `502` | Render budził usługę dłużej niż kilka prób `curl` albo api nie działa — sprawdź **Logs** w Renderze. Następny przebieg wyśle zaległe przypomnienia. |
| Przypomnienia nie przychodzą, a zadanie kończy się sukcesem | `"sent":0` — nie było przypomnień do wysłania: sprawdź w Moich rezerwacjach linię „Przypomnienie …” i w Moim koncie, czy powiadomienia są włączone. `"failed":` więcej niż 0 — w logach api `Reminder of reservation … not sent: …`: zwykle tryb testowy Resend i adres inny niż właściciela konta (krok 6.1) albo zły `RESEND_API_KEY`. Bez `RESEND_API_KEY` api tylko zapisuje w logach `Not sent (no RESEND_API_KEY): …` i liczy takie przypomnienie jako wysłane. |
| Strona działa, ale lista ładowarek jest pusta | Nie był uruchomiony seed (krok 4). |
| „Wejdź na konto demo”: `404 NOT_FOUND`, „The demo account is not set up.” | Nie był uruchomiony seed (krok 4). |

## Lokalny test obrazu api

Ten sam obraz, który buduje Render, z bazą z `docker compose`:

```bash
docker compose up -d --wait db

docker build -f apps/api/Dockerfile -t ev-api .
docker run --rm -p 3100:3000 \
  -e DATABASE_URL=postgres://ev:ev@host.docker.internal:5432/ev \
  -e CORS_ORIGIN=http://localhost:5173 \
  ev-api
# pierwsza linia logu: „Database migrations are up to date.”
# w drugim terminalu: curl http://localhost:3100/api/health/live
#                     curl http://localhost:3100/api/health    → "db":"ok"
#                     docker ps   → kolumna STATUS pokazuje „(healthy)”
```

Frontend z tym api: tymczasowo ustaw w `apps/web/.env.local` `VITE_API_ORIGIN=http://localhost:3100` i uruchom `pnpm --filter @ev/web dev` (logowanie działa, bo `localhost:5173` i `localhost:3100` to ta sama witryna). Bez tej zmiennej serwer Vite przekazuje `/api` do `http://localhost:3000`, czyli do api z `pnpm dev`.

Jeśli repo leży w folderze OneDrive, a część plików jest „tylko w chmurze”, `docker build` może przerwać się błędem `invalid file request`. Wtedy zbuduj z kopii: `git clone . ../ev-build && cd ../ev-build`.
