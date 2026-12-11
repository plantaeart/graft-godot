# {{TITLE}}

A Godot 4 game built with the Graft **Graft Godot**: the specs are the source of truth of what the game does, and every change starts with its spec.

- Read `specs/INDEX.md` first: it is the map of the game. `just spec show <code>` gives a spec in full.
- Every change follows the Graft's rules: analysis, grill, **spec first, then stop until the user accepts it**, tests red, code green, `just verify`, hand-over. Never commit unless the user asks.
- `just verify` is the gate (import, scripts, lint, unit, scene, e2e). Godot exits with code 0 on script errors: trust the gate, which reads the output, not a bare `godot` run.
- GUT tests live in `test/unit`, `test/scene` and `test/e2e`, named after the test codes of their spec: `func test_t_god_UNIT_001_...`. Leave `tests/` alone: it is the folder the Godot AI plugin scans with its own runner.
- The skills, the spec tool and the gate are the Graft's (`{{GRAFT}}`): in AFE, load the Graft `graft-godot` in the chat; in omp or Claude Code, open the harness at the Graft root and name this folder.
