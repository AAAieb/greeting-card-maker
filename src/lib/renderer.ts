import Konva from "konva";
import type { Layer, Theme } from "../types";
import { FONT_STACKS } from "../data/templates";
import { coverCrop as coverCropMath, panCrop } from "./photoMath";

export type Assets = {
  images: Map<string, HTMLImageElement>;
  /** 二维码素材，下一阶段启用 */
  qr?: Map<string, HTMLImageElement>;
};

const imageCache = new Map<string, HTMLImageElement>();
const qrCache = new Map<string, HTMLImageElement>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  const hit = imageCache.get(src);
  if (hit && hit.complete && hit.naturalWidth) return Promise.resolve(hit);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = reject;
    img.src = src;
  });
}

export function putQr(url: string, img: HTMLImageElement) {
  qrCache.set(url, img);
}
export function getQr(url: string) {
  return qrCache.get(url);
}

/** object-fit: cover 的取景框（原图像素坐标）；实现见 lib/photoMath.ts */
export function coverCrop(img: HTMLImageElement, wMm: number, hMm: number) {
  return coverCropMath(img.naturalWidth, img.naturalHeight, wMm, hMm);
}

function addText(l: Layer & { type: "text" }, n: Konva.Text) {
  return n;
}

const noop = (..._args: unknown[]) => {};

export interface DrawOpts {
  interactive?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onDragEnd?: (id: string, x: number, y: number) => void;
  /** called when an empty photo frame is clicked */
  onRequestPhoto?: (id: string) => void;
  /** called once a crop drag finishes, with the final crop in source pixels */
  onCropChange?: (id: string, crop: { x: number; y: number; w: number; h: number }) => void;
  /** canvas scale, needed to convert pointer movement into millimetres */
  pxPerMm?: number;
  /** bleed overflow flags for export */
  bleed?: { left: boolean; right: boolean; top: boolean; bottom: boolean };
  bleedMm?: number;
}

export function drawPanel(
  group: Konva.Group,
  layers: Layer[],
  theme: Theme,
  assets: Assets,
  opts: DrawOpts = {}
) {
  group.destroyChildren();

  const b = opts.bleed;
  const bm = opts.bleedMm ?? 0;
  if (b && bm > 0) {
    const x = b.left ? -bm : 0;
    const y = b.top ? -bm : 0;
    const w = PANEL_W_LOCAL + (b.left ? bm : 0) + (b.right ? bm : 0);
    const h = PANEL_H_LOCAL + (b.top ? bm : 0) + (b.bottom ? bm : 0);
    group.add(new Konva.Rect({ x, y, width: w, height: h, fill: theme.bg, listening: false }));
  } else {
    group.add(
      new Konva.Rect({ x: 0, y: 0, width: PANEL_W_LOCAL, height: PANEL_H_LOCAL, fill: theme.bg, listening: false })
    );
  }

  for (const l of layers) {
    const node = buildNode(l, assets, opts);
    if (node) {
      node.setAttr("layerId", l.id);
      group.add(node);
    }
  }
  void addText;
  void noop;
}

const PANEL_W_LOCAL = 148.5;
const PANEL_H_LOCAL = 210;

