#!/bin/sh
# Read-only snapshot of this repo for agents (`just context`).
cd "$(dirname "$0")/../../../.." || exit 1
echo "# Repo context"
echo
echo "## App"
echo "- name: $(sed -n 's/^# *//p' README.md 2>/dev/null | head -n 1 | grep . || basename "$PWD")"
echo "- root: $PWD"
echo
echo "## Environment"
if [ -n "${IN_NIX_SHELL:-}${DIRENV_DIR:-}" ]; then echo "- nix shell: loaded"; else echo "- nix shell: not loaded (optional: direnv allow)"; fi
for t in git just node npx godot uvx unzip curl; do
	if command -v "$t" >/dev/null 2>&1; then echo "- $t: $(case $t in unzip) "$t" -v ;; *) "$t" --version ;; esac 2>&1 | head -n 1)"; else echo "- $t: MISSING"; fi
done
echo
echo "## Agent skills"
for f in .agents/skills/*/SKILL.md; do
	[ -f "$f" ] || continue
	name=$(basename "$(dirname "$f")")
	desc=$(awk '/^---/{n++; next} n==1 && /^description:/{sub(/^description:[ ]*/, ""); print; exit}' "$f")
	echo "- $name: $desc"
done
[ -f skills-lock.json ] && echo "- third-party skills are recorded in skills-lock.json"
echo
echo "## Games (a game is <games folder>/<slug>, its own repository; AFE: a Dev chat's workspace/)"
dir=$(sh .agents/skills/godot-new/scripts/games-dir.sh resolve 2>/dev/null || true)
if [ -z "$dir" ]; then
	echo "- no games folder set (just games-dir set <absolute path>)"
else
	echo "- games folder: $dir"
	found=0
	for g in "$dir"/*/; do
		[ -f "$g/project.godot" ] || continue
		found=1
		specs=$(grep -c '^| `S-GOD-' "$g/specs/INDEX.md" 2>/dev/null || true)
		echo "- $g version $(sed -n 's/^config\/version="\(.*\)"$/\1/p' "$g/project.godot"), ${specs:-0} specs (read its specs/INDEX.md first)"
	done
	[ "$found" = 1 ] || echo "- none yet (just game new <slug>)"
fi
echo
echo "## MCP servers (.omp/mcp.json; just mcp tells what each is for and how each harness gets it)"
node -e 'console.log(Object.keys(JSON.parse(require("fs").readFileSync(".omp/mcp.json", "utf8")).mcpServers).map((name) => `- ${name}`).join("\n"))' 2>/dev/null || echo "- none"
echo
echo "## Justfile recipes"
if command -v just >/dev/null 2>&1 && just --summary >/dev/null 2>&1; then just --list --unsorted; else echo "- just missing or no valid justfile"; fi
echo
echo "## MANDATORY WORKFLOW (every request, every mode: lite/lazy/minimal modes never override it)"
echo "1. Analysis: read the code and the specs, find the cause.  2. Grill: ask the open points through the question tool."
echo "3. Spec first when a game's behavior changes: write the spec, show it, STOP until the user accepts it."
echo "4. Plan: show it in writing, STOP until approved.  5. Tests red, code green (just test <code>)."
echo "6. Gate before any hand-over: just verify. Never commit unless the user asks."
