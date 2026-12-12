# Tasks

This is a frontend-only change. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; a scenario that needs both jsdom and a browser has a test in each layer. Tests and code are reviewed together at the code gate. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects (desktop-chromium, phone-chrome, phone-safari) after the last slice. Each slice stays under about 150k tokens of agent context.

Test files. New: `frontend/src/ui/Content.test.tsx`, `frontend/src/ui/contentMarkdown.test.ts`, `frontend/e2e/contentRender.spec.ts`. New non-test fixture files: `frontend/e2e/fixtures/content.tsx` (and its CSS module if needed) and `frontend/e2e/fixtures/mountContent.ts`. Existing files that may get lines (named here at the spec stage, engineer decision 5; no other existing test file is edited without a new decision):

- `frontend/src/i18n/parity.test.ts`: `en` and `ru` key parity; the five new `content.*` keys must pass it (a line only if it lists key groups).
- `frontend/src/i18n/copyRules.test.ts`: neutral tone and quote rules over the bundles; the new keys are checked, and `CYRILLIC_ALLOW` gets a line only if a `ru` string has no Cyrillic (none expected; all five `ru` strings have Cyrillic).
- `frontend/src/i18n/translations.test.tsx`: R2-S1 key coverage; a line only if it enumerates keys or components that must use `t()`.
- `frontend/e2e/skeleton.spec.ts`: R8-S1 and its `expectSecurityHeaders` helper (not exported today); touched only if R8-S2 reuses the helper by exporting it, and the WebKit `<select>` exception of R8-S1 is not loosened. If the helper stays private, `contentRender.spec.ts` reads the headers itself and this file is not edited.
- `frontend/e2e/russianFit.spec.ts`: the Russian fit list of pages and dialogs (web-client R15-S6); touched only if the fixture joins it (R6-S4, R6-S5 in Russian are already proven in `contentRender.spec.ts`, so a line is optional).

Existing non-test files that change: `frontend/package.json`, `frontend/package-lock.json`, `frontend/vite.config.ts`, `frontend/src/i18n/en.json`, `frontend/src/i18n/ru.json`, `scripts/check-scenario-coverage.sh`. `infra/Caddyfile` and `frontend/playwright.config.ts` are not changed.

## 1. Dependencies, build setting and strings

- [ ] 1.1 Add `markdown-it` 15.0.3 and `katex` 0.19.1 to `dependencies` in `frontend/package.json`, pinned exactly (no `^` or `~`), and update `frontend/package-lock.json`. If markdown-it's bundled types are not enough for `tsc --noEmit`, stop and report; no `@types` package is added without a new decision.
- [ ] 1.2 Set `build.assetsInlineLimit` in `frontend/vite.config.ts` so that KaTeX font files are never inlined (a function returning `false` for them and the default for every other file, or `0`; the smaller change that keeps other assets as they are). Proven by R6-S6 (the built CSS holds no `data:` KaTeX font) and R8-S2.
- [ ] 1.3 Add the five `content.*` keys of design.md "Copy" to `frontend/src/i18n/en.json` and `frontend/src/i18n/ru.json` (`content.formulaError`, `content.scroll.table`, `content.scroll.code`, `content.scroll.formula`, `content.opensInNewTab`), in the same position in both files; run `parity.test.ts`, `copyRules.test.ts` and `translations.test.tsx`, and add lines to them only as named above.
- [ ] 1.4 Add `web-content-items` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh` (D3).

## 2. The renderer: Markdown and links

- [ ] 2.1 Tests first, `frontend/src/ui/Content.test.tsx` and `frontend/src/ui/contentMarkdown.test.ts`: R4-S1 to R4-S13 (subset, features left as text, `<script>`, raw elements and handlers as text, links with their hint in `en` and `ru`, every unsafe scheme and the entity, case, whitespace and tab variants, relative and mail links, images as alt text, heading mapping, empty text, `lang`, Russian text, deep nesting).
- [ ] 2.2 Implement `frontend/src/ui/contentMarkdown.ts` (the markdown-it instance with the options of design.md decision 9, the http/https allow-list replacing `validateLink`, the `link_open` and `link_close` rules, the `image` rule, the heading mapping, the block scroll region wrappers) and `frontend/src/ui/Content.tsx` (props `text`, `lang`, `headingLevel`, all required; `lang` on the root; the only `innerHTML` point). Make the tests of 2.1 pass.

## 3. The renderer: formulas

- [ ] 3.1 Tests first: R5-S1 to R5-S10 in the same two files (inline and display formulas, delimiter rules, a line break inside an inline formula, a spy proving `katex.render` and no `renderToString`, `\href` `\url` `\includegraphics` `\html*` with the flag check, the `\def` loops, `\rule` and `\hspace` size, the error node in `en` and `ru` with no `title` and built from text, no console warnings, Cyrillic in `\text{}`).
- [ ] 3.2 Implement the `$...$` and `$$...$$` rules in `frontend/src/ui/contentMarkdown.ts`, the layout effect in `frontend/src/ui/Content.tsx` that fills each placeholder with `katex.render` (options of design.md decision 10) and the error node built with `createElement` and `textContent`.

## 4. Layout and CSS

- [ ] 4.1 Write `frontend/src/ui/Content.module.css`: the reading typography, headings, rhythm, lists, block quote, `hr`, links, inline code and code block (`--font-body`), table, the scroll regions, formula wrappers, `.katex .textrm` with `--font-body`, the error node, the visually hidden hint; tokens only; import `katex/dist/katex.min.css` from `Content.tsx`. Run `npm run lint` (it includes `frontend/scripts/check-design-tokens.mjs`, which must not trip on the KaTeX style sheet).

## 5. Browser tests and the fixture

- [ ] 5.1 Write the fixture `frontend/e2e/fixtures/content.tsx` and `frontend/e2e/fixtures/mountContent.ts` (design.md decision 14): built with the application's `vite.config.ts` and a library entry override, served by Playwright route handling with the policy header read from a real response of the running stack, fonts served from the in-memory build.
- [ ] 5.2 Write `frontend/e2e/contentRender.spec.ts` for web-client R8-S2 (Chromium and WebKit through the projects, Firefox launched in the test), web-content-items R6-S1 to R6-S6, the style part of R4-S5, R5-S11 and R5-S12, including a Russian run of R6-S4 and R6-S5. Run it on `desktop-chromium` first.

## 6. Verification and evidence

- [ ] 6.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`contentRender`, `skeleton`, `russianFit`, `focusRing`) on `desktop-chromium`. Have the test-runner role run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` after the last slice and record the result (Firefox must be installed for R8-S2).
- [ ] 6.2 Capture the shot list of design.md (three full screens and eight crops, items 1 to 11) in `frontend/screenshots/ui-content-render/`, covering every state named in "UI design" (prose, maths, code and table, formula error, dropped and focused link, focused scroll region, narrow 360 px, Russian, empty), and carry out the live-check items; record each state exercised, each not exercised and why.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan.
- Create the follow-up issues of the report (code font decision; a UI-language `lang` for the labels inside content; caps on input and formula length) and log them in the PR.
- Archive the change in the same PR after code approval; sync the deltas (new `web-content-items` R4-R6, modified `web-client` R8) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
