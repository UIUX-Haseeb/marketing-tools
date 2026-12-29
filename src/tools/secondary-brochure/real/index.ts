/**
 * Twenty company listings from the portal (portal.prov.ae › Listings › Company Listings), copied
 * field for field — ten residential on 16 Oct 2026, three commercial (co-working space, business
 * centre; filtered by property type) on 19 Oct 2026, and two
 * for sale in each price bracket (tierOf) plus one with small, blurry photos (PER-2412261) on 29 Dec 2026 — portal-listings.json — with up to 14 of their uploaded pictures
 * (the watermarked copies, ≤1800 px) in public/tools/secondary-brochure/real/<reference>/. Picked
 * for spread: rent and sale, studio to five-bed villa, AED 70k to AED 36.5M, one with a floor plan.
 * Left out on purpose: the agent, owner, unit number and permit records — the brochure's agent
 * comes from the demo employee list.
 *
 * Nothing is tidied in the JSON. The description is free text the agents type, so it is split
 * here: paragraphs → intro, short lines → features, a "Location / Community / Building" heading
 * → the area section, a second list ("Key Highlights") → highlights; company / RERA / price lines are dropped (the brochure prints those itself).
 */
import type { Listing, Offering, Section } from "../types";
import CLEAN from "./clean-photos.json";
import RAW from "./portal-listings.json";

type Raw = {
  id: string; referenceNo: string; title: string; websiteTitle: string; description: string;
  city: string; community: string; subCommunity: string | null; tower: string | null;
  size: string | null; plotSize: string | null; price: string; currencyCode: string;
  offeringTypeName: string; categoryName: string; developerName: string | null; propertyTypeName: string;
  bedroomName: string; bathroomName: string; furnishingTypeName: string | null; rentFrequencyName: string | null;
  amenityNames: string[]; parking: number | null; cheques: number | null; isExclusive: boolean;
  availabilityDate: string | null; propertyStatusName?: string; photos: string[]; photoRatios: number[]; photoRatio: number; floorplan: string | null;
  completionStatus: string | null;
};

const DIR = "/tools/secondary-brochure/real";

/* ── description → intro / features / area ─────────────────────────────── */

const LEGAL = /^(company name|rera|orn\b|brn\b|permit|trakheesi)/i;
const PRICE = /\b(selling|asking|rent(al)?|sale)\s+price\b|^price\s*:/i;
const CTA = /contact us|book a viewing|arrange a viewing|for (more|further) (information|details)|call us|get in touch|don.t miss|^contact provident/i;
/** "Bedrooms: 6", "Property Type: Apartment" — the listing's own fields again, printed from the fields. */
const FIELD = /^(bed(room)?s?|bath(room)?s?|(built-up |plot )?(area|size)|property type|developer|location)\s*:/i;
const AREA = /locat|communit|building|neighbou?rhood|about |nearby|access|connectivity|surround|amenit|facilit/i;
const BULLET = /^\s*(?:[-*•–·]|\d+[.)])\s*/;

/** The portal's editor breaks some words in two ("fr om", "wh ere"). */
const clean = (s: string) => s.replace(/\*\*/g, "").replace(/\bfr om\b/g, "from").replace(/\bwh ere\b/g, "where").replace(/\s+/g, " ").trim();

function splitDescription(text: string): { intro: string[]; features: string[]; highlights: string[]; sections: Section[] } {
  const sections: Section[] = [];
  let cur: Section = { title: "", paras: [], items: [] };
  for (const rawLine of text.split(/\r?\n/)) {
    const bulleted = BULLET.test(rawLine);
    const line = clean(rawLine.replace(BULLET, ""));
    if (!line || line === "." || LEGAL.test(line) || PRICE.test(line) || FIELD.test(line)) continue;
    const heading = /:-?$/.test(line) || (/^\*\*.+\*\*:?$/.test(rawLine.trim()) && !bulleted);
    if (heading) {
      if (cur.title || cur.paras.length || cur.items.length) sections.push(cur);
      cur = { title: line.replace(/:-?$/, "").trim(), paras: [], items: [] };
    } else if (bulleted || (line.length <= 64 && !/[.!?]$/.test(line))) {
      cur.items.push(line.replace(/[.;,]$/, ""));
    } else {
      cur.paras.push(line);
    }
  }
  sections.push(cur);

  const untitled = sections.filter((s) => !s.title || !AREA.test(s.title));
  const intro = untitled.flatMap((s) => s.paras).filter((p) => !CTA.test(p) && !/\|.*\|/.test(p)); // and not the title typed again
  // The first short line often repeats the listing title with its separators ("Upgraded I 4- Bedroom I Vacant").
  const listOf = (from: Section[]) => [...new Set(from.flatMap((s) => s.items).filter((i) => !/ [I|] |\bfor (sale|rent) in\b/i.test(i) && !CTA.test(i)))];
  const main = untitled.filter((s) => !/highlight/i.test(s.title));
  const hasMain = listOf(main).length > 0;
  const features = listOf(hasMain ? main : untitled);
  const highlights = hasMain ? listOf(untitled.filter((s) => !main.includes(s))) : [];
  return { intro, features, highlights, sections: sections.filter((s) => s.title && AREA.test(s.title)) };
}

