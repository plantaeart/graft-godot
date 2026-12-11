#!/usr/bin/env bash
# Test of the plan checker: the draft specs of a plan are checked as approved, and a broken draft is refused.
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
graft=$(cd "$here/../../../.." && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

fail() {
	echo "FAIL: $*" >&2
	exit 1
}

[ -x "$here/check-plan-specs.sh" ] || fail "check-plan-specs.sh is missing"
check=$here/check-plan-specs.sh
game=$tmp/game
plan=plans/wall-jump
mkdir -p "$game/specs" "$game/$plan/specs/mech"
cp "$graft/.agents/skills/godot-spec/templates/spec-template.json" "$game/specs/"
printf 'config_version=5\n' >"$game/project.godot"
cat >"$game/$plan/specs/mech/S-GOD-MECH-001.md" <<'EOF'
---
code: S-GOD-MECH-001
title: Wall jump
type: MECH
status: draft
summary: The player jumps off a wall.
refs:
  - project.godot
related:
tests:
  - T-GOD-UNIT-001
---

## Intent

The player can climb a shaft.

## Rules

- R1 When the player presses jump while sliding on a wall, the game shall push it away from the wall.

## Acceptance

- A1 (R1) Given a player on a wall, When jump is pressed, Then its velocity points away from the wall. [T-GOD-UNIT-001]
EOF
"$check" "$game" "$plan" >/dev/null || fail "a valid plan was refused"
[ ! -e "$game/specs/mech/S-GOD-MECH-001.md" ] || fail "the copy of a draft was left in specs/"

sed -i '/^- R1 /a\
- R2 When the player leaves the wall, the game shall end the slide.' "$game/$plan/specs/mech/S-GOD-MECH-001.md"
"$check" "$game" "$plan" >/dev/null 2>&1 && fail "a draft with an uncovered rule was accepted"
[ ! -e "$game/specs/mech/S-GOD-MECH-001.md" ] || fail "the copy of a refused draft was left in specs/"
"$check" "$game" plans/nowhere >/dev/null 2>&1 && fail "a plan without specs was accepted"

echo "PASS check-plan-specs.sh"
