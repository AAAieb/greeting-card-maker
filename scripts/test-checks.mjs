/**
 * Unit tests for the print checks (Node only, canvas is stubbed).
 *   node scripts/test-checks.mjs
 */
import { runChecks } from "../src/lib/checks.ts";
import { TEMPLATES } from "../src/data/templates.ts";

// Minimal canvas stand-in: width estimated from character count.
globalThis.document = {
  createElement: () => ({
    getContext: () => ({
      font: "",
      measureText: (s) => ({ width: String(s).length * 0.6 }),
    }),
  }),
};

let failed = 0;

function ok(name, condition, detail = "") {
  if (condition) {
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.error(`  ✗ ${name} ${detail}`);
  }
}

const rect = (id, x, y, w, h, fill) => ({
  id,
  type: "shape",
  name: id,
  shape: "rect",
  x,
  y,
  w,
  h,
  fill,
});

const makeDoc = (layers, theme = {}) => ({
  templateId: "t",
  templateName: "t",
  occasion: "birthday",
  theme: { bg: "#FFFFFF", ink: "#000", accent: "#000", muted: "#666", ...theme },
  panels: { front: layers, insideLeft: [], insideRight: [], back: [] },
  qr: { url: "", enabled: false },
  meta: { recipient: "a", sender: "b" },
});

const makeText = (overrides) => ({
  id: "t1",
  type: "text",
  name: "Text",
  x: 20,
  y: 20,
  text: "Sample",
  w: 100,
  size: 5,
  font: "sans-cn",
  weight: 400,
  color: "#000000",
  align: "center",
  lineHeight: 1.4,
  letterSpacing: 0,
  ...overrides,
});

console.log("Contrast is measured against what sits behind the text");
{
  const doc = makeDoc([
    rect("band", 0, 100, 148.5, 60, "#111111"),
    makeText({ y: 120, color: "#FFFFFF" }),
  ]);
  ok(
    "white text on a dark band is not flagged",
    !runChecks(doc).some((issue) => issue.key.endsWith("-contrast"))
  );
}

{
  const doc = makeDoc([makeText({ color: "#FFB3A7", size: 8 })]);
  const found = runChecks(doc).filter((issue) => issue.key.endsWith("-contrast"));
  ok("pale large text is flagged", found.length === 1, JSON.stringify(found));
  ok("large text uses the 3:1 threshold", /3:1 minimum/.test(found[0]?.detail ?? ""), found[0]?.detail);
}

{
  const doc = makeDoc([makeText({ color: "#8A8A8A", size: 4 })]);
  const found = runChecks(doc).filter((issue) => issue.key.endsWith("-contrast"));
  ok("body text uses the 4.5:1 threshold", /4\.5:1 minimum/.test(found[0]?.detail ?? ""), found[0]?.detail);
}

console.log("\nSafe area is measured on the rendered glyph width");
{
  const doc = makeDoc([makeText({ x: 0, w: 148.5, align: "center", text: "Short line" })]);
  ok(
    "full-width container with centred text is not flagged",
    !runChecks(doc).some((issue) => issue.key.endsWith("-safe"))
  );
}

{
  const doc = makeDoc([makeText({ x: 2, w: 60, align: "left", text: "Tight to the edge" })]);
  ok("text genuinely near the edge is flagged", runChecks(doc).some((issue) => issue.key.endsWith("-safe")));
}

console.log("\nEvery template is clean:");
for (const template of TEMPLATES) {
  const issues = runChecks(template.build());
  const errors = issues.filter((issue) => issue.level === "error");
  const contrast = issues.filter((issue) => issue.key.endsWith("-contrast"));
  ok(`${template.id.padEnd(15)} no errors`, errors.length === 0, JSON.stringify(errors.map((issue) => issue.title)));
  ok(`${template.id.padEnd(15)} no contrast warnings`, contrast.length === 0, JSON.stringify(contrast.map((issue) => issue.detail)));
}

console.log(failed === 0 ? "\nOK — print checks pass" : `\n${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
