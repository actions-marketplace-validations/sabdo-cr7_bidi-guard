export type Severity = "error" | "warning" | "off";

export type RuleId =
  | "tailwind-physical-class"
  | "css-physical-property"
  | "bidi-directional-icon"
  | "bidi-isolated-input";

export interface BiDiIssue {
  filePath: string;
  line: number;
  column: number;
  ruleId: RuleId;
  severity: Exclude<Severity, "off">;
  message: string;
  match: string;
  suggestion?: string;
  fixable: boolean;
  /** Character offset in the source file for safe auto-fixing */
  startOffset?: number;
  endOffset?: number;
}

export interface BiDiGuardConfig {
  include: string[];
  ignore: string[];
  rules: Record<RuleId, Severity>;
}

export interface FileScanResult {
  filePath: string;
  issues: BiDiIssue[];
  fixedCount: number;
}

export interface ScanSummary {
  scannedFiles: number;
  filesWithIssues: number;
  totalIssues: number;
  errors: number;
  warnings: number;
  fixableIssues: number;
  fixedCount: number;
  healthScore: number;
  durationMs: number;
  results: FileScanResult[];
}

export const DEFAULT_CONFIG: BiDiGuardConfig = {
  include: [".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".html", ".css", ".scss"],
  ignore: [
    "node_modules",
    ".git",
    ".next",
    "dist",
    "build",
    "out",
    "coverage",
    ".turbo",
    ".nuxt",
    ".svelte-kit",
    "vendor",
  ],
  rules: {
    "tailwind-physical-class": "error",
    "css-physical-property": "error",
    "bidi-directional-icon": "warning",
    "bidi-isolated-input": "warning",
  },
};
