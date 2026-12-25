# Graft Godot

Build Godot games with an agent, from the idea to the release. This folder is a **Graft**: a toolbox of skills, `just` recipes and spec tooling that [Agent-For-Everyone (AFE)](https://github.com/plantaeart/agent-for-everyone), Oh My Pi and Claude Code load. It works inside AFE and on its own.

- **Spec-driven**: a game's `specs/` say what it does, and `just spec <game> check` proves that no spec claims what no test proves.
- **Proven**: GUT tests (inputs included) and a deterministic gate (`just verify <game>`: import, scripts, art, lint, unit, scene, e2e, look) with no LLM in the loop.
- **No server to run**: everything uses the `godot` command line and scripts. No editor has to be open and no MCP server is needed; you open Godot to play the game.
- **Assets as code**: pixel-art sprites, tilesets, frame animations, 3D models from primitives, sound effects and music loops are written as specs and rendered by `just art`, free and deterministic (same spec, same bytes). Edit a spec and `just art --outdated <game>` makes again what changed, and only that; a file you retouched by hand is named, never overwritten.
- **Playtests without a window**: `just play` runs a scripted session of the game (key, mouse and action input, waits, checks of node state) headless.
- **See the assets in AFE**: a Games page and a tool beside any chat show, folder by folder, every sprite, tile, sound, music and 3D model of your games and how each was made; select one or several to regenerate, tweak or use them, and the tool's tab counts the outdated ones. Fold the parts you do not need or leave them out with **Shown parts**: AFE remembers it for each game. The **Screenshots** part holds the pictures the assistant took of the game, by subject and newest first.
- **The assistant sees the game**: `just shot <game> [scene] --overview` writes the player's view and the whole scene from above as PNG files, in a virtual display when there is one. The gate takes them too, and the assistant opens them, lists what looks wrong and fixes it before it hands over.

The first focus is 2D pixel art; 3D models are low-poly props and blockouts.

## Requirements

A recent Godot on the `PATH` (observed on 4.8; the game targets the version of the Godot that scaffolds it), Node 22.18 or newer, [just](https://github.com/casey/just), [uv](https://docs.astral.sh/uv/) (`uvx`, for the lint step), git, `unzip`, `curl`, Python 3 with Pillow and NumPy (sprites and tiles), `ffmpeg` (OGG output), and on Linux `xvfb-run` (optional: `just shot` then draws without opening a window). `just setup` tells what is missing and installs the pinned asset tools (three.js, glTF-Transform, jsfxr) into the git-ignored `.cache/`. With Nix and direnv: `direnv allow` gives node and just.

## Quick start

### Oh My Pi or Claude Code

1. Open the harness in this folder.
2. Say "I want to create a new 2D game". The `afe-godot-new` skill settles the idea with you (renderer included), asks where the game's folder goes, writes the design brief, scaffolds it and prints its `project.godot` path.
3. Import that path in Godot when you want to look at it (Project Manager, Import, Import & Edit). The agent never needs the editor open.
4. Work spec by spec. `just verify <game>` before you call anything done (`<game>` is the game's folder).

### AFE

1. `afe --default-graft .` in this folder, or `afe add .` in your AFE.
2. Optional, to see assets: in Game assets (the page, or the tool beside any chat) press **Add folder** and pick a game's folder, or one that holds several (read only). Pick a folder to see its assets; in a Dev chat its project is one of the folders.
3. Start a **Dev** chat on an empty folder for a new game, or on the game's folder (Browse…): the game is that folder. The chat has to run on your own computer (the desktop app or a connected runner), where `godot` and your folder are. The prompt cards of the home screen start the three jobs: a new game, a feature, a check.

## The loop

```text
read INDEX -> analysis -> grill -> SPEC -> stop (the user accepts) -> tests red -> code green -> verify
```

Every change starts with its spec. Read `docs/spec-driven.md` for the method. `AGENTS.md` holds the rules the agents follow.

## Layout

| Path              | Is                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.agents/skills/` | the skills: `afe-godot-new`, `afe-godot-spec`, `afe-godot-testing`, `afe-godot-verify`, `afe-godot-art`, `afe-godot-version`, `afe-godot-commit`, `afe-godot-commit-target` (which repository a commit is for), `afe-godot-delegation-plan` |
| `justfile`        | the recipes: `just` lists them                                                                                                                                                                          |
| `docs/`           | `spec-driven.md`: the method                                                                                                                                                                            |
| `afe.yaml`, `ui/` | what AFE shows: title, description, prompt cards, and the Game assets modules (components in `ui/components/`, helpers in `core/`)                                                                      |

The games live outside this repo, each in its own folder and git repository.

## Commands

| Command                                  | Does                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| `just context`                           | a snapshot of this folder: tools, skills, recipes                                 |
| `just setup`                             | checks the tools this Graft needs                                                 |
| `just game new <folder> [--gut <zip>]`   | scaffolds a game in a new or empty folder (its name is the slug)                  |
| `just spec <game> ...`                   | specs: `check`, `index`, `new`, `next-test`, `show`, `impact`, `status`, `remove` |
| `just test <game> [<code>]`              | the unit and scene tests, or the one test whose name has that code                |
| `just verify <game>`                     | the gate, with pictures of the main scene last (`--no-e2e` for a fast loop without e2e and pictures, `--only look` for the pictures alone) |
| `just shot <game> [scene] [--overview] [--to <subject>] [--wait <seconds>]` | pictures of a scene: the player's view and, with `--overview`, the whole scene from above, without the HUD; `--to level-1` puts them in `test-results/level-1/` |
| `just play <game> <script.json>`         | a scripted headless session: keys, mouse, actions, waits, checks of node state (`--window` also writes its screenshots, `--to <subject>` as above) |
| `just art sprite\|tileset\|model\|sfx\|music <game> ...` | sprites, tilesets, 3D models, sound effects and music, written as code |
| `just art --outdated <game> [--dry-run]` | makes again every asset whose spec in `assets/source/` was edited or whose file is missing, by content and not by date (`assets/source/art.lock`, to commit, holds the record) |
| `just selftest`                          | this Graft's own tests (the art tools, the playtest, the gate)                    |
| `just version <game> <level>`            | bumps a game's version and releases its changelog                                 |
