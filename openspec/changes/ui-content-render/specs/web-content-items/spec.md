## ADDED Requirements

### Requirement: R4 Markdown rendering

The shared content renderer SHALL turn a teacher's Markdown text into safe HTML: a fixed CommonMark and table subset, raw HTML shown as literal text, links only for `http` and `https` (others shown as their label) that open in a new tab and say so, images shown as alt text, headings placed from a level given by the caller, the content language on its root, and nothing for empty text.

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
- **AND** each link's accessible name is its label followed by "(opens in a new tab)" in `en` and "(откроется в новой вкладке)" in `ru`, and the added words are not visible
- **AND** the link text is accent coloured and underlined at rest, and a visited link has the same colour

#### Scenario: web-content-items/R4-S6 A link with an unsafe scheme is dropped to its label
- **GIVEN** the renderer
- **WHEN** it renders links to `javascript:window.__injected=true`, `JaVaScRiPt:window.__injected=true`, `java&#115;cript:window.__injected=true`, ` javascript:window.__injected=true` (leading space inside angle brackets), `java\tscript:window.__injected=true` (a tab in the scheme), `vbscript:msgbox(1)`, `data:text/html,<b>x</b>`, `file:///etc/passwd`, `blob:https://example.com/x` and `//example.com/x`, each with a label
- **THEN** each label is shown as plain text with no `a` element and no `href`
- **AND** the address is not shown, and `window.__injected` is not set after the root is attached and its labels are activated

#### Scenario: web-content-items/R4-S7 Relative and mail links are dropped to their label
- **GIVEN** the renderer
- **WHEN** it renders `[a](/teacher/courses)`, `[b](page.html)`, `[c](#top)` and `[d](mailto:someone@example.com)`
- **THEN** the labels "a", "b", "c" and "d" are shown as plain text with no `a` element

#### Scenario: web-content-items/R4-S8 An image is shown as its alt text
- **GIVEN** the renderer
- **WHEN** it renders `![a cat on a mat](https://example.com/cat.png)`, `![](https://example.com/empty.png)` and `![x](data:image/png;base64,AAAA)`
- **THEN** the root shows "a cat on a mat" and "x" as plain text and shows nothing for the empty alt text
- **AND** the root contains no `img` element and makes no request for any of the three addresses

#### Scenario: web-content-items/R4-S9 Heading levels follow the level given by the caller
- **GIVEN** the renderer with a heading level of 3
- **WHEN** it renders the text `# One`, `## Two`, `###### Six` and, in a second run with a heading level of 5, `# One` and `## Two` and `### Three`
- **THEN** in the first run "One" is an `h3`, "Two" is an `h4` and "Six" is an `h6`, never deeper than `h6`
- **AND** in the second run "One" is an `h5`, "Two" is an `h6` and "Three" is an `h6`
- **AND** a heading is never more than one level deeper than the heading before it in the same text, and no heading has an `id` attribute

#### Scenario: web-content-items/R4-S10 Empty text renders nothing
- **GIVEN** the renderer
- **WHEN** it renders the empty text, a text of spaces and line breaks, and a text that gives no output
- **THEN** the root has no child node, no placeholder text and no reserved height

#### Scenario: web-content-items/R4-S11 The root carries the content language
- **GIVEN** the UI language `en` and the renderer given the content language `ru`, and in a second run the UI language `ru` and the content language `ru`
- **WHEN** the renderer shows any text
- **THEN** the root has `lang="ru"` in both runs, and the same text rendered with the content language `en` has `lang="en"`
- **AND** the content language is a required input: the renderer has no default and does not read it from the UI language

#### Scenario: web-content-items/R4-S12 Russian text is rendered the same way
- **GIVEN** the renderer with the content language `ru`
- **WHEN** it renders `## Времена глагола`, a paragraph with **жирный** и *курсив*, a list, a table with Cyrillic cells and a link `[справка](https://example.com)`
- **THEN** the root shows the elements of R4-S1 with the Cyrillic text intact
- **AND** the link carries the Russian hint "(откроется в новой вкладке)" when the UI language is `ru`

#### Scenario: web-content-items/R4-S13 Deeply nested text does not hang or crash
- **GIVEN** the renderer
- **WHEN** it renders a text with 500 nested block quote markers (`> > > ...`) and a text with 500 nested list levels
- **THEN** it returns without throwing and within one second, the nesting stops at a fixed depth and the rest of the line shows as text

### Requirement: R5 Formulas

The shared content renderer SHALL render `$...$` inline and `$$...$$` display formulas with KaTeX bundled in the application, under fixed delimiter rules, with `trust` off, an expansion limit, a size limit and no console warnings, drawn element by element and never set as an HTML string. A formula that cannot be rendered SHALL show its TeX source in an error node that names the error in the UI language, and the rest of the text SHALL still render.

