# bidi-guard

> **Fast, zero-dependency RTL & BiDi linter and auto-fixer** for Tailwind CSS, React, Next.js, Vue, Svelte, and CSS Logical Properties.

[![Live Playground](https://img.shields.io/badge/Playground-Try%20Live-0ea5e9?style=flat)](https://sabdo-cr7.github.io/bidi-guard/)
[![npm version](https://img.shields.io/npm/v/bidi-guard.svg)](https://www.npmjs.com/package/bidi-guard)
[![npm downloads](https://img.shields.io/npm/dm/bidi-guard.svg)](https://www.npmjs.com/package/bidi-guard)
[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-GitHub%20Action-blue?logo=github-actions)](https://github.com/marketplace/actions/bidi-guard-rtl-bidi-linter)
[![CI](https://github.com/sabdo-cr7/bidi-guard/actions/workflows/ci.yml/badge.svg)](https://github.com/sabdo-cr7/bidi-guard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](#)

<p align="center">
  <img src="https://raw.githubusercontent.com/sabdo-cr7/bidi-guard/main/assets/preview.svg" alt="bidi-guard CLI terminal preview" width="840" />
</p>

Building multilingual apps for **Arabic, Hebrew, Persian, and Urdu** users is notoriously error-prone: a single `ml-4`, `text-left`, `border-r`, unmirrored `<ChevronLeft />`, or `<input type="tel" />` without `dir="ltr"` silently breaks RTL layouts in production.

**`bidi-guard`** scans your entire codebase in milliseconds (**~150 files in ~550ms**), scores your **BiDi Health (0–100)**, and **auto-fixes** physical Tailwind & CSS utilities into modern CSS Logical Properties.

### Smart False-Positive Prevention (`v1.1+`)
Unlike naive find-and-replace scripts, `bidi-guard` understands real-world JSX/TSX patterns:
- **RTL-Scoped Utilities:** Automatically skips `rtl:ml-4` and `ltr:text-left`.
- **Intentional Conditionals:** Automatically skips explicit RTL ternaries like `isRTL ? "text-right" : "text-left"` or `dir === "rtl" ? "pr-4" : "pl-4"`.
- **Symmetric Pairs & Centering:** Automatically ignores symmetric classes (`left-0 right-0`, `pl-4 pr-4`, `rounded-tl-xl rounded-tr-xl`, `left-1/2 -translate-x-1/2`) while still catching asymmetric ones (`pl-8 pr-9`).
- **Safe Template Literals:** Cleanly parses `` `${...}` `` expressions without touching quotes or braces.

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
| `tailwind-physical-class` | `error` | Yes | Physical Tailwind utilities (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left/right`, `border-l/r`, `rounded-l/r/tl/tr/bl/br`, `float-left/right`, `scroll-ml/mr/pl/pr`) including multi-line `cva()`/`cn()` calls, arbitrary values (`ml-[13px]`), and responsive/negative/`!` prefixes. |
| `css-physical-property` | `error` | Yes | Physical CSS declarations (`margin-left`, `padding-right`, `border-left`, `border-top-left-radius`, `text-align: left/right`, `float: left/right`). |
| `jsx-inline-physical-style` | `error` | Yes | Physical React inline styles (`style={{ marginLeft, paddingRight, borderTopLeftRadius, textAlign: "left" }}`) converted to camelCase CSS Logical Properties. |
| `bidi-isolated-input` | `warning` | Yes | `<input>` with `type="tel/email/url"`, `inputMode="numeric"`, or `autoComplete="one-time-code/cc-number"` missing `dir="ltr"`. |
| `bidi-arabic-letter-spacing` | `warning` | Yes | Positive letter-spacing (`tracking-wide/wider/widest`) that breaks cursive Arabic letter connections unless paired with `rtl:tracking-normal`. |
| `bidi-directional-icon` | `warning` | Manual | Directional icons (`<ChevronLeft />`, `<ArrowRight />`, Iconify `arrow-left`) missing `rtl:rotate-180` or explicit RTL handling. |
| `bidi-over-mirrored-icon` | `warning` | Manual | Universal non-directional icons (`<Play />`, `<Check />`, `<Clock />`, `<Search />`) mistakenly mirrored with `rtl:rotate-180`. |
| `bidi-trojan-source` | `error` | Yes | Hidden Unicode BiDi control characters (`U+202A–U+202E`, `U+2066–U+2069`, CVE-2021-42574 Trojan Source). |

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

Use the official [GitHub Marketplace Action](https://github.com/marketplace/actions/bidi-guard-rtl-bidi-linter):

```yaml
name: RTL & BiDi Check
on: [push, pull_request]

jobs:
  bidi-guard:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: sabdo-cr7/bidi-guard@v1.1.0
        with:
          path: ./src
          strict: "true"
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
