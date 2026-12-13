# Rule IDs

When `rule-id-convention` names the typescript-standards IDs (`NODE-NNN`, `REACT-NNN`), these checks map to:

| Check | Rule |
|---|---|
| Server hot path: CPU-heavy work | `NODE-009` |
| Server hot path: buffering | `NODE-010` |
| Server hot path: transaction across external call | `NODE-020` |
| Caching: server state in a query cache | `REACT-008` |
| Stable list keys | `REACT-010` |
| Memoize only what is measured | `REACT-011` |
| Bundle: lazy heavy surfaces | `REACT-017` |
