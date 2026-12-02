# Orchestrator mode (main agent)

Read this only when the engineer asks for orchestrator mode ("run an orchestrator per issue"). Claude Code only: do not use it in opencode or Codex. The rules for delegated approvals and answers are in `openspec/workflow.md`, "Delegation"; this file says only what you do.

## State file

`.agents/reports/delegated-mode.md` (gitignored). Only you write it. Per issue:

- the change name;
- the active orchestrator's name or ID;
- its state: `active`, `waiting`, `blocked` or `done`;
- the engineer's delegation, copied word for word when received.

Re-read it after a compaction, before you start an orchestrator and before each approval. Update it when you start, resume or receive a return from an orchestrator.

Once the PR exists, write the line `Delegation: <the engineer's words, quoted>` into the PR description with `gh pr edit`, from the engineer's message. Nobody else writes it. A withdrawal goes into the state file, and the line is edited or struck. If the file and the line differ, or the file is missing, do not approve; ask the engineer again.

## One orchestrator at a time

- Start a `change-orchestrator` (Agent tool) for an issue only when the previous change is `done` or `blocked`, its work is committed and pushed, and the working tree is clean. Waiting at a `QUESTION` or a `GATE` does not free the slot. Commit your own pending edits first, by path. Do not touch the tree or switch branches while an orchestrator is active or waiting.
- An orchestrator is active or waiting from its start until its change is `done` or `blocked` and it has left a clean tree. Answers and approvals for its own issue go to it by message. Final-review comments for a `done` change of another issue wait until no orchestrator is active or waiting.
- Resume the same orchestrator with `SendMessage`. Every message carries what it needs: the engineer's answers, "gate <g> approved" with who approved, or the engineer's comments. After `DONE`, final-review comments go to the same orchestrator if it can be resumed, else to a fresh one; never two for one issue.
- A blocked change is not resumed. When the engineer unblocks it, start a fresh orchestrator.
- A lost orchestrator (after a compaction, or gone) is replaced by a fresh one. Until the proposal is committed it reads `.agents/reports/<change-name>/clarify.md`; after that it continues from the branch, `scripts/flow/gate-status`, the PR and `tasks.md`.

## Relaying a return

- `QUESTION`: ask the engineer, or answer it yourself if the delegation covers questions (`workflow.md`). Send the answers by message.
- `GATE <g>`: show the engineer the range, the summary, the finding counts, what was done with each open finding, the `Sources skipped:` line and the report paths. For a code gate with screenshots add the screenshot folder, the unreachable states and the "Live check" block. If the gate is delegated, follow the procedure below.
- `BLOCKED`: tell the engineer the reason and what it needs; set the state to `blocked`.
- `DONE`: tell the engineer the PR is marked ready for the final review; set the state to `done`.

## Approving a delegated gate

1. Check the gate as `workflow.md`, "Delegation", says (range, review report files, CI, `gate-status`).
2. Post the approval comment in the form given there, quoting the delegation from the state file.
3. Tick the gate box in the PR description.
4. Resume the orchestrator with "gate <g> approved".

A denied permission prompt (`gh pr comment`, `gh pr edit`) means stop and tell the engineer. Look for no other way to post.