function buildNode(l: Layer, assets: Assets, opts: DrawOpts): Konva.Shape | null {
  const common = {
    x: l.x,
    y: l.y,
    draggable: !!opts.interactive && l.type !== "shape",
    name: "layer",
  };

  if (l.type === "shape") {
    if (l.shape === "rect") {
      return new Konva.Rect({
        x: l.x,
        y: l.y,
        width: l.w,
        height: l.h,
        fill: l.fill,
        stroke: l.stroke,
        strokeWidth: l.strokeWidth ?? 0,
        cornerRadius: l.radius ?? 0,
        listening: false,
        ...("rotation" in l ? { rotation: (l as { rotation?: number }).rotation ?? 0 } : {}),
      });
    }
    if (l.shape === "circle") {
      return new Konva.Circle({
        x: l.x + l.w / 2,
        y: l.y + l.h / 2,
        radius: l.w / 2,
        fill: l.fill,
        stroke: l.stroke,
        strokeWidth: l.strokeWidth ?? 0,
        listening: false,
      });
    }
    if (l.shape === "line") {
      const p = l.points ?? [l.x, l.y, l.x + l.w, l.y + l.h];
      return new Konva.Line({
        points: p,
        stroke: l.stroke,
        strokeWidth: l.strokeWidth ?? 0.4,
        lineCap: "butt",
        listening: false,
      });
    }
    if (l.shape === "polygon") {
      return new Konva.Line({
        points: l.points ?? [],
        closed: true,
        fill: l.fill,
        stroke: l.stroke,
        strokeWidth: l.strokeWidth ?? 0,
        listening: false,
      });
    }
    return null;
  }

  if (l.type === "text") {
    const n = new Konva.Text({
      ...common,
      text: l.text,
      width: l.w,
      fontSize: l.size,
      fontFamily: FONT_STACKS[l.font] ?? FONT_STACKS["sans-cn"],
      fontStyle: l.weight >= 600 ? "bold" : l.weight <= 300 ? "300" : "normal",
      fill: l.color,
      align: l.align,
      lineHeight: l.lineHeight,
      letterSpacing: l.letterSpacing,
      wrap: "word",
      perfectDrawEnabled: false,
    });
    if (opts.selectedId === l.id) {
      n.shadowColor("#2D7FF9");
      n.shadowBlur(0.8);
      n.shadowOpacity(1);
    }
    wire(n, opts);
    return n;
  }

  if (l.type === "image") {
    const img = l.src ? assets.images.get(l.src) : undefined;
    const c = l.crop ?? (img ? coverCrop(img, l.w, l.h) : undefined);
    const crop = c ? { x: c.x, y: c.y, width: c.w, height: c.h } : undefined;

    /*
     * A Konva.Image with no bitmap draws nothing, which also means it has no hit
     * region — clicks fall through to the stage. An explicit hitFunc keeps the
     * whole frame clickable whether or not a photo has been chosen yet.
     */
    const n = new Konva.Image({
      ...common,
      image: img,
      width: l.w,
      height: l.h,
      crop,
      cornerRadius: l.radius ?? 0,
      opacity: img ? 1 : 0,
      hitFunc: (context: Konva.Context, shape: Konva.Shape) => {
        context.beginPath();
        context.rect(0, 0, shape.width(), shape.height());
        context.closePath();
        context.fillStrokeShape(shape);
      },
    });

    if (!img) {
      const ph = new Konva.Rect({
        x: l.x,
        y: l.y,
        width: l.w,
        height: l.h,
        fill: "#EFEBE6",
        dash: [2.4, 1.6],
        stroke: "#B9B2A8",
        strokeWidth: 0.3,
        cornerRadius: l.radius ?? 0,
        listening: false,
      });

      const iconSize = Math.min(6, l.w * 0.18);

      const icon = new Konva.Rect({
        x: l.x + l.w / 2 - iconSize / 2,
        y: l.y + l.h / 2 - iconSize,
        width: iconSize,
        height: iconSize * 0.72,
        stroke: "#8A8078",
        strokeWidth: 0.25,
        cornerRadius: 0.5,
        listening: false,
      });

      const label = new Konva.Text({
        x: l.x,
        y: l.y + l.h / 2 + 1.4,
        width: l.w,
        text: "Click to add a photo",
        fontSize: Math.max(2.4, Math.min(3.4, l.w * 0.075)),
        fontFamily: FONT_STACKS["latin-sans"],
        fill: "#8A8078",
        align: "center",
        listening: false,
      });

      wire(n, opts);

      // Clicking an empty frame should open the file picker straight away.
      if (opts.interactive && opts.onRequestPhoto) {
        n.on("click tap", (event) => {
          event.cancelBubble = true;
          opts.onSelect?.(l.id);
          opts.onRequestPhoto?.(l.id);
        });
      }

      const group = new Konva.Group();
      group.add(ph);
      group.add(icon);
      group.add(label);
      group.add(n);
      return group as unknown as Konva.Shape;
    }
    if (opts.selectedId === l.id) {
      n.stroke("#2D7FF9");
      n.strokeWidth(0.3);
    }

    /*
     * Photos are not dragged as a whole. Dragging pans the crop instead, so the
     * frame stays where the template put it and the picture moves underneath —
     * the effect is visible while the pointer is still down, not after release.
     */
    n.draggable(false);

    if (opts.interactive && img) {
      n.on("mousedown touchstart", (event) => {
        event.cancelBubble = true;

        if (opts.selectedId !== l.id) {
          opts.onSelect?.(l.id);
        }

        const stage = n.getStage();
        const pointerStart = stage?.getPointerPosition();
        const startCrop = n.crop();

        if (!stage || !pointerStart || !startCrop) {
          return;
        }

        /*
         * Selecting re-renders the stage, so this node may be replaced mid-drag.
         * Always look the live node up by id before touching it.
         */
        const currentNode = () =>
          stage.find((node: Konva.Node) => node.getAttr("layerId") === l.id)[0] as
            | Konva.Image
            | undefined;

        const pxPerMm = opts.pxPerMm ?? 3;
        const source = {
          x: startCrop.x,
          y: startCrop.y,
          w: startCrop.width,
          h: startCrop.height,
        };
        let moved = false;

        const handleMove = () => {
          const pointer = stage.getPointerPosition();
          if (!pointer) return;

          const dxMm = (pointer.x - pointerStart.x) / pxPerMm;
          const dyMm = (pointer.y - pointerStart.y) / pxPerMm;

          if (Math.abs(dxMm) + Math.abs(dyMm) > 0.4) {
            moved = true;
          }

          const next = panCrop(
            source,
            l.w,
            l.h,
            dxMm,
            dyMm,
            img.naturalWidth,
            img.naturalHeight
          );

          const live = currentNode();
          if (!live) return;

          live.crop({ x: next.x, y: next.y, width: next.w, height: next.h });
          live.getLayer()?.batchDraw();
        };

        const handleUp = () => {
          stage.off("mousemove touchmove", handleMove);
          stage.off("mouseup touchend", handleUp);

          const finalCrop = currentNode()?.crop() ?? n.crop();
          if (moved && finalCrop) {
            opts.onCropChange?.(l.id, {
              x: finalCrop.x,
              y: finalCrop.y,
              w: finalCrop.width,
              h: finalCrop.height,
            });
          }
        };

        stage.on("mousemove touchmove", handleMove);
        stage.on("mouseup touchend", handleUp);
      });
    }

    return n;
  }

  if (l.type === "qr") {
    const img = l.url ? assets.qr?.get(l.url) : undefined;
    const g = new Konva.Group({ x: l.x, y: l.y, draggable: !!opts.interactive });
    g.add(
      new Konva.Rect({
        x: -l.pad,
        y: -l.pad,
        width: l.size + l.pad * 2,
        height: l.size + l.pad * 2,
        fill: "#FFFFFF",
        listening: false,
      })
    );
    if (img) {
      g.add(new Konva.Image({ image: img, width: l.size, height: l.size, listening: false }));
    } else {
      g.add(
        new Konva.Rect({
          width: l.size,
          height: l.size,
          stroke: "#B9B2A8",
          strokeWidth: 0.3,
          dash: [1.5, 1.5],
          listening: false,
        })
      );
    }
    g.on("dragend", () => {
      opts.onDragEnd?.(l.id, g.x(), g.y());
    });
    return g as unknown as Konva.Shape;
  }

  return null;
}

function wire(node: Konva.Node, opts: DrawOpts) {
  if (!opts.interactive) return;
  node.on("mousedown touchstart", (e) => {
    e.cancelBubble = true;
    opts.onSelect?.(node.getAttr("layerId") ?? null);
  });
  node.on("dragend", () => {
    opts.onDragEnd?.(node.getAttr("layerId"), node.x(), node.y());
  });
}
