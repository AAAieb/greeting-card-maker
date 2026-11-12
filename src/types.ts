export type Occasion = "birthday" | "graduation" | "teacher";

/** A card is printed double-sided: one page for the front, one for the back. */
export type PanelKey = "front" | "back";

export type FontKey = "sans-cn" | "serif-cn" | "kai" | "latin-serif" | "latin-sans";

export interface Theme {
  bg: string;
  ink: string;
  accent: string;
  muted: string;
}

interface LayerBase {
  id: string;
  name: string;
  x: number; // mm, panel space
  y: number;
}

export interface TextLayer extends LayerBase {
  type: "text";
  text: string;
  w: number; // wrap width, mm
  size: number; // mm
  font: FontKey;
  weight: number;
  color: string;
  align: "left" | "center" | "right";
  lineHeight: number;
  letterSpacing: number; // mm
}

export interface ImageLayer extends LayerBase {
  type: "image";
  w: number;
  h: number;
  src?: string;
  naturalW?: number;
  naturalH?: number;
  /** crop in source pixels */
  crop?: { x: number; y: number; w: number; h: number };
  radius: number;
}

export type ShapeKind = "rect" | "circle" | "line" | "polygon";

export interface ShapeLayer extends LayerBase {
  type: "shape";
  shape: ShapeKind;
  w: number;
  h: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  points?: number[];
}

export interface QrLayer extends LayerBase {
  type: "qr";
  size: number;
  url: string;
  pad: number;
}

export type Layer = TextLayer | ImageLayer | ShapeLayer | QrLayer;

export type PanelMap = Record<PanelKey, Layer[]>;

export interface CardDoc {
  templateId: string;
  templateName: string;
  occasion: Occasion;
  theme: Theme;
  panels: PanelMap;
  qr: { url: string; enabled: boolean };
  meta: { recipient: string; sender: string };
}

export interface Template {
  id: string;
  name: string;
  occasion: Occasion;
  blurb: string;
  build: () => CardDoc;
}

/** A5 portrait — the card itself. */
export const PANEL_W = 148.5;
export const PANEL_H = 210;
export const BLEED = 3;
export const SAFE = 8;
export const MM_PER_IN = 25.4;

/** Exported page size: A5 plus bleed on every edge (154.5 × 216 mm). */
export const PAGE_W = PANEL_W + BLEED * 2;
export const PAGE_H = PANEL_H + BLEED * 2;
