/**
 * Secondary Brochure types. `Listing` is one company listing as the portal holds it (portal.prov.ae ›
 * Listings › Company Listings), with the description already split into intro / features / area by
 * `real/index.ts`. `Agent` matches the Project Booklet's (demo employee + contact placeholders).
 */

export type Offering = "Sale" | "Rent";
/** The portal's offering types come in two families: Residential Sale / Rent and Commercial Sale / Rent. */
export type Segment = "Residential" | "Commercial";

/** A titled part of the description ("Location Highlights:", "Community Overview:" …). */
export type Section = { title: string; paras: string[]; items: string[] };

export type Listing = {
  id: string;
  ref: string;
  /** The portal title as typed ("Fully Furnished | Ready To Move | Mid Floor"). */
  title: string;
  /** The title split on its separators — the brochure prints these as tags. */
  tags: string[];
  offering: Offering;
  segment: Segment;
  /** The portal's own wording: "Residential Rent", "Commercial Rent" … */
  offeringName: string;
  category: string;
  propertyType: string;
  /** "Studio" or a number as text, as the portal stores it. Empty on commercial listings
   *  (the portal's co-working entries carry junk like "10+" / "20" there, so it is not read). */
  beds: string;
  baths: string;
  /** Built-up area, sq.ft. */
  size: number | null;
  plot: number | null;
  price: number;
  currency: string;
  /** "Yearly" on rentals. */
  rentFrequency: string | null;
  cheques: number | null;
  furnishing: string | null;
  developer: string | null;
  city: string;
  community: string;
  subCommunity: string | null;
  tower: string | null;
  amenities: string[];
  parking: number | null;
  /** ISO date the unit is available from. */
  availability: string | null;
  exclusive: boolean;
  status: string;
  /** Local copies of the uploaded pictures (watermarked), in the portal's order. */
  photos: string[];
  /** The same pictures with the logo taken off (the trial, see README › Watermarks), and the places in
   *  that list where a trace of it still shows. */
  cleanPhotos: string[];
  traces: number[];
  /** Each picture's width as uploaded to the portal: the copies in `photos` can be larger, not sharper. */
  photoWidths: number[];
  /** Each picture's width / height, and the listing's usual one (the median) — the brochure's
   *  photo cells take this shape so every picture is shown whole. */
  photoRatios: number[];
  photoRatio: number;
  floorplan: string | null;
  /** The listing's Trakheesi permit QR as a picture. The stage data has none (permit records were
   *  left out); the portal fills it, or it is added in the Brochure dialog. */
  permitQr: string | null;
  description: string;
  /** Description paragraphs before any list or heading, call-to-action lines removed. */
  intro: string[];
  /** Short feature lines from the description (bulleted or one-per-line). */
  features: string[];
  /** The description's location / community part, when it has one. */
  area: Section | null;
  /** A second list next to `features` ("Key Highlights:" — the clubhouse, the polo fields …). */
  highlights: string[];
  /** "Off-plan", "Off-plan (primary)", "Ready" — the portal's completion status, else read from the category. */
  completion: string;
};

export type Agent = {
  /** An employee id from the demo list. */
  employeeId: string;
  name: string;
  position: string;
  photo: string | null;
  /** Headshot size inside its frame, 1–3. */
  zoom: number;
  mobile: string;
  email: string;
  brn: string;
};

/** The one-page design: A · Dark (navy, the approved template), B · Light (the same page on the brand's paper). */
export type Design = "a" | "b";
export const DESIGNS: { id: Design; name: string }[] = [
  { id: "a", name: "A · Dark" },
  { id: "b", name: "B · Light" },
];

/** One A4 page per property, or the multi-page brochure whose template follows the price. */
export type Layout = "one" | "multi";
export const LAYOUTS: { id: Layout; name: string }[] = [
  { id: "multi", name: "Multi-page" },
  { id: "one", name: "One page" },
];

/** The multi-page templates, by price bracket. */
export type Tier = 1 | 2 | 3;
export const TIERS: { id: Tier; from: number; bracket: string; pages: number }[] = [
  { id: 1, from: 0, bracket: "below AED 8M", pages: 4 },
  { id: 2, from: 8_000_000, bracket: "AED 8M and above", pages: 6 },
  { id: 3, from: 25_000_000, bracket: "AED 25M and above", pages: 10 },
];

