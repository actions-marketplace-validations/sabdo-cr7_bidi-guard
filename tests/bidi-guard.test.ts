import { describe, it, expect } from "vitest";
import {
  convertTailwindToken,
  scanContent,
  applyFixesToContent,
  formatSarif,
  DEFAULT_CONFIG,
} from "../src/index.js";

describe("bidi-guard — Tailwind physical-to-logical conversion", () => {
  it("converts spacing, positioning, alignment, borders, and radius utilities", () => {
    expect(convertTailwindToken("ml-4")?.logical).toBe("ms-4");
    expect(convertTailwindToken("mr-2")?.logical).toBe("me-2");
    expect(convertTailwindToken("pl-6")?.logical).toBe("ps-6");
    expect(convertTailwindToken("pr-3")?.logical).toBe("pe-3");
    expect(convertTailwindToken("text-left")?.logical).toBe("text-start");
    expect(convertTailwindToken("text-right")?.logical).toBe("text-end");
    expect(convertTailwindToken("left-0")?.logical).toBe("start-0");
    expect(convertTailwindToken("right-4")?.logical).toBe("end-4");
    expect(convertTailwindToken("rounded-l-lg")?.logical).toBe("rounded-s-lg");
    expect(convertTailwindToken("rounded-tr-xl")?.logical).toBe("rounded-se-xl");
    expect(convertTailwindToken("border-l-2")?.logical).toBe("border-s-2");
  });

  it("preserves responsive, state, negative, and important prefixes", () => {
    expect(convertTailwindToken("sm:hover:ml-4")?.logical).toBe("sm:hover:ms-4");
    expect(convertTailwindToken("-mr-2")?.logical).toBe("-me-2");
    expect(convertTailwindToken("!pl-3")?.logical).toBe("!ps-3");
    expect(convertTailwindToken("md:-left-[12px]")?.logical).toBe("md:-start-[12px]");
  });

  it("ignores utilities already scoped to rtl: or ltr:", () => {
    expect(convertTailwindToken("rtl:ml-4")).toBeNull();
    expect(convertTailwindToken("ltr:text-left")).toBeNull();
  });
});

