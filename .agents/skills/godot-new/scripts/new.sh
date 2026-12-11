#!/bin/sh
# Scaffold a Godot 4 game: project, main scene, GUT, the Godot AI plugin, specs/, a justfile and a git repository.
# Usage: new.sh <slug> [folder] [--renderer compat|forward|mobile]
#   folder: the game's own folder (empty or new); default <games folder>/<slug> (games-dir.sh)
#   --renderer: without it, a terminal is asked (Enter = compat, 2D pixel art) and anything else gets compat;
#   downloads are cached in <graft>/.cache
set -eu

GUT_URL_BASE=https://github.com/bitwes/Gut/archive/refs/tags
GODOT_AI_URL_BASE=https://github.com/hi-godot/godot-ai/releases/download

here=$(cd "$(dirname "$0")" && pwd -P)
. "$here/versions.env"
GUT_URL="$GUT_URL_BASE/v$GUT_VERSION.zip"
GODOT_AI_URL="$GODOT_AI_URL_BASE/v$GODOT_AI_VERSION/godot-ai-v4-plugin.zip"
graft=$(cd "$here/../../../.." && pwd -P)
spec=$graft/.agents/skills/godot-spec/scripts/spec.ts
cache=$graft/.cache

die() {
	echo "FAIL: $*" >&2
	exit 2
}
sha256() {
	if command -v sha256sum >/dev/null 2>&1; then sha256sum <"$1" | cut -d' ' -f1; else shasum -a 256 <"$1" | cut -d' ' -f1; fi
}
# fetch <url> <name> <sha256>: a cached download is reused only while its hash matches the pin.
fetch() {
	if [ -f "$cache/$2" ] && [ "$(sha256 "$cache/$2")" = "$3" ]; then return 0; fi
	echo "downloading $1" >&2
	curl -fsSL --max-time 300 "$1" -o "$cache/$2.part" || die "download failed: $1 (offline? put the zip in $cache/$2 and run again)"
	if [ "$(sha256 "$cache/$2.part")" != "$3" ]; then rm -f "$cache/$2.part"; die "$2 does not match its pinned sha256"; fi
	mv "$cache/$2.part" "$cache/$2"
}
# render <template> <destination>: fills {{TITLE}}, {{GRAFT}}, {{GODOT}}, {{RENDERER}} and {{RENDERER_FEATURE}}.
render() {
	sed -e "s|{{TITLE}}|$title|g" -e "s|{{GRAFT}}|$graft|g" -e "s|{{GODOT}}|$GODOT_VERSION|g" -e "s|{{RENDERER}}|$method|g" \
		-e "s|{{RENDERER_FEATURE}}|$feature|g" "$here/../templates/$1" >"$game/$2"
}

usage="usage: new.sh [slug] [folder] [--renderer compat|forward|mobile]   (slug: lowercase letters, digits and dashes; a terminal is asked what is missing)"
interactive=
if [ -t 0 ] && [ -t 2 ]; then interactive=1; fi
slug=
case "${1:-}" in '' | -*) ;; *)
	slug=$1
	shift
	;;
esac
renderer= folder=
while [ $# -gt 0 ]; do
	case "$1" in
	--renderer)
		[ $# -ge 2 ] || die "$usage"
		renderer=$2
		shift 2
		;;
	-*) die "$usage" ;;
	*)
		folder=$1
		shift
		;;
	esac
done
case "$renderer" in '' | compat | forward | mobile) ;; *) die "$usage" ;; esac
[ -n "$slug" ] || [ -n "$interactive" ] || die "$usage"
base=
if [ -z "$folder" ]; then
	base=$("$here/games-dir.sh" resolve 2>/dev/null) || {
		[ -n "$interactive" ] || die "no games folder is set: run just games-dir set <absolute path>, or pass a folder"
		"$here/games-dir.sh" set || die "cancelled: no game created"
		base=$("$here/games-dir.sh" resolve) || die "no games folder is set: run just games-dir set <absolute path>, or pass a folder"
	}
fi
# The slug is asked on a terminal when missing; a bad or taken one is asked again there, and refused when it came from the command line.
asked=
while :; do
	if [ -z "$slug" ]; then
		[ -n "$interactive" ] || die "$usage"
		printf 'Game slug (lowercase letters, digits, dashes): ' >&2
		read -r slug || {
			echo >&2
			die "cancelled: no game created"
		}
		[ -n "$slug" ] || die "cancelled: no game created"
		asked=1
	fi
	problem=
	case "$slug" in
	-* | *[!a-z0-9-]*) problem="not a slug: lowercase letters, digits and dashes only" ;;
	*) if [ -n "$base" ] && [ -e "$base/$slug" ]; then problem="game '$slug' already exists at $base/$slug"; fi ;;
	esac
	[ -z "$problem" ] && break
	[ -n "$asked" ] || die "$problem"
	echo "$problem" >&2
	slug=
