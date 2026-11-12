/**
 * Geometry checks for the exported PDF: page size, page count, trim marks.
 * jsPDF runs in Node, so the page-setup half of the pipeline can be tested
 * without a browser. The rendering half stays browser-only.
 *
 *   node scripts/test-pdf.mjs
 */
import { jsPDF } from "jspdf";
import { BLEED, PAGE_H, PAGE_W, PANEL_H, PANEL_W } from "../src/types.ts";

let failed = 0;

function ok(name, condition, detail = "") {
  if (condition) {
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.error(`  ✗ ${name} ${detail}`);
  }
}

const mmToPt = (value) => (value * 72) / 25.4;

console.log(`Page: ${PAGE_W} × ${PAGE_H} mm (A5 portrait + ${BLEED} mm bleed)`);

const pdf = new jsPDF({
  orientation: "portrait",
  unit: "mm",
  format: [PAGE_W, PAGE_H],
  compress: true,
});

const first = {
  w: pdf.internal.pageSize.getWidth(),
  h: pdf.internal.pageSize.getHeight(),
};

ok(`first page is ${PAGE_W} mm wide`, Math.abs(first.w - PAGE_W) < 0.01, String(first.w));
ok(`first page is ${PAGE_H} mm tall`, Math.abs(first.h - PAGE_H) < 0.01, String(first.h));

pdf.addPage([PAGE_W, PAGE_H], "portrait");
const second = {
  w: pdf.internal.pageSize.getWidth(),
  h: pdf.internal.pageSize.getHeight(),
};

ok(
  "second page keeps the same size",
  Math.abs(second.w - PAGE_W) < 0.01 && Math.abs(second.h - PAGE_H) < 0.01,
  JSON.stringify(second)
);

ok("exactly two pages (front and back)", pdf.getNumberOfPages() === 2, String(pdf.getNumberOfPages()));

// Draw the corner marks exactly as the exporter does.
pdf.setPage(1);
const length = 4;
const gap = 1;
const left = BLEED;
const top = BLEED;
const right = BLEED + PANEL_W;
const bottom = BLEED + PANEL_H;

for (const [x, y, dx, dy] of [
  [left, top, -1, -1],
  [right, top, 1, -1],
  [left, bottom, -1, 1],
  [right, bottom, 1, 1],
]) {
  pdf.line(x + dx * gap, y, x + dx * (gap + length), y);
  pdf.line(x, y + dy * gap, x, y + dy * (gap + length));
}

const bytes = new Uint8Array(pdf.output("arraybuffer"));
const text = new TextDecoder("latin1").decode(bytes);

const boxes = [...text.matchAll(/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((match) => ({
  w: Number(match[1]),
  h: Number(match[2]),
}));

ok("two MediaBox entries", boxes.length === 2, JSON.stringify(boxes));

for (const [index, box] of boxes.entries()) {
  ok(
    `MediaBox ${index + 1} = ${mmToPt(PAGE_W).toFixed(1)} × ${mmToPt(PAGE_H).toFixed(1)} pt`,
    Math.abs(box.w - mmToPt(PAGE_W)) < 1 && Math.abs(box.h - mmToPt(PAGE_H)) < 1,
    JSON.stringify(box)
  );
}

ok("file starts with %PDF-", text.slice(0, 5) === "%PDF-", text.slice(0, 8));
ok("file stays small without images", bytes.length < 50 * 1024, String(bytes.length));

console.log(failed === 0 ? "\nOK — export geometry passes" : `\n${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
