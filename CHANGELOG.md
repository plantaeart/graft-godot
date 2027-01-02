# Changelog

All notable changes to this Graft. Versions are git tags (`v1.2.3`), newest section first.

## [Unreleased]

## [0.14.0] - 2027-01-02

### Added

- Quick tools on AFE's start screen: Make art or sound.

### Changed

- `afe.yaml` names no AFE version: this Graft has its own.

## [0.13.1] - 2026-12-26

- Safer installs: the asset tools (jsfxr, three.js, gltf-transform) are now installed without running any package's install scripts, and the skills commands run one exact version of the `skills` CLI instead of the latest.
- New `afe-graft-security` skill: how to write skills and scripts that pass AFE's safety check.

## [0.13.0] - 2026-12-25

- Game assets now goes folder by folder: pick a folder, then the game when the folder holds several. A folder with no game in it, also an empty one, can be picked and says there are no assets there.
- The Game assets tool is in every chat, no longer only in Dev chats: it lists the folders you added, and in a Dev chat its project too. **Add folder** is in both the tool and the page, and shows the folder you just added.
- The folders are no longer called games folders. Folders you granted before stay and work as they did; in this Graft's **Folders…** window they are listed under other folders.
- Repaired: opened while a reply was running, the number of outdated assets waited for the reply to end. It and the tool now load at once, and the tool reads the files again when a reply ends.

## [0.12.0] - 2026-12-24

- The skills are level again with their public source, [afe-sanctuary-skills](https://github.com/plantaeart/afe-sanctuary-skills), which now holds the pictures sorted by subject of the last version: updating the skills no longer undoes them.
- Repaired in the gate skill `afe-verify`, for projects that use it with Playwright or Vitest: it now runs again the right failed tests when they come from an imported file or a group, and test files that failed as a whole.

## [0.11.0] - 2026-12-24

- Fold any part of the Game assets page (Sprites, Tiles, Sound effects, Music, Models) from its title, or all of them with Fold all and Unfold all. The number of assets of a folded part stays in view.
- Shown parts lists every part of the game with its count: untick the ones you do not need. A line says how many parts are hidden, and whether they hold outdated assets, with a button to show them all again. Select all and Regenerate outdated leave hidden parts out, and the selection says how many of its assets are in folded parts.
- What you folded or hid is remembered for each game (by the name in its `project.godot`, so two copies of a game share it), on the page and in the Dev chat tool, also after a reload. It is yours alone, and nothing is written in the game.
- New Screenshots part: the pictures the assistant took of your game (its `test-results/` folder), by subfolder and newest first, with their date. Click one to see it large, or use its ⋮ menu to ask the assistant to fix what looks wrong. The pictures you already have show too. They are not counted as assets.
- The assistant sorts its pictures by subject: `just shot <game> --to level-1`, `just play … --window --to level-1`, or `"to": "level-1"` on one `screenshot` step, write to `test-results/level-1/`. Without a subject the folders are the same as before. The name of a `screenshot` step can no longer hold a folder.

## [0.10.0] - 2026-12-22

- The assistant now looks at the game it built. After a change you can see, it takes pictures, opens them, lists what looks wrong (starting view, sky, lighting, scale, empty areas, cut or oversized text, overlaps), fixes it, and tells you which pictures it opened. It may say it could not look only when the machine has no display to draw in. Games made from now on carry this rule in their own `AGENTS.md`; add it to an older game by asking the assistant.
- `just shot <game> [scene] --overview` also writes a picture of the whole scene from above, fitted to the frame and without the HUD, in 3D and in 2D. The pictures go to the game's `test-results/` folder, which Godot does not import and git does not list.
- `just verify` ends with a `look` step: the player's view and the overview of the main scene, with their paths. It is skipped, with the reason, where there is no display; `--no-e2e` leaves it out and `--only look` runs it alone.
- `just play` can move the mouse (`{"mouse": [dx, dy]}`) and click (`{"click": "left", "at": [x, y]}`), in window pixels as a real mouse.
- Repaired: a session of `just play` with an unknown or malformed step, or with several comparisons in one check of which only the last held, was reported as passed. It fails now.
- `just spec` uses the checker shared with our other projects. In a game made before this version, run `just spec <game> index` once: the header of the two generated files changed.

## [0.9.0] - 2026-12-22

- The Game assets page shows the whole path of the selected game under the list of games, and each game of the list shows its own when you point at it. Two games of the same name say the folder they are in. Needs an AFE version that gives the paths; with an older one nothing changes.

## [0.8.0] - 2026-12-22

- The Game assets page always shows the list of games, even with one game, and a game you granted directly goes by its folder's name instead of "Games" (AFE versions that give that name; older ones still show the label). Two games of the same name say where they are.
- After Add games folder, the new game is shown; when you add nothing, the game you were looking at stays.

## [0.7.0] - 2026-12-22

- After editing the specs of your assets, one command makes again what changed: `just art --outdated <game>`. It uses no assistant and no credits, says in one line what happened to each asset, and `--dry-run` only shows what it would do.
- A sprite, sound or model you retouched by hand is never overwritten by it: it is named, with the command to make it again if you want to.
- An asset is outdated when the content of its spec changed, no longer when a date did: copying or cloning a game flags nothing any more. Each `just art` run notes what it made in `assets/source/art.lock`; commit that file. In a game made before this version, run the command once to write it; until then the page still goes by dates.
- Regenerate outdated on the Game assets page asks the assistant to run this command first, and makes an edited sound effect from its spec instead of picking a new seed.

## [0.6.0] - 2026-12-22

- On the Game assets page, in the Dev chat tool and in replies, each asset is one card: its preview, name, outdated badge, checkbox, How it was made and ⋮ menu are all inside it, and a selected card is outlined. Nothing runs into the next card any more, in English or French.
- One header for the page: the game (or the list to pick it) and the number of assets on the left; Regenerate outdated, Select all, Add games folder and Refresh on the right. It wraps on a narrow screen, and everything lines up with the page title.
- Repaired: the Game assets page had two scrollbars; only the assets scroll now. On a phone, the bar of the selected assets stays in view while you scroll.
- With no games folder yet, only the Choose the games folder button shows, no longer two buttons that do the same.

## [0.5.1] - 2026-12-22

- Repaired: one games folder that was moved or deleted no longer hides the whole Game assets page: it is named, the other games still show, and a folder can still be added.

## [0.5.0] - 2026-12-22

- Select one or several assets to regenerate, tweak or use them in one message; Regenerate outdated selects every asset whose source spec is newer.
- The Dev chat tool is now called Game assets, and its tab shows the number of outdated assets; the chip above the message box is gone. Needs AFE 0.58.
- `just shot <game> [scene]` writes a picture of a scene, and `just play … --window` the screenshots of a session, in a virtual display when there is one; the assistant now looks at the game after a visual change.
- Repaired: an asset just made by `just art` was shown as outdated (its kept spec was written after it). Assets made before this version show it until they are made again.
- Repaired: a screenshot as the last step of a session was never written.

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
