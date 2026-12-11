import { DEFAULT_CONFIG, type BiDiGuardConfig, type BiDiIssue } from "./types.js";
import { scanTailwindClasses, convertTailwindToken } from "./rules/tailwind.js";
import { scanCssPhysicalProperties } from "./rules/css.js";
import { scanDirectionalIcons, scanOverMirroredIcons } from "./rules/directional-icons.js";
import { scanIsolatedInputs } from "./rules/isolated-data.js";
import { scanJsxInlineStyles } from "./rules/inline-styles.js";
import { scanArabicLetterSpacing } from "./rules/typography.js";
import { scanTrojanSource } from "./rules/trojan-source.js";

const MARKUP_EXTS = new Set([".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".html"]);
const STYLE_EXTS = new Set([".css", ".scss", ".sass", ".less"]);

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot >= 0 ? fileName.slice(dot).toLowerCase() : ".tsx";
}

export function scanBrowserContent(
  fileName: string,
  content: string,
  config: BiDiGuardConfig = DEFAULT_CONFIG
): BiDiIssue[] {
  const ext = getExtension(fileName);
  const issues: BiDiIssue[] = [];

  if (config.rules["bidi-trojan-source"] !== "off") {
    issues.push(
      ...scanTrojanSource(fileName, content, config.rules["bidi-trojan-source"])
    );
  }

  if (MARKUP_EXTS.has(ext)) {
    if (config.rules["tailwind-physical-class"] !== "off") {
      issues.push(
        ...scanTailwindClasses(fileName, content, config.rules["tailwind-physical-class"])
      );
    }
    if (config.rules["jsx-inline-physical-style"] !== "off") {
      issues.push(
        ...scanJsxInlineStyles(fileName, content, config.rules["jsx-inline-physical-style"])
      );
    }
    if (config.rules["bidi-directional-icon"] !== "off") {
      issues.push(
        ...scanDirectionalIcons(fileName, content, config.rules["bidi-directional-icon"])
      );
    }
    if (config.rules["bidi-over-mirrored-icon"] !== "off") {
      issues.push(
        ...scanOverMirroredIcons(fileName, content, config.rules["bidi-over-mirrored-icon"])
      );
    }
    if (config.rules["bidi-isolated-input"] !== "off") {
      issues.push(
        ...scanIsolatedInputs(fileName, content, config.rules["bidi-isolated-input"])
      );
    }
    if (config.rules["bidi-arabic-letter-spacing"] !== "off") {
      issues.push(
        ...scanArabicLetterSpacing(fileName, content, config.rules["bidi-arabic-letter-spacing"])
      );
    }
  }

  if (STYLE_EXTS.has(ext) || ext === ".vue" || ext === ".svelte" || ext === ".html") {
    if (config.rules["css-physical-property"] !== "off") {
      issues.push(
        ...scanCssPhysicalProperties(fileName, content, config.rules["css-physical-property"])
      );
    }
  }

  return issues.sort((a, b) => a.line - b.line || a.column - b.column);
}

export function applyFixesToContent(
  content: string,
  issues: BiDiIssue[]
): { fixedContent: string; fixedCount: number } {
  const fixable = issues
    .filter(
      (i) =>
        i.fixable &&
        typeof i.startOffset === "number" &&
        typeof i.endOffset === "number" &&
        typeof i.suggestion === "string"
    )
    .sort((a, b) => (b.startOffset as number) - (a.startOffset as number));

  if (fixable.length === 0) {
    return { fixedContent: content, fixedCount: 0 };
  }

  let output = content;
  let fixedCount = 0;
  let lastStart = Infinity;

  for (const issue of fixable) {
    const start = issue.startOffset as number;
    const end = issue.endOffset as number;
    if (end > lastStart) continue;
    output = output.slice(0, start) + (issue.suggestion as string) + output.slice(end);
    lastStart = start;
    fixedCount++;
  }

  return { fixedContent: output, fixedCount };
}

export function computeHealthScore(errors: number, warnings: number): number {
  const penalty = errors * 10 + warnings * 4;
  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

export { DEFAULT_CONFIG, convertTailwindToken };
export type { BiDiGuardConfig, BiDiIssue };
