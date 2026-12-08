## ADDED Requirements

### Requirement: R4 A gap-fill answer is correct only if every gap matches after normalisation
The system SHALL mark a gap-fill answer `correct` iff it has one string per gap and each string, after the normalisation of design.md decision 4, equals one of that gap's accepted answers after the same normalisation; a string empty after normalisation matches nothing. The rules: NFC, Unicode spaces and invisible characters, whitespace, quotes and dashes, case, language rules (R5), trailing `.!?…`, decimal separator. Everything else stays different. Answer and payload are stored raw.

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
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the gaps ("café") and ("cooperate")
- **WHEN** the student submits ["café", "cooperate"], ["café", "co­operate"], ["ca​fé", "coo⁠perate"], ["﻿café", "coop‌erate"] and ["cafe", "cooperate"]
- **THEN** the first four responses are 200 with the result "correct" and the response to ["cafe", "cooperate"] is 200 with the result "wrong"

#### Scenario: answers/R4-S6 Unicode spaces count as a space and runs of spaces collapse
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the single gap ("ice cream")
- **WHEN** the student submits ["ice cream"], ["ice cream"], ["ice cream"], ["  ice   cream\t"], ["ice\ncream"] and ["icecream"]
- **THEN** the first five responses are 200 with the result "correct" and the response to ["icecream"] is 200 with the result "wrong"

#### Scenario: answers/R4-S7 Case is folded in English and in Russian
- **GIVEN** a logged-in student with an open lesson in an English course holding a gap-fill item with the gap ("New York"), and an open lesson in a course with the instruction language "ru" and no target language holding a gap-fill item with the gap ("Москва")
- **WHEN** the student submits ["NEW YORK"] and ["new york"] to the first item and ["МОСКВА"] and ["москва"] to the second
- **THEN** all four responses are 200 with the result "correct"

#### Scenario: answers/R4-S8 Typographic quotes, apostrophes and dashes equal the plain ones
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the gaps ("don't"), ("\"yes\"") and ("well-known")
- **WHEN** the student submits ["don’t", "«yes»", "well–known"], ["don‘t", "“yes”", "well—known"], ["don't", "„yes”", "well‐known"], ["don’t", "\"yes\"", "well‑known"] and ["don't", "\"yes\"", "well−known"]
- **THEN** all five responses are 200 with the result "correct"

#### Scenario: answers/R4-S9 Trailing end-of-answer punctuation is ignored and inner punctuation is not
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the gaps ("cat"), ("etc.") and ("Mr. Smith")
- **WHEN** the student submits ["cat.", "etc", "Mr. Smith!"], ["cat!", "etc.", "mr. smith?"], ["cat?!", "etc…", "Mr. Smith…"], ["cat .", "etc", "Mr. Smith"], ["cat,", "etc", "Mr. Smith"], ["cat", "etc", "Mr Smith"] and [".", "etc", "Mr. Smith"]
- **THEN** the first four responses are 200 with the result "correct" and the last three are 200 with the result "wrong"

#### Scenario: answers/R4-S10 A decimal number is equal with a comma or a dot
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the gaps ("0.5"), ("3,14") and ("pi is 2.72")
- **WHEN** the student submits ["0,5", "3.14", "pi is 2,72"], ["0.5", "3,14", "pi is 2.72"] and ["0,6", "3.14", "pi is 2,72"]
- **THEN** the first two responses are 200 with the result "correct" and the third is 200 with the result "wrong"

#### Scenario: answers/R4-S11 A comma that looks like a thousands separator stays as written
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the gaps ("1,000") and ("12,345,678") and ("0,500")
- **WHEN** the student submits ["1,000", "12,345,678", "0.500"], ["1.000", "12,345,678", "0,500"], ["1,000", "12.345.678", "0,500"] and ["1000", "12,345,678", "0,5"]
- **THEN** the first response is 200 with the result "correct" and the other three are 200 with the result "wrong"

#### Scenario: answers/R4-S12 A Russian item also ignores the stress mark
- **GIVEN** a logged-in student "Анна Иванова" assigned to a course with the instruction language "ru" and no target language, with an open lesson holding a gap-fill item with the gaps ("замок") and ("Всё")
- **WHEN** "Анна Иванова" submits ["за́мок", "все"], ["замо́к", "ВСЁ"] and ["замок", "Всё."]
- **THEN** all three responses are 200 with the result "correct"

#### Scenario: answers/R4-S13 The Russian rules apply only to a course with Russian as a language
- **GIVEN** a logged-in student with an open lesson in a course with the instruction language "en" and no target language holding a gap-fill item with the gaps ("ёлка") and ("замок")
- **WHEN** the student submits ["елка", "замок"] and ["ёлка", "за́мок"]
- **THEN** both responses are 200 with the result "wrong"

#### Scenario: answers/R4-S14 The rules of both course languages apply, whichever is the target
- **GIVEN** a logged-in student with an open lesson in a course with the instruction language "en" and the target language "ru" holding a gap-fill item with the gaps ("ёлка") and ("Tree"), and an open lesson in a course with the instruction language "ru" and the target language "en" holding a gap-fill item with the gaps ("замок") and ("Tree")
- **WHEN** the student submits ["ЕЛКА", "tree."] to the first item and ["за\u0301мок", "tree."] and ["замки", "tree."] to the second
- **THEN** the responses to the first item and to the first submit of the second item are 200 with the result "correct" and the response to ["замки", "tree."] is 200 with the result "wrong"

