# Wdrożenie

```
przeglądarka ──► Vercel (apps/web, statyczny build Vite)
                     │  fetch ${VITE_API_URL}/api/...
                     ▼
                 Render (apps/api, obraz Docker) ──► Neon (PostgreSQL)
```

| Element | Usługa | Konfiguracja w repo |
|---|---|---|
| Frontend | Vercel | [`apps/web/vercel.json`](../apps/web/vercel.json) |
| Backend | Render (Docker, plan free) | [`render.yaml`](../render.yaml), [`apps/api/Dockerfile`](../apps/api/Dockerfile) |
| Baza | Neon (PostgreSQL) | — |

Decyzje: D-50 (wybór usług), D-110 (health zawsze 200), D-111 (`VITE_API_URL`).

## Zmienne środowiskowe

| Zmienna | Gdzie | Przykład | Uwagi |
|---|---|---|---|
| `DATABASE_URL` | Render | `postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require` | z Neon, **z** `sslmode=require` |
| `CORS_ORIGIN` | Render | `https://ev-charging-planner.vercel.app` | adres frontendu, bez `/` na końcu; kilka — po przecinku |
| `NODE_ENV` | Render | `production` | ustawia `render.yaml` |
| `PORT` | Render | — | ustawia Render sam |
| `VITE_API_URL` | Vercel | `https://ev-charging-api.onrender.com` | adres api **bez** `/api` i bez `/` na końcu; wpisywany w build, więc po zmianie trzeba zrobić redeploy |

Sekrety wpisujemy tylko w panelach usług, nigdy do repo.

## Przed startem

- Kod jest wypchnięty na GitHub, a ostatni przebieg **Actions → CI** jest zielony.
- Masz konta w [Neon](https://neon.tech), [Render](https://render.com) i [Vercel](https://vercel.com) (logowanie przez GitHub jest najprostsze).

## 1. Neon — baza danych

1. **New Project**: nazwa np. `ev-charging-planner`, **Postgres 17**, region **AWS Europe Central 1 (Frankfurt)** — ten sam co api na Render.
2. Na stronie projektu: **Connect** → wybierz bazę `neondb` → **wyłącz „Connection pooling”** (bezpośrednie połączenie; api ma własną pulę, a migracje w T3.16 potrzebują zwykłego połączenia).
3. Skopiuj connection string. Musi kończyć się `?sslmode=require` (Neon dodaje to sam). To jest `DATABASE_URL`.

Neon usypia bazę po kilku minutach bezczynności; pierwsze zapytanie po przerwie trwa ok. 1 s — to normalne.

## 2. Render — api

1. **New → Blueprint** → wybierz repozytorium. Render znajdzie `render.yaml` i pokaże usługę `ev-charging-api`.
2. Uzupełnij zmienne oznaczone jako wymagane:
   - `DATABASE_URL` — z kroku 1,
   - `CORS_ORIGIN` — adres frontendu jeszcze nie istnieje, więc **tymczasowo** wpisz `http://localhost:5173` (poprawisz w kroku 4).
3. **Apply** / **Deploy**. Pierwszy build obrazu trwa kilka minut.
4. Gdy status to **Live**, otwórz `https://<nazwa-usługi>.onrender.com/api/health`. Oczekiwany wynik:
   ```json
   { "status": "ok", "db": "ok", "version": "0.0.0" }
   ```
   `"db": "error"` → sprawdź `DATABASE_URL` (patrz [Problemy](#problemy)).
5. Zapisz adres usługi (`https://….onrender.com`) — to `VITE_API_URL`.

Kolejne wdrożenia dzieją się same po pushu na `main`, **po** zielonym CI (`autoDeployTrigger: checksPass`) i tylko gdy zmieniły się pliki api, shared lub konfiguracja root (`buildFilter`).

## 3. Vercel — frontend

1. **Add New → Project** → importuj repozytorium.
2. **Root Directory**: `apps/web` (przycisk **Edit**). Zostaw zaznaczone „Include files outside the root directory” — build potrzebuje `packages/shared`.
3. Framework: **Vite** (wykryty sam). Komend nie zmieniaj — biorą się z `apps/web/vercel.json`.
4. **Environment Variables**: `VITE_API_URL` = adres z kroku 2.5 (bez `/api`, bez `/` na końcu).
5. **Deploy**. Zapisz adres produkcyjny, np. `https://ev-charging-planner.vercel.app`.

Wersja Node: projekt wymaga Node 26 (`engines` w `package.json`). Jeśli build zgłosi niewspieraną wersję, w **Settings → Build and Deployment → Node.js Version** wybierz najnowszą dostępną i daj znać — dopiszemy to do decyzji (frontend to statyczny build, więc wersja Node ma tu małe znaczenie).

## 4. Render — właściwy `CORS_ORIGIN`

1. Render → usługa → **Environment** → `CORS_ORIGIN` = adres z kroku 3.5 (dokładnie: `https://…vercel.app`, bez `/` na końcu).
2. **Save, rebuild and deploy** (zmiana zmiennej wymaga restartu).

Podglądy z gałęzi (preview deployments Vercel) mają inne adresy i nie przejdą CORS — to świadome; produkcyjny adres działa.

## 5. Checkpoint

Otwórz adres z Vercel (najlepiej w oknie incognito i na telefonie). Strona ma pokazać:

> **API: ok · DB: ok**

Po dłuższej przerwie pierwsze wejście może trwać do ok. minuty — darmowy Render usypia usługę (D-50; komunikat dla użytkownika dochodzi w T5.5).

## Problemy

| Objaw | Przyczyna i rozwiązanie |
|---|---|
| „API: niedostępne”, w konsoli przeglądarki `blocked by CORS policy` | `CORS_ORIGIN` na Render nie jest **dokładnie** adresem frontendu (protokół `https`, brak `/` na końcu). Popraw i zrestartuj usługę. |
| „API: niedostępne”, w zakładce Network żądanie wisi długo | Render budzi uśpioną usługę (do ~1 min). Odśwież po chwili. |
| Biała strona, w konsoli `VITE_API_URL must be the API origin…` | Brak lub zły `VITE_API_URL` w Vercel. Popraw i zrób **Redeploy** (zmienna jest wpisywana w build). |
| „API: niedostępne”, żądanie idzie na zły adres | `VITE_API_URL` wskazuje inną usługę albo ma `/api` na końcu. Popraw i zrób **Redeploy**. |
| „DB: błąd” | Zły `DATABASE_URL` albo brak `sslmode=require`. Szczegóły w logach Render: `Database check failed: …`. |
| Render: deploy nie startuje po pushu | CI nie jest zielone (`checksPass`) albo zmiana dotyczy tylko plików spoza `buildFilter`. Ręcznie: **Manual Deploy**. |
| Api nie startuje, w logach `Invalid environment configuration` | Brakuje zmiennej albo ma zły format — komunikat wymienia, której. |

## Lokalny test obrazu api

Ten sam obraz co na Render, z bazą z `docker compose`:

```bash
docker compose up -d --wait db
docker build -f apps/api/Dockerfile -t ev-api .
docker run --rm -p 3100:10000 -e PORT=10000 \
  -e DATABASE_URL=postgres://ev:ev@host.docker.internal:5432/ev \
  -e CORS_ORIGIN=http://localhost:5173 \
  ev-api
# w drugim terminalu: curl http://localhost:3100/api/health
```
