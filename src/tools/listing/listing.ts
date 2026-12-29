/**
 * LISTING POSTS — "Just Sold" / "Just Listed" / "Just Rented" / "For Sale".
 * Four VARIANTS (the headline, and " /year" on Just Rented) × seven DESIGNS × two FORMATS
 * (4:5 post 1080×1350, 9:16 story 1080×1920). Every variant draws the same fields on the same
 * layouts; the tool page picks the variant, the user picks the design and format.
 *
 * The layouts come from the approved "Just Listed Downtown Dubai" PDFs (December 2026), made
 * smaller on request (29 December 2026) so more of the photo shows. Text is placed by its
 * BASELINE. Change it deliberately. The property photo is drawn in code, so the glass really blurs
 * whatever photo sits behind it.
 *
 *   plain        full photo, everything bottom left on a navy fade
 *   between      headline centred at the top, details bottom left, agent in a glass bar
 *   glass        one glass card, bed / bath / sq.ft. as three tiles
 *   paper-frame  paper page, rounded photo, navy text
 *   paper-sheet  full photo with a paper sheet over its foot
 *   price-first  centred, the price is the headline
 *   slim-glass   shorter glass card, details in one row
 */
import { POST_FONT_STACK } from "@/tools/_shared/font";
import type { Drawable, PhotoTransform } from "@/tools/_shared/render";
import { drawableSize } from "@/tools/_shared/render";
import { blurBehind } from "./blur";
import { DIRHAM, DIRHAM_PATH, WORDMARK_DOT_PATH, WORDMARK_PATH } from "./marks";

export type ListingVariant = "just-sold" | "just-listed" | "just-rented" | "for-sale";
export type ListingDesign = "plain" | "between" | "glass" | "paper-frame" | "paper-sheet" | "price-first" | "slim-glass";
export type ListingFormat = "post" | "story";

export const LISTING_DESIGNS: { id: ListingDesign; label: string }[] = [
  { id: "plain", label: "Plain" },
  { id: "between", label: "Between" },
  { id: "glass", label: "Glass" },
  { id: "paper-frame", label: "Paper Frame" },
  { id: "paper-sheet", label: "Paper Sheet" },
  { id: "price-first", label: "Price First" },
  { id: "slim-glass", label: "Slim Glass" },
];

export const LISTING_FORMATS: { id: ListingFormat; label: string }[] = [
  { id: "post", label: "Post 4:5" },
  { id: "story", label: "Story 9:16" },
];

export function canvasSize(format: ListingFormat): { width: number; height: number } {
  return format === "story" ? { width: 1080, height: 1920 } : { width: 1080, height: 1350 };
}

/** The variant's name — file names and buttons. */
export const HEADLINES: Record<ListingVariant, string> = {
  "just-sold": "Just Sold",
  "just-listed": "Just Listed",
  "just-rented": "Just Rented",
  "for-sale": "For Sale",
};

/** The headline as the artwork sets it: sentence case. */
const ARTWORK_HEADLINES: Record<ListingVariant, string> = {
  "just-sold": "Just sold",
  "just-listed": "Just listed",
  "just-rented": "Just rented",
  "for-sale": "For sale",
};

/** Just Rented is the only variant with a period on the price. */
const PRICE_SUFFIX: Record<ListingVariant, string> = { "just-sold": "", "just-listed": "", "just-rented": " /year", "for-sale": "" };

/** Listings on the market must state bathrooms and area; on Sold / Rented they are optional. */
export function requiresFullSpecs(variant: ListingVariant) {
  return variant === "just-listed" || variant === "for-sale";
}

export const LISTING_LIMITS = { bedrooms: 4, bathrooms: 4, sqft: 12, propertyType: 24, location: 32, price: 20, agentName: 32, agentTitle: 28 } as const;

export type ListingInput = {
  variant: ListingVariant;
  design: ListingDesign;
  format: ListingFormat;
  photo: Drawable | null;
  photoTransform: PhotoTransform;
  bedrooms: string;
  bathrooms: string;
  sqft: string;
  propertyType: string;
  location: string;
  price: string;
  agentName: string;
  agentTitle: string;
  headshot: Drawable | null;
  headshotTransform: PhotoTransform;
  /** The agent's DLD QR permit image (mandatory for export). */
  qr: Drawable | null;
  showPlaceholders?: boolean;
};

