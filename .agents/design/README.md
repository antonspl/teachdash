# Design sources

Frontend design guidance. Its readers are the `frontend-researcher`, the `frontend-spec-critic`, the `frontend-implementer`, the `visual-reviewer` and the `code-gate-reviewer` for a PR touching `frontend/src`; each reads this file first. Roles read these files by path; no tool lists them.

## Reading order

Every frontend role reads the core files first: `README.md`, `product-brief.md` and `project-rules.md`, with `index.md`, the section selector (stubs that say "filled by #171" are noted and skipped). `design-code.md` is read by section, not whole: `index.md` states which sections each role always reads and which on need; this file does not restate it. Then, per role:

- `frontend-researcher`: the first researcher of the change reads all sources in full once (`design-code.md`, the visual sources `refactoring-ui.md`, `refactoring-ui-patterns.md`, `critique-rubric.md`, `visual-criteria.md`, `frontend-design-principles.md`, `frontend-design-copy.md`, `visual-colour.md`, `visual-type.md`, `visual-layout.md`, `visual-passes.md`, then `checklist.md`; the accessibility files as its role file says) and writes the "Design rules in play" excerpt of the change's "UI design": quotes with `file#section` references, at most about 60 lines. A later researcher adds to it only for new screens.
- `frontend-spec-critic`, `frontend-implementer` (per slice) and `code-gate-reviewer`: the excerpt, the core files (`README.md`, `product-brief.md`, `project-rules.md`), the `design-code.md` sections the index assigns, and their own criteria files (`visual-criteria.md`, `critique-rubric.md`, `checklist.md`, `accessibility.md` as the role file says). A source is read in full only on a doubt trigger.
- `visual-reviewer`: in full `visual-criteria.md`, `critique-rubric.md`, the `design-code.md` Tokens (except the Rename map) and States sections (plus "Buttons, icons and tooltips" when the change has buttons, icons or tooltips) and the excerpt; `index.md` names the Components and "Layout and screens" sections per touched component or screen; the other visual sources only on a doubt trigger. It may also run read-only `ui-ux-pro-max/scripts/search.py` queries.

Doubt triggers, the only reasons for a later role to read a full source or a section the index does not assign it: a rule needed for the work is not in the excerpt; the excerpt conflicts with a screenshot, the code or the visual plan; a component or screen is not covered by the excerpt; the role's checklist points to a source section. The role gives the trigger in "Sources used".

For a change with `UI design: none` there is no excerpt and roles read the core files and the index. A brief from the main agent cannot narrow the sources. A change that renames a heading in a source updates `index.md` in the same PR.

`ui-ux-pro-max/` is query-only for every role: `search.py` queries or grep, never the data files read whole. The rest of the files are read on demand.

## Precedence

the change's spec > design code > `project-rules.md` > `visual-criteria.md` > vendored sources

The design code is `design-code.md`; #171 records the chosen direction and the token plan there. Where a source says something else, follow the one higher in the line (C0). The sources are adapted copies: their own Title Case, uppercase labels, web fonts, raw values and scores are already removed.

A change which alters a behaviour stated in a `.agents/design/` file updates that file in the same PR. That sentence counts as a requested change: the
edit may be made without asking again (the permission files ask first for edits under `.agents/design/**`).

## Sources

Each vendored file starts with a header line naming its source, path, commit, licence and licence file, and says it was modified by teachdash. To re-sync, fetch the path at a newer commit and adapt it again; nothing syncs automatically.

