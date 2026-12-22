#!/usr/bin/env bash
# Self-test of play.sh: a throwaway game with a player that jumps and moves on input goes through a passing session, a
# failing one, a broken script and a missing node. Needs godot, node and git. Usage: bash play_test.sh
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
skills=$(cd "$here/../.." && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
fail=0
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: got $2, wanted $3"; fail=1; fi; }

game=$tmp/game
sh "$skills/afe-godot-new/scripts/new.sh" "$game" >/dev/null || { echo "FAIL scaffold"; exit 1; }
mkdir -p "$game/src"
cat >"$game/src/player.gd" <<'GD'
extends Node2D

var jumps := 0
var moved := 0.0


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("jump"):
		jumps += 1


func _process(delta: float) -> void:
	moved += Input.get_axis("left", "right") * 100.0 * delta
GD
cat >"$game/scenes/play.tscn" <<'TSCN'
[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://src/player.gd" id="1"]

[node name="Root" type="Node2D"]

[node name="Player" type="Node2D" parent="."]
script = ExtResource("1")
TSCN
printf '\n[input]\n\njump={\n"deadzone": 0.2,\n"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":32,"key_label":0,"unicode":32,"location":0,"echo":false,"script":null)]\n}\nleft={\n"deadzone": 0.2,\n"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":65,"key_label":0,"unicode":97,"location":0,"echo":false,"script":null)]\n}\nright={\n"deadzone": 0.2,\n"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":68,"key_label":0,"unicode":100,"location":0,"echo":false,"script":null)]\n}\n' >>"$game/project.godot"
godot --headless --path "$game" --import >/dev/null 2>&1

cat >"$tmp/pass.json" <<'JSON'
{"scene": "res://scenes/play.tscn", "steps": [
  {"expect": "Player:jumps", "eq": 0},
  {"key": "SPACE"}, {"frames": 2},
  {"expect": "Player:jumps", "ge": 1},
  {"hold": "right", "for": 0.3},
  {"expect": "Player:moved", "gt": 10},
  {"print": "Player:position"},
  {"screenshot": "after-move"}
]}
JSON
out=$(bash "$here/play.sh" "$game" "$tmp/pass.json" 2>&1); code=$?
check "a passing session exits 0" "$code" 0
check "it counts the checks" "$(grep -c '^PASS' <<<"$out")" 3
check "a screenshot without a window is skipped, not faked" "$(grep -c '^SKIP screenshot' <<<"$out")" 1

cat >"$game/scenes/red.tscn" <<'TSCN'
[gd_scene format=3]

[node name="Root" type="ColorRect"]
offset_right = 4000.0
offset_bottom = 4000.0
color = Color(1, 0, 0, 1)
TSCN
check "a shot of a scene that is not there is a usage error" "$(bash "$here/shot.sh" "$game" scenes/none.tscn >/dev/null 2>&1; echo $?)" 2
if command -v xvfb-run >/dev/null 2>&1; then
	out=$(bash "$here/shot.sh" "$game" scenes/red.tscn 2>&1); code=$?
	check "a shot of a scene exits 0" "$code" 0
	png=$(sed -n 's/^SHOT //p' <<<"$out")
	check "it is a picture of the scene, not a blank one" "$(python3 -c 'import sys; from PIL import Image; i = Image.open(sys.argv[1]).convert("RGB"); print(i.getpixel((i.width // 2, i.height // 2)))' "$png" 2>&1)" "(255, 0, 0)"
	out=$(bash "$here/play.sh" "$game" "$tmp/pass.json" --window 2>&1)
	check "a session with --window writes its screenshot, also as the last step" "$(grep -c '^SHOT .*after-move.png' <<<"$out")" 1
else
	echo "skip shots: no xvfb-run"
fi
bin=$tmp/bin; mkdir -p "$bin"
for tool in bash dirname basename mktemp rm grep realpath uname cat env; do ln -s "$(command -v "$tool")" "$bin/$tool"; done
check "with no display at all it says so" "$(env -u DISPLAY -u WAYLAND_DISPLAY PATH="$bin" bash "$here/shot.sh" "$game" scenes/red.tscn >/dev/null 2>&1; echo $?)" "$([ "$(uname)" = Linux ] && echo 3 || echo 1)"

echo '{"scene": "res://scenes/play.tscn", "steps": [{"expect": "Player:jumps", "gt": 5}]}' >"$tmp/fail.json"
out=$(bash "$here/play.sh" "$game" "$tmp/fail.json" 2>&1); code=$?
check "a failed check exits 1" "$code" 1
check "and says what it got" "$(grep -c 'FAIL Player:jumps: got 0, wanted gt 5' <<<"$out")" 1

echo '{"scene": "res://scenes/play.tscn", "steps": [{"expect": "Nobody:x", "eq": 1}]}' >"$tmp/missing.json"
check "a missing node is a failure" "$(bash "$here/play.sh" "$game" "$tmp/missing.json" >/dev/null 2>&1; echo $?)" 1

printf 'extends Node2D\nfunc _ready(:\n\tpass\n' >"$game/src/player.gd"
check "a script error in the game is a failure" "$(bash "$here/play.sh" "$game" "$tmp/pass.json" >/dev/null 2>&1; echo $?)" 1
check "a bad script file is a usage error" "$(bash "$here/play.sh" "$game" "$tmp/nope.json" >/dev/null 2>&1; echo $?)" 2
exit "$fail"