/* ---------- Colours ---------- */

const NAVY = "#1A2942";
const NAVY_RGB = "26,41,66";
const PAPER = "#FAF8F4";
type Ink = { main: string; soft: string; title: string; rule: string; dot: string };
const ON_PHOTO: Ink = { main: "#FFFFFF", soft: "#ECE7DF", title: "#D4CFC4", rule: "rgba(255,255,255,0.38)", dot: "#FFFFFF" };
const ON_PAPER: Ink = { main: NAVY, soft: NAVY, title: "#5B6472", rule: "rgba(26,41,66,0.3)", dot: "#F3793C" };

/* ---------- Geometry ---------- */

type Align = "left" | "center" | "right";
type Box = { x: number; y: number; w: number; h: number; r: number };
/** `x` is the text origin; `y` the baseline; `ls` letter-spacing in em. */
type TextSpec = { x: number; y: number; size: number; weight: 300 | 400 | 500; ls?: number; align?: Align };
/** The "2 bed | 3 bath | 1,463 sq.ft." row: `gap` each side of a 1px rule running `up` above the baseline, `h` tall. */
type SpecRow = { x: number; y: number; size: number; align: Align; gap: number; up: number; h: number };
type Agent = { shot: { x: number; y: number; d: number }; x: number; name: { y: number; size: number }; title: { y: number } };
type Stop = [y: number, alpha: number];

type Geometry = {
  ink: Ink;
  /** Paper page behind everything (paper-frame) or none. */
  page?: string;
  /** Where the photo is fitted. A blurred copy of it carries on behind the rest of the page. */
  photo: Box;
  /** Navy fades over the photo, canvas y → opacity. */
  scrims: Stop[][];
  sheet?: { y: number; r: number };
  panel?: Box & { tint: number; sheen: number };
  wordmark: { x: number; y: number };
  headline: TextSpec;
  /** price-first folds the location into the headline and the property type into the spec row. */
  priceFirst?: boolean;
  line?: TextSpec;
  price: TextSpec;
  specs?: SpecRow;
  tiles?: { x: number; y: number; w: number; h: number; gap: number; r: number };
  agent: Agent;
  qr: { x: number; y: number; size: number; r: number; border?: string };
};

/** The permit code is 57 squares wide: 171px inside the padding draws each at exactly 3px, so it stays
 *  sharp and scans. A smaller one (152) often didn't. Keep its x and y whole numbers. */
const QR_SIZE = 187;
const QR_PAD = 8;

/** Behind a wordmark at the top of a photo, so a white sky never washes it out: even down to `hold`, gone by `end`. */
const topScrim = (hold: number, end: number): Stop[] => [[0, 0.62], [hold, 0.56], [end, 0]];
/** plain / between / price-first: a short fade that starts just above the text at `from`. */
const footScrim = (from: number, end: number): Stop[] => [[from, 0], [from + 90, 0.3], [from + 170, 0.58], [from + 270, 0.76], [from + 400, 0.86], [end, 0.92]];
/** Around the glass cards: they carry their own tint, this only settles the photo's foot. */
const glassScrim = (from: number, end: number): Stop[] => [[from - 120, 0], [end, 0.25]];

/** The agent row, centred on the QR beside it: `qrY` is the QR's top. */
const agentRow = (x: number, qrY: number): Agent => ({ shot: { x, y: qrY + 36, d: 116 }, x: x + 138, name: { y: qrY + 89, size: 32 }, title: { y: qrY + 125 } });

