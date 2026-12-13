# Projekt ekranów — EV Charging Planner

Eksport projektu z Claude Design, stan na 12.12.2026. To wzór wyglądu i zachowania interfejsu, który aplikacja odtwarza. Jedyne świadomie pominięte miejsce to drugi składnik logowania (2FA) w panelu admina — patrz `docs/DECISIONS.md`.

## Co jest w tym folderze

| Ścieżka | Do czego służy |
|---|---|
| `screens/*.png` | Zrzuty całych stron: wygląd do odtworzenia. Szerokości 1440 px (komputer) i 390 px (telefon). |
| `prototype/EV-Charging-Planner-prototyp.html` | Klikalny prototyp do otwarcia w przeglądarce: zachowanie, stany, przejścia. Przycisk „Wszystkie ekrany” w prawym dolnym rogu przełącza ekrany i motywy. |
| `source/*.dc.html` | Źródła ekranów: dokładne teksty, stany, wartości odstępów i logika atrap (w `<script>`). Style są inline — to wzór wartości, nie kod do skopiowania. |
| `source/canvas.json` | Układ projektu, nazwy ekranów i notatki projektowe. |
| `tokens.css` | Kolory (3 motywy × jasny/ciemny), kolory paliw i czcionki jako zmienne CSS, z blokiem `@theme` dla Tailwind 4. |

Kolejność czytania przy jednym ekranie: zrzut ekranu → prototyp (jak działa) → plik `source/` (dokładne teksty i stany) → `tokens.css` (wartości kolorów).

## Ekrany

Trasy są takie same jak w aplikacji. Ekrany spoza wymagań zadania to dodatki opisane w głównym `README.md` (sekcja „Dodatki ponad wymagania”).

| Plik w `source/` | Ekran | Trasa | Zrzuty |
|---|---|---|---|
| `Main.dc.html` | Miks energii (3 dni) | `/` | `01-miks-*` |
| `Okno.dc.html` | Najlepsze okno ładowania | `/window` | `02-okno-ladowania-*` |
| `Rezerwacja.dc.html` | Nowa rezerwacja: mapa, lista ładowarek, kalendarz zajętości | `/reservations/new` | `03-nowa-rezerwacja-*` |
| `Moje.dc.html` | Moje rezerwacje | `/reservations` | `04-moje-rezerwacje-*` |
| `Konto.dc.html` | Moje konto: dane, tryb, motyw, powiadomienia | `/account` | `05-moje-konto-*` |
| `Checkin.dc.html` | Potwierdzenie przybycia | `/reservations/:id/check-in` | `06-potwierdzenie-przybycia-*` |
| `Ladowanie.dc.html` | Rezerwacja potwierdzona (animacja podłączenia) | `/reservations/:id/confirmed` | `07-rezerwacja-potwierdzona-*` |
| `Login.dc.html` | Logowanie i rejestracja | `/login` | `08-logowanie-*` |
| `Email.dc.html` | E-mail z przypomnieniem o rezerwacji (szablon, nie trasa) | — | `09-email-przypomnienie-760` |
| `AdminLogin.dc.html` | Admin: logowanie z 2FA — **2FA odłożone** (D-148), admin loguje się przez `/login` | — | `10-admin-logowanie-*` |
| `Admin.dc.html` | Admin: przegląd, ruch API, usługi, dziennik | `/admin` | `11-admin-przeglad-*` |
| `AdminRezerwacje.dc.html` | Admin: rezerwacje i nieobecności | `/admin/reservations` | `12-admin-rezerwacje-*` |
| `AdminUzytkownicy.dc.html` | Admin: użytkownicy | `/admin/users` | `13-admin-uzytkownicy-*` |

**To nie są osobne ekrany:**
- `MainDark`, `MainSakura`, `MainParyz`, `OknoSakura`, `OknoParyz` — te same ekrany w innym motywie (zrzuty `20-*` do `24-*`).
- `MobileCheckin` — ekran potwierdzenia przybycia przy 390 px.
- `MobileMix`, `MobileOkno` — wczesne makiety telefonu. Przy różnicach wygrywają responsywne strony.

