## MODIFIED Requirements

### Requirement: R4 Markdown rendering

The shared content renderer SHALL turn a teacher's Markdown text into safe HTML: a fixed CommonMark and table subset, raw HTML shown as literal text, links only for `http` and `https` (others shown as their label) that open in a new tab and say so (a link inside a kept link is shown as its label), images shown as alt text, headings placed from a level given by the caller, the content language on its root, text over a size cap shown as plain text, and nothing for empty text.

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
- **GIVEN** the renderer with the UI language `en`
- **WHEN** it renders `Before.`, a blank line, `[$$\frac{a}{b}$$](https://example.com)`, a blank line and `After.`; the text `See [the proof $$a$$ here](https://example.com).`; the text `Read the gypsy jug [proof that $$\frac{a}{b}$$ holds](https://example.com) Ёлка Йод now.`; and the text `[the $a$ link](https://example.com)`; and in a second run the three lines `[see`, `$$a$$` and `here](https://example.com)` (a `$$` line inside a link label that spans lines)
- **THEN** each text of the first run holds exactly one `a` element, its `href` is `https://example.com`, and its label, its formula and the "(opens in a new tab)" hint of R4-S5 are inside it
- **AND** each formula is drawn inline as R5-S26 says (no KaTeX display element, the inline wrapper with `tabindex="-1"`), and no text of the first run holds an element with `role="group"`, so the link is the only tab stop
- **AND** in a browser at 1280 px the link is inline: the paragraph of the third text is a single line, with "Read the gypsy jug proof that", the formula, "holds Ёлка Йод now." on it
- **AND** in a browser the formula inside each link carries a rule under it as wide as the formula's wrapper (not the link or the column), `--border-width` thick and in the link's text colour, and the link's text keeps its underline
- **AND** with the link focused by Tab it shows the global focus ring
- **AND** in the second run the `$$a$$` line is a display formula in its own group that interrupts the paragraph (R5-S14): the block wins, there is no `a` element, and the lines before and after it show as text with their link markers, `[see` and `here](https://example.com)`, the address included

#### Scenario: web-content-items/R4-S17 A link inside a kept link is shown as its label
- **GIVEN** the renderer
- **WHEN** it renders `[see <https://b.com> here](https://a.com)`
- **THEN** there is exactly one `a` element, its `href` is `https://a.com`, and no `a` element sits inside another
- **AND** the whole label "see https://b.com here" and the "(opens in a new tab)" hint are inside that one link (the inner address shows as plain text)

### Requirement: R5 Formulas

The shared content renderer SHALL render `$...$` inline and `$$...$$` display formulas with bundled KaTeX under fixed delimiter rules and a length cap, `trust` off, expansion and size limits, no console warnings and no HTML string. A `$$...$$` formula SHALL be a display block only in the allowed places, with one block gap, and inline elsewhere. A formula that cannot be rendered SHALL show its TeX source in an error node named in the UI language, and the rest of the text SHALL still render.

#### Scenario: web-content-items/R5-S1 An inline formula is rendered inside a sentence
- **GIVEN** the renderer
- **WHEN** it renders `The root is $x = \frac{-b}{2a}$ here.`
- **THEN** the paragraph holds the text "The root is ", one KaTeX formula element with the fraction drawn, and the text " here."
- **AND** the formula is inline, not a block (in a browser it sits on the same line as the text around it, and the paragraph stays one line where it fits), and the TeX source is not shown as text

