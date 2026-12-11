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
      {/* Symmetric pairs are automatically ignored */}
      <div className="absolute left-0 right-0 h-px bg-zinc-200" />

      <h3 className={cn("font-semibold ml-[13px] sm:mr-2")}>
        Instant Wallet Top-Up
      </h3>

      {/* Intentional RTL ternary is automatically skipped */}
      <p className={isRTL ? "text-right" : "text-left"}>
        Verify number before transfer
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
      {/* Horizontal centering pair -> ignored */}
      <div className="fixed left-1/2 -translate-x-1/2 top-4" />

      {/* Arbitrary value, negative, and important prefixes preserved */}
      <div className={cn("md:-left-[12px] !pl-3 hover:border-r-2 rounded-tr-xl")}>
        <span className="rtl:ml-4 ltr:text-left">Already scoped</span>
      </div>

      {/* Asymmetric padding -> flagged */}
      <div className="pl-8 pr-9">Asymmetric spacing</div>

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
  border-left: 3px solid #18181b;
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
      <div className="absolute left-0 right-0 h-px bg-zinc-200" />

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
    { ok: false, html: `<code>type="tel"</code> without <code>dir="ltr"</code> scrambles <code>+213</code>` },
    { ok: false, html: `<code>&lt;ArrowRight /&gt;</code> points backwards in RTL` },
  ],
  fixed: [
    { ok: true, html: `<code>text-start</code> aligns Arabic naturally to inline-start` },
    { ok: true, html: `<code>border-s-4</code> mirrors cleanly to the right edge` },
    { ok: true, html: `<code>dir="ltr"</code> preserves phone number order in RTL` },
    { ok: true, html: `<code>rtl:rotate-180</code> flips arrow to point forward` },
  ],
};

// Elements
const codeEditor = document.getElementById("codeEditor");
const codeBackdrop = document.getElementById("codeBackdrop");
const codeHighlight = document.getElementById("codeHighlight");
const lineNumbers = document.getElementById("lineNumbers");
const fileNameInput = document.getElementById("fileNameInput");
const editorLineCount = document.getElementById("editorLineCount");
const latencyBadge = document.getElementById("latencyBadge");
const diagnosticsList = document.getElementById("diagnosticsList");
const diffOutput = document.getElementById("diffOutput");
const diagCount = document.getElementById("diagCount");
const diffCount = document.getElementById("diffCount");
const fixAllBtn = document.getElementById("fixAllBtn");
const resetBtn = document.getElementById("resetBtn");
const copyCodeBtn = document.getElementById("copyCodeBtn");
const copyNpxBtn = document.getElementById("copyNpxBtn");
const copyNpxLabel = document.getElementById("copyNpxLabel");
const shareBtn = document.getElementById("shareBtn");
const themeToggle = document.getElementById("themeToggle");
const iconSun = document.getElementById("iconSun");
const iconMoon = document.getElementById("iconMoon");
const healthFill = document.getElementById("healthFill");
const healthValue = document.getElementById("healthValue");
const errCount = document.getElementById("errCount");
const warnCount = document.getElementById("warnCount");
const fixableCount = document.getElementById("fixableCount");
const rtlPreviewFrame = document.getElementById("rtlPreviewFrame");
const rtlStatePill = document.getElementById("rtlStatePill");
const visualChecklist = document.getElementById("visualChecklist");
const workspaceEl = document.querySelector(".workspace");
const paneResizer = document.getElementById("paneResizer");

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

/**
 * Tokenizes full source code into exact [start, end, className] syntax spans
 * so quote/comment boundaries never break around squiggly error marks.
 */
