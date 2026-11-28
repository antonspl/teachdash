# Proposal

## Clarifications

Issue #226. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Payload shape? | `{url, title, note?}`. `title` is the payload's own title, distinct from the item's `title` (the spec says so). Content only, no answer. |
| 2 | Rules of `url`? | Required (missing, `null` or blank is `REQUIRED`), at most 2000 UTF-16 code units (`TOO_LONG`), stored exactly as sent, never trimmed. Any whitespace, control or format character anywhere is `INVALID_FORMAT`. The scheme is `http` or `https`, ASCII case-insensitive, followed by "//"; anything else (`javascript:`, `data:`, `ftp:`, `mailto:`, `//host`, a bare host, `https:/x`) is `INVALID_FORMAT`. A host is required and non-empty; userinfo (`user@host`) is rejected; an optional port 1-65535; a path, query and fragment are allowed. Non-ASCII (Cyrillic) hosts and paths are accepted as sent, with no punycode conversion. `https://a_b.com` is accepted (the check does not depend on `java.net.URI` host parsing). Error responses never echo the value. |
| 3 | Rules of `title`? | Required (missing, `null` or blank is `REQUIRED`), at most 200 (`TOO_LONG`), stored as sent (like the sort titles, not the item-level `@Title` rule). |
| 4 | Rules of `note`? | Optional; absent or `null` means no `note` key. A blank note follows the rule of the existing optional text fields in item payloads (the numeric `unit`): present and blank is `REQUIRED`, checked before the length (1001 spaces are `REQUIRED`). At most 1000 (`TOO_LONG`). The choice is stated in the design. |
| 5 | Count and size limits? | No new count limit (the items limit of 50 per part applies) and no payload byte limit; the design says so. |
| 6 | Student view? | The allowlist `{url, title, note?}`, no `null` values, `note` absent when not stored. Corrupt data (a `null` payload, `url` or `title`) throws `IllegalStateException` with a fixed message and no stored value. |
| 7 | Teacher scoping? | One scenario, "another teacher cannot add or edit a link item" (404, nothing changed), as item-sort R1-S6. The course, lesson and part levels are covered by items R1-S6 and R1-S7. |
| 8 | Languages? | Scenarios with English content and with Russian content (a Cyrillic title and note, a Cyrillic host such as пример.рф). |
| 9 | Outgoing requests and logs? | The backend never fetches the URL (no preview, no outgoing request) and never logs it (constitution section 5). Stated in the design (D5) and here, with no scenario. |
| 10 | Scenario outline? | R1: add in English with a note, add in Russian with a Cyrillic host, raw storage, no note when missing or `null`, edit replaces the payload (version 2), a bad edit changes nothing, another teacher gets 404, the student view allowlist, the serialised view in English and Russian without `null`, corrupt data throws. R2: limits accepted in both languages, `url` REQUIRED and TOO_LONG, scheme accepted and rejected, host and port, userinfo, whitespace, control and format characters, `title` rules, `note` rules, wrong JSON types, unknown properties, errors sorted by field, NUL and lone surrogate. |

## Research angles

The engineer agreed on this conclusion: the closest type is `theory` (items R5, one text field with limits and raw storage); no URL validation exists in the code, so this change adds a reusable check.

- **Plug-in point.** A new `@Component` `items/domain/link/LinkItemType` implements `ItemType<LinkPayload>` (code `link`), with the records `LinkPayload` and `LinkStudentView`, as `FreeTextItemType` does. `ItemTypeRegistry` collects it by injection; no controller, service or registry change. The `items.type` column (V17) has no per-type check, so no migration.
- **Optional blank text.** The numeric `unit` is the existing optional text field: absent or `null` is accepted and dropped, present and blank is `REQUIRED`, checked in `extraChecks`. `note` follows it (Clarification 4).
- **Tests.** `items/api/LinkItemTest` (R1 REST scenarios), `items/api/LinkPayloadTest` (R2) and `items/domain/link/LinkItemTypeTest` (unit scenarios), as for free-text.

## Why

A teacher often wants to point students to something outside the platform: a video, an article, a dictionary page. The items core holds registered types; this change adds `link`: a URL (http or https only), a title and an optional note, stored as structured JSON, with a student view of the same three fields. The URL check is strict, so a stored link can never be a `javascript:` or `data:` URL.

## What Changes

- New item type `link` with the payload `{url, title, note?}`, added and edited through the existing item endpoints (items R1, R4).
- Limits and per-field validation (design D2), reported with the existing error codes.
- A reusable URL check in `common/validation/`.
- `LinkItemType.studentView`: an allowlist projection `{url, title, note?}`. No endpoint uses it yet (#125).
- The backend never fetches the URL and never logs it. No new count limit, no payload byte limit.
- No migration, no new error code, no change to the `items` spec, no change to a shared class.

## Capabilities

### New Capabilities
- `item-link`: R1 (a teacher adds and edits a link item, and the student view shows the url, the title and the note) and R2 (limits and validation of the payload).

### Modified Capabilities
None.

## Impact

- Backend: new `items/domain/link/LinkItemType`, `LinkPayload` and `LinkStudentView`, and a URL constraint in `common/validation/`. No controller, service, repository or registry change.
- Tests: `items/api/LinkItemTest` (R1-S1 to R1-S7), `items/api/LinkPayloadTest` (R2-S1 to R2-S14), `items/domain/link/LinkItemTypeTest` (unit scenarios R1-S8 to R1-S10) and a helper `items/support/LinkPayloads`.
- No new dependency, no migration, no new error code, no change to security configuration or Caddy.

## Out of scope

- A preview of the page, a check that the URL is reachable, any outgoing request to a teacher-given URL.
- Checking a student's answer (there is none) and the student read endpoint (#125).
- The editor, rendering or opening the link, punycode conversion, IPv6 hosts, a count limit per part other than the items one, a payload byte limit.
- Any change to the generic item rules, the item envelope or the other item types.
