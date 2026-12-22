#!/usr/bin/env bash
# One picture of a scene: runs it for a moment and writes <game>/test-results/shots/<scene>.png; prints `SHOT <file>`.
# Usage: shot.sh <game> [scene] [--wait seconds]   (scene: a path in the game, default its main scene; wait: default 0.5)
# Exit codes and the display it draws in: play.sh. For a picture after some input, use a `screenshot` step of play.sh.
set -uo pipefail
usage() { echo "usage: shot.sh <game> [scene] [--wait seconds]" >&2; exit 2; }
game=${1:-}
[ -f "$game/project.godot" ] || usage
shift
scene='' wait=0.5
while [ $# -gt 0 ]; do
	case "$1" in
	--wait) wait=${2:-}; shift 2 || usage ;;
	-*) usage ;;
	*) [ -z "$scene" ] || usage; scene=${1#res://}; shift ;;
	esac
done
[[ $wait =~ ^[0-9]+([.][0-9]+)?$ ]] || usage
field='' name=main
if [ -n "$scene" ]; then
	[ -f "$game/$scene" ] || { echo "FAIL no scene $scene in $game" >&2; exit 2; }
	[[ $scene != *[\"\\]* ]] || usage
	field="\"scene\": \"res://$scene\", "
	name=$(basename "$scene" .tscn)
fi
script=$(mktemp)
trap 'rm -f "$script"' EXIT
printf '{%s"steps": [{"wait": %s}, {"screenshot": "%s"}]}' "$field" "$wait" "$name" >"$script"
out=$(bash "$(dirname "${BASH_SOURCE[0]}")/play.sh" "$game" "$script" --window --out res://test-results/shots)
code=$?
grep -v '^PLAYTEST' <<<"$out"
[ "$code" -eq 0 ] || exit "$code"
grep -q '^SHOT' <<<"$out" || { echo "FAIL no picture was written"; exit 1; }