describe("bidi-guard — JSX/TSX scanning and auto-fix", () => {
  it("detects and auto-fixes physical Tailwind classes in JSX and cn()", () => {
    const source = `
export function Card() {
  return (
    <div className="ml-4 pr-6 text-left rounded-l-xl sm:mr-2">
      <span className={cn("pl-2 border-r border-white/10")}>Hello</span>
    </div>
  );
}
`;
    const issues = scanContent("Card.tsx", source, DEFAULT_CONFIG);
    const twIssues = issues.filter((i) => i.ruleId === "tailwind-physical-class");
    expect(twIssues.length).toBe(7);

    const { fixedContent, fixedCount } = applyFixesToContent(source, issues);
    expect(fixedCount).toBe(7);
    expect(fixedContent).toContain('className="ms-4 pe-6 text-start rounded-s-xl sm:me-2"');
    expect(fixedContent).toContain('cn("ps-2 border-e border-white/10")');
  });

  it("respects bidi-guard-disable-next-line comments", () => {
    const source = `
// bidi-guard-disable-next-line
<div className="ml-4 text-left" />
`;
    const issues = scanContent("Ignored.tsx", source, DEFAULT_CONFIG);
    expect(issues.length).toBe(0);
  });

  it("warns on directional icons without RTL mirroring", () => {
    const bad = `<ChevronLeft className="w-4 h-4" />`;
    const good = `<ChevronLeft className="w-4 h-4 rtl:rotate-180" />`;

    expect(scanContent("Nav.tsx", bad, DEFAULT_CONFIG).some((i) => i.ruleId === "bidi-directional-icon")).toBe(true);
    expect(scanContent("Nav.tsx", good, DEFAULT_CONFIG).some((i) => i.ruleId === "bidi-directional-icon")).toBe(false);
  });

  it("warns on tel/email/url inputs missing dir=\"ltr\"", () => {
    const bad = `<input type="tel" placeholder="+213 555 00 00" />`;
    const good = `<input type="tel" dir="ltr" placeholder="+213 555 00 00" />`;

    expect(scanContent("Form.tsx", bad, DEFAULT_CONFIG).some((i) => i.ruleId === "bidi-isolated-input")).toBe(true);
    expect(scanContent("Form.tsx", good, DEFAULT_CONFIG).some((i) => i.ruleId === "bidi-isolated-input")).toBe(false);
  });

  it("handles template literals cleanly without capturing quotes or braces", () => {
    const source = `
export function Field({ isRTL, active }: { isRTL: boolean; active: boolean }) {
  return (
    <input
      className={\`w-full ml-4 \${isRTL ? "text-right pr-10" : "text-left pl-10"} \${active ? "mr-2" : "mr-1"}\`}
    />
  );
}
`;
    const issues = scanContent("Field.tsx", source, DEFAULT_CONFIG);
    const matches = issues.map((i) => i.match);
    expect(matches).toEqual(["ml-4", "mr-2", "mr-1"]);

    const { fixedContent, fixedCount } = applyFixesToContent(source, issues);
    expect(fixedCount).toBe(3);
    expect(fixedContent).toContain('w-full ms-4 ${isRTL ? "text-right pr-10" : "text-left pl-10"} ${active ? "me-2" : "me-1"}');
  });

  it("skips intentional RTL/LTR ternaries and logical-AND branches", () => {
    const source = `
export function Row({ isRTL, dir, language }: { isRTL: boolean; dir: string; language: string }) {
  return (
    <div className={isRTL ? "text-right pr-4" : "text-left pl-4"}>
      <span className={cn("flex", dir === "rtl" ? "mr-2" : "ml-2", language === "ar" && "border-r")}>Hi</span>
    </div>
  );
}
`;
    const issues = scanContent("Row.tsx", source, DEFAULT_CONFIG);
    expect(issues.length).toBe(0);
  });

  it("skips symmetric pairs and horizontal centering while flagging asymmetric utilities", () => {
    const source = `
export function Box() {
  return (
    <div className="absolute left-0 right-0 pl-10 pr-10 rounded-tl-xl rounded-tr-xl">
      <div className="fixed left-1/2 -translate-x-1/2" />
      <div className="pl-8 pr-9" />
    </div>
  );
}
`;
    const issues = scanContent("Box.tsx", source, DEFAULT_CONFIG);
    expect(issues.map((i) => i.match)).toEqual(["pl-8", "pr-9"]);
  });

  it("rejects malformed tokens with quotes or braces in convertTailwindToken", () => {
    expect(convertTailwindToken('pr-10"')).toBeNull();
    expect(convertTailwindToken('pl-10"}')).toBeNull();
    expect(convertTailwindToken('ml-4)')).toBeNull();
  });

  it("detects and auto-fixes multi-line nested cva() variant classes", () => {
    const source = `
const buttonVariants = cva("inline-flex items-center", {
  variants: {
    size: {
      sm: "pl-3 pr-2",
      lg: "ml-[13px] text-left",
    },
  },
});
`;
    const issues = scanContent("Button.tsx", source, DEFAULT_CONFIG);
    expect(issues.map((i) => i.match)).toEqual(["pl-3", "pr-2", "ml-[13px]", "text-left"]);
    const { fixedContent } = applyFixesToContent(source, issues);
    expect(fixedContent).toContain('sm: "ps-3 pe-2"');
    expect(fixedContent).toContain('lg: "ms-[13px] text-start"');
  });

  it("auto-fixes isolated inputs for tel, numeric inputMode, and OTP autoComplete", () => {
    const source = `
export function Form() {
  return (
    <>
      <input type="tel" placeholder="+213" />
      <input inputMode="numeric" placeholder="123456" />
      <input autoComplete="one-time-code" />
    </>
  );
}
`;
    const issues = scanContent("Form.tsx", source, DEFAULT_CONFIG).filter(
      (i) => i.ruleId === "bidi-isolated-input"
    );
    expect(issues.length).toBe(3);

    const { fixedContent, fixedCount } = applyFixesToContent(source, issues);
    expect(fixedCount).toBe(3);
    expect(fixedContent).toContain('<input dir="ltr" type="tel"');
    expect(fixedContent).toContain('<input dir="ltr" inputMode="numeric"');
    expect(fixedContent).toContain('<input dir="ltr" autoComplete="one-time-code"');
  });

  it("detects and auto-fixes physical React inline style properties", () => {
    const source = `<div style={{ marginLeft: 16, paddingRight: "12px", textAlign: "left", borderTopLeftRadius: 8 }} />`;
    const issues = scanContent("Inline.tsx", source, DEFAULT_CONFIG);
    expect(issues.length).toBe(4);
    const { fixedContent } = applyFixesToContent(source, issues);
    expect(fixedContent).toBe(
      `<div style={{ marginInlineStart: 16, paddingInlineEnd: "12px", textAlign: "start", borderStartStartRadius: 8 }} />`
    );
  });

  it("flags positive Tailwind letter-spacing that breaks cursive Arabic text", () => {
    const bad = `<h2 className="uppercase tracking-wider">Title</h2>`;
    const good = `<h2 className="uppercase tracking-wider rtl:tracking-normal">Title</h2>`;
    const scoped = `<h2 className="ltr:tracking-widest">Title</h2>`;

    const badIssues = scanContent("Heading.tsx", bad, DEFAULT_CONFIG);
    expect(badIssues.some((i) => i.ruleId === "bidi-arabic-letter-spacing")).toBe(true);
    const { fixedContent } = applyFixesToContent(bad, badIssues);
    expect(fixedContent).toBe(good);

    expect(scanContent("Heading.tsx", good, DEFAULT_CONFIG).length).toBe(0);
    expect(scanContent("Heading.tsx", scoped, DEFAULT_CONFIG).length).toBe(0);
  });

  it("warns on over-mirrored universal icons like Play and Check", () => {
    const bad = `<Play className="w-4 h-4 rtl:rotate-180" />`;
    const good = `<Play className="w-4 h-4" />`;
    expect(
      scanContent("Player.tsx", bad, DEFAULT_CONFIG).some((i) => i.ruleId === "bidi-over-mirrored-icon")
    ).toBe(true);
    expect(scanContent("Player.tsx", good, DEFAULT_CONFIG).length).toBe(0);
  });

  it("detects and removes invisible Unicode Trojan Source BiDi control characters", () => {
    const poisoned = `const role = "user\u202E";`;
    const issues = scanContent("auth.ts", poisoned, DEFAULT_CONFIG);
    expect(issues.some((i) => i.ruleId === "bidi-trojan-source")).toBe(true);
    const { fixedContent } = applyFixesToContent(poisoned, issues);
    expect(fixedContent).toBe(`const role = "user";`);
  });
});