#### Scenario: web-content-items/R5-S2 A display formula is its own block
- **GIVEN** the renderer with the UI language `en`, in a browser at 1280 px
- **WHEN** it renders `gypsy jug`, a blank line, `$$\frac{a}{b}$$`, a blank line and `Ёлка Йод`, and the text `$$E = mc^2$$`
- **THEN** each formula is a KaTeX display element in its own scroll group (`role="group"`, `tabindex="0"`, named "Formula, scrolls sideways"), centred (its centre is within 2 px of the centre of the column), and in the first text the paragraphs "gypsy jug" and "Ёлка Йод" are separate blocks above and below the group
- **AND** the gap from the group's box to the box of each neighbouring paragraph equals `--space-block` within 1 px; this is the reference gap, one rule for every allowed place of a display formula (R5-S14, R5-S17 to R5-S25 and R5-S33): the gap from the group's box to a neighbouring box is the larger of `--space-block` and that neighbour's own margin on the side facing the group (its computed style), within 1 px, with no other gap and no exception per place
- **AND** a box is an element's border box; text with no element of its own (an item of a tight list) is measured by the box of its lines
- **AND** the formula's ink is inside the group's box and not clipped, and with the group focused its focus ring is whole and lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from every neighbouring box
- **AND** no dollar sign is shown; a `$$` written anywhere else is drawn inline (R4-S16, R5-S26 to R5-S30)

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
- **GIVEN** the renderer, in a browser at 1280 px for the gaps
- **WHEN** it renders the five lines `before`, `$$`, `E = mc^2`, `$$` and `after` with no blank line between them; in a second run the six lines `$$`, `- a`, `+ b`, `> c`, `x`, `$$`; in a third run the four lines `$$`, `# d`, `x`, `$$`; in a fourth run the lines `$$`, a blank line, `E = mc^2`, a blank line and `$$`; in a fifth run the six lines `before`, `$$\begin{aligned}`, `a &= b \\`, `- c &= d`, `\end{aligned}$$` and `after` with no blank line between them; and in a sixth run the three lines `$$a +`, `+ b`, `$$`, and as another text the three lines `$$`, `> a +`, `b$$`
- **THEN** the first run gives the paragraph "before", one display formula drawn from `E = mc^2` in its own group, and the paragraph "after", with the reference gap of R5-S2 between the group and each paragraph, and no dollar sign is shown
- **AND** the second run gives one display formula in its own group whose TeX source is the four lines `- a`, `+ b`, `> c` and `x`, and the root holds no list and no block quote
- **AND** the third run gives one display formula group whose TeX source is `# d` and `x` (KaTeX refuses a bare `#`, so the group holds the error node of R5-S9 with that source), and the root holds no heading
- **AND** in the fourth run no formula is drawn and the dollar signs show as text, and an inline `$...$` formula still does not cross a line break (R5-S4)
- **AND** the fifth run gives the paragraph "before", one display formula in its own group whose TeX source is the four lines `\begin{aligned}`, `a &= b \\`, `- c &= d` and `\end{aligned}`, and the paragraph "after", with the reference gap of R5-S2 between the group and each paragraph; the root holds no list and no dollar sign is shown (a `$$` line may hold source: the opening `$$` starts its line and the closing `$$` ends its line)
- **AND** each text of the sixth run gives one display formula in its own group, whose TeX source is the lines `a +` and `+ b`, and the lines `> a +` and `b`, and the root holds no list and no block quote

#### Scenario: web-content-items/R5-S15 A formula over the length cap stays text
- **GIVEN** the renderer
- **WHEN** it renders an inline formula `$...$` whose TeX source is exactly 2000 characters and one of 2001 characters, each in a sentence; a display formula `$$...$$` of each length on a line of its own between blank lines; and a `$$...$$` formula of each length in a sentence
- **THEN** the formulas of 2000 characters are drawn: the one on its own line as a display formula in its group, the two in sentences inline
- **AND** the 2001-character sources show as text with their dollar signs, with no formula and no group
- **AND** the text around them renders normally, and each text returns without throwing and within one second

#### Scenario: web-content-items/R5-S16 A macro defined in one formula does not reach another
- **GIVEN** the renderer
- **WHEN** it renders `$\gdef\q{1}$` and then `$\q$` in the same text, and `$\q$` alone in a second render
- **THEN** the first formula is drawn, and each `$\q$` shows the error node of R5-S9 with its TeX source (the control sequence is undefined)

