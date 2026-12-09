---
description: Wykonuje jedno zadanie z docs/PLAN.md (następne nieodhaczone albo wskazane ID) według zasad z CLAUDE.md, z planem przed kodem i stopem przed commitem.
argument-hint: "[ID zadania, np. T2.4] [go]"
disable-model-invocation: true
---

Wykonaj **jedno** zadanie z `docs/PLAN.md`.

Argumenty: `$ARGUMENTS`
- Jeśli zawierają ID (np. `T2.4`) — wykonaj to zadanie. W przeciwnym razie weź pierwsze nieodhaczone zadanie, które nie jest oznaczone `[ręczne]`.
- Jeśli zawierają słowo `go` — po przedstawieniu planu kontynuuj bez czekania na akceptację (o ile nie masz pytań).

Kroki:

1. Przeczytaj zadanie oraz wskazane w nim wymagania (`R-…`) z `docs/REQUIREMENTS.md` i decyzje (`D-…`) z `docs/DECISIONS.md`. Jeśli repozytorium istnieje, sprawdź `git status --short` — jeśli są niezacommitowane zmiany z poprzedniego zadania, zatrzymaj się i zapytaj, co z nimi zrobić.
2. Przedstaw plan:
   - cel zadania jednym zdaniem,
   - pliki do utworzenia / zmiany,
   - podejście (2–4 punkty),
   - testy, które dodasz,
   - pytania, jeśli coś nie jest rozstrzygnięte w `docs/DECISIONS.md`.
3. Czekaj na „ok” (chyba że jest `go` i nie masz pytań).
4. Zaimplementuj **wyłącznie** zakres zadania (zasady z sekcji „Sposób pracy” w `CLAUDE.md`).
5. Uruchom `pnpm lint`, `pnpm typecheck` i testy dotkniętych pakietów (`pnpm test:int`, jeśli zadanie dotyka bazy). Napraw błędy.
6. Odhacz zadanie (`[x]`) w `docs/PLAN.md`. Nowe decyzje dopisz do „Log decyzji” w `docs/DECISIONS.md`. Problemy spoza zakresu — do „Zauważone po drodze” w `docs/PLAN.md`.
7. Pokaż podsumowanie:
   - **Zrobione:** 2–5 punktów
   - **Jak sprawdzić ręcznie:** komendy albo kliknięcia
   - **Weryfikacja:** wynik lint / typecheck / testów
   - **Zmiany:** `git status --short`
   - **Proponowany commit:** `type(scope): subject` + stopka `Refs: T…`
8. **STOP.** Nie commituj i nie zaczynaj kolejnego zadania.
