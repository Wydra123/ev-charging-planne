# Wdrożenie na VPS z Coolify (odłożone)

> **Nieaktualne na razie.** Aplikacja jest wdrażana na Render + Vercel + Neon:
> [`DEPLOYMENT.md`](DEPLOYMENT.md). Wariant z Coolify jest odłożony (D-168), bo przy tworzeniu
> projektu nie było wolnych maszyn. Pliki, których używa (`apps/web/Dockerfile`,
> `apps/web/nginx.conf`), zostają w repo bez zmian; poniższa instrukcja jest taka, jaka była.

```
przeglądarka ──► https://ev.<domena>      (apps/web: nginx ze statycznym buildem Vite)
      │
      └────────► https://api.ev.<domena>  (apps/api: Node + NestJS) ──► Neon (PostgreSQL)

Oba kontenery działają na jednym VPS z Coolify; HTTPS i routing domen robi proxy Coolify (Traefik).
```

| Element | Gdzie działa | Konfiguracja w repo |
|---|---|---|
| Frontend | VPS, Coolify (obraz Docker) | [`apps/web/Dockerfile`](../apps/web/Dockerfile), [`apps/web/nginx.conf`](../apps/web/nginx.conf) |
| Backend | VPS, Coolify (obraz Docker) | [`apps/api/Dockerfile`](../apps/api/Dockerfile) |
| Baza | Neon (PostgreSQL 17, Frankfurt) | — |

Oba obrazy buduje się z **katalogu głównego repo** (potrzebują lockfile i `packages/shared`).
Decyzje: D-50 (architektura), D-110 i D-130 (health), D-111 (`VITE_API_ORIGIN`), D-131 (obrazy i Coolify).

## Zmienne środowiskowe

| Zmienna | Aplikacja | Kiedy | Przykład | Uwagi |
|---|---|---|---|---|
| `VITE_API_ORIGIN` | web | **build** | `https://api.ev.example.com` | adres api **bez** `/api` i bez `/` na końcu; wpisywany w bundle, więc po zmianie trzeba zbudować obraz od nowa |
| `DATABASE_URL` | api | runtime | `postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require` | z Neon, **z** `sslmode=require`; sekret |
| `CORS_ORIGIN` | api | runtime | `https://ev.example.com` | adres frontendu, bez `/` na końcu; kilka — po przecinku |
| `NODE_ENV` | api | runtime | `production` | ustawia już `Dockerfile` |
| `PORT` | api | runtime | `3000` | domyślnie 3000; nie trzeba ustawiać |

Sekrety wpisujemy tylko w panelu Coolify, nigdy do repo. Api nie ma żadnych zmiennych potrzebnych przy buildzie, a web żadnych w runtime.

## Przed startem

