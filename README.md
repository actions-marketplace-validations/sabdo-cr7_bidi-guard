# bidi-guard

> **Fast, zero-dependency RTL & BiDi linter and auto-fixer** for Tailwind CSS, React, Next.js, Vue, Svelte, and CSS Logical Properties.

[![npm version](https://img.shields.io/npm/v/bidi-guard.svg)](https://www.npmjs.com/package/bidi-guard)
[![CI](https://github.com/sabdo-cr7/bidi-guard/actions/workflows/ci.yml/badge.svg)](https://github.com/sabdo-cr7/bidi-guard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](#)

Building multilingual apps for **Arabic, Hebrew, Persian, and Urdu** users is notoriously error-prone: a single `ml-4`, `text-left`, `border-r`, unmirrored `<ChevronLeft />`, or `<input type="tel" />` without `dir="ltr"` silently breaks RTL layouts in production.

**`bidi-guard`** scans your entire codebase in milliseconds, scores your **BiDi Health (0–100)**, and **auto-fixes** physical Tailwind & CSS utilities into modern CSS Logical Properties.

---

## Quick Start

```bash
# Scan your project (no install needed)
npx bidi-guard scan ./src

# Preview automatic fixes safely
npx bidi-guard fix ./src --dry-run

# Apply automatic fixes in place
npx bidi-guard fix ./src
```

---

## Before & After (`bidi-guard fix`)

```diff
- <div className="ml-4 pr-6 text-left rounded-l-xl sm:mr-2 border-r">
+ <div className="ms-4 pe-6 text-start rounded-s-xl sm:me-2 border-e">
```

```diff
  .card {
-   margin-left: 16px;
-   padding-right: 12px;
-   text-align: left;
-   border-top-left-radius: 8px;
+   margin-inline-start: 16px;
+   padding-inline-end: 12px;
+   text-align: start;
+   border-start-start-radius: 8px;
  }
```

---

## Built-in Rules

| Rule ID | Severity | Auto-Fix | What It Catches |
|---|---|---|---|
| `tailwind-physical-class` | `error` | Yes | Physical Tailwind utilities (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right`, `border-l/r`, `rounded-l/r/tl/tr/bl/br`, `float-left/right`, `scroll-ml/mr/pl/pr`) — preserves responsive, hover, negative (`-ml-2`), and important (`!pl-4`) prefixes. |
| `css-physical-property` | `error` | Yes | Physical CSS declarations (`margin-left`, `padding-right`, `border-left`, `border-top-left-radius`, `text-align: left/right`, `float: left/right`). |
| `bidi-directional-icon` | `warning` | Manual | Directional icons (`<ChevronLeft />`, `<ArrowRight />`, Iconify `arrow-left`) missing `rtl:rotate-180` or explicit RTL handling. |
| `bidi-isolated-input` | `warning` | Manual | `<input type="tel" />`, `email`, or `url` missing `dir="ltr"`, preventing reversed phone numbers & emails in RTL locales. |

---

## CLI Options

```bash
bidi-guard scan [path] [options]
bidi-guard fix  [path] [options]
```

| Flag | Description |
|---|---|
| `--format=pretty` | Human-readable colored report with **BiDi Health Score** *(default)* |
| `--format=json` | Machine-readable JSON report |
| `--format=sarif` | **SARIF v2.1.0** for native GitHub Code Scanning / Security tab |
| `--dry-run` | Preview fixes without modifying files |
| `--strict` | Exit with code `1` when errors are found (ideal for CI/CD) |

---

## Configuration (`.bidiguardrc.json`)

Create an optional `.bidiguardrc.json` in your project root:

```json
{
  "include": [".tsx", ".jsx", ".vue", ".css", ".scss"],
  "ignore": ["legacy-admin"],
  "rules": {
    "tailwind-physical-class": "error",
    "css-physical-property": "error",
    "bidi-directional-icon": "warning",
    "bidi-isolated-input": "warning"
  }
}
```

### Ignoring Specific Lines

```tsx
// bidi-guard-disable-next-line
<div className="text-left" dir="ltr">+213 555 00 00</div>
```

---

## GitHub Actions Integration

```yaml
name: RTL & BiDi Check
on: [push, pull_request]

jobs:
  bidi-guard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npx bidi-guard scan ./src --strict
```

---

## Programmatic API

```ts
import { scanContent, applyFixesToContent } from "bidi-guard";

const issues = scanContent("Button.tsx", `<button className="ml-4 text-left">Next</button>`);
const { fixedContent } = applyFixesToContent(
  `<button className="ml-4 text-left">Next</button>`,
  issues
);
```

---

## Contributing

Contributions, new framework rules, and bug reports are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md).

## Author

**Sofiane Abdelouahab** ([@sabdo-cr7](https://github.com/sabdo-cr7))

## License

MIT © 2026 [Sofiane Abdelouahab](https://github.com/sabdo-cr7)
