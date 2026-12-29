/**
 * Sharpens small pictures in the browser: Real-ESRGAN draws them 4× as large, then they are brought
 * down to the size the PDF needs. Nothing is sent anywhere; the 5 MB model is served by this app.
 * Results are kept until the page is closed, by address.
 */
const MODEL = "/tools/secondary-brochure/upscale/realesr-general-x4v3.onnx";

export type Sharp = { url: string; w: number; h: number; on: "gpu" | "cpu" };
type Reply = { id: number; done?: number; of?: number; blob?: Blob; w?: number; h?: number; on?: Sharp["on"]; error?: string };
type Job = { resolve: (s: Sharp) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let last = 0;
const jobs = new Map<number, Job>();
const kept = new Map<string, Promise<Sharp>>();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./sharpen.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e: MessageEvent<Reply>) => {
    const { id, blob, w, h, on, error } = e.data;
    const job = jobs.get(id);
    if (!job || (!blob && !error)) return;
    jobs.delete(id);
    if (blob) job.resolve({ url: URL.createObjectURL(blob), w: w!, h: h!, on: on! });
    else job.reject(new Error(error));
  };
  worker.onerror = (e) => {
    jobs.forEach((j) => j.reject(new Error(e.message || "Sharpening stopped.")));
    jobs.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

/** The picture at `src`, enlarged; `width` is its real width, when the file was only stretched. Asked again, it comes back at once; a failure can be tried again. */
export function sharpen(src: string, width: number): Promise<Sharp> {
  const had = kept.get(src);
  if (had) return had;
  const made = new Promise<Sharp>((resolve, reject) => {
    const id = ++last;
    jobs.set(id, { resolve, reject });
    getWorker().postMessage({ id, width, src: new URL(src, location.href).href, model: new URL(MODEL, location.href).href });
  });
  kept.set(src, made);
  made.catch(() => kept.delete(src));
  return made;
}
