# Proposal

## Clarifications

Issue #227. This PR is stacked on branch `item-video` (PR #257), which is stacked on `item-link` (PR #256); neither is merged. It uses `common/validation/HttpUrl` and `HttpUrlValidator` (with its public static `hasForbiddenCharacter` helper from #257); the title is required (`@NotBlank`), `NotBlankIfPresent` is not used. It must merge after both. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Which providers? | Allowlist: Wordwall and LearningApps. Google Drive is dropped (fix round): constitution section 10 forbids direct links to third-party storage and Drive is that; PDFs come with own-domain upload (#55). Miro is excluded (Miro blocks Russia by IP since 2026-10-15). Google Docs and Slides (`docs.google.com`), Yandex Disk, Padlet, Canva, Quizlet and Genially are not added; `drive.google.com` and `docs.google.com` are rejected hosts. Any other provider is a plain `link` item. Follow-up: add a provider only after a constitution section 10 access check. |
| 2 | Section 10 access check? | The researcher had no Russian vantage point (inferred: no block reports for Wordwall and LearningApps). The constitution is NOT changed in this PR. Tasks get a hard step before the final review: the engineer checks each provider's embed from a Russian fixed-line connection and from the EU and records the result in the PR; a provider that fails is removed from the allowlist in this PR. The same step confirms the real id formats and the iframe templates; a failing provider is removed with its scenarios before the final review. Wordwall and LearningApps are "other external services the browser must reach" (section 10), checked before chosen. |
| 3 | Payload shape? | `{url, title}`, stored exactly as sent. Content only: no answer, no progress. |
| 4 | Rules of `url`? | Required, at most 2000, all `HttpUrl` rules (as `link`), and additionally a provider parse (`INVALID_FORMAT` otherwise). Host: ASCII case-insensitive, matched exactly. Wordwall: hosts `wordwall.net`, `www.wordwall.net`; path `/embed/<ID>` with one optional language segment before `/embed/` (`[a-z]{2}` or `[a-z]{2}-[a-z]{2}`, lower case: `/ru/embed/<ID>`, `/pt-br/embed/<ID>`; `/RU/`, `/rus/`, `/ru/en/embed/` and `//embed/` are rejected; the student view and the iframe template are unchanged), ID exactly 32 lowercase hex `[0-9a-f]{32}`; the query is ignored (`themeId`, `templateId`); share links `/resource/<n>/<slug>` are rejected (the embed id is not the resource number; the teacher pastes the url from the embed code). LearningApps: hosts `learningapps.org`, `www.learningapps.org`; path `/watch` (case-sensitive) with the query `app=<ID>`, exactly one occurrence of `app` (a duplicate is rejected), ID `[A-Za-z0-9]{4,32}`; `watch?v=<ID>` share links are rejected (like Wordwall share links); other parameters, and empty pairs (`&&`, `?&app=`), are ignored; a `#` before the `?` leaves no query. The id bounds (Wordwall 32 lowercase hex, LearningApps 4-32 letters and digits) and the Wordwall language segment are not from official sources and are confirmed in the manual check (tasks 4.1). No trailing slash, no extra segments, the fragment is ignored, no port, no userinfo, no trailing dot in the host, no empty authority, paths case-sensitive. Rejected: lookalikes (`wordwall.net.x.com`, `learningapps.org.x.com`), `drive.google.com`, `docs.google.com`, `miro.com`, `youtube.com`. |
| 5 | Rules of `title`? | Required (missing, `null` or blank is `REQUIRED`, blank before length), at most 200 (`TOO_LONG`), stored as sent. |
| 6 | Student view? | `{provider, embedId, title}` with provider "wordwall" or "learningapps"; record components exactly `[provider, embedId, title]`; never the raw url. The frontend builds the iframe `src` from a fixed per-provider template (design D5). Corrupt data (a `null` payload, a `null` url, a `null` title, a stored url that no longer parses, a forbidden character outside the id) throws `IllegalStateException` with one fixed message. |
| 7 | Outgoing requests and logs? | The backend never fetches the url and never logs it: a design decision (D6), not requirement text. |
| 8 | Count and size limits? | No new count limit (the items limit of 50 per part applies) and no payload byte limit. |
| 9 | Scenario outline? | About 24 scenarios (R1-S1 to S11, R2-S1 to S13). R1: add a LearningApps item in English; add a Wordwall item with a Cyrillic title; add on the `www` hosts; raw storage; edit replaces the payload (version 2); a bad edit changes nothing (each request its own case); another teacher gets 404 on add and edit; unit: the student view per provider and url form, the serialised view in English and Russian without the url and without `null`, corrupt data throws; an `answer` or `progress` property is `UNKNOWN_FIELD`. R2: limits accepted in English, Russian and emoji; `url` `REQUIRED` (also 2001 spaces) and `TOO_LONG`; the accepted forms; hosts outside the allowlist and lookalikes; the `HttpUrl` rules (a short list); a wrong path or id per provider (the Wordwall resource link, the LearningApps `v` share link, a duplicate `app`); `title` `REQUIRED` and `TOO_LONG`; wrong JSON types; unknown properties; errors sorted by field; NUL and lone surrogate. |

