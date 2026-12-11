import {
  scanBrowserContent,
  applyFixesToContent,
  computeHealthScore,
} from "./engine/browser.js";

const PRESETS = {
  checkout: {
    fileName: "CheckoutCard.tsx",
    code: `import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function CheckoutCard({ isRTL }: { isRTL: boolean }) {
  return (
    <div className="relative rounded-l-xl border-l-4 pl-4 pr-6 text-left">
      {/* Symmetric pairs are automatically ignored in v1.1 */}
      <div className="absolute left-0 right-0 h-px bg-white/10" />

      <h3 className={cn("font-semibold ml-[13px] sm:mr-2")}>
        Instant Wallet Top-Up
      </h3>

      {/* Intentional RTL ternary is automatically skipped */}
      <p className={isRTL ? "text-right" : "text-left"}>
        Confirm phone number before transfer
      </p>

      <input
        type="tel"
        placeholder="+213 555 01 99"
        className="w-full pl-3 pr-10 text-left"
      />

      <button className="mt-4 flex items-center gap-2 ml-auto">
        <span>Continue</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
`,
  },

  edgecases: {
    fileName: "SmartFilter.tsx",
    code: `import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function SmartFilter({ isRTL, active }: { isRTL: boolean; active: boolean }) {
  return (
    <section
      className={\`relative ml-4 \${isRTL ? "text-right pr-10" : "text-left pl-10"} \${active ? "mr-2" : "mr-1"}\`}
    >
      {/* Centered with left-1/2 + -translate-x-1/2 -> skipped as symmetric */}
      <div className="fixed left-1/2 -translate-x-1/2 top-4" />

      {/* Arbitrary value + negative + important prefixes preserved cleanly */}
      <div className={cn("md:-left-[12px] !pl-3 hover:border-r-2 rounded-tr-xl")}>
        {/* Already rtl:-scoped -> ignored */}
        <span className="rtl:ml-4 ltr:text-left">Scoped safely</span>
      </div>

      {/* Asymmetric padding -> caught! */}
      <div className="pl-8 pr-9">Asymmetric spacing</div>

      {/* Inline disable comment -> ignored */}
      // bidi-guard-disable-next-line
      <div className="text-left" dir="ltr">+213 555 00 00</div>

      <ChevronLeft className="w-4 h-4" />
    </section>
  );
}
`,
  },

  css: {
    fileName: "panel.css",
    code: `.checkout-panel {
  margin-left: 16px;
  padding-right: 12px;
  border-left: 3px solid #38bdf8;
  border-top-left-radius: 12px;
  border-bottom-right-radius: 8px;
  text-align: left;
  float: right;
}

.checkout-panel--safe {
  margin-inline-start: 16px;
  padding-inline-end: 12px;
  text-align: start;
}
`,
  },

  clean: {
    fileName: "CleanRTL.tsx",
    code: `import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function CleanRTL() {
  return (
    <div className="relative rounded-s-xl border-s-4 ps-4 pe-6 text-start">
      <div className="absolute left-0 right-0 h-px bg-white/10" />

      <h3 className={cn("font-semibold ms-[13px] sm:me-2")}>
        Instant Wallet Top-Up
      </h3>

      <input
        type="tel"
        dir="ltr"
        placeholder="+213 555 01 99"
        className="w-full ps-3 pe-10 text-start"
      />

      <button className="mt-4 flex items-center gap-2 ms-auto">
        <span>Continue</span>
        <ArrowRight className="w-4 h-4 rtl:rotate-180" />
      </button>
    </div>
  );
}
`,
  },
};

const VISUAL_CHECKS = {
  broken: [
    { ok: false, html: `<code>text-left</code> pins Arabic headings to the left edge` },
    { ok: false, html: `<code>border-l-4</code> stays on the left instead of reading start` },
    { ok: false, html: `<code>&lt;input type="tel"&gt;</code> without <code>dir="ltr"</code> scrambles <code>+213 555 01 99</code>` },
    { ok: false, html: `<code>&lt;ArrowRight /&gt;</code> points backwards without <code>rtl:rotate-180</code>` },
  ],
  fixed: [
    { ok: true, html: `<code>text-start</code> aligns Arabic naturally to the right edge` },
    { ok: true, html: `<code>border-s-4</code> mirrors cleanly to inline-start` },
    { ok: true, html: `<code>dir="ltr"</code> preserves phone number formatting in RTL` },
    { ok: true, html: `<code>rtl:rotate-180</code> flips directional arrow to point forward` },
  ],
};