function getSyntaxSpans(code, isCss) {
  const spans = [];
  const regex = isCss
    ? /(\/\*[\s\S]*?\*\/)|(\b[a-z-]+(?=\s*:))|(\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw)?\b|#[0-9a-fA-F]{3,8}\b)/g
    : /(\{\/\*[\s\S]*?\*\/\}|\/\/[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(<\/?[A-Za-z][A-Za-z0-9]*)|(\b(?:className|type|placeholder|dir)\b(?==))|(\b(?:import|export|from|function|return|const|let|var|if|else|boolean|string|number)\b)/g;

  let m;
  while ((m = regex.exec(code)) !== null) {
    let cls = "";
    if (isCss) {
      if (m[1]) cls = "tok-cmt";
      else if (m[2]) cls = "tok-prop";
      else if (m[3]) cls = "tok-num";
    } else {
      if (m[1]) cls = "tok-cmt";
      else if (m[2]) cls = "tok-str";
      else if (m[3]) cls = "tok-tag";
      else if (m[4]) cls = "tok-attr";
      else if (m[5]) cls = "tok-kw";
    }
    if (cls) {
      spans.push({ start: m.index, end: m.index + m[0].length, cls });
    }
  }
  return spans;
}

/**
 * Renders syntax-highlighted code with live wavy squiggles on exact issue offsets.
 */
function renderHighlightedCode(code, fileName, issues) {
  const isCss = /\.(css|scss|sass|less)$/i.test(fileName);
  const synSpans = getSyntaxSpans(code, isCss);

  const issueSpans = [];
  for (const issue of issues) {
    let start = issue.startOffset;
    let end = issue.endOffset;
    if (typeof start !== "number" || typeof end !== "number") {
      const lines = code.split("\n");
      let lineStart = 0;
      for (let i = 0; i < issue.line - 1 && i < lines.length; i++) {
        lineStart += lines[i].length + 1;
      }
      start = lineStart + Math.max(0, (issue.column || 1) - 1);
      end = Math.min(code.length, start + (issue.match ? issue.match.length : 1));
    }
    if (start >= 0 && end > start && end <= code.length) {
      issueSpans.push({ start, end, cls: issue.severity === "error" ? "sq-err" : "sq-warn" });
    }
  }

  // Collect all unique boundary points and emit clean merged spans
  const points = new Set([0, code.length]);
  for (const s of synSpans) {
    points.add(s.start);
    points.add(s.end);
  }
  for (const s of issueSpans) {
    points.add(s.start);
    points.add(s.end);
  }

  const sorted = Array.from(points).sort((a, b) => a - b);
  let synIdx = 0;
  let issIdx = 0;
  issueSpans.sort((a, b) => a.start - b.start);

  let html = "";
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (b <= a) continue;

    while (synIdx < synSpans.length && synSpans[synIdx].end <= a) synIdx++;
    while (issIdx < issueSpans.length && issueSpans[issIdx].end <= a) issIdx++;

    const syn = synIdx < synSpans.length && synSpans[synIdx].start <= a && synSpans[synIdx].end >= b
      ? synSpans[synIdx].cls
      : "";
    const iss = issIdx < issueSpans.length && issueSpans[issIdx].start <= a && issueSpans[issIdx].end >= b
      ? issueSpans[issIdx].cls
      : "";

    const chunk = escapeHtml(code.slice(a, b));
    if (syn && iss) {
      html += `<mark class="${iss}"><span class="${syn}">${chunk}</span></mark>`;
    } else if (iss) {
      html += `<mark class="${iss}">${chunk}</mark>`;
    } else if (syn) {
      html += `<span class="${syn}">${chunk}</span>`;
    } else {
      html += chunk;
    }
  }

  codeHighlight.innerHTML = html + "\n";
}

function updateGutter(code, issues) {
  const lines = code.split("\n");
  editorLineCount.textContent = `${lines.length} ${lines.length === 1 ? "line" : "lines"}`;

  const lineSev = new Map();
  for (const issue of issues) {
    const prev = lineSev.get(issue.line);
    if (issue.severity === "error" || !prev) {
      lineSev.set(issue.line, issue.severity);
    }
  }

  const out = [];
  for (let i = 1; i <= lines.length; i++) {
    const sev = lineSev.get(i);
    const cls = sev === "error" ? "gutter-line has-err" : sev === "warning" ? "gutter-line has-warn" : "gutter-line";
    out.push(`<span class="${cls}">${i}</span>`);
  }
  lineNumbers.innerHTML = out.join("");
}

function syncScroll() {
  codeBackdrop.scrollTop = codeEditor.scrollTop;
  codeBackdrop.scrollLeft = codeEditor.scrollLeft;
  lineNumbers.scrollTop = codeEditor.scrollTop;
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
  const lineHeight = 21.76;
  codeEditor.scrollTop = Math.max(0, (issue.line - 5) * lineHeight);
  syncScroll();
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
      <div class="clean-state">
        <h3>No RTL or BiDi issues</h3>
        <p>All Tailwind utilities, CSS properties, directional icons, and inputs look clean.</p>
      </div>
    `;
    return;
  }

  diagnosticsList.innerHTML = "";
  for (const issue of issues) {
    const row = document.createElement("div");
    row.className = "problem-row";
    row.addEventListener("click", () => jumpToIssue(issue));

    const dotCls = issue.severity === "error" ? "err" : "warn";
    const previewHtml = issue.suggestion
      ? `<div class="problem-fix-preview">
           <span class="tok-old">${escapeHtml(issue.match)}</span>
           <span class="tok-arr">&rarr;</span>
           <span class="tok-new">${escapeHtml(issue.suggestion)}</span>
         </div>`
      : "";

    row.innerHTML = `
      <div class="problem-left">
        <span class="sev-indicator ${dotCls}"></span>
        <div class="problem-content">
          <div class="problem-top">
            <span class="problem-rule">${escapeHtml(issue.ruleId)}</span>
            <span class="problem-loc">${issue.line}:${issue.column}</span>
          </div>
          <p class="problem-msg">${escapeHtml(issue.message)}</p>
          ${previewHtml}
        </div>
      </div>
    `;

    if (issue.fixable) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "row-fix-btn";
      btn.textContent = "Fix";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        applySingleFix(issue);
      });
      row.appendChild(btn);
    }

    diagnosticsList.appendChild(row);
  }
}

function renderDiff(original, issues) {
  const { fixedContent, fixedCount } = applyFixesToContent(original, issues);
  diffCount.textContent = String(fixedCount);

  if (fixedCount === 0) {
    diffOutput.innerHTML = `
      <div class="clean-state">
        <h3>No changes needed</h3>
        <p>All auto-fixable utilities are already using logical properties.</p>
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
    const n = i + 1;
    if (before !== after) {
      rows.push(`<div class="diff-row diff-del"><span class="diff-ln">${n}</span><span class="diff-sign">-</span><span>${escapeHtml(before)}</span></div>`);
      rows.push(`<div class="diff-row diff-add"><span class="diff-ln">${n}</span><span class="diff-sign">+</span><span>${escapeHtml(after)}</span></div>`);
    } else {
      rows.push(`<div class="diff-row diff-ctx"><span class="diff-ln">${n}</span><span class="diff-sign"> </span><span>${escapeHtml(before)}</span></div>`);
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

  healthValue.textContent = `${score}`;
  healthFill.style.width = `${score}%`;
  healthFill.style.backgroundColor =
    score >= 85 ? "var(--ok)" : score >= 50 ? "var(--warn)" : "var(--err)";

  fixAllBtn.disabled = fixable === 0;
  fixAllBtn.textContent = fixable > 0 ? `Fix ${fixable} ${fixable === 1 ? "issue" : "issues"}` : "Clean";

  renderHighlightedCode(code, fileName, issues);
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

  document.querySelectorAll(".file-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === key);
  });

  runScan();
  syncScroll();
}

function setVisualMode(mode) {
  const isFixed = mode === "fixed";
  rtlPreviewFrame.dataset.state = isFixed ? "fixed" : "broken";
  rtlStatePill.textContent = isFixed ? "RTL-safe" : "4 issues";
  rtlStatePill.className = `state-text ${isFixed ? "state-ok" : "state-err"}`;

  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.visualMode === mode);
  });

  visualChecklist.innerHTML = VISUAL_CHECKS[mode]
    .map(
      (item) =>
        `<li><span class="s-dot" style="margin-top:5px;flex-shrink:0;background:${item.ok ? "var(--ok)" : "var(--err)"}"></span><span>${item.html}</span></li>`
    )
    .join("");
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("bidi-guard-theme", theme);
  iconSun.classList.toggle("hidden", theme === "light");
  iconMoon.classList.toggle("hidden", theme === "dark");
}

