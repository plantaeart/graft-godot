#!/usr/bin/env bash
# Test of the version bump: a throwaway game with a changelog goes through each level and each refusal.
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

fail() {
	echo "FAIL: $*" >&2
	exit 1
}

[ -x "$here/bump.sh" ] || fail "bump.sh is missing"
bump=$here/bump.sh
game=$tmp/game
mkdir -p "$game"
cat >"$game/project.godot" <<'EOF'
config_version=5

[application]

config/name="Probe"
run/main_scene="res://scenes/main.tscn"
config/version="0.1.0"
EOF
cat >"$game/CHANGELOG.md" <<'EOF'
# Changelog

## [Unreleased]

### Added

- Jumping
- Coyote time

## [0.1.0] - 2026-12-01

- First playable
EOF

out=$("$bump" patch "$game") || fail "bump.sh patch exited $?"
grep -qx 'PASS 0.1.0 -> 0.1.1 (patch), 2 changelog entries released' <<<"$out" || fail "patch: $out"
grep -qx 'config/version="0.1.1"' "$game/project.godot" || fail "the version is not 0.1.1"
today=$(date +%F)
[ "$(sed -n '3p;5p' "$game/CHANGELOG.md" | tr '\n' '|')" = "## [Unreleased]|## [0.1.1] - $today|" ] ||
	fail "the changelog does not read: Unreleased, blank, then the 0.1.1 release"

"$bump" major "$game" >/dev/null 2>&1 && fail "a bump with nothing under Unreleased was accepted"
{ printf '# Changelog\n\n## [Unreleased]\n\n- Walls\n'; tail -n +4 "$game/CHANGELOG.md"; } >"$game/CHANGELOG.new"
mv "$game/CHANGELOG.new" "$game/CHANGELOG.md"
"$bump" minor "$game" >/dev/null || fail "bump.sh minor exited $?"
{ printf '# Changelog\n\n## [Unreleased]\n\n- Fix\n'; tail -n +4 "$game/CHANGELOG.md"; } >"$game/CHANGELOG.new"
mv "$game/CHANGELOG.new" "$game/CHANGELOG.md"
grep -qx 'config/version="0.2.0"' "$game/project.godot" || fail "the minor bump is not 0.2.0"
"$bump" bogus "$game" >/dev/null 2>&1 && fail "an unknown level was accepted"

# A project that never had a version line starts from 0.0.0 and gets it after its name.
sed -i '/^config\/version=/d' "$game/project.godot"
"$bump" fix "$game" >/dev/null || fail "bump.sh fix exited $?"
grep -qx 'config/version="0.0.1"' "$game/project.godot" || fail "a project without a version starts at 0.0.0"
[ "$(sed -n '/^config\/name=/ { n; p }' "$game/project.godot")" = 'config/version="0.0.1"' ] ||
	fail "the version line does not follow config/name"
"$bump" patch "$tmp/nowhere" >/dev/null 2>&1 && fail "a bump outside a game was accepted"

echo "PASS bump.sh"
