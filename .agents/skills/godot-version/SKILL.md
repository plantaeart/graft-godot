---
name: godot-version
description: Use when releasing a game or when asked to bump its version (major, minor, patch/fix). `config/version` in the game's project.godot is the single source of the version; `just version <level>` releases the CHANGELOG's Unreleased notes under the new version. Also - every player-visible change adds a CHANGELOG line.
---

# Versioning

A game follows [semver](https://semver.org). Its version lives in **`config/version` of `project.godot`** only. Everything else reads it from there: Godot's `ProjectSettings.get_setting("application/config/version")`, the export file names, the tag.

## While working

Every change a player can notice adds one line under `## [Unreleased]` in `CHANGELOG.md` (grouped under `### Added`, `### Changed`, `### Fixed`, `### Removed`). Internal refactors and test-only changes do not.

## Which level

| Level           | When (for a game)                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------- |
| `major`         | Players must start over or relearn: a previous save file cannot be read, the controls or the rules change |
| `minor`         | New content or capability, compatible saves: a level, a mechanic, a platform target                       |
| `patch` / `fix` | Bug fixes, balance tweaks, asset fixes                                                                    |

While the version is `0.x`, breaking changes bump `minor` (the semver 0.x rule); `1.0.0` is the first public release.

## Release

1. `just verify` passes.
2. `CHANGELOG.md` `## [Unreleased]` lists the changes.
3. `just version <major|minor|patch|fix>`: inside a game, or `just version <game> patch` from the Graft (script: `.agents/skills/godot-version/scripts/bump.sh`). It refuses when Unreleased is empty or missing; bumps `project.godot`; renames the Unreleased notes to `## [x.y.z] - YYYY-MM-DD` with a fresh empty `## [Unreleased]` above; prints `PASS old -> new`. A project without a version line starts from `0.0.0` and gets it after `config/name`.
4. Hand over. Commit, branch, PR and tag only through the `godot-commit` skill (its `ship.sh`: one question per step). On a PR the tag is made after the merge (`tag-after-merge`), on a direct commit it comes with it. Nothing runs without the user's answer.

Run the release flow (the bump included) only when the user asks for a release or a commit: finishing a task is not that request.
