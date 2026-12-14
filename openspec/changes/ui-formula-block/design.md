# Design

Numbering restarts for this change: E1-E8 are the engineer's decisions and D1-D16 the main agent's decisions of this change (proposal.md "Clarifications"). A decision of the archived change `ui-content-render` is always written with its change name ("ui-content-render D29"). A1-A14 and F1-F6 are frontend-researcher-1's place labels; P1-P12 and N1-N6 below are the closed list of this change.

## Context

The shared renderer `frontend/src/ui/Content.tsx` turns teacher Markdown into HTML through `frontend/src/ui/contentMarkdown.ts` (markdown-it 15.0.3, KaTeX 0.19.1; archived design `openspec/changes/archive/2026-12-12-ui-content-render/design.md`, decisions 2 and 6). Today `$$...$$` is an inline rule (`math_display`, `contentMarkdown.ts` about :97-123) that may cross soft line breaks inside one paragraph (ui-content-render D23). CSS makes the placeholder a block, and the spacing is fixed per context:

- the first/last check per formula scans the token list (quadratic: 268 ms for 100000 characters of `$$a$$ `);
- `markItemEdges`, `ItemEdges` and `BLOCK_WRAPPERS` (about :183-248) mark list-item edges for ring room (ui-content-render D45, D47);
- the link rule drops a link whose label holds a display formula (about :347-363, ui-content-render D49);
- `Content.module.css` about :238-301 holds `formulaFirst`, `formulaLast`, `formulaRoomBefore/After/Nested`, `flow-root` on blocks that hold a formula, the D46 `text-wrap` exception and `contain: layout` on list items.

A line inside a `$$` formula that starts with `- `, `+ `, `#` or `>` is parsed as that block (ui-content-render D29). The only real host is the editor pane's sunken box on the lesson page (`frontend/src/ui/EditorPane.tsx` about :183-191); nothing stored needs migrating (E4). Motivation: proposal.md "Why".

## Goals / Non-Goals

- Goals: `$$` as a block rule with a closed list of places (P1-P12) and forbidden places (N1-N6); one spacing rule measured box to box; deletion of the per-context code and CSS; linear parse time; one reference gap in the e2e spacing test.
- Non-goals: the inline `$` rule's cost (#572); the marker clearance and the 0px gap of a code block or table after text in a tight item (#573); any host page (#119, #135); any change to R6 or to the KaTeX options.

## Decisions

1. **The closed list of places (E8).** One scenario per place:

   | Place | Example input | Scenario |
   | --- | --- | --- |
   | P1 (A1) top level, between paragraphs | `gypsy jug` / blank / `$$\frac{a}{b}$$` / blank / `Ёлка Йод` | R5-S2 |
   | P2 (A2, A3, A13) first or last block of the content, also inside a list or quote that opens or closes it | `$$\frac{a}{b}$$`; `- $$\frac{a}{b}$$` | R5-S17 |
   | P3 (A4, A5) next to a heading | `## Ёлка Йод` / blank / `$$\frac{a}{b}$$` / blank / `## Gypsy jug` | R5-S18 |
   | P4 (A6) next to a code block, a table or a thematic break, also in a tight item (cg-5 F25) | formula, fence, formula, table, formula, `---`, formula | R5-S19 |
   | P5 (A7) two formulas in a row, with or without a blank line | `$$a$$` / `$$b$$` | R5-S20 |
   | P6 (A8) a block of a list item (first, middle, last; tight or loose) | `1. gypsy jug` / `2. $$\frac{a}{b}$$` / `3. Ёлка Йод` | R5-S21 |
   | P7 (A9) followed by a nested list in the same item, or after one (cg-3 F19 and its mirror) | `- $$a$$` / `  - gypsy jug`; `- gypsy jug` / `  - Ёлка Йод` / `  $$\frac{a}{b}$$` / `- three` | R5-S22, R5-S33 |
   | P8 (A10) the first block of a nested item | `- gypsy jug` / blank / `  - $$a$$` / `- Ёлка Йод` | R5-S23 |
   | P9 (A11) the last block of a list, then a paragraph | `- gypsy jug` / `- $$\frac{a}{b}$$` / blank / `Ёлка Йод` | R5-S24 |
   | P10 (A12) in a block quote, first or later block | `> $$\frac{a}{b}$$` / `> Ёлка Йод` | R5-S25 |
   | P11 (A14, D2) a multi-line block that interrupts a paragraph and holds lines starting with `- `, `+ `, `#`, `>` | `before` / `$$` / `E = mc^2` / `$$` / `after` | R5-S14 |
   | P12 (D15) a multi-line block with source on its `$$` lines: the opening `$$` starts its line, the closing `$$` ends its line | `before` / `$$\begin{aligned}` / `a &= b \\` / `- c &= d` / `\end{aligned}$$` / `after`; `$$a +` / `+ b` / `$$`; `$$` / `> a +` / `b$$` | R5-S14 (fifth and sixth runs) |
   | N1 (F1) inside paragraph text | `gypsy $$\frac{a}{b}$$ jug` | R5-S26 |
   | N2 (F2) inside emphasis or strong. A `$$` line inside emphasis that spans lines interrupts the paragraph (P11): the block wins and the asterisks show as text | `**gypsy $$\frac{a}{b}$$ jug**`; `**gypsy` / `$$a$$` / `jug**` | R5-S27 |
   | N3 (F3) inside a link label. A `$$` line inside a label that spans lines interrupts the paragraph (P11): the block wins, there is no link and `[see` and `here](https://example.com)` show as text, the address included | `[$$\frac{a}{b}$$](https://example.com)`; `[see` / `$$a$$` / `here](https://example.com)` | R4-S16 |
   | N4 (F4) inside a heading | `## Area $$\frac{a}{b}$$ of Ёлка` | R5-S28 |
   | N5 (F5) inside a table cell | `| Ёлка | $$\frac{a}{b}$$ |` | R5-S29 |
   | N6 (F6, D3) a line that starts with `$$` and has text after the closing `$$`, on one line or on the last line of a multi-line form | `$$\frac{a}{b}$$ gypsy jug`; `$$\begin{aligned}` / `a &= b` / `\end{aligned}$$ (1)`; `$$` / `a` / `$$ (1)` | R5-S30 |

   Fallbacks that stay text: an unclosed `$$`, an empty block, a block indented four spaces and a blank line between `$$` lines that hold source (R5-S31), a blank line inside (R5-S14), a source over 2000 characters (R5-S15). Linear cost: R5-S32.

