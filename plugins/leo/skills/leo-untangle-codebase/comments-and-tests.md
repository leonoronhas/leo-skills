# Comments and tests cleanup

Read this when the user chose Comments or Tests in step 1 of `leo-untangle-codebase`.

## Comments

- Remove comments that restate the implementation, like `// sort first so the binary search works`, even when phrased as a why: they have no reason of their own to change.
- Keep comments about something outside the code, like `// the proxy drops websockets, so we poll`: the code can't show that.
- Comments that explain a workaround, like `// wait 100ms because the cache isn't ready yet`, go when the redesign removes the problem behind the workaround.

## Tests

Do this last, because tests are your regression safety net. A test should fail on a regression, and only then:

- Remove tests that repeat the implementation: they check the same interpretation against itself.
- Rewrite tests tied to internals to depend on behavior, so they stop breaking when only the code changes.
- Remove tests that can't fail: they check nothing.
