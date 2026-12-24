---
applyTo: "src/**/*.{ts,tsx}"
---

# React Development Rules

- Use functional components.
- Prefer composition.
- Keep components focused on one responsibility.
- Avoid unnecessary useEffect hooks.
- Do not store derived values in state.
- Calculate derived values during rendering when possible.
- Keep state as local as possible.
- Avoid prop drilling only when it becomes a real problem.
- Do not introduce global state without justification.
- Prefer semantic HTML.
- Ensure accessibility.
- Avoid premature memoization.
- Extract custom hooks only when they represent
  meaningful reusable behavior.
- Prefer explicit props and clear component interfaces.