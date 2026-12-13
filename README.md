# Graft Godot

Build Godot games with an agent, from the idea to the release. This folder is a **Graft**: a toolbox of skills, `just` recipes and spec tooling that [Agent-For-Everyone (AFE)](https://github.com/plantaeart/agent-for-everyone), Oh My Pi and Claude Code load. It works inside AFE and on its own.

- **Spec-driven**: a game's `specs/` say what it does, and `just spec check` proves that no spec claims what no test proves.
- **Proven**: GUT tests and a deterministic gate (`just verify`: import, scripts, lint, unit, scene, e2e) with no LLM in the loop.
- **Tooled**: the Godot AI MCP (the open editor and the running game), MCP for Blender (3D); pixel-art sprites, frame animations, sound effects and music loops are written as code (`just art`), free and deterministic.

The first focus is 2D pixel art. The Blender MCP is wired for the 3D work to come.

## Requirements

A recent Godot (observed on the installed 4.8; the version a new game targets is in `.agents/skills/afe-godot-new/scripts/versions.env`), Node 22.18 or newer, [just](https://github.com/casey/just), [uv](https://docs.astral.sh/uv/) (`uvx`), git, `unzip`, `curl`. Optional: Blender with the MCP addon (3D). `just setup` tells what is missing. With Nix and direnv: `direnv allow` gives node and just.

## Quick start

### Oh My Pi or Claude Code

1. Open the harness in this folder. omp reads `.omp/mcp.json`; Claude Code reads `.mcp.json` (a link to the same file).
2. Say "I want to create a new 2D game". The `afe-godot-new` skill settles the idea with you (renderer included), asks where your games live (a full path, saved with `just games-dir set`), writes the design brief, scaffolds `<games folder>/<slug>/` and prints its `project.godot` path.
3. Import that path in Godot (Project Manager, Import, Import & Edit), press Configure in the Godot AI dock, then reload MCP. The skill then writes the first specs and stops for your acceptance.
4. Work spec by spec. `just verify <game>` before you call anything done (`<game>` is the full path of the game's folder).

### AFE

1. `afe --default-graft .` in this folder, or `afe add .` in your AFE.
2. MCP & API keys: add `blender` by hand (`just mcp` prints the entries). For Godot AI, open the game in Godot and press Configure in its dock.
3. Start a **Dev** chat on an empty folder for a new game, or on the game's folder (Browse…): the game is that folder. The prompt cards of the home screen start the three jobs: a new game, a feature, a check.

## The loop

```text
read INDEX -> analysis -> grill -> SPEC -> stop (the user accepts) -> tests red -> code green -> verify
```

Every change starts with its spec. Read `docs/spec-driven.md` for the method and `docs/mcp.md` for the servers. `AGENTS.md` holds the rules the agents follow.

## Layout

| Path              | Is                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| your games folder | `just games-dir` shows it; the games, each its own git repository, live there and not in this repo                                                                                                      |
| `.agents/skills/` | the skills: `afe-godot-new`, `afe-godot-spec`, `afe-godot-testing`, `afe-godot-verify`, `afe-godot-art`, `afe-godot-version`, `afe-godot-commit`, `afe-godot-commit-target` (which repository a commit is for), `afe-godot-delegation-plan` |
| `.omp/mcp.json`   | the MCP servers of this project (`.mcp.json` links to it for Claude Code)                                                                                                                               |
| `justfile`        | the recipes: `just` lists them                                                                                                                                                                          |
| `docs/`           | `spec-driven.md`, `mcp.md`                                                                                                                                                                              |
| `afe.yaml`        | what AFE shows: title, description, prompt cards (no UI module)                                                                                                                                         |

## Commands

| Command                         | Does                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------- |
| `just context`                  | a snapshot of this folder: tools, skills, recipes, games                            |
| `just setup`                    | checks the tools this Graft needs                                                   |
| `just games-dir [set [path]]`   | shows, or tests and saves (asks in a terminal) the folder of your games             |
| `just game new [slug] [folder]` | scaffolds a game in it (or in the folder you name); a terminal is asked the games folder, slug and renderer when missing; an existing slug is refused |
| `just spec <game> ...`          | specs: `check`, `index`, `new`, `next-test`, `show`, `impact`, `status`, `remove`   |
| `just test <game> <code>`       | the unit and scene tests, or one test by its code                                   |
| `just verify <game>`            | the gate (`--no-e2e` for a fast loop)                                               |
| `just version <game> <level>`   | bumps a game's version and releases its changelog                                   |
| `just mcp` / `just mcp --test`  | the MCP servers: what, where, how; and whether they answer                          |
| `just selftest`                 | this Graft's own tests (a throwaway game goes through the real gate)                |

Inside a game, its own `justfile` gives the same recipes on itself (`just verify`, `just test T-GOD-UNIT-004`, `just spec check`, `just run`).
