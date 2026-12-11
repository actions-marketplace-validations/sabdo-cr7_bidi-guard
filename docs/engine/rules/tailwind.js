/**
 * Maps physical Tailwind CSS utilities to their CSS Logical Property equivalents (Tailwind v3.3+ / v4).
 */
const TAILWIND_LOGICAL_MAPPINGS = [
    // Margins & Paddings
    { pattern: /^ml-(.+)$/, replace: (_, v) => `ms-${v}`, mirror: (_, v) => `mr-${v}`, description: "margin-inline-start" },
    { pattern: /^mr-(.+)$/, replace: (_, v) => `me-${v}`, mirror: (_, v) => `ml-${v}`, description: "margin-inline-end" },
    { pattern: /^pl-(.+)$/, replace: (_, v) => `ps-${v}`, mirror: (_, v) => `pr-${v}`, description: "padding-inline-start" },
    { pattern: /^pr-(.+)$/, replace: (_, v) => `pe-${v}`, mirror: (_, v) => `pl-${v}`, description: "padding-inline-end" },
    // Scroll Margins & Paddings
    { pattern: /^scroll-ml-(.+)$/, replace: (_, v) => `scroll-ms-${v}`, mirror: (_, v) => `scroll-mr-${v}`, description: "scroll-margin-inline-start" },
    { pattern: /^scroll-mr-(.+)$/, replace: (_, v) => `scroll-me-${v}`, mirror: (_, v) => `scroll-ml-${v}`, description: "scroll-margin-inline-end" },
    { pattern: /^scroll-pl-(.+)$/, replace: (_, v) => `scroll-ps-${v}`, mirror: (_, v) => `scroll-pr-${v}`, description: "scroll-padding-inline-start" },
    { pattern: /^scroll-pr-(.+)$/, replace: (_, v) => `scroll-pe-${v}`, mirror: (_, v) => `scroll-pl-${v}`, description: "scroll-padding-inline-end" },
    // Positioning (left / right -> start / end)
    { pattern: /^left-(.+)$/, replace: (_, v) => `start-${v}`, mirror: (_, v) => `right-${v}`, description: "inset-inline-start" },
    { pattern: /^right-(.+)$/, replace: (_, v) => `end-${v}`, mirror: (_, v) => `left-${v}`, description: "inset-inline-end" },
    // Text alignment
    { pattern: /^text-left$/, replace: () => "text-start", mirror: () => "text-right", description: "text-align: start" },
    { pattern: /^text-right$/, replace: () => "text-end", mirror: () => "text-left", description: "text-align: end" },
    // Floats & Clears
    { pattern: /^float-left$/, replace: () => "float-start", mirror: () => "float-right", description: "float: inline-start" },
    { pattern: /^float-right$/, replace: () => "float-end", mirror: () => "float-left", description: "float: inline-end" },
    { pattern: /^clear-left$/, replace: () => "clear-start", mirror: () => "clear-right", description: "clear: inline-start" },
    { pattern: /^clear-right$/, replace: () => "clear-end", mirror: () => "clear-left", description: "clear: inline-end" },
    // Borders
    { pattern: /^border-l$/, replace: () => "border-s", mirror: () => "border-r", description: "border-inline-start" },
    { pattern: /^border-r$/, replace: () => "border-e", mirror: () => "border-l", description: "border-inline-end" },
    { pattern: /^border-l-(.+)$/, replace: (_, v) => `border-s-${v}`, mirror: (_, v) => `border-r-${v}`, description: "border-inline-start" },
    { pattern: /^border-r-(.+)$/, replace: (_, v) => `border-e-${v}`, mirror: (_, v) => `border-l-${v}`, description: "border-inline-end" },
    // Border Radius
    { pattern: /^rounded-l$/, replace: () => "rounded-s", mirror: () => "rounded-r", description: "border-start-radius" },
    { pattern: /^rounded-r$/, replace: () => "rounded-e", mirror: () => "rounded-l", description: "border-end-radius" },
    { pattern: /^rounded-l-(.+)$/, replace: (_, v) => `rounded-s-${v}`, mirror: (_, v) => `rounded-r-${v}`, description: "border-start-radius" },
    { pattern: /^rounded-r-(.+)$/, replace: (_, v) => `rounded-e-${v}`, mirror: (_, v) => `rounded-l-${v}`, description: "border-end-radius" },
    { pattern: /^rounded-tl$/, replace: () => "rounded-ss", mirror: () => "rounded-tr", description: "border-start-start-radius" },
    { pattern: /^rounded-tr$/, replace: () => "rounded-se", mirror: () => "rounded-tl", description: "border-start-end-radius" },
    { pattern: /^rounded-bl$/, replace: () => "rounded-es", mirror: () => "rounded-br", description: "border-end-start-radius" },
    { pattern: /^rounded-br$/, replace: () => "rounded-ee", mirror: () => "rounded-bl", description: "border-end-end-radius" },
    { pattern: /^rounded-tl-(.+)$/, replace: (_, v) => `rounded-ss-${v}`, mirror: (_, v) => `rounded-tr-${v}`, description: "border-start-start-radius" },
    { pattern: /^rounded-tr-(.+)$/, replace: (_, v) => `rounded-se-${v}`, mirror: (_, v) => `rounded-tl-${v}`, description: "border-start-end-radius" },
    { pattern: /^rounded-bl-(.+)$/, replace: (_, v) => `rounded-es-${v}`, mirror: (_, v) => `rounded-br-${v}`, description: "border-end-start-radius" },
    { pattern: /^rounded-br-(.+)$/, replace: (_, v) => `rounded-ee-${v}`, mirror: (_, v) => `rounded-bl-${v}`, description: "border-end-end-radius" },
];
/**
 * Matches className="..." / class="..." / cn("...", ...) / clsx("...", ...) string literals
 */
