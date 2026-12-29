# secondary-brochure — Secondary Brochure

A PDF brochure for one or several company listings, made from the listings' own fields and laid out like the portal's **Listing Brochure** page (portal.prov.ae › Marketing › Tools › Listing Brochure). Two layouts: **Multi-page**, for **one property**, whose template follows its price, and **One page**, a single A4 — or, for several properties, one page each and a last page with the agent.

- **Listing Brochure** (the page you land on) — settings on the left, live pages on the right, one per row (the settings and Download PDF stay in view on scroll), as on the portal: design; *Add a listing* (search by reference or title, up to 30 in One page; in Multi-page a new pick replaces the listing), the properties with their order, pictures and permit QR; the agent — *Me / Listing's agent / Colleague*, name editable to shorten it, job title fixed, headshot size; **Download PDF** (pages drawn at 2×). The agent comes from the demo employee list ("Me" is the first one; mobile, email and BRN are placeholders until the CRM provides them). Downloads are logged with `logGeneratedPost` — `tool` `secondary-brochure`, `templateId` `secondary-brochure-tier-1|2|3`, `-dark` or `-light`.
- **Company Listings** — laid out like the portal's: stat cards that filter, search, List / Cards, and the **Listing details** pop-out. Tick listings and press **Brochure (n)**, or use the pop-out's *Brochure* button: they open in Listing Brochure — several always as One page, leaving out Tier 3 listings with a message.

## Multi-page: the price picks the template

`tierOf(l)` in `types.ts` (brackets in `TIERS`). It is automatic: the page has no tier choice and doesn't name the tier.

The price also sets which designs a listing can have (`layoutsOf`, the usual one first): **Tier 1** opens as One page, Multi-page optional; **Tier 2** opens as Multi-page, One page optional; **Tier 3** is Multi-page only, so it can't join other properties. Multi-page is off while several properties are in.

| Tier | Price | Pages | From the approved PDF |
| --- | --- | --- | --- |
| 1 | below AED 8M | 4: cover · about + details · gallery · closing | Fairway Residence |
| 2 | AED 8M and above | 6: cover · about · features · community · details · closing | Burj Binghatti Jacob & Co |
| 3 | AED 25M and above | 10: cover · introduction · two photos · photo + text · two photos · two photos · two photos · photo + text · details · closing (9 with fewer than 12 pictures: the last pair is left out so none repeats). The PDF's full-page photos became pairs on request | Casa Canal |

The brief gave Tier 1 as *below 6M* and Tier 2 as *above 8M*; **6–8M stays in Tier 1**. **Rentals are Tier 1**: a year's rent doesn't say what the property is worth.

**Several properties** — not offered in the tool, but `buildBrochure` still supports it (`/sheet/secondary?layout=multi&together=1`): each one's own pages (tiers can mix), then a single closing page. A lone property's permit QR sits next to the agent; with several, each QR is on the closing page with its reference under it.

**The words** (`story` in `tiers.tsx`) come from the listing's description, split by `real/index.ts` into intro paragraphs, features, highlights and a location part, and shared out so nothing prints twice. Text is cut only at the end of a sentence (`clipParas`). When something is missing:

- no community list → the Tier 2 community page shows the amenities instead, and the details page leaves them out;
- few features → topped up from the fields (`featureLines`);
- a short Tier 1 description → its features go underneath;
- a Tier 3 description that runs out → that page is two photos.

**Pictures** fill the places in the portal's order (`SLOT_NAMES`); whole-page pictures (covers) are cropped to the right, which leaves the portal's watermark out of the frame, and the others keep it whole.

## Watermarks (trial)

*Photos* in the settings: **No logo** (the default) or **As on portal**. The clean pictures are made beforehand by `watermark/remove.py`, not in the browser, and only for the 20 demo listings:

