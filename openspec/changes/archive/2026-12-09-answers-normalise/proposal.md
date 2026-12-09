# Normalise gap-fill answers before comparing them

## Clarifications

Source: issue #127 and its Clarify comment. The engineer's decisions, as given:

1. Gap-fill answers (answers R3, today exact match) are compared after normalisation. The same normalisation is applied to the student's string and to each accepted answer, then compared. Answer and payload are still stored raw.
2. Rule sets come from configuration, one per language. The check applies the rule sets of both course languages (instruction and target; a course with no target uses the instruction language only). Union of rules, applied in one fixed order defined in code, independent of config order.
3. The first version focuses on `en` and `ru`, but adding a language must be easy: a new language with existing rules needs config only, no code. A language with no config entry gets the base rules only. No language codes are hard-coded (constitution section 9).
4. Base rules (every language, always on): Unicode NFC; invisible characters (NBSP, narrow/thin and other Unicode spaces count as a space; zero-width characters U+200B-U+200D and U+2060, soft hyphen U+00AD and BOM U+FEFF are removed); trim and collapse inner whitespace; full Unicode case folding with the language's locale, so "Straße" = "strasse" (ß = ss) for every language; typographic quotes, apostrophes and dashes equal the plain ones; trailing end-of-answer punctuation . ! ? … is ignored (inner punctuation stays), but only when something remains, so an accepted answer such as ".", "?" or "…" stays answerable; the same "only if something remains" reading holds for every step, so an accepted answer made of invisible characters only (ZWSP, NBSP) stays answerable; decimal separator: a token that is a number written with ',' or '.' between digits, with an optional leading '-' or '+', is equal either way ('0,5' = '0.5', '-0,5' = '-0.5'), but a comma that looks like a thousands separator ('1,000') stays as written, unless a language switches that guard off (decision 5).
5. Language-specific rules, per language from config: `ru` has `yo-fold` (ё = е, also Ё after case folding), `strip-stress` (the combining stress mark U+0301 is removed) and `decimal-comma` (any comma between digits is a decimal separator, so '9,807' = '9.807' and '1,000' = '1.000'). `en` has no rules and keeps the thousands guard. In a course with both languages the guard applies only if neither language has the rule `decimal-comma` (the union of rule sets gives more equalities).
6. Case folding uses a per-language locale from config. With two languages the fallback is: the target language's configured locale, else the instruction language's configured locale, else the root locale. An entry with no `locale` has no locale (the next one in the chain is used); an entry with no `rules` has no rules. Full case folding is `toUpperCase(locale).toLowerCase(locale)` and NFC again; no new dependency (no ICU4J).
7. Accepted answers of a gap that become equal after normalisation are allowed; item-gap-fill validation is unchanged (the raw duplicate rule stays).
8. Stored results are not re-checked (only test data exists); only new submits use normalisation. The results views (answers R8, R9) are unchanged and show accepted answers raw.
9. A decimal token may start with '-' or '+' ('-0,5' = '-0.5'; the typographic minus U+2212 is already folded to '-'); the sign is not part of the thousands-guard digits ('-1,000' stays as written under the guard). Engineer decision after the spec-critic round 2 (F12).
10. Not in scope: Latin/Cyrillic look-alikes, NFKC, hyphen versus space, spelling variants, contractions, typo tolerance, a per-gap strict flag.

Resolved questions of the first round: Q1 (what looks like a thousands separator) is answered by decision 5, a per-language setting; Q2 (fallback locale) is kept as the chain of decision 6; Q3 (ß) is replaced by full case folding (decision 4); Q4 (a string empty after normalisation) is replaced by "a step never empties a non-empty string" (decision 4). No open details remain.

## Research

- **Code (researcher).** The check is `GapFillItemType.check`, an exact `contains`, called from `AnswerService.submit` through `AnswerContext`, which carries no languages. Course languages are `courses.instruction_language` (not null) and `target_language` (nullable). Typed config follows `MediaCleanupProperties` (a `@ConfigurationProperties` record whose compact constructor throws on a bad value, so startup fails). `common/validation/Normalize` (titles, search) is a different thing and stays separate. Only gap-fill compares text today; label-pictures (typed) and numeric may reuse the normaliser later (no scope).
- **Web (researcher).** Memrise typing-tests guide; Unicode UAX #15 (NFC, not NFKC). Turkish dotted i and German ß are why the locale is per language; in Java always pass an explicit `Locale` and apply NFC again after lower-casing.

## Why

A student who types "Cat", "cat." or "елка" for "ёлка" is marked wrong today, because the check is character by character. Teachers cannot list every harmless variant, and answers typed on phones bring typographic quotes, NBSP and zero-width characters nobody sees.

## What Changes

- The gap-fill check compares the student's string and each accepted answer after the same normalisation: base rules for every language and rules per language from configuration (answers R4, R5).
- Rule sets and the case-folding locale are configured per language under `teachdash.answers.normalisation.languages.<code>`; a bad rule name or locale stops the start (answers R5). Defaults ship for `en` (no extra rules) and `ru` (`yo-fold`, `strip-stress`, `decimal-comma`).
- `AnswerContext` gets the normalisation of the course (bound to its instruction and target language), so the check needs no change of the `GapFillItemType` constructor.
- answers R3 (exact comparison) is replaced by R4. Its scenarios S3 and S4, which asserted the exact comparison, are reworded and move to R4-S3 and R4-S4. Stored answers, payloads and results views are unchanged; stored results are not re-checked.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answers`: R3 (exact match) is removed and replaced by new R4 (the gap-fill check after normalisation, with the rules and what stays different; R3-S1 to R3-S4 move to R4-S1 to R4-S4) and new R5 (per-language configuration). Reason for removing instead of modifying: the delta validator requires a modified requirement to keep its scenario titles, and R3-S3 and R3-S4 ("The comparison is raw", "compared exactly") would be wrong titles. Two requirements in the reserved range R4-R5.

## Out of scope

Latin/Cyrillic look-alikes, NFKC, hyphen versus space, spelling variants, contractions, typo tolerance, a per-gap strict flag (decision 10); other item types (label-pictures, numeric); re-checking stored results; any frontend change; a Flyway migration (none).

## Impact

- Backend: `items/domain/gapfill/GapFillItemType`, `items/domain/AnswerContext` (two fields), `answers/domain/AnswerService` and `AnswerRepository` (one course-language read), a new normalisation package, one `@ConfigurationProperties` record, `application.properties`.
- No API shape change, no migration, no dependency, no frontend.
