/**
 * Detects <input> fields for phone numbers, emails, URLs, OTP codes, credit cards, or numeric inputs
 * that omit `dir="ltr"`, causing scrambled formatting in RTL layouts (e.g. `+213 555-1234` -> `555-1234 213+`).
 * Auto-fixable: inserts ` dir="ltr"` right after `<input` without reformatting surrounding JSX.
 */
const INPUT_TAG_REGEX = /<input\b([^>]*?)>/gi;
const SENSITIVE_TYPE_REGEX = /\btype\s*=\s*["'](tel|email|url)["']/i;
const SENSITIVE_INPUTMODE_REGEX = /\binputMode\s*=\s*["'](numeric|tel|email|url)["']/i;
const SENSITIVE_AUTOCOMPLETE_REGEX = /\bautoComplete\s*=\s*["'](one-time-code|cc-number|cc-exp|cc-csc|tel|email)["']/i;
const HAS_DIR_ATTR_REGEX = /\bdir\s*=/i;
function getLineAndCol(content, offset) {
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
function isLineDisabled(lines, lineNumber) {
    const current = lines[lineNumber - 1] || "";
    const prev = lines[lineNumber - 2] || "";
    return (current.includes("bidi-guard-disable") ||
        prev.includes("bidi-guard-disable-next-line"));
}
export function scanIsolatedInputs(filePath, content, severity) {
    const issues = [];
    const lines = content.split("\n");
    INPUT_TAG_REGEX.lastIndex = 0;
    let m;
    while ((m = INPUT_TAG_REGEX.exec(content)) !== null) {
        const attrs = m[1] || "";
        if (HAS_DIR_ATTR_REGEX.test(attrs))
            continue;
        const typeMatch = attrs.match(SENSITIVE_TYPE_REGEX);
        const modeMatch = !typeMatch ? attrs.match(SENSITIVE_INPUTMODE_REGEX) : null;
        const autoMatch = !typeMatch && !modeMatch ? attrs.match(SENSITIVE_AUTOCOMPLETE_REGEX) : null;
        if (!typeMatch && !modeMatch && !autoMatch)
            continue;
        const reason = typeMatch
            ? `type="${typeMatch[1]}"`
            : modeMatch
                ? `inputMode="${modeMatch[1]}"`
                : `autoComplete="${autoMatch[1]}"`;
        const { line, column } = getLineAndCol(content, m.index);
        if (isLineDisabled(lines, line))
            continue;
        // Exact insertion point right after `<input` (length 6)
        const insertAt = m.index + 6;
        issues.push({
            filePath,
            line,
            column,
            ruleId: "bidi-isolated-input",
            severity,
            message: `<input ${reason} /> lacks dir="ltr", which causes reversed numbers/symbols in RTL locales.`,
            match: `<input`,
            suggestion: `<input dir="ltr"`,
            fixable: true,
            startOffset: m.index,
            endOffset: insertAt,
        });
    }
    return issues;
}
//# sourceMappingURL=isolated-data.js.map