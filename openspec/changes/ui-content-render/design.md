# Design

## Context

Teacher text is Markdown with `$...$` and `$$...$$` math (`items` R5). Nothing renders it yet: lesson, part and course pages show titles only, and titles are not Markdown. #118, #119, #120 and #135 will show it, so the renderer is built once, as a shared component, with its security rules tested once. The frontend has no `dangerouslySetInnerHTML`, no sanitizer and no lint rule against either. The content security policy is set in `infra/Caddyfile:12` (`default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`) and stays as it is (proposal D15).

## Goals / Non-Goals

- Goals: one component `frontend/src/ui/Content.tsx` that renders text safely; Markdown subset, links, images as alt text, formulas with the KaTeX limits, the error node, scroll regions, reading typography, content `lang`; strings in `en` and `ru`; proof in jsdom and in Chromium and WebKit.
- Non-goals: any page that shows items, an editor preview, a code font, a formula error list for the editor, a `lang` for a fragment inside an item, bare-URL autolinks, strikethrough, images, a backend cap on input length (#118).

## Decisions

1. **Dependencies (D4).** `markdown-it` 15.0.3 (MIT, bundled types, about 41 KB gzipped, `html: false` by default, a link check, no `eval`) and `katex` 0.19.1 (MIT, bundled types, no network access). Both pinned exactly in `frontend/package.json`, as every other dependency is. No math plugin: the two math rules are in-house (about 90 lines). Justification (constitution section 7): the renderer needs a parser that has raw HTML off and a link check, and a layout engine for TeX; writing either is a larger and less safe choice. The other candidates are in proposal D4.
2. **Pipeline.** `text` goes through one shared markdown-it instance, built per set of UI labels (the new-tab hint and the three scroll region names come from `t()`), into an HTML string. In that string text is escaped by markdown-it, links and images follow rules 4 and 5 below, and each formula is a placeholder `span` that carries the TeX source as its escaped text content (not an attribute, so no attribute escaping is needed). A `useLayoutEffect` on the component's root `div` (a ref) sets `innerHTML` from the string and then, for each placeholder, reads `textContent`, clears it and calls `katex.render(tex, placeholder, options)`; any error thrown is caught per formula (not only ParseError, D22) and replaced by the error node built with `createElement` and `textContent`. A formula whose `katex.render` throws anything (a ParseError, or a RangeError from stack exhaustion) is replaced the same way. The effect is idempotent (it always rewrites the root), so React StrictMode's double run is harmless. The component renders its root with `lang` and no React children. This is the only `innerHTML` point in the codebase, in one `src/ui/` file, and `katex.renderToString` is never used.
3. **Why `katex.render` and not `renderToString`.** `renderToString` emits many inline `style="..."` attributes (heights, vertical alignment); under the unchanged policy they are blocked (26 violations and broken layout in the experiment). `katex.render` into an element sets the same styles through the CSSOM, which the policy does not restrict, so the policy needs no `style-src-attr` and R8 gets only a scenario (D15). The Markdown string therefore holds no KaTeX markup and no `style` attribute (R5-S5).
4. **Links (D6, D17).** markdown-it's own `validateLink` is replaced by one that accepts every address, so a link, a reference link, an autolink and an image all parse into tokens (with markdown-it's own check a rejected link and image show their whole source, address included; probed on 15.0.3). A core rule after `inline` then walks the inline tokens: a `link_open` whose `href` (already normalised by markdown-it: entities decoded, `javascript:` in any case or entity form is plain `javascript:`) does not parse with the URL parser, without a base, to the `http:` or `https:` protocol, or does not start with `http://` or `https://` (case-insensitive, so `http:foo` is dropped too; D34), is removed together with its `link_close`, which leaves the label tokens as plain text; an `image` token is replaced by one text token that holds only the text of its children (text and code span content, joined), so emphasis and links inside the alt are never kept, whatever the order of the walks (D28). This drops `javascript:`, `vbscript:`, `data:`, `file:`, `blob:`, protocol-relative, relative and `mailto:` addresses and keeps the label. An autolink `<javascript:alert(1)>` has the address as its label, so the address shows as text (nothing links). A destination with a space or tab outside `<...>` is not a link at all: markdown-it leaves its source as literal text, and that case never reaches the rule. A `[r]: javascript:x` definition line is consumed and shows nothing; `[r]` shows its label. The `link_open` rule adds `target="_blank"` and `rel="noopener noreferrer"`, and the `link_close` rule adds the visually hidden "(opens in a new tab)" span after the label with `lang` set to the UI language (D25).
5. **Images (D5).** Rule 4 turns an image into its alt text as escaped text, emphasis marks and links in the alt included as plain words (`![a *b* [l](javascript:x) c](u)` shows "a b l c", no `em`, no `a`); an empty alt renders nothing; no `img` and no request.
6. **Math rules (D7).** Two inline rules before `escape`: `$$...$$` (display) and `$...$` (inline), with the pandoc delimiter rules (a display formula inside a link label gets no `tabindex` and no scroll group of its own, so no interactive element is nested, and the link gets a box that encloses it, D48); both skip a `\$`, and neither runs inside code (code spans and fences are tokenized before). The `$$...$$` rule may span soft line breaks inside one paragraph (D23), so `$$`, the formula and `$$` on three lines with no blank line between them is one display formula; `$...$` stays within one line, and a blank line ends both. A formula whose source is longer than 2000 characters is not made a formula: its delimiters and text stay as text (D22). The closing `$` must not be preceded by a backslash, which also rejects `$a\\$` (an escaped backslash, then the closing `$`); that edge stays text, accepted. Display formulas are `span` placeholders that CSS makes blocks (a `div` inside a `p` would be closed by the HTML parser); their scroll region wrapper is also a `span` with `role="group"`. The inline placeholder is the overflow wrapper (`display: inline-flex; max-inline-size: 100%; overflow-x: auto`; `inline-flex` and not `inline-block`, so the wrapper's baseline stays on the text line) and carries `tabindex="-1"`, because Chrome would otherwise make an overflowing one a tab stop (D39).
7. **Block wrappers and table alignment.** The markdown-it `table` and `fence`/`code_block` rules wrap their output in a `div role="group" tabindex="0" aria-label="..."` scroll region (D11). markdown-it writes `style="text-align:left|right|center"` on `th` and `td` for a column with an alignment marker (probed); the `th_open` and `td_open` rules move that value to a class from the CSS module (`text-align: start`, `end` or `center`) and write no `style` (D16). No other default rule of the preset writes `style` or `id`.
8. **Headings (D10, D21).** The `heading_open` and `heading_close` rules replace the tag by the mapped level `min(6, headingLevel + n - 1)`, then limited to one level deeper than the previous heading of the same text; the first heading is at most `headingLevel`; no `id`. A heading from Markdown level 1-2 gets a CSS module class for `--text-large`, because the tag depends on `headingLevel` (D40). `headingLevel` is typed `1 | 2 | 3 | 4 | 5 | 6`, so an out-of-range value is a compile error and has no runtime case. With level 3, `# One` is `h3`, `## Two` `h4` and `###### Six` `h5`; a text that starts with `###` is `h3`. The renderer never skips a level inside its own text; the step from the host's heading to the first one is the host's to choose with `headingLevel`.
9. **markdown-it options (D5).** `html: false`, `linkify: false`, `typographer: false`, `breaks: false`, `maxNesting: 20`. Past it markdown-it stops the nesting there. For block quotes it drops the rest of that block (probed on 15.0.3: 40 quote markers followed by text give 20 empty nested quotes and the text is lost) and the blocks after a blank line render normally (D20). For lists (a level counts as two, so lists stop at 10 levels) every block after the limit is dropped, to the end of the text (D33), `strikethrough` disabled, `table` enabled. Raw HTML is therefore text and is escaped.
10. **KaTeX options (D8).** `throwOnError: true`, `trust` a function that refuses every command it is asked about by throwing (D18; with plain `trust: false` KaTeX does not throw for `\href`, `\url`, `\includegraphics` or `\html*`: it prints the command name in red and drops the argument, probed on 0.19.1, so our error node would be bypassed; a throwing `trust` makes `katex.render` throw, probed; and KaTeX does not call `trust` at all for such a command whose URL holds an encoded colon such as `&colon;` or `&#58`, probed on 0.19.1, so the renderer also refuses, before calling `katex.render`, any formula whose source contains `\href`, `\url`, `\includegraphics` or a `\html` command, and shows the error node, D43), `maxExpand: 100`, `maxSize: 10`, `strict: 'ignore'`, `output: 'htmlAndMathml'`, `displayMode` per formula, and `macros` a fresh empty object for every formula (a shared object lets `\gdef` in one formula leak into the next; probed, D26). The error node: a `span` (class from the CSS module) with a visually hidden prefix span (`content.formulaError`) and the TeX source as a text node; `--color-danger-text`, `text-decoration: underline wavy`, thickness `--border-width`, `--font-body`; no `title`, no icon, not `role="alert"` (static content).
11. **Fonts and CSS (D13).** The component imports `katex/dist/katex.min.css` from `node_modules`; Vite bundles it and emits the font files. `frontend/vite.config.ts` gets `build.assetsInlineLimit`, set so that KaTeX font files in all three formats the style sheet names (woff2, woff and ttf) are never inlined (a function returning `false` for them and the default for every other file, or `0`; the smaller change that leaves other assets alone is chosen). Otherwise `KaTeX_Size3-Regular.woff2` (3624 bytes, below the default 4096) becomes a `data:` URI that `default-src 'self'` blocks, and `font-src data:` would be wider than the engineer allowed. The rest of the page's CSS is a CSS module, `Content.module.css`, with tokens only.
12. **Component API (D2, D10).** `Content({ text, lang, headingLevel })`: all three required; no default language or level. The root has `lang={lang}`. UI strings come from `useTranslation()`; the markdown instance is rebuilt when the UI language changes.
13. **Proof (D14).** Vitest (jsdom) next to the component proves R4, R5 and the markup parts of R6; layout and the browser policy are proven in Playwright on a fixture (decision below). KaTeX's `katex.render` runs in jsdom, so formula structure and errors are testable there.
14. **Fixture.** `frontend/e2e/fixtures/content.tsx` mounts the component on sample texts; `frontend/e2e/fixtures/mountContent.ts` (precedent `mountMenu.ts`) builds it with Vite using the application's own `vite.config.ts` (`configFile`) as an ordinary build with the fixture script as `build.rollupOptions.input`, not a library entry (D38: Vite inlines every asset in library mode), so `assetsInlineLimit` applies as in production. The page is served by Playwright route handling with the production policy header, which the spec reads from a real response of the running stack (`GET /` on the web container), so a change of the Caddyfile policy changes the fixture too. The built fonts are served by the same handler from the in-memory build output, so a font that would be inlined as `data:` is caught.
15. **Specs.** New `web-content-items` R4-R6; `web-client` R8 MODIFIED: the delta copies the whole requirement with R8-S1 unchanged (the WebKit `<select>` exception is not loosened) and adds R8-S2.
16. **Coverage script (D3).** `web-content-items` is added to `FRONTEND_CAPABILITIES`.
17. **Input limits (D22).** A text longer than 100000 characters (`string.length`) is not parsed: the root shows it as plain text in one paragraph with its line breaks kept, with no Markdown and no formula. A formula source longer than 2000 characters is left as text (decision 6). Exactly 100000 and 2000 are still rendered. The number of formulas is not capped (D30): 100000 characters can hold about 25000 `$x$` formulas, each a `katex.render` call on the main thread, so the work is bounded but large. Accepted because the text is a teacher's own and a cap would need a visible rule the editor (#119) does not yet show; the caps are the renderer's own and the backend (#118) may add its own. Undo: add a count cap.
    The over-cap text is one `p` whose `textContent` equals the input, with the CSS module class `plain` (`white-space: pre-wrap`) and no `br` (D31). Vitest asserts the single `p`, the `textContent` and the class attribute equal to the module's exported name (the test imports the module; jsdom does not load its CSS); Playwright asserts the computed `white-space` and that the lines are kept. R4-S14 is read the same way: Vitest asserts the cells' class attributes against the module's exported names, Playwright the alignment.

## Risks / Trade-offs

- **First HTML-injection point.** One file holds the only `innerHTML`; its inputs are markdown-it output with `html: false` plus our own placeholders. Mitigations: the link allow-list (decision 4), escaped text everywhere, no `style` or `id` from teacher text, KaTeX `trust: false`, the error node built from text nodes, and the scenarios R4-S3 to R4-S8, R5-S6 and R5-S9. A reviewer should read this file first.
- **markdown-it denial of service.** Six published advisories, all fixed in 15.0.3, which is pinned; linkify and typographer (their paths) stay off, nesting is limited (R4-S13) and the text length is capped (R4-S15).
- **KaTeX expansion and size.** `maxExpand` stops runaway macros (R5-S7); `maxSize` clamps rule and space sizes (R5-S8); one formula is at most 2000 characters (R5-S15). A deep brace or `\sqrt` nesting throws a RangeError in KaTeX at about 20000 characters (probed); inside the 2000-character cap the same nesting renders (probed up to 1981 characters), so the catch-all is a safeguard that R5-S13 proves with a forced RangeError.
- **Browsers without `style-src-attr` support** are irrelevant: no inline `style` attribute is used.
- **Mixed language labels.** The new-tab hint carries `lang` of the UI language (D25). The three scroll region names are an `aria-label`, which cannot carry `lang`, so a screen reader may read them with the content voice; accepted (WCAG 3.1.2), labels are short and unchanged.
- **One tab stop per table, code block and display formula**, even when nothing overflows (D11). Accepted; rare per page.
- **KaTeX line height** inside a reading paragraph makes lines with fractions taller; accepted, not overridden.
- **`$` in teacher text.** Currency such as `$5 and $10` stays text by the delimiter rules; an unusual text such as `$5, $x$` may still form a formula. The rules are the pandoc ones; the editor (#119) can preview.
- **A `$$` formula line that starts with block syntax.** The `$$` rule is an inline rule, so a line inside the formula that starts with `- `, `+ `, `#`, `>`, a number and a dot, or a fence is parsed as that block first and the formula is not drawn (D29, R5-S14). Teachers keep such lines off the line start; the editor (#119) may warn. A table row `|x|` inside `$...$` splits the cell (GFM); accepted.
- **Fonts weigh about 1.08 MB in `dist`** (woff2 260 KB, woff 303 KB, ttf 514 KB; the style sheet names all three, so Vite emits all three); a browser fetches one, normally woff2. They are cached with the other hashed assets (web-client R9) and served from the application's own domain.

## Migration Plan

No Flyway migration, no backend change, no deployment step, no `infra/Caddyfile` change. New dependencies: `markdown-it` 15.0.3 and `katex` 0.19.1, with the lock file. `frontend/vite.config.ts` gets `build.assetsInlineLimit`. No new design token. `.github/workflows/ci.yml` is not changed (D19).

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

The hint is rendered in a span with `lang` of the UI language; the three region names are not language-marked (an `aria-label` cannot carry `lang`). The Russian wording is the frontend-researcher's; the glossary in `design-code.md#Copy and languages` is checked at the code gate.

### A11y (focus order, keyboard, aria-*)

- Tab order follows the text; each table, code block and display formula is one tab stop (`role="group"`, `tabindex="0"`, `aria-label` from the keys above); the arrow keys scroll it; inline formulas have no tab stop (`tabindex="-1"`, D39); links are native `a` elements.
- External links carry the hidden hint "(opens in a new tab)" as text after the label, in a span with `lang` of the UI language (the label stays in the content language); dropped links are plain text.
- A display formula inside a link label has no tab stop and no scroll group of its own, so no interactive element is nested in the link; the link's own focus ring surrounds the formula (the link is a box that encloses it) and the link carries a non-colour cue (WCAG 2.4.7, 1.4.1, D48).
- KaTeX's MathML (`output: 'htmlAndMathml'`) is the accessible form; its HTML part is `aria-hidden` by KaTeX itself. The error node reads "Formula error:" and then the source; it is static content, not an alert.
- Headings follow the caller's level; inside the text a heading is never more than one level deeper than the one before it (D21); no `id`.
- The root has `lang` (the content language); hyphenation needs it.
- No motion is added; colours and underlines are not the only cue for the error (wavy underline and the hidden word).

### Components and tokens (reused or new)

- New: `frontend/src/ui/Content.tsx` and `Content.module.css`, `frontend/src/ui/contentMarkdown.ts` (the markdown-it instance and rules).
- Reused: the global focus ring (`base.css`), `--font-body`, `--text-reading`, `--line-height-reading`, `--text-large`, `--text-base`, `--reading-width`, `--underline-offset`, `--space-adjacent`, `--space-inline`, `--space-group`, `--space-block`, `--space-section`, `--color-text`, `--color-accent`, `--color-accent-hover`, `--color-accent-active`, `--color-danger-text`, `--color-divider`, `--color-surface-sunken`, `--color-tree-guide`, `--radius`, `--border-width`, `--border-width-strong`, `--weight-strong`.
- New tokens: none (D9: code uses `--font-body`).
- Stated departures from the design code, inside generated content only: block margins instead of parent `gap` (heading space above larger than below); the formula error is marked by a wavy underline and a hidden word instead of an icon; code and the error node use the body font (D9); `text-wrap: wrap` instead of `pretty` or `balance` on a paragraph or heading whose display formula sits inside strong, emphasis or a link (WebKit drops the negative edge margin otherwise, D46); every other block keeps `pretty` or `balance`, and paragraphs and headings that hold a display formula are `display: flow-root`.

### Visual plan per screen and state

Applies to the renderer (one component, no page). Tokens reused; none new.

- **Prose, desktop (column 40rem max, host centres).** Primary: headings (`--text-large` 600 for Markdown levels 1-2, `--text-reading` 600 for 3-6). Secondary: body (`--text-reading`, regular, `--color-text`, `--line-height-reading`, `text-wrap: pretty` (exception: `wrap` in a paragraph or heading whose display formula sits inside strong, emphasis or a link, D46), `hyphens: auto`, never justified). Tertiary: list markers, quote rule, code edge. Rhythm: paragraph, list, quote, table, code block bottom margin `--space-block`; heading `--space-section` above and `--space-group` below; list items `--space-adjacent` apart; `hr` one `--border-width` `--color-divider` rule with `--space-section` each side; first child margin-top 0 and last child margin-bottom 0. Density: reading density, no card, no shadow; the surface comes from the host.
- **Prose, 360 px.** Same tokens; long words break (`overflow-wrap: anywhere`, `hyphens: auto`); headings wrap with `text-wrap: balance`; nested lists keep the `--space-section` indent at the first level and `--space-block` deeper.
- **Links.** Accent, underline at `--underline-offset`, weight regular; hover `--color-accent-hover` under `@media (hover: hover)`; pressed `--color-accent-active`; `:visited` the same colour; focus the global ring; external links carry the hidden hint; a dropped link is plain body-colour text.
- **Inline code and code block (D9).** `--font-body`, `--color-surface-sunken` fill, `--border-width` `--color-divider` edge, `--radius`, inline padding `--space-adjacent`; the block has `--space-group` padding, `white-space: pre`, `overflow-wrap: normal`, and scrolls in a focusable group with the ring on the group.
- **Table.** `--text-base`, header cells 600, a column with an alignment marker aligns its cells by a class (`start`, `end` or `center`, D16), row dividers `--color-divider`, no vertical lines and no outer box, cells `--space-inline` by `--space-group` padding; `overflow-wrap: normal` and a minimum width of 8ch so words stay whole; wider than the column it scrolls in a focusable group at every width.
- **Formulas.** Colour inherited; KaTeX's own size (1.21em) and line height kept; `.katex .text` uses `--font-body` (D35); the display formula is centred in its own block with `--space-block` above and below in a scroll group (exception: at the edge of a list item its edge toward the neighbouring item gets room for the ring, see Lists, D47; inside a link label it has no group of its own and the link carries the ring and a non-colour cue, D48); the inline overflow wrapper scrolls without a tab stop, with no change of line height.
- **Formula error.** The TeX source in `--font-body`, `--color-danger-text`, wavy underline `--border-width`, hidden prefix; no background, no icon; the paragraph's line height is unchanged.
- **Block quote.** `padding-inline-start: --space-block`, `border-inline-start` `--border-width-strong` `--color-tree-guide`, text colour unchanged; not the accent bar.
- **Lists.** `padding-inline-start: --space-section`; item gap `--space-adjacent`; a display formula that opens or closes a list item gets, on its edge toward the neighbouring item, room for the focus ring (`--focus-offset` plus `--border-width-strong`) instead of the `--space-block` of the Formulas line, so the ring touches no glyph of the neighbouring item, descenders and the marks over Ё and Й included (D47, which supersedes D45); markers muted; ordered numbers tabular.
- **Empty.** Renders nothing; no space reserved. Loading and error: none.
- Not covered by a shot (named): a heading level 5-6 specimen beyond the prose shot, an ordered list with a start number, a nested quote in a list; they are in the live check.

### Live-check items

1. The fixture (or the first real host), en and ru, 360 px (iPhone 13 emulation and a real phone): a table with five columns and Cyrillic cells; columns do not break inside words, the table scrolls inside its group, the focus ring is visible, the page has no horizontal scroll.
2. Same host, 360 px, en: an unbreakable inline fraction wider than the column and a display formula; the page does not scroll sideways, the formula scrolls in its wrapper.
3. Russian content at 1280 and 360: `$...$` followed by a comma or full stop at a line end, and Cyrillic in `\text{}`; no line starts with the punctuation; the `\text{}` words match the body font (Windows and Android, not only macOS).
4. A Russian paragraph at 360 with long words: the result of `hyphens: auto` in Chrome, Safari and Firefox.
5. VoiceOver with Safari and NVDA with Firefox: a formula is read as maths and not twice; a formula error reads "Formula error:" and then the source; a link that opens in a new tab reads the hint, in the UI language when it differs from the content language.
6. Keyboard pass at 1280 with a table, a code block, a display formula and links: Tab reaches each scroll group once, the arrow keys scroll it, Shift+Tab goes back, the focus ring is not clipped, the order follows the visual order; link hover and pressed colours are seen once on desktop (accent, hover step, active step).
7. 200% browser zoom and the text spacing override (WCAG 1.4.12) on prose with tables: no overlap or loss.
8. Windows forced colours: the code fill and edge, the error underline and the link underline still show.
9. Firefox 157 or newer, desktop, the fixture served with the production policy header (the stack's `GET /` headers): the page with an inline and a display formula and an aligned table loads with no policy violation and no console error, the fraction is laid out, and the fonts come from the page's own origin (Firefox is not in CI, D19; R2b measured no violation); a display formula at the start or end of a block quote or list keeps its spacing (`:has()` and `display: flow-root`); a tight list item that is a display formula keeps its marker and spacing (`contain: layout`).
10. Any role on the first host page, an `en` UI with a `ru` course: `lang` on the content root is the course language and the new-tab hint is read in the UI language. (Not reachable until a host exists; carried to #119 and #135.)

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

Desktop 1280x800 unless stated, on the fixture mounted as `mountMenu.ts` does (en UI, content `lang="en"`); folder `frontend/screenshots/ui-content-render/`. No "before" shots (new component). Six full screens (items 1, 2, 3, 10, 11 and 12; items 10 and 12 are 360x800 viewports and item 11 a Russian 1280x800 viewport) and ten crops (items 4 to 9 and 13 to 16); each state in "States per screen" has a shot.

Full screens:
1. Prose sample (prose): three heading specimens (levels 1, 3, 5), paragraphs, bold and italic, nested unordered and ordered lists, a block quote, a thematic break, an external link, a dropped `javascript:` link shown as its label, an image dropped to alt text. Reason: hierarchy, rhythm, link look.
2. Maths and code sample (maths, code and table): inline formulas in a sentence, a display formula, inline code, a code block, a table with a left, a right and a centre aligned column. Reason: formula size beside body text, code, table and alignment look.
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
12. The prose sample at a 360x800 viewport (narrow prose: list indents, thematic break, heading wrap), full screen, `content-prose-360.png`. Reason: the visual plan's "Prose, 360 px" look.
13. Over-cap text (crop): the first lines of a text over 100000 characters (R4-S15: plain text, one paragraph, line breaks kept, no Markdown or formula), `content-over-cap.png`.
14. A display formula with text around it (`Before $$a^2 + b^2 = c^2$$ after`, R5-S2) in a 20rem container, focused so that the ring shows against the text (crop), `content-display-formula-inline-text-focused.png`.
15. A tight numbered list with a formula-only middle item (`1. gypsy jug`, `2. $$\frac{a}{b}$$`, `3. Ёлка Йод`) in a 20rem container, the formula focused (crop), `content-formula-list-item-focused.png`. Reason: shows the D47 room for the ring, with descenders and Cyrillic marks next to it.
16. A link whose label is a display formula (`[$$\frac{a}{b}$$](https://example.com)`) in a 20rem container, the link focused (crop), `content-formula-link-focused.png`. Reason: the ring of the link has area and the link shows a non-colour cue (D48).

Items 10, 11 and 12 are full screens at viewport size and add to the frontend-researcher's list, which left phone and Russian to assertions and the live check, so that every state named in this section has a shot (the engineer's standing rule).

## Test plan

- **Vitest (jsdom), `frontend/src/ui/Content.test.tsx`** (and `frontend/src/ui/contentMarkdown.test.ts` for the pure rules): R4-S1 to R4-S15, R5-S1 to R5-S10 and R5-S13 to R5-S16, the structure part of R5-S1, R5-S2 and R4-S10, the markup part of R4-S5, R4-S14, R4-S15 and R6-S3 (roles, `tabindex`, labels in `en` and `ru`, the hint's `lang`). Titles start `[web-content-items/R4-S1]` and so on; a scenario that also needs the browser has a test in each layer with the same ID prefix. A spy on `console.warn` and `console.error` proves R5-S10; a spy on `katex.renderToString` proves R5-S5; a spy on `katex.render` that throws a `RangeError` proves R5-S13. jsdom has no layout and does not load the CSS module, so nothing about size, position, colour or underline is asserted there (D24).
- **Playwright, `frontend/e2e/contentRender.spec.ts`, all three projects (desktop-chromium, phone-chrome, phone-safari)** on the fixture served with the production policy header: R8-S2 (violations through `securitypolicyviolation` events and console errors, the fraction line height, the policy has no `'unsafe-inline'`), the layout parts of R5-S1 (inline, not a block) and R5-S2 (own block, centred, text before and after in separate blocks), R5-S8 (drawn width at most 10em, page not wider), R4-S10 (the empty root has zero height), the colour and underline part of R4-S5, the alignment and no-violation part of R4-S14, R6-S1, R6-S2, R6-S3 (Tab order and the ring), R6-S4 and R6-S5 (360 px, `scrollWidth`), R6-S6 (font requests and the built CSS), R5-S11 (the font of `\text{}`), R5-S12 (requests all same-origin), R5-S9 (the error node: `wavy` underline, the danger token colour, no ancestor with a `[title]`), the R5-S7 and R5-S15 time bound (a browser test, D44, which includes KaTeX) and R5-S13. The configured projects are Chromium (desktop and Pixel 7) and WebKit (iPhone 14); CI installs Chromium and WebKit only, so R8-S2 is proven in those two engines and Firefox is a recorded manual check (live-check item 9, D19); `playwright.config.ts` and `ci.yml` are not changed. The 360 px tests set the viewport explicitly, whatever the project's device.
- **Not tested in a browser here:** screen-reader output and real-device fonts (live check).