1. It starts from the portal's original (`….jpg`), not the watermarked copy (`…-wm.jpg`).
2. No logo in the original → used as is.
3. A logo in it (the bold *Provident.*, the older thin *provident.*, or two at once) → the stamp's white and shadow are worked out backwards, the letter edges are refilled from around them and lightly softened. Dark pictures also get a soft fade at the bottom; bright ones don't.
4. A trace still shows → the picture's number is in `trace` (`real/clean-photos.json`), it says *Trace* in the picker and a note asks for another picture. 61 of 240: mostly where the original has two logos.

**For the portal**: run it on the server when a photo is uploaded, keep the result next to the original, and give it to staff only. Still to do there: `recipe()` lists which logo each demo listing has (detection works — a logo scores 0.7–0.94, none under 0.22 — but isn't wired in), and traces were marked by eye. The simplest fix is upstream: upload photos without a logo, and let the portal add its own.

Clean pictures: `public/tools/secondary-brochure/clean/<reference>/`.

## Small photos: sharpening

Pictures under 1200 px wide (`SMALL`) look blurry in the PDF, where a full-width one needs 2480 px. They say *Small* in the picker, and *Photos › Small photos* offers **Original** (the default) or **Sharpened**, for the pictures in use. Download PDF waits until they are done.

- **How**: `upscale/` runs Real-ESRGAN (`realesr-general-x4v3`, BSD-3-Clause, licence next to the model) in a Web Worker with ONNX Runtime: 4× as large, then down to 2480 px at most. Pictures never leave the computer and nothing is charged. The first use loads the model (5 MB) and the runtime (24 MB).
- **Time** per 800 px picture on an M-series Mac: about 4 s on the graphics card (WebGPU), about 19 s on the processor where the browser has no WebGPU. Results are kept until the page is closed.
- **Limits**: it estimates fine detail and can't restore it. Clean 800 px pictures gain a lot; ones already over-sharpened, little. Small text and faces can come out wrong. A larger original is always better.
- `photoWidths` holds each picture's width as uploaded, since the portal copies here were stretched to 1800 px.
- **For the portal**: the folder works as it is (it needs `onnxruntime-web`, and cross-origin isolation to use several processor cores). Better: run the same model on the server at upload, after the logo is removed, and keep the result.

*Add photo* in the picker puts a picture from the computer in the chosen place, for this brochure only.

## One page

Fixed 1240 × 1754 (A4 at 150 dpi; drawn at 2×, so the PDF is 300 dpi), matched to the approved Illustrator template *1-page brand template, dark* (28 Dec 2026). For one property everything is on the one page. Top to bottom:

| Part | From the listing |
| --- | --- |
| Wordmark, *For Sale / For Rent* | `offering` |
| Five photos: a wide and a tall one, three below | the first five pictures in the listing's usual shape; the settings pick each (*Main / Tall / Bottom 1–3*) |
| Gold line | building or sub-community · community |
| Headline | the title's tags ("Fully Furnished · Ready To Move · Mid Floor"). One line at 54 px; long titles shrink, then take two lines |
| Pills on the box's edge | Offering, Type, Property ID |
| Figures box | `keyFigures`, see below |
| *Ask us about* | fixed copy and icons (`services.tsx`) over `closing-bridge.jpg` |
| Agent | photo, name, title, BRN, mobile, email; empty ones are left out |
| Permit QR | `permitQr` — the listing's Trakheesi QR picture. The stage data has none, so it is added per property in the settings; without it the contacts move to the right margin and a note says so |
| Company line | fixed |

**A · Dark** is the template on navy. **B · Light** is the same page on the brand's paper (#faf9f5) with navy text and a pale bridge panel; only the colour variables at the top of `brochure.module.css` differ.

**The portal's watermark.** Every listing picture has "provident." stamped into its lower left. The tall and lower photo frames are narrower than the pictures, so they trim from the right, and the wide one from the top, which keeps the stamp whole.

Tracked-caps labels must stay `nowrap`: a portal PDF once wrapped them.

One listing → 1 page. **Several listings** → a page each, then a last page (`ClosingPage`): the bridge photo edge to edge, fading into the page above and below, with *Ask us about* on its sky; the three services and the agent under it, on the page itself. The property pages drop both (`.many`) and use the room for taller pictures, the description (`clipParas`), features (`featureLines`) and the listing's own permit QR.

## Residential and commercial

Each listing carries `segment` (Residential / Commercial, from the portal's offering type) and the brochure page reads its own listing, so **one brochure can mix property types** — a 1-bed apartment, a co-working space and a business centre each get the same page layout with their own figures:

| | Residential | Commercial |
| --- | --- | --- |
| Key figures (`keyFigures` in `format.ts`) | price · bed · bath · built-up (· plot) | price, then up to three of size · fit-out · plot · payment — whichever the listing has |
| Bedrooms / bathrooms | as the portal has them | ignored — the portal's co-working entries carry junk there ("10+", "20") |

The pop-out and the list follow the same rule (no bed / bath boxes on commercial, the portal's offering wording, Draft / Rejected status pills). A note says when a brochure mixes types.

## Data

`real/portal-listings.json` — **20 company listings** copied from the portal: two for sale in each price bracket (29 Dec 2026 — Greenfield 2, FIA; Palm Beach Towers 2, Grand Polo Club; The Edit at D3, Amna), one with small, heavily compressed photos to test *Sharpened* (29 Dec 2026 — PER-2412261, Pacifica, Damac Hills 2: 800 × 600, 31 – 57 KB each), ten residential (16 Oct 2026 — rent and sale; studio to 5-bed; apartment, villa, townhouse; AED 70K to AED 25M; one with a floor plan, PS-1610268) and three commercial (19 Oct 2026, the portal filtered to commercial property types — two co-working spaces and a business centre, Draft / Rejected, one with no description). Their pictures (the watermarked copies, up to 14 each, ≤1800 px) are in `public/tools/secondary-brochure/real/<reference>/`. Left out on purpose: the assigned agent, owners, unit numbers and permit records.

## Files

| File | What it does |
| --- | --- |
| `index.tsx` | Tool entry: Listing Brochure / Company Listings |
| `types.ts` | `Listing`, `Agent`, `Item`, layouts, tiers and their brackets (`TIERS`, `tierOf`), picture places (`SLOT_NAMES`) |
| `real/` | The portal listings and their mapping (`index.ts`: description split, title tags, completion) |
| `format.ts` | Price, sizes, headline, place lines, detail rows, text clipping |
| `pages.tsx` + `brochure.module.css` | The one-page design, dark and light, + `buildBrochure()` for both layouts |
| `tiers.tsx` + `tiers.module.css` | The multi-page templates |
| `upscale/` | Sharpening small pictures: `sharpen()`, its worker, and the script that made the model file |
| `watermark/` | The logo remover (Python, run by hand) and the logo shapes it uses |
| `services.tsx` | The "Ask us about" services and icons |
| `brochure-studio.tsx`, `scaled.tsx` | The Listing Brochure page; a page fitted to a box |
| `stage-page.tsx`, `listing-detail.tsx`, `ui.tsx` | Company Listings, the pop-out, small UI pieces (copied from Events) |
| `exporter.ts`, `fit.tsx`, `wordmark.tsx`, `agent.ts` | Copied from the Project Booklet; the exporter keeps only each page's JPEG, so long brochures don't run out of memory |
| `sheet.tsx` (route `/sheet/secondary`) | Template sheet for review and Figma capture: `?listing=<ref>,<ref>,…` or `all`, `?design=a\|b`, `?layout=multi` (`&together=1` for one brochure) |

## Figma

[ProvToys-Templates › Secondary Brochures](https://www.figma.com/design/HCABfiwAEynJOq69sx3arO/ProvToys-Templates?node-id=95-2) — the three tiers (two listings each) and the one-page design, captured from `/sheet/secondary` with Figma's html-to-design capture (the route loads the capture script; it only acts on a URL with `#figmacapture=…`). Edits made there are the reference for the next code change.

## Download in Safari

Safari draws a page before the pictures inside it are ready, so a first download had blank photos. `drawInSafari` in `exporter.ts` redraws each page until every picture shows, and stops with an error rather than saving a blank one. Keep it when moving the tool to the portal.
