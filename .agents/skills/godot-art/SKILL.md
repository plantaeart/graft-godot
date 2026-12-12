---
name: godot-art
description: Use when making or importing art or sound of a Godot game (pixel-art sprites and frame animations, sound effects and music loops written as code with `just art`; 3D models from Blender) and whenever an MCP server of the Graft is involved (Godot AI, MCP for Blender) - what each is for and how to drive it.
---

# Art, sound and the MCP servers

Sprites, animations and sound are **written as code** by the agent: no paid service, no model, the same input gives the same file. Two MCP servers remain (Godot AI, Blender). Setup and troubleshooting: `docs/mcp.md`. The entries of this project and whether they answer: `just mcp` and `just mcp --test`. Needs python3 with Pillow and NumPy, ffmpeg (OGG) and node: `just setup` checks them and installs jsfxr.

| Job                                                                         | Tool                | How                                                        |
| --------------------------------------------------------------------------- | ------------------- | ---------------------------------------------------------- |
| Build or change scenes, nodes and scripts in the open editor; play the game | Godot AI            | its MCP tools: the editor must be open on the game         |
| Pixel-art sprites and frame animations                                      | `just art sprite`   | a JSON spec of character grids, one sheet per animation    |
| Sound effects                                                               | `just art sfx`      | sfxr presets (jsfxr), seeded                               |
| Music loops                                                                 | `just art music`    | a JSON score rendered by a chiptune synth                  |
| See every asset of the game on one page                                     | `just art gallery`  | `assets/gallery.html`, opened in the browser               |
| 3D models and scenes                                                        | MCP for Blender     | its MCP tools: Blender must be open with its addon         |
| Run the game, read its errors, import assets                                | none                | the `godot` command line (`godot-testing`, `godot-verify`) |

## Sprites and animations (2D)

