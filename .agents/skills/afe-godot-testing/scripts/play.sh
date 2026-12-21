#!/usr/bin/env bash
# Plays a scripted session of a game headless and reports PASS or FAIL per check (see playtest.gd for the script format).
# Usage: play.sh <game> <script.json> [--out dir]   (game: the folder of project.godot; GODOT overrides the binary)
# Exit 0 all checks pass, 1 a check or the game failed, 2 usage. Godot exits 0 on script errors: this reads its output.
set -uo pipefail
game=${1:-}
script=${2:-}
[ -f "$game/project.godot" ] && [ -f "$script" ] || { echo "usage: play.sh <game> <script.json> [--out dir]" >&2; exit 2; }
shift 2
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
godot=${GODOT:-godot}
limit=()
command -v timeout >/dev/null 2>&1 && limit=(timeout -k 10 300)
log=$(mktemp)
trap 'rm -f "$log"' EXIT
"${limit[@]}" "$godot" --headless --path "$game" -s "$here/playtest.gd" -- "$(realpath "$script")" "$@" >"$log" 2>&1
code=$?
grep -E '^(PASS|FAIL|SKIP|SHOT|VALUE|PLAYTEST)' "$log"
if grep -q -E 'SCRIPT ERROR|Parse Error|Failed to load script' "$log"; then
	echo "FAIL the game raised a script error:"
	grep -E -A2 'SCRIPT ERROR|Parse Error|Failed to load script' "$log" | head -12
	exit 1
fi
[ "$code" -eq 0 ] || exit 1
grep -q '^PLAYTEST' "$log" || { echo "FAIL the session did not finish"; exit 1; }
