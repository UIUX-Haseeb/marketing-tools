# Tools — handover guide

Every tool is a self-contained folder here. To move a tool into another codebase, copy:

1. its folder from `src/tools/<tool>/`
2. the shared folder `src/tools/_shared/` (needed by every post tool — copy it once)
3. its assets from `public/tools/<tool>/` and the shared fonts `public/tools/_shared/`

Then satisfy the small **host contract** below and mount the tool's `index.tsx` (or the named entry) on a route.

| Folder | What it is | Entry | Assets |
| --- | --- | --- | --- |
| `_shared/` | Canvas post engine: locked brand font loader, renderer, PNG/JPEG export with byte budget, ZIP writer, editor + UI pieces, in-browser background removal, the preloaded DLD permit QR (`permit-qr.ts`) | — | `public/tools/_shared/fonts/`, `public/tools/_shared/bg-removal/`, `public/tools/_shared/permit-qr.png` |
| `birthday/` | Birthday post (Portrait or Landscape) — month view over the employee list + manual form | `index.tsx` | `public/tools/birthday/` |
| `baby/` | New Baby post (Boy / Girl) | `index.tsx` | `public/tools/baby/` |
| `onboarding/` | Welcome Aboard post for new joiners | `index.tsx` | `public/tools/onboarding/` |
| `promotion/` | Promotion congratulations post (Standard/Executive design, name, new designation, cutout photo) | `index.tsx` | `public/tools/promotion/` |
| `anniversary/` | Work Anniversary post — years drive a glossy brass Google Sans Flex numeral, the header and the message; cutout photo | `index.tsx` | `public/tools/anniversary/` |
| `sales-achievement/` | Agent sales-achievement post — own background photo, cutout agent, glass stats card (total, or primary & secondary) | `index.tsx` | none (both photos are uploaded) |
| `marriage/` | Marriage / engagement congratulations (name, designation, he/she + occasion wording) | `index.tsx` | `public/tools/marriage/` |
| `condolence/` | Condolence post with read-before-download gate | `index.tsx` | `public/tools/condolence/` |
| `listing/` | Just Sold + Just Listed + Just Rented + For Sale (seven designs × 4:5 post / 9:16 story, shared by all four) | `just-sold.tsx`, `just-listed.tsx`, `just-rented.tsx`, `for-sale.tsx` | none of its own; Just Listed also uses `secondary-brochure/` (demo listings, clean photos, sharpening), Just Sold `project-booklet/` (projects) |
| `project-booklet/` | Off-plan project → 4:5 PDF brochure, feed/story post or carousel (two designs each). Needs only `_shared/permit-qr.ts` (+ `public/tools/_shared/permit-qr.png`) from `_shared/` — its upload helpers and ZIP writer are its own copies. Also copy the `/sheet` route (`src/app/sheet/`) and `scripts/snapshot-projects.mjs` if you want the template sheet and the project refresh | `index.tsx` | `public/tools/project-booklet/` (closing photo + each saved project's pictures) |
| `events/` | Events stage page + Add / Edit event; banner, grid thumbnail and 9:16 flyer drawn from the event's fields (three designs). `events/flyers.tsx` is a second tool, **Event Flyers** (agents pick an event, 9:16 story or 4:5 post, with their own contact card). Does **not** need `_shared/`. Also copy the `/sheet/events` route (`src/app/sheet/events/`) for the template sheet | `index.tsx` | `public/tools/events/` (demo photos, developer logos, wordmarks, sheet fonts) |
| `agent-kit/` | Agent Download Kit: documents (Company Profile + Investment Guide on Google Drive), LinkedIn / Facebook banners and the Provident logo set (edit `kit.ts`) + Business card (the designer's Business Card Studio in an iframe, prefilled per person; rebuild with `business-card/build.py`). Needs `_shared/card-record.ts` + `_shared/person-picker.tsx` | `index.tsx` | `public/tools/agent-kit/` (mockups, banners, `logos/`, `business-card/index.html`) |
| `e-business-card/` | E-business Card (HR): a colleague's 1080 × 1920 "Scan me" PNG whose QR opens their public contact page `/card/<id>` with Save to phone (vCard with photo). Needs `_shared/card-record.ts`, `_shared/person-picker.tsx`, `PhotoDropzone`, `toDrawable`; also copy the `/card/[id]` route | `index.tsx` | `public/tools/e-business-card/` (skyline cover, wordmark, mark) |
| `secondary-brochure/` | The portal's Listing Brochure page + Company Listings: an A4 PDF from one listing (4 / 6 / 10 pages by price) or several (one page per property and a last page with the agent). Does **not** need `_shared/`. Also copy the `/sheet/secondary` route for the template sheet | `index.tsx` | `public/tools/secondary-brochure/` (listing pictures, bridge photo, sheet fonts) |
| `qr-code-directory/` | QR Code Directory: the PVH guest QR table tent studio (A4 JPEG / PNG / PDF at 300 DPI) in an iframe. Does **not** need `_shared/` | `index.tsx` | `public/tools/qr-code-directory/studio/` (the whole studio) |
| `photo-prompt/` | Photo Placement Prompt: fills in and copies the approved Claude prompt for framing a design around a photo's focal point (wording in `prompt.ts`). Does **not** need `_shared/` | `index.tsx` | none |
| `design-request/` | Graphic Design Request: requests board in the portal's Support Tickets look + a six-step request dialog (Appendix B request types, lead times, placeholder checks, conditional approvals, the T&Cs verbatim), status workflow with simulated emails and the 3-flag pause. Does **not** need `_shared/` | `index.tsx` | none |

## Host contract (what the tools import from the app)

| Import | Purpose | In this repo | In the CRM |
| --- | --- | --- | --- |
| `@/components/ui/*` | Button, Input, Label, Select, Textarea | `src/components/ui/` | Map to your UI kit, or copy the folder (plain Tailwind, no deps beyond `class-variance-authority`, `clsx`, `tailwind-merge`, `@radix-ui/react-slot`) |
| `@/lib/utils` → `cn()` | class merging | `src/lib/utils.ts` | copy (3 lines) |
| `@/lib/demo/employees` → `EMPLOYEES`, `listEmployees()` | employee list (name, designation, DOB, photo) | demo data | **your CRM** — keep the `Employee` type from `src/lib/demo/types.ts` |
| `@/lib/store` → `logGeneratedPost` | post log | localStorage | **your API** — same signature |
| `lucide-react` | icons | npm | npm |
| `html-to-image` | draws the booklet's HTML pages and the event artwork to canvas for download (`_shared/draw-node.ts`, which also works around Safari leaving photos blank; used by `project-booklet/`, `events/`, `e-business-card/`, `secondary-brochure/`) | npm | npm |
| `node-html-parser` | parses project pages in `project-booklet/scrape.ts` — used by `npm run snapshot` only, never in the browser | npm | npm (or drop it with the snapshot script) |

Fonts: `_shared/font.ts` registers Google Sans Flex (300, 400-subset, 500) under a private family name via the FontFace API and refuses to export if a substitute font is detected. Keep the three woff2 files reachable at `/tools/_shared/fonts/` (or change `POST_FONT_URL` / `EXTRA_FACES`).

Styling: Tailwind v4 with the tokens in `src/app/globals.css` (see STYLEGUIDE.md). Tools use semantic classes (`bg-card`, `text-muted-foreground`, `text-brand`…), so bring those token definitions or map them to yours.

## Background removal (`_shared/remove-bg.ts`)

Used by `onboarding/`, `promotion/`, `anniversary/` and `sales-achievement/`. Runs `@imgly/background-removal` in a Web Worker (`remove-bg.worker.ts`) against a **self-hosted** model bundle in `public/tools/_shared/bg-removal/` (ISNet fp16 ≈ 84 MB + ONNX runtime wasm ≈ 12 MB, split into 4 MB content-addressed chunks + `resources.json`). Nothing is sent to any server; the first run on a device downloads the bundle (cached with `immutable` headers after that, see `next.config.ts`), later runs take a few seconds.

- npm: `@imgly/background-removal` + peer `onnxruntime-web@1.21.0` (versions must match — the wasm in the bundle comes from that exact onnxruntime-web).
- Rebuild the bundle: `node scripts/build-bg-removal-assets.mjs <model file(s)>` (models from the imgly repo `bundle/models/` or the `@imgly/background-removal-data` package). `BG_REMOVAL_MODEL` in `remove-bg.ts` picks which one runs; the quint8 model (42 MB) is much worse on busy backgrounds and the full `isnet` (176 MB) is too big for a worker, so fp16 is the one shipped.
- Speed: the page sends `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: credentialless` so the wasm can use several threads. Without those headers it still works, single-threaded and slower. If the CRM can't set them, drop them and accept the slower run.
- **Licence:** `@imgly/background-removal` is AGPL-3.0. Fine for an internal tool; if the CRM is ever distributed or offered to third parties, check with IMG.LY (they sell a commercial licence) or swap in an Apache-licensed segmenter (e.g. MediaPipe selfie segmentation) behind the same `removeBackground(file, onProgress)` signature.
- Edge clean-up: the worker post-processes the mask (`refineEdges`): a 1 px erosion (scaled with image size) plus an alpha contrast curve removes the light fringe the model leaves around the subject. Tune `LO`/`HI`/radius there if cutouts look too hard or too soft.
- Loading overlay: `_shared/bg-removal-overlay.tsx` plays the transparent running robot — `/mascot/robot-running.webm` (VP9 with alpha) or `/mascot/robot-running.webp` (animated, alpha) on Safari.

No server code, no environment variables, no database — everything runs in the browser.
