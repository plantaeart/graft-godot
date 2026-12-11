---
name: godot-commit-target
description: Use ONLY together with godot-commit, when the user asks for a commit, a release or to ship a change and the folder you are in is the Graft itself, or the user names a game or gives its path. Lists this Graft and the games of the user's games folder with their branch and changed files, asks which repository the commit is for, then runs godot-commit's script inside that repository so every printed command works from anywhere. Never commits on its own.
---

# Which repository does the commit go to

This Graft and each game are separate git repositories. `godot-commit` works in the folder you run it from; this skill picks that folder and makes the printed commands carry it. Read `godot-commit` for the message, the version and the decision tree: nothing in it changes, only the script call. `T` below is the Graft's `.agents/skills/godot-commit-target/scripts/target.sh`.

## 1. List the repositories

```bash
bash $T list
```

One line per repository: `<name> | <path> | <branch> | <N> changed | <version>`. The first is `graft` (this repository), then each git repository found in the games folder (`just games-dir` shows it). A game anywhere else is not listed: the user gives its full path.

## 2. Ask which one

Through the question tool, with the list in the question text. Recommended first: the only repository with changes, or the one the user named. A repository with `0 changed` has nothing to commit: say so. Skip the question only when the user already named the repository.

## 3. Read that repository's change

`git -C <path> status --short`, `git diff HEAD --stat`, `git diff HEAD`, `git log --oneline -10`, and the untracked files in full. Then write the message as `godot-commit` says (steps 2 and 3).

## 4. Ship it with `godot-commit`'s tree, one change in every call

`graft` always means this repository: a game folder that is itself named `graft` is reached by its full path.

Replace `bash $S <subcommand> …` by `bash $T ship <graft|slug|path> <subcommand> …`, with the same arguments:

```bash
bash $T ship <slug> info "<message>"
bash $T ship <slug> commit "<message>"   # cd '<repo>' && git add -A && git commit -m …
```

`commit`, `branch`, `pr`, `push` and `tag-after-merge` print the line with `cd '<repo>' &&` in front, so "Run it for me" and "I copy it" both work from any folder. Ask the same questions as `godot-commit` (run it or copy it, push it), showing the printed line. Never run or push without an answer.

## Never

- Commit, tag or push on your own: this skill only runs when the user asks.
- Pick a repository when several have changes without asking.
- Type a git command by hand: every command comes from the script.