2. **Parser: block rule option A (D2).** `md.block.ruler.before('fence', 'math_block', rule, { alt: ['paragraph', 'reference', 'blockquote', 'list'] })`, about 40 lines, no new dependency.
   - It opens on a line (indent under four columns) that starts with `$$`.
   - One line: when the rest of the opening line holds another `$$`, the first such `$$` closes the formula. It is a one-line block when only spaces follow that `$$`, and not a block when anything else follows it (D3: `$$a$$ after`, `$$a$$ $$b$$`).
   - Several lines (D15): otherwise the text after the opening `$$` is the first line of the source (it may be empty). The closing search looks at each later line once and stops at the first line that is blank, that starts with `$$`, or that ends with `$$` (only spaces after it), or at the end of the container. A stop at a line that ends with `$$` closes the block: the text before that final `$$` on the line is the last line of the source (empty for a `$$`-only line). A stop at a blank line, at a line that starts with `$$` and does not end with `$$`, or at the end of the container means no block (D4). So a closing `$$` with text after it never closes (D3): `\end{aligned}$$ (1)` is passed over and the search runs on to a stop, and `$$ (1)` stops it.
   - It is not a block, and returns false so the lines fall to the paragraph rule, when: text follows the closing `$$` on the one line (D3); the closing search stops without a closing line (D4); the source is empty or only spaces (D5); the source is over the 2000-character cap (R5-S15).
   - Lines inside the block, the source on its `$$` lines included, are formula text whatever they start with (E3, D15): the rule consumes them before the list, heading and quote rules see them. This also covers lines that start with a number and a dot or a fence, which ui-content-render's risk list named.
   - Output: a `div` scroll group (`role="group"`, `tabindex="0"`, `aria-label` = `content.scroll.formula`) holding the display placeholder (`data-formula="display"`, the TeX source as escaped text). `Content.tsx` keeps drawing `display` placeholders with `displayMode: true` and `inline` ones with `false`; it has no per-context code.
   - Inline `$$` (N1-N6): the `$$` branch of the inline `mathRule` stays (the pandoc delimiter rules, crossing a soft break, the 2000 cap) and emits the inline formula token, so it renders exactly as `$...$` (D6). The `math_display` token type and its renderer go.
3. **Linear cost (E8, D4).** The block rule reads no earlier or later token (no first/last check); each line is looked at a bounded number of times, because the closing search stops at the first blank line, the first line that starts with `$$` (the next possible opening line) or the first line that ends with `$$` (which closes the block and is consumed with it), so a search never passes over a later opening line and no line is passed over by more than a bounded number of searches. Under D15 the two R5-S32 inputs keep their meaning: each `$$x` line opens a search that the next `$$x` line stops, and `$$a$$ ` on one line is decided on its own line (D3). Prototype: 7.6 ms for 100000 characters of `$$a$$ ` (268 ms today) and 14 ms for 100000 characters of `$$x` lines (272 ms without the stop). R5-S32 bounds both at 100 ms in Node (Vitest on the Markdown step, `renderContentHtml`, without KaTeX).
4. **One spacing rule (D7).** The group: `display: block`, `padding-block: var(--space-adjacent)` (keeps KaTeX ink inside the clipping scroller), `margin-block: var(--space-block)` on both sides, no negative margin, `overflow-x: auto`, `max-inline-size: 100%`. Margins collapse as usual, so the gap from the group's box to any neighbouring box is one rule: the larger of `--space-block` and the neighbour's own margin on the side facing the group (R5-S2). There is no list of places with another gap; the values follow from the neighbours' own margins (for example a heading below brings its top margin `--space-section`, a heading above its bottom margin `--space-group`, which is smaller). The ring (`--focus-offset` + `--border-width-strong`, 4px outside the group) is always at least 16px from any neighbour's box. As built (D17), the `--space-adjacent` padding sits on the display placeholder inside the group, with `overflow-y: clip`, so KaTeX's empty glyph overflow gives the group no vertical scroll range; the group's box is the same; the e2e rule proves nothing drawn is cut by measuring glyph ink, `svg` and rules against that clip edge.
   - Nothing resets the group's margin except the root's own `:first-child`/`:last-child` rules. The list-item `:first-child`/`:last-child` resets keep excluding the group (today `:not(.formulaScroll)` at `Content.module.css` about :72 and :76), and the block-quote resets (about :92-98) exclude it too (frontend-researcher-1 answer b).
   - Note: `clarify.md` lists the `:not(.formulaScroll)` exceptions at :72 and :76 among the deletions. Under D7 the group's margin must not be reset in a list item (R5-S21 to R5-S24), so those lines may go only if the group escapes the list-item resets another way; the implementer keeps whichever form holds R5-S21 to R5-S25.
   - `.content { display: flow-root }` (D8), so a formula nested at the start or end of the content keeps its margin inside the root (R5-S17).
