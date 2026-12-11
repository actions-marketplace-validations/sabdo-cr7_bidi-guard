const CSS_PHYSICAL_PROPERTIES = [
    { property: "margin-left", logicalProperty: "margin-inline-start" },
    { property: "margin-right", logicalProperty: "margin-inline-end" },
    { property: "padding-left", logicalProperty: "padding-inline-start" },
    { property: "padding-right", logicalProperty: "padding-inline-end" },
    { property: "border-left", logicalProperty: "border-inline-start" },
    { property: "border-right", logicalProperty: "border-inline-end" },
    { property: "border-left-width", logicalProperty: "border-inline-start-width" },
    { property: "border-right-width", logicalProperty: "border-inline-end-width" },
    { property: "border-left-color", logicalProperty: "border-inline-start-color" },
    { property: "border-right-color", logicalProperty: "border-inline-end-color" },
    { property: "border-top-left-radius", logicalProperty: "border-start-start-radius" },
    { property: "border-top-right-radius", logicalProperty: "border-start-end-radius" },
    { property: "border-bottom-left-radius", logicalProperty: "border-end-start-radius" },
    { property: "border-bottom-right-radius", logicalProperty: "border-end-end-radius" },
];
const CSS_PROP_MAP = new Map(CSS_PHYSICAL_PROPERTIES.map((r) => [r.property, r.logicalProperty]));
const PROP_REGEX = /\b(margin-left|margin-right|padding-left|padding-right|border-left(?:-width|-color)?|border-right(?:-width|-color)?|border-top-left-radius|border-top-right-radius|border-bottom-left-radius|border-bottom-right-radius)\s*:/g;
const VALUE_ALIGN_REGEX = /\b(text-align|float|clear)\s*:\s*(left|right)\b/g;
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
export function scanCssPhysicalProperties(filePath, content, severity) {
    const issues = [];
    const lines = content.split("\n");
    PROP_REGEX.lastIndex = 0;
    let m;
    while ((m = PROP_REGEX.exec(content)) !== null) {
        const prop = m[1];
        const logical = CSS_PROP_MAP.get(prop);
        if (!logical)
            continue;
        const absStart = m.index;
        const absEnd = absStart + prop.length;
        const { line, column } = getLineAndCol(content, absStart);
        if (isLineDisabled(lines, line))
            continue;
        issues.push({
            filePath,
            line,
            column,
            ruleId: "css-physical-property",
            severity,
            message: `Physical CSS property "${prop}" does not flip in RTL. Use logical "${logical}".`,
            match: prop,
            suggestion: logical,
            fixable: true,
            startOffset: absStart,
            endOffset: absEnd,
        });
    }
    VALUE_ALIGN_REGEX.lastIndex = 0;
    while ((m = VALUE_ALIGN_REGEX.exec(content)) !== null) {
        const fullMatch = m[0];
        const prop = m[1];
        const dir = m[2];
        const logicalVal = prop === "text-align"
            ? dir === "left"
                ? "start"
                : "end"
            : dir === "left"
                ? "inline-start"
                : "inline-end";
        const replacement = `${prop}: ${logicalVal}`;
        const absStart = m.index;
        const absEnd = absStart + fullMatch.length;
        const { line, column } = getLineAndCol(content, absStart);
        if (isLineDisabled(lines, line))
            continue;
        issues.push({
            filePath,
            line,
            column,
            ruleId: "css-physical-property",
            severity,
            message: `Physical CSS declaration "${fullMatch}" breaks RTL alignment. Use "${replacement}".`,
            match: fullMatch,
            suggestion: replacement,
            fixable: true,
            startOffset: absStart,
            endOffset: absEnd,
        });
    }
    return issues;
}
//# sourceMappingURL=css.js.map