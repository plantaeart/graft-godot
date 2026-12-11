---
name: godot-spec
description: Use before changing what a Godot game does (new feature, refactor, bug fix), and whenever a spec, a spec code (S-GOD-...), a test code (T-GOD-...) or specs/INDEX.md of a game is involved. Spec-driven development for games - read the specs, write or update the spec first, the user accepts it, then tests and code; `just spec check` is the gate.
---

# Specs (spec-driven development)

The spec says what the game does; the tests prove it; the code follows. Read `specs/INDEX.md` to know the game without re-deriving it from its code, and change a spec before you change behavior. The concept (the loop, the chain the check enforces, the statuses) is in the Graft's `docs/spec-driven.md`.

## Where things are

| What                            | Where                                                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A spec                          | `specs/<type dir>/S-GOD-<TYPE>-NNN.md` in the game                                                                 |
| The rules                       | `specs/spec-template.json` of the game: types, statuses, sections, test kinds. Change it there, never in the tool  |
| The generated map               | `specs/INDEX.md` (one row per spec) and `specs/TESTS.md` (every test code): never edit them, run `just spec index` |
| The tool                        | the Graft's `.agents/skills/godot-spec/scripts/spec.ts`: plain node, no dependency                                 |
| The tests                       | `test/unit`, `test/scene`, `test/e2e` of the game (GUT): how to write them is the `godot-testing` skill            |
| The design brief (not testable) | `docs/design/` of the game: pitch, pillars, story, art direction. A spec quotes it, it never replaces it           |

## Commands

The game folder comes first; inside a game, its own `justfile` adds it.

- From the Graft: `just spec <game> check`
- Inside a game (its `justfile` calls the Graft): `just spec check`
- In an AFE Dev chat: `just --justfile grafts/graft-godot/justfile spec "$PWD/workspace" check`

| `just spec ...`                                       | Does                                                                                                  |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `check`                                               | validates everything; exit 1 with `file:line rule message` per problem (the gate)                     |
| `index [--check]`                                     | regenerates `specs/INDEX.md` and `specs/TESTS.md`; `--check` exits 1 unless both are current          |
| `new <TYPE> "<title>"`                                | the next spec of a type, as a draft                                                                   |
| `next-test <UNIT\|SCENE\|E2E>`                        | the next free test code of a kind                                                                     |
| `show <code>`                                         | the spec in full, plus a line per related spec                                                        |
| `impact [path...]`                                    | specs whose `refs` cover the paths (default: files changed in git)                                    |
| `status <code> <status>`                              | moves a spec along the lifecycle; refused when the transition is not allowed or the game has problems |
| `remove <code> --reason "..." [--replaced-by <code>]` | turns the spec into a tombstone; prints the tests no other spec names (delete them)                   |

## A spec

```md
---
code: S-GOD-MECH-001
title: The player runs and jumps # 80 characters at most
type: MECH # equals the TYPE in the code
status: implemented # draft | approved | implemented | deprecated | removed
summary: One line, 140 characters at most.
risk: high # optional: critical | high (none = normal)
refs: # files and docs of the game this spec describes; paths must exist
  - src/player/player.gd
related: # other spec codes
  - S-GOD-GAME-001
tests: # exactly the codes named in Acceptance
  - T-GOD-UNIT-004
---

## Intent

## Rules

- R1 When the player presses jump on the ground, the game shall give the player an upward velocity of 300.

## Invariants

- I1 The player shall never end inside a solid tile.

## Acceptance

- A1 (R1) Given a player on the ground, When jump is pressed, Then its velocity.y is -300 after the next physics frame. [T-GOD-UNIT-004]

## Decisions

- D1 The jump speed is a constant of `player.gd`. Why: ...

## Errors

- The text the player sees when a save file cannot be read.

## Out of scope

- Wall jumps.
```

The frontmatter is flat: `key: value` lines and `- item` lists. Quote a value that holds `: ` or `#`, or that starts with a quote.

Sections come in this order. **Required**: Intent, Rules, Acceptance. Optional, and deleted when nothing applies: Invariants (`I1`: what must never happen), Decisions (`D1`: a choice and why, so nobody undoes it), Errors (free text), Out of scope.

### Types

One spec = one capability (3 to 10 rules), not one rule and not a whole system.

| Type    | Covers                                                                                                   | Folder        |
| ------- | -------------------------------------------------------------------------------------------------------- | ------------- |
| `GAME`  | The game as a whole: vision, scope, core loop, win and lose conditions, project-wide settings            | `specs/game`  |
| `MECH`  | Mechanics and systems: player control, physics rules, combat, inventory, dialogue, procedural generation | `specs/mech`  |
| `LVL`   | Levels and world: layout rules, progression, spawning, difficulty, checkpoints                           | `specs/lvl`   |
| `UI`    | Interface: HUD, menus, prompts, localization                                                             | `specs/ui`    |
| `ART`   | Art and presentation: sprites and their animations, tilesets, palettes, effects, shaders, camera         | `specs/art`   |
| `AUD`   | Audio: music, sound effects, buses and mixing                                                            | `specs/aud`   |
| `DATA`  | Data and persistence: save and load, settings, input mapping, internal file formats                      | `specs/data`  |
| `BUILD` | Deliverables: exports, builds, performance budgets, platform targets, releases                           | `specs/build` |