function geometryFor(design: ListingDesign, format: ListingFormat): Geometry {
  const story = format === "story";
  const H = canvasSize(format).height;
  /** Most layouts sit 540px lower on the story. */
  const d = story ? 540 : 0;
  /** The clear part of the page, down to `foot` (post): the photo is fitted there, not behind the text. */
  const clear = (foot: number): Box => ({ x: 0, y: 0, w: 1080, h: foot + d, r: 0 });
  const markY = story ? 130 : 72;
  const top = topScrim(markY + 44, markY + 220);
  switch (design) {
    case "plain":
      return {
        ink: ON_PHOTO, photo: clear(940), scrims: [top, footScrim(710 + d, H)],
        wordmark: { x: 80, y: markY },
        headline: { x: 76, y: 986 + d, size: 96, weight: 300, ls: -0.025 },
        line: { x: 80, y: 1046 + d, size: 29, weight: 400 },
        price: { x: 1000, y: 986 + d, size: 54, weight: 400, ls: -0.018, align: "right" },
        specs: { x: 1000, y: 1045 + d, size: 26, align: "right", gap: 17, up: 22, h: 28 },
        agent: agentRow(80, 1093 + d),
        qr: { x: 813, y: 1093 + d, size: QR_SIZE, r: 12 },
      };
    case "between":
      return {
        ink: ON_PHOTO, photo: clear(960), scrims: [topScrim(markY + 166, markY + 376), footScrim(730 + d, H)],
        panel: { x: 80, y: 1069 + d, w: 920, h: 211, r: 40, tint: 0.35, sheen: 0.1 },
        wordmark: { x: 435, y: markY },
        headline: { x: 540, y: markY + 158, size: 100, weight: 300, ls: -0.025, align: "center" },
        line: { x: 1000, y: 965 + d, size: 29, weight: 400, align: "right" },
        price: { x: 80, y: 1004 + d, size: 66, weight: 400, ls: -0.02 },
        specs: { x: 1000, y: 1018 + d, size: 26, align: "right", gap: 17, up: 22, h: 28 },
        agent: agentRow(104, 1081 + d),
        qr: { x: 801, y: 1081 + d, size: QR_SIZE, r: 24 },
      };
    case "glass":
      return {
        ink: ON_PHOTO, photo: clear(910), scrims: [top, glassScrim(800 + d, H)],
        panel: { x: 60, y: 800 + d, w: 960, h: 494, r: 48, tint: 0.52, sheen: 0.165 },
        wordmark: { x: 80, y: markY },
        headline: { x: 97, y: 896 + d, size: 74, weight: 300, ls: -0.025 },
        price: { x: 980, y: 896 + d, size: 50, weight: 400, ls: -0.018, align: "right" },
        line: { x: 100, y: 950 + d, size: 28, weight: 400 },
        tiles: { x: 100, y: 982 + d, w: 880, h: 60, gap: 14, r: 18 },
        agent: agentRow(100, 1074 + d),
        qr: { x: 793, y: 1074 + d, size: QR_SIZE, r: 12 },
      };
    case "paper-frame": {
      const down = story ? 520 : 0;
      const photoY = story ? 184 : 130;
      return {
        ink: ON_PAPER, page: PAPER, photo: { x: 60, y: photoY, w: 960, h: 920 + down - photoY, r: 48 }, scrims: [],
        wordmark: { x: 60, y: story ? 100 : 56 },
        headline: { x: 56, y: 1020 + down, size: 90, weight: 300, ls: -0.025 },
        price: { x: 1020, y: 1020 + down, size: 54, weight: 400, ls: -0.018, align: "right" },
        line: { x: 60, y: 1078 + down, size: 28, weight: 400 },
        specs: { x: 1020, y: 1077 + down, size: 26, align: "right", gap: 17, up: 22, h: 28 },
        agent: agentRow(60, 1116 + down),
        qr: { x: 833, y: 1116 + down, size: QR_SIZE, r: 12, border: "rgba(26,41,66,0.16)" },
      };
    }
    case "paper-sheet": {
      const down = story ? 510 : 0;
      return {
        ink: { ...ON_PAPER, dot: "#FFFFFF" }, photo: { x: 0, y: 0, w: 1080, h: 908 + down + 56, r: 0 }, scrims: [top], sheet: { y: 908 + down, r: 56 },
        wordmark: { x: 435, y: markY },
        headline: { x: 76, y: 1022 + down, size: 92, weight: 300, ls: -0.025 },
        price: { x: 1000, y: 1022 + down, size: 54, weight: 400, ls: -0.018, align: "right" },
        line: { x: 80, y: 1080 + down, size: 28, weight: 400 },
        specs: { x: 1000, y: 1079 + down, size: 26, align: "right", gap: 17, up: 22, h: 28 },
        agent: agentRow(80, 1120 + down),
        qr: { x: 813, y: 1120 + down, size: QR_SIZE, r: 12 },
      };
    }
    case "price-first":
      return {
        ink: ON_PHOTO, photo: clear(920), scrims: [top, footScrim(690 + d, H)], priceFirst: true,
        wordmark: { x: 435, y: markY },
        headline: { x: 540, y: 878 + d, size: 40, weight: 300, ls: -0.01, align: "center" },
        price: { x: 540, y: 1002 + d, size: 110, weight: 300, ls: -0.03, align: "center" },
        specs: { x: 540, y: 1064 + d, size: 28, align: "center", gap: 21, up: 24, h: 30 },
        agent: agentRow(80, 1113 + d),
        qr: { x: 813, y: 1113 + d, size: QR_SIZE, r: 12 },
      };
    case "slim-glass":
      return {
        ink: ON_PHOTO, photo: clear(980), scrims: [top, glassScrim(874 + d, H)],
        panel: { x: 60, y: 874 + d, w: 960, h: 420, r: 48, tint: 0.52, sheen: 0.165 },
        wordmark: { x: 435, y: markY },
        headline: { x: 97, y: 972 + d, size: 82, weight: 300, ls: -0.025 },
        price: { x: 980, y: 972 + d, size: 52, weight: 400, ls: -0.018, align: "right" },
        line: { x: 100, y: 1032 + d, size: 28, weight: 400 },
        specs: { x: 980, y: 1031 + d, size: 26, align: "right", gap: 17, up: 22, h: 28 },
        agent: agentRow(100, 1074 + d),
        qr: { x: 793, y: 1074 + d, size: QR_SIZE, r: 12 },
      };
  }
}

