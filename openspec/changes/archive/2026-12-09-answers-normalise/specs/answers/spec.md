## ADDED Requirements

### Requirement: R4 A gap-fill answer is correct only if every gap matches after normalisation
The system SHALL mark a gap-fill answer `correct` iff it has one string per gap and each equals one of that gap's accepted answers after the same normalisation, in this order: NFC; Unicode spaces and invisible characters (S5, S6); NFC; quotes and dashes (S7); full case folding by the R5 locale, ß = ss (S18); the R5 rules; NFC; trailing `.!?…` removed (S8); signed decimal comma equals dot unless a thousands comma (S10-13). No step empties a non-empty string (S9). Answer and payload stay raw.

#### Scenario: answers/R4-S1 Every gap matched by any of its accepted answers is correct
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item "The ___ sat on the ___." with the gaps ("cat", "kitty") and ("mat", "rug", "carpet")
- **WHEN** the student submits ["cat", "mat"], ["kitty", "carpet"], and ["kitty", "rug"]
- **THEN** all three responses are 200 with the result "correct"

#### Scenario: answers/R4-S2 One wrong gap, a swapped order or a blank string is wrong
- **GIVEN** a logged-in student with an open lesson holding the English gap-fill item with the gaps ("cat", "kitty") and ("mat", "rug")
- **WHEN** the student submits ["cat", "dog"], ["mat", "cat"], ["cat", ""], ["", ""] and ["cat", "   "]
- **THEN** all five responses are 200 with the result "wrong", and the stored answer of the last submit is ["cat", "   "] with the result `wrong`

#### Scenario: answers/R4-S3 Case and outer spaces are ignored, a split word is not
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the single gap ("cat")
- **WHEN** the student submits ["Cat"], ["CAT"], [" cat"], ["cat "], ["c at"] and ["cat"]
- **THEN** the responses to the first four and to the last are 200 with the result "correct" and the response to ["c at"] is 200 with the result "wrong"

#### Scenario: answers/R4-S4 A Russian item ignores ё against е and case, and still tells different words apart
- **GIVEN** a logged-in student "Анна Иванова" assigned to a course with the instruction language "ru" and no target language, with an open lesson holding a gap-fill item "В лесу выросла ___ и ___" with the gaps ("ёлка") and ("Ёж", "ёж")
- **WHEN** "Анна Иванова" submits ["ёлка", "ёж"], ["елка", "ёж"], ["Ёлка", "еж"], ["ёлка ", "Ёж"], ["ЕЛКА", "ЕЖ"] and ["ёлки", "ёж"]
- **THEN** the first five responses are 200 with the result "correct" and the last is 200 with the result "wrong"

#### Scenario: answers/R4-S5 NFC and zero-width characters make no difference
- **GIVEN** the invisible characters U+200B to U+200D, U+2060, U+00AD and U+FEFF, which are removed, and a logged-in student with an open lesson holding an English gap-fill item with the gaps ("café") and ("cooperate"), the "é" being U+00E9
- **WHEN** the student submits ["café", "cooperate"], ["cafe\u0301", "co\u00adoperate"], ["ca\u200bfé", "coo\u2060perate"], ["\ufeffcafé", "coop\u200cerate"] and ["cafe", "cooperate"]
- **THEN** the first four responses are 200 with the result "correct" and the response to ["cafe", "cooperate"] is 200 with the result "wrong"

#### Scenario: answers/R4-S6 Unicode spaces count as a space and runs of spaces collapse
- **GIVEN** that a character is a space if `Character.isWhitespace` or `Character.isSpaceChar` is true or it is U+0085, and a logged-in student with an open lesson holding an English gap-fill item with the single gap ("ice cream")
- **WHEN** the student submits ["ice\u00a0cream"] (NBSP), ["ice\u2009cream"] (thin space), ["ice\u202fcream"] (narrow NBSP), ["  ice   cream\t"], ["ice\ncream"] and ["icecream"]
- **THEN** the first five responses are 200 with the result "correct" and the response to ["icecream"] is 200 with the result "wrong"

#### Scenario: answers/R4-S7 Typographic quotes, apostrophes and dashes equal the plain ones
- **GIVEN** the table U+2018 and U+2019 to U+0027, U+00AB, U+00BB, U+201C, U+201D and U+201E to U+0022, U+2010, U+2011, U+2013, U+2014 and U+2212 to U+002D, and a logged-in student with an open lesson holding an English gap-fill item with the gaps ("don't"), ("\"yes\"") and ("well-known")
- **WHEN** the student submits ["don’t", "«yes»", "well–known"], ["don‘t", "“yes”", "well—known"], ["don't", "„yes”", "well‐known"], ["don’t", "\"yes\"", "well‑known"] and ["don't", "\"yes\"", "well−known"]
- **THEN** all five responses are 200 with the result "correct"