done
if [ -n "$folder" ]; then
	game=$folder
else
	game=$base/$slug
fi
parent=$game
while [ ! -e "$parent" ]; do parent=$(dirname "$parent"); done
[ -d "$parent" ] || die "$parent is not a folder"
case "$(cd "$parent" && pwd -P)/" in
"$graft"/*) die "$game is inside this Graft: games live in their own folder, outside it" ;;
esac
if [ -e "$game" ] && [ -n "$(ls -A "$game" 2>/dev/null)" ]; then die "$game already exists and is not empty"; fi
for tool in curl unzip node git; do
	command -v "$tool" >/dev/null 2>&1 || die "$tool is missing (just setup lists what this Graft needs)"
done

# No --renderer: ask on a terminal (Enter picks the recommendation), else the default, so an agent's shell never waits.
if [ -z "$renderer" ]; then
	renderer=compat
	if [ -t 0 ] && [ -t 2 ]; then
		cat >&2 <<'EOF'
Renderer (changeable later in Project Settings, scenes may need adjusting):
  1) Compatibility  OpenGL: 2D pixel art, web export, low-end devices (recommended)
  2) Forward+       desktop, the most features (3D)
  3) Mobile         mobile devices (3D)
EOF
		while :; do
			printf 'Choose [1]: ' >&2
			read -r answer || {
				echo >&2
				die "cancelled: no game created"
			}
			case "$answer" in
			'' | 1 | compat | Compatibility) renderer=compat ;;
			2 | forward | Forward+) renderer=forward ;;
			3 | mobile | Mobile) renderer=mobile ;;
			*)
				echo "not a choice: $answer (1, 2 or 3)" >&2
				continue
				;;
			esac
			break
		done
	fi
fi
case "$renderer" in
compat) method=gl_compatibility feature="GL Compatibility" ;;
forward) method=forward_plus feature="Forward Plus" ;;
mobile) method=mobile feature="Mobile" ;;
esac

title=$(echo "$slug" | awk -F- '{ for (i = 1; i <= NF; i++) $i = toupper(substr($i, 1, 1)) substr($i, 2); print }' OFS=' ')
mkdir -p "$cache"
fetch "$GUT_URL" "gut-$GUT_VERSION.zip" "$GUT_SHA256"
fetch "$GODOT_AI_URL" "godot-ai-$GODOT_AI_VERSION.zip" "$GODOT_AI_SHA256"

mkdir -p "$game/scenes" "$game/src" "$game/specs" "$game/addons" "$game/docs/design"
render project.godot project.godot
render main.tscn scenes/main.tscn
render main.gd src/main.gd
render gitignore .gitignore
render AGENTS.md AGENTS.md
render justfile justfile
render CHANGELOG.md CHANGELOG.md
cp "$graft/.agents/skills/godot-spec/templates/spec-template.json" "$game/specs/spec-template.json"

unpack=$(mktemp -d)
trap 'rm -rf "$unpack"' EXIT INT TERM
unzip -q "$cache/gut-$GUT_VERSION.zip" '*/addons/gut/*' -d "$unpack"
mv "$unpack"/*/addons/gut "$game/addons/gut"
unzip -q "$cache/godot-ai-$GODOT_AI_VERSION.zip" -d "$unpack"
mv "$unpack/addons/godot_ai" "$game/addons/godot_ai"

node "$spec" --root "$game" index >/dev/null || die "the spec tool failed on the new game"
git -C "$game" init -q
git -C "$game" symbolic-ref HEAD refs/heads/main

game=$(cd "$game" && pwd -P)
cat <<EOF
Created $game
  "$title": Godot $GODOT_VERSION, $feature renderer, 640x360 pixel art defaults, GUT $GUT_VERSION and Godot AI $GODOT_AI_VERSION enabled, specs/ ready.
Next
  1. Import it in Godot (the editor opens a project by its path):
     Project Manager > Import > pick  $game/project.godot  > Import & Edit
  2. In the editor, the Godot AI dock: press Configure next to your MCP client, then reload MCP in it.
  3. Write docs/design/brief.md, then the first specs: just spec $game new GAME "<title>"
  4. Gate: just verify $game
EOF