#### Scenario: web-content-items/R5-S17 A display formula at the start or the end of the content
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders the text `$$\frac{a}{b}$$` alone; `$$\frac{a}{b}$$`, a blank line and `gypsy jug`; `gypsy jug`, a blank line and `$$\frac{a}{b}$$`; and, each as the whole text, `- $$\frac{a}{b}$$` and `> $$\frac{a}{b}$$`
- **THEN** each formula is a display formula in its own group, and the gap between a group and a neighbouring paragraph is the reference gap of R5-S2
- **AND** a group that is the first top-level block starts at the root's top edge, and one that is the last top-level block ends at the root's bottom edge
- **AND** for the list and the block quote no margin escapes the root: the root's box starts and ends at the host's content edges, and the space around the group stays inside the root

#### Scenario: web-content-items/R5-S18 A display formula next to a heading
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `## Ёлка Йод`, a blank line, `$$\frac{a}{b}$$`, a blank line, `## Gypsy jug`, a blank line and `gypsy jug`
- **THEN** the formula is a display formula in its own group between the two headings
- **AND** the gap from the box of "Ёлка Йод" to the group and the gap from the group to the box of "Gypsy jug" are each the reference gap of R5-S2 within 1 px: `--space-block` above the group (the heading's own bottom margin, `--space-group`, is smaller) and `--space-section` below it (the heading's own top margin is larger)

#### Scenario: web-content-items/R5-S19 A display formula next to a code block, a table or a thematic break
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders, separated by blank lines, `gypsy jug`, `$$\frac{a}{b}$$`, a fenced code block holding `gypsy jug`, `$$\frac{a}{b}$$`, the table `| Ёлка | Йод |`, `|---|---|`, `| a | b |`, `$$\frac{a}{b}$$`, the thematic break `---` and `$$\frac{a}{b}$$`; and in a second run the tight list whose first item is `- $$\frac{a}{b}$$` followed, indented by two spaces, by a fenced code block (a line of three backticks, `gypsy jug`, a line of three backticks), and whose second item is `- Ёлка Йод`
- **THEN** the gap between a group and a code region or a table region, in either order, is the reference gap of R5-S2 within 1 px, box to box, and so is the gap between a group and the thematic break, which there is the rule's own margin `--space-section` (larger than `--space-block`)
- **AND** in the second run the code region starts the reference gap below the group's box, so the two do not overlap, and the focused group's ring touches no part of the code region

#### Scenario: web-content-items/R5-S20 Two display formulas in a row
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `gypsy jug`, a blank line, `$$a$$` and `$$b$$` on two lines with no blank line between them, a blank line, `$$c$$`, a blank line and `Ёлка Йод`
- **THEN** there are three display formulas, each in its own group, in the order of the text
- **AND** the gap between two consecutive groups is the reference gap of R5-S2 within 1 px, with or without a blank line between them, and a focused group's ring lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from the other group's box

#### Scenario: web-content-items/R5-S21 A display formula as a block of a list item
- **GIVEN** the renderer with the content language `ru`, in a browser at 1280 px
- **WHEN** it renders the tight list `1. gypsy jug`, `2. $$\frac{a}{b}$$`, `3. Ёлка Йод`; the loose list `- gypsy jug`, a blank line, `- $$\frac{a}{b}$$`, a blank line, `- Ёлка Йод`; the tight list `- $$\frac{a}{b}$$`, `  gypsy jug`, `- Ёлка Йод` (the formula first in its item, then text); the tight list `- gypsy jug`, `  $$\frac{a}{b}$$`, `  Ёлка Йод` (the formula between the item's text lines); and the tight list `- gypsy jug`, `  $$\frac{a}{b}$$`, `- Ёлка Йод` (the formula last in its item)
- **THEN** each formula is a display formula in its own group inside its `li`, and the `li` keeps its marker (`display: list-item`)
- **AND** the gap from the group's box to each neighbouring box (the previous item, the item's own text and the next item, whichever are there) is the reference gap of R5-S2 within 1 px, in the tight and the loose list alike, while two neighbouring items with no formula between them stay `--space-adjacent` apart
- **AND** with the group focused its ring lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from those boxes, so it touches no descender of "gypsy jug" and no mark over Ё or Й

