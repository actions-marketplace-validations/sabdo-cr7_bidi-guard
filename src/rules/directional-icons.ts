import type { BiDiIssue, Severity } from "../types.js";

/**
 * Detects directional icons (ChevronLeft, ArrowRight, etc.) in JSX/Vue templates
 * that do not mirror in RTL (missing `rtl:rotate-180`, `rtl:-scale-x-100`, or `isRTL` handling).
 */
const DIRECTIONAL_ICON_TAG_REGEX =
  /<((?:Chevron|Arrow|Caret|Corner|LogIn|LogOut|Forward|Reply|Undo|Redo)(?:Left|Right|Back|Forward)?|Icon)\b([^>]*)>/g;

const ICONIFY_DIRECTIONAL_ATTR = /(?:arrow|chevron|caret)-(?:left|right)/i;
const MIRROR_HANDLED_REGEX = /rtl:rotate-180|rtl:-scale-x-100|isRTL|dir\s*===?\s*['"]rtl['"]|rotate-180/i;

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

export function scanDirectionalIcons(
  filePath: string,
  content: string,
  severity: Exclude<Severity, "off">
): BiDiIssue[] {
  const issues: BiDiIssue[] = [];
  const lines = content.split("\n");

  DIRECTIONAL_ICON_TAG_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = DIRECTIONAL_ICON_TAG_REGEX.exec(content)) !== null) {
    const tagName = m[1];
    const attrs = m[2] || "";

    // For generic <Icon ... />, only flag if it explicitly references a left/right directional icon
    if (tagName === "Icon" && !ICONIFY_DIRECTIONAL_ATTR.test(attrs)) {
      continue;
    }

    // For component names like ChevronLeft/ArrowRight, require explicit Left/Right suffix
    if (tagName !== "Icon" && !/(Left|Right)$/.test(tagName)) {
      continue;
    }

    if (MIRROR_HANDLED_REGEX.test(attrs)) continue;

    const { line, column } = getLineAndCol(content, m.index);
    if (isLineDisabled(lines, line)) continue;

    issues.push({
      filePath,
      line,
      column,
      ruleId: "bidi-directional-icon",
      severity,
      message: `Directional icon <${tagName} /> may point the wrong way in RTL. Add "rtl:rotate-180" or handle RTL mirroring explicitly.`,
      match: m[0].slice(0, 80),
      suggestion: 'Add className="rtl:rotate-180"',
      fixable: false,
    });
  }

  return issues;
}

/**
 * Detects universal non-directional icons (Play, Pause, Check, Clock, Search, Volume, Heart, Star)
 * that should NOT be mirrored in RTL layouts, flagging accidental `rtl:rotate-180` or `rtl:-scale-x-100`.
 */
const UNIVERSAL_ICON_TAG_REGEX =
  /<(Play|Pause|Check|CheckCircle|CheckCircle2|Clock|Search|Volume|Volume2|VolumeX|Music|Heart|Star|Plus|Minus|X|Trash|Trash2)\b([^>]*)>/g;
const ACCIDENTAL_MIRROR_REGEX = /\b(rtl:rotate-180|rtl:-scale-x-100|rtl:scale-x-\[-1\])\b/;

export function scanOverMirroredIcons(
  filePath: string,
  content: string,
  severity: Exclude<Severity, "off">
): BiDiIssue[] {
  const issues: BiDiIssue[] = [];
  const lines = content.split("\n");

  UNIVERSAL_ICON_TAG_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = UNIVERSAL_ICON_TAG_REGEX.exec(content)) !== null) {
    const tagName = m[1];
    const attrs = m[2] || "";
    const mirrorMatch = attrs.match(ACCIDENTAL_MIRROR_REGEX);
    if (!mirrorMatch) continue;

    const { line, column } = getLineAndCol(content, m.index);
    if (isLineDisabled(lines, line)) continue;

    issues.push({
      filePath,
      line,
      column,
      ruleId: "bidi-over-mirrored-icon",
      severity,
      message: `Universal icon <${tagName} /> should not be mirrored in RTL (remove "${mirrorMatch[1]}").`,
      match: mirrorMatch[1],
      suggestion: `Remove ${mirrorMatch[1]}`,
      fixable: false,
    });
  }

  return issues;
}