### Writing rules

- A rule is one testable sentence: `When <trigger>, the game shall <observable result>` / `If <condition>, the game shall <refusal or fallback>`. Observable by a player, a caller or a test (a position, a signal, a file, a scene state), not by reading the code.
- Each Acceptance item names the rules it covers in `( )` and the test codes that prove it in `[ ]`. Every rule and invariant is covered; every item names a test.
- Creative material that no test can prove (story, mood, art direction, level fiction) goes to `docs/design/`; a spec states only what is decided and testable.
- A rule about numbers names the number (300 px/s, 3 lives): the test asserts it.

### Test codes

`T-GOD-<UNIT|SCENE|E2E>-NNN` opens a GUT test name, with underscores: `func test_t_god_UNIT_004_jump_sets_velocity() -> void:`. Get the next free one with `just spec next-test <KIND>`; never reuse a code. A test that starts with `pending("...")` proves nothing: an `implemented` spec cannot name it.

### Status

`draft -> approved -> implemented -> deprecated`, and `removed` from anywhere (a tombstone: the code stays taken, a `reason:` is kept).

| Status        | Means                                 | The check enforces                                                     |
| ------------- | ------------------------------------- | ---------------------------------------------------------------------- |
| `draft`       | being written                         | structure only; `<fill: ...>` placeholders allowed                     |
| `approved`    | the user agreed; tests may be planned | no placeholder, every rule covered, every acceptance item names a test |
| `implemented` | code and tests exist                  | all of the above, and every named test exists and is not pending       |
| `deprecated`  | still true today, going away          | same as implemented                                                    |

An `implemented` spec whose behavior changes goes back to `approved` first (`just spec status <code> approved`).

## Flows

Every change takes one of three flows. They share one gate: **the spec changes first, the user accepts it, only then tests and code.**

| Work     | Spec step                                                                                       | The user accepts                        |
| -------- | ----------------------------------------------------------------------------------------------- | --------------------------------------- |
| Feature  | a new spec (`just spec new`), or new rules in the spec of the capability it extends             | the spec: rules, invariants, acceptance |
| Refactor | the specs `just spec impact` lists: `refs`, `related`, `Decisions` follow the code; no new rule | "no behavior change" and the spec diff  |
| Bug      | add the rule and acceptance item for the case that broke, even if the spec was silent           | the new rule: the intended behavior     |

1. Read `specs/INDEX.md`, then `just spec show <code>` for the specs the change touches (`just spec impact <paths>` lists them from files).
2. Analysis and grilling as usual (`grilling` skill, through the question tool).
3. Spec step, with the **planned test codes** in it (`just spec next-test <KIND>` for each new acceptance item).
4. **STOP.** Show the spec, planned tests included, to the user through the question tool (the full rules and acceptance, not a summary), and stop there: no test, no code, until the user explicitly accepts the spec. An approved plan is not the spec's approval. The user may ask to refine it: change it, show it again, stop again.
5. `just spec status <code> approved`. Tests (`godot-testing`): write each planned test with its code, run it red for the expected reason, implement, run it green.
6. `just spec status <code> implemented`, `just spec index`, then the gate (`godot-verify`: `just verify`).

## Check errors

| Rule                                                                                     | Fix                                                                                                        |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `frontmatter`, `code-format`, `type-mismatch`, `file-name`, `file-dir`, `duplicate-code` | the header must match the template, the file name and folder, and the code must be unique                  |
| `section-missing`, `section-unknown`, `section-order`, `section-empty`                   | the section list and order above                                                                           |
| `item-format`, `item-duplicate`                                                          | `- R1 text`, `- A1 (R1, I1) text [T-...]`, ids unique within the section                                   |
| `uncovered`                                                                              | a rule or invariant no acceptance item covers, or an item covering an unknown id                           |
| `no-test`, `tests-mismatch`                                                              | every acceptance item names a test; `tests:` is exactly the set of those codes                             |
| `test-missing`, `test-skipped`                                                           | an `implemented` spec names a test that does not exist or is pending                                       |
| `test-duplicate`, `test-kind`, `test-orphan`                                             | a code is defined once, in a file of its kind (`test/unit`, `test/scene`, `test/e2e`), and named by a spec |
| `ref-missing`, `refs-empty`, `related-missing`, `related-removed`                        | paths and spec codes must exist; no live spec relates to a removed one                                     |
| `placeholder`                                                                            | no `<fill: ...>` outside drafts                                                                            |
| `tombstone`                                                                              | a removed spec keeps a `reason:` and nothing else                                                          |
| `stale-index`                                                                            | `just spec index`                                                                                          |
| `file-unexpected`                                                                        | only spec `.md` files belong in `specs/`                                                                   |

## Fast loop

- Run `just spec check` right after **each** spec edit: a summary over 140 characters or a `refs:` path that does not exist fails late otherwise.
- Reserve test codes in one pass (`just spec next-test <KIND>` gives the next free number; take consecutive ones for a batch) and never reuse one.
- `just spec index` after every change; `stale-index` is the most common avoidable failure.

## Never

- Change behavior without changing its spec in the same change; mark a spec `implemented` on a guess.
- Reuse a spec or test code, hand-edit `specs/INDEX.md` or `specs/TESTS.md`.
- Put a test code in a name without a spec naming it, or name a test that does not exist in an `implemented` spec.