describe("bidi-guard — CSS physical properties and SARIF output", () => {
  it("detects and auto-fixes physical CSS declarations", () => {
    const css = `
.card {
  margin-left: 16px;
  padding-right: 12px;
  text-align: left;
  border-top-left-radius: 8px;
}
`;
    const issues = scanContent("styles.css", css, DEFAULT_CONFIG);
    expect(issues.length).toBe(4);

    const { fixedContent, fixedCount } = applyFixesToContent(css, issues);
    expect(fixedCount).toBe(4);
    expect(fixedContent).toContain("margin-inline-start: 16px;");
    expect(fixedContent).toContain("padding-inline-end: 12px;");
    expect(fixedContent).toContain("text-align: start;");
    expect(fixedContent).toContain("border-start-start-radius: 8px;");
  });

  it("produces valid SARIF v2.1.0 JSON output", () => {
    const sarif = JSON.parse(
      formatSarif({
        scannedFiles: 1,
        filesWithIssues: 1,
        totalIssues: 1,
        errors: 1,
        warnings: 0,
        fixableIssues: 1,
        fixedCount: 0,
        healthScore: 75,
        durationMs: 5,
        results: [
          {
            filePath: "src/App.tsx",
            fixedCount: 0,
            issues: [
              {
                filePath: "src/App.tsx",
                line: 3,
                column: 10,
                ruleId: "tailwind-physical-class",
                severity: "error",
                message: 'Physical Tailwind utility "ml-4" breaks RTL layouts.',
                match: "ml-4",
                suggestion: "ms-4",
                fixable: true,
              },
            ],
          },
        ],
      })
    );

    expect(sarif.version).toBe("2.1.0");
    expect(sarif.runs[0].tool.driver.name).toBe("bidi-guard");
    expect(sarif.runs[0].results[0].ruleId).toBe("tailwind-physical-class");
  });
});
