Past misses to look for:
- Spec text drift across proposal, design, tasks and tests: one artifact changed and the others left saying the old thing.
- Transitional requirements: when a change delivers the condition named by an existing "until" rule, update that rule and its scenarios in the delta.
- Surviving main-spec scenarios: when a component is replaced or an exact token inventory changes, reconcile other requirements that still name the old component or count.
- Scenarios not traced through the code: precedence between errors, validation order.
- Answer-key leakage to the student: a view, error, log or flag that reveals the correct answer or the pairing.
- Legal stored values taken as corrupt: an optional field, such as a null item title, that a new read rejects; list what the write side may store.
- Access conditions without a case of their own: every hidden read in the scenario also fails on another condition, so a query without the owner check passes.
- Allow-list entries taken as read-only by name: a command added to a permission file can still write through a flag (for example `openspec context --code-workspace --force`); check its flags.
