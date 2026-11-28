# Proposal

## Clarifications

Issue #228. This PR is stacked on branch `item-link` (PR #256, not merged): it uses `common/validation/HttpUrl`, `HttpUrlValidator` and `NotBlankIfPresent` from that PR, and must merge after #256. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Which providers? | Constitution section 10: YouTube is the only embedded video host; every other video URL is a plain `link` item. The allowlist is YouTube only. VK Video and Rutube are not added. Follow-up note: adding them needs a section 10 change after checking access from Russia and the EU. |
| 2 | Payload shape? | `{url, title?}`, stored exactly as sent (never trimmed). Content only, no answer. |
| 3 | Rules of `url`? | Required, at most 2000, all `HttpUrl` rules of item-link R2 (one rule per URL field: reuse `HttpUrl`), and additionally a YouTube parse (`INVALID_FORMAT` otherwise). Host: ASCII case-insensitive, matched exactly (not by suffix), one of `youtube.com`, `www.youtube.com`, `m.youtube.com`, `youtube-nocookie.com`, `www.youtube-nocookie.com`, `youtu.be`; no port. Paths: `/watch?v=ID` (youtube hosts), `youtu.be/ID`, `/shorts/ID`, `/embed/ID`, `/live/ID`. ID is exactly 11 characters of `[A-Za-z0-9_-]`. Reserved ids `videoseries` and `live_stream` (exact, case-sensitive) are rejected as ids in every path form. Host and scheme matching fold only ASCII case. Paths per host: `/watch?v=`, `/shorts/` and `/live/` on `youtube.com`, `www.youtube.com`, `m.youtube.com` only; `/embed/` on those three and on `youtube-nocookie.com`, `www.youtube-nocookie.com`; `youtu.be/ID` on `youtu.be` only. A trailing slash is rejected. Query names are matched raw (no percent-decoding), only `&` separates pairs. Rejected: `music.youtube.com`, `/v/`, playlist, channel, `/@x`, watch without `v`, `/embed/videoseries`, extra path segments, a duplicate `v` parameter, lookalike hosts (`youtube.com.evil.com`, `notyoutube.com`, `youtu.be.x.com`), other providers (vimeo, rutube, vk). Other parameters (`si`, `feature`, `list`, `index`, `pp`) are ignored; the fragment is ignored. The forbidden-character check of `HttpUrlValidator` is extracted into a public static helper that the parser also uses (one rule, `HttpUrl` behaviour unchanged). |
| 4 | Start time? | From the query `start` or `t` (names exact lowercase; for each name only the first occurrence counts). A value is ASCII digits only, or `h`, `m`, `s` groups in this order, each optional, at least one, each ASCII digits (`90`, `90s`, `1h`, `2m`, `1h30s`, `1m60s` is 120, `1h2m3s`). Anything else (wrong order, a repeated unit, `+90`, non-ASCII digits, overflow, a total of 0, a total over 359999) is ignored: no error, no `startSeconds`. `start` is checked first; if its value is ignored, a valid `t` is used (the first valid one wins, `start` before `t`). |
| 5 | Rules of `title`? | Optional; absent or `null` is not stored; present and blank is `REQUIRED` (blank before length); at most 200 (`TOO_LONG`); stored as sent (`NotBlankIfPresent`, as the `link` note). |
| 6 | Student view? | `{provider: "youtube", videoId, startSeconds?, title?}`, record components exactly `[provider, videoId, startSeconds, title]`, `NON_NULL`, never the raw url. `studentView` parses with the same parser as the validation. Corrupt data (a `null` payload, a `null` url, a stored url that no longer parses) throws `IllegalStateException` with a fixed message and no stored value. |
| 7 | Warning for Russia, embed domain? | The warning to teachers about YouTube in Russia is frontend text (a frontend issue), no backend field. Which embed domain the player uses (for example `youtube-nocookie.com`) is a frontend choice within the section 10 YouTube exception. |
| 8 | Outgoing requests and logs? | The backend never fetches the URL (no oEmbed, no thumbnail) and never logs it. A design decision (D6), not requirement text. |
| 9 | Count and size limits? | No new count limit (the items limit of 50 per part applies) and no payload byte limit. |
| 10 | Scenario outline? | R1: add in English with a title, add in Russian with a Cyrillic title, raw storage (upper-case scheme and host, extra parameters kept), no title when missing or `null`, edit replaces the payload (version 2), a bad edit changes nothing (each bad payload its own request), another teacher gets 404 on add and edit; unit: the student view per URL form, the serialised view in English and Russian without the url and without `null`, the start-time forms and ignored cases, corrupt data throws. R2: limits accepted in English, Russian and emoji, `url` `REQUIRED` (also 2001 spaces) and `TOO_LONG`, the accepted forms, other hosts and lookalikes rejected, the `HttpUrl` rules apply (a short list), a bad video id, unsupported YouTube paths and a duplicate `v`, `title` `REQUIRED` and `TOO_LONG`, wrong JSON types, unknown properties, errors sorted by field, NUL and lone surrogate. |

