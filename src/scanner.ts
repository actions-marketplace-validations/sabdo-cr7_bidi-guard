import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_CONFIG,
  type BiDiGuardConfig,
  type BiDiIssue,
  type FileScanResult,
  type ScanSummary,
} from "./types.js";
import { scanTailwindClasses } from "./rules/tailwind.js";
import { scanCssPhysicalProperties } from "./rules/css.js";
import { scanDirectionalIcons, scanOverMirroredIcons } from "./rules/directional-icons.js";
import { scanIsolatedInputs } from "./rules/isolated-data.js";
import { scanJsxInlineStyles } from "./rules/inline-styles.js";
import { scanArabicLetterSpacing } from "./rules/typography.js";
import { scanTrojanSource } from "./rules/trojan-source.js";

const MARKUP_EXTS = new Set([".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".html"]);
const STYLE_EXTS = new Set([".css", ".scss", ".sass", ".less"]);

export function loadConfig(targetDir: string): BiDiGuardConfig {
  const configPath = path.join(targetDir, ".bidiguardrc.json");
  if (!fs.existsSync(configPath)) {
    return DEFAULT_CONFIG;
  }

  try {
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8")) as Partial<BiDiGuardConfig>;
    return {
      include: Array.isArray(raw.include) ? raw.include : DEFAULT_CONFIG.include,
      ignore: Array.isArray(raw.ignore)
        ? Array.from(new Set([...DEFAULT_CONFIG.ignore, ...raw.ignore]))
        : DEFAULT_CONFIG.ignore,
      rules: {
        ...DEFAULT_CONFIG.rules,
        ...(raw.rules || {}),
      },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function collectFiles(targetPath: string, config: BiDiGuardConfig): string[] {
  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Target path does not exist: ${resolved}`);
  }

  const stat = fs.statSync(resolved);
  if (stat.isFile()) {
    return [resolved];
  }

  const includeSet = new Set(config.include.map((ext) => ext.toLowerCase()));
  const ignoreSet = new Set(config.ignore);
  const files: string[] = [];

  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (ignoreSet.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (includeSet.has(ext)) {
          files.push(fullPath);
        }
      }
    }
  }

  walk(resolved);
  return files;
}

export function scanContent(
  filePath: string,
  content: string,
  config: BiDiGuardConfig = DEFAULT_CONFIG
): BiDiIssue[] {
  const ext = path.extname(filePath).toLowerCase();
  const issues: BiDiIssue[] = [];

  if (config.rules["bidi-trojan-source"] !== "off") {
    issues.push(
      ...scanTrojanSource(filePath, content, config.rules["bidi-trojan-source"])
    );
  }

  if (MARKUP_EXTS.has(ext)) {
    if (config.rules["tailwind-physical-class"] !== "off") {
      issues.push(
        ...scanTailwindClasses(filePath, content, config.rules["tailwind-physical-class"])
      );
    }
    if (config.rules["jsx-inline-physical-style"] !== "off") {
      issues.push(
        ...scanJsxInlineStyles(filePath, content, config.rules["jsx-inline-physical-style"])
      );
    }
    if (config.rules["bidi-directional-icon"] !== "off") {
      issues.push(
        ...scanDirectionalIcons(filePath, content, config.rules["bidi-directional-icon"])
      );
    }
    if (config.rules["bidi-over-mirrored-icon"] !== "off") {
      issues.push(
        ...scanOverMirroredIcons(filePath, content, config.rules["bidi-over-mirrored-icon"])
      );
    }
    if (config.rules["bidi-isolated-input"] !== "off") {
      issues.push(
        ...scanIsolatedInputs(filePath, content, config.rules["bidi-isolated-input"])
      );
    }
    if (config.rules["bidi-arabic-letter-spacing"] !== "off") {
      issues.push(
        ...scanArabicLetterSpacing(filePath, content, config.rules["bidi-arabic-letter-spacing"])
      );
    }
  }

  if (STYLE_EXTS.has(ext) || ext === ".vue" || ext === ".svelte" || ext === ".html") {
    if (config.rules["css-physical-property"] !== "off") {
      issues.push(
        ...scanCssPhysicalProperties(filePath, content, config.rules["css-physical-property"])
      );
    }
  }

  return issues.sort((a, b) => a.line - b.line || a.column - b.column);
}

/**
 * Applies all fixable BiDi issues to a string cleanly in reverse offset order
 * so earlier offsets never shift.
 */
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
    // Prevent overlapping replacements
    if (end > lastStart) continue;
    output = output.slice(0, start) + (issue.suggestion as string) + output.slice(end);
    lastStart = start;
    fixedCount++;
  }

  return { fixedContent: output, fixedCount };
}

export function scanProject(
  targetPath: string,
  options: {
    fix?: boolean;
    dryRun?: boolean;
    config?: BiDiGuardConfig;
  } = {}
): ScanSummary {
  const startTime = Date.now();
  const baseDir = fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()
    ? targetPath
    : path.dirname(path.resolve(targetPath));
  const config = options.config || loadConfig(baseDir);
  const files = collectFiles(targetPath, config);

  const results: FileScanResult[] = [];
  let totalIssues = 0;
  let errors = 0;
  let warnings = 0;
  let fixableIssues = 0;
  let totalFixed = 0;

  for (const filePath of files) {
    const original = fs.readFileSync(filePath, "utf8");
    const issues = scanContent(filePath, original, config);

    let fixedCount = 0;
    if (options.fix && issues.length > 0) {
      const { fixedContent, fixedCount: count } = applyFixesToContent(original, issues);
      fixedCount = count;
      if (count > 0 && !options.dryRun) {
        fs.writeFileSync(filePath, fixedContent, "utf8");
      }
      totalFixed += fixedCount;
    }

    if (issues.length > 0) {
      results.push({ filePath, issues, fixedCount });
      totalIssues += issues.length;
      for (const issue of issues) {
        if (issue.severity === "error") errors++;
        else warnings++;
        if (issue.fixable) fixableIssues++;
      }
    }
  }

  // Compute an intuitive 0-100 BiDi Health Score
  const penalty = errors * 2 + warnings * 0.5;
  const baseline = Math.max(files.length * 4, 20);
  const healthScore =
    totalIssues === 0
      ? 100
      : Math.max(0, Math.round(100 - Math.min(100, (penalty / baseline) * 100)));

  return {
    scannedFiles: files.length,
    filesWithIssues: results.length,
    totalIssues,
    errors,
    warnings,
    fixableIssues,
    fixedCount: totalFixed,
    healthScore,
    durationMs: Date.now() - startTime,
    results,
  };
}
