# The MCP servers

The Graft works with three MCP servers. None of them lives in a user-global config: what can be project-local is.

| Server                                       | What it gives the agent                                                                                      | Where it runs                                                | Its config                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ----------------------------------------------- |
| Godot AI (`hi-godot/godot-ai`)               | The open editor and the running game: scenes, nodes, scripts, signals, playtests with inputs and screenshots | Your machine: an editor plugin and a Python server           | Written by the plugin's dock (a pinned command) |
| Pixel Engine (pixelengine.ai)                | Pixel-art sprites, animations, sprite sheets, background removal                                             | Remote: OAuth sign-in, spends credits                        | `.omp/mcp.json`                                 |
| MCP for Blender (`ahujasid/mcp-for-blender`) | The open Blender: Python in it, views, assets (Poly Haven, Sketchfab, Poly Pizza), AI generators             | Your machine: `uvx`, reaching the Blender addon on port 9876 | `.omp/mcp.json`                                 |

Godot AI and Blender need the desktop app they drive: they work in a local chat (omp, Claude Code, AFE started on this computer, an AFE runner). A worker in a hosted AFE cannot reach your editor. Pixel Engine is remote and works anywhere.

## How each harness loads them

| Harness     | Pixel Engine and Blender                                                                                         | Godot AI                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| omp         | `.omp/mcp.json` at the Graft root: start omp here. Sign in to Pixel Engine with `/mcp reauth pixel-engine`       | The dock's **Configure** writes `~/.omp/agent/mcp.json` (its default scope)                                   |
| Claude Code | `.mcp.json` (a link to the same file): approve the project's servers on first use, then `/mcp` to sign in        | The dock's **Configure** writes the entry (scope `project`: the game's `.mcp.json`; `user`: your global file) |
| AFE         | **MCP & API keys**, once, by hand: `just mcp` prints the entries. A web server signs in with OAuth from its form | The dock's **Run this manually** command, pasted in **MCP & API keys** as a program (stdio)                   |

`just mcp` prints all of this with the current entries; `just mcp --test` starts each server of `.omp/mcp.json` for a handshake and reports the tools it lists.

## Godot AI

The scaffold puts the plugin in each game (`addons/godot_ai`, release and hash pinned in `.agents/skills/godot-new/scripts/versions.env`) and enables it. It needs a recent Godot (observed on the installed 4.8; re-check after an upgrade) and `uv` (0.9.25 or newer).

1. Import the game in Godot: Project Manager, **Import**, pick the game's `project.godot` (`just game new` prints its path), **Import & Edit**. The plugin's dock opens; its server starts with the editor (HTTP on port 8000, the editor link on 9500).
2. In the dock, press **Configure** next to your client (or **Configure all**). The entry is a `godot-ai attach` command pinned to the plugin's version and flags: never write it by hand, and reconfigure after a plugin update.
3. Restart the client if it does not see the tools.

Worth knowing:

- **First connect is slow**: the pinned `uvx` environment builds about sixty packages, which can exceed a client's 30 s connect timeout. The dock's Configure warms it beforehand.
- **Project or global**: entries default to your global client config. For a project-local one, set Editor Settings, Plugins, `godot_ai/mcp_client_scope` to `project` and press Configure again.
- **Telemetry** is on until turned off: the dock's setting, or `GODOT_AI_DISABLE_TELEMETRY=true` before launching Godot (Configure then adds `--disable-telemetry`).
- **Enabling the plugin adds an autoload** to `project.godot`: how it reaches the running game.
- **Its own test runner** scans `tests/` of the open project. The Graft's GUT tests live in `test/` (singular) so the two never mix.
- **Playtests**: tell results by state (a position, a score), not by timing: each key press is a round trip. When game requests time out, stop the game and run it again.

## Pixel Engine

A remote MCP server: `https://api.pixelengine.ai/functions/v1/mcp`, OAuth with dynamic registration, no API key.

1. omp: the entry is already in this project. Run `/mcp reauth pixel-engine`. Claude Code: `/mcp`, pick `pixel-engine`. Either way a browser window opens on pixelengine.ai; sign in and approve.
2. AFE: MCP & API keys, add a web server with that address and "Sign in with OAuth".

| Tool                          | Does                                      | Costs (credits)    |
| ----------------------------- | ----------------------------------------- | ------------------ |
| `check_balance`               | the credit balance                        | free               |
| `list_recent_jobs`, `get_job` | the jobs of this connection, and a result | free               |
| `generate_sprite`             | a pixel-art image from a prompt           | 6 to 36, by model  |
| `animate_sprite`              | an animation from a still image           | 20 to 26, by model |
| `pixelate_image`              | any image into pixel art                  | free               |
| `remove_background`           | a transparent background                  | 2                  |

- Each paid tool says its cost before it runs and the balance after. The agent asks before a batch.
- An output link works for one hour and the job can be fetched for at least a day: download what is worth keeping into the game (`assets/`) right away.
- For Godot, ask `animate_sprite` for `output_format: spritesheet` with `transparent_background: true`, then build the resource with the Graft's `sheet2frames.gd` (skill `godot-art`).
- The account's training opt-out is in the Pixel Engine account settings; jobs made through some apps are always opted out (their docs list which).

## MCP for Blender

The server is `uvx mcp-for-blender` (the package was renamed from `blender-mcp`; the old name keeps working). It drives a Blender that runs its addon: the addon listens on localhost:9876 and starts with Blender.

1. Install the addon: `uvx mcp-for-blender install-addon`. With a Flatpak Blender, name the folder: `BLENDERMCP_ADDONS_DIR=~/.var/app/org.blender.Blender/config/blender/<version>/scripts/addons uvx mcp-for-blender install-addon`.
2. In Blender: Edit, Preferences, Add-ons, enable **Interface: MCP for Blender**. Start Blender; press `N` in the 3D viewport for its tab if the server needs starting by hand.
3. The entry in `.omp/mcp.json` runs the server with `DISABLE_TELEMETRY=true`. In AFE, add a program `uvx mcp-for-blender` with the variable `DISABLE_TELEMETRY` = `true`.

Worth knowing:

- Run **one** instance of the server at a time: with omp and Claude Code both open on this folder, each starts its own; keep one on Blender at a time.
- Its tools run Python in your Blender and can spend money on AI generators (premium generators, images, video): the addon's checkboxes decide what is offered; Poly Haven, Sketchfab and Poly Pizza are free assets.
- For Godot, export `.glb` files into the game's `assets/`; Godot imports glTF.

## Troubleshooting

- **`spawn uvx ENOENT`**: the harness did not find `uvx`. Use its full path (`command -v uvx`) in the entry.
- **The tools of a server do not appear**: omp `/mcp list` shows from which file a server came; Claude Code `claude mcp list`. After editing `.omp/mcp.json`, run `/mcp reload` in omp or restart Claude Code.
- **Pixel Engine answers 401**: the sign-in expired; omp `/mcp reauth pixel-engine`, Claude Code `/mcp`.
- **Blender tools fail to connect**: Blender must be open with the addon enabled.
- **Godot AI says the entry cannot authenticate**: it must be the dock-generated command; press Configure again.