// DOM References
const codeEditor = document.getElementById("codeEditor");
const lineNumbers = document.getElementById("lineNumbers");
const fileNameInput = document.getElementById("fileNameInput");
const editorLineCount = document.getElementById("editorLineCount");
const latencyBadge = document.getElementById("latencyBadge");
const diagnosticsList = document.getElementById("diagnosticsList");
const diffOutput = document.getElementById("diffOutput");
const diagCount = document.getElementById("diagCount");
const diffCount = document.getElementById("diffCount");
const fixAllBtn = document.getElementById("fixAllBtn");
const fixAllLabel = document.getElementById("fixAllLabel");
const resetBtn = document.getElementById("resetBtn");
const copyCodeBtn = document.getElementById("copyCodeBtn");
const copyNpxBtn = document.getElementById("copyNpxBtn");
const copyNpxLabel = document.getElementById("copyNpxLabel");
const shareBtn = document.getElementById("shareBtn");
const shareLabel = document.getElementById("shareLabel");
const themeToggle = document.getElementById("themeToggle");
const themeIconSun = document.getElementById("themeIconSun");
const themeIconMoon = document.getElementById("themeIconMoon");
const healthFill = document.getElementById("healthFill");
const healthValue = document.getElementById("healthValue");
const errCount = document.getElementById("errCount");
const warnCount = document.getElementById("warnCount");
const fixableCount = document.getElementById("fixableCount");
const rtlPreviewFrame = document.getElementById("rtlPreviewFrame");
const rtlStatePill = document.getElementById("rtlStatePill");
const visualChecklist = document.getElementById("visualChecklist");

let activePresetKey = "checkout";
let currentIssues = [];

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function encodeBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Utf8(b64) {
  const norm = b64.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 ? "=".repeat(4 - (norm.length % 4)) : "";
  const bin = atob(norm + pad);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function updateGutter(code, issues) {
  const lines = code.split("\n");
  editorLineCount.textContent = `${lines.length} ${lines.length === 1 ? "line" : "lines"}`;

  const lineSeverity = new Map();
  for (const issue of issues) {
    const prev = lineSeverity.get(issue.line);
    if (issue.severity === "error" || !prev) {
      lineSeverity.set(issue.line, issue.severity);
    }
  }

  const parts = [];
  for (let i = 1; i <= lines.length; i++) {
    const sev = lineSeverity.get(i);
    const cls = sev === "error" ? "gutter-line has-err" : sev === "warning" ? "gutter-line has-warn" : "gutter-line";
    parts.push(`<span class="${cls}">${i}</span>`);
  }
  lineNumbers.innerHTML = parts.join("");
}

function jumpToIssue(issue) {
  codeEditor.focus();
  if (typeof issue.startOffset === "number" && typeof issue.endOffset === "number") {
    codeEditor.setSelectionRange(issue.startOffset, issue.endOffset);
  } else {
    const lines = codeEditor.value.split("\n");
    let offset = 0;
    for (let i = 0; i < issue.line - 1 && i < lines.length; i++) {
      offset += lines[i].length + 1;
    }
    const colOffset = Math.max(0, (issue.column || 1) - 1);
    codeEditor.setSelectionRange(offset + colOffset, offset + colOffset + (issue.match?.length || 1));
  }
  const lineHeight = 21.12;
  codeEditor.scrollTop = Math.max(0, (issue.line - 5) * lineHeight);
  lineNumbers.scrollTop = codeEditor.scrollTop;
}

function applySingleFix(issue) {
  if (!issue.fixable || typeof issue.startOffset !== "number" || typeof issue.endOffset !== "number") {
    return;
  }
  const code = codeEditor.value;
  codeEditor.value =
    code.slice(0, issue.startOffset) + issue.suggestion + code.slice(issue.endOffset);
  runScan();
}

function renderDiagnostics(issues) {
  if (issues.length === 0) {
    diagnosticsList.innerHTML = `
      <div class="empty-state">
        <h3>100 / 100 — RTL &amp; BiDi Clean</h3>
        <p>No physical utilities, unmirrored directional icons, or unisolated inputs detected.</p>
      </div>
    `;
    return;
  }

  diagnosticsList.innerHTML = "";
  for (const issue of issues) {
    const card = document.createElement("div");
    card.className = "diag-card";
    card.addEventListener("click", () => jumpToIssue(issue));

    const sevClass = issue.severity === "error" ? "sev-error" : "sev-warning";
    const transformHtml = issue.suggestion
      ? `<div class="transform-pill">
           <span class="token-old">${escapeHtml(issue.match)}</span>
           <span class="token-arrow">&rarr;</span>
           <span class="token-new">${escapeHtml(issue.suggestion)}</span>
         </div>`
      : "";

    card.innerHTML = `
      <div class="diag-main">
        <div class="diag-meta-row">
          <span class="sev-badge ${sevClass}">${issue.severity}</span>
          <span class="loc-badge">${issue.line}:${issue.column}</span>
          <span class="rule-badge">${escapeHtml(issue.ruleId)}</span>
        </div>
        <p class="diag-msg">${escapeHtml(issue.message)}</p>
        ${transformHtml}
      </div>
    `;

    if (issue.fixable) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fix-one-btn";
      btn.textContent = "Fix";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        applySingleFix(issue);
      });
      card.appendChild(btn);
    }

    diagnosticsList.appendChild(card);
  }
}

