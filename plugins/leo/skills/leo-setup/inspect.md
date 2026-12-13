# Inspect table

| Look at | Yields |
|---|---|
| `package.json` scripts, `Makefile`, `pyproject.toml`, `Cargo.toml`, `go.mod` | `install`, `test`, `lint`, `lint-fix`, `format`, `typecheck`, `build`, `dev` |
| `.github/workflows/` | Which commands CI enforces; the canonical check names; `ci-runs-checks` |
| A monorepo task runner (Turbo, Nx, Bazel, Lerna) | `typecheck-changed`: `typecheck` limited to packages changed against `base-branch` plus their dependents (Turbo `--affected`, `nx affected`). When `typecheck` runs packages in parallel with no cap, note it: several sessions type-checking at once can exhaust memory, and a concurrency cap (Turbo `--concurrency`) fixes it |
| Dev dependencies and scripts for unused-code, cycle, or copy detection | `unused-code`, `cycles`, `copies` |
| `git symbolic-ref refs/remotes/origin/HEAD` | `base-branch` |
| Directories for auth, sessions, permissions, webhooks and secrets; for queries, the data layer, the client bundle and the mobile runtime | `security-paths` and `performance-paths`, as glob lists for `leo-gauntlet`'s path-triggered lanes, suggested from the repo's layout; blank `security-paths` runs the security lane on every diff, inline for a small one that touches no auth, session or permission code, entry point, tenant-scoped query, or dependency manifest or lockfile; listed globs send even a small edit to them through the full lane, but a diff that misses them and every other Security trigger skips it |
| AGENTS.md, CLAUDE.md | `rules-files`, any standards router, `formatting-owner` (a commit hook or a command), issue-ID pattern, risk areas already named |
| `docs/adr/`, `CONTEXT.md` | `adr-dir`, `domain-terms` |
| Lockfiles, framework configs, dependency lists | `data-layer`, `auth`, `vendors`, `frontend-runtime`, `mobile-runtime`, budget, index-check and benchmark scripts |
| `tsconfig.json` at the root or in any workspace package | Whether the TypeScript standards step in SKILL.md applies |
