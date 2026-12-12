#!/bin/sh
# Test of the scaffold: builds a game in a temp folder and checks what a new game must contain.
# Usage: new_test.sh
set -eu
exec </dev/null # a scaffold with no --renderer asks on a terminal: the tests below must never meet one
here=$(cd "$(dirname "$0")" && pwd)
graft=$(cd "$here/../../../.." && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM
export XDG_CONFIG_HOME=$tmp/cfg
unset GRAFT_GODOT_GAMES_DIR

fail() {
	echo "FAIL: $*" >&2
	exit 1
}

[ -x "$here/new.sh" ] || fail "new.sh is missing"
game=$tmp/probe-game
out=$("$here/new.sh" probe-game "$game" 2>&1) || fail "new.sh exited $?"
printf '%s\n' "$out" | grep -qF "$game/project.godot" || fail "new.sh does not print the project path to import"
grep -q 'rendering_method="gl_compatibility"' "$game/project.godot" || fail "the default renderer is not Compatibility"
for f in project.godot CHANGELOG.md scenes/main.tscn src/main.gd .gitignore AGENTS.md justfile \
	specs/spec-template.json specs/INDEX.md specs/TESTS.md \
	addons/gut/plugin.cfg addons/godot_ai/plugin.cfg; do
	[ -f "$game/$f" ] || fail "missing $f"
done
grep -q 'config/name="Probe Game"' "$game/project.godot" || fail "the project is not named after the slug"
grep -q 'res://addons/gut/plugin.cfg' "$game/project.godot" || fail "GUT is not enabled"
grep -q 'res://addons/godot_ai/plugin.cfg' "$game/project.godot" || fail "Godot AI is not enabled"
grep -q 'run/main_scene="res://scenes/main.tscn"' "$game/project.godot" || fail "no main scene"
grep -q 'default_texture_filter=0' "$game/project.godot" || fail "pixel art needs the nearest filter"
grep -q '^config/version="0.1.0"$' "$game/project.godot" || fail "a new game does not start at 0.1.0"
. "$here/versions.env"
grep -qF "config/features=PackedStringArray(\"$GODOT_VERSION\"," "$game/project.godot" || fail "config/features is not the Godot version of versions.env"
grep -qxF '## [Unreleased]' "$game/CHANGELOG.md" || fail "no changelog with an Unreleased section"
grep -q '^\.godot/$' "$game/.gitignore" || fail ".godot/ is not ignored"
grep -q '^assets/gallery\.html$' "$game/.gitignore" || fail "assets/gallery.html is not ignored"
[ -d "$game/.git" ] || fail "the game is not a git repository"
[ "$(git -C "$game" symbolic-ref HEAD)" = "refs/heads/main" ] || fail "the game is not on main"
grep -q "^GRAFT := \"$graft\"$" "$game/justfile" || fail "the game's justfile does not point at the Graft"
(cd "$game" && just --list >/dev/null) || fail "the game's justfile does not load"
node "$here/../../godot-spec/scripts/spec.ts" --root "$game" check >/dev/null || fail "spec check fails on a new game"
[ ! -e "$game/test" ] || fail "no test folder should exist before the first test"

"$here/new.sh" probe-game "$game" >/dev/null 2>&1 && fail "a second scaffold over an existing game was accepted"
"$here/new.sh" "Bad Slug" "$tmp/bad" >/dev/null 2>&1 && fail "an invalid slug was accepted"
[ ! -e "$tmp/bad" ] || fail "a refused slug left a folder behind"
fwd=$tmp/forward-game
"$here/new.sh" forward-game "$fwd" --renderer forward >/dev/null || fail "--renderer forward was refused"
grep -q 'rendering_method="forward_plus"' "$fwd/project.godot" || fail "--renderer forward did not set Forward+"
grep -q '"Forward Plus"' "$fwd/project.godot" || fail "--renderer forward did not set the feature tag"
"$here/new.sh" bad-renderer "$tmp/br" --renderer vulkan >/dev/null 2>&1 && fail "an unknown renderer was accepted"
[ ! -e "$tmp/br" ] || fail "a refused renderer left a folder behind"

"$here/new.sh" inside-probe "$graft/inside-probe" --renderer compat >/dev/null 2>&1 && fail "a folder inside the Graft was accepted"
[ ! -e "$graft/inside-probe" ] || fail "a refused folder inside the Graft was created"
# `just` runs recipes from the Graft folder: a relative folder must still mean where the command was typed.
if command -v just >/dev/null 2>&1; then
	(cd "$tmp" && just --justfile "$graft/justfile" game new rel-game rel-folder --renderer compat >/dev/null 2>&1) || fail "just game new with a relative folder failed"
	[ -f "$tmp/rel-folder/project.godot" ] || fail "a relative folder is not relative to where the command was typed"
	[ ! -e "$graft/rel-folder" ] || fail "a relative folder landed inside the Graft"
fi

# On a terminal it asks what is missing: a bad answer is refused and asked again, 3 picks Mobile, Enter picks Compatibility.
if command -v python3 >/dev/null 2>&1; then
	ask() { # ask <new.sh argument>... -- <answer>...: run new.sh in a pseudo-terminal, answer each prompt, print what it showed
		python3 - "$here/new.sh" "$@" <<'PY'
import os, pty, select, sys, time
script, rest = sys.argv[1], sys.argv[2:]
cut = rest.index("--")
args, answers = rest[:cut], [a + "\n" for a in rest[cut + 1:]]
pid, fd = pty.fork()
if pid == 0:
    os.execvp("sh", ["sh", script] + args)
out, sent, end = b"", 0, time.time() + 60
while time.time() < end:
    ready, _, _ = select.select([fd], [], [], 0.3)
    if not ready:
        continue
    try:
        data = os.read(fd, 4096)
    except OSError:
        break
    if not data:
        break
    out += data
    if (out.endswith(b": ") or out.endswith(b"[Y/n] ")) and sent < len(answers):
        os.write(fd, answers[sent].encode())
        sent += 1
print(out.decode().replace("\r", ""))
PY
	}
	shown=$(ask ask-game "$tmp/asked-mobile" -- 9 3) || fail "the terminal run failed"
	printf '%s\n' "$shown" | grep -q 'Renderer' || fail "a terminal scaffold with no --renderer did not ask: $shown"
	printf '%s\n' "$shown" | grep -q 'not a choice' || fail "a bad answer was not refused: $shown"
	grep -q 'rendering_method="mobile"' "$tmp/asked-mobile/project.godot" || fail "answer 3 did not pick Mobile: $shown"
	ask ask-game "$tmp/asked-default" -- "" >/dev/null || fail "the terminal run failed"
	grep -q 'rendering_method="gl_compatibility"' "$tmp/asked-default/project.godot" || fail "Enter did not pick Compatibility"

	# No slug: asked; a bad slug and a taken one are refused and asked again, then the renderer.
	mkdir -p "$tmp/gd2/taken"
	shown=$(GRAFT_GODOT_GAMES_DIR=$tmp/gd2 ask -- "Bad Slug" taken fresh-game "") || fail "the terminal run failed"
	printf '%s\n' "$shown" | grep -q 'not a slug' || fail "a bad slug was not refused: $shown"
	printf '%s\n' "$shown" | grep -q "game 'taken' already exists" || fail "a taken slug was not refused: $shown"
	[ -f "$tmp/gd2/fresh-game/project.godot" ] || fail "the game is not at <games folder>/<slug> after the questions: $shown"
	# No games folder set: the games-folder question comes first.
	shown=$(XDG_CONFIG_HOME=$tmp/cfg-asked ask -- "$tmp/gd3" "" asked-folder-game "") || fail "the terminal run failed"
	printf '%s\n' "$shown" | grep -q 'games folder' || fail "no games folder did not ask for one: $shown"
	[ -f "$tmp/gd3/asked-folder-game/project.godot" ] || fail "the game is not in the games folder just set: $shown"
fi

# No slug and no terminal: the usage, never a wait. A taken name is an error, even as an empty folder; an explicit empty folder stays allowed.
out=$("$here/new.sh" 2>&1) && fail "a scaffold with no slug and no terminal was accepted"
printf '%s\n' "$out" | grep -q 'usage:' || fail "no slug and no terminal does not print the usage: $out"
mkdir -p "$tmp/gd4/empty-game"
out=$(GRAFT_GODOT_GAMES_DIR=$tmp/gd4 "$here/new.sh" empty-game 2>&1) && fail "an existing empty game folder was accepted"
printf '%s\n' "$out" | grep -q "game 'empty-game' already exists" || fail "the duplicate refusal does not name the game: $out"
"$here/new.sh" empty-game "$tmp/gd4/empty-game" >/dev/null 2>&1 || fail "an explicit empty folder was refused"

out=$("$here/new.sh" nosetting 2>&1) && fail "a scaffold with no games folder and no folder argument was accepted"
printf '%s\n' "$out" | grep -q 'no games folder is set' || fail "the refusal does not say how to set the games folder: $out"
[ ! -e "$graft/games/nosetting" ] || fail "a refused scaffold created a game in the Graft"
GRAFT_GODOT_GAMES_DIR=$tmp/gd "$here/new.sh" env-game >/dev/null || fail "a scaffold into the games folder was refused"
[ -f "$tmp/gd/env-game/project.godot" ] || fail "the game is not at <games folder>/<slug>"

echo "PASS new.sh"