function renderDiff(original, issues) {
  const { fixedContent, fixedCount } = applyFixesToContent(original, issues);
  diffCount.textContent = String(fixedCount);

  if (fixedCount === 0) {
    diffOutput.innerHTML = `
      <div class="empty-state">
        <h3>No pending auto-fixes</h3>
        <p>All auto-fixable Tailwind and CSS rules are already using logical properties.</p>
      </div>
    `;
    return;
  }

  const origLines = original.split("\n");
  const fixedLines = fixedContent.split("\n");
  const rows = [];

  for (let i = 0; i < origLines.length; i++) {
    const before = origLines[i];
    const after = fixedLines[i];
    const lineNum = i + 1;
    if (before !== after) {
      rows.push(
        `<div class="diff-line diff-del"><span class="diff-line-num">${lineNum}</span><span class="diff-line-sign">-</span><span>${escapeHtml(before)}</span></div>`
      );
      rows.push(
        `<div class="diff-line diff-add"><span class="diff-line-num">${lineNum}</span><span class="diff-line-sign">+</span><span>${escapeHtml(after)}</span></div>`
      );
    } else {
      rows.push(
        `<div class="diff-line diff-ctx"><span class="diff-line-num">${lineNum}</span><span class="diff-line-sign"> </span><span>${escapeHtml(before)}</span></div>`
      );
    }
  }

  diffOutput.innerHTML = rows.join("");
}

function runScan() {
  const code = codeEditor.value;
  const fileName = fileNameInput.value.trim() || "Component.tsx";

  const t0 = performance.now();
  const issues = scanBrowserContent(fileName, code);
  const elapsed = performance.now() - t0;

  currentIssues = issues;

  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;
  const fixable = issues.filter((i) => i.fixable).length;
  const score = computeHealthScore(errors, warnings);

  latencyBadge.textContent = `${elapsed.toFixed(1)} ms`;
  diagCount.textContent = String(issues.length);
  errCount.textContent = String(errors);
  warnCount.textContent = String(warnings);
  fixableCount.textContent = String(fixable);

  healthValue.textContent = `${score} / 100`;
  healthFill.style.width = `${score}%`;
  healthFill.style.backgroundColor =
    score >= 85 ? "var(--ok)" : score >= 50 ? "var(--warn)" : "var(--err)";

  fixAllBtn.disabled = fixable === 0;
  fixAllLabel.textContent = fixable > 0 ? `Auto-Fix All (${fixable})` : "All Fixed";

  updateGutter(code, issues);
  renderDiagnostics(issues);
  renderDiff(code, issues);
}

