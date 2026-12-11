#!/usr/bin/env bash
# The MCP servers this Graft works with: what each is for, the entries of this project, and how each harness gets them.
# Details: docs/mcp.md.  Usage: mcp.sh [--test]
#   --test   start each stdio server of .omp/mcp.json for a handshake (initialize, tools/list) and probe each web address
set -uo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
graft=$(cd "$here/../../../.." && pwd -P)
config=$graft/.omp/mcp.json

echo "MCP servers of this project ($config; .mcp.json links to it for Claude Code)"
echo
cat <<'EOF'
godot         Godot AI (hi-godot/godot-ai): the open editor and the running game (scenes, nodes, scripts, playtests).
              Not in mcp.json on purpose: the plugin's dock writes a version-pinned command. Open a game in Godot 4.7+
              and press Configure next to your client (Editor Settings > Plugins > godot_ai/mcp_client_scope = project
              keeps the entry in the game); in AFE, paste the dock's "Run this manually" command in MCP & API keys.
pixel-engine  Pixel Engine (pixelengine.ai): pixel-art sprites and animations. Remote, OAuth sign-in, spends credits.
blender       MCP for Blender (ahujasid/mcp-for-blender): the open Blender through its addon (localhost:9876).
              Addon: uvx mcp-for-blender install-addon   (Flatpak: BLENDERMCP_ADDONS_DIR=~/.var/app/org.blender.Blender/
              config/blender/<version>/scripts/addons)

omp           reads .omp/mcp.json from the Graft root: start omp here; sign in to pixel-engine with /mcp reauth pixel-engine
Claude Code   reads .mcp.json: approve the servers on first use; sign in with /mcp
AFE           MCP & API keys, by hand, once: pixel-engine (web address, OAuth sign-in) and blender (program uvx
              mcp-for-blender, variable DISABLE_TELEMETRY=true); godot as above. Local chats only for godot and blender.
EOF
if [ -f "$config" ]; then
	echo
	echo "Entries of this project:"
	node -e 'for (const [name, s] of Object.entries(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).mcpServers)) console.log(`  ${name}: ${s.url ?? `${s.command ?? ""} ${(s.args ?? []).join(" ")}`.trim()}`)' "$config"
fi
if [ "${1:-}" = --test ]; then
	echo
	if [ ! -f "$config" ]; then echo "FAIL: no $config" >&2; exit 1; fi
	echo "Handshake (the first run of a server downloads it; it can take a minute):"
	node "$here/mcp-test.mjs" "$config"
	exit $?
fi