- Kod jest wypchnięty na GitHub, a ostatni przebieg **Actions → CI** jest zielony.
- Masz: VPS z Ubuntu LTS (min. 2 GB RAM, Coolify zaleca 2 vCPU), domenę z dostępem do DNS i konto w [Neon](https://neon.tech).
- W przykładach domena to `example.com` — podstaw własną.

## 1. Serwer

Region najlepiej Frankfurt (tam jest baza Neon).

1. **Logowanie tylko kluczem SSH.** Dodaj swój klucz publiczny przy tworzeniu serwera (albo do `~/.ssh/authorized_keys`). Sprawdź, że logowanie kluczem działa, i dopiero wtedy w `/etc/ssh/sshd_config` ustaw `PasswordAuthentication no`, a potem `sudo systemctl restart ssh`.
2. **Otwarte porty: tylko 22, 80, 443.**
   - Zaporę ustaw **w panelu dostawcy** (security list / firewall chmury). Uwaga: porty wystawione przez Dockera omijają `ufw`, więc sam `ufw` nie wystarczy.
   - **Oracle Cloud:** potrzebne są dwie rzeczy — reguły w **Security List** (lub NSG) sieci VCN **oraz** zapora w systemie (obraz Ubuntu od Oracle ma restrykcyjne reguły `iptables`; dodaj 80 i 443, np. `sudo iptables -I INPUT 6 -p tcp -m multiport --dports 80,443 -j ACCEPT` i `sudo netfilter-persistent save`).
3. **Automatyczne łatki bezpieczeństwa:**
   ```bash
   sudo apt update && sudo apt install -y unattended-upgrades
   sudo dpkg-reconfigure -plow unattended-upgrades
   ```

## 2. Coolify

1. Instalacja (na serwerze, jako użytkownik z `sudo`):
   ```bash
   curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash
   ```
2. Panel działa na porcie 8000, który **nie** jest otwarty na świat. Otwórz go przez tunel SSH:
   ```bash
   ssh -L 8000:localhost:8000 <użytkownik>@<ip-serwera>
   ```
   i wejdź na `http://localhost:8000`. Pierwsze wejście tworzy konto administratora — **mocne, unikalne hasło** (najlepiej z menedżera haseł), potem włącz 2FA w profilu.
3. Opcjonalnie panel pod własną domeną: rekord `A` `coolify.example.com` → IP serwera, w **Settings** ustaw **Instance's Domain** na `https://coolify.example.com`. Wtedy panel jest dostępny przez HTTPS bez tunelu.
4. **Notifications → Email**: skonfiguruj wysyłkę (SMTP lub Resend) i włącz powiadomienia o nieudanych wdrożeniach i problemach z serwerem.
5. **Servers → localhost → Configuration**: włącz automatyczne czyszczenie Dockera (**Docker Cleanup**) — stare obrazy po każdym wdrożeniu szybko zapełniają dysk.
6. **Settings → Auto Update**: wyłącz; Coolify aktualizujemy ręcznie (patrz [Aktualizacje](#aktualizacje)).

## 3. Domeny

U operatora DNS dodaj dwa rekordy `A` wskazujące na IP serwera:

| Rekord | Aplikacja |
|---|---|
| `ev.example.com` | web |
| `api.ev.example.com` | api |

Certyfikaty HTTPS (Let's Encrypt) wystawia Coolify sam, gdy domena wskazuje na serwer i port 80 jest otwarty.

## 4. Neon — baza danych

1. **New Project**: nazwa np. `ev-charging-planner`, **Postgres 17**, region **AWS Europe Central 1 (Frankfurt)**.
2. Na stronie projektu: **Connect** → baza `neondb` → **wyłącz „Connection pooling”** (bezpośrednie połączenie; api ma własną pulę, a migracje przy starcie kontenera potrzebują zwykłego połączenia).
3. Skopiuj connection string. Musi kończyć się `?sslmode=require` (Neon dodaje to sam). To jest `DATABASE_URL`.

Neon usypia bazę po kilku minutach bezczynności; pierwsze zapytanie po przerwie trwa ok. 1 s — to normalne. Darmowy plan ma miesięczny limit czasu obliczeń (CU-h): zużycie widać w **Billing / Usage**.

## 5. Aplikacje w Coolify

1. **Sources → + Add → GitHub App**: utwórz aplikację GitHub i daj jej dostęp tylko do tego repozytorium.
2. **Projects → + Add** (np. `ev-charging-planner`) → środowisko `production`.

### api

1. **+ New → Private Repository (with GitHub App)** → repozytorium, gałąź `main`.
2. **Build Pack: Dockerfile**. **Base Directory** `/`, **Dockerfile Location** `/apps/api/Dockerfile`.
3. **Domains**: `https://api.ev.example.com`. **Ports Exposes**: `3000`. **Ports Mappings**: zostaw puste — ruch idzie przez proxy Coolify, kontener nie potrzebuje portu na hoście.
4. **Environment Variables**: `DATABASE_URL` (z kroku 4) i `CORS_ORIGIN` = `https://ev.example.com`. Obie tylko w runtime — **odznacz** „Build Variable” / „Available at Buildtime”, żeby sekret nie trafił do warstw obrazu.
5. **Health Checks**: włącz, ścieżka `/api/health/live`, port `3000`. Ten endpoint nie dotyka bazy (D-130), więc awaria Neona nie restartuje api.
6. **Deploy**. Kontener najpierw wykonuje migracje bazy — w logach (**Logs**) pierwsza linia to `Database migrations are up to date.` — a dopiero potem startuje serwer (patrz [Migracje bazy](#migracje-bazy)). Sprawdź `https://api.ev.example.com/api/health`:
   ```json
   { "status": "ok", "db": "ok", "version": "0.0.0" }
   ```
   `"db": "error"` → sprawdź `DATABASE_URL` (patrz [Problemy](#problemy)).
7. **Ładowarki i konto demo (seed) — raz, po pierwszym wdrożeniu.** W aplikacji api otwórz **Terminal**, wybierz działający kontener i wpisz:
   ```bash
   node dist/database/seed.js
   ```
   Wynik:
   ```
   Seeded 5 chargers.
   Seeded the demo account with 5 reservations.
   ```
   Kontener ma już `DATABASE_URL`, więc nic więcej nie trzeba podawać. Seed jest idempotentny (upsert po kodzie ładowarki, D-51; konto demo po e-mailu, D-157): ponowne uruchomienie aktualizuje dane ładowarek, odświeża konto demo (patrz [Konto demo](#konto-demo)) i nie rusza rezerwacji innych użytkowników. Sprawdź `https://api.ev.example.com/api/chargers` — lista 5 ładowarek.

### web

1. **+ New → Private Repository (with GitHub App)** → to samo repozytorium, gałąź `main`.
2. **Build Pack: Dockerfile**. **Base Directory** `/`, **Dockerfile Location** `/apps/web/Dockerfile`.
3. **Domains**: `https://ev.example.com`. **Ports Exposes**: `8080` (nginx działa bez roota, więc nie na 80). **Ports Mappings**: puste.
4. **Environment Variables**: `VITE_API_ORIGIN` = `https://api.ev.example.com` jako **Build Variable** / „Available at Buildtime” (w runtime nie jest potrzebna). Bez niej build kończy się błędem `Build argument VITE_API_ORIGIN is required`.
5. **Health Checks**: włącz, ścieżka `/`, port `8080`.
6. **Deploy**.

Kolejne wdrożenia dzieją się same po pushu na `main` (webhook GitHub App). Coolify **nie czeka** na wynik CI, więc na `main` trafia tylko kod z zielonym CI. Żeby nie przebudowywać obu aplikacji przy każdej zmianie, w **Watch Paths** można wpisać np. dla api `apps/api/**`, `packages/shared/**`, `pnpm-lock.yaml`, a dla web `apps/web/**`, `packages/shared/**`, `pnpm-lock.yaml`.

Podczas wdrożenia stary kontener działa, dopóki nowy nie przejdzie health checku — dlatego migracje muszą być wstecznie zgodne (patrz [Migracje bazy](#migracje-bazy)).

## 6. Monitoring

W [UptimeRobot](https://uptimerobot.com) albo [Better Stack](https://betterstack.com) dodaj dwa monitory HTTP(S) z powiadomieniem mailem:

| Monitor | Adres | Uwagi |
|---|---|---|
| api | `https://api.ev.example.com/api/health/live` | odpowiada, dopóki proces żyje |
| web | `https://ev.example.com/` | |

Opcjonalnie trzeci monitor typu „keyword” na `https://api.ev.example.com/api/health` ze słowem `"db":"ok"` — wykryje awarię bazy (ten endpoint zawsze zwraca 200, D-110).

## 7. Checkpoint

Otwórz `https://ev.example.com` (najlepiej w oknie incognito i na telefonie). Strona ma pokazać miks energii: kartę **„Najczystszy dzień”** i trzy dni (**Dziś, Jutro, Pojutrze**) z procentem czystej energii. To znaczy, że web łączy się z api (CORS i `VITE_API_ORIGIN` są dobre), a api pobiera prognozę z Carbon Intensity API. Bazę sprawdza `https://api.ev.example.com/api/health` (krok 6 sekcji api): `"db": "ok"`.

## Konto demo

Przycisk „Wejdź na konto demo” (ekran logowania, T5.4a) loguje na jedno wspólne konto (`POST /api/auth/demo`, D-157). Tworzy je seed z kroku 7: Kasia Dąbrowska, `kasia.demo@example.com`, hasło losowe i nikomu nieznane, 3 nadchodzące rezerwacje i 2 minione (jedna anulowana). Godziny rezerwacji liczone są od chwili uruchomienia seeda.

Odwiedzający mogą anulować te rezerwacje i zmienić motyw, a z czasem nadchodzące rezerwacje stają się minionymi. Żeby przywrócić konto do stanu początkowego (np. przed oceną), uruchom seed jeszcze raz w terminalu kontenera api:

```bash
node dist/database/seed.js
```

Seed usuwa rezerwacje konta demo, tworzy je od nowa i przywraca domyślny motyw. Jeśli ktoś inny zajął już ładowarkę w tym czasie, ta jedna rezerwacja jest pomijana: wynik to wtedy np. `Seeded the demo account with 4 reservations (1 skipped: the charger was taken).`

## Migracje bazy

Każdy start kontenera api to `node dist/database/migrate.js && exec node dist/main.js` (`CMD` w [`apps/api/Dockerfile`](../apps/api/Dockerfile), D-142):

- Migracje to pliki SQL z [`apps/api/src/database/migrations`](../apps/api/src/database/migrations), wykonywane migratorem Drizzle w jednej transakcji. Już wykonane są pomijane (lista w tabeli `drizzle.__drizzle_migrations`), więc restart kontenera nic nie zmienia.
- **Nieudana migracja** (np. zły `DATABASE_URL`, błąd w SQL): w logach `Database migration failed: …`, kontener kończy się kodem 1, serwer nie startuje, nowy kontener nie przechodzi health checku i Coolify zostawia stary. Transakcja jest wycofana, więc baza zostaje w poprzednim stanie.
- Wystarcza przy **jednej instancji** api. Przy kilku równoległych startach migracje trzeba by przenieść do osobnego kroku wdrożenia.

**Tylko migracje wstecznie zgodne.** Przez chwilę działają naraz stary kontener (stary kod, już nowa baza) i nowy. Dlatego jedna migracja może tylko **dodawać**: nową tabelę, nową kolumnę z wartością domyślną albo `NULL`, nowy indeks. Zmiana nazwy lub usunięcie kolumny/tabeli to dwa wdrożenia: najpierw kod, który przestaje jej używać (i ewentualnie zapisuje do nowej), dopiero w następnym wdrożeniu migracja, która ją usuwa.

## Aktualizacje

- **System:** łatki bezpieczeństwa instaluje `unattended-upgrades`. Co jakiś czas: `sudo apt update && sudo apt upgrade` i restart, jeśli system o to prosi (`/var/run/reboot-required`).
- **Coolify:** ręcznie z panelu (powiadomienie o nowej wersji), najlepiej gdy nic nie jest wdrażane. Przed aktualizacją przejrzyj changelog.
- **Obrazy bazowe** (`node:26-alpine`, `nginx-unprivileged:alpine`): pobierają się przy każdym buildzie; żeby wziąć łatki bez zmian w kodzie, zrób **Redeploy**.
- **Przed oddaniem projektu** i aż do oceny nie aktualizuj serwera ani Coolify i nie wypychaj na `main` (T8.3).

## Problemy

| Objaw | Przyczyna i rozwiązanie |
|---|---|
| Baner „Nie możemy połączyć się z serwerem”, w konsoli przeglądarki `blocked by CORS policy` | `CORS_ORIGIN` w api nie jest **dokładnie** adresem frontendu (protokół `https`, brak `/` na końcu). Popraw i zrób **Restart** api. |
| Biała strona, w konsoli `VITE_API_ORIGIN must be the API origin…` albo żądania idą na zły adres | Zły `VITE_API_ORIGIN` w web (np. z `/api` na końcu). Popraw i zrób **Redeploy** (zmienna jest wpisywana w build). |
| Build web: `Build argument VITE_API_ORIGIN is required` | `VITE_API_ORIGIN` nie jest oznaczona jako zmienna buildu. |
| Zamiast miksu „Prognoza jest chwilowo niedostępna” | Api nie może pobrać danych z Carbon Intensity API (`503 UPSTREAM_UNAVAILABLE`, D-16), np. serwis ma awarię albo serwer nie ma wyjścia do internetu. Sprawdź `https://api.ev.example.com/api/energy/mix` i logi api; przy awarii po stronie Carbon Intensity wystarczy poczekać. |
| `/api/health` zwraca `"db": "error"` | Zły `DATABASE_URL` albo brak `sslmode=require`. Szczegóły w logach api: `Database check failed: …`. |
| Api nie startuje, w logach `Invalid environment configuration` | Brakuje zmiennej albo ma zły format — komunikat wymienia, której. |
| Api nie startuje, w logach `Database migration failed: …` | Przyczyna jest w nawiasie: np. `password authentication failed` → zły `DATABASE_URL`; błąd SQL → popraw migrację w nowym commicie. Stary kontener działa dalej, baza jest bez zmian. |
| Strona działa, ale lista ładowarek jest pusta | Nie był uruchomiony seed (krok 7 w sekcji api). |
| „Wejdź na konto demo”: `404 NOT_FOUND`, „The demo account is not set up.” | Nie był uruchomiony seed (krok 7 w sekcji api). |
| Coolify: wdrożenie wisi, a potem jest wycofane | Health check nie przechodzi: sprawdź port (`3000` api, `8080` web) i ścieżkę w **Health Checks**. |
| Brak certyfikatu HTTPS / błąd certyfikatu | Rekord DNS nie wskazuje jeszcze na serwer albo port 80 jest zamknięty (Let's Encrypt go potrzebuje). |
| Strona nie odpowiada wcale | Porty 80/443 zamknięte w panelu dostawcy (Oracle: także `iptables` w systemie, krok 1.2). |

## Lokalny test obrazów

Te same obrazy co na serwerze, z bazą z `docker compose`:

```bash
docker compose up -d --wait db

docker build -f apps/api/Dockerfile -t ev-api .
docker run --rm -p 3100:3000 \
  -e DATABASE_URL=postgres://ev:ev@host.docker.internal:5432/ev \
  -e CORS_ORIGIN=http://localhost:8100 \
  ev-api
# pierwsza linia logu: „Database migrations are up to date.”
# w drugim terminalu: curl http://localhost:3100/api/health/live
#                     docker ps   → kolumna STATUS pokazuje „(healthy)”
#                     docker exec <id-kontenera> node dist/database/seed.js

docker build -f apps/web/Dockerfile --build-arg VITE_API_ORIGIN=http://localhost:3100 -t ev-web .
docker run --rm -p 8100:8080 ev-web
# http://localhost:8100 → miks energii: karta „Najczystszy dzień” i trzy dni
```

Jeśli repo leży w folderze OneDrive, `docker build` może przerwać się błędem `invalid file request` (pliki „tylko w chmurze”). Wtedy zbuduj z kopii: `git clone . ../ev-build && cd ../ev-build`.
