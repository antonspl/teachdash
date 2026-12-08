# Normalise gap-fill answers before comparing them

## Clarifications

Source: issue #127 and its Clarify comment. The engineer's decisions, as given:

1. Gap-fill answers (answers R3, today exact match) are compared after normalisation. The same normalisation is applied to the student's string and to each accepted answer, then compared. Answer and payload are still stored raw.
2. Rule sets come from configuration, one per language. The check applies the rule sets of both course languages (instruction and target; a course with no target uses the instruction language only). Union of rules, applied in one fixed order defined in code, independent of config order.
3. The first version focuses on `en` and `ru`, but adding a language must be easy: a new language with existing rules needs config only, no code. A language with no config entry gets the base rules only. No language codes are hard-coded (constitution section 9).
4. Base rules (every language, always on): Unicode NFC; invisible characters (NBSP, narrow/thin and other Unicode spaces count as a space; zero-width characters U+200B-U+200D and U+2060, soft hyphen U+00AD and BOM U+FEFF are removed); trim and collapse inner whitespace; case folding; typographic quotes, apostrophes and dashes equal the plain ones (’ ‘ = ', « » “ ” „ = ", – — ‐ ‑ − = -); trailing end-of-answer punctuation . ! ? … is ignored (inner punctuation stays); decimal separator: a token that is a number written with ',' or '.' between digits is equal either way ('0,5' = '0.5'), but a comma between digit groups that looks like a thousands separator ('1,000') stays as written.
5. Language-specific rules for `ru`: ё = е (also Ё, after case folding) and the combining stress mark U+0301 is removed.
6. Case folding uses a per-language locale from config. With two languages the target language's locale wins, else the instruction language's.
7. Accepted answers of a gap that become equal after normalisation are allowed; item-gap-fill validation is unchanged (the raw duplicate rule stays).
8. Stored results are not re-checked; only new submits use normalisation (only test data exists). The results views (answers R8, R9) are unchanged and show accepted answers raw.
9. Not in scope: Latin/Cyrillic look-alikes, NFKC, hyphen versus space, spelling variants, contractions, typo tolerance, a per-gap strict flag.

Open details the writer did not decide (for the main agent to confirm or overrule; each is the narrowest reading of the decision above and is marked in design.md):

- Q1. What "looks like a thousands separator" means exactly (design decision 6).
- Q2. When the target language has no config entry, which locale folds the case (design decision 5).
- Q3. "Case folding" is Java lower-casing with the locale, so ß is not folded to ss (design decision 4).
- Q4. A string that is empty after normalisation (for example ".") equals no accepted answer, keeping the blank rule of R3 (design decision 4).

## Research

- **Code (researcher).** The check is `GapFillItemType.check`, an exact `contains`, called from `AnswerService.submit` through `AnswerContext`, which carries no languages. Course languages are `courses.instruction_language` (not null) and `target_language` (nullable). Typed config follows `MediaCleanupProperties` (a `@ConfigurationProperties` record whose compact constructor throws on a bad value, so startup fails). `common/validation/Normalize` (titles, search) is a different thing and stays separate. Only gap-fill compares text today; label-pictures (typed) and numeric may reuse the normaliser later (no scope).
- **Web (researcher).** Memrise typing-tests guide; Unicode UAX #15 (NFC, not NFKC). Turkish dotted i and German ß are why the locale is per language; in Java always pass an explicit `Locale` and apply NFC again after lower-casing.

## Why

A student who types "Cat", "cat." or "елка" for "ёлка" is marked wrong today, because the check is character by character. Teachers cannot list every harmless variant, and answers typed on phones bring typographic quotes, NBSP and zero-width characters nobody sees.

## What Changes

- The gap-fill check compares the student's string and each accepted answer after the same normalisation: base rules for every language and rules per language from configuration (answers R4, R5).
- Rule sets and the case-folding locale are configured per language under `teachdash.answers.normalisation.languages.<code>`; a bad rule name or locale stops the start (answers R5). Defaults ship for `en` (no extra rules) and `ru` (`yo-fold`, `strip-stress`).
- `AnswerContext` gets the course's instruction and target language so the check can pick the rule sets.
- answers R3 (exact comparison) is replaced by R4. Its scenarios S3 and S4, which asserted the exact comparison, are reworded and move to R4-S3 and R4-S4. Stored answers, payloads and results views are unchanged; stored results are not re-checked.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answers`: R3 (exact match) is removed and replaced by new R4 (the gap-fill check after normalisation, with the rules and what stays different; R3-S1 to R3-S4 move to R4-S1 to R4-S4) and new R5 (per-language configuration). Reason for removing instead of modifying: the delta validator requires a modified requirement to keep its scenario titles, and R3-S3 and R3-S4 ("The comparison is raw", "compared exactly") would be wrong titles. Two requirements in the reserved range R4-R5.

## Out of scope

Latin/Cyrillic look-alikes, NFKC, hyphen versus space, spelling variants, contractions, typo tolerance, a per-gap strict flag (decision 9); other item types (label-pictures, numeric); re-checking stored results; any frontend change; a Flyway migration (none).

## Impact

- Backend: `items/domain/gapfill/GapFillItemType`, `items/domain/AnswerContext` (two fields), `answers/domain/AnswerService` and `AnswerRepository` (one course-language read), a new normalisation package, one `@ConfigurationProperties` record, `application.properties`.
- No API shape change, no migration, no dependency, no frontend.
