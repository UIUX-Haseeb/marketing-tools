# Prov Toys — notes for AI assistants

Front-end-only Next.js 16 / TypeScript app for Provident Estate. Demo data, no auth, no DB, no env vars. Read README.md first.

- Tools live in `src/tools/<slug>/` (self-contained, each with a README; see `src/tools/README.md`) and are registered in `src/lib/tools.ts`. Never hardcode tool lists elsewhere. Tool-specific code and assets stay inside the tool's folder; only truly shared code goes in `_shared/`.
- Data: employees from `src/lib/demo/employees.ts`; generated-post log in `src/lib/store.ts` (localStorage). No nav, no requests, no auth — the CRM shell provides those. Keep the types in `src/lib/demo/types.ts` stable — they are the integration contract.
- UI: Tailwind v4 + primitives in `src/components/ui`. Brand tokens in `src/app/globals.css`; rules in STYLEGUIDE.md. Google Sans Flex only; weights 300 body / 400 headers / 500 tracked caps. Orange is an accent only. Keep screens simple.
- Post engine in `src/tools/_shared/` is a faithful port — do not change template geometry or the font lock.
- Project Booklet (`src/tools/project-booklet/`, README there) is HTML/CSS artwork, not the post engine: pages are fixed 1080-wide layouts in `booklet.module.css` / `social.module.css`, matched to the approved Figma frames — change geometry deliberately. Its saved projects (`projects/*.json` + `public/tools/project-booklet/projects/`) come from `npm run snapshot` — re-run it, don't hand-edit the JSON — and `scrape.ts` must keep its local imports type-only (`import type`) and its TypeScript erasable (no enums) so plain Node can run it.
- Events (`src/tools/events/`, README there) is HTML/CSS artwork like the booklet: banner 1143 × 420, thumbnail 443 × 243, flyer 1080 × 1920 in `artwork.module.css`, matched to the Figma templates (ProvToys-Templates › Event Tools) — change geometry deliberately. Its artwork accent is gold #b0905b, not orange.
- Secondary Brochure (`src/tools/secondary-brochure/`, README there) is HTML/CSS artwork: A4 pages (1240 × 1754), matched to approved files — a one-page design in `brochure.module.css` (dark or light) and the multi-page Tier 1 / 2 / 3 templates in `tiers.module.css`, picked by price (`tierOf` in `types.ts`). Its page mirrors the portal’s Listing Brochure tool — change geometry deliberately. Figma: ProvToys-Templates › Secondary Brochures.
- E-business Card (`src/tools/e-business-card/`, README there) is an HR-only tool (it was an Agent Download Kit tab). It is HTML/CSS artwork like the booklet, 1080 × 1920 in `e-card.module.css`, with or without the cover photo; its accent is brass #b0905b, not orange. Figma: ProvToys-Templates › E-business card. Its QR opens `/card/<id>` (`src/app/card/[id]`, public, outside the app shell) — the colleague's contact page with Save to phone (vCard with photo).
- Next 16: route params/searchParams are Promises.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
