# Diagnosis panel

Read when running a panel.

1. Spawn A, B and C with one brief: the loop command and red output, the minimised repro, the user's symptom, files in scope, their worktree, a time box.
2. Each runs Phases 3-4 and returns 3-5 ranked falsifiable hypotheses, each probe with its loop output, the survivor with its evidence, and a fix as prose, no code.
3. Synthesize: a hypothesis a probe confirmed beats an unconfirmed majority; two arms confirming one mechanism is the strongest signal. Disagreement with no confirming probe: run the deciding probe yourself, or a second round of fresh panelists with a narrower brief (not resumed ones, since a resumed agent can drop directives). At most 2 rounds, then a gate.
4. The report also says which arms agreed. Remove every arm's `[DEBUG-...]` instrumentation, worktree and branch before the fix lands.
