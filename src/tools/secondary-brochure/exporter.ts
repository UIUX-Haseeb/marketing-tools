/**
 * Download (copied from the Project Booklet, without the ZIP): each page is drawn from its HTML
 * into a canvas with html-to-image, then all pages go into one PDF.
 *
 * Pictures must be same-origin to be drawn: the listings' pictures are files in public/
 * (real/index.ts), and uploads are blob: URLs.
 */
import { getFontEmbedCSS, toCanvas, toSvg } from "html-to-image";

export type Frame = { node: HTMLElement; w: number; h: number; name: string };

function blobOf(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The page couldn’t be turned into an image."))), type, quality),
  );
}

/** Waits until every picture inside `root` has loaded (or failed), so nothing is drawn blank. */
export async function picturesReady(root: HTMLElement) {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) =>
      img.complete && img.naturalWidth
        ? img.decode().catch(() => undefined)
        : new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          }),
    ),
  );
  await document.fonts?.ready;
}

/** Safari, and every browser on an iPhone or iPad. */
const isWebKit = () => /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function imageOf(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The page couldn’t be drawn."));
    img.src = src;
  });
}

/** A small copy of one part of a canvas, to compare. */
function sample(canvas: HTMLCanvasElement, r: { x: number; y: number; w: number; h: number }) {
  const c = document.createElement("canvas");
  c.width = c.height = 24;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, 24, 24);
  return g.getImageData(0, 0, 24, 24).data;
}

/**
 * Safari says a page is ready before the pictures inside it are, so the first drawing has empty
 * boxes. Here the page is also drawn without its pictures; it is redrawn until every picture's
 * place looks different from that. If one never shows, it throws: no brochure with blank photos.
 */
async function drawInSafari({ node, w, h }: Frame, k: number, fontEmbedCSS: string) {
  const url = await toSvg(node, { width: w, height: h, fontEmbedCSS, cacheBust: false });
  const head = url.slice(0, url.indexOf(",") + 1);
  const bare = decodeURIComponent(url.slice(head.length))
    .replace(/src="data:image\/[^"]*"/g, 'src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="')
    .replace(/url\((&quot;|")data:image\/.*?\1\)/g, "none");
  const box = node.getBoundingClientRect();
  const z = (w * k) / box.width;
  const places = [node, ...Array.from(node.querySelectorAll<HTMLElement>("*"))]
    .filter((el) => (el instanceof HTMLImageElement ? el.naturalWidth > 0 : getComputedStyle(el).backgroundImage.includes("url(")))
    .map((el) => {
      // only what is on the page: a picture can be larger than its frame
      const r = el.getBoundingClientRect();
      const x = Math.max(r.left, box.left);
      const y = Math.max(r.top, box.top);
      return { x: (x - box.left) * z, y: (y - box.top) * z, w: (Math.min(r.right, box.right) - x) * z, h: (Math.min(r.bottom, box.bottom) - y) * z };
    })
    .filter((r) => r.w > 1 && r.h > 1);

  const canvas = document.createElement("canvas");
  canvas.width = w * k;
  canvas.height = h * k;
  const g = canvas.getContext("2d")!;
  const draw = (img: HTMLImageElement) => {
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
  };
  draw(await imageOf(head + encodeURIComponent(bare)));
  let left = places.map((r) => ({ r, empty: sample(canvas, r) }));
  const img = await imageOf(url);
  for (let i = 0; i < 40; i++) {
    draw(img);
    left = left.filter(({ r, empty }) => !sample(canvas, r).some((v, n) => Math.abs(v - empty[n]) > 3));
    if (!left.length) return canvas;
    await wait(i < 10 ? 100 : 250);
  }
  throw new Error("A picture didn’t appear on the page.");
}

/** One drawn page: its JPEG and size in pixels. */
export type PageImage = { jpeg: Uint8Array; w: number; h: number };

/** Draws each frame to a JPEG; `onPage` reports progress (1-based). Only the JPEGs are kept — a
 *  2× A4 canvas is 35 MB, and a brochure can run to a hundred pages. */
export async function drawFrames(frames: Frame[], pixelRatio: number, onPage?: (i: number, n: number) => void, quality = 0.88) {
  if (!frames.length) return [];
  const fontEmbedCSS = await getFontEmbedCSS(frames[0].node);
  const out: PageImage[] = [];
  for (let i = 0; i < frames.length; i++) {
    onPage?.(i + 1, frames.length);
    const f = frames[i];
    const canvas = isWebKit() ? await drawInSafari(f, pixelRatio, fontEmbedCSS) : await toCanvas(f.node, { width: f.w, height: f.h, pixelRatio, fontEmbedCSS, cacheBust: false });
    out.push({ jpeg: new Uint8Array(await (await blobOf(canvas, "image/jpeg", quality)).arrayBuffer()), w: canvas.width, h: canvas.height });
    canvas.width = canvas.height = 0;
  }
  return out;
}

/**
 * A PDF with one full-page JPEG per page — the smallest valid file: catalog, page tree, and
 * per page a page object, a one-line content stream and a DCT image. Page size is in points
 * (1/72 in): A4 is 595.28 × 841.89 pt.
 */
export function pdfOf(images: PageImage[], pageW: number, pageH: number): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const push = (part: Uint8Array | string) => {
    const bytes = typeof part === "string" ? enc.encode(part) : part;
    chunks.push(bytes);
    pos += bytes.length;
  };

  push("%PDF-1.4\n");
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // binary marker line
  const n = images.length;
  const kids = images.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  offsets[1] = pos;
  push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  offsets[2] = pos;
  push(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${n} >>\nendobj\n`);

  for (let i = 0; i < n; i++) {
    const { jpeg, w, h } = images[i];
    const page = 3 + i * 3;
    const content = page + 1;
    const image = page + 2;
    offsets[page] = pos;
    push(`${page} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im${i} ${image} 0 R >> >> /Contents ${content} 0 R >>\nendobj\n`);
    const draw = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im${i} Do Q`;
    offsets[content] = pos;
    push(`${content} 0 obj\n<< /Length ${draw.length} >>\nstream\n${draw}\nendstream\nendobj\n`);
    offsets[image] = pos;
    push(`${image} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
    push(jpeg);
    push("\nendstream\nendobj\n");
  }

  const count = 3 + n * 3;
  const xref = pos;
  let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let k = 1; k < count; k++) table += `${String(offsets[k]).padStart(10, "0")} 00000 n \n`;
  push(table);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slug = (s: string) =>
  s
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export function formatBytes(n: number) {
  return n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}
