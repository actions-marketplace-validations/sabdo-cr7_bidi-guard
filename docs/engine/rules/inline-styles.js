/**
 * Maps physical React/JSX inline style properties (camelCase) to their CSS Logical Property equivalents.
 */
const INLINE_PROP_MAP = new Map([
    ["marginLeft", "marginInlineStart"],
    ["marginRight", "marginInlineEnd"],
    ["paddingLeft", "paddingInlineStart"],
    ["paddingRight", "paddingInlineEnd"],
    ["borderLeft", "borderInlineStart"],
    ["borderRight", "borderInlineEnd"],
    ["borderLeftWidth", "borderInlineStartWidth"],
    ["borderRightWidth", "borderInlineEndWidth"],
    ["borderLeftColor", "borderInlineStartColor"],
    ["borderRightColor", "borderInlineEndColor"],
    ["borderTopLeftRadius", "borderStartStartRadius"],
    ["borderTopRightRadius", "borderStartEndRadius"],
    ["borderBottomLeftRadius", "borderEndStartRadius"],
    ["borderBottomRightRadius", "borderEndEndRadius"],
]);
const STYLE_BLOCK_REGEX = /\bstyle\s*=\s*\{\s*\{([\s\S]*?)\}\s*\}/g;
const INLINE_KEY_REGEX = /\b(marginLeft|marginRight|paddingLeft|paddingRight|borderLeft(?:Width|Color)?|borderRight(?:Width|Color)?|borderTopLeftRadius|borderTopRightRadius|borderBottomLeftRadius|borderBottomRightRadius)\s*:/g;
const TEXT_ALIGN_INLINE_REGEX = /\btextAlign\s*:\s*(["'])(left|right)\1/g;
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
/**
 * Scans React/JSX `style={{ ... }}` blocks for physical camelCase CSS properties
 * and suggests auto-fixable CSS Logical Property equivalents.
 */
export function scanJsxInlineStyles(filePath, content, severity) {
    const issues = [];
    const lines = content.split("\n");
    STYLE_BLOCK_REGEX.lastIndex = 0;
    let blockMatch;
    while ((blockMatch = STYLE_BLOCK_REGEX.exec(content)) !== null) {
        const inner = blockMatch[1];
        if (!inner)
            continue;
        const innerOffset = blockMatch.index + blockMatch[0].indexOf(inner);
        // 1. Physical camelCase properties
        INLINE_KEY_REGEX.lastIndex = 0;
        let m;
        while ((m = INLINE_KEY_REGEX.exec(inner)) !== null) {
            const prop = m[1];
            const logical = INLINE_PROP_MAP.get(prop);
            if (!logical)
                continue;
            const absStart = innerOffset + m.index;
            const absEnd = absStart + prop.length;
            const { line, column } = getLineAndCol(content, absStart);
            if (isLineDisabled(lines, line))
                continue;
            issues.push({
                filePath,
                line,
                column,
                ruleId: "jsx-inline-physical-style",
                severity,
                message: `Physical inline style "${prop}" breaks RTL layouts. Use logical "${logical}".`,
                match: prop,
                suggestion: logical,
                fixable: true,
                startOffset: absStart,
                endOffset: absEnd,
            });
        }
        // 2. textAlign: "left" | "right"
        TEXT_ALIGN_INLINE_REGEX.lastIndex = 0;
        while ((m = TEXT_ALIGN_INLINE_REGEX.exec(inner)) !== null) {
            const quote = m[1];
            const dirVal = m[2];
            const logicalVal = dirVal === "left" ? "start" : "end";
            const valIdx = m[0].lastIndexOf(dirVal);
            const absStart = innerOffset + m.index + valIdx;
            const absEnd = absStart + dirVal.length;
            const { line, column } = getLineAndCol(content, absStart);
            if (isLineDisabled(lines, line))
                continue;
            issues.push({
                filePath,
                line,
                column,
                ruleId: "jsx-inline-physical-style",
                severity,
                message: `Physical inline style textAlign: ${quote}${dirVal}${quote} breaks RTL layouts. Use ${quote}${logicalVal}${quote}.`,
                match: `textAlign: ${quote}${dirVal}${quote}`,
                suggestion: logicalVal,
                fixable: true,
                startOffset: absStart,
                endOffset: absEnd,
            });
        }
    }
    return issues;
}
//# sourceMappingURL=inline-styles.js.map