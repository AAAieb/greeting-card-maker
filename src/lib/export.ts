import { jsPDF } from "jspdf";
import type { CardDoc, PanelKey } from "../types";
import { BLEED, MM_PER_IN, PAGE_H, PAGE_W, PANEL_H, PANEL_W } from "../types";
import type { Assets } from "./renderer";
import { drawPanel } from "./renderer";

/** One sheet side per page: front, then back. Print double-sided. */
const PANELS: PanelKey[] = ["front", "back"];

async function renderSide(
  doc: CardDoc,
  panel: PanelKey,
  assets: Assets,
  dpi: number
): Promise<string> {
  const Konva = (await import("konva")).default;
  const px = dpi / MM_PER_IN;

  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-10000px";
  container.style.top = "0";
  document.body.appendChild(container);

  const stage = new Konva.Stage({
    container,
    width: PAGE_W * px,
    height: PAGE_H * px,
  });

  const layer = new Konva.Layer();
  const group = new Konva.Group({ x: BLEED * px, y: BLEED * px, scaleX: px, scaleY: px });
  layer.add(group);
  stage.add(layer);

  // Background bleeds past the trim on all four sides.
  drawPanel(group, doc.panels[panel], doc.theme, assets, {
    bleed: { left: true, right: true, top: true, bottom: true },
    bleedMm: BLEED,
  });

  layer.draw();

  const dataUrl = stage.toDataURL({ pixelRatio: 1, mimeType: "image/png" });
  stage.destroy();
  container.remove();

  return dataUrl;
}

/** Corner trim marks, drawn in the bleed area outside the trim box. */
function drawTrimMarks(pdf: jsPDF) {
  const length = 4;
  const gap = 1;
  const left = BLEED;
  const top = BLEED;
  const right = BLEED + PANEL_W;
  const bottom = BLEED + PANEL_H;

  pdf.setDrawColor(0);
  pdf.setLineWidth(0.15);

  const corners: Array<[number, number, number, number]> = [
    [left, top, -1, -1],
    [right, top, 1, -1],
    [left, bottom, -1, 1],
    [right, bottom, 1, 1],
  ];

  for (const [x, y, dx, dy] of corners) {
    pdf.line(x + dx * gap, y, x + dx * (gap + length), y);
    pdf.line(x, y + dy * gap, x, y + dy * (gap + length));
  }
}

export async function exportPdf(doc: CardDoc, assets: Assets): Promise<void> {
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [PAGE_W, PAGE_H],
    compress: true,
  });

  for (const [index, panel] of PANELS.entries()) {
    if (index > 0) {
      pdf.addPage([PAGE_W, PAGE_H], "portrait");
    }

    const png = await renderSide(doc, panel, assets, 300);
    pdf.addImage(png, "PNG", 0, 0, PAGE_W, PAGE_H, `side_${panel}`, "FAST");
    drawTrimMarks(pdf);
  }

  pdf.setProperties({
    title: `Campus Card — ${doc.templateName}`,
    subject: "Print-ready A5 card, double-sided, 3 mm bleed",
    creator: "Campus Greeting Card Maker",
  });

  const stamp = new Date().toISOString().slice(0, 10);
  pdf.save(`campus-card-${doc.templateId}-${stamp}.pdf`);
}

export async function exportPng(
  doc: CardDoc,
  panel: PanelKey,
  assets: Assets,
  dpi = 300
): Promise<void> {
  const Konva = (await import("konva")).default;
  const px = dpi / MM_PER_IN;

  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-10000px";
  document.body.appendChild(container);

  const stage = new Konva.Stage({
    container,
    width: PANEL_W * px,
    height: PANEL_H * px,
  });

  const layer = new Konva.Layer();
  const group = new Konva.Group({ scaleX: px, scaleY: px });
  layer.add(group);
  stage.add(layer);

  drawPanel(group, doc.panels[panel], doc.theme, assets);
  layer.draw();

  const dataUrl = stage.toDataURL({ pixelRatio: 1, mimeType: "image/png" });
  stage.destroy();
  container.remove();

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `campus-card-${doc.templateId}-${panel}.png`;
  link.click();
}
