# web-content-items Specification

## Purpose

Teacher-written content items in the web client: the shared content renderer that turns a
teacher's Markdown text with `$...$` formulas into safe HTML, and the reading layout of that
content, in English and Russian, on desktop and phones.

## Requirements

### Requirement: R4 Markdown rendering

The shared content renderer SHALL turn a teacher's Markdown text into safe HTML: a fixed CommonMark and table subset, raw HTML shown as literal text, links only for `http` and `https` (others shown as their label) that open in a new tab and say so (a link whose label holds a display formula is shown as its label, and a link inside a kept link is shown as its label, so only the outer link stays a link), images shown as alt text, headings placed from a level given by the caller, the content language on its root, text over a size cap shown as plain text, and nothing for empty text.

#### Scenario: web-content-items/R4-S1 The Markdown subset is rendered as elements
- **GIVEN** the renderer with the language `en`
- **WHEN** it renders text with a paragraph holding `**bold**`, `*italic*` and `` `code` ``, a bulleted list with a nested list, a numbered list, a block quote, a thematic break, a code block and a table with a header row and two body rows
- **THEN** the root holds `strong`, `em`, inline `code`, two lists with one nested, a `blockquote`, an `hr`, a `pre` with `code`, and a `table` with its `thead` and `tbody` rows and cells
- **AND** a line break inside a paragraph is a space, not a `br`

#### Scenario: web-content-items/R4-S2 Features outside the subset stay as text
- **GIVEN** the renderer
- **WHEN** it renders the text `~~old~~ and see https://example.com/page and "quoted" -- dash (c)`
- **THEN** the text shows exactly as written: no `del` or `s` element, no link for the bare address, and the quotes, dashes and `(c)` are not replaced by typographic characters

#### Scenario: web-content-items/R4-S3 A script tag in the text is shown as text and does not run
- **GIVEN** the renderer, and a `window.__injected` flag that is not set
- **WHEN** it renders the text `<script>window.__injected = true</script>` on its own line and inside a paragraph
- **THEN** the characters `<script>window.__injected = true</script>` are visible as text
- **AND** the root contains no `script` element, and `window.__injected` is still not set

#### Scenario: web-content-items/R4-S4 Raw HTML elements and event handlers are shown as text
- **GIVEN** the renderer
- **WHEN** it renders the text `<img src=x onerror="window.__injected = true">`, `<b>bold</b>`, `<a href="https://example.com" onclick="x()">x</a>`, `<iframe src="https://example.com"></iframe>` and `<style>body{display:none}</style>`
- **THEN** each of them is visible as literal text
- **AND** the root contains no `img`, `b`, `iframe`, `style` or `a` element created from that text, no element has an `onerror` or `onclick` attribute, and `window.__injected` is not set

#### Scenario: web-content-items/R4-S5 An http or https link opens in a new tab and says so
- **GIVEN** the renderer with the UI language `en`, and in a second run `ru`
- **WHEN** it renders `[the page](https://example.com/a?b=1)` and `[plain](http://example.com)`
- **THEN** each is one `a` element whose `href` is the given address, with `target="_blank"` and `rel="noopener noreferrer"`
- **AND** each link's accessible name is its label followed by "(opens in a new tab)" in `en` and "(откроется в новой вкладке)" in `ru`, the added words are not visible, and they sit in a span with `lang` set to the UI language, whatever the content language
- **AND** the link text is accent coloured and underlined at rest, and a visited link has the same colour

#### Scenario: web-content-items/R4-S6 A link with an unsafe scheme is dropped to its label
- **GIVEN** the renderer
- **WHEN** it renders links to `javascript:window.__injected=true`, `JaVaScRiPt:window.__injected=true`, `java&#115;cript:window.__injected=true`, `< javascript:window.__injected=true>` (a leading space inside angle brackets), `<java<TAB>script:window.__injected=true>` (a tab inside angle brackets), `vbscript:msgbox(1)`, `data:text/html,<b>x</b>`, `file:///etc/passwd`, `blob:https://example.com/x` and `//example.com/x`, each with a label, and a reference link `[r]` with the definition `[r]: javascript:window.__injected=true`
- **THEN** each label is shown as plain text with no `a` element and no `href`
- **AND** the address is not shown, the definition line shows nothing, and `window.__injected` is not set after the root is attached and its labels are activated
- **AND** the autolink `<javascript:window.__injected=true>` shows its address as plain text with no `a` element, and a destination with a tab and no angle brackets (`[x](java<TAB>script:window.__injected=true)`) is not a link and shows its source as literal text

