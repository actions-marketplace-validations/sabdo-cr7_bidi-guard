#!/usr/bin/env node

import { scanProject } from "./scanner.js";
import { formatJson, formatPretty, formatSarif } from "./formatters.js";

const VERSION = "1.1.0";

function printHelp() {
  console.log(`
bidi-guard v${VERSION} — Fast RTL & BiDi Linter and Auto-Fixer

Usage:
  bidi-guard scan [path] [options]   Scan files for RTL/BiDi issues (default command)
  bidi-guard fix  [path] [options]   Auto-fix physical Tailwind & CSS classes to logical equivalents

Options:
  --format=pretty|json|sarif         Output format (default: pretty)
  --dry-run                          Preview fixes without writing to disk (used with fix)
  --strict                           Exit with code 1 if any error is found (for CI/CD)
  -v, --version                      Show version number
  -h, --help                         Show this help message

Examples:
  npx bidi-guard scan ./src
  npx bidi-guard fix ./src --dry-run
  npx bidi-guard fix ./src
  npx bidi-guard scan ./src --format=sarif --strict > bidi-guard.sarif
`);
}

function main() {
  const args = process.argv.slice(2);

  if (args.includes("-h") || args.includes("--help")) {
    printHelp();
    process.exit(0);
  }

  if (args.includes("-v") || args.includes("--version")) {
    console.log(VERSION);
    process.exit(0);
  }

  let command: "scan" | "fix" = "scan";
  const positional: string[] = [];
  let format: "pretty" | "json" | "sarif" = "pretty";
  let dryRun = false;
  let strict = false;

  for (const arg of args) {
    if (arg === "scan" || arg === "fix") {
      command = arg;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--strict") {
      strict = true;
    } else if (arg.startsWith("--format=")) {
      const f = arg.slice("--format=".length).toLowerCase();
      if (f === "pretty" || f === "json" || f === "sarif") {
        format = f;
      } else {
        console.error(`Unknown format "${f}". Supported: pretty, json, sarif.`);
        process.exit(2);
      }
    } else if (!arg.startsWith("-")) {
      positional.push(arg);
    }
  }

  const targetPath = positional[0] || ".";

  try {
    const summary = scanProject(targetPath, {
      fix: command === "fix",
      dryRun,
    });

    if (format === "json") {
      console.log(formatJson(summary));
    } else if (format === "sarif") {
      console.log(formatSarif(summary));
    } else {
      console.log(formatPretty(summary));
    }

    if (strict && summary.errors > 0 && command !== "fix") {
      process.exit(1);
    }
  } catch (err) {
    console.error(`bidi-guard error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}

main();
