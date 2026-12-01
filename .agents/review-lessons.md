# Review lessons

Classes of real misses that passed the agent reviews and were found later by an owner review or a fresh pass. Every review role reads this file by path and looks for these classes in what it reviews. Each line gives a PR example.

- Answer-key leakage to the student: a student view, error, log or flag that reveals the correct answer or the pairing (#241, #242, #250). `multiple` in #242 revealed both correct options of a two-option question. The adversarial pass applies when the change touches access, auth, sessions, roles, data ownership, or what a student or another teacher sees; the spec critics' role walk stays unconditional.
- Corrupt-payload guards without a test: a projection or reader that should reject stored bad data, with no scenario that stores it (#238, #239, #242, #243, #249). #239: an empty segment list gave an empty student view and a null list gave a `NullPointerException`.
- Tests that cannot fail, vacuous tests: an assertion that also holds when the behaviour is wrong (#240, #241, #243, #248, #249). #240 R2-S7(b) passed with the order check running too early; #241 R1-S9 only reversed the list, so a pairing-dependent seed passed.
- A scenario not traced through the code: precedence between errors, such as which limit error comes first (#238, #239). #239 R2-S11 overstated the validation order.
- Spec text drift across proposal, design, tasks and tests: one artifact changed and the others left saying the old thing (#238, #239, #240, #248, #250).
- Fix side effects and incomplete enumerations in fixes: a fix that breaks a neighbour, or fixes some of the places and not all (#267 F6 -> task 6.11, F8 -> Clarification 32). Use `Fix touches:` and `Same class elsewhere:`.
- Stacked or sibling PR dependencies: a PR that works only with another one merged first (#240 needs #238, #243 needs #242; the merge order is stated in its description).

This file is updated at archive when a review missed something, and kept at about 25 lines.
