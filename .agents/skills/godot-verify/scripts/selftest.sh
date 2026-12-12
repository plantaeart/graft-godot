#!/usr/bin/env bash
# End-to-end test of the Graft: a throwaway game goes through the scaffold and the gate, verdict by verdict.
# Usage: selftest.sh   (needs godot, uvx, node and unzip; about a minute)
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
graft=$(cd "$here/../../../.." && pwd -P)
spec=$graft/.agents/skills/godot-spec/scripts/spec.ts
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

fail() {
	tail -n 25 "$tmp/out" 2>/dev/null
	echo "FAIL: $*" >&2
	exit 1
}

[ -f "$here/verify.sh" ] || fail "verify.sh is missing"
game=$tmp/game
"$graft/.agents/skills/godot-new/scripts/new.sh" selftest-game "$game" </dev/null >/dev/null || fail "the scaffold failed"

gate() {
	bash "$here/verify.sh" "$game" "$@" >"$tmp/out" 2>&1
}
# passed <name> <gate arguments>: the gate must end with ALL PASS.
passed() {
	local name=$1
	shift
	if gate "$@" && tail -n 1 "$tmp/out" | grep -q '^ALL PASS'; then echo "ok   $name"; else fail "$name: expected ALL PASS"; fi
}
# failed <name> <step> <gate arguments>: the gate must fail at that step.
failed() {
	local name=$1 step=$2
	shift 2
	if ! gate "$@" && grep -q "^FAIL $step " "$tmp/out"; then echo "ok   $name"; else fail "$name: expected FAIL $step"; fi
}
# write_spec <acceptance item>...: the one spec of the game, with the test codes its items name.
write_spec() {
	mkdir -p "$game/specs/game"
	{
		cat <<'EOF'
---
code: S-GOD-GAME-001
title: The game starts and counts
type: GAME
status: implemented
summary: The main scene loads and the score counter adds points.
refs:
  - project.godot
related:
tests:
EOF
		for item in "$@"; do printf '%s\n' "$item" | grep -o 'T-GOD-[A-Z]*-[0-9]*' | sed 's/^/  - /'; done
		printf '%s\n' '---' '' '## Intent' '' 'The game opens on its main scene and keeps a score.' \
			'' '## Rules' '' '- R1 When the game starts, the game shall load its main scene.' \
			'- R2 When points are added to the counter, the game shall never go down.' '' '## Acceptance' ''
		for item in "$@"; do printf -- '- %s\n' "$item"; done
	} >"$game/specs/game/S-GOD-GAME-001.md"
	node "$spec" --root "$game" index >/dev/null
}
# write_unit_tests: the counter test, with or without the failing one.
write_unit_tests() {
	mkdir -p "$game/test/unit"
	cat >"$game/test/unit/test_counter.gd" <<'EOF'
extends GutTest


func test_t_god_unit_001_add_increases_the_total() -> void:
	var counter := Counter.new()
	counter.add(5)
	assert_eq(counter.total, 5)
EOF
	if [ "${1:-}" = failing ]; then
		cat >>"$game/test/unit/test_counter.gd" <<'EOF'


func test_t_god_unit_002_never_goes_down() -> void:
	var counter := Counter.new()
	counter.add(-3)
	assert_eq(counter.total, 1, "probe failure")
EOF
	fi
}

A2='A2 (R2) Given a counter, When 5 points are added, Then its total is 5. [T-GOD-UNIT-001]'
A3='A3 (R2) Given a counter, When negative points are added, Then its total stays. [T-GOD-UNIT-002]'

passed 'a fresh game passes the gate' --no-e2e

cat >"$game/src/counter.gd" <<'EOF'
class_name Counter
extends RefCounted

var total := 0


func add(points: int) -> void:
	total += maxi(points, 0)
EOF
write_unit_tests
write_spec "$A2"
passed 'a game with a passing unit test' --no-e2e

write_unit_tests failing
write_spec "$A2" "$A3"
failed 'a failing unit test fails the gate at unit' unit --no-e2e

write_unit_tests
write_spec "$A2"
cat >"$game/src/broken.gd" <<'EOF'
extends RefCounted


func value() -> int:
	return "not an int"
EOF
failed 'a broken script fails the gate at scripts' scripts --no-e2e
rm "$game/src/broken.gd"

printf 'extends RefCounted\n\n\nvar   ugly   =   1\n' >"$game/src/ugly.gd"
failed 'an unformatted script fails the gate at lint' lint --no-e2e
rm "$game/src/ugly.gd"

mkdir -p "$game/assets/source" "$game/assets/sprites"
echo '{"palette": {"k": "#102030"}, "animations": {"idle": [["k"]]}}' >"$game/assets/source/dot.json"
failed 'a sprite spec without its sheet fails the gate at art' art --no-e2e
python3 "$graft/.agents/skills/godot-art/scripts/sprite.py" "$game/assets/source/dot.json" "$game/assets/sprites" >/dev/null
passed 'a sprite spec with its sheet passes the art step' --only art
rm -r "$game/assets/source" "$game/assets/sprites/dot_idle.png"

mkdir -p "$game/test/e2e"
cat >"$game/test/e2e/test_main_scene.gd" <<'EOF'
extends GutTest


func test_t_god_e2e_001_main_scene_enters_the_tree() -> void:
	var main: Node = load("res://scenes/main.tscn").instantiate()
	add_child_autofree(main)
	await wait_frames(2)
	assert_true(is_instance_valid(main))
EOF
write_spec 'A1 (R1) Given the game, When the main scene is instantiated, Then it enters the tree. [T-GOD-E2E-001]' "$A2"
passed 'the whole gate passes with unit and e2e tests'

cat >"$game/src/main.gd" <<'EOF'
extends Node2D


func _ready() -> void:
	get_node("Nope")
EOF
failed 'a runtime error fails the gate at e2e' e2e
cp "$graft/.agents/skills/godot-new/templates/main.gd" "$game/src/main.gd"

passed 'one test by its code' --only unit --grep T_GOD_unit_001
grep -q 'PASS unit (.*1 test' "$tmp/out" || fail "the filtered run did not run exactly one test"

echo "PASS selftest"
