/**
 * Where a photo's subject is, so the crop keeps it: on a small copy, detail (edges) and colour count
 * as subject, bare walls, ceilings and sky don't. A guess with a lean to the middle, not object
 * recognition; the photo can still be dragged.
 */
import { IDENTITY_TRANSFORM, drawableSize, type Drawable, type PhotoTransform } from "@/tools/_shared/render";

const N = 96;
type Profile = { x: number[]; y: number[] };
const seen = new WeakMap<object, Profile | null>();

/** How much there is to see in each column and row of the photo. */
function profileOf(img: Drawable): Profile | null {
  const had = seen.get(img as object);
  if (had !== undefined) return had;
  const { w: iw, h: ih } = drawableSize(img);
  const w = Math.max(8, Math.round((N * iw) / Math.max(iw, ih)));
  const h = Math.max(8, Math.round((N * ih) / Math.max(iw, ih)));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  let made: Profile | null = null;
  if (g) {
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const lum = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      return 0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2];
    };
    made = { x: new Array<number>(w).fill(0), y: new Array<number>(h).fill(0) };
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        const edge = Math.abs(lum(x + 1, y) - lum(x - 1, y)) + Math.abs(lum(x, y + 1) - lum(x, y - 1));
        const colour = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
        // Square root: one busy corner shouldn't outweigh the whole room.
        const v = Math.sqrt(edge + colour * 0.35);
        made.x[x] += v;
        made.y[y] += v;
      }
  }
  seen.set(img as object, made);
  return made;
}

/** Centre (0–1) of the stretch `part` long that holds the most, leaning to the middle. */
function bestCentre(profile: number[], part: number) {
  const n = profile.length;
  const len = Math.max(1, Math.round(n * part));
  if (len >= n) return 0.5;
  let sum = profile.slice(0, len).reduce((a, b) => a + b, 0);
  let best = -1;
  let at = 0.5;
  for (let s = 0; s + len <= n; s++) {
    if (s) sum += profile[s + len - 1] - profile[s - 1];
    const off = Math.abs((s * 2) / (n - len) - 1);
    const score = sum * (1 - 0.12 * off * off);
    if (score > best) {
      best = score;
      at = (s + len / 2) / n;
    }
  }
  return at;
}

/** The photo filling `box`, moved so its subject is in view. */
export function focalTransform(img: Drawable, box: { w: number; h: number }): PhotoTransform {
  const profile = profileOf(img);
  if (!profile) return IDENTITY_TRANSFORM;
  const { w: iw, h: ih } = drawableSize(img);
  const s = Math.max(box.w / iw, box.h / ih);
  const w = iw * s;
  const h = ih * s;
  return { zoom: 1, offsetX: (0.5 - bestCentre(profile.x, box.w / w)) * w, offsetY: (0.5 - bestCentre(profile.y, box.h / h)) * h };
}
