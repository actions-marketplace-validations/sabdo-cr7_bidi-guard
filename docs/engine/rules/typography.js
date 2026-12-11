/**
 * Arabic is a cursive connected script: applying positive letter-spacing
 * (`tracking-wide`, `tracking-wider`, `tracking-widest`) breaks letter connections
 * and renders Arabic text unreadable unless reset with `rtl:tracking-normal` or scoped to `ltr:`.
 */
const STRING_LITERAL_REGEX = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
const POSITIVE_TRACKING_REGEX = /^(?:[a-z0-9-]+:)*tracking-(wide|wider|widest)$/;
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
function isClassContext(content, literalStart) {
    const lookbackStart = Math.max(0, literalStart - 160);
    const before = content.slice(lookbackStart, literalStart);
    return /(?:className|class)\s*=\s*(?:\{[^}]*)?$|(?:cn|clsx|classNames|twMerge|cva)\s*\([^)]*$/.test(before);
}
export function scanArabicLetterSpacing(filePath, content, severity) {
    const issues = [];
    const lines = content.split("\n");
    STRING_LITERAL_REGEX.lastIndex = 0;
    let literalMatch;
    while ((literalMatch = STRING_LITERAL_REGEX.exec(content)) !== null) {
        const literalStart = literalMatch.index;
        const rawInner = literalMatch[2];
        if (!rawInner || !rawInner.includes("tracking-") || !isClassContext(content, literalStart)) {
            continue;
        }
        // If the class list already resets tracking for RTL, skip it
        if (/\brtl:tracking-(?:normal|0|\[0(?:px|em)?\])\b/.test(rawInner)) {
            continue;
        }
        const tokenRegex = /[^\s"'`{}();,]+/g;
        let tokenMatch;
        while ((tokenMatch = tokenRegex.exec(rawInner)) !== null) {
            const token = tokenMatch[0];
            // Skip tokens already scoped to ltr: or rtl:
            if (/(^|:)(ltr|rtl):/.test(token))
                continue;
            if (!POSITIVE_TRACKING_REGEX.test(token))
                continue;
            const absStart = literalStart + 1 + tokenMatch.index;
            const absEnd = absStart + token.length;
            const { line, column } = getLineAndCol(content, absStart);
            if (isLineDisabled(lines, line))
                continue;
            issues.push({
                filePath,
                line,
                column,
                ruleId: "bidi-arabic-letter-spacing",
                severity,
                message: `Positive letter-spacing "${token}" breaks cursive Arabic script connections. Add "rtl:tracking-normal" or scope to "ltr:${token}".`,
                match: token,
                suggestion: `${token} rtl:tracking-normal`,
                fixable: true,
                startOffset: absStart,
                endOffset: absEnd,
            });
        }
    }
    return issues;
}
//# sourceMappingURL=typography.js.map