#### Scenario: answers/R4-S15 Look-alikes, compatibility forms, hyphens and contractions stay different
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the gaps ("cat"), ("well-known") and ("don't")
- **WHEN** the student submits ["сat", "well-known", "don't"] (Cyrillic с), ["ｃａｔ", "well-known", "don't"] (full-width letters), ["cat", "well known", "don't"] and ["cat", "well-known", "dont"]
- **THEN** all four responses are 200 with the result "wrong"

#### Scenario: answers/R4-S16 Equal accepted answers are allowed, and the answer and the payload are stored raw
- **GIVEN** a logged-in teacher who creates a gap-fill item with the single gap ("cat", "Cat", "cat.") through the item endpoint, and a student of that teacher with the item in an open lesson
- **WHEN** the teacher saves the item and the student submits ["  CAT. "] and then reads the results of the lesson
- **THEN** the item is saved with 201, the submit response is 200 with the result "correct", the stored answer is ["  CAT. "], and the results list shows the accepted answers ["cat", "Cat", "cat."] as saved

#### Scenario: answers/R4-S17 A stored result is not re-checked and a resubmit uses the normalisation
- **GIVEN** a stored answer ["CAT"] with the result `wrong` for a gap-fill item with the gap ("cat"), written before this change
- **WHEN** the student reads the results of the lesson and then submits ["CAT"] again
- **THEN** the results list shows the result `wrong` before the submit, and the submit response is 200 with the result "correct" and the stored result is `correct`

#### Scenario: answers/R4-S18 A worst-case answer is answered normally
- **GIVEN** a logged-in student with an open lesson holding an English gap-fill item with the single gap ("1,000")
- **WHEN** the student submits a string of 200 UTF-16 code units made of the digit 1 and commas ("1,1,1,..."), a string of 200 NBSP, and a string of 199 digits followed by a comma
- **THEN** all three responses are 200 with the result "wrong", each within 5 seconds

### Requirement: R5 Normalisation rules and the case-folding locale are configured per language
The system SHALL read per language code, under `teachdash.answers.normalisation.languages.<code>`, a `locale` and a list of `rules` registered in code (`yo-fold`, `strip-stress`). The check applies the union of the rules of the instruction and target languages, in a fixed order, and folds case with the target language's locale, else the instruction language's. No entry means base rules only. A bad rule name or locale stops the start. Shipped: `en` (no rules) and `ru` (both).

#### Scenario: answers/R5-S1 The shipped configuration gives en no rules and ru two
- **GIVEN** the application started with the shipped configuration
- **WHEN** the bound normalisation settings are read
- **THEN** language `en` has the locale `en` and no rules, language `ru` has the locale `ru` and the rules `yo-fold` and `strip-stress`, and no other language has an entry

#### Scenario: answers/R5-S2 An unknown rule name stops the start
- **GIVEN** the configuration `teachdash.answers.normalisation.languages.ru.rules=yo-fold,no-such-rule`
- **WHEN** the settings are bound at startup
- **THEN** the binding fails with a message naming the key `teachdash.answers.normalisation.languages.ru.rules` and the rule "no-such-rule"

#### Scenario: answers/R5-S3 A malformed locale stops the start
- **GIVEN** the configuration `teachdash.answers.normalisation.languages.ru.locale=not a locale!`
- **WHEN** the settings are bound at startup
- **THEN** the binding fails with a message naming the key `teachdash.answers.normalisation.languages.ru.locale`

#### Scenario: answers/R5-S4 A language with no entry gets the base rules only
- **GIVEN** the configuration without an entry for `ru`, and a logged-in student "Анна Иванова" with an open lesson in a course with the instruction language "ru" and no target language, holding a gap-fill item with the gaps ("елка") and ("Москва")
- **WHEN** "Анна Иванова" submits ["ЕЛКА", "москва"] and ["ёлка", "москва"]
- **THEN** the first response is 200 with the result "correct" and the second is 200 with the result "wrong"

#### Scenario: answers/R5-S5 A rule is added to a language by configuration only, in any order
- **GIVEN** the configuration `teachdash.answers.normalisation.languages.en.rules=strip-stress,yo-fold`, and a logged-in student with an open lesson in a course with the instruction language "en" and no target language, holding a gap-fill item with the gap ("елка")
- **WHEN** the student submits ["ёлка"], ["Ёлка́"] and ["ёлки"]
- **THEN** the first two responses are 200 with the result "correct" and the third is 200 with the result "wrong"

#### Scenario: answers/R5-S6 The locale of the target language folds the case, else the locale of the instruction language
- **GIVEN** the configuration with the locale `tr` for `en` and `ru` for `ru`, and a logged-in student with an open lesson in a course with the instruction language "ru" and the target language "en" holding a gap-fill item with the gap ("ışık"), and an open lesson in a course with the instruction language "ru" and no target language holding a gap-fill item with the gap ("ışık")
- **WHEN** the student submits ["IŞIK"] to each item
- **THEN** the response for the course with the target language "en" is 200 with the result "correct" and the response for the course with no target language is 200 with the result "wrong"

## REMOVED Requirements

### Requirement: R3 A gap-fill answer is correct only if every gap matches exactly
**Reason**: The exact comparison is replaced by the comparison after normalisation (#127). The requirement moves to R4 together with the normalisation rules, and its four scenarios move to R4-S1 to R4-S4 (S3 and S4 reworded).
**Migration**: Use answers R4 and R5; the tests of R3-S1 to R3-S4 are renamed to R4-S1 to R4-S4.
