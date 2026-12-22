#!/usr/bin/env bash
# Tests of art.sh tileset (atlas, .tres loaded by Godot, determinism, --check) and of the verify gate's art step.
# Skips what needs godot or the 3D tools when they are absent.
set -uo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
art="bash $here/art.sh"
verify=$here/../../afe-godot-verify/scripts/verify.sh
godot=${GODOT:-godot}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
fails=0
ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; fails=$((fails + 1)); }
expect() { local label=$1; shift; if "$@" >"$tmp/out" 2>&1; then ok "$label"; else bad "$label"; cat "$tmp/out"; fi; }
refuse() { local label=$1 re=$2; shift 2; if "$@" >"$tmp/out" 2>&1; then bad "$label (passed)"; elif grep -q -E "$re" "$tmp/out"; then ok "$label"; else bad "$label (wrong message)"; cat "$tmp/out"; fi; }

game=$tmp/game
mkdir -p "$game"
printf 'config_version=5\n[application]\nconfig/name="t"\n' >"$game/project.godot"
cat >"$tmp/ground.tileset.json" <<'J'
{"tile_size": 4, "columns": 2, "palette": {"g": "#38b764", "d": "#566c86"},
 "tiles": {"grass": ["gggg", "gggg", "gggg", "gggg"], "dirt": ["dddd", "d..d", "d..d", "dddd"], "mix": ["gdgd", "dgdg", "gdgd", "dgdg"]}}
J

expect "tileset renders" $art tileset "$game" "$tmp/ground.tileset.json"
python3 - "$game" <<'P' && ok "atlas is 2 columns x 2 rows of 4px tiles" || bad "atlas size"
import sys
from PIL import Image
assert Image.open(sys.argv[1] + "/assets/tiles/ground.png").size == (8, 8)
P
[ -f "$game/assets/source/ground.tileset.json" ] && ok "source kept" || bad "source kept"
cp "$game/assets/tiles/ground.png" "$tmp/a.png"; cp "$game/assets/tiles/ground.tres" "$tmp/a.tres"
$art tileset "$game" "$tmp/ground.tileset.json" >/dev/null
cmp -s "$tmp/a.png" "$game/assets/tiles/ground.png" && cmp -s "$tmp/a.tres" "$game/assets/tiles/ground.tres" && ok "tileset is deterministic" || bad "tileset is deterministic"
expect "tileset --check passes" $art tileset "$game" "$game/assets/source/ground.tileset.json" --check

bad_spec() { sed "$1" "$tmp/ground.tileset.json" >"$tmp/bad.tileset.json"; }
bad_spec 's/"dddd", "d..d", "d..d", "dddd"/"dddd", "d..d", "d..d"/'
refuse "a short tile is refused" "tile 'dirt'.*is 4x3, tile_size is 4" $art tileset "$game" "$tmp/bad.tileset.json"
bad_spec 's/"gggg", "gggg", "gggg", "gggg"/"gggg", "gggg", "ggxg", "gggg"/'
refuse "an unknown character is refused" "tile 'grass' row 2 col 2: 'x'" $art tileset "$game" "$tmp/bad.tileset.json"

if command -v "$godot" >/dev/null 2>&1; then
	"$godot" --headless --path "$game" --import >"$tmp/import.log" 2>&1
	cat >"$tmp/load.gd" <<'G'
extends SceneTree
func _init() -> void:
	var ts: TileSet = load("res://assets/tiles/ground.tres")
	var src: TileSetAtlasSource = ts.get_source(0)
	print("TILESET %s %d %s %s %s" % [ts.tile_size, src.get_tiles_count(), src.texture.get_size(), src.has_tile(Vector2i(0, 1)), src.has_tile(Vector2i(1, 1))])
	quit()
G
	"$godot" --headless --path "$game" --script "$tmp/load.gd" 2>&1 | grep '^TILESET' >"$tmp/out"
	[ "$(cat "$tmp/out")" = "TILESET (4, 4) 3 (8.0, 8.0) true false" ] && ok "godot loads the .tres: 3 tiles, 4px, atlas 8x8" || { bad "godot loads the .tres"; cat "$tmp/out"; }
else
	echo "skip godot tests: godot not found"
fi

# the gate's art step
echo "--- gate"
if [ ! -d "$here/../../../../.cache/model/node_modules/three" ] && [ -z "${MODEL_NODE_MODULES:-}" ]; then
	echo "skip model gate tests: run just setup"
elif ! command -v "$godot" >/dev/null 2>&1; then
	echo "skip model gate tests: godot not found"
else
	cat >"$tmp/crate.model.json" <<'J'
{"parts": [{"name": "Body", "shape": "box"}], "clips": {"spin": {"loop": true, "tracks": [{"part": "Body", "property": "rotation", "times": [0, 1], "values": [[0, 0, 0], [0, 360, 0]]}]}}}
J
	expect "model renders" $art model "$game" "$tmp/crate.model.json"
	expect "the kept spec is not newer than the model" test ! "$game/assets/source/crate.model.json" -nt "$game/assets/models/crate.glb"
	expect "model --check passes" $art model "$game" "$tmp/crate.model.json" --check
	"$godot" --headless --path "$game" --import >/dev/null 2>&1
	expect "gate art step passes" bash "$verify" "$game" --only art
	cp "$game/assets/tiles/ground.png" "$tmp/ground.keep"
	python3 -c "
from PIL import Image
p='$game/assets/tiles/ground.png'
i=Image.open(p).convert('RGBA'); i.putpixel((0,0),(255,0,0,255)); i.save(p)"
	refuse "gate fails on an altered atlas" "ground.png is not what" bash "$verify" "$game" --only art
	cp "$tmp/ground.keep" "$game/assets/tiles/ground.png"
	cp "$game/assets/models/crate.glb" "$tmp/crate.keep"
	printf x >>"$game/assets/models/crate.glb"
	refuse "gate fails on an altered model" "crate.glb is not what" bash "$verify" "$game" --only art
	cp "$tmp/crate.keep" "$game/assets/models/crate.glb"
	expect "gate passes again" bash "$verify" "$game" --only art
	# a glb without a mesh: an empty node
	MODS=$(ls -d "$here"/../../../../.cache/model/node_modules)
	node --input-type=module -e "
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const { Document, NodeIO } = await import(pathToFileURL('${MODS}/@gltf-transform/core/dist/index.js').href);
const d = new Document(); d.createScene('s').addChild(d.createNode('Empty'));
writeFileSync('$game/assets/models/empty.glb', await new NodeIO().writeBinary(d));" || bad "empty.glb could not be written"
	[ -f "$game/assets/models/empty.glb" ] || bad "empty.glb is missing"
	rm "$game/assets/source/crate.model.json"
	"$godot" --headless --path "$game" --import >/dev/null 2>&1
	refuse "gate fails on a model without a mesh" "empty.glb has no MeshInstance3D" bash "$verify" "$game" --only art
fi
[ "$fails" = 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
