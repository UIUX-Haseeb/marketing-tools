/**
 * An HTML/CSS artwork → canvas, with html-to-image. Used by the tools whose artwork is HTML
 * (booklet, events, e-business card, secondary brochure).
 *
 * Safari draws a page before the pictures inside it are decoded, so a first download had blank
 * photos. `decoding="sync"` on every picture makes it decode them as it draws. Its fonts can come a
 * moment late too, so there the page is drawn until it stops changing.
 */
import { toCanvas, toSvg } from "html-to-image";

/** Safari, and every browser on an iPhone or iPad. */
const isWebKit = () => /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type DrawOptions = { w: number; h: number; pixelRatio: number; fontEmbedCSS: string; style?: Partial<CSSStyleDeclaration> };

export async function drawNode(node: HTMLElement, { w, h, pixelRatio, fontEmbedCSS, style }: DrawOptions): Promise<HTMLCanvasElement> {
  const options = { width: w, height: h, pixelRatio, fontEmbedCSS, cacheBust: false, ...(style && { style }) };
  if (!isWebKit()) return toCanvas(node, options);

  const url = await toSvg(node, options);
  const head = url.slice(0, url.indexOf(",") + 1);
  const svg = decodeURIComponent(url.slice(head.length)).replace(/<img\b[^>]*>/g, (tag) => tag.replace(/ decoding="[^"]*"/, "").replace("<img", '<img decoding="sync"'));
  const img = await imageOf(head + encodeURIComponent(svg));

  const canvas = document.createElement("canvas");
  canvas.width = w * pixelRatio;
  canvas.height = h * pixelRatio;
  const g = canvas.getContext("2d")!;
  const draw = () => {
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
    return small(canvas);
  };
  let before = draw();
  for (let i = 0, same = 0; same < 2 && i < 30; i++) {
    await wait(80);
    const now = draw();
    same = now.every((v, n) => Math.abs(v - before[n]) < 4) ? same + 1 : 0;
    before = now;
  }
  return canvas;
}

/** A small copy of the page, to compare two drawings. */
function small(canvas: HTMLCanvasElement) {
  const c = document.createElement("canvas");
  c.width = 240;
  c.height = Math.round((240 * canvas.height) / canvas.width);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(canvas, 0, 0, c.width, c.height);
  return g.getImageData(0, 0, c.width, c.height).data;
}

function imageOf(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The page couldn’t be drawn — try again."));
    img.src = src;
  });
}
