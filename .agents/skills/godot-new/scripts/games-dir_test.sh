#!/usr/bin/env bash
# Test of the games folder setting: set, show, clear, the override and the refusals, in a temp config folder.
# Usage: games-dir_test.sh
set -eu
here=$(cd "$(dirname "$0")" && pwd)
graft=$(cd "$here/../../../.." && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM
export XDG_CONFIG_HOME=$tmp/cfg
unset GRAFT_GODOT_GAMES_DIR
gd=$here/games-dir.sh

fail() {
	echo "FAIL: $*" >&2
	exit 1
}

[ -f "$gd" ] || fail "games-dir.sh is missing"
sh "$gd" show >/dev/null 2>&1 && fail "show succeeded with no setting"
sh "$gd" resolve >/dev/null 2>&1 && fail "resolve succeeded with no setting"

sh "$gd" set games >/dev/null 2>&1 && fail "a relative path was accepted"
[ ! -e "$XDG_CONFIG_HOME/graft-godot/games-dir" ] || fail "a refused path was saved"

conf=$XDG_CONFIG_HOME/graft-godot/games-dir
refused() { # refused <reason> <path>: set must fail, save nothing and create nothing
	sh "$gd" set "$2" </dev/null >/dev/null 2>&1 && fail "$1 was accepted"
	[ ! -e "$conf" ] || fail "$1 was refused but saved"
}
refused "no path and no terminal" ""
refused "a folder inside the Graft" "$graft/my-games"
[ ! -e "$graft/my-games" ] || fail "a refused folder inside the Graft was created"
refused "the Graft itself" "$graft"
refused "a path with .." "$tmp/x/../y"
touch "$tmp/afile"
refused "a folder under a file" "$tmp/afile/sub"
if [ "$(id -u)" != 0 ]; then
	mkdir -p "$tmp/ro"
	chmod 555 "$tmp/ro"
	refused "a new folder in a read-only parent" "$tmp/ro/new"
	[ ! -e "$tmp/ro/new" ] || fail "a refused folder was created"
	refused "a read-only folder" "$tmp/ro"
	chmod 755 "$tmp/ro"
fi

# The interactive loop on a terminal (a pseudo-terminal): two bad answers, then a new folder, confirmed.
if command -v python3 >/dev/null 2>&1; then
	python3 - "$gd" "$graft/inside" "$tmp/typed/new" >"$tmp/tty.log" <<'PY'
import os, pty, select, sys, time
script, inside, new = sys.argv[1:4]
answers = ["games\n", inside + "\n", new + "\n", "y\n"]
pid, fd = pty.fork()
if pid == 0:
    os.execvp("sh", ["sh", script, "set"])
out, sent, end = b"", 0, time.time() + 30
while time.time() < end:
    ready, _, _ = select.select([fd], [], [], 0.3)
    if not ready:
        continue
    try:
        data = os.read(fd, 4096)
    except OSError:
        break
    if not data:
        break
    out += data
    if (out.endswith(b": ") or out.endswith(b"] ")) and sent < len(answers):
        os.write(fd, answers[sent].encode())
        sent += 1
print(out.decode().replace("\r", ""))
PY
	[ "$(sh "$gd" show 2>/dev/null)" = "$(cd "$tmp/typed/new" && pwd -P)" ] || fail "the interactive prompt did not end on the third answer: $(cat "$tmp/tty.log")"
	grep -q 'absolute' "$tmp/tty.log" || fail "the first refusal gave no reason"
	grep -q 'inside this Graft' "$tmp/tty.log" || fail "the second refusal gave no reason"
	sh "$gd" clear
fi

# What the user sees: a ✓ per passed check, a ✗ and the reason on the failing one, no escape codes off a terminal.
out=$(sh "$gd" set "$tmp/seen/new" 2>&1) || fail "set exited $?: $out"
for check in 'absolute path' 'outside this Graft' 'new folder' 'writable'; do
	grep -q "✓ .*$check" <<<"$out" || fail "no ✓ for '$check': $out"
done
grep -q "✓ games folder: $(cd "$tmp/seen/new" && pwd -P)$" <<<"$out" || fail "no final ✓ line: $out"
grep -q "you typed" <<<"$out" && fail "a plain path was reported as typed differently: $out"
[ -z "$(printf '%s' "$out" | tr -d '\n -~✓')" ] || fail "escape codes or odd characters off a terminal: $out"
sh "$gd" clear
out=$(sh "$gd" set "$graft/x" 2>&1 </dev/null) && fail "the refusal exited 0"
grep -q '✓ .*absolute path' <<<"$out" || fail "the passed check is not shown before the failure: $out"
grep -q '✗ .*inside this Graft' <<<"$out" || fail "the failing check is not shown with ✗: $out"
grep -q '✓ .*writable' <<<"$out" && fail "a check after the failure ran: $out"
mkdir -p "$tmp/real"
ln -s "$tmp/real" "$tmp/link"
out=$(sh "$gd" set "$tmp/link/sub" 2>&1) || fail "a symlinked path was refused: $out"
grep -qF "(you typed $tmp/link/sub)" <<<"$out" || fail "the typed path is not reported when it differs: $out"
sh "$gd" clear
out=$(GRAFT_GODOT_GAMES_DIR=$tmp/env sh "$gd" set "$tmp/over" 2>&1) || fail "set exited $?: $out"
grep -q 'GRAFT_GODOT_GAMES_DIR.*overrides' <<<"$out" || fail "no warning that the environment variable overrides the saved folder: $out"
sh "$gd" clear

sh "$gd" set "$tmp/my games/a" >/dev/null || fail "set exited $?"
[ -d "$tmp/my games/a" ] || fail "set did not create the folder"
real=$(cd "$tmp/my games/a" && pwd -P)
[ "$(sh "$gd" show)" = "$real" ] || fail "show: $(sh "$gd" show)"
[ "$(sh "$gd" resolve)" = "$real" ] || fail "resolve: $(sh "$gd" resolve)"

[ "$(GRAFT_GODOT_GAMES_DIR=$tmp/env sh "$gd" resolve)" = "$tmp/env" ] || fail "the environment variable does not override the setting"

sh "$gd" clear >/dev/null || fail "clear exited $?"
sh "$gd" resolve >/dev/null 2>&1 && fail "the setting survived clear"

echo "PASS games-dir.sh"