#### Scenario: web-content-items/R5-S1 An inline formula is rendered inside a sentence
- **GIVEN** the renderer
- **WHEN** it renders `The root is $x = \frac{-b}{2a}$ here.`
- **THEN** the paragraph holds the text "The root is ", one KaTeX formula element with the fraction drawn, and the text " here."
- **AND** the formula is inline, not a block, and the TeX source is not shown as text

#### Scenario: web-content-items/R5-S2 A display formula is its own block
- **GIVEN** the renderer
- **WHEN** it renders the paragraph `$$E = mc^2$$`, and the text `Before $$a^2 + b^2 = c^2$$ after`
- **THEN** each display formula is a KaTeX display element in its own block, centred, with the text before and after it in separate blocks
- **AND** the formula is not shown as text with dollar signs

#### Scenario: web-content-items/R5-S3 Dollar signs that are not formulas stay text
- **GIVEN** the renderer
- **WHEN** it renders `It costs $5 and $10 today.`, `Pay \$5 or \$10.`, `$ x $`, a code span `` `$x$` `` and a code block holding `$x$`
- **THEN** the first text shows exactly as written, the second shows "Pay $5 or $10." with no formula, and `$ x $` shows as written
- **AND** the code span and the code block show `$x$` as code and no KaTeX element is created for any of them

#### Scenario: web-content-items/R5-S4 An inline formula does not cross a line break
- **GIVEN** the renderer
- **WHEN** it renders the text of two lines `a $x +` and `y$ b` in one paragraph
- **THEN** the paragraph shows "a $x + y$ b" as text with no formula

#### Scenario: web-content-items/R5-S5 Formulas are drawn without HTML strings
- **GIVEN** the renderer, and a spy on `katex.renderToString`
- **WHEN** it renders text with an inline and a display formula
- **THEN** the formulas are drawn by `katex.render` into placeholder elements that the Markdown output carries with the TeX source as text, and `katex.renderToString` is not called
- **AND** the Markdown HTML string given to the page holds no KaTeX markup and no `style` attribute

#### Scenario: web-content-items/R5-S6 Untrusted commands create no link, image or attribute
- **GIVEN** the renderer, and a `window.__injected` flag that is not set
- **WHEN** it renders `$\href{javascript:window.__injected=true}{click}$`, `$\url{https://example.com}$`, `$\includegraphics{https://example.com/x.png}$`, `$\htmlClass{x}{a}$`, `$\htmlId{x}{a}$`, `$\htmlStyle{color:red}{a}$` and `$\htmlData{k=v}{a}$`
- **THEN** each formula shows the error node of R5-S9 with its TeX source as text, and the root contains no `a` element, no `img` element, no `href`, no `class="x"`, no `id="x"`, no `data-k` attribute and no `style` attribute created from the text
- **AND** `window.__injected` is not set after each formula is activated

#### Scenario: web-content-items/R5-S7 A self-recursive macro stops at the expansion limit
- **GIVEN** the renderer
- **WHEN** it renders `$\def\a{\a\a}\a$` and `$\def\a{\a}\a$`
- **THEN** each formula returns within one second with the error node of R5-S9 holding the TeX source, and the text after it renders normally
- **AND** the page does not hang, and no expansion beyond 100 is made

#### Scenario: web-content-items/R5-S8 A huge size is limited
- **GIVEN** the renderer
- **WHEN** it renders `$\rule{1000em}{1em}$` and `$\hspace{1000em}x$`
- **THEN** the drawn width of each is at most 10em of the formula's font size
- **AND** the formula does not widen the page

#### Scenario: web-content-items/R5-S9 A broken formula shows its source in an error node
- **GIVEN** the renderer with the UI language `en`, and in a second run `ru`
- **WHEN** it renders `Before $\frac{1}{$ and $\fraq{1}{2}$ after.`
- **THEN** each broken formula is an error node holding the TeX source as text (`\frac{1}{` and `\fraq{1}{2}`), with a visually hidden prefix "Formula error:" in `en` and "Ошибка в формуле:" in `ru`
- **AND** the error node has no `title` attribute, is shown with a wavy underline and the danger text colour, and the text "Before", "and" and "after." around it renders normally
- **AND** the renderer throws nothing, the error node is built with text nodes and not with HTML, and a source such as `$<img src=x onerror=1>$` shows as text with no `img` element

#### Scenario: web-content-items/R5-S10 KaTeX logs no console warnings
- **GIVEN** the renderer and a spy on `console.warn` and `console.error`
- **WHEN** it renders `$\text{скорость}$`, `$é$`, `$\htmlClass{x}{a}$` and `$x_a_b$`
- **THEN** no call is made to `console.warn` and none to `console.error`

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
- **GIVEN** a phone-sized screen of 360 px and the renderer showing a table of five columns with long Cyrillic cells, a code line of 200 characters, a display formula wider than the screen and an unbreakable inline formula wider than the screen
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
