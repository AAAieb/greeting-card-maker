import type { CardDoc, Layer, PanelKey, TextLayer } from "../types";
import { PANEL_H, PANEL_W, SAFE } from "../types";
import { FONT_STACKS } from "../data/templates";
import { frameOutsidePanel, photoDpi } from "./photoMath";

export type IssueLevel = "error" | "warn";

export interface Issue {
  key: string;
  level: IssueLevel;
  panel: PanelKey;
  layerId?: string;
  title: string;
  detail: string;
}

export const PANEL_LABEL: Record<PanelKey, string> = {
  front: "Front",
  insideLeft: "Inside left",
  insideRight: "Inside right",
  back: "Back",
};

/** Maximum characters for a single text layer. */
export const MAX_CHARS = 200;

let measuringContext: CanvasRenderingContext2D | null = null;

function measureCtx() {
  if (!measuringContext) {
    measuringContext = document.createElement("canvas").getContext("2d");
  }
  return measuringContext!;
}

/** Greedy line wrapping that works for both CJK and Latin text. */
export function wrapText(
  text: string,
  font: string,
  size: number,
  weight: number,
  maxWidth: number
): string[] {
  const ctx = measureCtx();
  ctx.font = `${weight >= 600 ? "bold " : ""}${size}px ${font}`;

  const lines: string[] = [];

  for (const paragraph of text.split("\n")) {
    if (!paragraph) {
      lines.push("");
      continue;
    }

    let line = "";

    for (const character of paragraph) {
      const candidate = line + character;

      if (ctx.measureText(candidate).width > maxWidth && line) {
        if (/[，。、；：！？,.;:!?）】」』]/.test(character)) {
          lines.push(line.trimEnd() + character);
          line = "";
        } else {
          lines.push(line.trimEnd());
          line = character;
        }
      } else {
        line = candidate;
      }
    }

    lines.push(line.trimEnd());
  }

  return lines;
}

export function textHeight(layer: TextLayer) {
  const lines = wrapText(
    layer.text,
    FONT_STACKS[layer.font],
    layer.size,
    layer.weight,
    layer.w
  );

  return Math.max(1, lines.length) * layer.size * layer.lineHeight;
}

/** Width of a single rendered line, in millimetres. */
function measureLine(
  text: string,
  font: string,
  size: number,
  weight: number
) {
  const ctx = measureCtx();
  ctx.font = `${weight >= 600 ? "bold " : ""}${size}px ${font}`;
  return ctx.measureText(text).width;
}

function luminance(hex: string) {
  const cleaned = hex.replace("#", "").trim();

  const expanded =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((character) => character + character)
          .join("")
      : cleaned.slice(0, 6);

  const value = parseInt(expanded, 16);

  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map(
    (channel) => {
      const normalised = channel / 255;
      return normalised <= 0.03928
        ? normalised / 12.92
        : Math.pow((normalised + 0.055) / 1.055, 2.4);
    }
  );

  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first: string, second: string) {
  const firstLuminance = luminance(first);
  const secondLuminance = luminance(second);

  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);

  return (lighter + 0.05) / (darker + 0.05);
}

const shorten = (text: string, length = 18) => {
  const cleaned = text.replace(/\s+/g, " ").trim();
  return cleaned.length > length ? cleaned.slice(0, length) + "…" : cleaned;
};

type Box = { x: number; y: number; w: number; h: number };

function outside(box: Box, padding = 0) {
  return (
    box.x < padding ||
    box.y < padding ||
    box.x + box.w > PANEL_W - padding ||
    box.y + box.h > PANEL_H - padding
  );
}

/** Bounding box of a filled shape, used to work out what sits behind text. */
function shapeBox(layer: Layer): Box | null {
  if (layer.type !== "shape") {
    return null;
  }

  if (layer.shape === "rect" || layer.shape === "circle") {
    return { x: layer.x, y: layer.y, w: layer.w, h: layer.h };
  }

  if (
    layer.shape === "polygon" &&
    layer.points &&
    layer.points.length >= 6
  ) {
    const xs: number[] = [];
    const ys: number[] = [];

    for (let index = 0; index < layer.points.length; index += 2) {
      xs.push(layer.points[index]);
      ys.push(layer.points[index + 1]);
    }

    const minX = Math.min(...xs);
    const minY = Math.min(...ys);

    return {
      x: minX,
      y: minY,
      w: Math.max(...xs) - minX,
      h: Math.max(...ys) - minY,
    };
  }

  return null;
}

function intersectionArea(first: Box, second: Box) {
  const x0 = Math.max(first.x, second.x);
  const y0 = Math.max(first.y, second.y);
  const x1 = Math.min(first.x + first.w, second.x + second.w);
  const y1 = Math.min(first.y + first.h, second.y + second.h);

  return Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
}

/**
 * The colour actually behind the text.
 *
 * Earlier versions compared against the page background, which produced false
 * alarms for white text sitting on a coloured band (reported as 1.0:1).
 */