#### Scenario: answers/R4-S8 Trailing end-of-answer punctuation is ignored and inner punctuation is not
- **GIVEN** that the final run of `.`, `!`, `?` and `…` with the spaces before and between them is removed, and a logged-in student with an open lesson holding an English gap-fill item with the gaps ("cat"), ("etc.") and ("Mr. Smith")
- **WHEN** the student submits ["cat.", "etc", "Mr. Smith!"], ["cat!", "etc.", "mr. smith?"], ["cat?!", "etc…", "Mr. Smith…"], ["cat .", "etc", "Mr. Smith"], ["cat,", "etc", "Mr. Smith"], ["cat", "etc", "Mr Smith"] and [".", "etc", "Mr. Smith"]
- **THEN** the first four responses are 200 with the result "correct" and the last three are 200 with the result "wrong"

#### Scenario: answers/R4-S9 An accepted answer made only of punctuation or invisible characters stays answerable
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item "Hello___ Why___ Wait___ Space___ Name___" with the gaps ("!"), ("?"), ("\u2026"), ("\u00a0") and ("cat"), created directly (a lone NBSP, which the item validation accepts)
- **WHEN** the student submits ["!", "?", "\u2026", "\u00a0", "Cat."], ["?", "!", "\u2026", "\u00a0", "cat"], ["!", "?", "", "\u00a0", "cat"], ["!", "?", "\u2026", "\u200b", "cat"] and ["!", "?", "\u2026", "   ", "cat"]
- **THEN** the first response is 200 with the result "correct" and the other four are 200 with the result "wrong"

#### Scenario: answers/R4-S10 A decimal number is equal with a comma or a dot
- **GIVEN** that a token (a run without spaces) of an optional leading `-` or `+`, digits, one `,` or `.`, and digits is rewritten with `.`, and a logged-in student with an open lesson in a course with the instruction language "en" and no target language, holding a gap-fill item with the gaps ("0.5"), ("3,14"), ("pi is 2.72") and ("-0.5")
- **WHEN** the student submits ["0,5", "3.14", "pi is 2,72", "-0,5"], ["0.5", "3,14", "pi is 2.72", "\u22120,5"], ["0,6", "3.14", "pi is 2,72", "-0,5"] and ["0,5", "3.14", "pi is 2,72", "0,5"]
- **THEN** the first two responses are 200 with the result "correct" and the other two are 200 with the result "wrong" (a wrong digit, a missing sign)

#### Scenario: answers/R4-S11 In an English course a comma that looks like a thousands separator stays as written
- **GIVEN** the thousands guard (an optional sign, then one to three digits not starting with 0, a comma and exactly three digits stays as written; a token with two or more separators is never rewritten), and a logged-in student with an open lesson in a course with the instruction language "en" and no target language, holding a gap-fill item with the gaps ("1,000"), ("12,345,678"), ("0,500") and ("-1,000")
- **WHEN** the student submits ["1,000", "12,345,678", "0.500", "-1,000"], ["1.000", "12,345,678", "0,500", "-1,000"], ["1,000", "12.345.678", "0,500", "-1,000"], ["1000", "12,345,678", "0,5", "-1,000"] and ["1,000", "12,345,678", "0,500", "-1.000"]
- **THEN** the first response is 200 with the result "correct" and the other four are 200 with the result "wrong"

#### Scenario: answers/R4-S12 In a Russian course any comma between digits is a decimal separator
- **GIVEN** the rule `decimal-comma` of `ru`, which switches the thousands guard off, and a logged-in student "Анна Иванова" assigned to a course with the instruction language "ru" and no target language, with an open lesson holding a gap-fill item with the gaps ("9,807"), ("1,000") and ("-1,000")
- **WHEN** "Анна Иванова" submits ["9.807", "1.000", "-1.000"], ["9,807", "1,000", "-1,000"] and ["9.807", "1000", "-1.000"]
- **THEN** the first two responses are 200 with the result "correct" and the third is 200 with the result "wrong"

#### Scenario: answers/R4-S13 With two languages the thousands guard is off if either language has no guard
- **GIVEN** a logged-in student with an open lesson in a course with the instruction language "en" and the target language "ru", an open lesson in a course with the instruction language "ru" and the target language "en", and an open lesson in a course with the instruction language "en" and the target language "en", each holding a gap-fill item with the single gap ("9,807")
- **WHEN** the student submits ["9.807"] to each of the three items
- **THEN** the responses for the first two courses are 200 with the result "correct" and the response for the third course is 200 with the result "wrong"