## Research angles

One `researcher` run, agreed with the engineer, covered: access to the candidate providers from Russia and the EU (with sources), the embed url forms of each provider, and the storage pattern. Conclusions are the decisions above; the access result is partial (decision 2). From the code:

- **Plug-in point.** The closest type is `video` (item-video R1, R2): a new `@Component` `items/domain/embed/EmbedItemType` implements `ItemType<EmbedPayload>` (code `embed`) with the records `EmbedPayload` and `EmbedStudentView`; `ItemTypeRegistry` collects it by injection. No controller, service or registry change, no migration.
- **URL rules.** `HttpUrl` is reused unchanged; the provider rule is a second constraint on the same field in `items/domain/embed/`, reported as `INVALID_FORMAT`, with `EmbedUrlParser` as in `YoutubeUrlParser`. The forbidden-character check is the shared `HttpUrlValidator.hasForbiddenCharacter`. The URL scanning shared with `YoutubeUrlParser` (scheme check, authority split, ASCII-only folding, fragment drop, query split into raw pairs) moves into one helper in `common/validation`; the YouTube behaviour is unchanged.
- **Tests.** `items/api/EmbedItemTest` (R1 REST scenarios), `items/api/EmbedPayloadTest` (R2) and `items/domain/embed/EmbedItemTypeTest` (unit scenarios), as for `video`.

## Why

A teacher wants an interactive exercise from a trusted service (a Wordwall game, a LearningApps task) shown inside the lesson. This change adds `embed`: an allowlisted provider url (Wordwall, LearningApps) with a title, stored as structured JSON, and a student view that carries only the provider, the embed id and the title, never the raw url. Any other provider stays a `link` item.

## What Changes

- New item type `embed` with the payload `{url, title}`, added and edited through the existing item endpoints (items R1, R4).
- A strict provider check on `url` on top of the `HttpUrl` rules; limits and per-field validation (design D2), with the existing error codes.
- `EmbedItemType.studentView`: an allowlist projection `{provider, embedId, title}`. No endpoint uses it yet (#125).
- The backend never fetches or logs the url. No new count limit, no payload byte limit.
- A manual access check of the two providers before the final review (tasks, section 4).
- No migration, no new error code, no change to the `items`, `item-link` or `item-video` specs, no change to a shared class except the extraction of the shared URL-scanning helper (the existing `HttpUrlValidator.hasForbiddenCharacter` is reused).

## Capabilities

### New Capabilities
- `item-embed`: R1 (a teacher adds and edits an embed item, and the student view shows the embed data) and R2 (limits and validation of the payload). Reserved: R1-R2 only.

### Modified Capabilities
None.

## Impact

- Backend: new `items/domain/embed/EmbedItemType`, `EmbedPayload`, `EmbedStudentView`, `EmbedUrlParser` and an embed url constraint with its validator. New helper in `common/validation` for the URL scanning shared by `YoutubeUrlParser` and `EmbedUrlParser` (`YoutubeUrlParser` is changed to call it, behaviour unchanged). No controller, service, repository or registry change.
- Tests: `items/api/EmbedItemTest`, `items/api/EmbedPayloadTest`, `items/domain/embed/EmbedItemTypeTest` and a helper `items/support/EmbedPayloads`.
- Depends on PR #256 (`item-link`) and PR #257 (`item-video`): must merge after both. No new dependency, no migration, no new error code, no change to security configuration or Caddy.

## Risks

- **Access from Russia and the EU (constitution section 10) is not proven.** The researcher had no Russian vantage point; inferred: no block reports for Wordwall and LearningApps. The constitution is not changed here. Mitigation: a hard manual check before the final review (tasks 4.1), which also confirms the real id formats and the iframe templates; a provider that fails from a Russian fixed-line connection or from the EU is removed from the allowlist, with its scenarios, in this PR.
- **The id bounds and the language segment are guesses.** Wordwall 32 lowercase hex, its optional language segment and LearningApps 4-32 letters and digits are not from official sources; a real id outside them would be rejected until 4.1 corrects the rules.
- A provider may change its embed url forms: a valid new form is rejected until the parser is extended; the teacher can use a `link` item.

## Out of scope

- Google Drive (section 10: no direct links to third-party storage; PDFs come with own-domain upload, #55), and other providers (Miro, Google Docs and Slides, Yandex Disk, Padlet, Canva, Quizlet, Genially): each needs a section 10 access check first. They are `link` items.
- The iframe, its `sandbox` and `allow` attributes and the teacher-facing warnings (frontend; its own issue, which also confirms the per-provider templates). Follow-up for that frontend issue: configure the CSP `frame-src` for the allowlisted hosts (none is configured under `infra/` today).
- Fetching metadata, checking that the embed exists or is shared, any outgoing request to a teacher-given url.
- Changing the constitution, checking a student's answer (there is none), progress, the student read endpoint (#125).
- A count limit other than the items one; a payload byte limit.
