import type { BiDiIssue, Severity } from "../types.js";

/**
 * Detects <input> fields for phone numbers, URLs, emails, or numeric codes
 * that omit `dir="ltr"`, causing scrambled formatting in RTL layouts (e.g. `+213 555-1234` -> `555-1234 213+`).
 */
const INPUT_TAG_REGEX = /<input\b([^>]*?)>/gi;
const SENSITIVE_TYPE_REGEX = /\btype\s*=\s*["'](tel|email|url)["']/i;
const HAS_DIR_ATTR_REGEX = /\bdir\s*=/i;

function getLineAndCol(content: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < offset; i++) {
    if (content.charCodeAt(i) === 10) {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: offset - lastNewline };
}

function isLineDisabled(lines: string[], lineNumber: number): boolean {
  const current = lines[lineNumber - 1] || "";
  const prev = lines[lineNumber - 2] || "";
  return (
    current.includes("bidi-guard-disable") ||
    prev.includes("bidi-guard-disable-next-line")
  );
}

export function scanIsolatedInputs(
  filePath: string,
  content: string,
  severity: Exclude<Severity, "off">
): BiDiIssue[] {
  const issues: BiDiIssue[] = [];
  const lines = content.split("\n");

  INPUT_TAG_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = INPUT_TAG_REGEX.exec(content)) !== null) {
    const attrs = m[1] || "";
    const typeMatch = attrs.match(SENSITIVE_TYPE_REGEX);
    if (!typeMatch) continue;
    if (HAS_DIR_ATTR_REGEX.test(attrs)) continue;

    const inputType = typeMatch[1];
    const { line, column } = getLineAndCol(content, m.index);
    if (isLineDisabled(lines, line)) continue;

    issues.push({
      filePath,
      line,
      column,
      ruleId: "bidi-isolated-input",
      severity,
      message: `<input type="${inputType}" /> lacks dir="ltr", which causes reversed numbers/symbols in RTL locales.`,
      match: m[0].slice(0, 80),
      suggestion: `Add dir="ltr" to <input type="${inputType}" />`,
      fixable: false,
    });
  }

  return issues;
}
