#!/usr/bin/env bash
# This Graft's own tests: every `*.test.mjs` / `*.test.ts` (node --test) of the skills and `*.test.sh` of the
# Godot ones. Needs godot, node, git, python3 (Pillow, NumPy), uvx and, for the pictures, xvfb-run; `just setup` tells what is missing. Exit 1 when any test fails.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
fail=0
mapfile -t node_tests < <(find .agents -type f \( -name '*.test.mjs' -o -name '*.test.ts' \) | sort)
if [ ${#node_tests[@]} -gt 0 ]; then
	echo "== node --test ${#node_tests[@]} files"
	node --test "${node_tests[@]}" || fail=1
fi
while IFS= read -r t; do
	echo "== bash $t"
	bash "$t" || fail=1
done < <(find .agents/skills/afe-godot-* -type f -name '*.test.sh' | sort)
exit "$fail"