/** The tier a listing's price puts it in. AED 6–8M has no bracket of its own and stays in Tier 1;
 *  so do rentals, whose price is a year's rent and not the property's value. */
export function tierOf(l: Listing): Tier {
  if (l.offering === "Rent") return 1;
  return [...TIERS].reverse().find((t) => l.price >= t.from)?.id ?? 1;
}

/** The designs a listing can have, the usual one first: Tier 1 the single page, Tier 2 the multi-page
 *  brochure (each can switch), Tier 3 the multi-page brochure only. */
export const layoutsOf = (l: Listing): Layout[] => (({ 1: ["one", "multi"], 2: ["multi", "one"], 3: ["multi"] }) satisfies Record<Tier, Layout[]>)[tierOf(l)];

/** Picture picks: indexes into `photos`, one per picture on the pages. */
export type Slots = number[];
/** Each design has its own pictures: "one" for the A4 page, 1–3 for the tiers. */
export type SlotSet = "one" | Tier;

/** What each picture is called in the picker, in page order. */
export const SLOT_NAMES: Record<SlotSet, string[]> = {
  one: ["Main", "Tall", "Bottom 1", "Bottom 2", "Bottom 3"],
  1: ["Cover", "About", "Details", "Gallery 1", "Gallery 2", "Gallery 3", "Gallery 4", "Gallery 5"],
  2: ["Cover", "About", "Features", "Features, tall", "Community", "Community 2", "Community 3", "Details"],
  3: ["Cover", "Pair 1, top", "Pair 1, bottom", "Description 1", "Pair 2, top", "Pair 2, bottom", "Pair 3, top", "Pair 3, bottom", "Description 2", "Details", "Pair 4, top", "Pair 4, bottom"],
};
/** The places a listing fills. Tier 3 leaves its last pair out when there aren't enough pictures for it. */
export const slotNames = (l: Listing, set: SlotSet): string[] => (set === 3 && l.photos.length < SLOT_NAMES[3].length ? SLOT_NAMES[3].slice(0, 10) : SLOT_NAMES[set]);

/** The listing's first pictures in its usual shape (others fill in if it has fewer, then they repeat). */
export function defaultSlots(l: Listing, set: SlotSet): Slots {
  const fits = l.photos.map((_, i) => i).filter((i) => Math.abs((l.photoRatios[i] ?? l.photoRatio) / l.photoRatio - 1) < 0.08);
  const rest = l.photos.map((_, i) => i).filter((i) => !fits.includes(i));
  const order = [...fits, ...rest];
  return slotNames(l, set).map((_, k) => order[k % Math.max(order.length, 1)] ?? 0);
}

/** One property in a brochure: the listing, its picture picks per design, and its permit QR. */
export type Item = { l: Listing; slots: Record<SlotSet, Slots>; qr: string | null };

/** Narrower than this, a picture looks blurry in the PDF and can be sharpened (`upscale/`). */
export const SMALL = 1200;

/** The property with one more picture, put in place `at` of the design in use. */
export function addPhoto(x: Item, set: SlotSet, at: number, p: { url: string; w: number; h: number }): Item {
  const n = x.l.photos.length;
  const l: Listing = { ...x.l, photos: [...x.l.photos, p.url], cleanPhotos: [...x.l.cleanPhotos, p.url], photoRatios: [...x.l.photoRatios, p.w / p.h], photoWidths: [...x.l.photoWidths, p.w] };
  // One more picture can open more places (Tier 3's last pair).
  const fill = (s: SlotSet) => defaultSlots(l, s).map((v, k) => (s === set && k === at ? n : (x.slots[s][k] ?? v)));
  return { ...x, l, slots: { one: fill("one"), 1: fill(1), 2: fill(2), 3: fill(3) } };
}

/** The property with the pictures the brochure should show: the logo taken off, or as on the portal. */
export const withPhotos = (x: Item, clean: boolean): Item => (clean ? { ...x, l: { ...x.l, photos: x.l.cleanPhotos } } : x);

export const newItem = (l: Listing): Item => ({
  l,
  slots: { one: defaultSlots(l, "one"), 1: defaultSlots(l, 1), 2: defaultSlots(l, 2), 3: defaultSlots(l, 3) },
  qr: l.permitQr,
});

/** A4 at 150 dpi, and the same in PDF points. */
export const PAGE = { w: 1240, h: 1754, ptW: 595.28, ptH: 841.89 } as const;
