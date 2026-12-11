---
name: godot-testing
description: Use when writing or fixing tests of a Godot game. Test-first workflow with GUT - where each kind of test lives, how a test takes its spec's test code, the headless commands, and the Godot traps (exit code 0 on errors, empty runs, no input and no picture in headless mode).
---

# Testing

## Workflow (required)

Write the failing test from the spec first, run it and see it fail for the expected reason, implement, re-run green, then `just verify` (skill `godot-verify`). A bug fix starts with the test that reproduces it.

**Test codes**: a test that proves a spec's Acceptance item starts its name with the spec's test code, in lowercase with underscores: `func test_t_god_unit_004_jump_sets_velocity() -> void:`. The code comes from the spec (`just spec show <code>`): never invent one, never reuse one (`godot-spec`).

**Which tests to run**: one test by its code, `just test T-GOD-UNIT-004` inside a game (`just test <game> T-GOD-UNIT-004` from the Graft). The whole suite takes seconds: `just verify` runs all of it.

## Where tests live

| Kind    | Folder                 | Proves                                                       |
| ------- | ---------------------- | ------------------------------------------------------------ |
| `UNIT`  | `test/unit/test_*.gd`  | a script or resource alone: logic, resources, pure functions |
| `SCENE` | `test/scene/test_*.gd` | a scene instantiated and its nodes driven                    |
| `E2E`   | `test/e2e/test_*.gd`   | the game as the player gets it (then the gate's smoke run)   |

- The first test of a kind creates its folder: an empty folder fails the gate.
- One file per script or scene under test: `test/unit/test_counter.gd` tests `src/counter.gd`.
- `tests/` is not yours: the Godot AI plugin scans it with its own runner.
- A pending test starts with `pending("reason")`: it proves nothing, and an `implemented` spec cannot name it.

## Writing a test

```gdscript
extends GutTest


func test_t_god_unit_004_add_increases_the_total() -> void:
	var counter := Counter.new()
	counter.add(5)
	assert_eq(counter.total, 5, "five points make a total of five")


func test_t_god_scene_001_player_enters_the_tree() -> void:
	var player: Node = load("res://scenes/player.tscn").instantiate()
	add_child_autofree(player)
	await wait_frames(2)
	assert_true(player.is_inside_tree(), "the player is in the tree one frame later")
```

- `add_child_autofree(node)` puts a node in the tree and frees it after the test. Use it (or `autofree`) for every node you create: an orphan leaks into the next test.
- `await wait_frames(n)` lets `_ready` and `_process` run; a test may await.
- Test what a player or a caller can see: a value, a signal (`watch_signals`, `assert_signal_emitted_with_parameters`), a node's state. No tests for wiring or wording.
- Isolate what a test must not depend on (a timer, a save file, another system) with a double: `double("res://src/enemy.gd")`, a `partial_double`, or `stub()`.

## Commands (what the gate runs)

```sh
godot --headless --path . --import                         # after a fresh clone or a new asset: GUT needs the imported classes
godot --headless --path . -s addons/gut/gut_cmdln.gd -gdir=res://test/unit -gexit
godot --headless --path . -s addons/gut/gut_cmdln.gd -gdir=res://test/unit -gunit_test_name=t_god_unit_004 -gexit
```

## Traps

- **Godot exits 0 on script errors**, and GUT exits 0 when it finds nothing to run (`Nothing was run`). The gate reads the output; a bare command does not tell you.
- **A fresh clone has no `.godot/`**: without `--import` first, GUT's own classes are unknown.
- **No input in headless mode**: Godot delivers no input event without a window. Test a control by calling what the input handler calls (`player.jump()`), not by simulating a key press.
- **No picture in headless mode**: a screenshot there proves nothing. For a look: `godot --path . --write-movie frame.png --quit-after 3` with a display, then read the PNG.
- **A script error pauses a windowed game** at the debugger prompt: close it by hand; the gate's headless runs always end.
