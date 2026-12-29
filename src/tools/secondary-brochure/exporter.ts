/**
 * Download (copied from the Project Booklet, without the ZIP): each page is drawn from its HTML
 * into a canvas with html-to-image, then all pages go into one PDF.
 *
 * Pictures must be same-origin to be drawn: the listings' pictures are files in public/
 * (real/index.ts), and uploads are blob: URLs.
 */
import { getFontEmbedCSS } from "html-to-image";
import { drawNode } from "@/tools/_shared/draw-node";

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
    const canvas = await drawNode(f.node, { w: f.w, h: f.h, pixelRatio, fontEmbedCSS });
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
