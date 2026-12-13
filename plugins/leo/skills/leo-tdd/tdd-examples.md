# TDD examples and when stuck

Read this when you write a RED test or get stuck in `leo-tdd`.

## A RED test

Clear name, real behavior, one thing; a bad test asserts on a mock instead.

```typescript
test('retries failed operations 3 times', async () => {
  let attempts = 0;
  const operation = () => {
    attempts++;
    if (attempts < 3) throw new Error('fail');
    return 'success';
  };
  expect(await retryOperation(operation)).toBe('success');
  expect(attempts).toBe(3);
});
```

## When stuck

- Don't know how to test: write the wished-for API and the assertion first. Ask the user.
- Test too complicated: the design is too complicated; simplify the interface.
- Must mock everything: the code is too coupled; use dependency injection.
- Test setup huge: extract helpers; if still complex, simplify the design.
- Existing code has no tests: you are changing it, so add tests for it.
