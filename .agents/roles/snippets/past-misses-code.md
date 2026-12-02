Past misses to look for:
- Corrupt-payload guards without a test: a reader that should reject stored bad data, with no scenario that stores it.
- Vacuous tests: an assertion that also holds when the behaviour is wrong.
- Side effects of fixes and incomplete enumerations: a fix that breaks a neighbour, or fixes some of the places and not all.
- Answer-key leakage to the student: a view, error, log or flag that reveals the correct answer or the pairing.