#### Scenario: answers/R4-S14 A Russian item also ignores the stress mark
- **GIVEN** a logged-in student "Анна Иванова" assigned to a course with the instruction language "ru" and no target language, with an open lesson holding a gap-fill item with the gaps ("замок") and ("Всё")
- **WHEN** "Анна Иванова" submits ["за\u0301мок", "все"], ["замо\u0301к", "ВСЁ"] and ["замок", "Всё."]
- **THEN** all three responses are 200 with the result "correct"

#### Scenario: answers/R4-S15 The Russian rules apply only to a course with Russian as a language
- **GIVEN** a logged-in student with an open lesson in a course with the instruction language "en" and no target language holding a gap-fill item with the gaps ("ёлка") and ("замок")
- **WHEN** the student submits ["елка", "замок"], ["ёлка", "за\u0301мок"] and ["ЁЛКА", "Замок"]
- **THEN** the first two responses are 200 with the result "wrong" and the third is 200 with the result "correct"

#### Scenario: answers/R4-S16 The rules of both course languages apply, whichever is the target
- **GIVEN** a logged-in student with an open lesson in a course with the instruction language "en" and the target language "ru" holding a gap-fill item with the gaps ("ёлка") and ("Tree"), and an open lesson in a course with the instruction language "ru" and the target language "en" holding a gap-fill item with the gaps ("замок") and ("Tree")
- **WHEN** the student submits ["ЕЛКА", "tree."] to the first item and ["за\u0301мок", "tree."] and ["замки", "tree."] to the second
- **THEN** the responses to the first item and to the first submit of the second item are 200 with the result "correct" and the response to ["замки", "tree."] is 200 with the result "wrong"

#### Scenario: answers/R4-S17 Look-alikes, compatibility forms, hyphens and contractions stay different
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the gaps ("cat"), ("well-known") and ("don't")
- **WHEN** the student submits ["\u0441at", "well-known", "don't"] (Cyrillic \u0441), ["\uff43\uff41\uff54", "well-known", "don't"] (full-width letters), ["cat", "well known", "don't"], ["cat", "well-known", "dont"] and ["Cat", "well-known", "don’t"]
- **THEN** the first four responses are 200 with the result "wrong" and the last is 200 with the result "correct"

#### Scenario: answers/R4-S18 Case folding is full: ß equals ss
- **GIVEN** that case is folded as upper-casing then lower-casing with the locale, and a logged-in student with an open lesson in a course with the instruction language "en" and no target language, holding a gap-fill item with the gaps ("Stra\u00dfe") and ("strasse")
- **WHEN** the student submits ["STRASSE", "Stra\u00dfe"], ["strasse.", "Stra\u00dfe"] and ["strase", "strasse"]
- **THEN** the first two responses are 200 with the result "correct" and the third is 200 with the result "wrong"

#### Scenario: answers/R4-S19 Equal accepted answers are allowed, and the answer and the payload are stored raw
- **GIVEN** a logged-in teacher who creates a gap-fill item with the single gap ("cat", "Cat", "cat.") through the item endpoint, and a student of that teacher with the item in an open lesson
- **WHEN** the teacher saves the item and the student submits ["  CAT. "] and then reads the results of the lesson
- **THEN** the item is saved with 201, the submit response is 200 with the result "correct", the stored answer is ["  CAT. "], and the results list shows the accepted answers ["cat", "Cat", "cat."] as saved

#### Scenario: answers/R4-S20 A stored result is not re-checked and a resubmit uses the normalisation
- **GIVEN** a stored answer ["CAT"] with the result `wrong` for a gap-fill item with the gap ("cat"), written before this change
- **WHEN** the student reads the results of the lesson and then submits ["CAT"] again
- **THEN** the results list shows the result `wrong` before the submit, and the submit response is 200 with the result "correct" and the stored result is `correct`

### Requirement: R5 Normalisation rules and the case-folding locale are configured per language
The system SHALL read per language code, under `teachdash.answers.normalisation.languages.<code>`, an optional `locale` and optional `rules` from `yo-fold` (ё, Ё to е), `strip-stress` (U+0301 removed) and `decimal-comma` (R4-S12). The check uses the union of the rules of both course languages in an order fixed in code, and the `locale` of the target language, else of the instruction language, else the root. A bad rule or locale stops the start. Shipped: `en`, and `ru` with all three rules.