/* ── the rest of the mapping ───────────────────────────────────────────── */

const num = (s: string | null) => (s == null || s === "" ? null : Math.round(parseFloat(s) * 100) / 100 || null);

/** "Fully Furnished | Ready To Move | Mid Floor", "Type 12 I Lake View I Upgraded" → tags. */
export function titleTags(title: string) {
  return title
    .split(/\s+[|I]\s+|\s*\|\s*/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/** The portal's status in words; when it is blank the category ("Off-Plan Secondary", "Ready Secondary") says it. */
function completionOf(r: Raw) {
  const known: Record<string, string> = { completed: "Ready", off_plan: "Off-plan", off_plan_primary: "Off-plan (primary)" };
  if (r.completionStatus) return known[r.completionStatus] ?? r.completionStatus.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  return /off-?\s?plan/i.test(r.categoryName) ? "Off-plan" : /ready/i.test(r.categoryName) ? "Ready" : "";
}

function toListing(r: Raw): Listing {
  const clean = (CLEAN as Record<string, { photos: string[]; trace: number[]; width: number[] } | undefined>)[r.referenceNo];
  const commercial = /commercial/i.test(r.offeringTypeName);
  const { intro, features, highlights, sections } = splitDescription(r.description ?? "");
  const area: Section | null = sections.length
    ? { title: sections[0].title, paras: sections.flatMap((s) => s.paras).filter((p) => !CTA.test(p)), items: sections.flatMap((s) => s.items) }
    : null;
  const folder = `${DIR}/${r.referenceNo}`;
  return {
    id: r.id,
    ref: r.referenceNo,
    title: r.title,
    tags: titleTags(r.title),
    offering: (/rent/i.test(r.offeringTypeName) ? "Rent" : "Sale") as Offering,
    segment: /commercial/i.test(r.offeringTypeName) ? "Commercial" : "Residential",
    offeringName: r.offeringTypeName,
    category: r.categoryName,
    propertyType: r.propertyTypeName.replace(/^Residential\s+/i, ""),
    beds: commercial ? "" : r.bedroomName ?? "",
    baths: commercial ? "" : r.bathroomName ?? "",
    size: num(r.size),
    plot: num(r.plotSize),
    price: parseFloat(r.price) || 0,
    currency: r.currencyCode || "AED",
    rentFrequency: r.rentFrequencyName,
    cheques: r.cheques,
    furnishing: r.furnishingTypeName,
    developer: r.developerName,
    city: r.city,
    community: r.community,
    subCommunity: r.subCommunity,
    tower: r.tower,
    amenities: r.amenityNames ?? [],
    parking: r.parking,
    availability: r.availabilityDate,
    exclusive: !!r.isExclusive,
    status: r.propertyStatusName ?? "Approved",
    photos: r.photos.map((p) => `${folder}/${p}`),
    cleanPhotos: clean ? clean.photos.map((p) => `/tools/secondary-brochure/${p}`) : r.photos.map((p) => `${folder}/${p}`),
    traces: clean?.trace ?? [],
    photoWidths: clean?.width ?? r.photos.map(() => 1800),
    photoRatios: r.photoRatios,
    photoRatio: r.photoRatio,
    floorplan: r.floorplan ? `${folder}/${r.floorplan}` : null,
    permitQr: null,
    description: r.description ?? "",
    intro,
    features,
    area: area && (area.paras.length || area.items.length) ? area : null,
    highlights,
    completion: completionOf(r),
  };
}

export const LISTINGS: Listing[] = (RAW as Raw[]).map(toListing);

/** Each listing gets a demo agent (the portal's own are left out): its place in the list. */
export const agentIndex = (l: Listing) => LISTINGS.findIndex((x) => x.id === l.id);
