import type { CardDoc, Layer, Occasion, TextLayer } from "../types";

export const FONT_STACKS: Record<string, string> = {
  "sans-cn":
    '"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", "Noto Sans SC", system-ui, sans-serif',
  "serif-cn":
    '"Songti SC", "SimSun", "Noto Serif SC", "Source Han Serif SC", Georgia, serif',
  kai: '"Kaiti SC", "KaiTi", "STKaiti", "Noto Serif SC", serif',
  "latin-serif": 'Georgia, "Times New Roman", "Songti SC", serif',
  "latin-sans": '"Helvetica Neue", Arial, "Microsoft YaHei", sans-serif',
};

export const FONT_LABELS: Record<string, string> = {
  "sans-cn": "Modern Sans",
  "serif-cn": "Classic Serif",
  kai: "Handwritten",
  "latin-serif": "Editorial Serif",
  "latin-sans": "Clean Sans",
};

/* ---------------------------------------------------------------- helpers */

export const text = (
  id: string,
  x: number,
  y: number,
  value: string,
  options: Partial<TextLayer> = {}
): TextLayer => ({
  id,
  type: "text",
  name: options.name ?? "Text",
  x,
  y,
  text: value,
  w: options.w ?? 120,
  size: options.size ?? 5,
  font: options.font ?? "sans-cn",
  weight: options.weight ?? 400,
  color: options.color ?? "#1b1b1b",
  align: options.align ?? "center",
  lineHeight: options.lineHeight ?? 1.35,
  letterSpacing: options.letterSpacing ?? 0,
});

export const rect = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fill?: string,
  extra: Record<string, unknown> = {}
): Layer => ({ id, type: "shape", name: "Rectangle", shape: "rect", x, y, w, h, fill, ...extra }) as Layer;

export const circle = (
  id: string,
  x: number,
  y: number,
  d: number,
  fill?: string,
  extra: Record<string, unknown> = {}
): Layer => ({ id, type: "shape", name: "Circle", shape: "circle", x, y, w: d, h: d, fill, ...extra }) as Layer;

export const rule = (
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: string,
  width = 0.35
): Layer => ({
  id,
  type: "shape",
  name: "Rule",
  shape: "line",
  x: x1,
  y: y1,
  w: Math.abs(x2 - x1),
  h: Math.abs(y2 - y1),
  points: [x1, y1, x2, y2],
  stroke,
  strokeWidth: width,
});

export const poly = (id: string, points: number[], fill: string): Layer => ({
  id,
  type: "shape",
  name: "Graphic",
  shape: "polygon",
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  points,
  fill,
});

/** Photo slot: ships empty, drawn as a clickable frame in the editor. */
export const photo = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 0
): Layer => ({ id, type: "image", name: "Photo", x, y, w, h, radius }) as Layer;

const makeDoc = (
  templateId: string,
  templateName: string,
  occasion: Occasion,
  theme: CardDoc["theme"],
  front: Layer[],
  back: Layer[]
): CardDoc => ({
  templateId,
  templateName,
  occasion,
  theme,
  panels: { front, back },
  qr: { url: "", enabled: false },
  meta: { recipient: "Emma", sender: "Alex" },
});

/* ---------------------------------------------------------------- palette */

const PAPER = "#FBF6EF";
const INK = "#221E1A";
const MUTED = "#6B6259";
const CORAL = "#C8452F";
const GOLD = "#775716";
const NAVY = "#2F3E54";

/** Small caps label: wide tracking, muted, upper case. */
const label = (
  id: string,
  x: number,
  y: number,
  value: string,
  colour = MUTED,
  w = 120,
  align: "left" | "center" | "right" = "left"
) =>
  text(id, x, y, value, {
    w,
    size: 2.9,
    font: "latin-sans",
    weight: 600,
    color: colour,
    align,
    letterSpacing: 0.55,
  });

/* ---------------------------------------------------------------- templates */