/* ---------- Photo fitting (shared with the editor's drag / zoom) ---------- */

type FitBox = { cx: number; cy: number; w: number; h: number };

function clamp(v: number, lo: number, hi: number) {
  return hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
}

/** The zoom at which the whole photo shows inside the box (1 is the box filled). */
export function wholeZoom(img: Drawable, box: FitBox) {
  const { w: iw, h: ih } = drawableSize(img);
  return Math.min(box.w / iw, box.h / ih) / Math.max(box.w / iw, box.h / ih);
}

/** Cover-fit `img` into a w×h box centred at (cx, cy), then apply zoom/offset. Returns the draw rect. */
export function coverRect(img: Drawable, box: FitBox, t: PhotoTransform, minZoom = 1) {
  const { w: iw, h: ih } = drawableSize(img);
  const s = Math.max(box.w / iw, box.h / ih) * clamp(t.zoom, minZoom, 3);
  const w = iw * s;
  const h = ih * s;
  const maxX = (w - box.w) / 2;
  const maxY = (h - box.h) / 2;
  const ox = clamp(t.offsetX, -maxX, maxX);
  const oy = clamp(t.offsetY, -maxY, maxY);
  return { x: box.cx + ox - w / 2, y: box.cy + oy - h / 2, w, h, clamped: { zoom: clamp(t.zoom, minZoom, 3), offsetX: ox, offsetY: oy } };
}

/** Where the property photo is fitted: the clear part of the page, or paper-frame's rounded window. */
export function photoBoxFor(design: ListingDesign, format: ListingFormat): FitBox {
  const p = geometryFor(design, format).photo;
  return { cx: p.x + p.w / 2, cy: p.y + p.h / 2, w: p.w, h: p.h };
}

/** The headshot's circle, as a fit box. */
export function headshotBoxFor(design: ListingDesign, format: ListingFormat): FitBox {
  const { x, y, d } = geometryFor(design, format).agent.shot;
  return { cx: x + d / 2, cy: y + d / 2, w: d, h: d };
}

/* ---------- Text ---------- */

const font = (weight: number, size: number) => `${weight} ${size}px ${POST_FONT_STACK}`;

function lockText(ctx: CanvasRenderingContext2D) {
  const c = ctx as CanvasRenderingContext2D & { letterSpacing: string; fontKerning: string };
  ctx.direction = "ltr";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  c.letterSpacing = "0px";
  c.fontKerning = "normal";
}

/** Width of `text` in the current font with `tracking` px between letters (none after the last). */
function textWidth(ctx: CanvasRenderingContext2D, text: string, tracking: number) {
  return ctx.measureText(text).width + tracking * Math.max(0, [...text].length - 1);
}

