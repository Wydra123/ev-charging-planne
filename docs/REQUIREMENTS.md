# Wymagania (z treści zadania Codibly IT Academy 2026/27)

Skrót treści zadania z identyfikatorami, do których odwołują się zadania w `PLAN.md` i README. Oryginał (PDF) ma pierwszeństwo, gdy coś tu jest niejasne.

## Ogólne

- **R-GEN-1** Zrealizowane części: frontend, backend, baza danych + wdrożenie. Bez którejkolwiek zadanie nie jest zaliczone.
- **R-GEN-2** Czytelność: „wyobraź sobie, że projekt po Tobie przejmie inny programista”.
- **R-GEN-3** Decyzje projektowe (istotne) krótko opisane w README — też są oceniane.
- **R-GEN-4** Dodatki ponad wymagania (użyteczność, wygląd, jakość) są punktowane; liczy się kreatywność, jakość wykonania i oryginalność.

## Technologie

- **R-TECH-1** Frontend: TypeScript + React (lub Angular/Vue). Osobna aplikacja.
- **R-TECH-2** Backend: Node.js (lub Spring Boot/.NET). Osobna aplikacja.
- **R-TECH-3** Relacyjna baza danych hostowana w chmurze (np. Neon, Supabase).
- **R-TECH-4** Dwa repozytoria albo monorepo z wyraźnie rozdzielonymi aplikacjami.
- **R-TECH-5** Innych technologii niż z wymagań używać nie wolno (FAQ).

## Dane

- **R-DATA-1** Źródło miksu: Carbon Intensity API, `GET /generation/{from}/{to}` (https://carbonintensity.github.io/api-definitions/?shell#get-generation-from-to).
- **R-DATA-2** Dane są w interwałach 30-minutowych i trzeba to uwzględnić w obliczeniach (3 h = 6 interwałów).
- **R-DATA-3** Czysta energia = biomass, nuclear, hydro, wind, solar. Udział czystej energii = suma udziałów tych źródeł.

## Backend (kształt API — ścieżki, formaty, kody — projektujemy sami)

- **R-BE-1** Miks: dla każdego z 3 dni (dziś, jutro, pojutrze) średni udział każdego źródła i łączny udział czystej energii.
- **R-BE-2** Okno ładowania: wejście = czas w pełnych godzinach 1–6; wynik = najczystszy termin na podstawie prognozy na dwa kolejne dni; okno może przechodzić przez północ; zwracamy datę i godzinę startu, datę i godzinę końca, średni udział czystej energii w oknie.
- **R-BE-3** Więcej niż jedna ładowarka; min. 3 przykładowe (nazwa/oznaczenie + lokalizacja) zapisane w bazie, np. skryptem inicjalizującym; lista ładowarek dostępna z API.
- **R-BE-4** Użytkownik rezerwuje konkretną ładowarkę na wybrany termin, ogląda swoje rezerwacje i może je anulować.
- **R-BE-5** Rezerwacja nie może zaczynać się w przeszłości; trwa 1–6 pełnych godzin; termin wybiera użytkownik (nie musi być najczystszym oknem).
- **R-BE-6** Terminy tej samej ładowarki nie mogą się nakładać; różne ładowarki mogą być zarezerwowane w tym samym czasie.
- **R-BE-7** Rezerwacje trwale zapisane w bazie.

## Frontend

- **R-FE-1** Miks 3 dni pokazany tak, by szybko było widać, jak wygląda i który dzień jest najczystszy (forma wizualizacji dowolna).
- **R-FE-2** Okno: użytkownik podaje 1–6 h i dostaje czytelny wynik (początek, koniec, udział czystej energii).
- **R-FE-3** Wybór ładowarki i utworzenie rezerwacji.
- **R-FE-4** Lista rezerwacji z możliwością anulowania.
- **R-FE-5** Widok kalendarza z zarezerwowanymi terminami.
- **R-FE-6** Zrozumiałe komunikaty, gdy coś pójdzie nie tak (np. termin ładowarki zajęty).

## Testy, wdrożenie, oddanie

- **R-TEST-1** Testy części backendowej i frontendowej; w README uzasadnienie, co jest najważniejsze do przetestowania i dlaczego.
- **R-DEPLOY-1** Aplikacja dostępna online (np. Render, Netlify, Vercel, Fly.io); baza w chmurze.
- **R-DOC-1** Oddajemy: link do repo, dostęp do wdrożonej aplikacji, README (uruchomienie lokalne, najważniejsze decyzje, lista dodatków).

## FAQ

- **R-FAQ-1** Aplikacja ma sensownie obsłużyć sytuację, gdy API nie zwróci wszystkich oczekiwanych przedziałów (niepełny dzień, brak części slotów). Chwilowa niedostępność API nie obniża oceny.
- **R-FAQ-2** Oceniany jest stan repo i wdrożenia z chwili oddania.

## Pomysły na dodatki podane w zadaniu (nie są wymagane)

Tryb jasny/ciemny · layout responsywny · PL i EN · eksport rezerwacji do kalendarza lub CSV · własne wykresy/zestawienia (porównanie dni, zmiana udziału czystej energii w czasie).

## Obserwacje z prawdziwego API (2026-12-09, ok. 13:40 UTC)

Zapytanie `GET https://api.carbonintensity.org.uk/generation/2026-12-09T00:00Z/2026-12-12T00:00Z` → zapisane w `docs/fixtures/carbon-generation-2026-12-09.json`:

- Zwrócono **127** slotów zamiast 144.
- **Pierwszy slot to `2026-12-08T23:30Z → 2026-12-09T00:00Z`** — API dokłada przedział kończący się w punkcie `from`. Trzeba go odfiltrować.
- **Dane kończą się na `2026-12-11T15:00Z`** — prognoza sięga ok. 48 h w przód, więc „pojutrze” jest zwykle niepełne (tu 30 z 48 slotów).
- Sumy `perc` w slocie wahają się od 99,8 do 100,1 (zaokrąglenia po stronie API).
- Kolejność paliw w `generationmix`: biomass, coal, imports, gas, nuclear, other, hydro, solar, wind.
