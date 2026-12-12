# Design

## Context

Teacher text is Markdown with `$...$` and `$$...$$` math (`items` R5). Nothing renders it yet: lesson, part and course pages show titles only, and titles are not Markdown. #118, #119, #120 and #135 will show it, so the renderer is built once, as a shared component, with its security rules tested once. The frontend has no `dangerouslySetInnerHTML`, no sanitizer and no lint rule against either. The content security policy is set in `infra/Caddyfile:12` (`default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`) and stays as it is (proposal D15).

## Goals / Non-Goals

- Goals: one component `frontend/src/ui/Content.tsx` that renders text safely; Markdown subset, links, images as alt text, formulas with the KaTeX limits, the error node, scroll regions, reading typography, content `lang`; strings in `en` and `ru`; proof in jsdom and in three browsers.
- Non-goals: any page that shows items, an editor preview, a code font, a formula error list for the editor, a `lang` for a fragment inside an item, bare-URL autolinks, strikethrough, images, caps on input length.

## Decisions

1. **Dependencies (D4).** `markdown-it` 15.0.3 (MIT, bundled types, about 41 KB gzipped, `html: false` by default, a link check, no `eval`) and `katex` 0.19.1 (MIT, bundled types, no network access). Both pinned exactly in `frontend/package.json`, as every other dependency is. No math plugin: the two math rules are in-house (about 90 lines). Justification (constitution section 7): the renderer needs a parser that has raw HTML off and a link check, and a layout engine for TeX; writing either is a larger and less safe choice. The other candidates are in proposal D4.
2. **Pipeline.** `text` goes through one shared markdown-it instance, built per set of UI labels (the new-tab hint and the three scroll region names come from `t()`), into an HTML string. In that string text is escaped by markdown-it, links and images follow rules 4 and 5 below, and each formula is a placeholder `span` that carries the TeX source as its escaped text content (not an attribute, so no attribute escaping is needed). A `useLayoutEffect` on the component's root `div` (a ref) sets `innerHTML` from the string and then, for each placeholder, reads `textContent`, clears it and calls `katex.render(tex, placeholder, options)`; a thrown error is caught per formula and replaced by the error node built with `createElement` and `textContent`. The effect is idempotent (it always rewrites the root), so React StrictMode's double run is harmless. The component renders its root with `lang` and no React children. This is the only `innerHTML` point in the codebase, in one `src/ui/` file, and `katex.renderToString` is never used.
3. **Why `katex.render` and not `renderToString`.** `renderToString` emits many inline `style="..."` attributes (heights, vertical alignment); under the unchanged policy they are blocked (26 violations and broken layout in the experiment). `katex.render` into an element sets the same styles through the CSSOM, which the policy does not restrict, so the policy needs no `style-src-attr` and R8 gets only a scenario (D15). The Markdown string therefore holds no KaTeX markup and no `style` attribute (R5-S5).
4. **Links (D6).** markdown-it's built-in `validateLink` is replaced by a stricter allow-list: the address is parsed with the URL parser after markdown-it normalises it (entities decoded, control characters and whitespace removed from the scheme); only the `http:` and `https:` protocols pass. This drops `javascript:` in any case or entity form, `vbscript:`, `data:`, `file:`, `blob:`, protocol-relative, relative and `mailto:` addresses. markdown-it then renders a rejected link as its label text (the rule emits no `a`). The `link_open` rule adds `target="_blank"`, `rel="noopener noreferrer"`, and the `link_close` rule adds the visually hidden "(opens in a new tab)" span after the label.
5. **Images (D5).** The `image` rule renders the alt text as escaped text; an empty alt renders nothing; no `img` and no request.
6. **Math rules (D7).** Two inline rules before `escape`: `$$...$$` (display) and `$...$` (inline), with the pandoc delimiter rules; both skip a `\$`, and neither runs inside code (code spans and fences are tokenized before). Display formulas are `span` placeholders that CSS makes blocks (a `div` inside a `p` would be closed by the HTML parser); their scroll region wrapper is also a `span` with `role="group"`. The inline placeholder is the overflow wrapper (`display: inline-block; max-inline-size: 100%; overflow-x: auto`).
7. **Block wrappers.** The markdown-it `table` and `fence`/`code_block` rules wrap their output in a `div role="group" tabindex="0" aria-label="..."` scroll region (D11).
8. **Headings (D10).** The `heading_open` and `heading_close` rules replace the tag by the mapped level `min(6, headingLevel + n - 1)`, limited to one level deeper than the previous heading of the same text; no `id`.
9. **markdown-it options (D5).** `html: false`, `linkify: false`, `typographer: false`, `breaks: false`, `maxNesting` low (set in the options), `strikethrough` disabled, `table` enabled. Raw HTML is therefore text and is escaped.
10. **KaTeX options (D8).** `trust: false`, `throwOnError: true`, `maxExpand: 100`, `maxSize: 10`, `strict: 'ignore'`, `output: 'htmlAndMathml'`, `displayMode` per formula. The error node: a `span` (class from the CSS module) with a visually hidden prefix span (`content.formulaError`) and the TeX source as a text node; `--color-danger-text`, `text-decoration: underline wavy`, thickness `--border-width`, `--font-body`; no `title`, no icon, not `role="alert"` (static content).
11. **Fonts and CSS (D13).** The component imports `katex/dist/katex.min.css` from `node_modules`; Vite bundles it and emits the font files. `frontend/vite.config.ts` gets `build.assetsInlineLimit`, set so that KaTeX font files are never inlined (a function returning `false` for them and the default for every other file, or `0`; the smaller change that leaves other assets alone is chosen). Otherwise `KaTeX_Size3-Regular.woff2` (3624 bytes, below the default 4096) becomes a `data:` URI that `default-src 'self'` blocks, and `font-src data:` would be wider than the engineer allowed. The rest of the page's CSS is a CSS module, `Content.module.css`, with tokens only.
12. **Component API (D2, D10).** `Content({ text, lang, headingLevel })`: all three required; no default language or level. The root has `lang={lang}`. UI strings come from `useTranslation()`; the markdown instance is rebuilt when the UI language changes.
13. **Proof (D14).** Vitest (jsdom) next to the component proves R4, R5 and the markup parts of R6; layout and the browser policy are proven in Playwright on a fixture (decision below). KaTeX's `katex.render` runs in jsdom, so formula structure and errors are testable there.
14. **Fixture.** `frontend/e2e/fixtures/content.tsx` mounts the component on sample texts; `frontend/e2e/fixtures/mountContent.ts` (precedent `mountMenu.ts`) builds it with Vite using the application's own `vite.config.ts` (`configFile`), overriding only the library entry, so `assetsInlineLimit` applies. The page is served by Playwright route handling with the production policy header, which the spec reads from a real response of the running stack (`GET /` on the web container), so a change of the Caddyfile policy changes the fixture too. The built fonts are served by the same handler from the in-memory build output, so a font that would be inlined as `data:` is caught.
15. **Specs.** New `web-content-items` R4-R6; `web-client` R8 MODIFIED: the delta copies the whole requirement with R8-S1 unchanged (the WebKit `<select>` exception is not loosened) and adds R8-S2.
16. **Coverage script (D3).** `web-content-items` is added to `FRONTEND_CAPABILITIES`.

