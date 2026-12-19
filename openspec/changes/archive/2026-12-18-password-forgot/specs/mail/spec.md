## MODIFIED Requirements

### Requirement: R3 Templates follow the recipient's language with an en fallback, enqueue validates its input, a recipient gets at most 5 mails an hour, and nothing sensitive is logged
`MailLocale.of` SHALL give `ru` for `ru` (trimmed, any case), else `en`; a missing template falls back to `en`. `enqueue` SHALL refuse with `IllegalArgumentException`, writing nothing and using no slot: no `en` template, a missing parameter, a recipient not one address, a subject with CR or LF. The 6th mail to one address in an hour SHALL fail with 429 `RATE_LIMITED`, save a self-service reset mail (accounts R18). Logs and `last_error` SHALL carry no address, subject, body, link or parameter.

#### Scenario: mail/R3-S1 The locale picks the template language and a missing language falls back to en
- **GIVEN** a template present in `en` and `ru`, and another present in `en` only
- **WHEN** each is enqueued with locale `ru` and with locale `en`
- **THEN** the first template renders in Russian for `ru` and in English for `en`; the second renders in English for both; Cyrillic text in subject and body arrives intact

#### Scenario: mail/R3-S2 MailLocale maps the native language to ru or en
- **GIVEN** native languages `ru`, `RU`, ` ru ` (padded), `en`, `de`, `ru-RU`, an empty string, a blank string and none
- **WHEN** `MailLocale.of` is called for each
- **THEN** `ru`, `RU` and ` ru ` give `ru`; every other value in the list, including `ru-RU`, blank and none, gives `en`

#### Scenario: mail/R3-S3 An unknown template or a missing parameter is refused and nothing is written
- **GIVEN** the test profile, a template that needs `{name}` and another name with no file
- **WHEN** a mail to `anna@example.com` is enqueued for the unknown template, and for the known one without the `name` parameter, then five valid mails to `anna@example.com`
- **THEN** each refused call throws `IllegalArgumentException` and wrote no job; the five valid mails are accepted, so the refused calls used no throttle slot

#### Scenario: mail/R3-S4 The sixth mail to one address within an hour is refused with 429 and writes no job
- **GIVEN** the test profile and five mails enqueued to `anna@example.com`, then a mail to `ANNA@Example.com`, and a mail to `ben@example.com`
- **WHEN** each is enqueued, the clock being 10 minutes after the first
- **THEN** the mail to `ANNA@Example.com` throws 429 `RATE_LIMITED` with `Retry-After` 3000 seconds and wrote no job; five jobs exist for `anna@example.com` and the mail to `ben@example.com` was accepted

#### Scenario: mail/R3-S5 The throttle window ends after an hour
- **GIVEN** five mails enqueued to one address at the start of the window and a sixth refused
- **WHEN** the clock is moved to one hour minus one second after the first mail and the address is tried again, then to exactly one hour
- **THEN** the first try is refused with `Retry-After` 1 second and the second is accepted and starts a new window

#### Scenario: mail/R3-S6 No log line, metric tag or last_error carries the address, subject, body, link or parameters
- **GIVEN** log output captured, a template with a link parameter `https://teachdash.test/set-password?t=secret-token-123`, recipient `anna.secret@example.com`, and jobs that send, fail temporarily, fail permanently and are throttled, the failures raised with an exception message holding that text
- **WHEN** the worker runs them
- **THEN** no log line, no `last_error` and no metric tag contains the address, the subject, the body, the link or the token; the mail log lines carry the job id and the template name

#### Scenario: mail/R3-S7 An invalid recipient or a subject with a line break is refused and writes nothing
- **GIVEN** the test profile, a template whose subject is `{title}`, and recipients `anna@example.com\nBcc: x@example.com`, `a@example.com, b@example.com`, an empty string, `not-an-address` and none
- **WHEN** a mail is enqueued to each, then to `anna@example.com` with `title` set to `Hi\r\nBcc: x@example.com`, then five valid mails to `anna@example.com`
- **THEN** each of the six refused calls throws `IllegalArgumentException` and wrote no job; the five valid mails are accepted, so the refused calls used no throttle slot

#### Scenario: mail/R3-S8 Placeholders are replaced in one pass and a body may hold newlines
- **GIVEN** a template `Hello {name}, {link}` and parameters `name` = `{link}` and `link` = `https://teachdash.test/x`, and a parameter whose value holds `{unknown}` and a newline
- **WHEN** the template is rendered
- **THEN** the rendered text is `Hello {link}, https://teachdash.test/x` (the value `{link}` is not replaced again), a value holding `{unknown}` keeps it literally, and the newline in a body value is kept
