# Graft Godot

What this repo does: it builds Godot games with an agent, from the idea to the release. It scaffolds a game (`just game new <folder>`), keeps specs as the source of truth of what the game does (`just spec`), proves them with GUT tests and a deterministic gate (`just verify`), all through the `godot` command line (no editor open, no MCP server), and writes pixel-art sprites, frame animations, sound effects and music loops as code (`just art`). The first focus is 2D pixel art.

This folder is a **Graft**: its agent part (skills, `justfile` recipes) is what a chat loads. It has no UI part yet: `afe.yaml` only gives it a title, a description and prompt cards.

- Start with `just context`: repo snapshot (environment, skills, recipes).
- Use `just` recipes (`just` lists them) instead of running scripts by hand when a recipe exists.
- When you ask the user to choose between options, use the question tool: one call per round, recommended option first. Never invent data, credentials or file contents the user has to provide.
- Third-party skills (skills.sh) are managed with `just skills-add`, `just skills-update` and `just skills-install`; never edit them by hand.

## Where the work happens

| Harness                            | You work in     | The game is                                 | Call this Graft's recipes with                                            |
| ---------------------------------- | --------------- | ------------------------------------------- | ------------------------------------------------------------------------- |
| omp or Claude Code, opened here    | this folder     | a folder of the user's (its own git repository) | `just spec <game> check`                                              |
| AFE, a Dev chat, this Graft loaded | the chat folder | `workspace/`                                | `just --justfile grafts/graft-godot/justfile spec "$PWD/workspace" check` |

`<game>` is the full path of the game's folder, which is the user's and never inside this Graft: `just game new <folder>` scaffolds one in a new or empty folder (its name is the slug). In AFE a Dev chat's own Browse picks the game folder: scaffold with `just game new "$PWD/workspace"` on an empty one. In AFE this Graft is linked at `grafts/graft-godot/` of the chat folder (recipes: `just --justfile grafts/graft-godot/justfile …`). A game made in the folder of a plain chat (no Dev type) is a draft: a real game lives in a folder of the user's (a Dev chat). The skills of this folder are in `.agents/skills/`; `.claude/skills/` holds links to them for Claude Code (never edit those). No editor and no MCP server is needed: the agent runs the `godot` command line (the gate, GUT tests that send their own input events, the art scripts); the user opens Godot to play.

## Commands (justfile)

`just context`, `just setup` (the tools this Graft needs), `just game new <folder> [--gut <zip>]`, `just spec <game> ...`, `just test <game> [<code>]`, `just verify <game> [options]`, `just shot <game> [scene] [--overview] [--to <subject>]` (pictures to open after any change a player can see; the user finds them by subject in the Screenshots part of Game assets), `just play <game> <script.json>`, `just art sprite|tileset|model|sfx|music <game> ...`, `just art --outdated <game>` (after editing a spec in `assets/source/`; a file it leaves alone was retouched by hand: ask the user, never force it), `just selftest`, `just version <game> <level>`, `just skills-add|update|install`.

## Layout

- Games live outside this repo, each in a folder of the user's and its own git repository: `project.godot`, `src/`, `scenes/`, `assets/`, `test/unit|scene|e2e/`, `specs/`, `docs/design/`, `addons/` (GUT), its own `AGENTS.md`.
- `.agents/skills/`: `afe-godot-new` (the idea to the first specs), `afe-godot-spec` (spec-driven development; its tool is in `afe-spec`), `afe-godot-testing` (GUT, test first; pictures and scripted sessions of the game), `afe-godot-verify` (the gate), `afe-godot-art` (sprites, sound and music written as code), `afe-godot-version`, `afe-godot-commit`, `afe-godot-commit-target` (which repository a commit is for), `afe-godot-delegation-plan`, `afe-get-context`; third-party `grill-me`, `grilling`, `deslop`; the AFE-owned `afe-modules` and `afe-graft-security`.
- `docs/`: `spec-driven.md` (the method).
- `.cache/`: the downloads of the scaffold (ignored).
- `ui/`, `core/`, `afe.yaml`: the AFE modules (Game assets: a Games page, a tool beside any chat with a badge, an asset chat block). In a chat where `sh .agents/skills/afe-modules/scripts/modules.sh` lists `assets-asset` as enabled, show one asset in a reply with a ```` ```afe:graft-godot/assets-asset ```` block holding `{"path": "assets/audio/sfx/coin.wav"}` (a path inside the game, root `chat`).
- `scripts/`: `install-tools.sh` (the pinned asset tools into `.cache/`), `selftest.sh` (this Graft's tests).

## Rules

- **Hard gate, every request, every mode** (lite, lazy, "minimal change", ponytail never override it): analysis first (read the code and the specs, find the cause), then grill (`grilling` skill, through the question tool) on what stays open, then a written plan, and only then code. No `edit`/`write`, no commit, before the plan is shown and the user approved it.
- Spec first (SDD): every change of what a game does starts with its spec (`afe-godot-spec`: feature = new spec, refactor = `refs`/`related` update with "no behavior change", bug = the missing rule). The spec is part of the plan the user approves, the tests carry the spec's test codes, and the spec changes in the same change as the code. **Once the spec is written, STOP** (show it through the question tool, in full) **until the user explicitly accepts it**: no test, no code before. Approving the plan is not accepting the spec. Never mark a spec `implemented` without the tests that prove it (`just spec check` enforces it).
- TDD: write the failing test from the spec first, run it red for the expected reason (`just test <code>`), implement, run it green (`afe-godot-testing`).
- Gate before "done": `just verify` (`afe-godot-verify`: import, script sweep, art, lint, unit, scene, e2e, look). `--no-e2e` between edits, the full gate before a hand-over. If a check fails, fix the immediate cause and loop: never declare done on a FAIL.
- **Look at what you built.** After any change a player can see, `just shot <game> --overview` (the gate's `look` step takes the same pictures; `just play ... --window` with `screenshot` steps for a state that needs input), then open each PNG with your file tool, list what looks wrong against what was asked (starting view, sky or background, lighting, scale, empty areas, text cut off or oversized, overlaps), fix it and look again. The hand-over names the pictures you opened. Say the look was not checked only when the tool reports no display (exit 3). A picture proves the look, never the behavior; the user judges the feel and the performance.
- **Never commit, tag, push, open a PR or bump a version on your own initiative**, not when a task is done, not to "offer" it. Work ends with a hand-over (what changed, what was verified, what was not, the risks), a one-line commit message, and a stop. Only on the user's explicit request does `afe-godot-commit` run, and only the answer "Run it for me" lets a command run.
- Grilling, clarifying and any user decision: through the question tool (`ask`), the whole frontier in one call, 2 to 5 options per question, recommended option first. Plain text only when no question tool exists.
- Keep the todo list current: any work of 3 steps or more starts with one, and each task is marked done in the turn it finishes.
- Before the hand-over, run the `deslop` skill on the diff: it removes needless comments, abnormal defensive checks and deep nesting.
- Godot exits 0 on script errors, and `.godot/` is never committed: the gate reads the output, the scaffold writes the `.gitignore`.
- Specs, skills and docs name no version of a tool: write "observed on the installed X; re-check after an upgrade". A game's version lives in `project.godot` only (`afe-godot-version`).
