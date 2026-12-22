# Changelog

All notable changes to this Graft. Versions are git tags (`v1.2.3`), newest section first.

## [Unreleased]

## [0.4.0] - 2026-12-22

- An asset action (Regenerate, Tweak, Use) asks first: AFE shows the message and the chat to send it to, and sends only on Send (AFE versions with `afe.confirmSend`; older ones send at once).
- With no games folder yet, the Games page has one Choose the games folder button, and the badge on an asset says its source spec is newer instead of "needs regenerating".

## [0.3.0] - 2026-12-21

- The Games page has an Add games folder button (AFE versions that let a module ask for a folder; older ones show how to add one in the Graft's Folders… dialog), and names a granted folder that holds no `project.godot`.

## [0.2.0] - 2026-12-21

- No MCP server any more: the Godot AI and Blender servers and their docs are removed. The agent works with the `godot` command line, scripts and GUT tests that send their own input events; you open Godot to play.
- `just art model` writes a 3D model (`.glb`) from a JSON spec of primitives, materials and animation clips, and `just art tileset` a tileset atlas and its `TileSet`, both deterministic and checked by the gate; `just setup` installs their pinned tools.
- `just play <game> <script.json>` plays a scripted headless session (inputs, waits, state checks).
- Game assets modules for AFE: a Games page, a Dev chat tool and chip, and an asset chat block (they read files only).
- Repaired: the README, AGENTS, recipes and skills now match the scripts (the games-folder, gallery and selftest leftovers of the older layout are gone; `just test <game> <code>` runs one test; `.claude/skills` links work).
- MIT licence, security policy, contributing guide and a CI workflow.

## [0.1.1] - 2026-12-20

- Remove the compose file and the env example, AFE owns the deployment
- A version is now a git tag (`v0.1.1`): AFE installs and updates a Graft to a tag, and `afe graft publish` creates the next one.