const STRING_LITERAL_REGEX = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
/**
 * Detects intentional RTL/LTR conditional expressions such as:
 *   isRTL ? "text-right" : "text-left"
 *   dir === "rtl" ? "pr-4" : "pl-4"
 *   language === "ar" && "mr-2"
 */
const RTL_CONDITION_REGEX = /(?:\bisRtl\b|\bisRTL\b|\bisArabic\b|\bdir\s*===?\s*['"](?:rtl|ltr)['"]|\bdirection\s*===?\s*['"](?:rtl|ltr)['"]|\blang(?:uage)?\s*===?\s*['"](?:ar|he|fa|ur)['"]|\blocale\s*===?\s*['"](?:ar|he|fa|ur)['"])/i;
const INVALID_OUTSIDE_BRACKETS = /["'`{}();,]/;
function hasInvalidSyntaxChars(token) {
    let bracketDepth = 0;
    for (let i = 0; i < token.length; i++) {
        const ch = token[i];
        if (ch === "[") {
            bracketDepth++;
        }
        else if (ch === "]") {
            bracketDepth = Math.max(0, bracketDepth - 1);
        }
        else if (bracketDepth === 0 && INVALID_OUTSIDE_BRACKETS.test(ch)) {
            return true;
        }
    }
    return bracketDepth !== 0;
}
/**
 * Splits a Tailwind token into variant prefixes (e.g. `sm:hover:`), optional `!` / `-`, and base utility.
 */
export function convertTailwindToken(token) {
    if (!token || token.includes("${") || token.includes("://") || hasInvalidSyntaxChars(token)) {
        return null;
    }
    // Skip tokens already scoped explicitly to rtl: or ltr:
    if (/(^|:)(rtl|ltr):/.test(token))
        return null;
    // Split variants on `:` outside arbitrary brackets `[...]`
    let bracketDepth = 0;
    let lastColon = -1;
    for (let i = 0; i < token.length; i++) {
        const ch = token[i];
        if (ch === "[")
            bracketDepth++;
        else if (ch === "]")
            bracketDepth = Math.max(0, bracketDepth - 1);
        else if (ch === ":" && bracketDepth === 0)
            lastColon = i;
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
            const mirrored = mapping.mirror(m[0], ...m.slice(1));
            return {
                logical: `${variants}${importantPrefix}${negativePrefix}${converted}`,
                mirror: `${variants}${importantPrefix}${negativePrefix}${mirrored}`,
                variants,
                utility: `${negativePrefix}${utility}`,
                description: mapping.description,
            };
        }
    }
    return null;
}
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
 * Checks whether a string literal appears in a class-like context:
 * - `className="..."`, `class="..."`, `className={...}`
 * - Single-line or deeply nested multi-line `cn(...)`, `clsx(...)`, `classNames(...)`, `twMerge(...)`, `cva(...)`
 */
function isClassContext(content, literalStart) {
    const fastStart = Math.max(0, literalStart - 160);
    const fastBefore = content.slice(fastStart, literalStart);
    if (/(?:className|class)\s*=\s*(?:\{[^}]*)?$/.test(fastBefore)) {
        return true;
    }
    // Balanced-paren walk backwards (up to 1500 chars) to support multi-line cva() / cn() variant objects
    const scanLimit = Math.max(0, literalStart - 1500);
    let parenDepth = 0;
    for (let i = literalStart - 1; i >= scanLimit; i--) {
        const ch = content[i];
        if (ch === ")") {
            parenDepth++;
        }
        else if (ch === "(") {
            if (parenDepth === 0) {
                const prefix = content.slice(Math.max(0, i - 24), i);
                if (/\b(?:cn|clsx|classNames|twMerge|cva)\s*$/.test(prefix)) {
                    return true;
                }
                // Keep walking out of nested grouping parens (e.g. inside cva callbacks)
            }
            else {
                parenDepth--;
            }
        }
        else if (ch === ";" && parenDepth === 0) {
            break;
        }
    }
    return false;
}
/**
 * Checks whether a string literal is directly controlled by an intentional RTL/LTR ternary or logical-AND check.
 */
function isIntentionalRtlConditional(content, literalStart) {
    const lookbackStart = Math.max(0, literalStart - 160);
    const before = content.slice(lookbackStart, literalStart);
    // Restrict to the active JSX attribute or function argument segment
    const boundaryIdx = Math.max(before.lastIndexOf("className="), before.lastIndexOf("class="), before.lastIndexOf(";"), before.lastIndexOf("\n\n"));
    const expr = boundaryIdx >= 0 ? before.slice(boundaryIdx) : before;
    if (!RTL_CONDITION_REGEX.test(expr))
        return false;
    // Must have a ternary `?` or logical `&&` after the RTL condition
    const condMatch = RTL_CONDITION_REGEX.exec(expr);
    if (!condMatch)
        return false;
    const afterCond = expr.slice(condMatch.index + condMatch[0].length);
    return /[?]|&&/.test(afterCond);
}
/**
 * Extracts clean class segments from a template literal, separating static text from `${...}` expressions
 * and skipping interpolations that already handle RTL explicitly.
 */
function extractTemplateSegments(rawInner, contentBaseOffset) {
    const segments = [];
    let staticStart = 0;
    let i = 0;
    while (i < rawInner.length) {
        if (rawInner[i] === "$" && rawInner[i + 1] === "{") {
            if (i > staticStart) {
                segments.push({
                    text: rawInner.slice(staticStart, i),
                    baseOffset: contentBaseOffset + staticStart,
                });
            }
            // Find matching closing `}` for `${...}`
            let depth = 1;
            let j = i + 2;
            let inQuote = null;
            while (j < rawInner.length && depth > 0) {
                const ch = rawInner[j];
                if (inQuote) {
                    if (ch === "\\") {
                        j += 2;
                        continue;
                    }
                    if (ch === inQuote)
                        inQuote = null;
                }
                else {
                    if (ch === '"' || ch === "'" || ch === "`")
                        inQuote = ch;
                    else if (ch === "{")
                        depth++;
                    else if (ch === "}")
                        depth--;
                }
                j++;
            }
            const exprStart = i + 2;
            const exprEnd = depth === 0 ? j - 1 : j;
            const expr = rawInner.slice(exprStart, exprEnd);
            // Only scan inner string literals if the expression is NOT an explicit RTL conditional
            if (!RTL_CONDITION_REGEX.test(expr)) {
                const innerQuoteRegex = /(["'])((?:\\.|(?!\1)[^\\])*)\1/g;
                let innerMatch;
                while ((innerMatch = innerQuoteRegex.exec(expr)) !== null) {
                    if (innerMatch[2]) {
                        segments.push({
                            text: innerMatch[2],
                            baseOffset: contentBaseOffset + exprStart + innerMatch.index + 1,
                        });
                    }
                }
            }
            i = j;
            staticStart = j;
        }
        else {
            i++;
        }
    }
    if (staticStart < rawInner.length) {
        segments.push({
            text: rawInner.slice(staticStart),
            baseOffset: contentBaseOffset + staticStart,
        });
    }
    return segments;
}
/**
 * Checks whether a physical token is visually symmetric within its sibling class list:
 *  - Exact mirror pair present (e.g. `left-0 right-0`, `pl-4 pr-4`, `rounded-tl-lg rounded-tr-lg`)
 *  - Horizontal centering pair (`left-1/2 -translate-x-1/2` or `right-1/2 translate-x-1/2`)
 */
function isSymmetricInClassList(converted, tokenSet) {
    if (tokenSet.has(converted.mirror))
        return true;
    if (converted.utility === "left-1/2" &&
        tokenSet.has(`${converted.variants}-translate-x-1/2`)) {
        return true;
    }
    if (converted.utility === "right-1/2" &&
        tokenSet.has(`${converted.variants}translate-x-1/2`)) {
        return true;
    }
    return false;
}
function scanClassSegment(segment, filePath, content, lines, severity, issues) {
    const tokenRegex = /[^\s]+/g;
    const tokens = [];
    let tokenMatch;
    while ((tokenMatch = tokenRegex.exec(segment.text)) !== null) {
        tokens.push({ value: tokenMatch[0], index: tokenMatch.index });
    }
    if (tokens.length === 0)
        return;
    const tokenSet = new Set(tokens.map((t) => t.value));
    for (const { value: token, index } of tokens) {
        const converted = convertTailwindToken(token);
        if (!converted)
            continue;
        if (isSymmetricInClassList(converted, tokenSet))
            continue;
        const absStart = segment.baseOffset + index;
        const absEnd = absStart + token.length;
        const { line, column } = getLineAndCol(content, absStart);
        if (isLineDisabled(lines, line))
            continue;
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
export function scanTailwindClasses(filePath, content, severity) {
    const issues = [];
    const lines = content.split("\n");
    STRING_LITERAL_REGEX.lastIndex = 0;
    let literalMatch;
    while ((literalMatch = STRING_LITERAL_REGEX.exec(content)) !== null) {
        const quote = literalMatch[1];
        const literalStart = literalMatch.index;
        const rawInner = literalMatch[2];
        if (!rawInner || !isClassContext(content, literalStart))
            continue;
        if (quote === "`") {
            const segments = extractTemplateSegments(rawInner, literalStart + 1);
            for (const seg of segments) {
                scanClassSegment(seg, filePath, content, lines, severity, issues);
            }
            continue;
        }
        if (isIntentionalRtlConditional(content, literalStart))
            continue;
        scanClassSegment({ text: rawInner, baseOffset: literalStart + 1 }, filePath, content, lines, severity, issues);
    }
    return issues;
}
//# sourceMappingURL=tailwind.js.map