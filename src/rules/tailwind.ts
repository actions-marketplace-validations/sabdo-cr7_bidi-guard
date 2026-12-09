import type { BiDiIssue, Severity } from "../types.js";

interface TailwindRuleMapping {
  /** Regex matching the base utility (after optional variants & optional leading `-`) */
  pattern: RegExp;
  replace: (match: string, ...groups: string[]) => string;
  description: string;
}

/**
 * Maps physical Tailwind CSS utilities to their CSS Logical Property equivalents (Tailwind v3.3+ / v4).
 */
const TAILWIND_LOGICAL_MAPPINGS: TailwindRuleMapping[] = [
  // Margins & Paddings
  { pattern: /^ml-(.+)$/, replace: (_, v) => `ms-${v}`, description: "margin-inline-start" },
  { pattern: /^mr-(.+)$/, replace: (_, v) => `me-${v}`, description: "margin-inline-end" },
  { pattern: /^pl-(.+)$/, replace: (_, v) => `ps-${v}`, description: "padding-inline-start" },
  { pattern: /^pr-(.+)$/, replace: (_, v) => `pe-${v}`, description: "padding-inline-end" },

  // Scroll Margins & Paddings
  { pattern: /^scroll-ml-(.+)$/, replace: (_, v) => `scroll-ms-${v}`, description: "scroll-margin-inline-start" },
  { pattern: /^scroll-mr-(.+)$/, replace: (_, v) => `scroll-me-${v}`, description: "scroll-margin-inline-end" },
  { pattern: /^scroll-pl-(.+)$/, replace: (_, v) => `scroll-ps-${v}`, description: "scroll-padding-inline-start" },
  { pattern: /^scroll-pr-(.+)$/, replace: (_, v) => `scroll-pe-${v}`, description: "scroll-padding-inline-end" },

  // Positioning (left / right -> start / end)
  { pattern: /^left-(.+)$/, replace: (_, v) => `start-${v}`, description: "inset-inline-start" },
  { pattern: /^right-(.+)$/, replace: (_, v) => `end-${v}`, description: "inset-inline-end" },

  // Text alignment
  { pattern: /^text-left$/, replace: () => "text-start", description: "text-align: start" },
  { pattern: /^text-right$/, replace: () => "text-end", description: "text-align: end" },

  // Floats & Clears
  { pattern: /^float-left$/, replace: () => "float-start", description: "float: inline-start" },
  { pattern: /^float-right$/, replace: () => "float-end", description: "float: inline-end" },
  { pattern: /^clear-left$/, replace: () => "clear-start", description: "clear: inline-start" },
  { pattern: /^clear-right$/, replace: () => "clear-end", description: "clear: inline-end" },

  // Borders
  { pattern: /^border-l$/, replace: () => "border-s", description: "border-inline-start" },
  { pattern: /^border-r$/, replace: () => "border-e", description: "border-inline-end" },
  { pattern: /^border-l-(.+)$/, replace: (_, v) => `border-s-${v}`, description: "border-inline-start" },
  { pattern: /^border-r-(.+)$/, replace: (_, v) => `border-e-${v}`, description: "border-inline-end" },

  // Border Radius
  { pattern: /^rounded-l$/, replace: () => "rounded-s", description: "border-start-radius" },
  { pattern: /^rounded-r$/, replace: () => "rounded-e", description: "border-end-radius" },
  { pattern: /^rounded-l-(.+)$/, replace: (_, v) => `rounded-s-${v}`, description: "border-start-radius" },
  { pattern: /^rounded-r-(.+)$/, replace: (_, v) => `rounded-e-${v}`, description: "border-end-radius" },
  { pattern: /^rounded-tl$/, replace: () => "rounded-ss", description: "border-start-start-radius" },
  { pattern: /^rounded-tr$/, replace: () => "rounded-se", description: "border-start-end-radius" },
  { pattern: /^rounded-bl$/, replace: () => "rounded-es", description: "border-end-start-radius" },
  { pattern: /^rounded-br$/, replace: () => "rounded-ee", description: "border-end-end-radius" },
  { pattern: /^rounded-tl-(.+)$/, replace: (_, v) => `rounded-ss-${v}`, description: "border-start-start-radius" },
  { pattern: /^rounded-tr-(.+)$/, replace: (_, v) => `rounded-se-${v}`, description: "border-start-end-radius" },
  { pattern: /^rounded-bl-(.+)$/, replace: (_, v) => `rounded-es-${v}`, description: "border-end-start-radius" },
  { pattern: /^rounded-br-(.+)$/, replace: (_, v) => `rounded-ee-${v}`, description: "border-end-end-radius" },
];