#### Scenario: answers/R5-S1 The shipped configuration gives en no rules and ru three
- **GIVEN** the application started with the shipped configuration
- **WHEN** the bound normalisation settings are read
- **THEN** language `en` has the locale `en` and no rules, language `ru` has the locale `ru` and the rules `yo-fold`, `strip-stress` and `decimal-comma`, and no other language has an entry

#### Scenario: answers/R5-S2 An unknown rule name stops the start
- **GIVEN** the configuration `teachdash.answers.normalisation.languages.ru.rules=yo-fold,no-such-rule`
- **WHEN** the settings are bound at startup
- **THEN** the binding fails and a message in its cause chain names the key `teachdash.answers.normalisation.languages.ru.rules` and the rule "no-such-rule"

#### Scenario: answers/R5-S3 A malformed locale stops the start
- **GIVEN** the configuration `teachdash.answers.normalisation.languages.ru.locale=not a locale!`
- **WHEN** the settings are bound at startup
- **THEN** the binding fails and a message in its cause chain names the key `teachdash.answers.normalisation.languages.ru.locale`

#### Scenario: answers/R5-S4 A language with no entry gets the base rules only
- **GIVEN** the shipped configuration (no entry for `de`), and a logged-in student with an open lesson in a course with the instruction language "de" and no target language, holding a gap-fill item with the gaps ("елка") and ("Moskau")
- **WHEN** the student submits ["ЕЛКА", "moskau"] and ["ёлка", "moskau"]
- **THEN** the first response is 200 with the result "correct" and the second is 200 with the result "wrong"

#### Scenario: answers/R5-S5 A rule is added to a language by configuration only
- **GIVEN** that `yo-fold` makes ё and Ё equal е after the case step and `strip-stress` removes U+0301, and the configuration `teachdash.answers.normalisation.languages.en.rules=strip-stress,yo-fold`, and a logged-in student with an open lesson in a course with the instruction language "en" and no target language, holding a gap-fill item with the gap ("елка")
- **WHEN** the student submits ["ёлка"], ["Ёлка\u0301"] and ["ёлки"]
- **THEN** the first two responses are 200 with the result "correct" and the third is 200 with the result "wrong"

#### Scenario: answers/R5-S6 The locale of the target language folds the case, else the locale of the instruction language
- **GIVEN** the configuration with the locale `tr` for `en` and the shipped locale `ru` for `ru`, and a logged-in student with an open lesson in a course with the instruction language "ru" and the target language "en" holding a gap-fill item with the gap ("\u0131s\u0131") (dotless \u0131), an open lesson in a course with the instruction language "ru" and no target language holding a gap-fill item with the gap ("\u0131s\u0131"), and an open lesson in a course with the instruction language "en" and the target language "de" (no entry for `de`) holding a gap-fill item with the gaps ("\u0131s\u0131") and ("Ada")
- **WHEN** the student submits ["isi"] to each of the first two items, and ["isi", "ada"] and ["\u0131s\u0131", "ada"] to the third
- **THEN** the response for the course with the target language "en" is 200 with the result "wrong" (Turkish folding keeps \u0131 and i apart), the response for the course with no target language is 200 with the result "correct", and for the third item the response to ["isi", "ada"] is 200 with the result "wrong" (the target has no entry, so the locale of `en` applies) and the response to ["\u0131s\u0131", "ada"] is 200 with the result "correct"

#### Scenario: answers/R5-S7 With no locale configured the root locale folds the case, and an entry with rules and no locale gives its rules only
- **GIVEN** the configuration with the locale `tr` for `en` and for `fr` only the rule `yo-fold` (no locale), and a logged-in student with an open lesson in a course with the instruction language "de" and the target language "it" (no entry for either) holding a gap-fill item with the gap ("\u0131s\u0131"), and an open lesson in a course with the instruction language "en" and the target language "fr" holding a gap-fill item with the gaps ("елка") and ("\u0131s\u0131")
- **WHEN** the student submits ["isi"] to the first item, and ["ёлка", "\u0131s\u0131"] and ["елка", "isi"] to the second
- **THEN** the response to the first item is 200 with the result "correct" (the root locale), the first response to the second item is 200 with the result "correct" and the second is 200 with the result "wrong" (the rule of `fr` applies, the locale is the one of `en`)
## REMOVED Requirements

### Requirement: R3 A gap-fill answer is correct only if every gap matches exactly
**Reason**: The exact comparison is replaced by the comparison after normalisation (#127). The requirement moves to R4 together with the normalisation rules, and its four scenarios move to R4-S1 to R4-S4 (S3 and S4 reworded).
**Migration**: Use answers R4 and R5; the tests of R3-S1 to R3-S4 are renamed to R4-S1 to R4-S4.