/** Draw left-aligned with letter-spacing AND kerning: each letter goes where the kerned run puts it. */
function drawTracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  if (!tracking) return ctx.fillText(text, x, y);
  let prefix = "";
  let i = 0;
  for (const ch of text) {
    prefix += ch;
    ctx.fillText(ch, x + ctx.measureText(prefix).width - ctx.measureText(ch).width + tracking * i++, y);
  }
}

/** The size (≤ `size`, never below half of it) at which `measure` fits `maxWidth`. */
function fitSize(size: number, maxWidth: number, measure: (size: number) => number) {
  const w = measure(size);
  return w <= maxWidth ? size : Math.max(size * 0.5, size * (maxWidth / w));
}

const startX = (x: number, w: number, align: Align = "left") => (align === "right" ? x - w : align === "center" ? x - w / 2 : x);

/** One line of text, shrunk to fit. Returns its drawn width. */
function drawText(ctx: CanvasRenderingContext2D, text: string, t: TextSpec, color: string, maxWidth: number) {
  if (!text) return 0;
  const measure = (s: number) => {
    ctx.font = font(t.weight, s);
    return textWidth(ctx, text, (t.ls ?? 0) * s);
  };
  const size = fitSize(t.size, maxWidth, measure);
  const w = measure(size);
  ctx.fillStyle = color;
  drawTracked(ctx, text, startX(t.x, w, t.align), t.y, (t.ls ?? 0) * size);
  return w;
}

/** "AED 4,100,000" (or just "4,100,000") → the Dirham symbol and the figures; other wording is kept as typed. */
function priceRuns(raw: string): ("symbol" | { text: string })[] {
  const price = raw.trim();
  if (!price) return [];
  const m = price.match(/^(.*?)\s*\b(?:AED|Dhs?)\b\.?\s*(.*)$/i) ?? (/^\d/.test(price) ? ["", "", price] : null);
  if (!m) return [{ text: price }];
  // "12 Million AED" — the symbol always goes in front of the figures.
  const [before, after] = m[2] ? [m[1], m[2]] : ["", m[1]];
  return [...(before ? [{ text: `${before} ` }] : []), "symbol" as const, ...(after ? [{ text: after }] : [])];
}

let dirham: Path2D | null = null;

function drawPrice(ctx: CanvasRenderingContext2D, input: ListingInput, t: TextSpec, ink: Ink, maxWidth: number) {
  const runs = priceRuns(input.price);
  if (!runs.length) return;
  const suffix = PRICE_SUFFIX[input.variant];
  const suffixScale = 0.5;
  const ls = t.ls ?? 0;
  const runWidth = (r: (typeof runs)[number], s: number) => {
    if (r === "symbol") return (DIRHAM.width + DIRHAM.gap) * s;
    ctx.font = font(t.weight, s);
    return textWidth(ctx, r.text, ls * s);
  };
  const suffixWidth = (s: number) => {
    if (!suffix) return 0;
    ctx.font = font(400, s * suffixScale);
    return ctx.measureText(suffix).width;
  };
  const measure = (s: number) => runs.reduce((w, r) => w + runWidth(r, s), suffixWidth(s));
  const size = fitSize(t.size, maxWidth, measure);
  let x = startX(t.x, measure(size), t.align);
  for (const r of runs) {
    const w = runWidth(r, size);
    ctx.fillStyle = ink.main;
    if (r === "symbol") {
      dirham ??= new Path2D(DIRHAM_PATH);
      ctx.save();
      ctx.translate(x, t.y);
      ctx.scale(size / 1000, size / 1000);
      ctx.fill(dirham);
      ctx.restore();
    } else drawTracked(ctx, r.text, x, t.y, ls * size);
    x += w;
  }
  if (suffix) {
    ctx.font = font(400, size * suffixScale);
    ctx.fillStyle = ink.soft;
    ctx.fillText(suffix, x, t.y);
  }
}

function specItems(input: ListingInput) {
  return (
    [
      [input.bedrooms, "bed", "Bed"],
      [input.bathrooms, "bath", "Bath"],
      [input.sqft, "sq.ft.", "sq.ft."],
    ] as const
  )
    .map(([value, unit, label]) => ({ value: value.trim(), unit, label }))
    .filter((s) => s.value);
}

