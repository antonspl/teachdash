# Design

## Context

See proposal.md. Items hold a registered type (`ItemType<P>`, collected by `ItemTypeRegistry`); `ItemPayloadValidator` reads the payload map into the type's record with a strict Jackson mapper, runs Bean Validation, and calls `extraChecks` only when Bean Validation passed. The `link` type (item-link, PR #256) is the model: this change adds `video` in the same way and reuses its `common/validation/HttpUrl` and `NotBlankIfPresent`. This branch is stacked on `item-link` and must merge after #256.

## Goals / Non-Goals

**Goals:**
- A payload with a strictly checked YouTube video url and an optional title.
- A student projection with the embed data only: provider, video id, optional start time, optional title.

**Non-Goals:**
- Other video hosts, fetching or previewing the video, the warning about Russia, the player and its embed domain, answer checking, the student endpoint (#125), the editor.

## Decisions

**D1. Plug-in.** `items/domain/video/VideoItemType` (`@Component`, code `video`, `payloadClass` `VideoPayload`), the records `VideoPayload(String url, String title)` and `VideoStudentView(String provider, String videoId, Integer startSeconds, String title)`. `VideoPayload.title` is the video's own title, not the item's `title` of the envelope. No controller, service, repository or registry change; no Flyway migration (V17 has no type enum), no new error code, no change to the `items` or `item-link` specs (Clarification 2).

**D2. Where each rule lives.**
- Bean Validation on `VideoPayload`: `url` is `@NotBlank @Size(max = 2000) @HttpUrl` plus the YouTube constraint of D3 (one rule per URL field: `HttpUrl` is reused unchanged, Clarification 3); `title` is `@NotBlankIfPresent @Size(max = 200)` (reported as `REQUIRED`, `null` valid, Clarification 5). The field-error reduction gives one error per field with the order `REQUIRED` > `TOO_LONG` > `INVALID_FORMAT`, so blank is checked before length: 2001 spaces in `url` and 201 in `title` are `REQUIRED`; a value over 2000 that is not a YouTube url is `TOO_LONG`. Blank is `String.isBlank` (U+00A0 is non-blank, as items R5). `HttpUrl` and the YouTube constraint treat `null` and a blank value as valid (`@NotBlank` reports them).
- `title` is stored as sent (no trim, no `@Title` rule), and a `null` title is dropped, as the `link` note. There is no `extraChecks` rule.
- Wrong JSON types (`INVALID_TYPE`), unknown properties (`UNKNOWN_FIELD` at `payload`), NUL and lone surrogates (`INVALID_FORMAT` at `payload`) come from the generic pipeline (items R2). No `rejectedValue` is ever returned, so the URL is not echoed.

**D3. The YouTube check.** A constraint (for example `@YoutubeVideoUrl`) with its validator in `items/domain/video/`, reported as `INVALID_FORMAT`, calling one parser, `YoutubeUrlParser`, a plain string scan with no `java.net.URI` or `URL` parsing and no network class. The parser is self-contained: it does not rely on `HttpUrl` having run, and returns "no match" (an empty result) for anything that is not exactly an accepted form, so that `studentView` can call it alone. A url matches only if:
1. After the scheme and "//" (checked by `HttpUrl`; the parser also requires `http://` or `https://`, ASCII case-insensitive), the authority is the text up to the first "/", "?" or "#". It has no "@" and no ":" (no userinfo, no port). It equals, ASCII case-insensitively and as a whole (never by suffix), one of `youtube.com`, `www.youtube.com`, `m.youtube.com`, `youtube-nocookie.com`, `www.youtube-nocookie.com`, `youtu.be`.
2. The fragment (after the first "#") is dropped and ignored. The rest is the path and the optional query (after the first "?").
3. On a youtube host (not `youtu.be`): the path is exactly `/watch` and the query has exactly one parameter named `v` (a second `v`, equal or not, is a mismatch), or the path is exactly `/shorts/ID`, `/embed/ID` or `/live/ID` (no further segment, so `/embed/videoseries` fails as an id of the wrong length and `/embed/ID/extra` fails). On `youtu.be`: the path is exactly `/ID`.
4. ID is exactly 11 characters of `[A-Za-z0-9_-]`, compared as is (no percent-decoding), so `%20`, Cyrillic letters and accented letters fail.
5. Other parameters are ignored (`si`, `feature`, `list`, `index`, `pp`, `t` in the validation). Only `/watch` takes the id from the query.

Rejected by these rules: `music.youtube.com` and any other subdomain, `/v/`, `/playlist`, `/channel/`, `/@x`, `/user/`, `/watch` without `v`, `/watch/ID`, lookalike hosts and other providers.

**D4. Start time.** The parser also returns `startSeconds` from the query parameter `start` or `t` (`start` wins if both are present). Accepted forms: ASCII digits only (`90`), digits and `s` (`90s`), or `h`, `m`, `s` groups in this order with digits, each at most once (`1m30s`, `1h2m3s`). The value in seconds must be from 1 to 359999. Anything else (a malformed value, an empty value, `0`, a larger value, an overflowing number) gives no start time: no error, the url stays valid. The fragment `#t=` is not read. Arithmetic is on `long` so a huge number cannot overflow into range.

**D5. Student projection.** `studentView` returns a `VideoStudentView` built field by field (an allowlist, key order `provider`, `videoId`, `startSeconds`, `title`), annotated `@JsonInclude(NON_NULL)` so an absent start time or title is not serialised and no `null` is ever serialised. `provider` is the constant "youtube". The raw url is never part of the view. `studentView` calls the same `YoutubeUrlParser` as the validation (Clarification 6) and throws `IllegalStateException` with a fixed message on corrupt data (a `null` payload, a `null` url, a url that no longer parses), without a stored value in the message. Stored payloads are always validated, so this only catches corrupt data or a future change of the rules. Not wired to any endpoint (#125).

**D6. Limits, size and outgoing requests.**
- No new count limit: the limit of 50 items per part (items R1) applies. No payload byte limit: 2000 plus 200 UTF-16 units are at most about 14 KB fully escaped as `\uXXXX`, far under the 1 MB `request_body max_size` of Caddy on `/api/*` (infra/Caddyfile) (Clarification 9).
- The backend never fetches the URL: no oEmbed, no thumbnail, no title lookup, no existence check, no DNS lookup. It never logs the URL or the title (constitution section 5) (Clarification 8).

**D7. Providers and constitution section 10.** YouTube is the only embedded host, as the section 10 exception says; every other video URL is a plain `link` item (Clarification 1). Adding VK Video, Rutube or another host later needs a section 10 change after checking access from Russia and the EU, then a new entry in the parser's host list. The warning to teachers about YouTube in Russia is frontend text (a frontend issue); the backend has no field for it. Which embed domain the player uses is a frontend choice within the section 10 exception (Clarification 7).

**D8. Teacher scoping and languages.** Unchanged: every query on items is scoped by the current teacher (constitution section 8). R1-S7 checks video add and edit with another teacher; the course, lesson and part levels are covered by items R1-S6 and R1-S7. Content is plain Unicode text; scenarios use English and Russian titles (constitution section 9), and no language is hard-coded.

## Risks / Trade-offs

- [Only YouTube is allowed, and YouTube is throttled in Russia] -> Accepted by constitution section 10: a teacher who chooses it accepts that students there may not be able to watch; the frontend warns. Other hosts stay `link` items.
- [YouTube may add new url forms, or change the id length] -> A valid new form is rejected until the parser is extended; the teacher can use a `link` item. Accepted.
- [The video may not exist, or may forbid embedding] -> The backend does not check (D6); the player shows its own error.
- [A stored `video` url that later stops parsing breaks the student view] -> It throws `IllegalStateException` (R1-S11) rather than serving a wrong video id; the rules only widen in normal use.
- [A rollback after use leaves `video` rows with an unknown type] -> Accepted; the rows stay inert.

## Migration Plan

None: no Flyway migration. Existing items are unchanged and the new type is additive; rollback is the previous version. Merge order: #256 (`item-link`) first.
