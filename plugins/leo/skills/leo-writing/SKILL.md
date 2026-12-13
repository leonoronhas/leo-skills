---
name: leo-writing
description: Use whenever you write prose a person or agent reads: a reply, PR description, commit message, doc, plan, review finding or code comment.
---

# Leo Writing

**Adapted from:** pstack `unslop` and `technical-writing` (MIT, https://github.com/backnotprop/pstack).

**Adapter:** read `.agents/leo.md` if it exists. Files under `rules-files` may add repo-specific voice rules; they win over this skill where they conflict.

Write for a tired engineer on the first read, and write clean as you draft: a later cleanup pass misses patterns. For a PR description, plan, doc, or spec saved to a file, run `scripts/prose-lint <file>` from this skill's directory; it catches rules 3, 9, 15, 16, and placeholders. Before sending, check symbols, paths, and counts are real at this commit and no pattern below remains.

- Cut every word that does no work ("in order to" is "to"). Use the short, everyday word ("use", not "utilize").
- The codebase is the word list. Write the real symbol, file, flag, or command name, not a description of it.

## Replies and reports

- Lead with the result, then what changed for the person affected, then what the next maintainer inherits. Keep every section the task asks for, including trade-offs and open decisions.
- Give each claim its evidence or a label in the same sentence: measured, inferred, or guess. A prediction or an unseen cause is a guess.
- Run any check you could have run; do not hand it to the reader.
- Link only what you produced or read in this session. Never invent a link, citation, or reference.

## Commits and PR descriptions

- A PR body is a briefing a reviewer reads in under a minute: under about 40 lines, with logs, SHA lists, and metric tables linked. No `## Summary` or `## Test plan` boilerplate; a repo PR template wins. Read `pr-body.md` for the sections and their order.
- Titles and commit subjects use Conventional Commits: `type(scope): subject`, with `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, or `perf`. Imperative, short, no trailing period. A pause commit from `leo-handoff` is the one exception: `wip: <subject>`. The body says why, and names the root cause for a fix.
- Make every count or claim true at the commit that lands it, and give the command that regenerates it.

## Code comments

- Keep a comment only for a non-obvious why the code cannot show: a constraint, a workaround with its cause, a surprising invariant. Delete comments that restate the code, narrate steps, or record history.
- Tests and verify scripts get no phase-narrating comments; put the step in the assertion message: `assert(ok, 'persisted across restart')`.
- Encode a "do not change" comment as a type, test, or lint where you can.

## Docs: one mode per document

Each document is one mode: tutorial, how-to, reference, or explanation. Read `docs-modes.md` for how to write each. Split mixed docs and link them.

## Sentences

- Address the reader as "you", in the present tense. Name the actor: "the compiler checks", not "is checked".
- Write instructions as commands, condition first, common case first, exceptions after: "To delete the document, run `rm`."
- Split instructions over about 20 words and other sentences over about 25.
- Keep "the" and "a", and keep "only" and "not" next to the word they change.
- Make every "it", "they", and "this" point at one thing. Call each thing by one name.
- No slashes, "(s)" plurals, Latin abbreviations, or idioms.
- Headings carry the point, in sentence case. Numbered lists for sequences, bullets otherwise, introduced by a full sentence.

## Patterns to remove

Rule numbers are stable ids other skills cite. Never renumber; a removed rule leaves a gap.

1. **Superficial -ing phrases** ("highlighting..."). Delete, or say the concrete thing.
2. **Vague attributions** ("Experts believe"). Name the source or delete.
3. **AI vocabulary:** additionally, crucial, delve, enhance, fostering, garner, interplay, intricate, landscape, pivotal, robust, seamless, showcase, tapestry, testament, underscore, vibrant.
4. **Fancy "is"** ("serves as", "boasts", "features"). Say "is" or "has".
5. **"Not just X, but Y."** State the point.
6. **Rule of three.** Use the natural number.
7. **Synonym cycling.** One word per thing.
8. **False ranges.** "From X to Y" off a scale: list the items.
9. **Em dashes**, and en dashes or spaced hyphens in their place. End the sentence or use a comma.
10. **Mid-sentence colons** as a connector. Fine before a list or example.
11. **Boldface overuse.** Don't bold every name.
12. **Inline-header lists** that restate the label. A bold lead-in ending in a period that adds detail is fine.
13. **Title Case Headings.**
14. **Decorative emojis.**
15. **Curly quotes.**
16. **Chatbot phrases** ("I hope this helps!", "Let me know if...", "Certainly!", "Great catch!").
17. **Sycophancy** ("You're absolutely right!"). Answer the substance.
18. **Filler** ("due to the fact that" is "because"; "it is worth noting that" goes).
19. **Stacked hedging.** "could potentially possibly" is "may".
20. **Generic conclusions** ("The future looks bright."). State the plan or the fact.
21. **Abstract metaphor nouns:** substrate, wedge, vector, locus, nexus, primitive, surface, bedrock, scaffolding, paradigm, gold-plating, ratchet, endgame, north star, flywheel. Use the concrete word.
22. **Feeling over mechanism.** Say what the code does. A sentence that fits any project's docs says nothing; cut it.
23. **Dense sentences.** If the reader must backtrack, split it.
24. **Adverbs propping weak verbs.** "runs quickly" becomes the number.
25. **Mannered prose:** aphorisms, rhetorical fragments, personified code, figurative verbs. Say it literally.
26. **Over-compression:** dropped articles, verbless fragments, arrows, unexplained abbreviations.

Read `patterns.md` for the worked examples behind rules 12, 22, and 26.
