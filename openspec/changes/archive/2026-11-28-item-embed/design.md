# Design

## Context

See proposal.md. Items hold a registered type (`ItemType<P>`, collected by `ItemTypeRegistry`); `ItemPayloadValidator` reads the payload map into the type's record with a strict Jackson mapper, runs Bean Validation, and calls `extraChecks` only when Bean Validation passed. The `video` type (item-video, PR #257) is the model: this change adds `embed` in the same way and reuses `common/validation/HttpUrl` and the public static `HttpUrlValidator.hasForbiddenCharacter`. The title is required (`@NotBlank`), so `NotBlankIfPresent` is not used. This branch is stacked on `item-video`, which is stacked on `item-link`, and must merge after both.

## Goals / Non-Goals

**Goals:**
- A payload with a strictly checked url of one of two allowlisted providers and a required title.
- A student projection with the embed data only: provider, embed id, title.

**Non-Goals:**
- Other providers, fetching or previewing the embed, the iframe and its attributes, answer checking, progress, the student endpoint (#125), the editor.

## Decisions

**D1. Plug-in.** `items/domain/embed/EmbedItemType` (`@Component`, code `embed`, `payloadClass` `EmbedPayload`), the records `EmbedPayload(String url, String title)` and `EmbedStudentView(String provider, String embedId, String title)`. `EmbedPayload.title` is the embed's own title, not the item's `title` of the envelope. No controller, service, repository or registry change; no Flyway migration (the `items.type` column has no per-type check), no new error code, no change to the `items`, `item-link` or `item-video` specs, no change to a shared class except the extraction in D3.

**D2. Where each rule lives.**
- Bean Validation on `EmbedPayload`: `url` is `@NotBlank @Size(max = 2000) @HttpUrl` plus the embed constraint of D3 (one rule per URL field: `HttpUrl` is reused); `title` is `@NotBlank @Size(max = 200)`. The field-error reduction gives one error per field with the order `REQUIRED` > `TOO_LONG` > `INVALID_FORMAT`, so blank is checked before length: 2001 spaces in `url` and 201 in `title` are `REQUIRED`; a value over 2000 that is not an allowed embed url is `TOO_LONG`. Blank is `String.isBlank` (U+00A0 is non-blank, as items R5). `HttpUrl` and the embed constraint treat `null` and a blank value as valid (`@NotBlank` reports them).
- `title` is stored as sent (no trim, no `@Title` rule). There is no `extraChecks` rule.
- Wrong JSON types (`INVALID_TYPE`), unknown properties, `answer` and `progress` among them (`UNKNOWN_FIELD` at `payload`), NUL and lone surrogates (`INVALID_FORMAT` at `payload`) come from the generic pipeline (items R2). No `rejectedValue` is ever returned, so the url is not echoed.

**D3. The provider check.** A constraint (for example `@EmbedUrl`) with its validator in `items/domain/embed/`, reported as `INVALID_FORMAT`, calling one parser, `EmbedUrlParser`, a plain string scan with no `java.net.URI` or `URL` parsing and no network class (as `YoutubeUrlParser`). The URL scanning that `YoutubeUrlParser` and `EmbedUrlParser` share (scheme check, authority split, ASCII-only case folding, fragment drop, query split into raw pairs) lives in one helper in `common/validation` that both call; the YouTube behaviour is unchanged. The parser is self-contained: it does not rely on `HttpUrl` having run, and returns "no match" (an empty result with the provider and the id) for anything that is not exactly an accepted form, so `studentView` can call it alone. It first applies the character rules of `HttpUrl` through `HttpUrlValidator.hasForbiddenCharacter` (one rule, so `studentView` never serves a url that validation would refuse). A url matches only if:
1. It starts with `http://` or `https://` (ASCII case-insensitive). The authority is the text up to the first "/", "?" or "#". It has no "@" and no ":" (no userinfo, no port). It equals, ASCII case-insensitively and as a whole (never by suffix), the host of one provider (step 3).
2. The fragment (after the first "#") is dropped and ignored. The rest is the path and the optional query (after the first "?").
3. Per provider:
   - **wordwall**: hosts `wordwall.net` and `www.wordwall.net`; the path is exactly `/embed/<ID>`, optionally preceded by one language segment, `/<lang>/embed/<ID>`, where `<lang>` is `[a-z]{2}` or `[a-z]{2}-[a-z]{2}` in lower case (`/ru/embed/<ID>`, `/en/embed/<ID>`, `/pt-br/embed/<ID>`); upper case (`/RU/`), three letters (`/rus/`), two segments (`/ru/en/embed/`) and an empty segment (`//embed/`) fail; the student view is unchanged: it carries `embedId` only and the iframe template stays `wordwall.net/embed/<ID>` (D5); ID is exactly 32 characters of `[0-9a-f]` (lower case); the query is ignored (`themeId`, `templateId`). A share link `/resource/<n>/<slug>` does not match: its number is not the embed id, so the teacher pastes the url of the embed code.
   - **learningapps**: hosts `learningapps.org` and `www.learningapps.org`; the path is exactly `/watch` (case-sensitive); the query has exactly one parameter named `app` (any pair named `app`, with or without `=` (`?app`, `?app=1234&app`, `?app=1234&app=`), besides the first is a mismatch; a lone `?app` has no id and fails); ID matches `[A-Za-z0-9]{4,32}`; other parameters are ignored, so `watch?v=<ID>` (a share link, no `app`) does not match.
   - The id bounds (Wordwall 32 lowercase hex, LearningApps 4-32 letters and digits) are not from official sources; they and the Wordwall language-segment format are confirmed or corrected in the manual check (tasks 4.1).
4. No further segment and no trailing slash. The ID is compared as is (no percent-decoding), so `%20`, Cyrillic and accented letters fail. Query names are matched raw (`%61pp` is not `app`), only `&` separates pairs (`;` does not); empty pairs (`&&`, `?&app=1234`) are ignored. The query starts at the first `?` before any `#`: `watch#?app=1234` has no query and fails, `watch?app=1234#v=2` passes. The host is matched exactly: a trailing dot (`wordwall.net.`) or an empty authority (`https:///embed/...`) fails; path segments are case-sensitive (`/Watch`, `/EMBED/`, `/Embed/` fail). Matching is not the browser's own parsing, which is safe because the student view uses the id the parser returned, never the raw url.
5. Host and scheme matching fold ASCII case only: U+0430 (a Cyrillic "а") and U+017F (a long s) do not match `a` and `s` (no locale-dependent `toLowerCase`).

Rejected by these rules: `drive.google.com`, `docs.google.com` and any other host, `miro.com`, `youtube.com`, lookalike hosts, subdomains other than the listed `www.`, other providers and every other path of an allowed host.

**D4. Student projection.** `studentView` returns an `EmbedStudentView` built field by field (an allowlist, key order `provider`, `embedId`, `title`). Every field is always present for a valid payload, so no `NON_NULL` annotation is needed; the serialised view has no `null` (corrupt data throws, below). The application mapper does not sort properties, so the record component order is the key order. `provider` is "wordwall" or "learningapps". The title is returned as stored. The raw url is never part of the view. `studentView` calls the same `EmbedUrlParser` as the validation and throws `IllegalStateException` with one fixed message (the same for every case) on corrupt data (a `null` payload, a `null` url, a `null` title, a url that no longer parses, a forbidden character outside the id), without a stored value in the message and with no cause chained. Stored payloads are always validated, so this only catches corrupt data or a future change of the rules. Not wired to any endpoint (#125).

**D5. Frontend iframe templates.** For the later frontend issue (not part of this change, not tested here): the frontend builds the iframe `src` from the view with a fixed template per provider and never from user text: wordwall `https://wordwall.net/embed/<embedId>`, learningapps `https://learningapps.org/watch?app=<embedId>`. The templates are not verified on the providers' official pages; task 4.1 and the frontend issue confirm them, with the `sandbox` and `allow` attributes. The frontend issue must also configure the CSP `frame-src` for the two hosts (none is configured under `infra/` today).

**D6. Limits, size and outgoing requests.**
- No new count limit: the limit of 50 items per part (items R1) applies. No payload byte limit: 2000 plus 200 UTF-16 units are at most about 14 KB fully escaped as `\uXXXX`, far under the 1 MB `request_body max_size` of Caddy on `/api/*` (infra/Caddyfile).
- The backend never fetches the url: no oEmbed, no thumbnail, no existence or sharing check, no DNS lookup. It never logs the url or the title (constitution section 5).

**D7. Providers and constitution section 10.** Two clauses apply. Google Drive is not on the allowlist: section 10 says the browser reaches files only through the app's own domain and uses no direct links to third-party storage, and Drive is that; PDFs come with own-domain upload (#55), and `drive.google.com` and `docs.google.com` are rejected hosts. Wordwall and LearningApps are "other external services the browser must reach", which section 10 requires to be checked for access from Russia and the EU before they are chosen. The researcher had no Russian vantage point (inferred: no block reports for either). Miro is excluded (blocks Russia by IP since 2026-10-15). The constitution is not changed in this PR; instead the tasks have a hard manual step before the final review (tasks 4.1): the engineer checks each provider's embed from a Russian fixed-line connection and from the EU, confirms the real id formats and the iframe templates, and records the result in the PR; a provider that fails is removed from the allowlist, with its scenarios and tests, before the final review. A provider is added later only after the same check.

**D8. Teacher scoping and languages.** Unchanged: every query on items is scoped by the current teacher (constitution section 8). R1-S7 checks embed add and edit with another teacher; the course, lesson and part levels are covered by items/R1-S6 and items/R1-S7. Content is plain Unicode text; scenarios use English and Russian titles (constitution section 9), and no language is hard-coded.

## Risks / Trade-offs

- [Access from Russia and the EU is not proven for the two providers] -> The hard manual check in tasks section 4; a failing provider is removed in this PR.
- [The id bounds and the language-segment format are guesses] -> Confirmed or corrected in 4.1; a real id outside the bounds is rejected until then.
- [A provider may change its embed url forms] -> A valid new form is rejected until the parser is extended; the teacher can use a `link` item. Accepted.
- [A stored `embed` url that later stops parsing breaks the student view] -> It throws `IllegalStateException` (R1-S10) rather than serving a wrong id; the rules only widen in normal use. If a provider is removed from the allowlist, its stored items throw the same way until deleted; accepted before the first release (no teachers besides the owner's account).
- [A rollback after use leaves `embed` rows with an unknown type] -> Accepted; the rows stay inert.

## Migration Plan

None: no Flyway migration. Existing items are unchanged and the new type is additive; rollback is the previous version. Merge order: #256 (`item-link`), #257 (`item-video`), then this PR.