/** "2 bed | 3 bath | 1,463 sq.ft.". Returns its drawn width. */
function drawSpecRow(ctx: CanvasRenderingContext2D, items: string[], s: SpecRow, ink: Ink, maxWidth: number) {
  if (!items.length) return 0;
  const measure = (size: number) => {
    ctx.font = font(400, size);
    return items.reduce((w, t) => w + ctx.measureText(t).width, 0) + (items.length - 1) * ((s.gap * 2 * size) / s.size + 1);
  };
  const size = fitSize(s.size, maxWidth, measure);
  const total = measure(size);
  const k = size / s.size;
  let x = startX(s.x, total, s.align);
  items.forEach((t, i) => {
    if (i) {
      x += s.gap * k;
      ctx.fillStyle = ink.rule;
      ctx.fillRect(Math.round(x), s.y - s.up * k, 1, s.h * k);
      x += 1 + s.gap * k;
    }
    ctx.fillStyle = ink.soft;
    ctx.fillText(t, x, s.y);
    x += ctx.measureText(t).width;
  });
  return total;
}

function drawTiles(ctx: CanvasRenderingContext2D, items: ReturnType<typeof specItems>, t: NonNullable<Geometry["tiles"]>, dy: number, ink: Ink) {
  const w = (t.w - t.gap * (items.length - 1)) / items.length;
  items.forEach((item, i) => {
    const x = t.x + i * (w + t.gap);
    const y = t.y + dy;
    roundedRect(ctx, x + 0.5, y + 0.5, w - 1, t.h - 1, t.r - 0.5);
    ctx.fillStyle = "rgba(255,255,255,0.09)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();
    // Number and label side by side, centred together.
    ctx.font = font(400, 28);
    const valueW = textWidth(ctx, item.value, 0);
    ctx.font = font(400, 24);
    const left = x + (w - valueW - 10 - textWidth(ctx, item.label, 0)) / 2;
    drawText(ctx, item.value, { x: left, y: y + 40, size: 28, weight: 400 }, ink.main, w - 24);
    drawText(ctx, item.label, { x: left + valueW + 10, y: y + 40, size: 24, weight: 400 }, ink.soft, w - 24);
  });
}

/* ---------- Shapes and pictures ---------- */

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const BACKDROP_BLUR = 48;

/** The photo's edges that stop short of `area` melt into the backdrop over this many px. */
const MELT = 130;

/**
 * The photo in its window, over a blurred copy of itself that fills `area` (the page, or
 * paper-frame's window), so nothing is empty where the photo ends.
 */
function drawPhoto(ctx: CanvasRenderingContext2D, input: ListingInput, p: Box, area: Box, scale: number, meltFoot: boolean) {
  ctx.save();
  roundedRect(ctx, area.x, area.y, area.w, area.h, area.r);
  ctx.clip();
  if (input.photo) {
    const box = { cx: p.x + p.w / 2, cy: p.y + p.h / 2, w: p.w, h: p.h };
    const r = coverRect(input.photo, box, input.photoTransform, wholeZoom(input.photo, box));
    const back = coverRect(input.photo, { cx: area.x + area.w / 2, cy: area.y + area.h / 2, w: area.w, h: area.h }, { zoom: 1, offsetX: 0, offsetY: 0 });
    ctx.drawImage(input.photo, back.x, back.y, back.w, back.h);
    blurBehind(ctx, area, BACKDROP_BLUR, scale);
    ctx.fillStyle = `rgba(${NAVY_RGB},0.3)`;
    ctx.fillRect(area.x, area.y, area.w, area.h);

    const layer = document.createElement("canvas");
    layer.width = Math.round(p.w * scale);
    layer.height = Math.round(p.h * scale);
    const g = layer.getContext("2d");
    if (g) {
      g.scale(scale, scale);
      g.imageSmoothingQuality = "high";
      g.drawImage(input.photo, r.x - p.x, r.y - p.y, r.w, r.h);
      g.globalCompositeOperation = "destination-out";
      const melt = (x0: number, y0: number, x1: number, y1: number) => {
        const m = g.createLinearGradient(x0, y0, x1, y1);
        m.addColorStop(0, "rgba(0,0,0,1)");
        m.addColorStop(0.5, "rgba(0,0,0,0.5)");
        m.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = m;
        g.fillRect(0, 0, p.w, p.h);
      };
      const [left, top, right, foot] = [r.x - p.x, r.y - p.y, r.x + r.w - p.x, Math.min(p.h, r.y + r.h - p.y)];
      if (top > 1) melt(0, top, 0, top + MELT);
      if (foot < p.h - 1 || meltFoot) melt(0, foot, 0, foot - MELT);
      if (left > 1) melt(left, 0, left + MELT, 0);
      if (right < p.w - 1) melt(right, 0, right - MELT, 0);
      ctx.drawImage(layer, p.x, p.y, p.w, p.h);
    }
  } else if (input.showPlaceholders) {
    const g = ctx.createLinearGradient(0, area.y, 0, area.y + area.h);
    g.addColorStop(0, "#2F4960");
    g.addColorStop(1, NAVY);
    ctx.fillStyle = g;
    ctx.fillRect(area.x, area.y, area.w, area.h);
    drawText(ctx, "Property photo", { x: p.x + p.w / 2, y: p.y + p.h * 0.55, size: 28, weight: 300, align: "center" }, "rgba(255,255,255,0.35)", p.w);
  }
  ctx.restore();
}