#### Scenario: web-content-items/R4-S7 Relative and mail links are dropped to their label
- **GIVEN** the renderer
- **WHEN** it renders `[a](/teacher/courses)`, `[b](page.html)`, `[c](#top)` and `[d](mailto:someone@example.com)`
- **THEN** the labels "a", "b", "c" and "d" are shown as plain text with no `a` element and no address

#### Scenario: web-content-items/R4-S8 An image is shown as its alt text
- **GIVEN** the renderer
- **WHEN** it renders `![a cat on a mat](https://example.com/cat.png)`, `![](https://example.com/empty.png)`, `![x](data:image/png;base64,AAAA)`, `![a *b* [l](javascript:x) c](https://example.com/u.png)`, `![Tom &amp; Jerry](https://example.com/t.png)` and `![costs \$5](https://example.com/c.png)`
- **THEN** the root shows "a cat on a mat", "x", "a b l c", "Tom & Jerry" and "costs $5" as plain text (not `![x](...)` and not the address) and shows nothing for the empty alt text
- **AND** the root contains no `img`, `em` or `a` element and makes no request for any of the six addresses

#### Scenario: web-content-items/R4-S9 Heading levels follow the level given by the caller
- **GIVEN** the renderer with a heading level of 3
- **WHEN** it renders the text `# One`, `## Two` and `###### Six`, and in a second run the text `### Three` and `# Four`, and in a third run with a heading level of 5 the text `# One`, `## Two` and `### Three`
- **THEN** in the first run "One" is an `h3`, "Two" is an `h4` and "Six" is an `h5` (level 6 would be `h8`, capped at `h6`, and then limited to one level deeper than "Two")
- **AND** in the second run "Three" is an `h3`, because the first heading is at most the given level, and "Four" is an `h3`
- **AND** in the third run "One" is an `h5`, "Two" is an `h6` and "Three" is an `h6`
- **AND** no heading is more than one level deeper than the heading before it in the same text, none is deeper than `h6`, and no heading has an `id` attribute

#### Scenario: web-content-items/R4-S10 Empty text renders nothing
- **GIVEN** the renderer
- **WHEN** it renders the empty text, a text of spaces and line breaks, and a text that gives no output
- **THEN** the root has no child node and no placeholder text, and in a browser it has a height of zero

#### Scenario: web-content-items/R4-S11 The root carries the content language
- **GIVEN** the UI language `en` and the renderer given the content language `ru`, and in a second run the UI language `ru` and the content language `ru`
- **WHEN** the renderer shows any text
- **THEN** the root has `lang="ru"` in both runs, and the same text rendered with the content language `en` has `lang="en"`
- **AND** the content language is a required input: the renderer has no default and does not read it from the UI language

#### Scenario: web-content-items/R4-S12 Russian text is rendered the same way
- **GIVEN** the renderer with the content language `ru`
- **WHEN** it renders `## Времена глагола`, a paragraph with **жирный** и *курсив*, a list, a table with Cyrillic cells and a link `[справка](https://example.com)`
- **THEN** the root shows the elements of R4-S1 with the Cyrillic text intact
- **AND** the link carries the Russian hint "(откроется в новой вкладке)" in a span with `lang="ru"` when the UI language is `ru`, and the English hint in a span with `lang="en"` when the UI language is `en`

#### Scenario: web-content-items/R4-S13 Deeply nested text does not hang or crash
- **GIVEN** the renderer, whose Markdown parser allows 20 levels of nesting
- **WHEN** it renders the text `first`, a blank line, 500 nested block quote markers (`> > > ...`) followed by `tail text`, a blank line and `last`, and the same with 500 nested list levels in place of the quotes
- **THEN** it returns without throwing and within one second
- **AND** for the quotes the nesting stops at 20 nested block quotes (the innermost empty), the text that followed the markers is dropped, and "first" and "last" render as paragraphs
- **AND** for the lists the nesting stops within the bounds (at most 10 nested lists; a list level counts as two), "first" renders as a paragraph, and everything after the limit is dropped, "last" included

#### Scenario: web-content-items/R4-S14 Table alignment markers become classes, not styles
- **GIVEN** the renderer, under the Content Security Policy of the running stack in a browser
- **WHEN** it renders a table whose delimiter row is `|:--|--:|:-:|--|`
- **THEN** the Markdown HTML holds no `style` attribute, and the cells of the first, second and third column carry an alignment class (start, end and centre) and the fourth none
- **AND** in a browser the cells are aligned to the start, the end and the centre, and the browser reports no Content Security Policy violation and no console error