## Research angles

One `researcher` run, agreed with the engineer, covered: YouTube URL forms, storing the raw url or the parsed id, start-time formats, YouTube status in Russia and the EU (constitution section 10), and where the warning to teachers belongs (frontend). Its conclusions are the decisions in the Clarifications above. From the code:

- **Plug-in point.** The closest type is `link` (item-link R1, R2): a new `@Component` `items/domain/video/VideoItemType` implements `ItemType<VideoPayload>` (code `video`) with the records `VideoPayload` and `VideoStudentView`; `ItemTypeRegistry` collects it by injection. No controller, service or registry change, and no migration (the `items.type` column has no per-type check).
- **URL rules.** `HttpUrl` (item-link R2) is reused unchanged for the generic URL rules; the YouTube rule is a second constraint on the same field in `items/domain/video/`, reported as `INVALID_FORMAT`.
- **Tests.** `items/api/VideoItemTest` (R1 REST scenarios), `items/api/VideoPayloadTest` (R2) and `items/domain/video/VideoItemTypeTest` (unit scenarios), as for `link`.

## Why

A teacher wants to put a video into a lesson. Video files are not uploaded (too large for the VPS volume, #55), and constitution section 10 allows exactly one embedded host, YouTube. This change adds `video`: a YouTube link with an optional title, stored as structured JSON, and a student view that carries only the embed data (provider, video id, optional start time, optional title), never the raw url. Any other video URL stays a `link` item.

## What Changes

- New item type `video` with the payload `{url, title?}`, added and edited through the existing item endpoints (items R1, R4).
- A strict YouTube check on `url` on top of the `HttpUrl` rules; limits and per-field validation (design D2), reported with the existing error codes.
- `VideoItemType.studentView`: an allowlist projection `{provider, videoId, startSeconds?, title?}`. No endpoint uses it yet (#125).
- The backend never fetches or logs the URL. No new count limit, no payload byte limit.
- No migration, no new error code, no change to the `items` or `item-link` specs, one small extraction in a shared class: the forbidden-character check of `common/validation/HttpUrlValidator` becomes a public static helper used by both it and the YouTube parser (the behaviour of `HttpUrl` is unchanged and the item-link tests stay green).

## Capabilities

### New Capabilities
- `item-video`: R1 (a teacher adds and edits a video item, and the student view shows the embed data) and R2 (limits and validation of the payload).

### Modified Capabilities
None.

## Impact

- Backend: new `items/domain/video/VideoItemType`, `VideoPayload`, `VideoStudentView`, a YouTube parser and a YouTube url constraint with its validator. The extraction in `common/validation/HttpUrlValidator` (a public static helper). No controller, service, repository or registry change.
- Tests: `items/api/VideoItemTest`, `items/api/VideoPayloadTest`, `items/domain/video/VideoItemTypeTest` and a helper `items/support/VideoPayloads`.
- Depends on PR #256 (`item-link`): must merge after it. No new dependency, no migration, no new error code, no change to security configuration or Caddy.

## Out of scope

- Other video hosts (Vimeo, VK Video, Rutube): adding one needs a constitution section 10 change after checking access from Russia and the EU. Other video URLs are `link` items.
- The warning to teachers about YouTube in Russia, the player and its embed domain (frontend).
- Fetching metadata (oEmbed, thumbnail, title), checking that the video exists, any outgoing request to a teacher-given URL.
- Uploaded video files (#55), checking a student's answer (there is none), the student read endpoint (#125).
- Playlists, channels, live chat, end time, autoplay and other player options; a count limit other than the items one; a payload byte limit.