| File | Source | Path | Commit | Licence | Licence file |
|---|---|---|---|---|---|
| `project-rules.md` | ours | - | - | - | - |
| `visual-criteria.md` | ours | - | - | - | - |
| `product-brief.md` | ours | - | - | - | - |
| `design-code.md` | ours | - | - | - | - |
| `checklist.md` | vercel-labs/web-interface-guidelines | `command.md` | 434b7f9 | MIT | `licenses/vercel-labs-web-interface-guidelines.LICENSE` |
| `accessibility.md` | addyosmani/web-quality-skills | `skills/accessibility/SKILL.md` | afa8da9 | MIT | `licenses/addyosmani-web-quality-skills.LICENSE` |
| `accessibility-wcag22.md` | addyosmani/web-quality-skills | `skills/accessibility/references/WCAG.md` | afa8da9 | MIT | `licenses/addyosmani-web-quality-skills.LICENSE` |
| `accessibility-patterns.md` | addyosmani/web-quality-skills | `skills/accessibility/references/A11Y-PATTERNS.md` | afa8da9 | MIT | `licenses/addyosmani-web-quality-skills.LICENSE` |
| `refactoring-ui.md` | wondelai/skills | `refactoring-ui/SKILL.md` | c526558 | MIT | `licenses/wondelai-skills.LICENSE` |
| `refactoring-ui-patterns.md` | wondelai/skills | `refactoring-ui/references/advanced-patterns.md` | c526558 | MIT | `licenses/wondelai-skills.LICENSE` |
| `frontend-design-copy.md` | anthropics/skills | `skills/frontend-design/SKILL.md` | e4bb5d9 | Apache-2.0 | `licenses/anthropics-skills.LICENSE` |
| `frontend-design-principles.md` | anthropics/skills | `skills/frontend-design/SKILL.md` | e4bb5d9 | Apache-2.0 | `licenses/anthropics-skills.LICENSE` |
| `visual-colour.md` | pbakaus/impeccable | `skill/reference/colorize.md` | b49177d | Apache-2.0 | `licenses/pbakaus-impeccable.LICENSE` |
| `visual-type.md` | pbakaus/impeccable | `skill/reference/typeset.md` | b49177d | Apache-2.0 | `licenses/pbakaus-impeccable.LICENSE` |
| `visual-layout.md` | pbakaus/impeccable | `skill/reference/layout.md` | b49177d | Apache-2.0 | `licenses/pbakaus-impeccable.LICENSE` |
| `visual-passes.md` | pbakaus/impeccable | `skill/reference/polish.md`, `quieter.md`, `bolder.md`, `distill.md` | b49177d | Apache-2.0 | `licenses/pbakaus-impeccable.LICENSE` |
| `product-brief-template.md` | pbakaus/impeccable; anthropics/skills | `skill/reference/init.md`, `shape.md`; `skills/frontend-design/SKILL.md` | b49177d; e4bb5d9 | Apache-2.0 | `licenses/pbakaus-impeccable.LICENSE`; `licenses/anthropics-skills.LICENSE` |
| `critique-rubric.md` | pbakaus/impeccable | `skill/reference/critique-rubric.md` | b49177d | Apache-2.0 | `licenses/pbakaus-impeccable.LICENSE` |
| `ui-ux-pro-max/SKILL.md`, `ui-ux-pro-max/references/*.md` | nextlevelbuilder/ui-ux-pro-max-skill | `.claude/skills/ui-ux-pro-max/SKILL.md`, `references/` | 2de1134 | MIT | `licenses/nextlevelbuilder-ui-ux-pro-max-skill.LICENSE` |
| `ui-ux-pro-max/data/**` (CSV, JSON), `ui-ux-pro-max/scripts/**` (`.py`) | nextlevelbuilder/ui-ux-pro-max-skill | `.claude/skills/ui-ux-pro-max/data/`, `scripts/` | 2de1134 | MIT | `licenses/nextlevelbuilder-ui-ux-pro-max-skill.LICENSE` |

These CSV, JSON and `.py` files carry no header line; they are byte-identical to upstream except that five tests and their fixtures and the tests that ran `search.py` with a removed option are dropped, and that `scripts/search.py` has its file-writing command-line options removed and `allow_abbrev=False` set (the library and `preview.py` are unchanged and not reachable through the allowed command), as `ui-ux-pro-max/NOTICE-teachdash.md` states.

`checklist.md` also carries three points from pbakaus/impeccable `skill/reference/audit.md` @b49177d, in our own words. The files in `licenses/` are verbatim upstream licences; anthropics/skills has no root licence, so its file is `skills/frontend-design/LICENSE.txt` @e4bb5d9.

## NOTICE

pbakaus/impeccable has a `NOTICE.md`. Its notices are about iOS and Android references, fonts and consent rules, none of which is in `critique-rubric.md`, `visual-colour.md`, `visual-type.md`, `visual-layout.md`, `visual-passes.md`, `product-brief-template.md` or the checklist points. Apache-2.0 §4(d) excludes notices that do not pertain to any part of the derivative work, so no copy is included.
