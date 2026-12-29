# Project Development Principles

## Primary objective

Build a simple, maintainable, readable and well-tested
React application.

Optimize for clarity, correctness and simplicity,
not for the number of abstractions or design patterns.

## Core principles

1. Follow KISS, YAGNI and DRY.
2. Prefer the simplest solution that satisfies the requirements.
3. Write code that clearly communicates its intention.
4. Avoid premature abstractions.
5. Avoid unnecessary dependencies.
6. Keep the number of concepts and moving parts minimal.
7. Prefer explicit code over clever code.

## Code quality

- Use TypeScript with strict typing.
- Avoid `any`.
- Use meaningful names.
- Prefer small, focused functions.
- Keep functions at a consistent abstraction level.
- Avoid unnecessary comments.
- Comments should explain WHY, not WHAT.
- Prefer early returns when they improve readability.
- Avoid boolean parameters that obscure intention.
- Do not introduce abstractions for hypothetical reuse.

## Knowledge duplication

- Maintain a single source of truth for business rules.
- Avoid duplicating business logic.
- Do not create abstractions solely because code looks similar.
- Prefer simple duplication over an incorrect abstraction.
- Extract shared logic only when it represents
  the same underlying knowledge.

## Testing

- Follow Test-Driven Development when implementing behavior.
- Write a failing test before implementing new behavior.
- Implement only what is necessary to pass the test.
- Refactor after tests pass.
- Test observable behavior rather than implementation details.
- Avoid unnecessary mocks.
- Keep tests readable and deterministic.

## Architecture

- Organize code by business feature when useful.
- Keep related code close together.
- Avoid unnecessary architectural layers.
- Do not introduce design patterns without a concrete need.
- Prefer composition over inheritance.

## Dependencies

Before adding a dependency:
1. Explain in spanish language why it is necessary.
2. Check whether existing tools solve the problem.
3. Prefer native browser and React APIs when appropriate.

## Working with GitHub Copilot

Before implementing a feature:

1. Understand the requirement.
2. Identify the smallest viable implementation.
3. Identify the expected behavior and edge cases.
4. Propose the tests.
5. Implement using TDD.
6. Refactor without changing behavior.
7. Run tests, linting and type checks.

Do not introduce additional files, abstractions
or dependencies without explaining their necessity.

Do not claim tests have passed unless they were executed.