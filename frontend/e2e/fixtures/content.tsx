import i18next from 'i18next'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import en from '../../src/i18n/en.json'
import ru from '../../src/i18n/ru.json'
import '../../src/styles/base.css'
import '../../src/styles/tokens.css'
import { Content } from '../../src/ui/Content'
import type { HeadingLevel } from '../../src/ui/contentMarkdown'
import styles from './contentFixture.module.css'

// The fixture is chosen by the query string of the page (see mountContent.ts):
//   sample   a name of SAMPLES below, or `text` for the text given in `text`
//   lang     the UI language, en or ru; the page's `lang` attribute is the same
//   content  the content language, default: the language of the sample
//   host     `sunken` puts the page on the sunken surface
//   width    `narrow` puts the content in a 20rem container
//   heading  the DOM level of Markdown level 1, default 2
type Sample = { text: string; lang: string }

const CODE_LINE =
  'const total = items.reduce((sum, item) => sum + item.price * item.count, 0) // a long line that scrolls sideways in its own region, not the page'

const WIDE_FORMULA = String.raw`\sum_{k=1}^{n} \frac{k^2 + 3k + 2}{k + 1} = a_1 + a_2 + a_3 + a_4 + a_5 + a_6 + a_7 + a_8 + a_9 + a_{10} + a_{11} + a_{12}`

// A fraction has no break point inside, so this inline formula cannot wrap.
const WIDE_INLINE = String.raw`\frac{a_{1} + a_{2} + a_{3} + a_{4} + a_{5} + a_{6} + a_{7} + a_{8} + a_{9} + a_{10} + a_{11} + a_{12} + a_{13} + a_{14} + a_{15} + a_{16} + a_{17} + a_{18} + a_{19} + a_{20} + a_{21} + a_{22} + a_{23} + a_{24}}{b_{1} + b_{2} + b_{3} + b_{4} + b_{5} + b_{6} + b_{7} + b_{8} + b_{9} + b_{10} + b_{11} + b_{12}}`

