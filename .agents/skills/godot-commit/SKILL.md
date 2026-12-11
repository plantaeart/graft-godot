---
name: godot-commit
description: Use ONLY when the user asks for a commit message, a commit, a release or to ship a change; never on your own when work or a review is done (finish with a hand-over and let the user verify and ask). Reads all current changes of the folder, writes one line in the `type: summary` style, gets the ONE commit (+ tag) command and the push command (branch + tag) from its script, and asks the user, for each, whether to run it or hand it over to copy.
---

# One-line commit message

Run the script from the folder of the change: a game (`<game>`) or the Graft itself. `S` below is the Graft's `.agents/skills/godot-commit/scripts/ship.sh`.

## 1. Read the whole change

Read everything, not just the staged part. The message describes what the next commit will contain.

```bash
git status --short          # what changed, staged (left column) vs unstaged (right), ?? = untracked
git diff HEAD --stat        # size per tracked file
git diff HEAD               # the content; skip binary assets and .tscn noise, read the scripts
git log --oneline -10       # house style
```

Read untracked files (`??`) in full: `git diff` does not show them. If the staged and unstaged sets differ, say which set the message covers.

## 2. Find the one idea

Group the changes by why they were made, not by file. Specs, tests, assets, docs and config that follow from the main change are part of it: they do not get their own clause. List clauses only for changes that are truly separate, the main one first.

## 3. Write the line

`<type>: <summary>`

| Type       | When                                                    |
| ---------- | ------------------------------------------------------- |
| `feat`     | new capability a player or the team can use             |
| `fix`      | bug fix                                                 |
| `chore`    | tooling, dependencies, the justfile                     |
| `docs`     | specs, the design brief, docs only                      |
| `refactor` | same behavior, different code                           |
| `test`     | tests only                                              |
| `release`  | `just version` output: `release: vX.Y.Z (<highlights>)` |

Rules:

- One line, no body, no trailing period. Aim for 72 characters or less; go longer only when several separate changes need a clause each (`feat: a, b and c`).
- Imperative, lowercase after the colon: `add`, `fix`, not `added`.
- Name the concrete thing (`wall jump`, `GUT gate`, `player sprite`), never `update files` or `improvements`.
- No file lists, no ticket refs, no emoji.

## 4. Ship it: a decision tree, one question per step

Never type a git/gh command by hand: every command comes from `ship.sh` (it quotes safely and checks branch, tag and body). It prints, never runs. Every question goes through the question tool (`ask`) and **shows its inputs in the question text** (the message, the version and tag, the branch, the PR title and body, the exact printed command). No question tool: print the commands only. Never `git push` or run anything without an answer.

```bash
S=<graft>/.agents/skills/godot-commit/scripts/ship.sh
bash $S info "<message>"      # message, version -> new version (tag vX.Y.Z) or "no bump, no tag", branch, base
```

The version is `config/version` in the game's `project.godot` (skill `godot-version`): when it differs from the committed one, the commit command ends with `&& git tag vX.Y.Z`.

**Q1. Version level.** Before `info`, unless the user already said it: if the level is unclear, ask `major` / `minor` / `patch` / `no bump` through the question tool, recommended first, then `just version <level>` and use its `release: vX.Y.Z (<highlights>)` message.

**Q2. How to ship?** Show the `info` output. Options, recommended first: `Branch + PR`, `Commit on <current branch>`, `I copy the message only` (stop).

**Commit on the current branch** (`bash $S commit "<message>"`): show the printed line (it ends with `&& git tag vX.Y.Z` when the version moved). **Q: run it or copy it?** (`I copy it myself`, `Run it for me`). Then **Q: push it?** Show `bash $S push`: `git push -u origin <branch>`, plus the tag when one points at HEAD. Same two answers. Its stderr warns about older local tags origin lacks: show that warning, never push them unasked.

**Branch + PR**, in this order (the branch exists before the commit, or the commit lands on the base branch):

1. **Q: branch name.** Suggest `bash $S suggest-branch "<message>"` (`release/vX.Y.Z` when the version moved, else `<type>/<short-slug>`); the user can type another (the script refuses an invalid or existing name). Then `bash $S branch <name> "<message>"` prints `git switch -c … && git add -A && git commit -m …` (no tag yet). **Q: run it or copy it?**
2. **PR details.** Write the title (= the commit message) and the body, then show both in full with the base branch. Body: short, three parts:

   ```markdown
   ## What

   One or two sentences: the feature, bug or change, and why.

   ## What was made

   - 3 to 6 concrete bullets (what the player or the team gets)

   **Version:** vX.Y.Z (tagged after the merge) <- only when the version moved
   ```

   Write the body to a temp file, then `bash $S pr <branch> "<title>" <body-file> [--draft]` prints `git push -u origin … && gh pr create …`. **Q: push and open the PR: run it or copy it?** (this is the only step that pushes).

3. **After the merge, when the version moved:** `bash $S tag-after-merge` prints `git switch <base> && git pull --ff-only && git tag vX.Y.Z && git push origin vX.Y.Z` (squash merges drop the branch commit, so the tag goes on the merged one). **Q: run it or copy it?** The script refuses when a tag of this version already exists.

Run it for me = run exactly the printed line, then show `git log -1 --oneline` (and `gh pr view --json url -q .url` after a PR). Never edit a printed line.
