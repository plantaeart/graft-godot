#!/usr/bin/env bash
# Makes the art and the sound of a game from code, into the game's assets/ folder.
# Usage: art.sh <sprite|sfx|music|gallery> <game> ...
#   sprite <game> <spec.json> [--preview file.png --scale N]   one sheet per animation in assets/sprites/
#   sfx    <game> <preset> <name.wav|name.ogg> [--seed N]      assets/audio/sfx/<name>
#   music  <game> <score.json> <name.wav|name.ogg>             assets/audio/music/<name>
#   gallery <game>                                             assets/gallery.html: every asset on one page, opened in the browser
# Each run keeps its source in assets/source/ (the spec, the score, the preset and seed). GRAFT_NO_OPEN=1 does not open the page.
# The formats are in the header of sprite.py, sfx.mjs and music.py, and in the godot-art skill.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
kind=${1:-}
game=${2:-}
shift 2 2>/dev/null || true
[ -f "$game/project.godot" ] || { echo "art: '$game' is not a Godot game (no project.godot): give the game's folder after the kind" >&2; exit 1; }

# keep <file> as assets/source/<name>, the source the gate and the gallery read
keep() {
	mkdir -p "$game/assets/source"
	[ "$(realpath "$1")" = "$(realpath -m "$game/assets/source/$2")" ] || cp "$1" "$game/assets/source/$2"
}

case "$kind" in
sprite)
	[ $# -ge 1 ] || { echo "usage: art.sh sprite <game> <spec.json> [--preview file.png --scale N]" >&2; exit 1; }
	spec=$1
	shift
	python3 "$here/sprite.py" "$spec" "$game/assets/sprites" "$@"
	keep "$spec" "$(basename "$spec")"
	;;
sfx)
	[ $# -ge 2 ] || { echo "usage: art.sh sfx <game> <preset> <name.wav|name.ogg> [--seed N]" >&2; exit 1; }
	preset=$1 name=$2
	shift 2
	node "$here/sfx.mjs" "$preset" "$game/assets/audio/sfx/$name" "$@"
	seed=1
	[ "${1:-}" = --seed ] && seed=$2
	mkdir -p "$game/assets/source"
	printf '{"preset": "%s", "seed": %s}\n' "$preset" "$seed" >"$game/assets/source/${name%.*}.sfx.json"
	;;
music)
	[ $# -eq 2 ] || { echo "usage: art.sh music <game> <score.json> <name.wav|name.ogg>" >&2; exit 1; }
	python3 "$here/music.py" "$1" "$game/assets/audio/music/$2"
	keep "$1" "${2%.*}.music.json"
	;;
gallery)
	python3 "$here/gallery.py" "$game"
	page=$game/assets/gallery.html
	if [ -z "${GRAFT_NO_OPEN:-}" ] && command -v xdg-open >/dev/null && [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then xdg-open "$page" >/dev/null 2>&1 || true; fi
	;;
*)
	echo "usage: art.sh <sprite|sfx|music|gallery> <game> ..." >&2
	exit 1
	;;
esac