#### Scenario: web-content-items/R5-S22 A display formula followed by a nested list in the same item
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `- gypsy jug`, `- $$\frac{a}{b}$$`, `  - Ёлка Йод`, `- three`; the text `- $$a$$`, `  - gypsy jug`; the text `- $$a$$`, a blank line, `  - Ёлка`; and the text `- $$a$$`, `  1. gypsy jug`
- **THEN** each formula is a display formula in its own group, and the nested list is in the same `li` below it
- **AND** the gap from the group's box to the nested list's first item is the reference gap of R5-S2 within 1 px (the nested list's own top gap does not add to it), and in the first text the gap from "gypsy jug" above to the group is the reference gap too
- **AND** with the group focused its ring touches no glyph of the nested item (it lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from that item's box)

#### Scenario: web-content-items/R5-S23 A display formula as the first block of a nested item
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `- gypsy jug`, a blank line, `  - $$a$$`, `- Ёлка Йод` (a loose parent item), and `- gypsy jug`, `  - $$a$$`, `- Ёлка Йод` (a tight parent item)
- **THEN** each formula is a display formula in its own group, first in the nested item
- **AND** under both parents the gap from the box of the parent's text "gypsy jug" to the group is the reference gap of R5-S2 within 1 px, never the parent's paragraph gap plus the nested list's gap, and the gap from the group to the item "Ёлка Йод" is the reference gap too

#### Scenario: web-content-items/R5-S24 A display formula that ends a list, followed by a paragraph
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `- gypsy jug`, `- $$\frac{a}{b}$$`, a blank line and `Ёлка Йод`
- **THEN** the formula is a display formula in its own group in the last item, and "Ёлка Йод" is a paragraph after the list
- **AND** the gap from the group's box to the paragraph's box is the reference gap of R5-S2 within 1 px (the list's own bottom gap does not add to it)

#### Scenario: web-content-items/R5-S25 A display formula in a block quote
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders `gypsy jug`, a blank line, `> $$\frac{a}{b}$$`, `> Ёлка Йод` (the formula first in the quote), and `> gypsy jug`, `> $$\frac{a}{b}$$`, `> Ёлка Йод` (the formula between two paragraphs of the quote)
- **THEN** each formula is a display formula in its own group inside the `blockquote`
- **AND** the gap from the group's box to each neighbouring paragraph, inside or outside the quote, is the reference gap of R5-S2 within 1 px, and the quote's start-side rule runs alongside the group

#### Scenario: web-content-items/R5-S26 A `$$` formula inside paragraph text is drawn inline
- **GIVEN** the renderer
- **WHEN** it renders `Before $$a^2 + b^2 = c^2$$ after`, `gypsy $$\frac{a}{b}$$ jug`, and the two lines `a $$x +` and `y$$ b` in one paragraph
- **THEN** each text is one paragraph that holds its text before and after and one formula drawn as an inline formula exactly as a `$...$` formula is (R5-S1): KaTeX in text style with no display element, in the inline wrapper with `tabindex="-1"`, no element with `role="group"` and no tab stop
- **AND** no dollar sign is shown, and in a browser at 1280 px each formula sits on the same line as the text around it and the paragraph is a single line

#### Scenario: web-content-items/R5-S27 A `$$` formula inside emphasis is drawn inline
- **GIVEN** the renderer
- **WHEN** it renders `**gypsy $$\frac{a}{b}$$ jug**`, `*$$\frac{a}{b}$$*` and `x **$$a$$** y`; and in a second run the three lines `**gypsy`, `$$a$$` and `jug**` (a `$$` line inside emphasis that spans lines)
- **THEN** each formula of the first run is drawn inline as R5-S26 says, inside its `strong` or `em` element, with no element with `role="group"`
- **AND** in the second run the `$$a$$` line is a display formula in its own group that interrupts the paragraph (R5-S14): the block wins, there is no `strong` element, and the lines before and after it show as text with their asterisks, `**gypsy` and `jug**`

#### Scenario: web-content-items/R5-S28 A `$$` formula inside a heading is drawn inline
- **GIVEN** the renderer
- **WHEN** it renders `## Area $$\frac{a}{b}$$ of Ёлка` and `## $$a$$`
- **THEN** each text is one heading that holds its formula drawn inline as R5-S26 says, with no element with `role="group"`

#### Scenario: web-content-items/R5-S29 A `$$` formula inside a table cell is drawn inline
- **GIVEN** the renderer
- **WHEN** it renders the table `| Ёлка | $$\frac{a}{b}$$ |`, `|---|---|`, `| gypsy | jug |`
- **THEN** the second header cell holds the formula drawn inline as R5-S26 says, and the table's scroll region is the only element with `role="group"`

#### Scenario: web-content-items/R5-S30 A line that starts with `$$` and has text after the closing `$$` is a paragraph
- **GIVEN** the renderer
- **WHEN** it renders `$$\frac{a}{b}$$ gypsy jug` and `$$a$$ $$b$$`; the three lines `$$\begin{aligned}`, `a &= b`, `\end{aligned}$$ (1)`; and the three lines `$$`, `a`, `$$ (1)`
- **THEN** each text is one paragraph whose formulas are drawn inline as R5-S26 says, with the text after the first formula kept (" gypsy jug" in the first text, " (1)" in the third and the fourth), and no element with `role="group"`: the closing `$$` of a block must end its line

#### Scenario: web-content-items/R5-S31 A `$$` that does not make a formula stays text
- **GIVEN** the renderer
- **WHEN** it renders `$$\frac{a}{b}`, `gypsy jug`, a blank line, `Ёлка Йод`, a blank line and `$$c$$` (an unclosed `$$`, then a formula); the text `$$ $$`; the two lines `$$` and `$$`; the line `    $$a$$` (indented four spaces); and the lines `$$\begin{aligned}`, `a &= b`, a blank line and `\end{aligned}$$` (source on both `$$` lines, a blank line inside)
- **THEN** in the first text one paragraph shows `$$\frac{a}{b}` and `gypsy jug` as text, the dollar signs included, "Ёлка Йод" is a paragraph of its own, and `$$c$$` is a display formula in its own group: the unclosed `$$` takes no following text
- **AND** in the last text the blank line ends the search: two paragraphs show `$$\begin{aligned}` with `a &= b`, and `\end{aligned}$$`, as text with their dollar signs, with no formula and no element with `role="group"`
- **AND** `$$ $$` and the two `$$` lines show their dollar signs as text, with no formula and no element with `role="group"` (no empty tab stop)
- **AND** the indented line is a code block that shows `$$a$$` as code, with no formula

#### Scenario: web-content-items/R5-S32 Parsing `$$` stays linear in the length of the text
- **GIVEN** the renderer's Markdown step (the text to the HTML string, without drawing the formulas), run in Node
- **WHEN** it parses a text of 100000 characters made of `$$a$$ ` repeated on one line, and a text of 100000 characters made of lines `$$x`
- **THEN** each parse returns within 100 ms
- **AND** in the first text every `$$a$$` is an inline formula placeholder and none is a display formula group, as R5-S30 says

#### Scenario: web-content-items/R5-S33 A display formula after a nested list in the same item
- **GIVEN** the renderer, in a browser at 1280 px
- **WHEN** it renders the tight list `- gypsy jug`, `  - Ёлка Йод`, `  $$\frac{a}{b}$$`, `- three` (the formula indented to the first item's content, after its nested list)
- **THEN** the formula is a display formula in its own group in the first `li`, after the nested list and not inside the nested item, and "three" is the second item
- **AND** the gap from the box of the nested item "Ёлка Йод" to the group's box is the reference gap of R5-S2 within 1 px (the nested list's own zero bottom margin does not lower it), and the gap from the group to the item "three" is the reference gap too
- **AND** with the group focused its ring lies at least `--space-block` minus (`--focus-offset` plus `--border-width-strong`) from those boxes, so it touches no descender and no mark over Ё or Й
