# Contributing

1. Branch from `main`; one change per PR.
2. Run `just selftest` (needs `godot`, node, python3 with Pillow and NumPy, `uvx`; `just setup` tells what is missing). CI runs the same tests with a pinned Godot.
3. Skills describe a tool by what it does, never by a version ("observed on the installed X; re-check after an upgrade").
4. Commit message: one line, `type: summary` (`feat`, `fix`, `refactor`, `chore`, `docs`).
5. Fill the PR template (WHAT / HOW). `main` takes squash or rebase merges once the checks are green.

Never commit a token, a key or a `.env`.
