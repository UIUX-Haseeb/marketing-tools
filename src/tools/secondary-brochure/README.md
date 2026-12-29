# secondary-brochure — Secondary Brochure

The portal's **Company Listings** (portal.prov.ae › Listings › Company Listings) with a brochure made from the listings' own fields — one **A4 page per property**, dark or light.

- **Stage page** — laid out like the portal's: stat cards that filter (Approved, Sales / Rental, Rental, Exclusive), search by title or reference, List / Cards, and the **Listing details** pop-out (photos, title, price, place, beds / baths / size, description, amenities, agent, details, and the brochure's first page).
- **Brochure for one listing** — the pop-out's *Brochure* button.
- **Brochure for several listings** — tick them in the list (or *Select* for all shown) and press **Brochure (n)**: one PDF, one page per property, in the order you set.
- **The Brochure dialog** — design (A · Dark / B · Light), the properties (reorder, remove; per property: the five pictures and the permit QR), the agent (demo employee list; mobile, email and BRN are placeholders until the CRM provides them), live preview, **Download PDF** (pages drawn at 2×). Downloads are logged with `logGeneratedPost` — `tool` `secondary-brochure`, `templateId` `secondary-brochure-a|b`.

## The page

Fixed 1240 × 1754 (A4 at 150 dpi; drawn at 2×, so the PDF is 300 dpi), matched to the approved Illustrator template *1-page brand template, dark* (28 Dec 2026). Everything is on the one page — there is no separate closing page. Top to bottom:

| Part | From the listing |
| --- | --- |
| Wordmark, *For Sale / For Rent* | `offering` |
| Five photos: a wide and a tall one, three below | the first five pictures in the listing's usual shape; the dialog picks each (*Main / Tall / Bottom 1–3*) |
| Gold line | building or sub-community · community |
| Headline | the title's tags ("Fully Furnished · Ready To Move · Mid Floor"). One line at 54 px; long titles shrink, then take two lines |
| Pills on the box's edge | Offering, Type, Property ID |
| Figures box | `keyFigures`, see below |
| *Ask us about* | fixed copy and icons (`SERVICES` in `pages.tsx`) over `closing-bridge.jpg` |
| Agent | photo, name, title, BRN, mobile, email; empty ones are left out |
| Permit QR | `permitQr` — the listing's Trakheesi QR picture. The stage data has none, so it is added per property in the dialog; without it the contacts move to the right margin and the dialog says so |
| Company line | fixed |

**A · Dark** is the template on navy. **B · Light** is the same page on the brand's paper (#faf9f5) with navy text and a pale bridge panel; only the colour variables at the top of `brochure.module.css` differ.

**The portal's watermark.** Every listing picture has "provident." stamped into its lower left. The tall and lower photo frames are narrower than the pictures, so they trim from the right, and the wide one from the top, which keeps the stamp whole.

Tracked-caps labels must stay `nowrap`: a portal PDF once wrapped them.

One listing → 1 page. N listings → N pages.

The description is free text the agents type; `real/index.ts` splits it into intro paragraphs, short feature lines and a location section, and drops "Company Name", "RERA ORN" and price lines (the brochure prints those itself). The brochure doesn't print it; the pop-out does.

## Residential and commercial

Each listing carries `segment` (Residential / Commercial, from the portal's offering type) and the brochure page reads its own listing, so **one brochure can mix property types** — a 1-bed apartment, a co-working space and a business centre each get the same page layout with their own figures:

| | Residential | Commercial |
| --- | --- | --- |
| Key figures (`keyFigures` in `format.ts`) | price · bed · bath · built-up (· plot) | price, then up to three of size · fit-out · plot · payment — whichever the listing has |
| Bedrooms / bathrooms | as the portal has them | ignored — the portal's co-working entries carry junk there ("10+", "20") |

The pop-out and the list follow the same rule (no bed / bath boxes on commercial, the portal's offering wording, Draft / Rejected status pills). The Brochure dialog notes when a brochure mixes types.

## Data

`real/portal-listings.json` — **13 company listings** copied from the portal: ten residential (16 Oct 2026 — rent and sale; studio to 5-bed; apartment, villa, townhouse; AED 70K to AED 25M; one with a floor plan, PS-1610268) and three commercial (19 Oct 2026, the portal filtered to commercial property types — two co-working spaces and a business centre, Draft / Rejected, one with no description). Their pictures (the watermarked copies, up to 14 each, ≤1600 px) are in `public/tools/secondary-brochure/real/<reference>/`. Left out on purpose: the assigned agent, owners, unit numbers and permit records.

## Files

| File | What it does |
| --- | --- |
| `index.tsx` | Tool entry (the stage page) |
| `types.ts` | `Listing`, `Agent`, `Item` (listing + its five picture picks + permit QR), designs |
| `real/` | The portal listings and their mapping (`index.ts`: description split, title tags) |
| `format.ts` | Price, sizes, headline, place lines, spec rows |
| `pages.tsx` + `brochure.module.css` | The page, both designs, + `buildBrochure()` |
| `brochure-studio.tsx` | The Brochure dialog and `<Scaled>` (a page fitted to a box) |
| `stage-page.tsx`, `listing-detail.tsx`, `ui.tsx` | Stage page with selection, the pop-out, small UI pieces (copied from Events) |
| `exporter.ts`, `fit.tsx`, `wordmark.tsx`, `agent.ts` | Copied from the Project Booklet |
| `sheet.tsx` (route `/sheet/secondary`) | Template sheet for review and Figma capture: `?listing=<ref>` or `<ref>,<ref>,…` or `all`, `?design=a\|b` |

## Figma

[ProvToys-Templates › Secondary Brochures](https://www.figma.com/design/HCABfiwAEynJOq69sx3arO/ProvToys-Templates?node-id=95-2) — both designs for an apartment, a co-working space and a business centre, captured from `/sheet/secondary` with Figma's html-to-design capture (the route loads the capture script; it only acts on a URL with `#figmacapture=…`). Edits made there are the reference for the next code change.
