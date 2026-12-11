#!/usr/bin/env bash
# Test of the commit helper: a throwaway game with a bumped version goes through each printed command.
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

fail() {
	echo "FAIL: $*" >&2
	exit 1
}

[ -x "$here/ship.sh" ] || fail "ship.sh is missing"
ship=$here/ship.sh
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@test GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@test
game=$tmp/game
mkdir -p "$game"
cat >"$game/project.godot" <<'EOF'
config_version=5

[application]

config/name="Probe"
config/version="0.1.0"
EOF
printf '# Changelog\n\n## [Unreleased]\n' >"$game/CHANGELOG.md"
cd "$game"
git init -q
git symbolic-ref HEAD refs/heads/main
git add -A
git -c commit.gpgsign=false commit -qm 'feat: first playable'

info=$("$ship" info 'feat: jumping') || fail "info exited $?"
grep -qx 'version: 0.1.0 (no bump, no tag)' <<<"$info" || fail "info without a bump: $info"
cmd=$("$ship" commit 'feat: jumping') || fail "commit exited $?"
[ "$cmd" = "git add -A && git commit -m 'feat: jumping'" ] || fail "commit without a bump: $cmd"
[ "$("$ship" suggest-branch 'feat: add jumping')" = feat/add-jumping ] || fail "suggest-branch"

sed -i 's/^config\/version=.*/config\/version="0.2.0"/' project.godot
info=$("$ship" info 'release: v0.2.0 (jumping)') || fail "info exited $?"
grep -qx 'version: 0.1.0 -> 0.2.0 (tag v0.2.0)' <<<"$info" || fail "info with a bump: $info"
cmd=$("$ship" commit 'release: v0.2.0 (jumping)') || fail "commit exited $?"
[ "$cmd" = "git add -A && git commit -m 'release: v0.2.0 (jumping)' && git tag v0.2.0" ] || fail "commit with a bump: $cmd"
"$ship" commit 'feat: jumping' 2>&1 >/dev/null | grep -q 'WARN: version 0.1.0 -> 0.2.0' || fail "no warning for a bump without a release message"

"$ship" branch main 'feat: x' >/dev/null 2>&1 && fail "an existing branch name was accepted"
cmd=$("$ship" branch feat/jumping 'feat: jumping') || fail "branch exited $?"
[ "$cmd" = "git switch -c 'feat/jumping' && git add -A && git commit -m 'feat: jumping'" ] || fail "branch: $cmd"
printf '## What\n\nJumping.\n' >"$tmp/body.md"
pr=$("$ship" pr feat/jumping 'feat: jumping' "$tmp/body.md") || fail "pr exited $?"
grep -q "^git push -u origin 'feat/jumping' && gh pr create --base 'main' --head 'feat/jumping' --title 'feat: jumping' --body" <<<"$pr" ||
	fail "pr: $pr"
push=$("$ship" push 2>/dev/null) || fail "push exited $?"
[ "$push" = "git push -u origin 'main'" ] || fail "push: $push"
tag=$("$ship" tag-after-merge) || fail "tag-after-merge exited $?"
[ "$tag" = "git switch 'main' && git pull --ff-only && git tag v0.2.0 && git push origin v0.2.0" ] || fail "tag-after-merge: $tag"

echo "PASS ship.sh"
