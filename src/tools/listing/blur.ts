/**
 * Gaussian blur of part of a canvas, done on the pixels. `ctx.filter` would be one line, but Safari
 * does not support it (the glass cards came out sharp there), so every browser takes this path.
 */

type Rect = { x: number; y: number; w: number; h: number };

/** Canvas units per working pixel: a blur this soft loses nothing at a sixth of the size. */
const STEP = 6;

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
  }
  return { c, ctx };
}

/** One running-average pass over `count` lines of `length` pixels; the edge pixels repeat outwards. */
function boxPass(src: Uint8ClampedArray, dst: Uint8ClampedArray, count: number, length: number, lineStride: number, stride: number, r: number) {
  const size = r * 2 + 1;
  const last = length - 1;
  const step = stride * 4;
  for (let line = 0; line < count; line++) {
    // The three colour channels; alpha stays as it was (the artwork is opaque).
    for (let ch = 0; ch < 3; ch++) {
      const base = line * lineStride * 4 + ch;
      let sum = src[base] * (r + 1);
      for (let i = 1; i <= r; i++) sum += src[base + (i < last ? i : last) * step];
      for (let i = 0; i <= last; i++) {
        dst[base + i * step] = sum / size;
        const next = i + r + 1;
        const prev = i - r;
        sum += src[base + (next < last ? next : last) * step] - src[base + (prev > 0 ? prev : 0) * step];
      }
    }
  }
}

/** Redraw `area` of the canvas blurred by `sigma` (canvas units); the caller sets the clip. `scale` is device px per unit. */
export function blurBehind(ctx: CanvasRenderingContext2D, area: Rect, sigma: number, scale: number) {
  // Read past the area's edges, so what is just outside bleeds in as it does through real glass.
  const pad = sigma * 3;
  const x = Math.max(0, area.x - pad);
  const y = Math.max(0, area.y - pad);
  const w = Math.min(ctx.canvas.width / scale, area.x + area.w + pad) - x;
  const h = Math.min(ctx.canvas.height / scale, area.y + area.h + pad) - y;

  // Shrink by halves: one big jump skips pixels and shimmers.
  let from: HTMLCanvasElement = ctx.canvas;
  let sx = x * scale;
  let sy = y * scale;
  let sw = w * scale;
  let sh = h * scale;
  const tw = Math.max(1, Math.round(w / STEP));
  const th = Math.max(1, Math.round(h / STEP));
  let small: ReturnType<typeof makeCanvas>;
  do {
    small = makeCanvas(Math.max(tw, sw / 2), Math.max(th, sh / 2));
    if (!small.ctx) return;
    small.ctx.drawImage(from, sx, sy, sw, sh, 0, 0, small.c.width, small.c.height);
    from = small.c;
    sx = sy = 0;
    sw = small.c.width;
    sh = small.c.height;
  } while (sw > tw || sh > th);
  if (!small.ctx) return;

  // Three box passes are a close match for a Gaussian.
  const image = small.ctx.getImageData(0, 0, sw, sh);
  const spare = new Uint8ClampedArray(image.data.length);
  const r = Math.max(1, Math.round((Math.sqrt(4 * (sigma / STEP) ** 2 + 1) - 1) / 2));
  for (let pass = 0; pass < 3; pass++) {
    boxPass(image.data, spare, sh, sw, sw, 1, r);
    boxPass(spare, image.data, sw, sh, 1, sw, r);
  }
  small.ctx.putImageData(image, 0, 0);
  ctx.drawImage(small.c, 0, 0, sw, sh, x, y, w, h);
}
