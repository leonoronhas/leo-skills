---
name: leo-brainstorming
description: Use before any creative work: a new feature, component, added functionality or behavior change. Explores intent, requirements and design first.
---

# Brainstorming Ideas Into Designs

**Adapted from:** Superpowers `brainstorming` (MIT, https://github.com/obra/superpowers).

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

<HARD-GATE>
Do not invoke any implementation skill, write code, scaffold a project, or take any implementation action until you have presented a design and the user has approved it. This holds for every project, however simple: unexamined assumptions in "simple" work cause the most wasted effort. The design can be a few sentences, but present it and get approval.
</HARD-GATE>

**Subagent model:** see `leo-setup` (Subagent model).

## Checklist

Create a task for each item and complete them in order:

1. **Explore project context:** files, docs, the `rules-files` from `.agents/leo.md`, recent commits. If the request spans multiple independent subsystems, flag that now and decompose before refining details.
2. **Resolve open points:** ask only when the answer changes what gets built; state everything else as a proposal the user can correct. Ask one question per message, multiple choice where possible. Look up what the repo or `tracker` can answer instead of asking.
3. **Propose 2-3 approaches** with trade-offs, leading with your recommendation and why.
4. **Present the design** in sections scaled to their complexity (a few sentences when straightforward), covering architecture, components, data flow, error handling, and testing. Ask after each section whether it looks right, and go back when something does not.
5. **Write the design doc** to the `specs` path from `.agents/leo.md` as `YYYY-MM-DD-<topic>-design.md`. Follow `specs-plans-tracked`: when `yes`, commit the spec with the work; when `no`, keep it local and untracked.
6. **Self-review the spec** and fix issues inline without re-reviewing:
   - Placeholders: any "TBD", "TODO", incomplete section, or vague requirement.
   - Consistency: sections that contradict each other, or an architecture that does not match the feature descriptions.
   - Scope: is it focused enough for one implementation plan, or does it need decomposition?
   - Ambiguity: a requirement readable two ways; pick one and make it explicit.
7. **User reviews the written spec.** Ask: "Spec written to `<path>`. Please review it and let me know if you want to make any changes before we start writing out the implementation plan." Proceed only once the user approves.
8. **Invoke `leo-writing-plans`.** It is the terminal state; never an implementation skill. `leo-grilling` may run first, as `leo-writing-plans` requires, when the change touches a `Risk areas` entry or its success criterion cannot be stated in one sentence.

## Designing

- Break the system into units with one clear purpose and well-defined interfaces, each understandable and testable on its own: what does it do, how is it used, what does it depend on? If someone cannot understand a unit without its internals, or internals cannot change without breaking consumers, fix the boundary.
- In existing codebases, explore the current structure and follow its patterns. Include targeted improvements where existing problems affect the work (a file grown too large, unclear boundaries, tangled responsibilities); propose no unrelated refactoring.
- YAGNI: remove unnecessary features from every design.
