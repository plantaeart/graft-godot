---
name: godot-art
description: Use when making or importing art of a Godot game (pixel-art sprites and animations from Pixel Engine, 3D models from Blender) and whenever an MCP server of the Graft is involved (Godot AI, Pixel Engine, MCP for Blender) - what each is for, how to drive it, and what it costs.
---

# Art pipeline and the MCP servers

Three servers, three jobs. Setup and troubleshooting: `docs/mcp.md`. The entries of this project and whether they answer: `just mcp` and `just mcp --test`.

| Job                                                                         | Server          | How                                                        |
| --------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------- |
| Build or change scenes, nodes and scripts in the open editor; play the game | Godot AI        | its MCP tools: the editor must be open on the game         |
| Pixel-art sprites, animations, sprite sheets                                | Pixel Engine    | its MCP tools: remote, each paid job spends credits        |
| 3D models and scenes                                                        | MCP for Blender | its MCP tools: Blender must be open with its addon         |
| Run the game, read its errors, import assets                                | none            | the `godot` command line (`godot-testing`, `godot-verify`) |

## Pixel Engine to Godot (2D)

1. **Before spending**: `check_balance`. Take what the `ART` spec asks for (size, palette, the animations and their frame counts), state the planned cost, and ask the user before a batch: a sprite is 6 to 36 credits, an animation 20 to 26.
2. **Still first**: `generate_sprite` for the character or the item. Small is right for pixel art: 16 to 32 px for a sprite in the scaffold's 640x360. To keep a style across assets, pass an earlier result (`source_job_id`) or `reference_images`.
3. **Animate**: `animate_sprite` with `output_format: spritesheet`, `transparent_background: true`, `output_frames` from 2 to 16, and a `canvas` when the motion needs room. Describe the motion in order: start, action, end. Two or three takes are normal.
4. **Keep it now**: an output link lives one hour. Save the file into the game (`assets/sprites/<name>.png`) from `output_url`, or from the inline image.
5. **Import**: `godot --headless --import` (the gate's `import` step does it). A scaffolded project already filters with nearest.
6. **Animate in Godot**: build the resource from the sheet, then give it to an `AnimatedSprite2D` (`sprite_frames`):

   ```sh
   godot --headless --path <game> --script <graft>/.agents/skills/godot-art/scripts/sheet2frames.gd -- --sheet res://assets/sprites/knight_idle.png --frames 8 --out res://assets/sprites/knight_idle.tres --fps 12
   ```

   `--name run` names the animation; `--no-loop` for a one-shot animation. The script refuses a sheet whose width is not a multiple of the frame count.

7. **Look at it in the game**: with a display, `godot --path <game> --write-movie frame.png --quit-after 3` and read the PNG; or a Godot AI playtest with a screenshot. Art nobody looked at in a running scene is not done.
8. **Specs**: an `ART` spec states what a test can prove (a frame count, a size, the animation list of a resource). The look itself is the user's call.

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

- Spend credits without the balance, the cost and the user's yes.
- Trust a link from yesterday: download an output when it arrives.
- Ship art nobody looked at in a running scene.
