# List recipes
default:
    @just --list --unsorted

# Repo context for agents: environment, skills, recipes
context:
    bash .agents/skills/afe-get-context/scripts/context.sh

# Check the tools this repo needs (and whether the optional Nix shell is loaded)
setup:
    #!/bin/sh
    if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then ok=$(printf '\033[32m'); bad=$(printf '\033[31m'); off=$(printf '\033[0m'); else ok=; bad=; off=; fi
    for t in git just node npx godot uvx unzip curl python3 ffmpeg; do
        if command -v "$t" >/dev/null; then echo "${ok}ok${off}      $t"; else echo "${bad}MISSING${off} $t"; fi
    done
    for m in PIL numpy; do
        if python3 -c "import $m" 2>/dev/null; then echo "${ok}ok${off}      python $m"; else echo "${bad}MISSING${off} python $m (pip install pillow numpy)"; fi
    done
    sh scripts/install-tools.sh || true
    if [ -n "${IN_NIX_SHELL:-}${DIRENV_DIR:-}" ]; then echo "nix shell: loaded"; else echo "nix shell: not loaded (optional: direnv allow)"; fi
    for s in .agents/skills/*; do
        n=$(basename "$s")
        case "$n" in afe-modules) continue ;; esac
        [ -L ".claude/skills/$n" ] || echo "${bad}MISSING${off} .claude/skills/$n (Claude Code loads skills only from there): ln -s ../../.agents/skills/$n .claude/skills/$n"
    done

# Add skills from skills.sh, e.g. `just skills-add mattpocock/skills grill-me`
[positional-arguments]
skills-add source +names:
    sh .agents/scripts/skills.sh add "$@"

# Update the third-party skills
skills-update:
    sh .agents/scripts/skills.sh update

# Restore the third-party skills recorded in skills-lock.json
skills-install:
    sh .agents/scripts/skills.sh install

# Specs of a game: check | index | new <TYPE> "<title>" | next-test <KIND> | show <code> | impact | status <code> <status> | remove (the game's folder first)
[no-cd]
[positional-arguments]
spec project *args:
    #!/usr/bin/env bash
    node '{{justfile_directory()}}/.agents/skills/afe-spec/scripts/spec.ts' --root "$1" "${@:2}"

# Scaffold a game in a new or empty folder (its name is the slug): project, main scene, specs/, AGENTS.md, a git repository, and GUT with `--gut <gut.zip>`. `just game new <folder> [--renderer compat|forward|mobile] [--gut <zip>]`; prints the path to import in Godot
[no-cd]
[positional-arguments]
game new *args:
    #!/usr/bin/env bash
    sh '{{justfile_directory()}}/.agents/skills/afe-godot-new/scripts/new.sh' "${@:2}"

# The deterministic gate of a game: import, scripts, art, lint, unit, scene, e2e, look (pictures of the main scene, to open). `just verify <game> --no-e2e` leaves out e2e and look, `--only look` takes the pictures alone
[no-cd]
[positional-arguments]
verify project *args:
    #!/usr/bin/env bash
    bash '{{justfile_directory()}}/.agents/skills/afe-godot-verify/scripts/verify.sh' "$@"

# Unit and scene tests of a game, or one test by its code: `just test <game> T-GOD-UNIT-004`
[no-cd]
[positional-arguments]
test project *args:
    #!/usr/bin/env bash
    game=$1; shift
    [ $# -gt 0 ] && [ "${1#-}" = "$1" ] && set -- --grep "$@"
    bash '{{justfile_directory()}}/.agents/skills/afe-godot-verify/scripts/verify.sh' "$game" --only unit,scene "$@"

# Bump the version of a game: major | minor | patch | fix (project.godot and CHANGELOG.md; you commit and tag)
[no-cd]
version project level:
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-version/scripts/bump.sh' '{{level}}' '{{project}}'

# Art and sound of a game, written as code: `just art sprite|tileset|model|sfx|music <game> ...` (sprite sheets and tilesets from character grid specs, 3D models from primitives, sfxr sound effects, chiptune loops; formats in the afe-godot-art skill). `just art --outdated <game> [--dry-run]` makes again what an edited spec made, never a file changed by hand
[no-cd]
[positional-arguments]
art *args:
    #!/usr/bin/env bash
    bash '{{justfile_directory()}}/.agents/skills/afe-godot-art/scripts/art.sh' "$@"

# Play a scripted session of a game headless: key, mouse and action steps, checks of node state (format in the afe-godot-testing skill); `--window` also writes its screenshots, `--to <subject>` in test-results/<subject>/
[no-cd]
[positional-arguments]
play project script *args:
    #!/usr/bin/env bash
    bash '{{justfile_directory()}}/.agents/skills/afe-godot-testing/scripts/play.sh' "$@"

# Pictures of a scene (default: the main one) in <game>/test-results/<subject>/ (default: shots), to open and check: the player's view and, with --overview, the whole scene from above. Drawn in a virtual display when there is one: `just shot <game> [scene] [--overview] [--to level-1] [--wait seconds]`
[no-cd]
[positional-arguments]
shot project *args:
    #!/usr/bin/env bash
    bash '{{justfile_directory()}}/.agents/skills/afe-godot-testing/scripts/shot.sh' "$@"

# This Graft's own tests: the scripts of the skills, then a throwaway game through the real gate (needs godot, node, python3, uvx)
selftest:
    @bash '{{justfile_directory()}}/scripts/selftest.sh'