#### Scenario: web-content-items/R4-S15 Text over the size cap is shown as plain text
- **GIVEN** the renderer
- **WHEN** it renders a text of exactly 100000 characters that begins `**bold** $x$` and a text of 100001 characters that begins the same
- **THEN** the first is rendered as Markdown, with a `strong` element and a formula
- **AND** the second is shown as one `p` whose `textContent` equals the input, carrying the plain-text class (`white-space: pre-wrap`) and no `br`, with no `strong`, no formula and no link, and it returns without throwing and within one second
- **AND** in a browser the lines of that text are kept (computed `white-space` is `pre-wrap`)

#### Scenario: web-content-items/R4-S16 A link whose label holds a display formula is shown as its label
- **GIVEN** the renderer
- **WHEN** it renders `Before.`, a blank line, `[$$\frac{a}{b}$$](https://example.com)`, a blank line and `After.`, and also `See [the proof $$a$$ here](https://example.com).`
- **THEN** no `a` element is created and the label text shows as plain text
- **AND** each display formula sits in its own scroll region (`role="group"`, `tabindex="0"`, labelled) as R6 requires

#### Scenario: web-content-items/R4-S17 A link inside a kept link is shown as its label
- **GIVEN** the renderer
- **WHEN** it renders `[see <https://b.com> here](https://a.com)`
- **THEN** there is exactly one `a` element, its `href` is `https://a.com`, and no `a` element sits inside another
- **AND** the whole label "see https://b.com here" and the "(opens in a new tab)" hint are inside that one link (the inner address shows as plain text)

### Requirement: R5 Formulas

The shared content renderer SHALL render `$...$` inline and `$$...$$` display formulas with KaTeX bundled in the application, under fixed delimiter rules and a length cap, with `trust` off, an expansion limit, a size limit and no console warnings, drawn element by element and never set as an HTML string. A formula that cannot be rendered SHALL show its TeX source in an error node that names the error in the UI language, and the rest of the text SHALL still render.

#### Scenario: web-content-items/R5-S1 An inline formula is rendered inside a sentence
- **GIVEN** the renderer
- **WHEN** it renders `The root is $x = \frac{-b}{2a}$ here.`
- **THEN** the paragraph holds the text "The root is ", one KaTeX formula element with the fraction drawn, and the text " here."
- **AND** the formula is inline, not a block (in a browser it sits on the same line as the text around it, and the paragraph stays one line where it fits), and the TeX source is not shown as text

#### Scenario: web-content-items/R5-S2 A display formula is its own block
- **GIVEN** the renderer
- **WHEN** it renders the paragraph `$$E = mc^2$$`, and the text `Before $$a^2 + b^2 = c^2$$ after`
- **THEN** each display formula is a KaTeX display element in its own block, centred (in a browser its centre is the centre of the column), with the text before and after it in separate blocks
- **AND** the formula is not shown as text with dollar signs

#### Scenario: web-content-items/R5-S3 Dollar signs that are not formulas stay text
- **GIVEN** the renderer
- **WHEN** it renders `It costs $5 and $10 today.`, `Pay \$5 or \$10.`, `$ x $`, `$a\\$` (the closing dollar sign follows an escaped backslash), a code span `` `$x$` `` and a code block holding `$x$`
- **THEN** the first text shows exactly as written, the second shows "Pay $5 or $10." with no formula, and `$ x $` shows as written, and `$a\\$` shows `$a\$` (markdown-it turns the escaped backslash into one backslash) with no formula
- **AND** the code span and the code block show `$x$` as code and no KaTeX element is created for any of them

#### Scenario: web-content-items/R5-S4 An inline formula does not cross a line break
- **GIVEN** the renderer
- **WHEN** it renders the text of two lines `a $x +` and `y$ b` in one paragraph
- **THEN** the paragraph shows "a $x + y$ b" as text with no formula

#### Scenario: web-content-items/R5-S5 Formulas are drawn without HTML strings
- **GIVEN** the renderer, and a spy on `katex.renderToString`
- **WHEN** it renders text with an inline and a display formula
- **THEN** the formulas are drawn by `katex.render` into placeholder elements that the Markdown output carries with the TeX source as text, and `katex.renderToString` is not called
- **AND** the Markdown HTML string given to the page, with a table that has alignment markers, holds no KaTeX markup and no `style` attribute; this is a statement about that string only

