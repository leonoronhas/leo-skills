# TypeScript standards

Applies when `tsconfig.json` exists (at the root or in any workspace package) and no standards router is found. A repo with its own standards keeps them: set `standards-router` to that entry file and `rule-id-convention` to what it uses, and fetch nothing.

Otherwise ask: "Fetch leonoronhas/typescript-standards into docs/standards/?" (the path is confirmable). Nothing is downloaded before a yes. On yes:

```bash
sha=$(git ls-remote https://github.com/leonoronhas/typescript-standards refs/heads/main | cut -f1)
mkdir -p docs/standards
curl -fsSL --max-time 60 "https://codeload.github.com/leonoronhas/typescript-standards/tar.gz/$sha" | tar -xz --strip-components=1 -C docs/standards
test -f docs/standards/AGENTS.md
```

If any step fails, stop and report; do not write the fields. On success set:

- `standards-router: docs/standards/AGENTS.md`
- `standards-source: leonoronhas/typescript-standards@<sha>`
- `rule-id-convention: typescript-standards IDs, e.g. TS-003, SEC-007`

On a rerun with `standards-source` set, read the latest `main` sha the same way. If it equals the recorded one, do nothing. Otherwise fetch it into a temp directory, show `git diff --no-index --stat docs/standards <temp dir>`, and ask before replacing. On yes, replace the directory and update `standards-source` to the new sha.