## Wygląd

- **Czcionki:** Bricolage Grotesque (nagłówki), Geist (tekst, przyciski, formularze), Geist Mono (etykiety, godziny, kody). Wszystkie z Google Fonts, mają polskie znaki.
- **Motywy:** Klasyczny (domyślny), Sakura, Paryż — każdy jasny i ciemny. Użytkownik wybiera motyw w „Moje konto”; tryb: jasny, ciemny albo systemowy. Wartości w `tokens.css`.
- **Kolory danych są stałe:** kolory paliw (`--fuel-*`) oraz zielony czystej energii i skala mapy ciepła nie zmieniają się z motywem, żeby wykresy czytało się zawsze tak samo.
- **Responsywność:** strony działają od 320 px. Główne progi w projekcie: 960 px (nawigacja chowa się do menu, układy przechodzą w jedną kolumnę), 560 px i 420 px (drobne zmiany). Strona nigdy nie przewija się w bok; szerokie tabele przewijają się w swoim pudełku.
- **Dostępność:** kontrast tekstu co najmniej 4,5:1 we wszystkich motywach (duże liczby co najmniej 3:1), cele dotyku ≥ 44 px, widoczny fokus (`--focus-ring`), `prefers-reduced-motion` wyłącza animacje.

## Dane w projekcie są przykładowe

W aplikacji wszystko pochodzi z API. W projekcie są atrapy:
- prognoza Carbon Intensity API z 9.12.2026, 13:40 (UK);
- 7 ładowarek (Londyn ×4, Manchester, Edynburg, Bristol) z odległościami liczonymi od lokalizacji demo;
- konto demo „Kasia Dąbrowska” i przykładowe rezerwacje;
- kod przybycia `4821`, kod 2FA admina `123456`, kod zapasowy `7F3K-9QPA` — tylko na potrzeby makiety.

## Notatki projektowe (z projektu)

**Prototyp:** nawigacja przechodzi między ekranami, język w menu, motyw w „Moje konto” i liczba godzin działają, formularz wykrywa konflikty, a „Zarezerwuj i podłącz” prowadzi do animacji podłączenia. Turbiny kręcą się tym szybciej, im większy udział wiatru; pasek okna przesuwa się po prognozie.

**Przypomnienia e-mail:** domyślnie 1 h przed startem (do wyboru 30 min / 1 h / 2 h / 24 h w „Moje konto”). Można je wyłączyć dla pojedynczej rezerwacji (dzwonek w „Moje rezerwacje”) albo przy jej tworzeniu. Wysyłka: harmonogram w samym API co 15 min wysyła należne przypomnienia przez API dostawcy poczty i zaznacza je jako wysłane (bez duplikatów). Odwołane rezerwacje nie dostają maili.

**Panel admina:** tylko rola admin (2FA z projektu odłożone, D-148). Przegląd pokazuje ruch API, stan bazy i usług oraz dziennik zdarzeń na żywo. Z rezerwacji i kont można wysłać e-mail, anulować, poprawić obecność i zablokować konto — każda akcja trafia do dziennika.

**Potwierdzenie przybycia:** od 15 min przed startem do 15 min po starcie użytkownik potwierdza przybycie lokalizacją (≤ 150 m) albo kodem z ekranu ładowarki. Brak potwierdzenia → nieobecność, ładowarka wraca do puli.

## Zasady wdrażania

- Odtwarzaj wygląd z tokenów (`tokens.css`) i komponentów shadcn. Nie kopiuj stylów inline z `source/` 1:1.
- Teksty interfejsu idą do plików tłumaczeń (PL i EN), nie na sztywno do komponentów.
- Projekt pokazuje głównie ekrany z danymi. Stany ładowania, błędu i pustej listy zrób w tym samym stylu — jeśli dla któregoś ekranu nie wiadomo, jak ma wyglądać, zapytaj.
- Po zrobieniu ekranu porównaj go ze zrzutem z `screens/` przy 1440 i 390 px.
