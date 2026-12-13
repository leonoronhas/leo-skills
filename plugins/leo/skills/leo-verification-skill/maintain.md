# Maintain a verification skill

Only edit the verification skill's own directory. A behavior the map describes that the app no longer does is either map drift (fix the map) or a product regression (report it; never paper over it in the map).

1. **Index.** Fix missing, extra, duplicate, or dead entries in `features/README.md`.
2. **Source pass.** One read-only subagent per feature file, in parallel. Each explains how the feature works from source, flags drift with `file:line`, and returns one live-check recipe.
3. **Live pass**, required even when the source looks clean. You drive every feature at least once. Run doctor before the first drive and after any failed drive. Evidence survives every cleanup. Nothing a drive started outlives it. A feature you cannot reach is listed with its exact prerequisite and the route you tried.
4. **Triage.** Wrong description: fix the map. Working behavior the harness cannot drive: fix the harness and drive it again. Broken app behavior: report it, out of scope.
5. **Outcome.** One of: `clean` (no changes), `changed` (one branch of proven corrections), or `blocked` (say exactly what blocked it).
