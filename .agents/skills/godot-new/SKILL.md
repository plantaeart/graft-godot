---
name: godot-new
description: Use when the user wants to create a new game, start a game from an idea, or scaffold a Godot project. Settles the idea (grill), writes the design brief, scaffolds the project in the user's games folder with GUT, the Godot AI plugin and specs/, then writes the first specs and stops for the user's acceptance.
---

# New game: from the idea to the first specs

The Graft builds games with specs (skill `godot-spec`), so a new game gets its `specs/` on day one. This skill is the first stretch of "A to Z": idea, design brief, project, first specs, first playable. Every gate is a stop.

## 1. Grill the idea

Ask through the question tool (`grilling` skill), the whole frontier per round, recommended option first:

- Genre and a one-sentence pitch.
- The core loop: what the player does every thirty seconds.
- The first playable: the smallest version that is fun to test (one mechanic and one level, or three levels and one enemy).
- Controls (keyboard by default; name the Godot input actions).
- Art direction: pixel size, palette, references. The scaffold's default is pixel art at 640x360 with the nearest filter and a 2x window.
- Renderer: Compatibility (OpenGL; recommended for 2D pixel art, web export and low-end devices), Forward+ (desktop 3D, most features) or Mobile. It can be changed later but scenes may need adjusting.
- Audio: music and effects, or none for the first playable.

Facts are yours to find (what `just art`, the Godot AI tools and GUT can do); decisions are the user's.

## 2. Write the design brief

`docs/design/brief.md` in the game: pitch, three pillars, core loop, scope and non-goals of the first playable, controls, art direction, audio direction. It holds what no test can prove; the specs quote it and never replace it.

## 3. Scaffold the project

```sh
just games-dir                                                          # the user's games folder, or "no games folder is set"
just games-dir set /full/path/of/the/games                              # test it, then save it (created if missing)
just game new <slug> --renderer compat|forward|mobile                   # <games folder>/<slug>/ (without --renderer a terminal is asked)
just game new <slug> path/to/folder [--renderer compat|forward|mobile]  # anywhere else (an empty folder)
```

The renderer is asked in the grill (step 1); pass the answer with `--renderer`: an agent's shell has no terminal, so without the flag the scaffold silently takes Compatibility. In a terminal, `just game new` alone asks for the games folder (if none is set), the slug (asked again when bad or already taken) and the renderer (Enter picks Compatibility). A slug that already exists in the games folder is always an error.

**Games never go inside this Graft.** When `just games-dir` says none is set, ask the user for the full path of the folder where their games live through the question tool (a text field, an absolute path, example `/home/<user>/godot-games`), run `just games-dir set <path>`, then scaffold. The command tests the folder before saving it (absolute, outside this Graft, writable) and, with no terminal, fails with the reason: when it does, show the reason and ask for another path through the question tool, never save anything by hand. In a terminal the user can also run `just games-dir set` alone and it asks, and asks again on a bad answer. In AFE, a Dev chat already holds the game's folder: scaffold into it with `just game new <slug> "$PWD/workspace"`.

The last lines it prints are the absolute path of the game's `project.godot` and the import steps. **Give the user that path and stop until they have imported the game**: in Godot's Project Manager, Import, pick the `project.godot`, Import & Edit. Then the Godot AI dock appears: Configure next to their MCP client, reload MCP in the client (omp: `/mcp reload`).

The script downloads GUT and the Godot AI plugin once (cached in the Graft's `.cache/`, checked against pinned hashes) and writes:

| In the game                       | Is                                                                                                                                                 |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `project.godot`                   | the Godot version of `scripts/versions.env`, the chosen renderer (Compatibility by default), 640x360 viewport in a 1280x720 window, nearest texture filter, GUT and Godot AI enabled |
| `scenes/main.tscn`, `src/main.gd` | an empty main scene, so the game runs and the gate has something to run                                                                            |
| `addons/gut`, `addons/godot_ai`   | the test framework and the Godot AI plugin                                                                                                         |
| `specs/`                          | the template, `INDEX.md`, `TESTS.md` (generated)                                                                                                   |
| `justfile`, `AGENTS.md`           | recipes that delegate to the Graft, and the rules of the game                                                                                      |
| `.gitignore`, `.git`              | `.godot/` ignored; a repository on `main`, no commit                                                                                               |

Offline or behind a proxy: the script names the two zips it wants; put them in the Graft's `.cache/` by hand and run it again.

## 4. First specs, then STOP

1. `just spec <game> new GAME "<title>"`: the `GAME` spec holds what is testable in the brief (win and lose conditions, the controls as input actions, the resolution and scaling).
2. One `MECH` spec per mechanic of the first playable (`just spec new MECH "<title>"`), plus `LVL`, `UI`, `ART` specs only for what the first playable needs.
3. Plan the test codes (`just spec next-test <KIND>`), fill the drafts.
4. **Show the specs through the question tool and stop** until the user accepts them. No test, no code before.

## 5. Build the first playable

Per spec, in dependency order: `just spec status <code> approved`, tests red (`godot-testing`), code green, `just spec status <code> implemented`, `just spec index`, `just verify` (`godot-verify`). Sprites, animations and sound come from `just art` (`godot-art`); scenes and playtests from the Godot AI tools. Hand-over at each spec. No commit unless the user asks (`godot-commit`).

## Never

- Scaffold before the idea is grilled and the brief is written: the specs need it.
- Create `test/` folders by hand: the first test of a kind creates its folder, and an empty folder fails the gate.
- Commit the first version for the user.
