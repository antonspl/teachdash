# Design

## Context

See proposal.md. Items hold a registered type (`ItemType<P>`, collected by `ItemTypeRegistry`); `ItemPayloadValidator` reads the payload map into the type's record with a strict Jackson mapper, runs Bean Validation, and calls `extraChecks` only when Bean Validation passed. `theory` and `free-text` are existing types with one text field and raw storage. This change adds `link` in the same way.

## Goals / Non-Goals

**Goals:**
- A payload with a strictly checked http or https URL, a title and an optional note.
- A student projection with the same three fields.

**Non-Goals:**
- Fetching, previewing or checking the URL, answer checking, the student endpoint (#125), the editor, punycode conversion, IPv6 hosts.

## Decisions

**D1. Plug-in.** `items/domain/link/LinkItemType` (`@Component`, code `link`, `payloadClass` `LinkPayload`), the records `LinkPayload(String url, String title, String note)` and `LinkStudentView(String url, String title, String note)`. `LinkPayload.title` is the link's own title and has nothing to do with the item's `title` of the envelope. No controller, service, repository or registry change; no Flyway migration (V17 has no type enum), no new error code, no change to the `items` spec (Clarification 1).

**D2. Where each rule lives.**
- Bean Validation on `LinkPayload`: `url` is `@NotBlank @Size(max = 2000)` plus the URL constraint of D3; `title` is `@NotBlank @Size(max = 200)`; `note` is a small constraint in `common/validation/` that is violated by a present blank value (`null` is valid) and reported as `REQUIRED`, plus `@Size(max = 1000)`. The field-error reduction gives one error per field with the order `REQUIRED` > `TOO_LONG` > `INVALID_FORMAT`, so blank is checked before length everywhere, as the numeric `unit` (numeric R2-S5): 2001 spaces in `url`, 201 in `title` and 1001 in `note` are `REQUIRED`; a value over 2000 with a space is `TOO_LONG`. Blank is `String.isBlank` (`Character.isWhitespace`; U+00A0 and U+200B count as non-blank, items R5). The URL constraint treats `null` as valid (the `@NotBlank` reports it) and does not run its check on a blank value.
- Note (Clarification 4): `null` is dropped, a present blank note is `REQUIRED`, as the numeric `unit`; unlike `unit` it is a Bean Validation constraint, not an `extraChecks` rule, so the blank rule comes before the length and every error is reported together. There is no `extraChecks` rule (the default stays).
- `title` and `note` are stored as sent (no trim, no `@Title` rule), like the sort titles.
- Wrong JSON types (`INVALID_TYPE`), unknown properties (`UNKNOWN_FIELD` at `payload`), NUL and lone surrogates (`INVALID_FORMAT` at `payload`) come from the generic pipeline (items R2). No `rejectedValue` is ever returned, so the URL is not echoed.

**D3. The URL check.** A reusable constraint in `common/validation/` (for example `@HttpUrl` with its validator), a plain string scan with no `java.net.URI` or `URL` parsing, so a host like `a_b.com` is accepted and nothing is resolved or fetched. In this order, a value is valid only if:
1. It has no backslash and no character that is whitespace (`Character.isWhitespace` or `Character.isSpaceChar`), a control character (`Character.CONTROL`, for example U+0085) or a format character (`Character.FORMAT`, for example U+200B or U+E0001) anywhere, walking code points, so no trimming is ever needed and a stored URL is the sent string.
2. It starts with `http://` or `https://`, the scheme ASCII case-insensitive (a character such as U+017F is not an "s"). `javascript:`, `data:`, `ftp:`, `mailto:`, `//host`, a bare host and `https:/x` fail here.
3. The authority is the text after "//" up to the first "/", "?" or "#". It contains no "@" (no userinfo); an "@" in the path, query or fragment is allowed.
4. The host is the authority up to the first ":"; it must be non-empty. Any other characters except those of step 1 are accepted, also non-ASCII and "_" (`пример.рф`, `a_b.com` are valid), with no punycode conversion.
5. If a ":" follows the host, the port after it is ASCII digits `0-9` only, with no leading zero and a value from 1 to 65535 (an empty port, `0`, `00080`, `000000`, `70000`, Arabic-Indic digits, a second ":" and any other character fail).
6. A path, query and fragment may follow, with any characters allowed by step 1.

Consequence: an IPv6 literal such as `https://[::1]/` is rejected (its host ends at the first ":" and the port is not digits); the engineer confirmed it, and R2-S6 pins it.

**D4. Student projection.** `studentView` returns a new `LinkStudentView` record built field by field (an allowlist, key order `url`, `title`, `note`), annotated `@JsonInclude(NON_NULL)` so `note` is absent when not stored and no `null` value is ever serialised. It throws `IllegalStateException` with a fixed message on corrupt data (a `null` payload, `null` `url` or `null` `title`), without a stored value in the message; stored payloads are always validated, so this only catches corrupt data. Not wired to any endpoint (#125).

**D5. Limits, size and outgoing requests.**
- No new count limit: the limit of 50 items per part (items R1) applies. No payload byte limit: the limits of 2000, 200 and 1000 code units bound a payload to 3200 UTF-16 units, at most about 20 KB fully escaped as `\uXXXX`, far under the 1 MB `request_body max_size` of Caddy on `/api/*` (infra/Caddyfile) (Clarification 5).
- The backend never fetches the URL: no preview, no outgoing request to a teacher-given URL, no DNS lookup (the check of D3 parses nothing through the network classes). It never logs the URL, the title or the note (constitution section 5) (Clarification 9).

**D6. Teacher scoping and languages.** Unchanged: every query on items is scoped by the current teacher (constitution section 8). R1-S7 checks link add and edit with another teacher; the course, lesson and part levels are covered by items R1-S6 and R1-S7 (Clarification 7). Content is plain Unicode text; scenarios use English and Russian, including a Cyrillic host (constitution section 9), and no language is hard-coded.

## Risks / Trade-offs

- [A stored URL is opened by the client: it must be a safe scheme] -> The check admits only `http` and `https`, so `javascript:` and `data:` can never be stored; the client still opens the link with `rel="noopener noreferrer"` (client concern, not in this change).
- [Hosts are only checked for being non-empty and free of the characters of step 1: `https://a..b`, `https://-.com` and a host with other odd characters (for example `%`, `!`, `<`) pass] -> Accepted (Clarification 2: no dependence on host parsing); the link may not work, which is the teacher's to fix.
- [A Cyrillic host is stored as sent, not as punycode] -> Accepted (Clarification 2); browsers convert it.
- [Rejecting every format character also rejects ZWJ and ZWNJ (Persian and Indic IRIs, emoji ZWJ sequences); unassigned and private-use code points are accepted] -> Accepted for the en and ru scope.
- [IPv6 literal hosts are rejected] -> Accepted (pinned in R2-S6).
- [The 2000-unit limit counts UTF-16 units, so a long percent-encoded or Cyrillic URL has less room] -> Accepted.
- [A rollback after use leaves `link` rows with an unknown type] -> Accepted; the rows stay inert.

## Migration Plan

None: no Flyway migration. Existing items are unchanged and the new type is additive; rollback is the previous version.
