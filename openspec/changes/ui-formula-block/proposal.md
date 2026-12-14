# Proposal

## Clarifications

Issue #412 (`ui-formula-block`), draft PR #663. Unattended run: the gates spec, code and archived and all questions are delegated to the main agent. Sources: the issue body and its four comments (`scripts/flow/issue-brief 412`), `.agents/reports/ui-formula-block/clarify.md`, `.agents/reports/ui-formula-block/frontend-researcher-1.md` (Q1-Q6, O1-O6 below are that report's design and open questions) and `.agents/reports/ui-formula-block/frontend-spec-critic-1.md` (its Q1 is D15).

Numbering restarts for this change. E1-E8 are the engineer's decisions; D1-D16 are the main agent's decisions of this change (the labels of `clarify.md`). A decision of the archived change `ui-content-render` is always written with its change name, for example "ui-content-render D29", and never as a bare "D29".

### The engineer's decisions (issue #412 "Decisions" and comments)

- E1. Q: ban only the wrappers around a display formula, or make `$$` block-only? A: block-only `$$` is chosen, not a ban on wrappers only. [the engineer's decision]
- E2. Q: what happens to `$$...$$` inside a paragraph, emphasis, a link label or a heading? A: it is drawn as an inline formula (the same as `$...$`), so no text is lost. [the engineer's decision]
- E3. Q: may a display formula open a list item or a block quote, and what about formula lines that look like block syntax? A: a display formula is allowed as the first block of a list item and of a block quote, with the normal block gap. A formula line that starts with `- `, `+ `, `#` or `>` inside a `$$` block is formula text, not a block marker (this removes the ui-content-render D29 limit). [the engineer's decision]
- E4. Q: migration and shot content? A: nothing stored uses the renderer yet, so no migration. Shots use realistic neighbour text with descenders, Ё and Й. [the engineer's decision]
- E5. Q: capability and size? A: `web-content-items` R5 MODIFIED (the formula rules and their scenarios). Size: at most 3 requirements; only ADDED ones count against the limit of 4. [the engineer's decision]
- E6. Q: what about the display-formula cases the reviewers of PR #404 found (visual-reviewer-8 F19, F20, F21; code-gate-reviewer-3 F18, F19, F21; ui-content-render D49 with R4-S16; code-gate-reviewer-5 F25)? A: each is covered by a scenario or shown moot by the block-only rule, and the spec says which (design.md "PR #404 reviewer cases"). [the engineer's decision]
- E7. Q: order against other issues? A: this change lands before #119 and #135. [the engineer's decision]
- E8. Q: scope? A: a closed list of the places where a display formula may stand, one scenario per allowed place and one per forbidden place; `$$` is a markdown-it block rule; the inline `math_display` rule, the per-context code and CSS (`formulaFirst`, `formulaLast`, `formulaRoom*`, the link and list special cases) are deleted; the new rule does not rescan earlier tokens per formula: a 100000-character line of repeated `$$a$$ ` parses in under 100 ms in Node; the spacing test checks every allowed place against one reference gap with no per-context exception. [the engineer's decision]

### Decisions by the main agent on the engineer's delegation

Each item below is decided by the main agent on the engineer's delegation (unattended run; the options come from the researchers; the option easiest to undo is taken). None is a stop-list item.

- D1. Q (O1): R4-S16 sits in R4, outside the reserved R5. With `$$` inline in a link label, `[$$\frac{a}{b}$$](url)` becomes a kept link. Does this change also modify R4? Options: rewrite R4-S16 (chosen); remove it. A: R4 is MODIFIED too (the requirement text and R4-S16): a link whose label holds `$$...$$` stays a link with an inline formula; ui-content-render D49 is superseded. Reason: it follows E2 (link label → inline formula) and the D49 comment on #412 ("this rework may revisit whether a display formula can sit in a link label at all"); without it R4-S16 contradicts R5. A MODIFIED requirement does not count against the size limit. Undo: restore R4-S16 and the link-drop rule. decided by the main agent on the engineer's delegation
- D2. Q (O3, the block rule): which markdown-it block rule? Options: A, a fence-like block rule that may interrupt a paragraph, a list and a block quote (no blank line needed); B, the same without interrupting a paragraph (the D29-like cases return); C, keep the inline rule and promote a formula alone on its line to a block (does not remove the D29 limit). A: option A. Reason: only A removes the D29 limit everywhere (E3). Undo: drop `paragraph` from the rule's `alt` list. decided by the main agent on the engineer's delegation
- D3. Q (O2): a line that starts with `$$` and has text after the closing `$$` (`$$a$$ after`)? Options: a paragraph with an inline formula; a block followed by a paragraph. A: not a block; the pair is drawn inline in the paragraph (the block needs the closing `$$` to end its line). Undo: one condition. decided by the main agent on the engineer's delegation
- D4. Q: an unclosed `$$`, and a blank line inside a `$$` block? Options (code researcher): the unclosed `$$` stays text and the lines fall back to the paragraph; it runs to the end of the text. A: an unclosed `$$` is not a block and stays text in the paragraph; it never swallows the following text. A blank line inside ends the search (the formula is not a block). The closing search stops at the next line that starts with `$$` (linear cost: 100000 characters of `$$x` lines went from 272 ms to 14 ms in the prototype). Undo: change the stop condition. decided by the main agent on the engineer's delegation
- D5. Q (O4): an empty block (`$$ $$`, or `$$` then `$$`)? Options: text; an empty focusable group. A: it stays text, with no empty tab stop. Undo: one condition. decided by the main agent on the engineer's delegation
- D6. Q: how is an inline-drawn `$$...$$` drawn? A: identical to `$...$`: no group, no tab stop, the same 2000-character cap, and it may cross a soft break as today's inline `$$` rule does. Reason: E2 ("the same as `$...$`"); crossing a soft break and the cap are the behaviour of today's inline `$$` rule, listed by the code researcher among the open behaviours easiest to undo. Undo: the inline rule's line-break condition. decided by the main agent on the engineer's delegation
- D7. Q (Q1, Q2, the spacing model and what the gap measures): options for lists: (a) `--space-block` around the group in every place, lists included; (b) the list's item gap with an inset ring; (c) per-context ring room (ui-content-render D47). Options for the measure: (a) the group box to the neighbouring box; (b) the ink to the text. A: `--space-block` on both sides of the group in every allowed place, tight lists included; the gap is measured from the group's box, not from the ink. (b) for lists is against the focus rule of `design-code.md#States` (an inset only at pane edges); (c) is against E6 and E8; the ink measure cannot be one symmetric rule (24px above, 20px below after the collapse with a paragraph margin). Undo: one margin declaration, one value. decided by the main agent on the engineer's delegation
- D8. Q (Q3): a formula nested at the very start or end of the content (`- $$a$$` as the whole text) would leak its margin out of the component. Options: (a) `.content { display: flow-root }`; (b) extra selectors that zero it (a per-context exception, against E8); (c) let it collapse out (against `design-code.md#Space and shape`, "components do not carry outer margins"). A: (a). Undo: one declaration. decided by the main agent on the engineer's delegation
- D9. Q (Q4): a link label that holds an inline-drawn formula. Text decoration does not reach an atomic inline, so a label that is only a formula would be marked by colour alone (about 2.1:1, WCAG failure F73). Options: (a) no change; (b) a formula-wide `--border-width` underline in `currentColor` on a formula inside a link; (c) drop such links (against E2). A: (b). It also applies to `$...$` in a link (the same code path). Undo: one declaration. decided by the main agent on the engineer's delegation
- D10. Q (Q5, Q6): the ring is about 2-3px from the item's own list marker; a heading directly above a formula gives a 20px gap against 12px before a paragraph. Options for Q5: (a) accept as today, with a live-check item for a `10.` marker; (b) `margin-inline` ring room on the group (narrows every formula's scroll width by 8px). Options for Q6: (a) accept as part of the one rule; (b) let the heading's `--space-group` win (a per-context exception). A: both (a): the marker gap is accepted and live-checked (the marker gap itself is #573's item), and the heading gap is accepted as part of the one rule. Undo: nothing to undo. decided by the main agent on the engineer's delegation
- D11. Q (O6): the ui-content-render departures that become obsolete (`flow-root` on paragraphs and headings that hold a display formula, the D46 `text-wrap: wrap` exception, `contain: layout` on a list item) and their tests? A: deleted together with the per-context CSS; design.md restates only the block-margin departure. Undo: restore them from `main`. decided by the main agent on the engineer's delegation
- D12. Q: which existing tests change? A: the existing tests to edit are named at the spec stage (design.md "Existing tests this change edits"). None weakens a scenario that stays; R4-S16's THEN changes with the R4 delta, which the spec gate decides. decided by the main agent on the engineer's delegation
- D13. Q: openspec 1.15.0 matches the scenarios of a MODIFIED requirement by full title and cannot rename one; what happens to the titles of R4-S16, R5-S2 and R5-S14? A: they keep their titles from `main` with the new bodies; R4-S16's title reads against its body. Decided by the main agent on the engineer's delegation. Options: keep the titles (chosen, no file outside the change) / rename them in `openspec/specs/` in this PR / rename only R4-S16. Reason: easiest to undo; the body is what the tests check. Undo or follow-up: rename the titles in the main spec after the archive (noted on #572).
- D14. Q: does the 100 ms bound cover only the engineer's `$$a$$ ` line? A: R5-S32 also bounds the unclosed-block input (100000 characters of `$$x` lines) at 100 ms, the guard of D4. Decided by the main agent on the engineer's delegation. Reason: stricter, and the block rule runs on every line. Undo: drop the second input from R5-S32.
- D15. Q (Q1 of frontend-spec-critic-1, finding F1): how is a multi-line formula with source on its `$$` lines (`$$\begin{aligned}` ... `\end{aligned}$$`) treated? Options: (a) an allowed place (chosen); (b) a forbidden place N7, drawn inline. A: (a), an allowed place: the opening line may hold source after `$$`, and a line that ends in `$$` closes the block; lines inside that start with `- `, `+ `, `#` or `>` are formula text. Reason: the engineer's scope says "a `$$` that opens at the start of a line"; (a) keeps the display that `main` gives this common LaTeX form and removes the ui-content-render D29 limit fully; (b) is the drafted rule plus a scenario and would be easier to undo, but turns an existing display formula inline. Consistent with D3 (the closing `$$` must end its line) and D4 (a later line that starts with `$$` and does not end the block stops the search). Undo: require the `$$` lines to hold nothing else. Decided by the main agent on the engineer's delegation.
- D16. Q (frontend-spec-critic-2 F9, F10, F11, low): one more fix round, or stop? F9: `$$` / `a` / `$$b$$` closes at `$$b$$` and shows a KaTeX error node; F10: proposal.md and the design.md "Layout" line still give the old gap wording; F11: the multi-line N2 and N3 inputs have no shot. Options: one more fix round for all four lows / stop by the class rule (chosen: the workflow rule binds). A: F9, F10 and F11 have the `class` of F1, F7 and F2, which round 2 closed, so by the re-review rule (`openspec/workflow.md`) the fix rounds for those classes stop and the root cause goes to an issue: F9 and F10 commented on #572, F11 on #573. Until #572 changes it, the spec stands as written: a line that starts and ends with `$$` closes the block (design.md decision 2), so `$$` / `a` / `$$b$$` shows a KaTeX error node. Undo: take the three points from the issues into a later fix. Decided by the main agent on the engineer's delegation.

### Follow-ups (logged in clarify.md, no new issue)

- O5 (a code block or table right after text in a tight list item has a 0px top gap): a comment on #573, https://github.com/teachdash-org/teachdash/issues/573#issuecomment-7683844958.
- The inline `$` rule is not linear either (`$1` repeated over 100000 characters: 620 ms): already the first item of #572.
- The ring's clearance from the list marker (Q5): already in #573.
- #572 notes that the R4 text was over the openspec 500-character limit: the R4 text of this delta is 478 characters, with the same meaning less the clause this change removes.
- The inline formula wrapper keeps `tabindex="-1"` inside a link, which HTML's content model for `a` forbids (frontend-spec-critic-1 F8; it exists on `main` for `$...$` in a link): commented on #573, https://github.com/teachdash-org/teachdash/issues/573 (second comment of 2026-12-14). No spec change here.
- A line that both starts and ends with `$$` closes the block (`$$` / `a` / `$$b$$` gives a KaTeX error node), and the old gap wording in proposal.md and the design.md "Layout" line (frontend-spec-critic-2 F9, F10; D16): commented on #572, https://github.com/teachdash-org/teachdash/issues/572#issuecomment-7684517243. No spec change here.
- The multi-line N2 and N3 inputs (`[see` / `$$a$$` / `here](https://example.com)`, `**gypsy` / `$$a$$` / `jug**`) have no shot (frontend-spec-critic-2 F11; D16): commented on #573, https://github.com/teachdash-org/teachdash/issues/573#issuecomment-7684518027. No spec change here.

### Research angles (agreed by the main agent on the engineer's delegation) and conclusions

- UI (frontend-researcher-1, `.agents/reports/ui-formula-block/frontend-researcher-1.md`): one rule: the group keeps its `--space-adjacent` padding and gets `margin-block: --space-block` on both sides in every allowed place; the reference gap is group box to neighbouring box = `--space-block`; the ring (4px) clears every neighbour by 16px or more. The closed list of allowed places (A1-A14) and forbidden places (F1-F6), the visual plan, the shot list, nine live-check items and the design-rule excerpt are used in design.md. No token, radius or shadow change. Q1-Q6 and O1-O6 are decided above.
- Code (researcher, returned in the session, summarised in `clarify.md`): today `$$` is an inline rule; the first/last scan per formula is quadratic (268 ms for 100000 characters of `$$a$$ `, a block-rule prototype 7.6 ms). The code and CSS to delete, the spec scenarios that must change (R5 text, R5-S2, R5-S14, R5-S15, R4 text, R4-S16) and those that stay (R5-S5, R6-S3, R6-S4, R6-S6 use `$$` on its own line), the existing tests to edit (design.md), the block-rule options A-C (D2), the open behaviours (D3-D6) and the PR #404 cases (design.md). #119 and #135 cite no R4, R5 or R6 scenario ID, so new IDs do not affect them.

## Why

A display formula today is an inline rule that a CSS case per context (`formulaFirst`, `formulaLast`, `formulaRoom*`, link and list special cases) turns into a block, and every review of PR #404 found another context where the spacing or the focus ring broke. Making `$$` a block of its own in a closed list of places, with one spacing rule, ends that class of bugs before #119 and #135 show teacher content.

## What Changes

- `$$...$$` becomes a markdown-it block rule: a display formula is a block only where it stands as a block of its own (its own lines, a list item, a block quote; R5-S2, R5-S14, R5-S17 to R5-S25, R5-S33), and it may interrupt a paragraph, hold source on its opening and closing `$$` lines (D15) and hold lines that start with `- `, `+ `, `#` or `>`.
- Everywhere else (paragraph text, emphasis, a link label, a heading, a table cell, a line with text after the closing `$$`) `$$...$$` is drawn inline exactly as `$...$` (R5-S26 to R5-S30, R4-S16).
- One spacing rule: `--space-block` between the formula's group and every neighbouring box, in every allowed place, tight lists included (R5-S2 and the place scenarios).
- **BREAKING (display only, nothing stored changes):** `Before $$a$$ after` and `[$$a$$](url)` no longer give a display block; the link is kept (R4-S16 rewritten, ui-content-render D49 superseded).
- A formula inside a link label gets a formula-wide underline (D9).
- Deleted: the inline `math_display` rule, `markItemEdges`, the link drop for display formulas, the `formulaFirst`/`formulaLast`/`formulaRoom*` CSS, `flow-root` on paragraphs and headings, the D46 `text-wrap` exception, `contain: layout` on list items, and their tests.
- Parse time stays linear (R5-S32).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-items`: MODIFIED R5 (the requirement text, R5-S2, R5-S14 and R5-S15 rewritten, R5-S17 to R5-S33 new) and MODIFIED R4 (the requirement text and R4-S16 rewritten). No ADDED requirement. R6 is unchanged: its scenarios write `$$` on its own line.

## Impact

- Frontend only: `frontend/src/ui/contentMarkdown.ts` (the block rule, deletions), `frontend/src/ui/Content.module.css` (one spacing rule, deletions, `flow-root` on the root, the formula underline in a link); `frontend/src/ui/Content.tsx` has no per-context code and is not expected to change.
- Tests: `frontend/src/ui/Content.test.tsx`, `frontend/src/ui/contentMarkdown.test.ts`, `frontend/e2e/contentRender.spec.ts` (design.md "Existing tests this change edits").
- No backend change, no API change, no new dependency, no Flyway migration, no data migration (E4), no token, radius or shadow change, no new i18n key.
- Size: 0 ADDED requirements, 2 MODIFIED (R4, R5), one component, one layer (frontend). `web-content-items` is already in `FRONTEND_CAPABILITIES`.
- Order: lands before #119 and #135 (E7).

## Out of scope

- The inline `$` rule's own cost (#572).
- The ring's clearance from the list marker and a code block or table right after text in a tight list item (#573).
- Any host page (#119, #135), any editor warning, and the backend `items` R5 (storage).
- R6 (reading layout and overflow): unchanged.
