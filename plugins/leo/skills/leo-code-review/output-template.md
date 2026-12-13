# Output template

```markdown
## Bugs

| # | Location | Severity | Conf | Basis | Failure scenario |
|---|---|---|---|---|---|
| B1 | src/orders.ts:57 | high | 90 | bugs | Two retries at once both pass the paid check; refund runs twice |

## Standards

(same columns; IDs S1, S2...)

Rule IDs exercised: <id>, <id>

## Spec

(same columns; IDs P1, P2...; Basis is the quoted spec line)

**Counts:** Bugs: blocker 0, high 1, medium 0, low 0. Standards: blocker 0, high 0, medium 0, low 0. Spec: blocker 0, high 0, medium 0, low 0.
```
