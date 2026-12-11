#!/usr/bin/env bash
# Which repository a commit is for: this Graft or one game of the user's games folder.
#   list                          one line per repo: <name> | <path> | <branch> | <N> changed | <version>
#   ship <graft|slug|path> <args> run godot-commit's ship.sh inside that repo; the lines that run a change get a
#                                 `cd '<repo>' &&` prefix, so a printed command works from any folder
# The games folder is `just games-dir` (TARGET_GAMES_DIR overrides it). A path outside it is accepted too.
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
graft=$(cd "$here/../../../.." && pwd -P)
ship=$graft/.agents/skills/godot-commit/scripts/ship.sh

die() {
	echo "FAIL: $*" >&2
	exit 2
}
games_dir() {
	if [ -n "${TARGET_GAMES_DIR:-}" ]; then printf '%s\n' "$TARGET_GAMES_DIR"; else sh "$graft/.agents/skills/godot-new/scripts/games-dir.sh" resolve 2>/dev/null || true; fi
}
is_repo() { [ -e "$1/.git" ]; }
version_of() {
	sed -n 's/^config\/version="\(.*\)"$/\1/p; s/^version:[[:space:]]*\([0-9][^[:space:]]*\)$/\1/p' "$1/project.godot" "$1/afe.yaml" 2>/dev/null | head -n 1
}
describe() {
	local changed
	changed=$(git -C "$2" status --short | wc -l)
	echo "$1 | $2 | $(git -C "$2" branch --show-current) | $((changed)) changed | $(version_of "$2" || true)"
}

case "${1:-}" in
list)
	describe graft "$graft"
	dir=$(games_dir)
	[ -n "$dir" ] || { echo "no games folder is set (just games-dir set <absolute path>)" >&2; exit 0; }
	for g in "$dir"/*/; do
		g=${g%/}
		if is_repo "$g"; then describe "$(basename "$g")" "$g"; fi
	done
	;;
ship)
	[ -n "${2:-}" ] && [ -n "${3:-}" ] || die 'usage: target.sh ship <graft|slug|path> <ship.sh args>'
	case "$2" in
	graft) repo=$graft ;;
	*/*) repo=$2 ;;
	*) repo=$(games_dir)/$2 ;;
	esac
	[ -d "$repo" ] || die "no such repository: $2 (target.sh list shows the choices)"
	is_repo "$repo" || die "not a git repository: $repo"
	repo=$(cd "$repo" && pwd -P)
	out=$(cd "$repo" && bash "$ship" "${@:3}")
	case "$3" in
	commit | branch | pr | push | tag-after-merge)
		q=${repo//\'/\'\\\'\'}
		printf '%s\n' "$out" | awk -v p="cd '$q' && " 'NR == 1 { printf "%s", p } { print }'
		;;
	*) printf '%s\n' "$out" ;;
	esac
	;;
*) die 'usage: target.sh <list|ship> ...' ;;
esac
