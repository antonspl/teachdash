# Design source index

One table from topic or component to the section to read. The always-read rule is stated here; `README.md` and `visual-reviewer.md` repeat only the `visual-reviewer`'s part, and the other role files point here. A heading renamed in a source updates this file in the same change.

## Reference form

`file#Heading` is the text of a `##` or `###` heading in that file. A heading that repeats in `design-code.md` is written with its parent: `design-code.md#Tokens/Colour` is the `###` Colour under `## Tokens`; `design-code.md#Colour` is the top-level `## Colour`. Same for Type and Layout (`#Tokens/Layout` against `#Layout and screens`).

## Always-read rule

The `frontend-implementer`, the `frontend-spec-critic`, the `code-gate-reviewer` and the `visual-reviewer` read:

- always: Tokens (its subsections except the Rename map, which is reference) and States;
- when the change has buttons, icons or tooltips: "Buttons, icons and tooltips";
- per touched component: Components, the rows of the components the change touches; per touched screen: "Layout and screens".

A doubt trigger (see `README.md`) sends a role to any other row.

## design-code.md

| Topic or component | Section |
|---|---|
| Direction, look and feel | `design-code.md#Direction` |
| Tokens (all subsections below except the Rename map, which is reference, read when a change renames tokens) | `design-code.md#Tokens` |
| Colour tokens | `design-code.md#Tokens/Colour` |
| Type tokens | `design-code.md#Tokens/Type` |
| Space tokens (named by role) | `design-code.md#Tokens/Space (named by role)` |
| Shape and motion tokens | `design-code.md#Tokens/Shape and motion` |
| Control and icon tokens | `design-code.md#Tokens/Controls and icons` |
| Layout tokens and containers | `design-code.md#Tokens/Layout` |
| Rename map (reference, read when a change renames tokens; not a rule) | `design-code.md#Tokens/Rename map from today's tokens` |
| Colour use | `design-code.md#Colour` |
| Type use | `design-code.md#Type` |
| Space and shape use | `design-code.md#Space and shape` |
| States: focus, hover, active, disabled, loading, error, empty, selected | `design-code.md#States` |
| Buttons, icons and tooltips (all subsections below) | `design-code.md#Buttons, icons and tooltips` |
| Button roles | `design-code.md#Buttons, icons and tooltips/Button roles` |
| Icons | `design-code.md#Buttons, icons and tooltips/Icons` |
| Tooltips and icon-only buttons | `design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons` |
| Components (all subsections below) | `design-code.md#Components` |
| Fields | `design-code.md#Components/Fields` |
| Badge | `design-code.md#Components/Badge` |
| Banner | `design-code.md#Components/Banner` |
| Dialog | `design-code.md#Components/Dialog` |
| Menu | `design-code.md#Components/Menu` |
| Rail and phone tab bar | `design-code.md#Components/Rail and phone tab bar` |
| Page header | `design-code.md#Components/Page header` |
| Data table | `design-code.md#Components/Data table` |
| Short link list | `design-code.md#Components/Short link list` |
| Tree (lesson tree) | `design-code.md#Components/Tree (lesson tree)` |
| Builder | `design-code.md#Components/Builder` |
| Lesson and homework (student) | `design-code.md#Components/Lesson and homework (student)` |
| Login and set-password | `design-code.md#Components/Login and set-password` |
| Layout and screens | `design-code.md#Layout and screens` |
| Copy and languages | `design-code.md#Copy and languages` |
| Accessibility | `design-code.md#Accessibility` |
| Departures from the project rules | `design-code.md#Departures from the project rules` |
| Deferred | `design-code.md#Deferred` |
| Redesign plan | `design-code.md#Redesign plan` |

## Small files

| Topic | File |
|---|---|
| Project rules (C-numbered rules) | `project-rules.md` |
| Visual criteria (yardstick for self-critique and review) | `visual-criteria.md` |
| Product brief | `product-brief.md` |
| Web interface checklist | `checklist.md` |
| Critique rubric | `critique-rubric.md` |
| Accessibility checks | `accessibility.md` |
| Copy and design principles | `frontend-design-copy.md`, `frontend-design-principles.md` |
| Layout patterns | `refactoring-ui.md`, `refactoring-ui-patterns.md`, `visual-layout.md` |
| Colour and type passes | `visual-colour.md`, `visual-type.md`, `visual-passes.md` |
