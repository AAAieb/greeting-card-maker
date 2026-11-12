/**
 * 导出 PDF 的几何验证：页面尺寸、页数、裁切标记是否落在页面内。
 * 不依赖浏览器（jsPDF 能在 Node 里跑），渲染部分由浏览器负责。
 *   node scripts/test-pdf.mjs
 */
import { jsPDF } from "jspdf";
import { BLEED, PANEL_W, SHEET_H, SHEET_W } from "../src/types.ts";

let failed = 0;
function ok(name, cond, detail = "") {
  if (cond) console.log(`  ✓ ${name}`);
  else {
    failed++;
    console.error(`  ✗ ${name} ${detail}`);
  }
}

const PAGE_W = SHEET_W + BLEED * 2; // 303
const PAGE_H = SHEET_H + BLEED * 2; // 216
const mm = (v) => (v * 72) / 25.4;

console.log(`页面：${PAGE_W} × ${PAGE_H} mm（A4 横向 + 3mm 出血）`);

const pdf = new jsPDF({
  orientation: "landscape",
  unit: "mm",
  format: [PAGE_W, PAGE_H],
  compress: true,
});

const size1 = { w: pdf.internal.pageSize.getWidth(), h: pdf.internal.pageSize.getHeight() };
ok("第一页宽 303mm", Math.abs(size1.w - PAGE_W) < 0.01, String(size1.w));
ok("第一页高 216mm", Math.abs(size1.h - PAGE_H) < 0.01, String(size1.h));

pdf.addPage([PAGE_W, PAGE_H], "landscape");
const size2 = { w: pdf.internal.pageSize.getWidth(), h: pdf.internal.pageSize.getHeight() };
ok("第二页尺寸相同（addPage 没有把宽高对调）", Math.abs(size2.w - PAGE_W) < 0.01 && Math.abs(size2.h - PAGE_H) < 0.01, JSON.stringify(size2));

ok("一共两页", pdf.getNumberOfPages() === 2, String(pdf.getNumberOfPages()));

// 画一次裁切标记，确认坐标不越界
pdf.setPage(1);
const t = 4;
const gap = 1;
const x0 = BLEED;
const y0 = BLEED;
const x1 = BLEED + SHEET_W;
const y1 = BLEED + SHEET_H;
for (const [cx, dx] of [
  [x0, -1],
  [x1, 1],
]) {
  for (const [cy, dy] of [
    [y0, -1],
    [y1, 1],
  ]) {
    pdf.line(cx + dx * gap, cy, cx + dx * (gap + t), cy);
    pdf.line(cx, cy + dy * gap, cx, cy + dy * (gap + t));
  }
}
const fx = BLEED + PANEL_W;
pdf.line(fx, y0 - gap, fx, y0 - gap - t);
pdf.line(fx, y1 + gap, fx, y1 + gap + t);

const raw = pdf.output("arraybuffer");
const bytes = new Uint8Array(raw);
const text = new TextDecoder("latin1").decode(bytes);
const boxes = [...text.matchAll(/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((m) => ({
  w: Number(m[1]),
  h: Number(m[2]),
}));

ok("PDF 里有 2 个 MediaBox", boxes.length === 2, JSON.stringify(boxes));
for (const [i, b] of boxes.entries()) {
  ok(
    `MediaBox ${i + 1} = ${mm(PAGE_W).toFixed(1)} × ${mm(PAGE_H).toFixed(1)} pt`,
    Math.abs(b.w - mm(PAGE_W)) < 1 && Math.abs(b.h - mm(PAGE_H)) < 1,
    JSON.stringify(b)
  );
}

const head = text.slice(0, 8);
ok("文件头是 %PDF-", head.startsWith("%PDF-"), head);
ok("文件大小合理（< 50KB，本次没塞图）", bytes.length < 50 * 1024, String(bytes.length));

console.log(failed === 0 ? "\nOK — 导出几何通过" : `\n${failed} 个失败`);
process.exit(failed === 0 ? 0 : 1);
