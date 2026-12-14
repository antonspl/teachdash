Past misses to look for:
- Corrupt-payload guards without a test: a reader that should reject stored bad data, with no scenario that stores it.
- Vacuous tests: an assertion that also holds when the behaviour is wrong.
- Side effects of fixes and incomplete enumerations: a fix that breaks a neighbour, or fixes some of the places and not all.
- Answer-key leakage to the student: a view, error, log or flag that reveals the correct answer or the pairing.
- Claims about tool behaviour taken on trust: a permission rule, a linter result or a probe accepted without running it in the mode that matters (a path-limited allow that never matches; "shellcheck clean" without running shellcheck).
- Failure modes not walked: a path that calls out, waits, retries or writes, reviewed only for the success case (timeout, empty result, concurrent call, retry, partial failure).
- Tests that survive the break: a claim whose production line can be removed or inverted while its test stays green.
- Lock order through foreign keys: an insert's foreign-key check and a delete's cascade take row locks that no query names; list them when checking two paths for a deadlock.
