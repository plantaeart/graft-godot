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
    # pinned, and fetched only when missing, so a seed keeps its sound and setup works offline
    for p in jsfxr@1.4.1:jsfxr:jsfxr @google/model-viewer@4.4.0:modelviewer:@google/model-viewer; do
        pkg=${p%%:*}; rest=${p#*:}; dir=${rest%%:*}; name=${rest#*:}
        [ -d ".cache/$dir/node_modules/$name" ] || npm install --silent --no-audit --no-fund --prefix ".cache/$dir" "$pkg" >/dev/null 2>&1
        if [ -d ".cache/$dir/node_modules/$name" ]; then echo "${ok}ok${off}      $name (.cache/$dir)"; else echo "${bad}MISSING${off} $name (npm install --prefix .cache/$dir $pkg)"; fi
    done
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
    node '{{justfile_directory()}}/.agents/skills/afe-godot-spec/scripts/spec.ts' --root "$1" "${@:2}"

# The folder of your games (a game is <folder>/<slug>, its own git repository): `just games-dir` shows it, `set [absolute path]` tests and saves it (asks, and asks again on a bad one, in a terminal), `clear` forgets it
[positional-arguments]
games-dir *args:
    @sh '{{justfile_directory()}}/.agents/skills/afe-godot-new/scripts/games-dir.sh' "$@"

# Scaffold a game at <games folder>/<slug> (or at the folder you name): GUT, the Godot AI plugin, specs/, a justfile, a git repository. `just game new [slug] [folder] [--renderer compat|forward|mobile]`: a terminal is asked what is missing (games folder, slug, renderer), and a slug that already exists is refused; prints the path to import in Godot
[no-cd]
[positional-arguments]
game new *args:
    #!/usr/bin/env bash
    sh '{{justfile_directory()}}/.agents/skills/afe-godot-new/scripts/new.sh' "${@:2}"

# The deterministic gate of a game: import, scripts, lint, unit, scene, e2e (as `just verify <game> --no-e2e`)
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
    bash '{{justfile_directory()}}/.agents/skills/afe-godot-verify/scripts/verify.sh' "$1" --only unit,scene "${@:2}"

# Bump the version of a game: major | minor | patch | fix (project.godot and CHANGELOG.md; you commit and tag)
[no-cd]
version project level:
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-version/scripts/bump.sh' '{{level}}' '{{project}}'

# Art and sound of a game, written as code: `just art sprite|sfx|music|gallery <game> ...` (sprite sheets from a character grid spec, sfxr sound effects, chiptune loops, one HTML page of all assets; formats in the afe-godot-art skill)
[no-cd]
[positional-arguments]
art *args:
    #!/usr/bin/env bash
    bash '{{justfile_directory()}}/.agents/skills/afe-godot-art/scripts/art.sh' "$@"

# The MCP servers: what each is for, the entries of this project, how each harness gets them; --test checks that they answer
[positional-arguments]
mcp *args:
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-art/scripts/mcp.sh' "$@"

# This Graft's own tests: the spec tool and the probe, the scripts, then a throwaway game through the real gate (needs Godot)
selftest:
    @node --test '{{justfile_directory()}}/.agents/skills/afe-godot-spec/scripts/spec.test.ts' '{{justfile_directory()}}/.agents/skills/afe-godot-art/scripts/mcp-test.test.ts'
    @cd '{{justfile_directory()}}/.agents/skills/afe-godot-art/scripts' && python3 -m unittest assets_test
    @cd '{{justfile_directory()}}' && find .agents/skills -name '*.gd' -not -path '.agents/skills/afe-modules/*' | xargs uvx --from gdtoolkit gdlint
    @cd '{{justfile_directory()}}' && find .agents/skills -name '*.gd' -not -path '.agents/skills/afe-modules/*' | xargs uvx --from gdtoolkit gdformat --check
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-new/scripts/games-dir_test.sh'
    @sh '{{justfile_directory()}}/.agents/skills/afe-godot-new/scripts/new_test.sh'
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-version/scripts/bump_test.sh'
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-commit/scripts/ship_test.sh'
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-commit-target/scripts/target_test.sh'
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-delegation-plan/scripts/check-plan-specs_test.sh'
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-art/scripts/sheet2frames_test.sh'
    @bash '{{justfile_directory()}}/.agents/skills/afe-godot-verify/scripts/selftest.sh'