function drawScrim(ctx: CanvasRenderingContext2D, stops: Stop[], width: number) {
  const y0 = stops[0][0];
  const y1 = stops[stops.length - 1][0];
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [y, a] of stops) g.addColorStop((y - y0) / (y1 - y0), `rgba(${NAVY_RGB},${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, width, y1 - y0);
}

const GLASS_BLUR = 28;

/** Frosted glass: a blurred copy of everything drawn so far, navy tint, a white sheen from the top, a hairline. */
function drawPanel(ctx: CanvasRenderingContext2D, p: NonNullable<Geometry["panel"]>, scale: number) {
  ctx.save();
  roundedRect(ctx, p.x, p.y, p.w, p.h, p.r);
  ctx.clip();
  blurBehind(ctx, p, GLASS_BLUR, scale);
  ctx.fillStyle = `rgba(${NAVY_RGB},${p.tint})`;
  ctx.fillRect(p.x, p.y, p.w, p.h);
  const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
  g.addColorStop(0, `rgba(255,255,255,${p.sheen})`);
  g.addColorStop(0.5, `rgba(255,255,255,${p.sheen * 0.3})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.restore();
  roundedRect(ctx, p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1, p.r - 0.5);
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

let wordmark: { word: Path2D; dot: Path2D } | null = null;

function drawWordmark(ctx: CanvasRenderingContext2D, at: { x: number; y: number }, color: string, dot: string) {
  wordmark ??= { word: new Path2D(WORDMARK_PATH), dot: new Path2D(WORDMARK_DOT_PATH) };
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.fillStyle = color;
  ctx.fill(wordmark.word);
  ctx.fillStyle = dot;
  ctx.fill(wordmark.dot);
  ctx.restore();
}

function drawHeadshot(ctx: CanvasRenderingContext2D, input: ListingInput, s: Agent["shot"], ink: Ink) {
  const box = { cx: s.x + s.d / 2, cy: s.y + s.d / 2, w: s.d, h: s.d };
  ctx.save();
  ctx.beginPath();
  ctx.arc(box.cx, box.cy, s.d / 2, 0, Math.PI * 2);
  ctx.clip();
  if (input.headshot) {
    const r = coverRect(input.headshot, box, input.headshotTransform);
    ctx.drawImage(input.headshot, r.x, r.y, r.w, r.h);
  } else if (input.showPlaceholders) {
    ctx.fillStyle = ink === ON_PHOTO ? "rgba(255,255,255,0.12)" : "rgba(26,41,66,0.1)";
    ctx.fillRect(s.x, s.y, s.d, s.d);
  }
  ctx.restore();
}

function drawQr(ctx: CanvasRenderingContext2D, input: ListingInput, q: Geometry["qr"]) {
  if (!input.qr && !input.showPlaceholders) return;
  roundedRect(ctx, q.x, q.y, q.size, q.size, q.r);
  ctx.fillStyle = input.qr ? "#FFFFFF" : "rgba(255,255,255,0.35)";
  ctx.fill();
  if (q.border) {
    roundedRect(ctx, q.x + 0.5, q.y + 0.5, q.size - 1, q.size - 1, q.r - 0.5);
    ctx.strokeStyle = q.border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (!input.qr) return;
  const { w: iw, h: ih } = drawableSize(input.qr);
  const inner = q.size - QR_PAD * 2;
  const s = Math.min(inner / iw, inner / ih);
  ctx.drawImage(input.qr, q.x + (q.size - iw * s) / 2, q.y + (q.size - ih * s) / 2, iw * s, ih * s);
}

/* ---------- The post ---------- */

export function renderListing(ctx: CanvasRenderingContext2D, input: ListingInput, scale = 1) {
  const { width, height } = canvasSize(input.format);
  const G = geometryFor(input.design, input.format);
  const { ink } = G;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  lockText(ctx);

  if (G.page) {
    ctx.fillStyle = G.page;
    ctx.fillRect(0, 0, width, height);
  }
  drawPhoto(ctx, input, G.photo, G.page ? G.photo : { x: 0, y: 0, w: width, h: height, r: 0 }, scale, !G.page && !G.sheet);
  for (const s of G.scrims) drawScrim(ctx, s, width);
  if (G.sheet) {
    // Runs past the canvas foot, so only its top corners are round.
    roundedRect(ctx, 0, G.sheet.y, width, height - G.sheet.y + G.sheet.r * 2, G.sheet.r);
    ctx.fillStyle = PAPER;
    ctx.fill();
  }

  const specs = specItems(input);
  // Glass without a single spec has no tiles: the card and its heading close up over the gap.
  const dy = G.tiles && !specs.length ? G.tiles.h + 20 : 0;
  if (G.panel) drawPanel(ctx, { ...G.panel, y: G.panel.y + dy, h: G.panel.h - dy }, scale);

  drawWordmark(ctx, G.wordmark, G.sheet ? "#FFFFFF" : ink.main, ink.dot);

  const type = input.propertyType.trim();
  const location = input.location.trim();
  const headline = ARTWORK_HEADLINES[input.variant];
  const down = (t: TextSpec): TextSpec => ({ ...t, y: t.y + dy });
  /** Widest a centred or free-standing line may run: the same margin both sides. */
  const full = width - 160;

  const headlineText = G.priceFirst && location ? `${headline} in ${location}` : headline;
  const headlineW = drawText(ctx, headlineText, down(G.headline), ink.main, full);
  // A right-aligned price shares its row with the headline.
  const priceMax = G.price.align === "right" ? G.price.x - (G.headline.x + headlineW) - 40 : G.line?.align === "right" ? 470 : full;
  drawPrice(ctx, input, down(G.price), ink, priceMax);

  const specTexts = specs.map((s) => `${s.value} ${s.unit}`);
  if (G.priceFirst && type) specTexts.unshift(type);
  const specsW = G.specs ? drawSpecRow(ctx, specTexts, G.specs, ink, G.specs.align === "right" ? 430 : full) : 0;
  if (G.tiles && specs.length) drawTiles(ctx, specs, G.tiles, 0, ink);

  if (G.line) {
    const line = [type, location && `in ${location}`].filter(Boolean).join(" ");
    if (G.line.align === "right") {
      // between: stacked over the specs, across from the price.
      drawText(ctx, line, down(G.line), ink.soft, 430);
    } else {
      const sharesRow = G.specs?.align === "right" && specsW > 0;
      const right = G.specs?.align === "right" ? G.specs.x : G.tiles ? G.tiles.x + G.tiles.w : 1000;
      drawText(ctx, line, down(G.line), ink.soft, right - G.line.x - (sharesRow ? specsW + 40 : 0));
    }
  }

  drawHeadshot(ctx, input, G.agent.shot, ink);
  const agentMax = G.qr.x - G.agent.x - 30;
  drawText(ctx, input.agentName.trim(), { x: G.agent.x, y: G.agent.name.y, size: G.agent.name.size, weight: 400 }, ink.main, agentMax);
  drawText(ctx, input.agentTitle.trim().toUpperCase(), { x: G.agent.x, y: G.agent.title.y, size: 18, weight: 500, ls: 0.12 }, ink.title, agentMax);
  drawQr(ctx, input, G.qr);

  ctx.restore();
}