5. **A formula in a link label (D1, D9).** The link is kept (ui-content-render D49 superseded); its formula is the inline wrapper `.formula` (`inline-flex`), which text decoration does not reach. `.content a .formula { border-block-end: var(--border-width) solid currentColor }` gives it a rule as wide as the formula in the link's colour, for `$$...$$` and `$...$` alike (R4-S16). The link is the only tab stop; the inline wrapper keeps `tabindex="-1"` (ui-content-render D39).
6. **What is deleted (E8, D11).**
   - `frontend/src/ui/contentMarkdown.ts`: the `math_display` renderer with its first/last scan (about :97-123); `ItemEdges`, `BLOCK_WRAPPERS`, `BLOCK_WRAPPERS_END` and `markItemEdges` with its core-rule registration (about :183-248); the display-formula check in the link rule (about :347-363: the `formula` search and its comment; the R4-S17 nested-link guard stays).
   - `frontend/src/ui/Content.module.css` (about :238-301): the negative margin of `.formulaScroll`, `.formulaFirst`, `.formulaLast`, `.formulaRoomBefore`, `.formulaRoomAfter`, `.formulaRoomNested`, `display: flow-root` on `:is(p, h1-h6):has(.formulaScroll)`, the D46 `text-wrap: wrap` exception, and `contain: layout` on `li:has(> .formulaScroll …)`. The group rule itself is rewritten as decision 4 says.
   - `frontend/src/ui/Content.tsx`: no per-context code; not expected to change.
7. **Proof.** Vitest (`frontend/src/ui/Content.test.tsx`, `frontend/src/ui/contentMarkdown.test.ts`) for the markup of every place scenario (group or inline, `role`, `tabindex`, no `li` or heading from formula lines), R4-S16's markup, R5-S31 and the R5-S32 time bound. Playwright (`frontend/e2e/contentRender.spec.ts`, fixture `frontend/e2e/fixtures/content.tsx`) for every gap, the ring, the single-line checks, the formula underline and `display: list-item`. The e2e spacing test measures every allowed place against one reference gap, from the group's box to the neighbouring box within 1 px, with no per-context exception (E8): the expected value is computed once per neighbour as the larger of `--space-block` and the neighbour's computed margin on the side facing the group, with no list of places (R5-S2, R5-S18, R5-S19).

## PR #404 reviewer cases (E6)

