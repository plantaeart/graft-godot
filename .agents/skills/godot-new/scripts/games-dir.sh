#!/bin/sh
# The default folder of the user's games (a game is <games folder>/<slug>, its own git repository).
# Usage: games-dir.sh [show | set [absolute path] | clear | resolve]
#   show      print the folder, or say none is set (exit 1)
#   resolve   print the folder only (exit 1 when none is set): for scripts
#   set       test the folder (a ✓ per check, a ✗ and the reason on the failing one), then save it. Without a path,
#             or when a check fails, on a terminal it asks again; without a terminal it fails (exit 2).
#             Ctrl-D or an empty answer cancels (exit 1). Colors only on a terminal and without NO_COLOR.
# GRAFT_GODOT_GAMES_DIR overrides the saved setting, which lives at ${XDG_CONFIG_HOME:-~/.config}/graft-godot/games-dir.
set -eu

conf=${XDG_CONFIG_HOME:-$HOME/.config}/graft-godot/games-dir
graft=$(cd "$(dirname "$0")/../../../.." && pwd -P)
usage="usage: games-dir.sh [show | set [absolute path] | clear | resolve]"

die() {
	echo "FAIL: $*" >&2
	exit 2
}
current() {
	if [ -n "${GRAFT_GODOT_GAMES_DIR:-}" ]; then
		printf '%s\n' "$GRAFT_GODOT_GAMES_DIR"
	elif [ -s "$conf" ]; then
		cat "$conf"
	else
		return 1
	fi
}
# color <fd> <ansi code> <text>: the text, colored when that stream is a terminal.
color() {
	if [ -t "$1" ] && [ -z "${NO_COLOR:-}" ]; then printf '\033[%sm%s\033[0m' "$2" "$3"; else printf '%s' "$3"; fi
}
pass() { { color 2 32 ✓ && printf ' %s\n' "$*"; } >&2; }
bad() { { color 2 31 "✗ $*" && echo; } >&2; }
# check_path <path>: nothing is created. Shows each check; returns 1 at the first that fails.
check_path() {
	p=${1%/}
	case "$p" in
	/*) ;;
	*)
		bad "not an absolute path: a full path starts with /"
		return 1
		;;
	esac
	case "$p/" in
	*/../*)
		bad "a path with .. is not accepted: give the full path"
		return 1
		;;
	esac
	pass "absolute path"
	# The nearest existing ancestor decides whether the folder can exist and be written.
	top=$p
	while [ -n "$top" ] && [ ! -e "$top" ]; do top=${top%/*}; done
	top=${top:-/}
	if [ ! -d "$top" ]; then
		bad "$top is not a folder"
		return 1
	fi
	if [ -e "$p" ]; then pass "folder exists"; else pass "new folder, $top exists"; fi
	full=$(cd "$top" && pwd -P)${p#"$top"}
	case "$full/" in
	"$graft"/*)
		bad "$full is inside this Graft: games live in their own folder, outside it"
		return 1
		;;
	esac
	pass "outside this Graft"
	if ! probe=$(mktemp "$top/.games-dir-probe.XXXXXX" 2>/dev/null); then
		bad "cannot write in $top"
		return 1
	fi
	rm -f "$probe"
	pass "writable"
}
cancel() {
	echo "cancelled: no games folder saved" >&2
	exit 1
}

case "${1:-show}" in
show)
	current || {
		echo "no games folder is set: run just games-dir set <absolute path>" >&2
		exit 1
	}
	;;
resolve) current ;;
set)
	path=${2:-}
	typed=0
	while :; do
		if [ -z "$path" ]; then
			[ -t 0 ] || die "$usage   (a full path, e.g. /home/you/godot-games)"
			printf 'Full path of your games folder: ' >&2
			read -r path || {
				echo >&2
				cancel
			}
			[ -n "$path" ] || cancel
			case "$path" in "~" | "~/"*) path=$HOME${path#\~} ;; esac
			typed=1
		fi
		if check_path "$path"; then
			if [ "$typed" = 1 ] && [ ! -e "$path" ]; then
				printf 'Create %s? [Y/n] ' "$path" >&2
				read -r answer || {
					echo >&2
					cancel
				}
				case "$answer" in n | N | no | No | NO)
					path=
					continue
					;;
				esac
			fi
			break
		fi
		[ -t 0 ] || exit 2
		path=
		typed=0
	done
	want=${path%/}
	mkdir -p "$path"
	dir=$(cd "$path" && pwd -P)
	mkdir -p "$(dirname "$conf")"
	printf '%s\n' "$dir" >"$conf"
	{ color 1 32 "✓ games folder: $dir" && if [ "$want" != "$dir" ]; then printf ' (you typed %s)' "$want"; fi && echo; }
	if [ -n "${GRAFT_GODOT_GAMES_DIR:-}" ]; then
		{ color 2 33 "! GRAFT_GODOT_GAMES_DIR is set to $GRAFT_GODOT_GAMES_DIR and overrides this saved folder" && echo; } >&2
	fi
	;;
clear) rm -f "$conf" ;;
*) die "$usage" ;;
esac
