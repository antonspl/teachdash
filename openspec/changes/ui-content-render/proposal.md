# Shared renderer for Markdown and KaTeX

## Clarifications

Unattended run: the engineer delegated every open question to the main agent, which decided each one after the researchers gave their options. Sources: `.agents/reports/ui-content-render/clarify.md` and `.agents/reports/ui-content-render/engineer-answers.md`.

### Engineer's decisions (issue #114 and the start brief)

1. The issue body is in scope: one shared frontend renderer for teacher-written text, Markdown with raw HTML off plus `$...$` KaTeX math bundled with the application (never a CDN), `trust: false` and a `maxExpand` limit; the content language (`lang`, from closed #172) on rendered content; new strings in `en` and `ru`. The capability is `web-content-items`, requirements R4-R6 (R1-R3 belong to #118, R7 and later to #119 and #120), plus `web-client` R8 modified; at most 4 requirements in total.
2. Stop-list questions, answered "1 yes, 2 yes, 3 yes" by the engineer before the run (`engineer-answers.md`): (a) KaTeX and one Markdown parser may be added as dependencies, the parser chosen after a researcher compares options; (b) the content security policy may change only by the narrowest change that works, `style-src-attr 'unsafe-inline'`, with scripts and `<style>` elements untouched and fonts bundled from 'self'; anything wider parks the issue; (c) after Anton merges the #117 PR, the main agent closes #117 by hand with "Done in PR #N" (workflow, not part of this change).
3. No item rendering exists yet; whether a natural host page exists is decided and logged (D1).
4. Standing UI rules: neutral copy tone in `en` and `ru`; the frontend-researcher brief demands the role sources in full, ui-ux-pro-max queries and a "Sources used" list; the final screenshot set covers every state in "UI design"; a reviewer's proposed fix is quoted verbatim.
5. This spec names, in `tasks.md`, every existing test file that needs lines (auto mode denies edits to unnamed existing test files).
6. Follow-up issues may be created and logged.

Security scope the engineer asked for: scenarios for inert raw HTML, `javascript:` and other unsafe link schemes, KaTeX `\href`, `\url` and `\includegraphics` under `trust: false`, and the macro expansion limit (R4-S3 to R4-S7, R5-S6, R5-S7).

### Decisions delegated to the main agent (unattended run)

Each is "decided by the main agent on the engineer's delegation". Options, reason and the way to undo follow each one.

1. D1 Host page. The change ships the renderer component only and no visible page; the first hosts are #119 (editor preview) and #135 (student lesson). Options: (a) component only; (b) render an existing field (no honest candidate: titles are not Markdown); (c) a dev-only preview route (needs a production guard). Reason: (a) is the easiest to undo and matches the specs. Source: researcher on content language and host.
2. D2 Content language. The renderer takes a required `lang` prop (ISO 639-1) and always sets it on its root; callers pass the course's `instructionLanguage` (theory is explanation text). Options: set it only when it differs from the UI language; always; the target language. Reason: always setting it is correct in both cases (a later UI-language switch cannot make it wrong), is simpler to test and hard-codes no language (constitution section 9); a later issue can pick the target language per item without changing the renderer. Undo: change what callers pass.
3. D3 Coverage script. `web-content-items` is added to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh` in this change (one word); it overlaps open #99, which keeps the other six capabilities. Reason: without it CI strict reports the new IDs as MISSING. Undo: remove the word.
4. D4 Parser and versions. STOP-LIST ITEM (new dependency), pre-answered by the engineer (decision 2a). `markdown-it` 15.0.3 and `katex` 0.19.1, pinned exactly, no math plugin package; in-house `$...$` and `$$...$$` rules. Options: markdown-it; marked (no raw-HTML-off option and no link check); micromark (needs a hand-written tokenizer for math); react-markdown (needs remark-math, a third package). Undo: remove the two dependencies. Source: parser research.
5. D5 Markdown scope. markdown-it `default` preset with `html: false`, `linkify: false`, `typographer: false`, `breaks: false` (CommonMark soft breaks, a line break inside a paragraph is a space), GFM tables on, strikethrough off, a low `maxNesting`. Images `![alt](url)` render as plain alt text (no `img`; an empty alt renders nothing). Reason: the issue scope; linkify and typographer are the paths of the published markdown-it denial-of-service advisories; media are separate item types and constitution section 10 and the policy forbid external images. Undo: flip the options.
6. D6 Links. Only `http` and `https`; anything else (`javascript:`, `vbscript:`, `data:`, `file:`, `blob:`, protocol-relative, relative, `mailto:`) is dropped and its label shows as plain text. Links open in a new tab with `rel="noopener noreferrer"` and a visually hidden "(opens in a new tab)" after the label; accent colour, always underlined, `:visited` the same colour, the global focus ring. Reason: a student keeps the lesson open next to a call; the same scheme rule as the `item-link` spec. Undo: drop `target`.
7. D7 Display math. `$$...$$` is rendered as a display formula (own block, centred, in a scroll region) as well as inline `$...$`, because `items` R5-S1 stores `$$E = mc^2$$`; the issue names only `$...$`. Delimiters follow the pandoc rule (opening `$` not followed by a space or `$`, closing `$` not preceded by a space or a backslash and not followed by a digit, inline formula in one line, `\$` literal, code stays code).
8. D8 KaTeX options. `trust: false`, `throwOnError: true` with a per-formula catch that renders our own error node (visually hidden prefix "Formula error:" plus the TeX source as text, `--color-danger-text`, wavy underline, no `title`), `maxExpand: 100`, `maxSize: 10`, `strict: 'ignore'` (no console warnings), `output: 'htmlAndMathml'`. Untrusted commands (`\href`, `\url`, `\includegraphics`, `\html*`) never make a link, image or attribute. No error list is returned to the editor; that is left to #119. Reason: KaTeX's own error output is colour-only, English-only and half-rendered for unknown commands.
9. D9 Code font. AVOIDS A STOP-LIST ITEM (a new design token). No new token: inline code and code blocks use `--font-body` with the sunken fill and a divider edge, code blocks `white-space: pre` in a scroll region; the formula error node also uses `--font-body`. Options: (a) new tokens `--font-code` and `--text-code` (departs from `design-code.md#Type`, "never a second typeface"); (b) the body font. Reason: (b) keeps the written design rule, and adding a token later is easier than removing one. A follow-up issue asks for a code font decision.
10. D10 Headings and rhythm. A required `headingLevel` prop (the DOM level of Markdown level 1); Markdown level n becomes `min(6, headingLevel + n - 1)` and a heading is never more than one level deeper than the one before it; levels 1-2 use `--text-large` 600 and levels 3-6 `--text-reading` 600; no heading `id`. Block rhythm uses token margins inside the renderer only (a stated departure from "parents use `gap`"); the column is `--reading-width`, left aligned, `hyphens: auto`, never justified.
11. D11 Scroll regions. Every table, code block and display formula sits in `role="group" tabindex="0"` with an `aria-label` from i18n, `overflow-x: auto` and is always a tab stop (no overflow measuring); inline formulas sit in an inline-block overflow wrapper with no tab stop; table cells reset `overflow-wrap` and get a minimum width. Undo: measure overflow and set `tabindex` only when it scrolls.
12. D12 Formula text and blocks. KaTeX's size and inherited colour are kept; `.katex .textrm` uses `--font-body` so Cyrillic in `\text{}` matches the paragraph (live check). Blockquote: a 2px rule in `--color-tree-guide` (the strong border width token); lists and `hr` as in the visual plan. Empty content renders nothing; there is no loading or error state beyond the formula error.
13. D13 KaTeX CSS and fonts. The KaTeX style sheet is imported from `node_modules` by the `src/ui` component (not copied, so the design-token check is not tripped); Vite `build.assetsInlineLimit` never inlines KaTeX fonts, so all fonts load from 'self' with no `data:` address. Reason: `KaTeX_Size3-Regular.woff2` is 3624 bytes, under Vite's default 4096-byte limit, and would become a `data:` URI that `default-src 'self'` blocks; `font-src data:` would be wider than the engineer allowed.
14. D14 Host and proofs. The shots and the browser policy proof use an e2e fixture (precedent `frontend/e2e/fixtures/mountMenu.ts`) built with the application's Vite settings and served with the production policy header.
15. D15 Content security policy. NO policy change (narrower than the engineer's allowance in decision 2b). The renderer emits math placeholders in the Markdown HTML and fills each with `katex.render` (styles set through the CSSOM), so `infra/Caddyfile` stays as it is. `web-client` R8 is modified only to add R8-S2. Options: (a) no change, `katex.render` into placeholders; (b) `style-src-attr 'unsafe-inline'` with `renderToString` (allowed by the engineer, but it lets any inline style attribute through). Reason: least privilege, proven in Chromium, Firefox and WebKit (26 violations and broken layout with `renderToString` plus `innerHTML`; none with `katex.render`). Undo: add `style-src-attr 'unsafe-inline'` to the `(static)` snippet of `infra/Caddyfile` and switch to `renderToString`.

## Research

Angles agreed by the main agent on the engineer's delegation and their conclusions (details in `.agents/reports/ui-content-render/clarify.md`):

- R1, Markdown parser and math integration. markdown-it 15.0.3: `html: false` by default, bundled types, a link check that rejects `javascript:`, `vbscript:`, `file:` and `data:`, all six published denial-of-service advisories fixed in 15.0.3; marked has no raw-HTML-off option; micromark needs a hand tokenizer; react-markdown needs a third package. Output is an HTML string, so one component uses `dangerouslySetInnerHTML` (the first in the codebase).
- R2 and R2b, KaTeX and the policy (ran KaTeX 0.19.1 and the repository's Vite 8.3.5; Playwright 1.64.1 in Chromium 156, WebKit 27.2, Firefox 157). `renderToString` emits many inline `style` attributes that the current policy blocks; `katex.render` into an element needs no policy change; the smallest font would be inlined as `data:`; the policy is set in `infra/Caddyfile:12`.
- R3, content language, host and capability shape. No page shows teacher-written Markdown yet; `web-content-items` is in `FRONTEND_CAPABILITIES` nowhere; the course has `instructionLanguage` and an optional `targetLanguage`, items have no language.
- F1, frontend-researcher-1: typography and layout of rendered content, `.agents/reports/ui-content-render/frontend-researcher-1.md`. Where its recommendations differ from D5, D8 and D9 above (strikethrough, the error list for the editor, the code font tokens), the decisions here win and the visual plan in `design.md` is adapted.

## Why

Issue #114 gives the platform one safe way to show teacher-written text. Theory items store Markdown with `$...$` and `$$...$$` math (`items` R5), and the editor preview (#119), the student lesson (#135) and later issues must all show it the same way. Rendering it in each place would repeat the first HTML-injection point of the application and its link, formula and overflow rules. One component, with the security rules tested once, is smaller and safer.

## What Changes

- A shared renderer component in `frontend/src/ui/` takes the text, the content language and the heading level, and shows safe HTML: a Markdown subset with raw HTML as literal text, http and https links only, images as alt text, `$...$` and `$$...$$` formulas drawn by KaTeX, our own formula error node, scroll regions for tables, code blocks and display formulas, and the reading typography.
- New strings in `en` and `ru` for the formula error, the three scroll region names and the new-tab hint.
- No visible page: the renderer is shown by an e2e fixture only (D1).
- `web-client` R8 gains the scenario R8-S2 and the policy stays as it is (D15).

## Capabilities

### New Capabilities

- `web-content-items` R4 Markdown rendering, R5 Formulas, R6 Reading layout and overflow.

### Modified Capabilities

- `web-client` R8 Security headers: adds R8-S2, rendered content with formulas works under the unchanged policy (R8's text and R8-S1 are copied unchanged).

## Impact

- Frontend only. New dependencies `markdown-it` 15.0.3 and `katex` 0.19.1, pinned exactly in `frontend/package.json` (with `frontend/package-lock.json`); `frontend/vite.config.ts` gets `build.assetsInlineLimit` (D13); `scripts/check-scenario-coverage.sh` gets `web-content-items` (D3).
- No Caddyfile change, no backend, API, migration or design token change.
- About 296 KB of KaTeX fonts (woff2) and the KaTeX style sheet are served from the application's own domain; constitution section 10 holds.

## Out of scope

- A visible page, the editor preview and the student lesson (#119, #135), and the other items of #118 to #120.
- Marking a target-language fragment with its own `lang` inside one item (Markdown with raw HTML off cannot carry it).
- A code font and any monospace token (follow-up issue).
- An error list for the editor from the formula errors (#119).
- Autolinks of bare URLs, strikethrough, task lists, footnotes and images (media are item types, `item-image`).
- Input length caps and a cap on one formula's length (not decided; see the report of this spec, "Open").
- Changes to the content security policy or the Caddyfile.
