# Fix loop details

## A round

Read when a task enters the fix loop. A round resumes the implementer with the open findings verbatim (or a fresh one with the brief, report path and findings, if the runtime cannot resume). It fixes, reruns the covering tests (a behavior fix gets its own RED then GREEN), and appends to the report. You read the fix diff, rerun the focused test, commit, and ledger `Task <N>: fix round <R>/3 (<X> addressed, <Y> open: <one-liners>; commits <a7>..<b7>)`. Findings on a dispatched task go back to its implementer; on a task you did yourself, you fix through `leo-tdd`.

## Breaker

Read when the one rethink also stalls. Adjudicate each open finding. Park one that is not real, is contestable, or is real with nothing downstream: `Task <N>: parked: <finding>. Ruling: <why>.` For one a later task builds on, rule on the smallest unblocking change and carry it into the next dispatch, or stop if every path is a guess. Adjudicate only at the cap, and never discard a finding silently.