| Case | Input | Covered by scenario, or moot and why |
| --- | --- | --- |
| visual-reviewer-8 F19 | `- gypsy jug\n- $$\frac{a}{b}$$\n  - Ёлка Йод\n- three` (also its loose variant `- $$a$$\n\n  - Ёлка` and an ordered nested list) | R5-S22 (all three inputs; reference gap to the nested item, ring clear) |
| visual-reviewer-8 F20 | `Read the gypsy jug [proof that $$\frac{a}{b}$$ holds](https://example.com) Ёлка Йод now.` | R4-S16: moot as a spacing case, since the label's `$$` is inline (N3): one `a`, no link block, the paragraph is one line at 1280 px |
| visual-reviewer-8 F21 | `[$$\frac{a}{b}$$](https://example.com)` focused (`content-formula-link-focused.png`) | Moot: there is no link box and no column-wide rule (no display group in a link). The formula-wide underline (D9, F21's own proposed fix shape) is asserted in R4-S16 |
| code-gate-reviewer-3 F18 | `- gypsy jug\n\n  - $$a$$\n- Ёлка Йод` | R5-S23 (loose and tight parent; never the sum of the two gaps) |
| code-gate-reviewer-3 F19 | `- $$a$$\n  - gypsy jug`, and its mirror (frontend-spec-critic-1 F5) `- gypsy jug\n  - Ёлка Йод\n  $$\frac{a}{b}$$\n- three` | R5-S22; the mirror R5-S33 (reference gap from the nested item to the group, ring clear) |
| code-gate-reviewer-3 F21 | the e2e link rows' ink and `scrollHeight` checks ran on the `a`, not the clipping scroller | Moot: no matrix row holds a display group inside a link; every row's group is the scroller, and the ink and clip checks run on it |
| ui-content-render D49 with R4-S16 | `[$$\frac{a}{b}$$](https://example.com)`, `See [the proof $$a$$ here](https://example.com).` | Moot as a display case; R4-S16 rewritten: the link is kept with an inline formula (D1) |
| code-gate-reviewer-5 F25 | a tight item, a formula then a code block (input inferred): `- $$\frac{a}{b}$$` + a two-space-indented fence holding `gypsy jug` + `- Ёлка Йод` | R5-S19 second run (reference gap, no overlap, ring clear of the code region) |

## Existing tests this change edits

Named at the spec stage (D12). Every edit follows a THEN that the R4 or R5 delta rewrites, or removes a test of deleted CSS; none weakens a scenario that stays. The code phase starts a fresh `reviewer` on the diff of these existing tests against their scenarios.

- `frontend/src/ui/Content.test.tsx`
  - `[R4-S16]` (about :341-368): rewritten to the new THEN: one `a` with the label, the formula inline and no `role="group"`; the nested-autolink loop (about :361-367) asserts no group and no `a` inside another. R4-S16's THEN changes by the R4 delta (the spec gate decides it).
  - `[R5-S2]` (about :467-480): the R5-S2 inputs (`$$E = mc^2$$` alone and between paragraphs) keep the group and label checks; `Before $$a^2 + b^2 = c^2$$ after` moves to a new `[R5-S26]` test with the inline expectations. THEN rewritten by the delta.
  - `[R5-S2]` `room(...)` table (about :482-498): deleted, the classes it reads are gone; its inputs are measured by the e2e place tests (R5-S21 to R5-S23).
  - `[R5-S7]` (about :590-607): the input `'$x$ and $$y$$'` (about :592) becomes `'$x$ and\n\n$$y$$'`, so the second formula is still a display formula; every assertion (`displayMode` `[false, true]`, the limits, separate macro objects) stays. Not weakened.
  - `[R5-S14]` (about :702-714): `before/$$/E = mc^2/$$/after` now expects two paragraphs and one group (not one `p`); `$$\n- a\n$$` now expects one formula and no `li` (the D29 limit is removed, E3); the blank-line case stays. THEN rewritten by the delta.
  - `[R5-S15]` (about :716-736): `e $$<2000>$$ f` now expects an inline formula (no `.katex-display`); a case with the 2000-character formula on its own line is added for the display block; the 2001 cases stay. THEN rewritten by the delta.
- `frontend/src/ui/contentMarkdown.test.ts`
  - `[R5-S5]` (about :49-57): the assertion `data-formula="display">c^2</span>` (about :56) changes only if the display placeholder becomes a `div`; R5-S5's THEN is unchanged. Not weakened.
- `frontend/e2e/contentRender.spec.ts`
  - `[R5-S2]` (about :228-290): the input becomes the R5-S2 texts; the gap assertion changes from "the ink at least `--space-block` from the text" to "the group's box to the paragraph's box equals `--space-block` within 1 px"; the `Before $$...$$ after` part moves to a `[R5-S26]` test (same line). THEN rewritten by the delta.
  - `measure()` (about :292-432): measures the group's box instead of the ink; the link-row branch (code-gate-reviewer-3 F21) goes.
  - `MATRIX` (about :445-889, 82 rows): the 22 rows that stay blocks remain, each re-tagged with the ID of its place scenario (R5-S14, R5-S17 to R5-S25, R5-S33); the 60 rows whose `$$` is now inline, or which test the deleted per-context CSS, go; the forbidden places are tested by R5-S26 to R5-S30 instead; rows for the PR #404 inputs are added.
  - `referencesOf` and the matrix loop (about :891-995): collapse to one reference gap, box to box within 1 px, computed per neighbour as the larger of `--space-block` and the neighbour's computed facing margin: no list of places, no ink references `above`/`below`, no `across`, no `items ? adjacent * 3`, no `edgesOnly`. The checks that no margin escapes the root, the ink is not clipped and the ring is whole stay.
  - `[R4-S16]` (about :997-1027): rewritten to the new THEN (one link, no group, the formula-wide underline, one line).
  - `[R6-S3]` "The group of a display formula that was in a link…" (about :1029-1056): deleted; its premise (a display group inside a link) no longer exists. R6-S3's THEN is unchanged and stays covered by the `[R6-S3]` e2e test at `frontend/e2e/contentRender.spec.ts`:1536 (the display formula group reached by Tab and scrolled with the arrow keys). Not a weakening of R6-S3.
  - `[R5-S2]` `text-wrap` (about :1058-1086) and `[R5-S2]` "A tight list item that holds a formula is still a list item" (`contain: layout`, about :1088-1103): deleted, they test deleted CSS (D11); `display: list-item` is asserted again by R5-S21.

Checked and not expected to be edited (new tests may be added to these files; an existing test is not changed):

- `frontend/e2e/fixtures/content.tsx`: its samples write `$$` on its own line, and the list sample `1. gypsy jug` / `2. $$\frac{a}{b}$$` / `3. Ёлка Йод` stays a block. Two samples are added for shots 2 and 3 and the live check (`formulaBlocks` and `formulaLists`, "Shot list"); no existing sample changes.
- `frontend/src/ui/contentMarkdown.test.ts` `[R5-S15]` "The cap is 2000 characters of source" (about :66-71): `$$<2000>$$` alone is a one-line block, `$$<2001>$$` alone stays text.
- `frontend/src/ui/Content.test.tsx` `[R5-S5]` (about :544, `$$c^2$$` on its own line) and `[R5-S13]` (about :696, inline only).
- `frontend/e2e/contentRender.spec.ts`: `[web-client/R8-S2]` (about :84-95), `[R5-S12]` (about :1166-1190), `[R5-S7] [R5-S15]` timing (about :1240-1290, `$$<2000>$$` on its own line), `[R6-S6]` (about :1722-1760): all write `$$` on its own line.
- `scripts/check-scenario-coverage.sh`: `web-content-items` is already in `FRONTEND_CAPABILITIES`.

A test file outside these lists that needs an edit to an existing test is named in the slice report and the PR before it is edited.

## Risks / Trade-offs

- [A tight list loses its even rhythm around a formula item: 4px between other items, 20px around the formula] → intended "normal block gap" (E3, D7); the shots show it (shots 3 and 5).
- [More formulas are inline now: a teacher who wrote `Before $$…$$ after` used to get a keyboard-reachable group and now gets an inline wrapper with no tab stop, which a keyboard user cannot scroll when wider than the line (ui-content-render D39)] → accepted by E2; live-check item 4.
- [A heading directly above a formula gives 20px against 12px before a paragraph] → accepted (D10); the gap above the heading (32px) still exceeds the gap below it.
- [The ring is about 2-3px from the item's own marker, and may touch a two-digit marker] → accepted (D10); live-check item 3; #573.
- [A `- $$a$$` text at the very start of the content leaks its margin out of the root] → `display: flow-root` on the root (D8); R5-S17 and the "no margin escapes the root" check.
- [Below a 16px root font, `--space-adjacent` (rem) used to fall below the 4px ring (px)] → gone with the per-context room; the one rule leaves 16px or more.
- [A 100 ms bound in Node may be flaky on a slow CI runner] → the prototype takes 7.6 ms and 14 ms; the bound is the engineer's (E8).
- [openspec 1.15.0 matches the scenarios of a MODIFIED requirement by their full title, so a delta cannot rename one] → R4-S16, R5-S2 and R5-S14 keep their titles from `main`, and their bodies hold the new behaviour; R4-S16's title ("… is shown as its label") reads against its body.

## Migration Plan

No data migration (E4: nothing stored uses the renderer), no Flyway migration, no backend or API change, no new dependency, no token, radius or shadow change, no new i18n key, no `infra/` change. Rollback: revert the PR.

## Follow-ups

- #573: the code block or table after text in a tight list item (0px gap, O5; comment https://github.com/teachdash-org/teachdash/issues/573#issuecomment-7683844958) and the ring's clearance from the list marker (Q5).
- #572: the inline `$` rule is not linear (`$1` over 100000 characters: 620 ms).
- #573: the inline formula wrapper's `tabindex="-1"` inside a link (HTML forbids a `tabindex` descendant in `a`; exists on `main`; frontend-spec-critic-1 F8), second comment of 2026-12-14 on https://github.com/teachdash-org/teachdash/issues/573.
- #572: a line that both starts and ends with `$$` closes the block (`$$` / `a` / `$$b$$` gives a KaTeX error node), and the old gap wording in proposal.md and the "Layout" line below (frontend-spec-critic-2 F9, F10; D16), https://github.com/teachdash-org/teachdash/issues/572#issuecomment-7684517243.
- #573: the multi-line N2 and N3 inputs have no shot (frontend-spec-critic-2 F11; D16), https://github.com/teachdash-org/teachdash/issues/573#issuecomment-7684518027.

## UI design

### Screens touched

The renderer `Content` wherever it is shown: the editor pane's sunken box on the lesson page (a theory item's text, `/teacher/courses/:id/lessons/:lessonId?item=<theory item>`), the only real host, and the e2e fixture (`frontend/e2e/fixtures/content.tsx`). No page layout changes; only the display formula's place and spacing inside the content and the look of `$$` in inline contexts.

### Layout (desktop and 360 px)

The column (`--reading-width`, host centres) and the block rhythm are unchanged. A display formula is a column-wide group with `--space-block` from its box to every neighbouring box; in a list item it sits in the item's content box with the marker on its line. At 360 px the same gaps hold and a wide formula scrolls inside its group with no page scroll.

```text
tight list, today (ring room per context)    tight list, this change (one rule)
1. gypsy jug                                  1. gypsy jug
   [ring 4px] a/b [ring]                         |  --space-block (20px)
3. Ёлка Йод                                   2.   a/b      (group, centred)
                                                 |  --space-block (20px)
                                              3. Ёлка Йод
```

### States per screen (empty, error, loading, disabled, success)

| State | Behaviour |
| --- | --- |
| Display formula, rest | Centred in its group, the reference gap of R5-S2 from every neighbouring box in every allowed place (P1-P12). |
| Display formula, focused | The global ring around the column-wide group, at least 16px from any neighbour's box. |
| Display formula, wide, focused and scrolled | The group scrolls sideways; the ring stays whole; the page does not scroll. |
| Display formula error | The error node (danger text, wavy underline, hidden "Formula error:") at the start of the group; group spacing and tab stop as for a drawn formula. |
| Inline-drawn `$$` (N1-N6) | The same as `$...$`: on the text line, baseline aligned, no tab stop; wider than the line it takes its own line box and scrolls in its wrapper. |
| Inline-drawn `$$` in a link | The link stays a link; its text keeps the underline and the formula gets a formula-wide rule in the link's colour; a focused link shows the global ring. |
| Fallback text | An unclosed `$$`, an empty block or a source over 2000 characters shows as text with its dollar signs. |
| Empty, loading, disabled, success | None: the renderer is synchronous and pure; empty text renders nothing (R4-S10). |

### Copy (i18n keys and text)

No new key. Reused: `content.scroll.formula` ("Formula, scrolls sideways" / «Формула, прокручивается по горизонтали») and `content.formulaError` ("Formula error:" / «Ошибка в формуле:»).

### A11y (focus order, keyboard, aria-*)

- Each display formula is one tab stop (`role="group"`, `tabindex="0"`, `aria-label` from `content.scroll.formula`), in the order of the text; the arrow keys scroll it; the global `:focus-visible` ring (`--border-width-strong`, `--color-focus-ring`, `--focus-offset`) is never inset here.
- An inline-drawn `$$` has no tab stop (`tabindex="-1"` on its wrapper, ui-content-render D39), like `$...$`.
- A link whose label holds a formula is one native `a` and the only tab stop; no interactive element is nested; the formula part is marked by a rule, not by colour alone (D9, WCAG 1.4.1, F73).
- KaTeX's MathML stays the accessible form; no `aria-*` changes.

### Components and tokens (reused or new)

- Changed: `frontend/src/ui/contentMarkdown.ts`, `frontend/src/ui/Content.module.css`.
- Reused tokens: `--space-block`, `--space-adjacent`, `--space-group`, `--space-section`, `--focus-offset`, `--border-width-strong`, `--border-width`, `--color-focus-ring`, `--color-accent`, `--color-danger-text`, `--color-tree-guide`, `--reading-width`, `--underline-offset`; `currentColor` (passes `frontend/scripts/check-design-tokens.mjs`).
- New tokens: none. No radius or shadow change.
- Stated departure from the design code, inside generated content only: block margins instead of parent `gap`. The ui-content-render departures `flow-root` on paragraphs and headings, the D46 `text-wrap: wrap` exception and `contain: layout` on list items are removed (D11).

### Visual plan per screen and state

From frontend-researcher-1 "Visual plan", as given. Renderer `Content` (fixture, and the editor pane's sunken box on the lesson page, the only real host). Tokens reused, none new.

- **Display formula, top level (A1-A7), desktop.**
  - Primary: the formula, centred in the column, KaTeX's own size, colour inherited.
  - Secondary: the neighbouring text; tertiary: none, since the group has no fill, edge or rule.
  - Group: `padding-block: --space-adjacent`, `margin-block: --space-block` both sides, collapsing with neighbours.
  - Gap from group box to neighbouring box: the larger of `--space-block` and the neighbour's own facing margin (a heading below brings its `--space-section`). Reading density, no card.
- **Focused.**
  - The global ring: `--border-width-strong` `--color-focus-ring` at `--focus-offset`, around the whole column-wide group.
  - Clear of every neighbour's box by `--space-block` minus (`--focus-offset` + `--border-width-strong`). Nothing else changes.
- **Lists (A8-A11, tight and loose, nested).**
  - The same group and the same `--space-block` gap toward the previous item, the item's own text, a nested list and the next item. Other items stay `--space-adjacent` apart.
  - Markers muted, as today, on the formula's line. Item indent unchanged (`--space-section`, nested `--space-block`).
- **Block quote (A12).** The same gap. The quote rule (`--border-width-strong` `--color-tree-guide`) runs the group's height; the formula is centred in the quote's content box.
- **20rem container, wide formula, focused and scrolled.** The group scrolls sideways (`overflow-x: auto`), the ring stays whole, and the page does not scroll.
- **Display formula error (block).**
  - The error node (`--color-danger-text`, wavy underline `--border-width`, hidden "Formula error:" prefix) at the start of the group, as today.
  - Group spacing and tab stop as for a drawn formula.
- **Inline-drawn `$$` (F1-F6).**
  - Same as `$...$`: on the text line, baseline aligned, line height unchanged, no tab stop. Wider than the line, it takes its own line box and scrolls in its wrapper.
  - In a link label (Q4 (b), D9): the link stays accent with its text underlined at `--underline-offset`, and the formula part gets a `--border-width` rule in `currentColor`, as wide as the formula.
  - A focused link shows the global ring around the label.
- **Multi-line block with `- `, `#`, `>` lines (A14), also with source on its `$$` lines (P12, D15).** One formula, the same as top level.
- **Editor pane host (lesson page, theory item).** The sunken `.box` with `--space-group` padding holds the ring; nothing else changes.
- **Not covered by a shot:** the ordered nested list, the loose variant of A9, quote later block plus list combos, and the before-heading case (A5). They are in the live check or the e2e matrix.

### Live-check items

From frontend-researcher-1, as given, with the fixture route of each item added (frontend-spec-critic-1 F6, frontend-spec-critic-2 F6). Items 1-8 run on the content fixture: the page `/__content/?<query>`, which no server serves; `mountContent` (`frontend/e2e/fixtures/mountContent.ts`) answers it only inside a Playwright page through `page.route`, with the security headers it reads from `GET /` of the running stack. Each item is checked in a headed, uncommitted Playwright run, as `openspec/changes/archive/2026-12-03-ui-page-header-data-table/design.md` does: a temporary `frontend/e2e/livecheck.spec.ts` that calls `mountContent` with the item's options and then `page.pause()`, run with `--headed` and the project of the item's width (`desktop-chromium` at 1280, `phone-chrome` and `phone-safari` for a 360 item; their device viewports are 412 and 390 px wide, so a 360 item calls `page.setViewportSize({ width: 360, height: 800 })` before `mountContent`, frontend-spec-critic-3 F12) while the stack runs; account: none (fixture). The query keys are the options of `mountContent` (`lang`, `sample`, `text`, `content`, `host`, `width`); a `sample=text` page takes its text from `text`, URL-encoded as `URLSearchParams` does. The parts no Playwright run can give (a real phone, real Windows forced colours, a screen reader, a 20px default font size) run on item 9's lesson page, or an emulation stands in, as each item says. The samples `formulaBlocks` and `formulaLists` are the new samples of shots 2 and 3; "the F20 text" is `Read the gypsy jug [proof that $$\frac{a}{b}$$ holds](https://example.com) Ёлка Йод now.`

1. Fixture at 360px (phone-chrome and phone-safari, plus one real phone), en: every allowed place (tight and loose lists, nested, quote, code-adjacent, adjacent formulas) with the formula focused by keyboard. The ring touches no glyph and the page does not scroll sideways. Route: `/__content/?lang=en&sample=formulaBlocks` and `/__content/?lang=en&sample=formulaLists`; state: each group focused by Tab in turn. The real-phone part runs on item 9. Not shot: phone width is not shot (index.md).
2. Same, ru UI and `lang="ru"` content with Ё/Й neighbours. The group label reads "Формула, прокручивается по горизонтали". Route: `/__content/?lang=ru&sample=formulaBlocks&content=ru` and `/__content/?lang=ru&sample=formulaLists&content=ru`; state: as item 1. Not shot: other locales are not shot.
3. A `10.` ordered list item whose first block is a formula, at 1280 and 360: the ring clears the marker horizontally (Q5). Route: `/__content/?lang=en&sample=text&text=` with the three lines `9. gypsy jug`, `10. $$\frac{a}{b}$$`, `11. Ёлка Йод`; state: the group focused by Tab. Not shot: an edge of a crop state.
4. Inline-drawn wide `$$` in a sentence at 360px: it takes its own line and scrolls with no page scroll. The keyboard cannot reach it (ui-content-render D39); the real-device confirmation runs on item 9. Route: `/__content/?lang=en&sample=text&text=` with the text `Before $$`, the fixture's `WIDE_INLINE` source and `$$ after.`; state: rest, then Tab through the page. Not shot: phone only.
5. Windows forced colours: the ring on a group, and the link's formula rule (Q4 (b)) still show. Route: `/__content/?lang=en&sample=formulaBlocks` (a group focused by Tab) and `/__content/?lang=en&sample=text&text=` with the F20 text (the link focused by Tab). In the run, `page.emulateMedia({ forcedColors: 'active' })` (Chromium) stands in; real Windows forced colours run on item 9. Not shot: it is an OS mode.
6. Firefox, desktop, fixture under the production policy: all places keep the same gaps; `flow-root` on the root (Q3) puts no extra space at the top of normal content. In the run, Playwright's Firefox (`test.use({ browserName: 'firefox' })` in the temporary spec) stands in. Route: `/__content/?lang=en&sample=formulaBlocks`, `/__content/?lang=en&sample=formulaLists`, `/__content/?lang=en&sample=prose` (normal content) and `/__content/?lang=en&sample=text&text=- $$\frac{a}{b}$$` (a formula nested at both edges); state: rest. Not shot: Firefox is not in CI.
7. VoiceOver with Safari and NVDA with Firefox: an inline-drawn `$$` in a link reads the link with the maths once; a block formula reads its group name, then the maths. Route: `/__content/?lang=en&sample=text&text=` with the F20 text, and `/__content/?lang=en&sample=formulaBlocks`; state: the link and each group reached by Tab and read. No Playwright browser is Safari or runs NVDA, so the screen-reader reading runs on item 9; the run checks the names in the Chromium accessibility tree (`locator.ariaSnapshot()` or the DevTools Accessibility pane). Not shot: audio.
8. 200% zoom and a 20px default font size: the gaps scale and the ring stays clear. The 200% zoom runs in the headed window; Playwright has no option for the default font size, so the 20px part runs on item 9 in a browser with that setting. Route: `/__content/?lang=en&sample=formulaBlocks` and `/__content/?lang=en&sample=formulaLists`; state: rest and each group focused by Tab. Not shot: a browser setting.
9. Lesson page (`/teacher/courses/:id/lessons/:lessonId?item=<theory item>`), teacher account, en, 1280 and 360: a theory item with a top-level and a list formula, the F20 text and item 4's wide inline `$$` sentence; the ring fits the sunken box padding. The real-host parts of items 1, 4, 5, 7 and 8 run here: a real phone at 360, Windows forced colours, VoiceOver with Safari and NVDA with Firefox, and a 20px default font size. Not shot at 360: phone.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- Focus: "`:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element; `outline: none` is never used." The inset is only for rows that meet a pane edge (`design-code.md#States`).
- Ring tokens: `--border-width-strong` 2px "focus ring and error border"; `--focus-offset` 2px "focus ring offset" (`design-code.md#Tokens/Shape and motion`).
- Space by role: `--space-adjacent` "parts of one thing"; `--space-block` "between blocks of a group"; `--space-section` "between sections" (`design-code.md#Tokens/Space (named by role)`).
- "One radius, one border width, one focus ring." "Parents lay children out with `gap`; components do not carry outer margins." The renderer's block margins are a stated departure inside generated content (`design-code.md#Space and shape`; the ui-content-render design.md).
- Reading text: "Student reading text (lesson, homework, builder preview): `--text-reading` with `--line-height-reading`"; "student content is never small" (`design-code.md#Type`).
- The text column is `--reading-width`, centred in the reading area (`design-code.md#Components/Lesson and homework (student)`).
- "`--color-accent` on surface is 8.0:1 … safe as link text and as a focus ring (3:1) on every neutral and tinted fill" (`design-code.md#Colour`). "Dark mode is out of scope" (`design-code.md#Direction`).
- "At 360 every page fits without horizontal scroll" (`design-code.md#Layout and screens`); WCAG 1.4.10 threshold 320 CSS px (`accessibility.md#Testing checklist`).
- "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language" (`design-code.md#Accessibility`).
- Tokens only: no raw colour, px or rem; custom properties only in `tokens.css` (`project-rules.md#Base rules`). "Reuse an existing token first; add a new token only when none fits" (C3). Changing an existing token is an engineer decision (C5).
- "Spacing between groups must exceed spacing within groups"; "use a constrained spacing scale, not arbitrary values" (`refactoring-ui.md#2. Spacing and sizing`).
- "Create rhythm through deliberate contrast between tight and generous intervals." "Repetition should support recognition; break it only when content or priority changes." (`visual-layout.md#Apply`)
- "Is every gap, padding and margin a token from the scale … Is space inside a group smaller than space between groups" (`visual-criteria.md#2. Spacing scale`).
- "Fix the cause at the narrowest correct level." "Promote genuinely reusable values to tokens; do not create an abstraction for one local exception." "Verify text, control and focus contrast in every state." (`visual-passes.md#Polish`)
- "Focus: an obvious outline, at least 3:1 against its background; not colour alone; `:focus-visible` for keyboard focus." (`refactoring-ui-patterns.md#Interaction states`)
- "Interactive elements need visible focus: the global `:focus-visible` outline"; "Never `outline: none` without focus replacement" (`checklist.md#Focus States`).
- "Text containers handle long content"; "User-generated content: anticipate short, average, and very long inputs" (`checklist.md#Content Handling`).
- "Don't truncate: body text, important information" (`refactoring-ui-patterns.md#Text wrapping and truncation`).
- 1.4.1 "Color is not the only visual means of conveying information"; 1.4.11 "UI components have 3:1 contrast"; 2.4.7 "Focus indicator is visible"; 2.1.1 "All functionality available via keyboard" (`accessibility-wcag22.md#Level A (minimum)`, `#Level AA (standard)`).
- "A custom ring must reach 3:1 against every background it lands on (1.4.11)." (`accessibility.md#Focus visible (2.4.7)`)
- Manual checks: zoom 200%, reflow at 360 px by assertions and the live check, Windows High Contrast, focus order (`accessibility.md#Testing checklist`).
- "Use paragraph spacing or first-line indentation as the primary paragraph rhythm" (`visual-type.md#Apply`).
- "Spend your boldness in one place … cut any decoration that does not serve the task." (`frontend-design-copy.md#Restraint and self-critique`) The formula group has no fill, edge or rule.
- "Visual structure is information." A rule or border must encode meaning, for example a link cue, not decoration (`frontend-design-principles.md#Design principles`).
- Only desktop is shot (1280x800 and state crops); other widths and locales go to the phone Playwright projects and the live check (`index.md#Visual sources`).
- Web, for Q4: "text decorations are not propagated to … the contents of atomic inline-level descendants such as inline blocks" (https://www.w3.org/TR/css-text-decor-3/). WCAG F73: "Link underlines or some other non-color visual distinction are required" (https://www.w3.org/WAI/WCAG22/Techniques/failures/F73).

### Shot list

From frontend-researcher-1, as given. Desktop 1280x800 on the fixture (en UI, content `lang="en"`) unless stated. Folder: `frontend/screenshots/ui-formula-block/`. Neighbour text with descenders, Ё and Й (E4).

Full screens:
1. The maths, code and table sample (retake of `content-maths-code-table`). Reason: the top-level formula between a paragraph and a code block under the one rule (A1, A6). Plus a "before" crop of the formula and its neighbours from main, because the gap measure changes from ink to box.
2. New "formula places, blocks" sample, `formulaBlocks` in `frontend/e2e/fixtures/content.tsx` (`?lang=en&sample=formulaBlocks`): a heading then a formula, a formula then a code block, a code block then a formula, a formula then a table, a table then a formula, a formula then a thematic break `---` and a formula after it, two adjacent formulas, a quote with the formula first and later, a multi-line block with `- ` and `#` lines, the multi-line block `$$\begin{aligned}` / `a &= b \\` / `- c &= d` / `\end{aligned}$$` (P12), the N6 line `$$\frac{a}{b}$$ gypsy jug`, and an unclosed `$$\frac{a}{b}` line followed by text (the "Fallback text" state). Reason: A4, A6, A7, A12, A14, P4 (code, table, thematic break), P12, N6 and the fallback side by side, checked against the one gap.
3. New "formula places, lists" sample, `formulaLists` in `frontend/e2e/fixtures/content.tsx` (`?lang=en&sample=formulaLists`): tight and loose lists with the formula as the first, middle and last item block, a formula followed by a nested list (F19), a formula after a nested list in the same item (R5-S33), and a nested formula under a loose parent (F18); the last list ends with its formula and a paragraph follows it (P9). Reason: list rhythm under Q1.
4. The lesson page with a theory item selected whose text holds a top-level and a list formula, one formula focused (teacher account). Reason: the only real host, with the sunken box and the ring.

Crops (20rem container, the formula focused unless stated):
5. `1. gypsy jug / 2. $$\frac{a}{b}$$ / 3. Ёлка Йод` (tight). Reason: ring clearance across items. "Before" crop: the existing `content-formula-list-item-focused.png`.
6. vr-8 F19 input. Reason: a formula followed by a nested list.
7. cg-3 F18 input. Reason: no double gap under a loose parent.
8. cg-5 F25: `- $$\frac{a}{b}$$` followed by a fenced block of `gypsy jug` in the same tight item, then `- Ёлка Йод`. Reason: no overlap with the code region.
9. Wide display formula, focused and scrolled (retake of `content-display-formula-focused`). Reason: the overflow state.
10. Block formula error `$$\frac{1}{$$` between `gypsy jug` and `Ёлка Йод`, focused. Reason: the error state of the block.
11. Inline fallback, unfocused: a sentence, a heading, emphasis and a table cell, each holding `$$\frac{a}{b}$$`. Reason: F1-F5 identical to `$...$`. "Before" crop: the existing `content-display-formula-inline-text-focused.png`.
12. vr-8 F20 input with the link focused by Tab. Reason: a kept link with an inline formula and its cue (Q4). "Before" crop: the existing `content-formula-link-dropped-focused.png`.
13. `- $$\frac{a}{b}$$` as the whole theory text on the lesson page (teacher account, the item selected), focused; the crop is the editor pane's sunken `.box` plus 20 px, so its edges are in the frame (visual-reviewer-1 F3). Reason: P2, the `--space-block` that `flow-root` on the root (D8) keeps inside the root at the top and the bottom of the content, seen against the sunken box.
14. The F20 text and `[the $a$ link](https://example.com)`, unfocused (`content-formula-link.png`, visual-reviewer-1 F4). Reason: the rest look of a link whose label holds a formula (D9), for `$$...$$` and `$...$`, with no ring over the cue.

Remove `content-display-formula-inline-text-focused.png` and `content-formula-link-dropped-focused.png` from the final set: they show behaviour that no longer exists.
