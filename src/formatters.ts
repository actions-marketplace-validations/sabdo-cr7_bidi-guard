import path from "node:path";
import type { ScanSummary } from "./types.js";

const ANSI = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
};

export function formatPretty(summary: ScanSummary, cwd: string = process.cwd()): string {
  const out: string[] = [];

  out.push("");
  out.push(`${ANSI.bold}${ANSI.cyan}  bidi-guard${ANSI.reset} ${ANSI.dim}— RTL & BiDi Linter / Auto-Fixer${ANSI.reset}`);
  out.push(`${ANSI.dim}  ─────────────────────────────────────────────────────────${ANSI.reset}`);

  if (summary.results.length === 0) {
    out.push("");
    out.push(
      `  ${ANSI.green}${ANSI.bold}✓ Perfect!${ANSI.reset} No RTL/BiDi issues found across ${ANSI.bold}${summary.scannedFiles}${ANSI.reset} file(s).`
    );
  } else {
    for (const fileResult of summary.results) {
      const rel = path.relative(cwd, fileResult.filePath).replace(/\\/g, "/");
      out.push("");
      out.push(`  ${ANSI.bold}${ANSI.white}${rel}${ANSI.reset}`);

      for (const issue of fileResult.issues) {
        const loc = `${issue.line}:${issue.column}`.padEnd(8);
        const sev =
          issue.severity === "error"
            ? `${ANSI.red}error${ANSI.reset}  `
            : `${ANSI.yellow}warning${ANSI.reset}`;
        const fixTag = issue.fixable ? ` ${ANSI.green}[fixable]${ANSI.reset}` : "";
        out.push(
          `    ${ANSI.dim}${loc}${ANSI.reset} ${sev} ${issue.message} ${ANSI.dim}(${issue.ruleId})${ANSI.reset}${fixTag}`
        );
      }
    }
  }

  const scoreColor =
    summary.healthScore >= 90
      ? ANSI.green
      : summary.healthScore >= 70
        ? ANSI.yellow
        : ANSI.red;

  out.push("");
  out.push(`${ANSI.dim}  ─────────────────────────────────────────────────────────${ANSI.reset}`);
  out.push(
    `  ${ANSI.bold}BiDi Health Score:${ANSI.reset} ${scoreColor}${ANSI.bold}${summary.healthScore}/100${ANSI.reset}  ` +
      `${ANSI.dim}|${ANSI.reset}  Files: ${summary.scannedFiles}  ` +
      `${ANSI.dim}|${ANSI.reset}  ${ANSI.red}Errors: ${summary.errors}${ANSI.reset}  ` +
      `${ANSI.dim}|${ANSI.reset}  ${ANSI.yellow}Warnings: ${summary.warnings}${ANSI.reset}  ` +
      `${ANSI.dim}|${ANSI.reset}  ${ANSI.dim}${summary.durationMs}ms${ANSI.reset}`
  );

  if (summary.fixedCount > 0) {
    out.push(
      `  ${ANSI.green}${ANSI.bold}✓ Auto-fixed ${summary.fixedCount} issue(s).${ANSI.reset}`
    );
  } else if (summary.fixableIssues > 0) {
    out.push(
      `  ${ANSI.cyan}Tip:${ANSI.reset} ${summary.fixableIssues} issue(s) can be fixed automatically with ${ANSI.bold}bidi-guard fix${ANSI.reset}`
    );
  }
  out.push("");

  return out.join("\n");
}

export function formatJson(summary: ScanSummary): string {
  return JSON.stringify(summary, null, 2);
}

/**
 * Formats results as SARIF v2.1.0 for native GitHub Code Scanning / Security tab integration.
 */
export function formatSarif(summary: ScanSummary, cwd: string = process.cwd()): string {
  const sarif = {
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [
      {
        tool: {
          driver: {
            name: "bidi-guard",
            version: "1.2.0",
            informationUri: "https://github.com/sabdo-cr7/bidi-guard",
            rules: [
              {
                id: "tailwind-physical-class",
                shortDescription: { text: "Physical Tailwind CSS class breaks RTL layouts" },
              },
              {
                id: "css-physical-property",
                shortDescription: { text: "Physical CSS property should use CSS Logical Properties" },
              },
              {
                id: "jsx-inline-physical-style",
                shortDescription: { text: "Physical React inline style property breaks RTL layouts" },
              },
              {
                id: "bidi-directional-icon",
                shortDescription: { text: "Directional icon missing RTL mirror handling" },
              },
              {
                id: "bidi-over-mirrored-icon",
                shortDescription: { text: "Universal non-directional icon mistakenly mirrored in RTL" },
              },
              {
                id: "bidi-isolated-input",
                shortDescription: { text: "LTR-only input (tel/email/url/numeric/OTP) missing dir=\"ltr\"" },
              },
              {
                id: "bidi-arabic-letter-spacing",
                shortDescription: { text: "Positive letter-spacing breaks cursive Arabic script connections" },
              },
              {
                id: "bidi-trojan-source",
                shortDescription: { text: "Hidden Unicode BiDi control character (CVE-2021-42574 Trojan Source)" },
              },
            ],
          },
        },
        results: summary.results.flatMap((fileResult) => {
          const uri = path.relative(cwd, fileResult.filePath).replace(/\\/g, "/");
          return fileResult.issues.map((issue) => ({
            ruleId: issue.ruleId,
            level: issue.severity === "error" ? "error" : "warning",
            message: { text: issue.message },
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri },
                  region: {
                    startLine: issue.line,
                    startColumn: issue.column,
                  },
                },
              },
            ],
          }));
        }),
      },
    ],
  };

  return JSON.stringify(sarif, null, 2);
}
