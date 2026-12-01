# e-business-card — E-business Card (HR)

An HR tool (`teams: ["HR"]` in `src/lib/tools.ts`): HR makes a colleague's digital business card.
It used to be a tab in the Agent Download Kit. Entry: `index.tsx` → `ECardTool` in `e-card.tsx`.


A 1080 × 1920 PNG for WhatsApp, a story or a phone screen — the portal's "Scan me" card redrawn in
the ProvToys look (HTML/CSS artwork like the Events flyer, `e-card.module.css`, drawn with
html-to-image in `export.ts`): Provident wordmark, round headshot, name, job title, BRN, a QR code with
the Provident mark in its middle, "Scan me". Two looks: **with cover photo** (the Dubai canal-bridge
skyline `public/tools/e-business-card/cover.jpg` fading into the navy; HR can upload another) or **no cover** (all navy).

- **Logo** across the top: Provident (default), PVH, Property Management, Premier Finance or Prism — white SVGs in
  `public/tools/e-business-card/` (the design team's files with the dark ink turned white, the orange dot kept;
  Prism is the design team's white script PNG, `prism-white.png`, drawn in a taller 220 px box since the script is thin).
  `CARD_LOGOS` / `logoRect()` in `artwork.tsx` fit each into a 360 × 110 box centred where the Provident wordmark
  sits, so nothing else on the card moves. The contact page and the QR's centre mark stay Provident.
- Pick the colleague with the same picker as the Agent Download Kit's Business card
  (`_shared/person-picker.tsx`); name, title, BRN, mobile and email fill from `_shared/card-record.ts`
  and stay editable. Nothing is saved.
- The headshot works as on Just Sold (`listing/listing-editor.tsx`): picking the person brings in
  their profile photo (`Employee.photoUrl`); the shared `PhotoDropzone` ("Add / Replace headshot")
  swaps in an upload; the Size slider (1–3×, Reset) and dragging inside the circle frame it.
  `shotRect()` in `artwork.tsx` is the cover-and-clamp maths, like Just Sold's `coverRect`.
- The QR (`qr.tsx`, `uqr`, error correction H, at least version 5) holds the colleague’s **contact page**
  address — or a link HR types. Checked to decode with the mark in place, from the bare
  `/card/emp-1` (37 × 37) up to a link carrying every edited field.
- **Contact page** — what a client sees after scanning, like the portal's: `/card/<employee id>`
  (`src/app/card/[id]/page.tsx`, public, outside the app shell; `contact-page.tsx`). Navy hero with the
  skyline, brass-ringed photo, name, title, BRN; Call / WhatsApp / Email / Directions; mobile, email,
  company, **office** with Show on map, website; Provident's social
  channels (as linked from providentestate.com, `contact.ts`; glyphs from `simple-icons`, LinkedIn
  drawn as "in"); and **Save to phone** — a vCard 3.0 with every field and the photo embedded as JPEG
  (`vcard.ts`), which iPhone opens as the "new contact" sheet and Android hands to Contacts.
- **Office** comes from the profile's Employment › Office field (`CardRecord.office`, e.g. "Marina Plaza Office")
  and HR can change it on the card. `offices.ts` maps it to one of nine offices — Provident (Marina), Provident
  (Dubai Hills), Property Management, Precision Inspection, Provident (Business Bay), Provident (Trade Center),
  Premier Finance, Prism, PVH — each with its street address and Google Maps link. The page prints the name and
  address (never the link); Directions and Show on map open the link; the vCard's work address is the same.
  Unknown office → Provident (Dubai Hills).
- The page reads the person from the employee record; fields HR edited on the card ride along
  in the URL (`n` name, `t` title, `b` BRN, `m` mobile, `e` email, `o` office id — only what differs from the record,
  so the QR stays coarse). A photo can't fit in a URL, so the page shows the record's profile photo; in
  the CRM `recordContact()` would read the real profile.
- The look follows the agent "Rented" posts: deep navy, brass (#b0905b) as the hero colour (headshot
  ring, "Scan me", the BRN text and the dot of the QR's Provident mark), white name, stone caps title, the BRN in
  a white pill (left off when empty — most non-agents have none).

Needs `_shared/card-record.ts`, `_shared/person-picker.tsx` and the shared `PhotoDropzone` /
`toDrawable` from `_shared/`. Copy this folder, `public/tools/e-business-card/` and the
`/card/[id]` route (`src/app/card/`). Figma: ProvToys-Templates › E-business card.