#### Scenario: web-content-items/R5-S6 Untrusted commands create no link, image or attribute
- **GIVEN** the renderer, and a `window.__injected` flag that is not set
- **WHEN** it renders `$\href{javascript:window.__injected=true}{click}$`, `$\url{https://example.com}$`, `$\includegraphics{https://example.com/x.png}$`, `$\htmlClass{x}{a}$`, `$\htmlId{x}{a}$`, `$\htmlStyle{color:red}{a}$` and `$\htmlData{k=v}{a}$`
- **THEN** each formula shows the error node of R5-S9 with its TeX source as text, the argument is not dropped silently, and the root contains no `a` element, no `img` element, no `href`, no element with `class="x"`, none with `id="x"`, none with a `data-k` attribute and none whose `style` holds `color:red`
- **AND** `window.__injected` is not set after each formula is activated

#### Scenario: web-content-items/R5-S7 A self-recursive macro stops at the expansion limit
- **GIVEN** the renderer
- **WHEN** it renders `$\def\a{\a\a}\a$` and `$\def\a{\a}\a$`
- **THEN** each formula returns within one second with the error node of R5-S9 holding the TeX source, and the text after it renders normally
- **AND** the page does not hang, and no expansion beyond 100 is made

#### Scenario: web-content-items/R5-S8 A huge size is limited
- **GIVEN** the renderer
- **WHEN** it renders `$\rule{1000em}{1em}$` and `$\hspace{1000em}x$`
- **THEN** the drawn width of the rule and the drawn width of the space, each measured in a browser, is at most 10em of the formula's font size
- **AND** the formula does not widen the page

#### Scenario: web-content-items/R5-S9 A broken formula shows its source in an error node
- **GIVEN** the renderer with the UI language `en`, and in a second run `ru`
- **WHEN** it renders `Before $\frac{1}{$ and $\fraq{1}{2}$ after.`
- **THEN** each broken formula is an error node holding the TeX source as text (`\frac{1}{` and `\fraq{1}{2}`), with a visually hidden prefix "Formula error:" in `en` and "Ошибка в формуле:" in `ru`
- **AND** the error node has no `title` attribute, is shown with a wavy underline and the danger text colour, and the text "Before", "and" and "after." around it renders normally
- **AND** the renderer throws nothing, whatever error the formula raises, the error node is built with text nodes and not with HTML, and a source such as `$<img src=x onerror=1>$` is a formula that shows as text with no `img` element

#### Scenario: web-content-items/R5-S10 KaTeX logs no console warnings
- **GIVEN** the renderer and a spy on `console.warn` and `console.error`
- **WHEN** it renders `$\text{скорость}$`, `$é$`, `$\htmlClass{x}{a}$` and `$x_a_b$`
- **THEN** no call is made to `console.warn` and none to `console.error`, and the refused `\htmlClass` formula shows its error node without a console message

#### Scenario: web-content-items/R5-S11 Cyrillic text inside a formula is rendered
- **GIVEN** the renderer with the content language `ru`
- **WHEN** it renders `$v = \frac{\text{путь}}{\text{время}}$`
- **THEN** the formula shows the words "путь" and "время" as text inside the fraction, and no error node
- **AND** the words inside `\text{}` use the body font of the page, not a serif fallback

#### Scenario: web-content-items/R5-S12 KaTeX comes from the application's own files
- **GIVEN** the application build output and a page that shows a formula
- **WHEN** the build is inspected and the page loads
- **THEN** the build holds the KaTeX code, style sheet and fonts, and every request the page makes for them goes to the application's own domain
- **AND** no request goes to another host

#### Scenario: web-content-items/R5-S13 An error that is not a parse error is caught per formula
- **GIVEN** the renderer, with `katex.render` made to throw a `RangeError` ("Maximum call stack size exceeded") for the formula `$x^{x^{x}}$` only
- **WHEN** it renders `Before $x^{x^{x}}$ and $y$ after`
- **THEN** the first formula is the error node of R5-S9 holding its TeX source, the formula `$y$` is drawn, and "Before", "and" and "after" render normally
- **AND** the renderer throws nothing, and a formula of 990 nested brace pairs (a source under the cap of R5-S15) renders without throwing and within one second, as a drawn formula or as the error node

#### Scenario: web-content-items/R5-S14 A display formula may span lines inside one paragraph
- **GIVEN** the renderer
- **WHEN** it renders the three lines `$$`, `E = mc^2` and `$$` with no blank line between them, and the text `before` and `after` on the lines above and below them
- **THEN** one display formula is drawn from `E = mc^2`, and the dollar signs are not shown as text
- **AND** an inline `$...$` formula still does not cross a line break (R5-S4), and `$$` followed by a blank line before the closing `$$` is not a formula
- **AND** a formula line that starts with block syntax (`- a`, `+ b`) is parsed as that block, the formula is not drawn and the dollar signs show as text; this limit is stated, not a defect (D29)

