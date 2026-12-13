# Special cases reference

Read the section that fits when `leo-diagnosing-bugs` hits it.

## Multi-component systems

CI to build to deploy, API to service to database: in one run, log what enters and leaves each boundary, including configuration and environment. The run shows which component breaks; dig into that one only.

## Performance regressions

Logs are usually wrong. Establish a baseline measurement first (timing harness, `performance.now()`, profiler, query plan), then bisect. Measure first, fix second.

## When there is no root cause in the code

If the evidence shows the cause is environmental, timing-dependent or external, record what you investigated, add handling (a retry, a timeout, a clear error), and add logging for the next occurrence. Most "no root cause" findings are an incomplete investigation, so cite the evidence that rules the code out.
