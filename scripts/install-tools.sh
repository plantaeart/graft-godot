#!/bin/sh
# Installs the pinned npm tools the art skill needs into the Graft's git-ignored .cache/, only when missing
# (so a seed keeps its sound and setup works offline afterwards). No arguments. Prints ok/MISSING per tool;
# exits 1 when one is still missing.
set -u
cd "$(dirname "$0")/.." || exit 1
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then ok=$(printf '\033[32m'); bad=$(printf '\033[31m'); off=$(printf '\033[0m'); else ok=; bad=; off=; fi
failed=0
# package@version:cache folder:package name
for p in jsfxr@1.4.1:jsfxr:jsfxr three@0.188.0:model:three @gltf-transform/core@4.5.1:model:@gltf-transform/core @gltf-transform/functions@4.5.1:model:@gltf-transform/functions; do
	pkg=${p%%:*}; rest=${p#*:}; dir=${rest%%:*}; name=${rest#*:}
	[ -d ".cache/$dir/node_modules/$name" ] || npm install --ignore-scripts --silent --no-audit --no-fund --prefix ".cache/$dir" "$pkg" >/dev/null 2>&1
	if [ -d ".cache/$dir/node_modules/$name" ]; then
		echo "${ok}ok${off}      $name (.cache/$dir)"
	else
		echo "${bad}MISSING${off} $name (npm install --ignore-scripts --prefix .cache/$dir $pkg)"
		failed=1
	fi
done
[ "$failed" = 0 ] || echo "install-tools: some tools are missing: check the network and that npm works, then run it again" >&2
exit "$failed"
