# Contributing to bidi-guard

Thank you for considering contributing to **bidi-guard**!

## Development Setup

```bash
git clone https://github.com/sabdo-cr7/bidi-guard.git
cd bidi-guard
npm install
npm test
npm run build
```

## Guidelines

1. Keep the runtime **zero-dependency** (`dependencies` in `package.json` must remain empty).
2. Add unit tests in `tests/` for every new rule, edge case, or bug fix.
3. Run `npm run lint && npm run build && npm test` before opening a Pull Request.
