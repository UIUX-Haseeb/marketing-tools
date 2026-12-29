# listing — Just Sold / Just Listed / Just Rented / For Sale

Entries: `just-sold.tsx`, `just-listed.tsx`, `just-rented.tsx`, `for-sale.tsx` (same `ListingEditor`,
different `variant`). All four draw the same fields on the same layouts; the variant only changes the
headline ("Just listed" — sentence case on the artwork) and adds "/year" to the Just Rented price.
Editor: `listing-editor.tsx`. Renderer + geometry: `listing.ts`. Wordmark and Dirham symbol paths: `marks.ts`.
Glass blur: `blur.ts` (done on the pixels, because Safari has no canvas `filter`).

**Seven DESIGNS × two FORMATS, both picked in the form.** `post` is 4:5 (1080 × 1350), `story` is 9:16
(1080 × 1920).

| Design | Layout |
| --- | --- |
| `plain` | Details over a fade: headline and location on the left, price and specs across from them, agent + QR below |
| `between` | Wordmark + headline centred at the top; price on the left with location and specs across from it, agent + QR in a glass bar |
| `glass` | One frosted card; bed / bath / sq.ft. as three tiles |
| `paper-frame` | Paper page, rounded photo, navy text, orange full stop in the wordmark |
| `paper-sheet` | Full photo with a paper sheet over its foot |
| `price-first` | Centred; the price is the headline, "Just listed in {location}" above it, property type joins the spec row |
| `slim-glass` | Shorter frosted card, details in one row |

**Geometry** started from the designers' vector PDFs ("Just Listed Downtown Dubai – all designs", December
2026) and was made smaller on 29 December 2026 (see "Photo placement and overlay size" below). `geometryFor()`
holds exact numbers: text is placed by its baseline. Most layouts sit 540px lower on the story; paper-frame
and paper-sheet have their own story offsets. Change it deliberately.

**Fades.** `topScrim` keeps the white wordmark readable on a bright sky, `footScrim` carries the text on
plain, between and price-first, and `glassScrim` settles the foot of the photo around the glass cards.

**Fields**

- **property type, location** — "{type} in {location}".
- **bedrooms, bathrooms, sq ft** — "2 bed | 3 bath | 1,463 sq.ft.", or the tiles on `glass`. Empty ones are
  skipped; without any, the glass card closes up. Bathrooms and sq ft are required on Just Listed / For Sale
  (`requiresFullSpecs`) and optional on Just Sold / Just Rented.
- **price** — free text. "AED" (or a price starting with a digit) is drawn as the Dirham symbol; other wording
  ("Price on request") is kept as typed.
- **agent, headshot** — from the employee list, editable. The DLD permit QR is preloaded on every variant
  (`_shared/permit-qr.ts`) — there is no QR upload.

Long text shrinks to fit its row (never below half size).

Depends on: `_shared/` (font, render helpers, export, `PhotoDropzone`, `Counter`), `@/lib/demo/employees`
(`EMPLOYEES` — replace with the CRM), `@/lib/store` (`logGeneratedPost`),
`@/components/ui/{button,input,label,select}`, `@/lib/utils`. No artwork files — the photo is the background.

**Just Sold — Primary / Secondary source.** Just Sold has a Source picker. *Secondary* (a resale) is the form exactly as before: everything typed in, your own photo. *Primary* (an off-plan unit sold by the developer) fills the property fields from the same saved project database the Project Booklet uses (`@/tools/project-booklet/projects`, standing in for the CRM's projects): pick the project (grouped Dubai Offplan / Abu Dhabi Offplan) and a unit type, and bedrooms, property type, location ("{project}, {area}", or "{project}, {city}" when that is over the 32-character limit) and price fill in, with the photo picked from the project's pictures (or upload your own). All of it stays editable. `primary.ts` does the mapping — unit names like "Studio Apartments" / "Inland 4-Bedroom Villas" give the bedrooms and a singular type, a unit without an AED price falls back to the project's starting price, and bedrooms are optional on Primary (studios and offices have none). Downloads log as `provident-just-sold-primary`.

**Just Listed — from a company listing.** As on the portal's Just Listed: *Listing* searches by reference or title, and a pick fills the property details, price, agent and photo, all editable; then its photos show in a strip to pick from. It stays optional: without one the form is typed in as before, and an own photo can replace the listing's. `secondary.ts` does the mapping from the Secondary Brochure's 20 demo listings (`@/tools/secondary-brochure/real`, standing in for the portal's). Studios become "Studio Apartment" with no bedroom count, commercial spaces need no bedrooms or bathrooms, a yearly rent gets " /year", and the agent is a demo colleague. The portal's *Tagline* is left out: these seven designs have no place for it. The photo options are in `listing-photo.tsx`:

- *Logo on the photo*: **No logo** (the default) or **As on portal**. The clean photos are made beforehand and exist only for the demo listings; *Trace* marks the ones that still show some of the logo.
- *Small photo* (under 1200 px wide, the user's own included): **Original** (the default) or **Sharpened**, in the browser. The post can't be made until it is done.

How both work, and what the portal needs for them: `secondary-brochure/README.md` ("Watermarks", "Small photos"). Just Listed therefore also needs that tool's `real/`, `upscale/` and `types.ts`, and its files in `public/tools/secondary-brochure/`.

**Photo placement and overlay size (29 December 2026, all four post tools).** The text, cards and fades were made smaller than in the approved PDFs so more of the photo shows. The photo is fitted to the clear part of the design (`photo` in `geometryFor`), not the whole canvas, and a blurred copy of it carries on behind the text. `focal.ts` finds the photo's main part (detail and colour, leaning to the middle; a guess, not object recognition) and `focalTransform` moves the crop there. Dragging or resizing overrides it; Reset returns to it. The Size slider goes down to `wholeZoom`, where the whole photo shows. The QR code stays 187 px: at 171 px inside its padding each square is exactly 3 px, and smaller ones did not always scan.

Lines keep clear space between them, and details sit side by side instead of stacked, so the overlay stays low.