/**
 * Expanding circular sphere theme transition originating from the toggle button center.
 */
function toggleThemeWithSphere(event) {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const next = current === "light" ? "dark" : "light";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || prefersReduced) {
    applyTheme(next);
    return;
  }

  const rect = themeToggle.getBoundingClientRect();
  const x = event.clientX || rect.left + rect.width / 2;
  const y = event.clientY || rect.top + rect.height / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const transition = document.startViewTransition(() => {
    applyTheme(next);
  });

  transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${endRadius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 540,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        pseudoElement: "::view-transition-new(root)",
      }
    );
  });
}

// Event Listeners
codeEditor.addEventListener("input", runScan);
codeEditor.addEventListener("scroll", syncScroll);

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

document.querySelectorAll(".file-tab").forEach((btn) => {
  btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
});

document.querySelectorAll(".view-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    document.querySelectorAll(".view-tab").forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".panel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${target}`);
    });
  });
});

document.querySelectorAll(".mode-btn").forEach((btn) => {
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
    setTimeout(() => (copyCodeBtn.textContent = "Copy"), 1300);
  } catch {
    copyCodeBtn.textContent = "Failed";
  }
});

copyNpxBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText("npx bidi-guard scan ./src");
    copyNpxLabel.textContent = "Copied";
    setTimeout(() => (copyNpxLabel.textContent = "Copy"), 1300);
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
    shareBtn.textContent = "Copied link";
    setTimeout(() => (shareBtn.textContent = "Share"), 1500);
  } catch {
    shareBtn.textContent = "Updated";
    setTimeout(() => (shareBtn.textContent = "Share"), 1500);
  }
});

themeToggle.addEventListener("click", toggleThemeWithSphere);

// Draggable Split-Pane Resizer (Pointer Events + localStorage)
function setSplitPercent(pct) {
  const clamped = Math.min(76, Math.max(24, pct));
  workspaceEl.style.setProperty("--split-left", `${clamped.toFixed(2)}%`);
  localStorage.setItem("bidi-guard-split", clamped.toFixed(2));
}

const savedSplit = parseFloat(localStorage.getItem("bidi-guard-split") || "");
if (!Number.isNaN(savedSplit)) {
  setSplitPercent(savedSplit);
}

paneResizer.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  paneResizer.setPointerCapture(e.pointerId);
  paneResizer.classList.add("dragging");
  document.body.classList.add("is-resizing");

  const onMove = (ev) => {
    const rect = workspaceEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((ev.clientX - rect.left) / rect.width) * 100;
    setSplitPercent(pct);
  };

  const onUp = (ev) => {
    paneResizer.releasePointerCapture(ev.pointerId);
    paneResizer.classList.remove("dragging");
    document.body.classList.remove("is-resizing");
    paneResizer.removeEventListener("pointermove", onMove);
    paneResizer.removeEventListener("pointerup", onUp);
    paneResizer.removeEventListener("pointercancel", onUp);
  };

  paneResizer.addEventListener("pointermove", onMove);
  paneResizer.addEventListener("pointerup", onUp);
  paneResizer.addEventListener("pointercancel", onUp);
});

paneResizer.addEventListener("dblclick", () => setSplitPercent(52));

// Init (Crisp Light Mode by default)
applyTheme(localStorage.getItem("bidi-guard-theme") || "light");
setVisualMode("broken");

const hash = window.location.hash.slice(1);
if (hash) {
  try {
    const params = new URLSearchParams(hash);
    const sharedCode = params.get("code");
    const sharedFile = params.get("file");
    if (sharedCode) {
      fileNameInput.value = sharedFile || "Snippet.tsx";
      codeEditor.value = decodeBase64Utf8(sharedCode);
      document.querySelectorAll(".file-tab").forEach((b) => b.classList.remove("active"));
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
