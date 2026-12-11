#!/usr/bin/env bash
# Test of the commit target picker: a temp games folder with a dirty repo, a clean one and a plain folder.
# Usage: target_test.sh
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@test GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@test
export TARGET_GAMES_DIR=$tmp/games
unset GRAFT_GODOT_GAMES_DIR
target=$here/target.sh

fail() {
	echo "FAIL: $*" >&2
	exit 1
}
repo() {
	mkdir -p "$1"
	git -C "$1" init -q
	git -C "$1" symbolic-ref HEAD refs/heads/main
	printf 'config/version="0.1.0"\n' >"$1/project.godot"
	git -C "$1" add -A
	git -C "$1" -c commit.gpgsign=false commit -qm 'feat: first'
}

[ -x "$target" ] || fail "target.sh is missing"
repo "$tmp/games/a"
repo "$tmp/games/b"
repo "$tmp/games/c d"
mkdir -p "$tmp/games/plain"
echo change >"$tmp/games/a/new.txt"

list=$("$target" list) || fail "list exited $?"
grep -q '^graft | ' <<<"$list" || fail "the Graft is not listed: $list"
grep -qxF "a | $tmp/games/a | main | 1 changed | 0.1.0" <<<"$list" || fail "the dirty game is not described: $list"
grep -qxF "b | $tmp/games/b | main | 0 changed | 0.1.0" <<<"$list" || fail "the clean game is not described: $list"
grep -qF 'plain' <<<"$list" && fail "a folder that is not a git repository was listed"

cmd=$("$target" ship a commit 'feat: x') || fail "ship a commit exited $?"
[ "$cmd" = "cd '$tmp/games/a' && git add -A && git commit -m 'feat: x'" ] || fail "commit line: $cmd"
cmd=$("$target" ship "$tmp/games/c d" commit 'feat: y') || fail "ship by path exited $?"
[ "$cmd" = "cd '$tmp/games/c d' && git add -A && git commit -m 'feat: y'" ] || fail "path with a space: $cmd"
info=$("$target" ship b info 'feat: z') || fail "ship b info exited $?"
grep -qx 'branch:  main' <<<"$info" || fail "info is not read in the game: $info"
grep -q 'cd ' <<<"$info" && fail "info must not get a cd prefix: $info"
printf '## What\n\nbody\n' >"$tmp/body.md"
cmd=$("$target" ship a pr feat/x 'feat: x' "$tmp/body.md") || fail "ship a pr exited $?"
case "$cmd" in "cd '$tmp/games/a' && git push -u origin 'feat/x' && gh pr create"*) ;; *) fail "pr line: $cmd" ;; esac

"$target" ship nope info 'feat: z' >/dev/null 2>&1 && fail "an unknown target was accepted"
"$target" ship "$tmp/games/plain" info 'feat: z' >/dev/null 2>&1 && fail "a folder that is not a git repository was accepted"

echo "PASS target.sh"