function loadPreset(key) {
  const preset = PRESETS[key];
  if (!preset) return;
  activePresetKey = key;
  fileNameInput.value = preset.fileName;
  codeEditor.value = preset.code;

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === key);
  });

  runScan();
}

function setVisualMode(mode) {
  const isFixed = mode === "fixed";
  rtlPreviewFrame.dataset.state = isFixed ? "fixed" : "broken";
  rtlStatePill.textContent = isFixed ? "RTL-Safe" : "4 RTL Bugs";
  rtlStatePill.className = `state-pill ${isFixed ? "state-fixed" : "state-broken"}`;

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.visualMode === mode);
  });

  visualChecklist.innerHTML = VISUAL_CHECKS[mode]
    .map(
      (item) =>
        `<li><span class="dot ${item.ok ? "dot-fix" : "dot-err"}" style="background:${item.ok ? "var(--ok)" : "var(--err)"}"></span><span>${item.html}</span></li>`
    )
    .join("");
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("bidi-guard-theme", theme);
  themeIconSun.classList.toggle("hidden", theme === "light");
  themeIconMoon.classList.toggle("hidden", theme === "dark");
}

// Event Listeners
codeEditor.addEventListener("input", runScan);
codeEditor.addEventListener("scroll", () => {
  lineNumbers.scrollTop = codeEditor.scrollTop;
});

codeEditor.addEventListener("keydown", (e) => {
  if (e.key === "Tab") {
    e.preventDefault();
    const start = codeEditor.selectionStart;
    const end = codeEditor.selectionEnd;
    codeEditor.value = codeEditor.value.slice(0, start) + "  " + codeEditor.value.slice(end);
    codeEditor.selectionStart = codeEditor.selectionEnd = start + 2;
    runScan();
  }
});

fileNameInput.addEventListener("input", runScan);

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${target}`);
    });
  });
});

document.querySelectorAll(".seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => setVisualMode(btn.dataset.visualMode));
});

fixAllBtn.addEventListener("click", () => {
  const { fixedContent, fixedCount } = applyFixesToContent(codeEditor.value, currentIssues);
  if (fixedCount > 0) {
    codeEditor.value = fixedContent;
    runScan();
  }
});

resetBtn.addEventListener("click", () => loadPreset(activePresetKey));

copyCodeBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(codeEditor.value);
    copyCodeBtn.textContent = "Copied";
    setTimeout(() => (copyCodeBtn.textContent = "Copy Code"), 1400);
  } catch {
    copyCodeBtn.textContent = "Copy failed";
  }
});

copyNpxBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText("npx bidi-guard scan ./src");
    copyNpxLabel.textContent = "Copied";
    setTimeout(() => (copyNpxLabel.textContent = "Copy"), 1400);
  } catch {
    copyNpxLabel.textContent = "Error";
  }
});

shareBtn.addEventListener("click", async () => {
  const params = new URLSearchParams();
  params.set("file", fileNameInput.value.trim() || "Component.tsx");
  params.set("code", encodeBase64Utf8(codeEditor.value));
  const url = `${window.location.origin}${window.location.pathname}#${params.toString()}`;
  window.history.replaceState(null, "", `#${params.toString()}`);
  try {
    await navigator.clipboard.writeText(url);
    shareLabel.textContent = "Link Copied";
    setTimeout(() => (shareLabel.textContent = "Share"), 1600);
  } catch {
    shareLabel.textContent = "Updated URL";
    setTimeout(() => (shareLabel.textContent = "Share"), 1600);
  }
});

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
});

// Initialize
applyTheme(localStorage.getItem("bidi-guard-theme") || "dark");
setVisualMode("broken");

// Load shared URL snippet if present, otherwise load default preset
const hash = window.location.hash.slice(1);
if (hash) {
  try {
    const params = new URLSearchParams(hash);
    const sharedCode = params.get("code");
    const sharedFile = params.get("file");
    if (sharedCode) {
      fileNameInput.value = sharedFile || "Snippet.tsx";
      codeEditor.value = decodeBase64Utf8(sharedCode);
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      runScan();
    } else {
      loadPreset("checkout");
    }
  } catch {
    loadPreset("checkout");
  }
} else {
  loadPreset("checkout");
}