/**
 * Matches className="..." / class="..." / cn("...", ...) / clsx("...", ...) string literals
 */
const STRING_LITERAL_REGEX = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;

/**
 * Splits a Tailwind token into variant prefixes (e.g. `sm:hover:`), optional `!` / `-`, and base utility.
 */
export function convertTailwindToken(token: string): { logical: string; description: string } | null {
  if (!token || token.includes("${") || token.includes("://")) return null;

  // Skip tokens already scoped explicitly to rtl: or ltr:
  if (/(^|:)(rtl|ltr):/.test(token)) return null;

  // Split variants on `:` outside arbitrary brackets `[...]`
  let bracketDepth = 0;
  let lastColon = -1;
  for (let i = 0; i < token.length; i++) {
    const ch = token[i];
    if (ch === "[") bracketDepth++;
    else if (ch === "]") bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === ":" && bracketDepth === 0) lastColon = i;
  }

  const variants = lastColon >= 0 ? token.slice(0, lastColon + 1) : "";
  let utility = lastColon >= 0 ? token.slice(lastColon + 1) : token;

  let importantPrefix = "";
  if (utility.startsWith("!")) {
    importantPrefix = "!";
    utility = utility.slice(1);
  }

  let negativePrefix = "";
  if (utility.startsWith("-")) {
    negativePrefix = "-";
    utility = utility.slice(1);
  }

  for (const mapping of TAILWIND_LOGICAL_MAPPINGS) {
    const m = utility.match(mapping.pattern);
    if (m) {
      const converted = mapping.replace(m[0], ...m.slice(1));
      return {
        logical: `${variants}${importantPrefix}${negativePrefix}${converted}`,
        description: mapping.description,
      };
    }
  }

  return null;
}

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

/**
 * Checks whether a string literal appears in a class-like context (className, class, cn, clsx, cva, twMerge).
 */
function isClassContext(content: string, literalStart: number): boolean {
  const lookbackStart = Math.max(0, literalStart - 120);
  const before = content.slice(lookbackStart, literalStart);
  return /(?:className|class)\s*=\s*(?:\{\s*)?$|(?:cn|clsx|classNames|twMerge|cva)\s*\([^)]*$/.test(
    before
  );
}

export function scanTailwindClasses(
  filePath: string,
  content: string,
  severity: Exclude<Severity, "off">
): BiDiIssue[] {
  const issues: BiDiIssue[] = [];
  const lines = content.split("\n");

  STRING_LITERAL_REGEX.lastIndex = 0;
  let literalMatch: RegExpExecArray | null;

  while ((literalMatch = STRING_LITERAL_REGEX.exec(content)) !== null) {
    const literalStart = literalMatch.index;
    const rawInner = literalMatch[2];
    if (!rawInner || !isClassContext(content, literalStart)) continue;

    // Scan tokens inside the string literal preserving exact offsets
    const tokenRegex = /[^\s]+/g;
    let tokenMatch: RegExpExecArray | null;

    while ((tokenMatch = tokenRegex.exec(rawInner)) !== null) {
      const token = tokenMatch[0];
      const converted = convertTailwindToken(token);
      if (!converted) continue;

      const absStart = literalStart + 1 + tokenMatch.index;
      const absEnd = absStart + token.length;
      const { line, column } = getLineAndCol(content, absStart);

      if (isLineDisabled(lines, line)) continue;

      issues.push({
        filePath,
        line,
        column,
        ruleId: "tailwind-physical-class",
        severity,
        message: `Physical Tailwind utility "${token}" breaks RTL layouts. Use logical "${converted.logical}" (${converted.description}).`,
        match: token,
        suggestion: converted.logical,
        fixable: true,
        startOffset: absStart,
        endOffset: absEnd,
      });
    }
  }

  return issues;
}