const SAMPLES: Record<string, Sample> = {
  prose: {
    lang: 'en',
    text: `# Fractions and ratios

A paragraph with **bold**, *italic* and \`inline code\`. It has an [external link](https://example.com/guide), a [dropped link](javascript:alert(1)) shown as its label, and an image ![a plotted parabola](https://example.com/parabola.png) shown as its alt text.

### Worked steps

- First item with a longer line of text that wraps onto a second line when the column is narrow
  - Nested item one
  - Nested item two
- Second item

1. Read the task
2. Solve it
   1. Check the units
   2. Check the sign

> A quote from the lesson, set apart by a quiet rule on its start side.

---

##### Notes

The last paragraph closes the text.
`,
  },
  maths: {
    lang: 'en',
    text: `## Maths, code and a table

The ratio $\\frac{a}{b}$ and the sum $\\sum_{i=1}^{n} i^2$ sit inside a sentence, and \`x = y + 1\` is inline code.

$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$

\`\`\`js
function add(a, b) {
  return a + b
}
${CODE_LINE}
\`\`\`

| Name | Count | Note |
|:--|--:|:-:|
| Apples | 12 | fresh |
| Pears | 7 | ripe |
| Plums | 130 | stored |
`,
  },
  russian: {
    lang: 'ru',
    text: `## Формулы, код и таблица

Скорость $v = \\frac{\\text{путь}}{\\text{время}}$ задана в тексте, а затем идёт запятая: $x_1$, и точка в конце строки: $y^2$.

$$s = v \\cdot t \\quad \\text{(расстояние)}$$

\`\`\`js
const сумма = числа.reduce((итог, число) => итог + число, 0) // длинная строка кода, которая прокручивается в своей области
\`\`\`

| Инфинитив | Прошедшее | Причастие | Деепричастие | Значение |
|:--|--:|:-:|--|--|
| Читать | Читал | Читающий | Читая | Просматривать текст |
| Писать | Писал | Пишущий | Написав | Записывать слова |
`,
  },
  errors: {
    lang: 'en',
    text: String.raw`A syntax error $\frac{1}{$ and an unknown command $\fraq{1}{2}$ sit in one sentence, and $x^2$ after them still draws.`,
  },
  links: {
    lang: 'en',
    text: 'Read [the guide](https://example.com/guide) before the [dropped link](javascript:alert(1)) shown as plain text.',
  },
  table: {
    lang: 'en',
    text: `| Infinitive | Past | Participle | Gerund | Meaning |
|:--|--:|:-:|--|--|
| Read | Read | Reading | Having read | Look at text |
| Write | Wrote | Writing | Having written | Put words down |
`,
  },
  tableRussian: {
    lang: 'ru',
    text: `| Инфинитив | Прошедшее | Причастие | Деепричастие | Значение |
|:--|--:|:-:|--|--|
| Читать | Читал | Читающий | Читая | Просматривать текст |
| Писать | Писал | Пишущий | Написав | Записывать слова |
`,
  },
  code: { lang: 'en', text: '```\n' + CODE_LINE + '\n```' },
  display: { lang: 'en', text: `$$${WIDE_FORMULA}$$` },
  overflow: {
    lang: 'en',
    text: `Before an unbreakable inline formula $${WIDE_INLINE}$ and after it.\n\n$$${WIDE_FORMULA}$$\n\n| One | Two | Three | Four | Five |\n|--|--|--|--|--|\n| Infinitive | Прошедшее | Причастие | Деепричастие | Infinitive |\n\n\`\`\`\n${CODE_LINE}${CODE_LINE}\n\`\`\``,
  },
  // R6-S4: the same, with a link and an inline formula in the last cell of the fifth column.
  overflowFar: {
    lang: 'en',
    text: `Before an unbreakable inline formula $${WIDE_INLINE}$ and after it.\n\n$$${WIDE_FORMULA}$$\n\n| One | Two | Three | Four | Five |\n|--|--|--|--|--|\n| Infinitive | Прошедшее | Причастие | Деепричастие | Infinitive [x](https://e.com) $y$ |\n\n\`\`\`\n${CODE_LINE}${CODE_LINE}\n\`\`\``,
  },
  empty: { lang: 'en', text: '' },
  // R4-S15: one character over the 100000 cap, so the text is shown as plain text. Its first
  // lines carry Markdown and a formula that must stay literal; the last line is the long run.
  overCap: {
    lang: 'en',
    text: `**not bold** $x$ line one\nline two [not a link](https://example.com)\n${'a'.repeat(100000)}`,
  },
  // A formula that is the whole middle item of a tight numbered list between neighbours with descenders and Ё/Й marks (the list gap rule).
  listFormula: {
    lang: 'en',
    text: '1. gypsy jug\n2. $$\\frac{a}{b}$$\n3. Ёлка Йод',
  },
  // Shot 2 of ui-formula-block: the display formula next to every other block, the multi-line
  // forms whose lines start with `- ` or `#`, and the forms that stay inline or text.
  formulaBlocks: {
    lang: 'en',
    text: String.raw`## Ёлка and the gypsy jug

$$\frac{a}{b}$$

${'```'}js
const jug = 'gypsy'
${'```'}

$$\sum_{i=1}^{n} i^2$$

| Ёлка | Йод |
|--|--|
| gypsy | jug |

$$E = mc^2$$

---

$$a^2 + b^2 = c^2$$
$$\frac{a}{b} + \frac{c}{d}$$

> $$\frac{a}{b}$$
> gypsy jug Ёлка Йод
>
> $$x^2$$

gypsy jug
$$
\def\sq#1{
#1^2}
\sq{(a - b)} = \sq{a}
- 2ab + \sq{b}
$$
Ёлка Йод

$$\begin{aligned}
a &= b \\
- c &= d
\end{aligned}$$

$$\frac{a}{b}$$ gypsy jug

$$\frac{a}{b}
Ёлка Йод stays text.
`,
  },
  // Shot 3 of ui-formula-block: the display formula in tight, loose and nested lists.
  formulaLists: {
    lang: 'en',
    text: String.raw`A tight list:

1. $$\frac{a}{b}$$
2. gypsy jug
3. $$x^2$$
4. Ёлка Йод
5. $$\frac{c}{d}$$

A loose list:

- $$\frac{a}{b}$$
  gypsy jug

- gypsy jug

  $$x^2$$

  Ёлка Йод

- Ёлка Йод
  $$\frac{c}{d}$$

A formula followed by a nested list:

- gypsy jug
- $$\frac{a}{b}$$
  - Ёлка Йод
- three

A formula after a nested list:

- gypsy jug
  - Ёлка Йод
  $$\frac{a}{b}$$
- three

A nested formula under a loose parent:

- gypsy jug

  - $$a$$
- Ёлка Йод

The list ends with its formula:

- gypsy jug
- $$\frac{a}{b}$$

Ёлка Йод after the list.
`,
  },
}

const copy = {
  en: { before: 'Before the text', after: 'After the text' },
  ru: { before: 'Перед текстом', after: 'После текста' },
}

const params = new URLSearchParams(window.location.search)
const uiLang = params.get('lang') === 'ru' ? 'ru' : 'en'
const name = params.get('sample') ?? 'prose'
const sample: Sample =
  name === 'text'
    ? { text: params.get('text') ?? '', lang: 'en' }
    : (SAMPLES[name] ?? SAMPLES.prose)
const contentLang = params.get('content') ?? sample.lang
const heading = Number(params.get('heading') ?? 2) as HeadingLevel

const i18n = i18next.createInstance()
void i18n.init({
  lng: uiLang,
  resources: { en: { translation: en }, ru: { translation: ru } },
})

function Fixture() {
  const hostClass = [
    styles.host,
    params.get('host') === 'sunken' && styles.sunken,
  ]
    .filter(Boolean)
    .join(' ')
  const columnClass = [
    styles.column,
    params.get('width') === 'narrow' && styles.narrow,
  ]
    .filter(Boolean)
    .join(' ')
  const content = (
    <Content text={sample.text} lang={contentLang} headingLevel={heading} />
  )
  return (
    <main className={hostClass}>
      <div className={columnClass} data-testid="column">
        {name === 'empty' ? (
          <div className={styles.slot} data-testid="slot">
            <p className={styles.slotLabel}>{copy[uiLang].before}</p>
            {content}
            <p className={styles.slotLabel}>{copy[uiLang].after}</p>
          </div>
        ) : (
          content
        )}
      </div>
    </main>
  )
}

createRoot(document.getElementById('fixture')!).render(
  <I18nextProvider i18n={i18n}>
    <Fixture />
  </I18nextProvider>,
)