#### Scenario: web-content-items/R5-S15 A formula over the length cap stays text
- **GIVEN** the renderer
- **WHEN** it renders an inline formula whose TeX source is exactly 2000 characters, one of 2001 characters, and a display formula of each length, each in a sentence
- **THEN** the formulas of 2000 characters are drawn, and the 2001-character sources show as text with their dollar signs
- **AND** the text around them renders normally, and each text returns without throwing and within one second

#### Scenario: web-content-items/R5-S16 A macro defined in one formula does not reach another
- **GIVEN** the renderer
- **WHEN** it renders `$\gdef\q{1}$` and then `$\q$` in the same text, and `$\q$` alone in a second render
- **THEN** the first formula is drawn, and each `$\q$` shows the error node of R5-S9 with its TeX source (the control sequence is undefined)

### Requirement: R6 Reading layout and overflow

The shared content renderer SHALL lay out its text for reading from the design tokens. Every table, code block and display formula SHALL sit in a keyboard-reachable scroll region named in the UI language. At 360 px wide the page SHALL not scroll sideways, whatever is wide; the wide part scrolls in its region, table cells keep their words, and KaTeX fonts load only from the application's own domain.

#### Scenario: web-content-items/R6-S1 Prose uses the reading typography
- **GIVEN** the renderer shown in a page of 1280 px, with a heading `# Title`, a paragraph, a list, a block quote and a link
- **WHEN** the page is measured
- **THEN** paragraph text has the reading text size and reading line height of the design tokens, and the root is at most the reading width wide
- **AND** text is left aligned, not justified, a heading of level 1 or 2 has the large text size and weight 600, a heading of level 3 to 6 has the reading size and weight 600, and the link is underlined
- **AND** the block quote has a rule on its start side in the tree guide colour and no accent bar

#### Scenario: web-content-items/R6-S2 Code uses the body font
- **GIVEN** the renderer
- **WHEN** it renders inline code and a code block
- **THEN** both use the body font of the page, with the sunken surface fill, a divider edge and the page radius
- **AND** the code block keeps its line breaks and spaces and does not wrap

#### Scenario: web-content-items/R6-S3 Tables, code blocks and display formulas are keyboard-reachable scroll regions
- **GIVEN** the renderer with the UI language `en`, and in a second run `ru`
- **WHEN** it renders a table, a code block and a display formula, and a user presses Tab through the content
- **THEN** each of the three sits in an element with `role="group"`, `tabindex="0"`, `overflow-x: auto` and an accessible name: "Table, scrolls sideways", "Code, scrolls sideways" and "Formula, scrolls sideways" in `en`, and "Таблица, прокручивается по горизонтали", "Код, прокручивается по горизонтали" and "Формула, прокручивается по горизонтали" in `ru`
- **AND** Tab reaches each region once, in the order of the text, and shows the focus ring on the region; the arrow keys scroll it
- **AND** an inline formula has no tab stop

#### Scenario: web-content-items/R6-S4 A wide table, code line and formula do not scroll the page at 360 px
- **GIVEN** a phone-sized screen of 360 px and the renderer showing a table of five columns with long Cyrillic cells (the last cell of the far, fifth column holds a link `[x](https://e.com)` and an inline formula `$y$`), a code line of 200 characters, a display formula wider than the screen and an unbreakable inline formula wider than the screen
- **WHEN** the page is shown
- **THEN** the page has no horizontal scrolling and no element outside a scroll region is wider than the screen
- **AND** the table, the code block, the display formula and the inline formula each scroll sideways inside their own region and show their whole content when scrolled
- **AND** the page is laid out at the phone's own width, not zoomed out

#### Scenario: web-content-items/R6-S5 Table cells keep their words whole
- **GIVEN** a phone-sized screen of 360 px and a table of five columns whose cells hold the words "Infinitive", "Прошедшее", "Причастие" and "Деепричастие"
- **WHEN** the table is shown
- **THEN** no cell breaks a word into parts, the table scrolls inside its region instead, and each cell is at least 8 characters wide
- **AND** the cells use `--text-base`, header cells have weight 600, and rows are separated by divider lines with no vertical lines

#### Scenario: web-content-items/R6-S6 KaTeX fonts come from the application's own domain only
- **GIVEN** the production build of the content renderer and a page that shows an inline and a display formula
- **WHEN** the page loads under the Content Security Policy of the running stack, in each browser project
- **THEN** every font the page requests is requested from the page's own origin, none is a `data:` address, and the browser reports no font violation
- **AND** the built style sheet holds no `data:` address for a KaTeX font, including the smallest font file