function backgroundUnder(layers: Layer[], box: Box, fallback: string): string {
  const area = Math.max(1, box.w * box.h);

  let best = fallback;
  let bestCoverage = 0;

  for (const layer of layers) {
    if (layer.type !== "shape" || !layer.fill) {
      continue;
    }

    if (layer.fill.length === 9) {
      continue; // #RRGGBBAA with transparency
    }

    const candidate = shapeBox(layer);

    if (!candidate) {
      continue;
    }

    const coverage = intersectionArea(box, candidate) / area;

    if (coverage >= 0.5 && coverage >= bestCoverage) {
      best = layer.fill;
      bestCoverage = coverage;
    }
  }

  return best;
}

/** WCAG 2.1: large text (≥ 18pt ≈ 6 mm) needs 3:1, body text 4.5:1. */
function minimumContrast(sizeMm: number) {
  return sizeMm >= 6 ? 3 : 4.5;
}

export function runChecks(doc: CardDoc): Issue[] {
  const issues: Issue[] = [];

  const panels: PanelKey[] = [
    "front",
    "insideLeft",
    "insideRight",
    "back",
  ];

  for (const panel of panels) {
    const panelLabel = PANEL_LABEL[panel];

    for (const layer of doc.panels[panel] as Layer[]) {
      if (layer.type === "text") {
        const text = layer.text.trim();

        const lines = wrapText(
          layer.text,
          FONT_STACKS[layer.font],
          layer.size,
          layer.weight,
          layer.w
        );

        const widest = Math.max(
          1,
          ...lines.map((line) =>
            measureLine(line, FONT_STACKS[layer.font], layer.size, layer.weight)
          )
        );

        const width = Math.min(widest, layer.w);

        const startX =
          layer.align === "center"
            ? layer.x + (layer.w - width) / 2
            : layer.align === "right"
              ? layer.x + layer.w - width
              : layer.x;

        const box: Box = {
          x: startX,
          y: layer.y,
          w: width,
          h: textHeight(layer),
        };

        if (!text) {
          issues.push({
            key: `${layer.id}-empty`,
            level: "error",
            panel,
            layerId: layer.id,
            title: "Empty text",
            detail: `${panelLabel}: this block is empty, so the printed card will show a blank gap.`,
          });
          continue;
        }

        if (layer.text.length > MAX_CHARS) {
          issues.push({
            key: `${layer.id}-long`,
            level: "error",
            panel,
            layerId: layer.id,
            title: "Text too long",
            detail: `${panelLabel}: ${layer.text.length} characters, the limit is ${MAX_CHARS}. Shorten it or split it across two blocks.`,
          });
        }

        if (outside(box)) {
          issues.push({
            key: `${layer.id}-out`,
            level: "error",
            panel,
            layerId: layer.id,
            title: "Text runs off the card",
            detail: `${panelLabel}: “${shorten(text)}” sits outside the card and will be cut away.`,
          });
        } else if (outside(box, SAFE)) {
          issues.push({
            key: `${layer.id}-safe`,
            level: "warn",
            panel,
            layerId: layer.id,
            title: "Text too close to the trim",
            detail: `${panelLabel}: “${shorten(text)}” is within ${SAFE} mm of the edge, so trimming may clip it.`,
          });
        } else if (panel === "insideLeft" && box.x + box.w > PANEL_W - 6) {
          issues.push({
            key: `${layer.id}-fold`,
            level: "warn",
            panel,
            layerId: layer.id,
            title: "Text crosses the fold",
            detail:
              "Text on the left inside panel sits too close to the fold and will buckle when the card is closed.",
          });
        }

        const under = backgroundUnder(doc.panels[panel], box, doc.theme.bg);
        const required = minimumContrast(layer.size);
        const ratio = contrast(layer.color, under);

        if (ratio < required) {
          issues.push({
            key: `${layer.id}-contrast`,
            level: "warn",
            panel,
            layerId: layer.id,
            title: "Low text contrast",
            detail: `${panelLabel}: “${shorten(text)}” has a contrast ratio of ${ratio.toFixed(1)}:1 against the colour behind it, below the ${required}:1 minimum, so it may be hard to read in print.`,
          });
        }
      }

      if (layer.type === "image") {
        const dpi = photoDpi(layer);

        if (layer.src && dpi > 0 && dpi < 150) {
          issues.push({
            key: `${layer.id}-blur`,
            level: "error",
            panel,
            layerId: layer.id,
            title: "Photo resolution too low",
            detail: `At this size the photo prints at about ${Math.round(dpi)} DPI and will look blurry. Use a larger image or make the frame smaller.`,
          });
        } else if (layer.src && dpi > 0 && dpi < 300) {
          issues.push({
            key: `${layer.id}-soft`,
            level: "warn",
            panel,
            layerId: layer.id,
            title: "Photo resolution is low",
            detail: `Currently about ${Math.round(dpi)} DPI; 300 DPI is the usual target for print.`,
          });
        }

        if (frameOutsidePanel(layer)) {
          issues.push({
            key: `${layer.id}-out`,
            level: "error",
            panel,
            layerId: layer.id,
            title: "Photo runs off the card",
            detail: `${panelLabel}: part of the photo sits outside the card and will be cut away.`,
          });
        }
      }
    }
  }

  return issues;
}
