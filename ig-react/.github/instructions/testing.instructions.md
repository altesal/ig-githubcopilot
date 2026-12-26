---
applyTo: "test/**/*.{test,spec}.{ts,tsx}"
---

# Testing Rules

## TDD

Follow the Red-Green-Refactor cycle:

1. Write a failing test.
2. Implement the minimum code required.
3. Refactor while keeping tests green.

## Test design

- Test behavior, not implementation.
- Use descriptive test names.
- Prefer user-visible outcomes.
- Keep tests independent.
- Avoid testing private implementation details.
- Avoid unnecessary mocks.
- Test edge cases when relevant.
- Do not duplicate production logic in tests.

## React Testing Library

- Prefer queries by role and accessible name.
- Simulate realistic user interactions.
- Avoid querying internal CSS classes.
- Avoid testing component state directly.

## Maintainability

- Keep tests simple.
- Avoid complex test helpers.
- Do not introduce test abstractions prematurely.
- Each test should clearly explain expected behavior.