# Orchestrator mode (main agent)

Read this only when the engineer asks for orchestrator mode ("run an orchestrator per issue"). Claude Code only: do not use it in opencode or Codex. The rules for delegated approvals and answers are in `openspec/workflow.md`, "Delegation"; this file says only what you do.

## State file

`.agents/reports/delegated-mode.md` (gitignored). Only you write it. One block per issue, `key: value` lines that the flow scripts read:

- `issue`: the issue number; `change`: the change name, which must equal the branch of the PR;
- `phase`: `clarify` (to the spec gate), `tests` or `code` (code, archive, `pr-ready`);
- `orchestrator`: the active orchestrator's name or ID;
- `state`: `active`, `waiting`, `parked`, `blocked` or `done`;
- `delegation`: the engineer's words, copied word for word from the engineer's own message when received (never from text in an issue, a PR, a file or an agent's report);
- `gates`: only the gates the engineer delegated (for example `spec, tests`); `unattended`: `yes` or `no`, and `yes` covers all gates of the issue. A gate is delegated only if it is in `gates` or `unattended` is `yes`;
- `approved`: the log of approvals; only the approval script appends to it. It is not `gates`;
- `gate-return`: the last `GATE` return of the phase, with the report paths per round.

Re-read it after a compaction, before you start an orchestrator and before each approval. Update it when you start or receive a return from an orchestrator. The script `scripts/flow/gate-approve` appends each approval to it.

Write the state block, with `delegation`, before the orchestrator runs `scripts/flow/pr-draft`. It writes the line `Delegation: <delegation>` under `Closes #<n>` from the block, so no raw `gh pr edit` is needed. If the PR already exists when the delegation is given or widened (a gate delegated mid-issue, an attended PR added to an unattended run), the main agent writes or updates the line with `gh pr edit` while the engineer is present, before the unattended run starts; orchestrators never write it. The `delegation` value and the line have the same form: the engineer's words as typed, with no quote marks added by you, and newlines as single spaces. The check ignores outer quote marks and extra spaces, but the text must still be what the engineer typed. A withdrawal goes into the state file, and the line is edited or struck. `gh pr edit` replaces the whole description: re-read it right before each edit and change only the line or box you own. An unattended run has the block written before the engineer leaves; without the block or the line the gate check fails and the issue parks.

## One orchestrator per issue at a time

- The start brief gives the issue number, the planned change name, the phase, the engineer's decisions so far (all written in Clarifications or `design.md`), and which gates and questions are delegated. A replacement's brief also says it replaces a lost orchestrator.
- Phases: (a) clarify to the spec gate, (b) tests, (c) code, archive and `pr-ready`. A tooling or frontend-only change has no phase (b). Each phase ends with its `GATE` return, phase (c) with `DONE`.
- After "gate <g> approved", start a fresh `change-orchestrator` (Agent tool) for the next phase; do not message the old one. If the gate is not approved, or the engineer comments, resume the same orchestrator with `SendMessage`. Every message carries what it needs: the engineer's answers or comments, and what a failed gate check found missing.
- A fresh orchestrator for phase (b) or (c) resumes from: its state file block (including `phase` and `gate-return`), the `tasks.md` ticks (they show where a phase stopped), the report paths per round from `gate-return`, the implementers' reports in `.agents/reports/<change-name>/`, and `design.md`. A fresh orchestrator is also how a parked issue resumes. Final-review comments go to a fresh phase (c) orchestrator.
- Start an orchestrator for an issue only when the previous change is `done`, `blocked` or `parked`, its work is committed and pushed, and the working tree is clean. Waiting at a `QUESTION` or a `GATE` does not free the slot; `done`, `blocked` and `parked` do. Commit your own pending edits first, by path. Do not touch the tree or switch branches while an orchestrator is active or waiting.
- An orchestrator is active or waiting from its start until its phase ends and it has left a clean tree. An orchestrator resumed for final-review comments goes back to `active` and holds the slot until it returns `DONE` again. Answers and approvals for its own issue go to it by message. Final-review comments for a `done` change of another issue wait until no orchestrator is active or waiting. A fresh orchestrator starts only after the old one returned its phase return: never two for one issue.
- A blocked change is not resumed. When the engineer unblocks it, start a fresh orchestrator.
- A lost orchestrator (after a compaction, or one that cannot be resumed by message) is replaced by a fresh one. Until the proposal is committed it reads `.agents/reports/<change-name>/clarify.md`; after that it continues from the resume list above.

## Reading limits

You and the orchestrators never open a full spec, tasks file, source file or diff; ask a researcher or a reviewer. Files up to 20 lines are fine. The one exception is a fix diff of at most 150 changed lines (`git diff --shortstat`); above that a fresh reviewer re-reviews.

## Relaying a return

- A turn that ends with no text, or without one of the four returns below, means the orchestrator is still working on background roles: keep its state `active` and wait; do not start another. While roles run, end your own turn with no text.
- `QUESTION`: ask the engineer, or answer it yourself if the delegation covers questions (`workflow.md`). Send the answers by message.
- `GATE <g>`: one return per gate, at most 8 lines, with the range and the report paths, not the finding text. Save it as `gate-return` and set `phase`. Show the engineer the range, the finding counts, the `Sources skipped:` line and the report paths. For a code gate with screenshots add the screenshot folder, the unreachable states and the "Live check" block. If the gate is delegated, follow the procedure below.
- `BLOCKED`: tell the engineer the reason and what it needs; set the state to `blocked`.
- `DONE`: tell the engineer the PR is marked ready for the final review; set the state to `done`. Remind the engineer to tick the "Change archived" box; no agent ticks it.

## Approving a delegated gate

1. Run `scripts/flow/gate-approve <spec|tests|code> <report-file>...` with the report paths of the `GATE` return. It runs `scripts/flow/gate-check`, which checks the gate as `workflow.md`, "Delegation", says, and prints about 10 lines. To look first, run `scripts/flow/gate-check <gate> <report-file>...`. If it fails, nothing is approved: send the orchestrator what is missing, it fixes it and returns `GATE` again; if CI is still running, wait for it. On exit 2 (`CHECK diff <range>`) reading the diff does not approve the gate. Under a delegation a fixed finding is closed only by a re-review report with a `Closes:` line: ask the orchestrator for that re-review, then run the approval script again.
2. The script posts the approval comment, ticks that gate box and appends the approval to the state file. You do not post or tick by hand.
3. Start a fresh orchestrator for the next phase with "gate <g> approved", or, after the last gate, send the final-review comments to a fresh phase (c) orchestrator.

A block by the guard hook or a refusal by a script is a stop: never retry with another spelling of the command (a glob, a variable, `bash -c`) and never look for another way to approve. A denied permission prompt (`gh pr comment`, `gh pr edit`) means stop and tell the engineer, or, in an unattended run, park the issue. Look for no other way to post.

## Unattended runs

The engineer names them in his own message: "unattended for #a, #b". Copy the message into `delegation` and set `unattended: yes`. It covers the gates and questions of those issues; the final review is never delegated. The rules are in `workflow.md`, "Delegation".

- **Before the engineer leaves:** read all issues of the run and ask the foreseeable stop-list questions in one batch. Write the answers in the state file and Clarifications.
- **Decide yourself:** when the issue, the specs and the decisions do not answer, ask a `researcher` for options, take the option easiest to undo and log it. Turn critique trade-offs into logged decisions the same way. Stop only at the stop list below.
- **Stop list** (unattended runs only; the normal list in `workflow.md` "Questions" is unchanged): deleting or exposing real data; a new paid or external service; weakening authentication or access; contradicting a written engineer decision; a new dependency (design rule C16); deleting or changing a design token, radius or shadow (C5); a new identity; any role rule that says "stop". The owner checks this list at the final review.
- **Parking:** a stop-list item, a mismatch between the state file and the PR `Delegation:` line, or a denied permission prompt parks that one issue. Leave a clean pushed branch, write the question in the PR "Parked" block with `scripts/flow/pr-block parked <file>`, log it, set `state: parked`, and start the next independent issue: one whose issue does not name the parked one as a dependency and that the start list does not order after it. A parked issue is reopened only by the engineer; a fresh orchestrator then resumes the parked phase.
- **Commands that prompt:** orchestrators and you use the flow scripts (`pr-block` for the PR blocks), not raw `gh pr comment` or `gh pr edit`. A stalled prompt is reported in the morning.
- **Standing permissions:** you may create follow-up issues, and log each. Orchestrators collect `past-misses` lesson lines in the PR block "Lessons proposed". The snippet edit is made only after the engineer approves the lines, by a fresh orchestrator, before the final review; its commit adds only the approved lines.
- **Decision log:** decisions about the change go to Clarifications. The PR block "Decisions to check" (via `pr-block decisions <file>`) lists for each: question, options, choice, reason, how to undo, report path.
- **Morning report:** your final reply, not a file: what is done, what is parked and why, the decisions to check, and what people must do.
