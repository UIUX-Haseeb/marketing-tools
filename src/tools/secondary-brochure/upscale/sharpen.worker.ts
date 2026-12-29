/**
 * Enlarges one picture with Real-ESRGAN (realesr-general-x4v3, BSD-3-Clause), off the main thread.
 * On the graphics card where the browser allows it (WebGPU), else on the processor.
 *
 * In:  { id, src, width, model }     Out: { id, done, of } while it works, then { id, blob, w, h, on } or { id, error }
 */
import * as ort from "onnxruntime-web/webgpu";

/** Pieces of the picture, with a border that is thrown away so the joins don't show. */
const TILE = 256;
const EDGE = 24;
const UP = 4;
/** What a full-width picture needs in the PDF (1240 px pages drawn at 2×). */
const WIDE = 2480;

type Engine = { session: ort.InferenceSession; on: "gpu" | "cpu" };
let engine: Promise<Engine> | null = null;

async function start(model: string): Promise<Engine> {
  const data = new Uint8Array(await (await fetch(model)).arrayBuffer());
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (gpu && (await gpu.requestAdapter().catch(() => null))) {
    try {
      return { session: await ort.InferenceSession.create(data, { executionProviders: ["webgpu"] }), on: "gpu" };
    } catch {
      /* the processor will do */
    }
  }
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(8, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)) : 1;
  return { session: await ort.InferenceSession.create(data, { executionProviders: ["wasm"] }), on: "cpu" };
}

async function sharpen(id: number, src: string, width: number, model: string) {
  engine ??= start(model);
  const { session, on } = await engine.catch((e) => {
    engine = null;
    throw e;
  });
  const bmp = await createImageBitmap(await (await fetch(src)).blob());
  const w = Math.min(width, bmp.width);
  const h = Math.round((bmp.height * w) / bmp.width);
  const from = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
  from.imageSmoothingQuality = "high";
  from.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const px = from.getImageData(0, 0, w, h).data;

  const big = new OffscreenCanvas(w * UP, h * UP);
  const to = big.getContext("2d")!;
  const size = TILE + 2 * EDGE;
  const cols = Math.ceil(w / TILE);
  const rows = Math.ceil(h / TILE);
  for (let k = 0; k < cols * rows; k++) {
    const x0 = (k % cols) * TILE;
    const y0 = Math.floor(k / cols) * TILE;
    // Always the same size, so the graphics card prepares once; past the picture its edge is repeated.
    const input = new Float32Array(3 * size * size);
    for (let y = 0; y < size; y++) {
      const sy = Math.min(h - 1, Math.max(0, y0 - EDGE + y));
      for (let x = 0; x < size; x++) {
        const at = (sy * w + Math.min(w - 1, Math.max(0, x0 - EDGE + x))) * 4;
        for (let c = 0; c < 3; c++) input[(c * size + y) * size + x] = px[at + c] / 255;
      }
    }
    const out = await session.run({ image: new ort.Tensor("float32", input, [1, 3, size, size]) });
    const v = out.large.data as Float32Array;
    const n = TILE * UP;
    const full = size * UP;
    const piece = new ImageData(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const at = (y + EDGE * UP) * full + x + EDGE * UP;
        const o = (y * n + x) * 4;
        for (let c = 0; c < 3; c++) piece.data[o + c] = v[c * full * full + at] * 255 + 0.5;
        piece.data[o + 3] = 255;
      }
    out.large.dispose();
    to.putImageData(piece, x0 * UP, y0 * UP);
    self.postMessage({ id, done: k + 1, of: cols * rows });
  }

  const fw = Math.min(WIDE, w * UP);
  const fh = Math.round((h * fw) / w);
  const final = new OffscreenCanvas(fw, fh);
  const f = final.getContext("2d")!;
  f.imageSmoothingQuality = "high";
  f.drawImage(big, 0, 0, fw, fh);
  self.postMessage({ id, blob: await final.convertToBlob({ type: "image/jpeg", quality: 0.92 }), w: fw, h: fh, on });
}

/** One at a time. */
let line = Promise.resolve();
self.onmessage = (e: MessageEvent<{ id: number; src: string; width: number; model: string }>) => {
  const { id, src, width, model } = e.data;
  line = line.then(() => sharpen(id, src, width, model)).catch((err) => self.postMessage({ id, error: (err as Error)?.message ?? "failed" }));
};
