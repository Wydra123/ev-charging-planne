---
description: Commituje zmiany bieżącego zadania z komunikatem Conventional Commits (bez pushowania).
argument-hint: "[opcjonalny komunikat commita]"
disable-model-invocation: true
allowed-tools: Bash(git status *) Bash(git diff *) Bash(git add *) Bash(git commit *) Bash(git log *)
---

Zacommituj zmiany bieżącego zadania.

1. Uruchom `git status --short` i `git diff --stat`. Jeśli widzisz pliki niezwiązane z bieżącym zadaniem albo takie, które nie powinny trafić do repo (`.env`, sekrety, `dist/`, `coverage/`, zrzuty z testów) — zatrzymaj się i zapytaj.
2. Komunikat: `$ARGUMENTS`, jeśli podany. W przeciwnym razie ten zaproponowany w podsumowaniu zadania. Format: Conventional Commits, po angielsku, tryb rozkazujący, temat ≤ 72 znaki; opcjonalne body z „dlaczego”; stopka `Refs: T…`.
3. Dodaj wyłącznie pliki zadania (konkretne ścieżki, nie `git add -A` na ślepo) i wykonaj `git commit`.
4. Pokaż `git log --oneline -3`.
5. **Nie pushuj.** Nie zaczynaj kolejnego zadania.