export const TEMPLATES = [
  {
    id: "birthday-01",
    name: "Birthday · Paper Confetti",
    occasion: "birthday" as Occasion,
    blurb: "Warm paper, one bold serif line, a photograph in a round frame.",
    build: () =>
      makeDoc(
        "birthday-01",
        "Birthday · Paper Confetti",
        "birthday",
        { bg: PAPER, ink: INK, accent: CORAL, muted: MUTED },
        [
          photo("b1photo", 84, 22, 50, 50, 25),
          circle("b1dot1", 130, 82, 7, "#EFC9A8"),
          circle("b1dot2", 24, 176, 3.4, CORAL),
          circle("b1dot3", 33, 182, 2, "#EFC9A8"),

          label("b1rcpt", 18, 30, "TO · EMMA"),
          text("b1title", 18, 46, "Happy\nBirthday", {
            w: 96,
            size: 22,
            font: "latin-serif",
            weight: 400,
            color: INK,
            align: "left",
            lineHeight: 1.02,
          }),
          rule("b1rule", 18, 118, 46, 118, CORAL, 0.7),
          text("b1msg", 18, 128, "May this year be gentle with you,\nand generous with good news.", {
            w: 100,
            size: 4.3,
            font: "latin-serif",
            color: "#3A342C",
            align: "left",
            lineHeight: 1.75,
          }),
          label("b1sign", 18, 184, "ALEX · NOVEMBER 2026"),
        ],
        [
          rect("b1bframe", 10, 10, 128.5, 190, undefined, { stroke: MUTED, strokeWidth: 0.25 }),
          label("b1bmark", 20, 24, "CAMPUS CARD"),
          text("b1bline", 20, 92, "Made for one person,\non a Tuesday night.", {
            w: 108,
            size: 5.2,
            font: "latin-serif",
            color: INK,
            align: "left",
            lineHeight: 1.7,
          }),
          label("b1byear", 20, 186, "2026", MUTED, 40),
        ]
      ),
  },

  {
    id: "birthday-02",
    name: "Birthday · Noir",
    occasion: "birthday" as Occasion,
    blurb: "Deep ink and gold hairline — a card for the evening.",
    build: () =>
      makeDoc(
        "birthday-02",
        "Birthday · Noir",
        "birthday",
        { bg: "#17151A", ink: "#F4EEE6", accent: "#C9A227", muted: "#9D95A3" },
        [
          label("b2no", 18, 24, "NO. 26", "#9D95A3", 60),

          text("b2title", 18, 58, "Happy\nBirthday", {
            w: 110,
            size: 19,
            font: "latin-serif",
            color: "#F4EEE6",
            align: "left",
            lineHeight: 1.06,
          }),

          rule("b2rule", 18, 112, 54, 112, "#C9A227", 0.4),

          text("b2msg", 18, 122, "Another year of you.\nStill the best thing\nin the room.", {
            w: 66,
            size: 4.2,
            font: "latin-serif",
            color: "#C9C3CE",
            align: "left",
            lineHeight: 1.8,
          }),

          photo("b2photo", 88, 126, 46, 46, 0),

          label("b2sign", 18, 186, "— ALEX", "#C9A227"),
        ],
        [
          circle("b2bcircle", 49, 78, 50, undefined, { stroke: "#C9A227", strokeWidth: 0.3 }),
          text("b2bmono", 49, 97, "A", {
            w: 50,
            size: 12,
            font: "latin-serif",
            color: "#C9A227",
            align: "center",
          }),
          label("b2bmark", 49, 132, "CAMPUS CARD", "#9D95A3", 50),
        ]
      ),
  },

  {
    id: "graduation-01",
    name: "Graduation · Mortarboard",
    occasion: "graduation" as Occasion,
    blurb: "Quiet paper, a drawn cap, formal without being cold.",
    build: () =>
      makeDoc(
        "graduation-01",
        "Graduation · Mortarboard",
        "graduation",
        { bg: "#F4F1E9", ink: "#2A2621", accent: GOLD, muted: "#6B6355" },
        [
          poly("g1cap", [50, 40, 74.25, 30, 98.5, 40, 74.25, 50], "#2A2621"),
          poly("g1crown", [63, 45, 85.5, 45, 85.5, 56, 63, 56], "#2A2621"),
          rule("g1tassel", 98.5, 40, 98.5, 56, GOLD, 0.45),
          circle("g1knot", 97.5, 56, 1.8, GOLD),

          label("g1rcpt", 0, 68, "TO · EMMA", "#6B6355", 148.5, "center"),
          text("g1title", 0, 80, "Congratulations", {
            w: 148.5,
            size: 13,
            font: "latin-serif",
            color: "#2A2621",
            align: "center",
          }),
          label("g1sub", 0, 98, "CLASS OF 2026", GOLD, 148.5, "center"),
          rule("g1rule", 58, 106, 90.5, 106, GOLD, 0.3),
          text("g1msg", 26, 116, "Four years, one corridor,\nand far too many late nights.\n\nGo and be good at something new.", {
            w: 96,
            size: 4.4,
            font: "latin-serif",
            color: "#3A342C",
            align: "center",
            lineHeight: 1.9,
          }),
          label("g1sign", 0, 184, "ALEX · JUNE 2026", "#6B6355", 148.5, "center"),
        ],
        [
          circle("g1seal", 60, 78, 28, undefined, { stroke: GOLD, strokeWidth: 0.35 }),
          text("g1sealT", 60, 88, "2026", {
            w: 28,
            size: 5,
            font: "latin-serif",
            color: GOLD,
            align: "center",
          }),
          label("g1bmark", 0, 186, "CAMPUS CARD", "#6B6355", 148.5, "center"),
        ]
      ),
  },

  {
    id: "graduation-02",
    name: "Graduation · Portrait",
    occasion: "graduation" as Occasion,
    blurb: "A full-bleed photograph with the words underneath.",
    build: () =>
      makeDoc(
        "graduation-02",
        "Graduation · Portrait",
        "graduation",
        { bg: "#FFFFFF", ink: "#1F1D1A", accent: "#3E4A63", muted: "#6E6A64" },
        [
          rect("g2ph", 0, 0, 148.5, 116, "#EDEAE5"),
          photo("g2img", 0, 0, 148.5, 116, 0),

          label("g2cap", 18, 130, "CLASS OF 2026 · LIBRARY STEPS"),
          text("g2title", 18, 140, "We made it", {
            w: 112,
            size: 15,
            font: "latin-serif",
            color: "#1F1D1A",
            align: "left",
          }),
          text("g2msg", 18, 162, "One photograph, but everyone\nwho was laughing that day is in it.", {
            w: 112,
            size: 4.2,
            font: "latin-serif",
            color: "#4A4640",
            align: "left",
            lineHeight: 1.75,
          }),
          label("g2sign", 18, 190, "ALEX", "#6E6A64", 112),
        ],
        [
          rule("g2brule", 18, 30, 60, 30, "#3E4A63", 0.3),
          text("g2bline", 18, 40, "Somewhere to keep\nfour years.", {
            w: 100,
            size: 6,
            font: "latin-serif",
            color: "#1F1D1A",
            align: "left",
            lineHeight: 1.6,
          }),
          label("g2bmark", 18, 188, "CAMPUS CARD", "#6E6A64", 100),
        ]
      ),
  },

  {
    id: "teacher-01",
    name: "Thank You · Letterpress",
    occasion: "teacher" as Occasion,
    blurb: "Two hairlines, a centred serif, and nothing else.",
    build: () =>
      makeDoc(
        "teacher-01",
        "Thank You · Letterpress",
        "teacher",
        { bg: "#FBF8F1", ink: "#23212A", accent: NAVY, muted: "#6A6558" },
        [
          rect("t1frameOuter", 12, 12, 124.5, 186, undefined, { stroke: NAVY, strokeWidth: 0.28 }),
          rect("t1frameInner", 14.5, 14.5, 119.5, 181, undefined, { stroke: "#C9C2B4", strokeWidth: 0.2 }),

          label("t1rcpt", 0, 34, "FOR PROFESSOR MORGAN", "#6A6558", 148.5, "center"),
          text("t1title", 0, 46, "Thank you", {
            w: 148.5,
            size: 15,
            font: "latin-serif",
            color: "#23212A",
            align: "center",
          }),
          label("t1sub", 0, 70, "WITH GRATITUDE", NAVY, 148.5, "center"),
          rule("t1rule", 60, 79, 88.5, 79, "#C9C2B4", 0.3),
          text("t1msg", 28, 92, "You wrote, in that reference letter,\nwhat I could not say about myself.\n\nI will remember this course\nfor much more than the grade.", {
            w: 92,
            size: 4.3,
            font: "latin-serif",
            color: "#33313A",
            align: "center",
            lineHeight: 2,
          }),
          label("t1sign", 0, 172, "WITH THANKS, ALEX · JUNE 2026", "#6A6558", 148.5, "center"),
        ],
        [
          rect("t1bOuter", 12, 12, 124.5, 186, undefined, { stroke: NAVY, strokeWidth: 0.28 }),
          rect("t1bInner", 14.5, 14.5, 119.5, 181, undefined, { stroke: "#C9C2B4", strokeWidth: 0.2 }),
          rule("t1bline", 62, 96, 86.5, 96, "#C9C2B4", 0.25),
          text("t1bnote", 0, 104, "Thank you", {
            w: 148.5,
            size: 6,
            font: "latin-serif",
            color: "#6A6558",
            align: "center",
          }),
        ]
      ),
  },

  {
    id: "teacher-02",
    name: "Thank You · Bilingual",
    occasion: "teacher" as Occasion,
    blurb: "Chinese and English side by side, for a teacher who reads both.",
    build: () =>
      makeDoc(
        "teacher-02",
        "Thank You · Bilingual",
        "teacher",
        { bg: "#FFFFFF", ink: "#1A1A1A", accent: "#6E1233", muted: "#6B6868" },
        [
          rect("t2top", 0, 0, 148.5, 7, "#6E1233"),

          text("t2cn", 20, 40, "谢谢您", {
            w: 108,
            size: 14,
            font: "serif-cn",
            weight: 700,
            color: "#1A1A1A",
            align: "left",
          }),
          text("t2en", 20, 62, "Thank you", {
            w: 108,
            size: 7,
            font: "latin-serif",
            color: "#6E1233",
            align: "left",
          }),

          rule("t2rule", 20, 80, 128.5, 80, "#E3DCDE", 0.3),

          text("t2msg", 20, 92, "这学期问过您很多问题，有些甚至重复了。\n您每次都重新讲了一遍。", {
            w: 108,
            size: 4.4,
            font: "serif-cn",
            color: "#333333",
            align: "left",
            lineHeight: 2,
          }),
          text("t2msg2", 20, 124, "You explained it again, every time.\nThat is why I kept asking.", {
            w: 108,
            size: 3.6,
            font: "latin-serif",
            color: "#6B6868",
            align: "left",
            lineHeight: 1.8,
          }),

          label("t2sign", 20, 178, "ALEX · JUNE 2026", "#6B6868", 108),

          rect("t2bottom", 0, 203, 148.5, 7, "#6E1233"),
        ],
        [
          rect("t2btop", 0, 0, 148.5, 7, "#6E1233"),
          rect("t2bbottom", 0, 203, 148.5, 7, "#6E1233"),
          text("t2bcn", 20, 76, "见字如面", {
            w: 108,
            size: 9,
            font: "kai",
            color: "#1A1A1A",
            align: "left",
          }),
          rule("t2bline", 20, 96, 52, 96, "#6E1233", 0.4),
          text("t2ben", 20, 104, "Words can stand in for a face.", {
            w: 100,
            size: 4,
            font: "latin-serif",
            color: "#6B6868",
            align: "left",
          }),
        ]
      ),
  },
];

export const templateById = (id: string) =>
  TEMPLATES.find((template) => template.id === id) ?? TEMPLATES[0];