1. **Take the `ART` spec's numbers**: frame size (16 to 32 px suits the scaffold's 640x360), palette, the animations and their frame counts. Keep one palette per game (8 to 16 colours) in every spec file.
2. **Write the spec** `<name>.json` (keep it in the game's `assets/source/`): the palette maps one character to a colour (`#rrggbb`, `#rrggbbaa`, `null` = transparent; `.` is transparent by default), each animation is a list of frames, each frame a list of rows, one character per pixel. Every frame of an animation has the same size.

   ```json
   {
     "palette": { "k": "#1a1c2c", "g": "#38b764", "w": "#f4f4f4" },
     "animations": {
       "idle": [
         ["..kkkk..", ".kggggk.", ".kgwkgk.", ".kggggk.", "..kggk..", "..k..k.."],
         ["........", "..kkkk..", ".kggggk.", ".kgwkgk.", ".kggggk.", "..k..k.."]
       ]
     }
   }
   ```

   A walk cycle is 4 to 8 frames: draw the contact and passing poses, shift the body one pixel up on the passing frames, and keep the head and the palette the same in every frame. Copy the previous frame and change only what moves.
3. **Render and look**: `just art sprite <game> <name>.json --preview /tmp/<name>.png`, then read the preview PNG (scaled 8x on grey). It writes `assets/sprites/<name>_<animation>.png` and prints the frame count. A wrong row width, an unknown character or frames of different sizes stop it with the frame and row named: fix the spec, run again.
4. **Import**: `godot --headless --import` (the gate's `import` step). A scaffolded project already filters with nearest.
5. **Animate in Godot**: build the resource from the sheet, then give it to an `AnimatedSprite2D` (`sprite_frames`):

   ```sh
   godot --headless --path <game> --script <graft>/.agents/skills/godot-art/scripts/sheet2frames.gd -- --sheet res://assets/sprites/hero_idle.png --frames 2 --out res://assets/sprites/hero_idle.tres --fps 8
   ```

   `--name run` names the animation; `--no-loop` for a one-shot animation. The script refuses a sheet whose width is not a multiple of the frame count.
6. **Look at it in the game**: with a display, `godot --path <game> --write-movie frame.png --quit-after 3` and read the PNG; or a Godot AI playtest with a screenshot. Art nobody looked at in a running scene is not done.
7. **Specs**: an `ART` spec states what a test can prove (a frame count, a size, the animation list of a resource). The look itself is the user's call.

## Gallery

`just art gallery <game>` writes `assets/gallery.html` (git-ignored by the scaffold) and opens it: every sprite as an animated GIF with a zoom, its frame count and palette, every sound and music file with a waveform, loop toggle and duration, every `.glb` in an orbit viewer, every other image, and the `.blend` files by name. The page has a Home tab (everything) and one tab per type, and a search box that looks in names, folders and palette colours (`#e43b44`) across all types; the tab and search are kept in the URL hash. Audio starts at half volume. It is one file with everything embedded, so it opens from any browser; an audio or model file over 4 MB is linked by its path instead (the page stays in `assets/`, next to it). Run it after a batch of art and send the user the page, not a list of paths. The 3D viewer is installed by `just setup`.

Each `just art sprite|sfx|music` run keeps its source in `assets/source/` (`<name>.json` the sprite spec, `<name>.music.json` the score, `<name>.sfx.json` the preset and seed): commit them with the game. The gate's `art` step (`godot-verify`) fails when a spec no longer renders to the sheet in `assets/sprites/`: after changing a spec, run `just art sprite` again.

## Sound effects

`just art sfx <game> <preset> <name>.wav [--seed N]` writes `assets/audio/sfx/<name>.wav` (`.ogg` converts with ffmpeg). Presets: `pickupCoin laserShoot explosion powerUp hitHurt jump blipSelect synth tone click random`. A seed is a sound: the same preset and seed give the same bytes, so try seeds (1, 2, 3...) and keep the one the user likes; write the seed in the spec or the file name. Nothing to hear in headless mode: the user listens.

## Music

`just art music <game> <score>.json <name>.wav` writes `assets/audio/music/<name>.wav`. The score: `tempo`, `beats_per_bar`, `bars`, an optional `seed` (noise), and `tracks`, each `{"wave": "square|triangle|saw|noise", "duty": 0.25, "volume": 0.3, "notes": [["C4", 1], ["R", 1]]}`. A note is `[name, beats]` (`C4`, `F#3`, `Bb2`; `R` is a rest). Every track adds up to exactly `bars * beats_per_bar` beats, so the loop closes: the tool refuses a track that does not. Usual layout: lead on a square at duty 0.25 or 0.5, bass on a triangle two octaves lower, drums on a short noise. Prefer `.wav` for loops (Godot loops it with `loop_mode` on import); `.ogg` pads the end slightly.

Tiles: a tileset sheet goes in `assets/tiles/`; build the `TileSet` atlas source in the editor or with the Godot AI tools, at the tile size of the brief.

## Blender to Godot (3D)

Blender open with its addon, the server in `.omp/mcp.json` (`just mcp --test` lists its tools). Model with `execute_blender_code` (the agent writes the Python) and `look` to see the result. Free assets with `search_assets` and `import_asset` (Poly Haven, Sketchfab, Poly Pizza); the AI generators spend money and need keys in the addon's settings. Export a `.glb` into `assets/models/` of the game (Godot imports glTF) and keep the `.blend` sources in `assets/source/`.

## Driving Godot AI

- The editor must be open on the game, with the plugin enabled (the scaffold enables it). Its entry is written by its dock (Configure), never by hand.
- Scenes and nodes: ask for the tree first ("show me the current scene tree"), change a little, look again. For precise, reviewable changes write the `.tscn` and `.gd` files by hand; use its tools to work on the open scene and to play.
- Playtests: run the game, press keys, and read **state** (a position, a score), never timing: each key press is a round trip. When game requests time out, stop the game and run it again.
- Its own test runner scans `tests/`: leave that folder to it. Spec tests are GUT, in `test/`.
- It does not edit `project.godot`: do that by hand (and it adds its own autoload there).

## Never

- Ship art nobody looked at in a running scene.
