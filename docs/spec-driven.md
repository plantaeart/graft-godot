# Spec-driven development

The spec says what the game does; the tests prove it; the code follows. Read `specs/INDEX.md` to know a game without re-deriving it from its code, and change a spec before you change behavior. Method for agents: skill `afe-godot-spec` (`.agents/skills/afe-godot-spec`). This page is the concept and the decisions.

## The loop

```text
read INDEX -> analysis -> grill -> SPEC (draft -> approved) -> tests (red) -> code (green) -> SPEC implemented -> index -> verify
```

The accepted spec is the plan the user signs off. The check turns "the spec and the tests agree" into a gate (`just spec check`), so a spec cannot claim behavior no test proves, and a test code cannot exist for no spec.

Three kinds of work (feature, refactor, bug) share this one gate: spec, **stop**, the user accepts (or asks to refine it, then stop again), tests red, code green. Writing the spec ends the agent's work until the user has accepted it: nothing else is written before.

## Files

| Path                                 | Is                                                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `specs/spec-template.json`           | the rules of one game: spec types, statuses and transitions, test kinds, sections and their order                 |
| `specs/<type>/S-GOD-<TYPE>-NNN.md`   | one spec = one capability (3 to 10 rules)                                                                         |
| `specs/INDEX.md`                     | generated, small enough to read whole: counts by type and status, one row per spec (code, title, status, summary) |
| `specs/TESTS.md`                     | generated: every test code, the file that defines it and the specs that name it (open it only to look a code up)  |
| `docs/design/`                       | the design brief: pitch, pillars, story, art direction. Not testable, so never a spec: a spec quotes it           |
| `.agents/skills/afe-godot-spec/scripts/` | the checker and its commands (`just spec ...`): plain node, no dependency; its tests run with `node --test`       |

## Codes

- Spec: `S-GOD-<TYPE>-NNN`. Types (closed set, in the template): GAME, MECH, LVL, UI, ART, AUD, DATA, BUILD. The number is per type, at least 3 digits, **never reused**: a removed spec stays as a tombstone, so a code in an old commit or an agent's memory never points to another spec.
- Test: `T-GOD-<UNIT|SCENE|E2E>-NNN`, the start of a GUT test name (`func test_t_god_UNIT_001_...`): dashes become underscores. UNIT tests a script or resource alone (`test/unit`), SCENE instantiates a scene and drives its nodes (`test/scene`), E2E runs the game as the player gets it (`test/e2e`). A code is defined once, in a file of its kind.

## The chain the check enforces

```text
Rule R / Invariant I  <-  Acceptance A (names what it covers)  <-  test code T (in a test name)
```

- every rule and invariant is covered by at least one acceptance item;
- every acceptance item names at least one test code, and the frontmatter `tests:` is exactly that set;
- an `implemented` spec: every named code is the name of a real test of the right kind, and none is pending;
- every code that opens a test name is named by a spec (no orphan), defined once;
- `refs` (files and docs of the game the spec describes) and `related` specs exist; no live spec relates to a removed one;
- `INDEX.md` and `TESTS.md` equal what the specs generate (`just spec index --check`).

## Status

`draft -> approved -> implemented -> deprecated`, `removed` from anywhere (tombstone). `approved` may plan tests that do not exist yet (test-first); `implemented` may not. An `implemented` spec whose behavior changes goes back to `approved` first, so the check stops asserting what the new behavior no longer is.

## Decisions

- **One spec per capability**, not per rule and not per system: the unit is "what you would describe in one paragraph and prove with a handful of tests".
- **Testable rules only.** Story, mood and art direction are design material: they live in `docs/design/`, where nothing pretends to prove them.
- **Tombstones, not deletion**: a code is never reused.
- **The template is JSON, not YAML**: the tool has no dependency, so it ships nothing to parse YAML with. The trade-off is the missing comments: the `afe-godot-spec` skill documents every key.
- **A lean port of AFE's checker.** Kept: the format, the statuses, the chain, the generated index, `check | index | new | next-test | show | impact | status | remove`. Left out on purpose: the audit (drift, similar titles, unspecified files), the import-graph test selection and the vitest/Playwright runners. A Godot game's whole suite runs in seconds, so `just verify` runs all of it.
