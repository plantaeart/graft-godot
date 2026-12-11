#!/usr/bin/env bash
# Test of sheet2frames.gd against the real engine: a throwaway game runs its GUT tests, then the command line on a real
# sheet (needs godot; the scaffold's downloads are cached).
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
graft=$(cd "$here/../../../.." && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

fail() {
	tail -n 25 "$tmp/out" 2>/dev/null
	echo "FAIL: $*" >&2
	exit 1
}

[ -f "$here/sheet2frames.gd" ] || fail "sheet2frames.gd is missing"
gate=$graft/.agents/skills/godot-verify/scripts/verify.sh
game=$tmp/game
"$graft/.agents/skills/godot-new/scripts/new.sh" sheet-probe "$game" </dev/null >/dev/null || fail "the scaffold failed"
mkdir -p "$game/test/unit" "$game/assets"
cp "$here/../tests/test_sheet2frames.gd" "$game/test/unit/"
export GRAFT_SHEET2FRAMES=$here/sheet2frames.gd
bash "$gate" "$game" --only import,unit >"$tmp/out" 2>&1 || fail "the unit step did not pass"
grep -q 'PASS unit (.*2 tests' "$tmp/out" || fail "the two tests did not run"

# The command line, on a real 32x8 sheet.
cat >"$tmp/make_sheet.gd" <<'EOF'
extends SceneTree


func _init() -> void:
	var image := Image.create(32, 8, false, Image.FORMAT_RGBA8)
	image.fill(Color.RED)
	image.save_png("res://assets/probe.png")
	quit()
EOF
godot --headless --path "$game" --script "$tmp/make_sheet.gd" >"$tmp/out" 2>&1 || fail "the probe sheet was not written"
bash "$gate" "$game" --only import >"$tmp/out" 2>&1 || fail "the import did not pass"
godot --headless --path "$game" --script "$here/sheet2frames.gd" -- --sheet res://assets/probe.png --frames 8 --out res://assets/probe.tres >"$tmp/out" 2>&1 ||
	fail "sheet2frames exited $?"
grep -q '^WROTE res://assets/probe.tres: 8 frames of 4x8, 12 fps, looping$' "$tmp/out" || fail "no report: $(tail -n 5 "$tmp/out")"
grep -q '"frames"' "$game/assets/probe.tres" || fail "the resource has no frames"
godot --headless --path "$game" --script "$here/sheet2frames.gd" -- --sheet res://assets/probe.png --frames 7 --out res://assets/bad.tres >"$tmp/out" 2>&1 &&
	fail "a width that is not a multiple of the frame count was accepted"
grep -q 'not a multiple of 7 frames' "$tmp/out" || fail "the refusal does not say why"
[ ! -e "$game/assets/bad.tres" ] || fail "a refused sheet still wrote a resource"

echo "PASS sheet2frames.gd"
