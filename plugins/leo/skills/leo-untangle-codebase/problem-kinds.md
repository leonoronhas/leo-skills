# Kinds of problem, and tips

Read this when you list problems (step 2) in `leo-untangle-codebase`.

There are three ways to get "should these pieces change together?" wrong.

**Hidden links:** pieces that must change together, where the code doesn't show it.

- Copies of logic or values: change one and the others must change too, but nothing says so.
- A module that reads a global or file set by another module: change that module and this one breaks, but nothing shows it (self-contained code).
- A feature split across folders by layer, or related code in different folders: one change needs all of them, but the layout hides that (domain-driven code, colocation).
- A call order or convention callers just have to know: change it and callers break, but nothing warns them (explicit over implicit).

**Needless links:** pieces tied together that change for different reasons.

- Callers that depend on internals: the internals change for their own reasons, and the callers break anyway (encapsulation).
- Stable code that imports something more volatile: the stable code has to change whenever the volatile code does (dependency direction).
- A general function with a parameter only one workflow understands: the function has to change whenever that workflow does (caller vocabulary).
- A shallow module: its interface changes whenever its internals do, so its callers change with it (deep modules).

**Surplus:** pieces with no reason of their own to change.

- Wrappers: they only change when the thing they wrap does (pass-through wrappers).
- Extension points and config for things that never vary: nothing will ever change them (speculative generality).
- Dead code: nothing uses it, so nothing will ever need it to change.

**Special cases:** code that exists for one situation instead of following from how the system works. Each is a requirement the design never accounted for; use them to work out what the system needs to be.

- An `if` for one value
- A parameter for a specific caller
- A swallowed exception
- A retry or sleep
- A disabled test

## Tips

- Start from a skeleton: script away the function bodies, so the whole codebase fits in context.
- Have subagents summarize parts of the codebase, so you can reason across all of it at once.
- Script a dependency graph of what imports what, and rerun it as you go.
- Look first where leverage is highest.
- Use `git log` as evidence of how often pieces change and what changes together.