## Risks / Trade-offs

- **First HTML-injection point.** One file holds the only `innerHTML`; its inputs are markdown-it output with `html: false` plus our own placeholders. Mitigations: the link allow-list (decision 4), escaped text everywhere, no `style` or `id` from teacher text, KaTeX `trust: false`, the error node built from text nodes, and the scenarios R4-S3 to R4-S8, R5-S6 and R5-S9. A reviewer should read this file first.
- **markdown-it denial of service.** Six published advisories, all fixed in 15.0.3, which is pinned; linkify and typographer (their paths) stay off, nesting is limited (R4-S13). Input length and one formula's length are not capped (open, see the spec-writer report).
- **KaTeX expansion and size.** `maxExpand` stops runaway macros (R5-S7); `maxSize` clamps rule and space sizes (R5-S8).
- **Browsers without `style-src-attr` support** are irrelevant: no inline `style` attribute is used.
- **Mixed language labels.** The scroll region names and the new-tab hint are in the UI language but sit under a root `lang` of the content language, so a screen reader may read them with the content voice. Accepted for now; marking them with `lang` of the UI language is a follow-up (not decided here).
- **One tab stop per table, code block and display formula**, even when nothing overflows (D11). Accepted; rare per page.
- **KaTeX line height** inside a reading paragraph makes lines with fractions taller; accepted, not overridden.
- **`$` in teacher text.** Currency such as `$5 and $10` stays text by the delimiter rules; an unusual text such as `$5, $x$` may still form a formula. The rules are the pandoc ones; the editor (#119) can preview.
- **Fonts weigh about 296 KB** (woff2), cached with the other hashed assets (web-client R9), served from the application's own domain.

## Migration Plan

No Flyway migration, no backend change, no deployment step, no `infra/Caddyfile` change. New dependencies: `markdown-it` 15.0.3 and `katex` 0.19.1, with the lock file. `frontend/vite.config.ts` gets `build.assetsInlineLimit`. No new design token.

## UI design

### Screens touched

No screen: the renderer is a shared component in `frontend/src/ui/` and no page uses it in this change (D1). It is shown only by the e2e fixture (`frontend/e2e/fixtures/content.tsx`), which the shots and the tests use. The first hosts are #119 and #135.

### Layout (desktop and 360 px)

The component is a column of at most `--reading-width` (40rem), left aligned; the host centres it. It sets no outer margin; its children are separated by token margins inside it. At 360 px the column is the viewport minus the host gutter; long words break, headings wrap, and every wide element scrolls inside its own region.

```text
1280, host centres the 40rem column                     360
+--------------------------------------------+   +------------------------+
|        Heading (large, 600)                |   | Heading                |
|        Paragraph with $\frac{a}{b}$ inline |   | Paragraph, long words  |
|        and a link (accent, underlined).    |   | break; the link keeps  |
|        +------------------------------+    |   | its underline.         |
|        | code block  (scrolls)  [====]|    |   | +--------------------+ |
|        +------------------------------+    |   | | code line ... [==] | |
|        | table (scrolls)              |    |   | +--------------------+ |
|        +------------------------------+    |   | | table col col ...  | |
|              display formula (centred)     |   | +--------------------+ |
+--------------------------------------------+   +------------------------+
```

### States per screen (empty, error, loading, disabled, success)

| State | Behaviour |
| --- | --- |
| Prose | Headings, paragraphs, lists, block quotes, thematic breaks, emphasis, links (including a dropped link as plain text and an external link with its hint). |
| Maths, code and table | Inline and display formulas, inline code, a code block, a table. |
| Formula error | An error node in the paragraph with the TeX source in the danger text colour, wavy underline and the hidden "Formula error:" prefix; the rest of the text is unaffected. |
| Dropped link and focused link | A dropped link is body-colour plain text; a focused link shows the global focus ring. |
| Focused scroll region | A table, a code block or a display formula with the focus ring on the group; scrolled sideways when wider than the column. |
| Narrow, 360 px | The same content in a 360 px viewport: the page does not scroll sideways; wide parts scroll in their regions. |
| Russian | The same content with a Russian UI and `lang="ru"` content: Cyrillic words and table cells stay whole, labels in Russian. |
| Empty | Nothing is rendered and no space is reserved; the host owns any empty-state text and action. |
| Loading, disabled, success | None: the renderer is synchronous and pure. |

### Copy (i18n keys and text)

Neutral, sentence case. New keys in `frontend/src/i18n/en.json` and `frontend/src/i18n/ru.json`:

| Key | en | ru |
| --- | --- | --- |
| `content.formulaError` | Formula error: | Ошибка в формуле: |
| `content.scroll.table` | Table, scrolls sideways | Таблица, прокручивается по горизонтали |
| `content.scroll.code` | Code, scrolls sideways | Код, прокручивается по горизонтали |
| `content.scroll.formula` | Formula, scrolls sideways | Формула, прокручивается по горизонтали |
| `content.opensInNewTab` | (opens in a new tab) | (откроется в новой вкладке) |

The Russian wording is the frontend-researcher's; the glossary in `design-code.md#Copy and languages` is checked at the code gate.

### A11y (focus order, keyboard, aria-*)

- Tab order follows the text; each table, code block and display formula is one tab stop (`role="group"`, `tabindex="0"`, `aria-label` from the keys above); the arrow keys scroll it; inline formulas have no tab stop; links are native `a` elements.
- External links carry the hidden hint "(opens in a new tab)" as text after the label; dropped links are plain text.
- KaTeX's MathML (`output: 'htmlAndMathml'`) is the accessible form; its HTML part is `aria-hidden` by KaTeX itself. The error node reads "Formula error:" and then the source; it is static content, not an alert.
- Headings follow the caller's level and never skip a level; no `id`.
- The root has `lang` (the content language); hyphenation needs it.
- No motion is added; colours and underlines are not the only cue for the error (wavy underline and the hidden word).

### Components and tokens (reused or new)

- New: `frontend/src/ui/Content.tsx` and `Content.module.css`, `frontend/src/ui/contentMarkdown.ts` (the markdown-it instance and rules).
- Reused: the global focus ring (`base.css`), `--font-body`, `--text-reading`, `--line-height-reading`, `--text-large`, `--text-base`, `--reading-width`, `--underline-offset`, `--space-adjacent`, `--space-inline`, `--space-group`, `--space-block`, `--space-section`, `--color-text`, `--color-accent`, `--color-accent-hover`, `--color-accent-active`, `--color-danger-text`, `--color-divider`, `--color-surface-sunken`, `--color-tree-guide`, `--radius`, `--border-width`, `--border-width-strong`, `--weight-strong`.
- New tokens: none (D9: code uses `--font-body`).
- Stated departures from the design code, inside generated content only: block margins instead of parent `gap` (heading space above larger than below); the formula error is marked by a wavy underline and a hidden word instead of an icon; code and the error node use the body font (D9).

### Visual plan per screen and state

Applies to the renderer (one component, no page). Tokens reused; none new.

- **Prose, desktop (column 40rem max, host centres).** Primary: headings (`--text-large` 600 for Markdown levels 1-2, `--text-reading` 600 for 3-6). Secondary: body (`--text-reading`, regular, `--color-text`, `--line-height-reading`, `text-wrap: pretty`, `hyphens: auto`, never justified). Tertiary: list markers, quote rule, code edge. Rhythm: paragraph, list, quote, table, code block bottom margin `--space-block`; heading `--space-section` above and `--space-group` below; list items `--space-adjacent` apart; `hr` one `--border-width` `--color-divider` rule with `--space-section` each side; first child margin-top 0 and last child margin-bottom 0. Density: reading density, no card, no shadow; the surface comes from the host.
- **Prose, 360 px.** Same tokens; long words break (`overflow-wrap: anywhere`, `hyphens: auto`); headings wrap with `text-wrap: balance`; nested lists keep the `--space-section` indent at the first level and `--space-block` deeper.
- **Links.** Accent, underline at `--underline-offset`, weight regular; hover `--color-accent-hover` under `@media (hover: hover)`; pressed `--color-accent-active`; `:visited` the same colour; focus the global ring; external links carry the hidden hint; a dropped link is plain body-colour text.
- **Inline code and code block (D9).** `--font-body`, `--color-surface-sunken` fill, `--border-width` `--color-divider` edge, `--radius`, inline padding `--space-adjacent`; the block has `--space-group` padding, `white-space: pre`, `overflow-wrap: normal`, and scrolls in a focusable group with the ring on the group.
- **Table.** `--text-base`, header cells 600, row dividers `--color-divider`, no vertical lines and no outer box, cells `--space-inline` by `--space-group` padding; `overflow-wrap: normal` and a minimum width of 8ch so words stay whole; wider than the column it scrolls in a focusable group at every width.
- **Formulas.** Colour inherited; KaTeX's own size (1.21em) and line height kept; `.katex .textrm` uses `--font-body`; the display formula is centred in its own block with `--space-block` above and below in a scroll group; the inline overflow wrapper scrolls without a tab stop, with no change of line height.
- **Formula error.** The TeX source in `--font-body`, `--color-danger-text`, wavy underline `--border-width`, hidden prefix; no background, no icon; the paragraph's line height is unchanged.
- **Block quote.** `padding-inline-start: --space-block`, `border-inline-start` `--border-width-strong` `--color-tree-guide`, text colour unchanged; not the accent bar.
- **Lists.** `padding-inline-start: --space-section`; item gap `--space-adjacent`; markers muted; ordered numbers tabular.
- **Empty.** Renders nothing; no space reserved. Loading and error: none.
- Not covered by a shot (named): a heading level 5-6 specimen beyond the prose shot, an ordered list with a start number, a nested quote in a list; they are in the live check.

### Live-check items

1. The fixture (or the first real host), en and ru, 360 px (iPhone 13 emulation and a real phone): a table with five columns and Cyrillic cells; columns do not break inside words, the table scrolls inside its group, the focus ring is visible, the page has no horizontal scroll.
2. Same host, 360 px, en: an unbreakable inline fraction wider than the column and a display formula; the page does not scroll sideways, the formula scrolls in its wrapper.
3. Russian content at 1280 and 360: `$...$` followed by a comma or full stop at a line end, and Cyrillic in `\text{}`; no line starts with the punctuation; the `\text{}` words match the body font (Windows and Android, not only macOS).
4. A Russian paragraph at 360 with long words: the result of `hyphens: auto` in Chrome, Safari and Firefox.
5. VoiceOver with Safari and NVDA with Firefox: a formula is read as maths and not twice; a formula error reads "Formula error:" and then the source; a link that opens in a new tab reads the hint.
6. Keyboard pass at 1280 with a table, a code block, a display formula and links: Tab reaches each scroll group once, the arrow keys scroll it, Shift+Tab goes back, the focus ring is not clipped, the order follows the visual order.
7. 200% browser zoom and the text spacing override (WCAG 1.4.12) on prose with tables: no overlap or loss.
8. Windows forced colours: the code fill and edge, the error underline and the link underline still show.
9. Any role on the first host page, an `en` UI with a `ru` course: `lang` on the content root is the course language. (Not reachable until a host exists; carried to #119 and #135.)

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- Tokens only: no raw colour, px or rem in CSS; one `var(...)` per font; custom properties only in `tokens.css`; a new token only when none fits, named by role (`project-rules.md#Base rules`, C3, C5).
- Fonts: one family, `--font-body` (C4); hierarchy from size, weight, colour, never a second typeface (`design-code.md#Type`). Two weights, 400 and 600 (`design-code.md#Tokens/Type`).
- Reading text: `--text-reading` with `--line-height-reading`; headings inside lesson text `--text-large` 600; never below `--text-small`, student content is never small (`design-code.md#Type`).
- Column: `--reading-width` (40rem), left-aligned, host centres; prose under about 80 characters, 45-75ch (`design-code.md#Components/Lesson and homework (student)`, `visual-type.md#Apply`, `visual-criteria.md` item 3).
- Headings `text-wrap: balance`, paragraphs `text-wrap: pretty` (`design-code.md#Type`, `visual-type.md#Line breaks`).
- Space by role: `--space-adjacent`, `--space-inline`, `--space-group`, `--space-block`, `--space-section`; more space between groups than within (`design-code.md#Space and shape`, `refactoring-ui.md` section 2); parents use `gap`, components no outer margins (this change departs inside generated content only).
- One `--radius`, one `--border-width`; shadow on overlays only; a box is fill plus divider (`design-code.md#Space and shape`).
- Colour: accent for actions, links and place, never status; text and muted text meet 4.5:1 on every surface; accent on surface 8.0:1; danger text on danger background 6.9:1; status never colour alone (`design-code.md#Colour`, `#Direction`).
- The 3px bar is for current place and selected only, never decoration (`design-code.md#Direction`).
- Links: accent; hover one step (`--color-accent-hover`) only under `@media (hover: hover)`; active one more step; `--underline-offset` for the underline (`design-code.md#States`, `#Tokens/Layout`).
- Focus: `:focus-visible`, `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`; `outline: none` never (`design-code.md#States`, `checklist.md#Focus States`).
- Empty: text plus a `src/ui/` action, no image assets (`design-code.md#States`, C14); here the host owns the empty state and the renderer shows nothing.
- Text containers handle long content; do not truncate body text; flex children `min-width: 0` (`checklist.md#Content Handling`, `refactoring-ui-patterns.md#Text wrapping and truncation`).
- Native elements first; no key handlers on `<button>`; a scrollable region is keyboard reachable with `tabindex="0"` (`checklist.md#Accessibility`, `accessibility.md#Operable`, Deque `scrollable-region-focusable`).
- Every page fits 360 px without horizontal scroll; the WCAG threshold is 320 CSS px; data tables may scroll inside a container (`design-code.md#Layout and screens`, `accessibility.md#Testing checklist`, `accessibility-wcag22.md` 1.4.10).
- Content blocks in a lesson carry the course's `lang`; the UI carries the UI language (`design-code.md#Accessibility` last bullet, #172; WCAG 3.1.2).
- Images need `alt` or `alt=""`; no image in the renderer in this change (`checklist.md#Accessibility`, `checklist.md#Images`).
- UI copy through i18n, en and ru, neutral, sentence case, second person, no apologies; Russian: «» quotes, `…`, ё, no «пожалуйста»; labels are not shortened to fit (`design-code.md#Copy and languages`, C1, C10, C11).
- Reduced motion: no motion is added; state changes stay visible (C6). Colour and background transitions only, `--duration-fast` (`design-code.md#Space and shape`).
- No third-party CDN, web font or script: KaTeX fonts and CSS are bundled and served from the application's own domain (constitution section 10, `project-rules.md#Base rules`).
- Pages import no CSS and set no `className`; the renderer is a `src/ui/` component (`project-rules.md#Base rules`).

### Shot list

Desktop 1280x800 unless stated, on the fixture mounted as `mountMenu.ts` does (en UI, content `lang="en"`); folder `frontend/screenshots/ui-content-render/`. No "before" shots (new component). Three full screens and the crops below; each state in "States per screen" has a shot.

Full screens:
1. Prose sample (prose): three heading specimens (levels 1, 3, 5), paragraphs, bold and italic, nested unordered and ordered lists, a block quote, a thematic break, an external link, a dropped `javascript:` link as plain text, an image dropped to alt text. Reason: hierarchy, rhythm, link look.
2. Maths and code sample (maths, code and table): inline formulas in a sentence, a display formula, inline code, a code block, a table. Reason: formula size beside body text, code and table look.
3. The same sample on the `--color-surface-sunken` host surface. Reason: the code edge stays visible on a sunken builder preview.

Crops:
4. Formula error (formula error): a syntax error and an unknown command, both the same node, inside a sentence.
5. Focused link next to a dropped link (dropped link and focused link): the ring on the link, the dropped link as plain text.
6. Table in a 20rem container, focused and scrolled (focused scroll region).
7. Code block in a 20rem container, focused (focused scroll region).
8. Display formula in a 20rem container, focused (focused scroll region).
9. Empty content (empty): the fixture shows a labelled empty slot; reason: the renderer reserves no space and shows nothing.
10. The maths, code and table sample at a 360x800 viewport (narrow, 360 px): no page scroll, the wide parts scrolling in their regions.
11. The maths, code and table sample with the Russian UI and `lang="ru"` Cyrillic content, 1280x800 (Russian): Cyrillic `\text{}` and table cells.

Items 10 and 11 add to the frontend-researcher's list, which left phone and Russian to assertions and the live check, so that every state named in this section has a shot (the engineer's standing rule).

## Test plan

- **Vitest (jsdom), `frontend/src/ui/Content.test.tsx`** (and `frontend/src/ui/contentMarkdown.test.ts` for the pure rules): R4-S1 to R4-S13, R5-S1 to R5-S10, the markup part of R4-S5 and R6-S3 (roles, `tabindex`, labels in `en` and `ru`). Titles start `[web-content-items/R4-S1]` and so on; a scenario that also needs the browser has a test in each layer with the same ID prefix. A spy on `console.warn` and `console.error` proves R5-S10; a spy on `katex.renderToString` proves R5-S5.
- **Playwright, `frontend/e2e/contentRender.spec.ts`, all three projects (desktop-chromium, phone-chrome, phone-safari)** on the fixture served with the production policy header: R8-S2 (violations through `securitypolicyviolation` events and console errors, the fraction line height, the policy has no `'unsafe-inline'`), R6-S1, R6-S2, R6-S3 (Tab order and the ring), R6-S4 and R6-S5 (360 px, `scrollWidth`), R6-S6 (font requests and the built CSS), R5-S11 (the font of `\text{}`), the style part of R4-S5 and R5-S12 (requests all same-origin). The configured projects are Chromium (desktop and Pixel 7) and WebKit (iPhone 14); there is no Firefox project. R8-S2 therefore also launches `firefox` from `@playwright/test` inside its own test (Chromium and WebKit are covered by the projects), which needs the Firefox browser installed (`playwright install firefox`); `playwright.config.ts` is not changed. The 360 px tests set the viewport explicitly, whatever the project's device.
- **Not tested in a browser here:** screen-reader output and real-device fonts (live check).
