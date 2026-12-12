---
name: godot-verify
description: Use before declaring any change to a Godot game done, and after every fix loop. Runs the deterministic gate (import, scripts, art, lint, unit, scene, e2e: no LLM, no MCP) with `just verify` and reports PASS or FAIL per step with the first failure.
---

# Verify

```sh
just verify <game>                 # from the Graft
just verify                              # inside a game
just --justfile grafts/graft-godot/justfile verify "$PWD/workspace"   # an AFE Dev chat
```

Script: `.agents/skills/godot-verify/scripts/verify.sh`. Needs `godot` on the PATH (or `GODOT=/path/to/godot`), `uvx`, and GUT in the game's `addons/gut` (the scaffold puts it there).

| Step      | What runs                                                                                    | Fails when                                         |
| --------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `import`  | `godot --headless --import`: imports every asset, rebuilds `.godot/` (the build)             | Godot prints a script or engine error              |
| `scripts` | `check_scripts.gd` loads and reloads every script outside `addons/`                          | a script has a parse or type error                 |
| `art`     | `sprite.py --check` on every sprite spec in `assets/source/`: the sheet in `assets/sprites/` is what it renders to | a spec changed without its sheet, or a sheet is missing |
| `lint`    | `gdlint` and `gdformat --check` (gdtoolkit, through `uvx`) on every script outside `addons/` | a rule is broken, or a file is not formatted       |
| `unit`    | GUT on `test/unit`                                                                           | a test fails, or the folder runs nothing           |
| `scene`   | GUT on `test/scene`                                                                          | same                                               |
| `e2e`     | GUT on `test/e2e`, then a smoke run of the main scene (thirty frames, headless)              | a test fails, or the game prints an error at start |

## Running it

- The gate stops at the first failure and prints its first lines and the path of the full log. Fix the cause, never the test (unless the test is wrong), and run it again.
- `--no-e2e` is the loop between edits; the full gate is required before a hand-over.
- One test by its code is the TDD loop: `just test T-GOD-UNIT-004` inside a game, `just test <game> T-GOD-UNIT-004` from the Graft (the same as `just verify <game> --only unit --grep T-GOD-UNIT-004`).
- A test folder that does not exist yet is "no tests yet". One that exists and runs nothing fails the gate: never create an empty `test/` folder.
- `--only import,art,lint` runs the given steps only.

## What it does not cover

- How the game looks and feels: headless mode renders nothing. The user plays the game; for a picture, run it with a display (`godot --path . --write-movie frame.png --quit-after 3`) and read the PNG.
- Third-party code: `addons/` is neither swept nor linted.
- Exports and builds: those need export templates and are a release step (`godot-version`).

## Traps

- Godot exits 0 on script errors, and GUT exits 0 when it finds nothing to run: never trust a bare `godot` run, the gate reads the output.
- A step that hangs is killed after ten minutes and fails.
- gdformat and gdlint are fetched by `uvx` on the first run (about two seconds, then cached): a lint step that fails with a network error is not a code problem.
