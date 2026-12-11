import type { BiDiIssue, Severity } from "../types.js";

/**
 * Detects hidden Unicode Bidirectional override/isolate control characters (CVE-2021-42574 "Trojan Source").
 * These invisible characters can visually reorder source code in editors & code review tools.
 */
const TROJAN_BIDI_REGEX = /[\u202A-\u202E\u2066-\u2069]/g;

const CHAR_NAMES: Record<number, string> = {
  0x202a: "LRE (Left-to-Right Embedding)",
  0x202b: "RLE (Right-to-Left Embedding)",
  0x202c: "PDF (Pop Directional Formatting)",
  0x202d: "LRO (Left-to-Right Override)",
  0x202e: "RLO (Right-to-Left Override)",
  0x2066: "LRI (Left-to-Right Isolate)",
  0x2067: "RLI (Right-to-Left Isolate)",
  0x2068: "FSI (First Strong Isolate)",
  0x2069: "PDI (Pop Directional Isolate)",
};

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

export function scanTrojanSource(
  filePath: string,
  content: string,
  severity: Exclude<Severity, "off">
): BiDiIssue[] {
  const issues: BiDiIssue[] = [];
  TROJAN_BIDI_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = TROJAN_BIDI_REGEX.exec(content)) !== null) {
    const code = m[0].charCodeAt(0);
    const hex = `U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
    const label = CHAR_NAMES[code] || "BiDi Control Character";
    const { line, column } = getLineAndCol(content, m.index);

    issues.push({
      filePath,
      line,
      column,
      ruleId: "bidi-trojan-source",
      severity,
      message: `Hidden Unicode BiDi control character ${hex} (${label}) detected (CVE-2021-42574 Trojan Source risk). Remove it or use an explicit escape sequence.`,
      match: hex,
      suggestion: "",
      fixable: true,
      startOffset: m.index,
      endOffset: m.index + 1,
    });
  }

  return issues;
}
