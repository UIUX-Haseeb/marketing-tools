/** Words and numbers the brochure and the stage page print for a listing. */
import type { Listing } from "./types";

const int = (n: number) => Math.round(n).toLocaleString("en-US");

export const money = (l: Listing) => `${l.currency} ${int(l.price)}`;

/** "per year" on a yearly rental, nothing on a sale. */
export const priceTerm = (l: Listing) =>
  l.offering === "Rent" && l.rentFrequency ? `per ${l.rentFrequency.replace(/ly$/i, "").toLowerCase().replace("dai", "day")}` : "";

/** Short price for tight spots: AED 70K, AED 1.65M, AED 25M. */
export function moneyShort(l: Listing) {
  const p = l.price;
  const v = p >= 1e6 ? `${+(p / 1e6).toFixed(2)}M` : p >= 1e3 ? `${+(p / 1e3).toFixed(0)}K` : int(p);
  return `${l.currency} ${v}`;
}

export const sqft = (n: number | null) => (n ? `${int(n)} sq.ft` : "");

export const bedsLabel = (l: Listing) => (/studio/i.test(l.beds) ? "Studio" : `${l.beds} ${l.beds === "1" ? "Bedroom" : "Bedrooms"}`);
export const bathsLabel = (l: Listing) => `${l.baths} ${l.baths === "1" ? "Bathroom" : "Bathrooms"}`;

/** "1-Bedroom Apartment", "Studio Apartment", "5-Bedroom Villa"; commercial: the space type ("Co-working Space", "Business Centre"). */
export const headline = (l: Listing) =>
  l.segment === "Commercial" || !l.beds ? l.propertyType : /studio/i.test(l.beds) ? `Studio ${l.propertyType}` : `${l.beds}-Bedroom ${l.propertyType}`;

const cheques = (l: Listing) => (l.cheques ? `${l.cheques} ${l.cheques === 1 ? "cheque" : "cheques"}` : "");

/** "Residential rent", as the pill prints the portal's "Residential Rent". */
export const offeringLabel = (l: Listing) => l.offeringName.charAt(0) + l.offeringName.slice(1).toLowerCase();

/**
 * The key figures in the box. Residential: price · bed · bath · built-up (· plot). Commercial has
 * no bedrooms, so: price, then up to three of size · fit-out · plot · payment — whichever the
 * listing has (the business centre only has a size). `w` is each column's share of the row.
 */
export function keyFigures(l: Listing): { label: string; value: string; w: number }[] {
  const term = priceTerm(l).replace("per ", " / ");
  const price = { label: l.offering === "Rent" ? "Annual Rent" : "Price", value: `${money(l)}${term}` };
  if (l.segment === "Residential") {
    const beds = { label: "Bed", value: /studio/i.test(l.beds) ? "Studio" : l.beds || "—" };
    const baths = { label: "Bath", value: l.baths || "—" };
    const size = { label: "Built-up", value: sqft(l.size) || "—" };
    if (l.plot) return [{ ...price, w: 370 }, { ...beds, w: 95 }, { ...baths, w: 95 }, { ...size, w: 220 }, { label: "Plot", value: sqft(l.plot), w: 220 }];
    return [{ ...price, w: 464 }, { ...beds, w: 170 }, { ...baths, w: 146 }, { ...size, w: 220 }];
  }
  const rest = [
    { label: "Size", value: sqft(l.size) },
    { label: "Fit-out", value: l.furnishing ?? "" },
    { label: "Plot", value: sqft(l.plot) },
    { label: "Payment", value: l.offering === "Rent" ? cheques(l) : "" },
  ].filter((f) => f.value);
  return [{ ...price, w: 380 }, ...rest.slice(0, 3).map((f) => ({ ...f, w: 210 }))];
}

export const forLabel = (l: Listing) => (l.offering === "Rent" ? "For Rent" : "For Sale");

/** The building / sub-community line under the headline, without repeating the community. */
export function buildingLine(l: Listing) {
  const parts = [l.tower, l.subCommunity].filter((p): p is string => !!p && p !== l.community);
  return [...new Set(parts)].join(", ");
}

/** "Sobha Hartland · Mohammed Bin Rashid City · Dubai" — most specific first, no repeats. */
export function placeLine(l: Listing, withBuilding = false) {
  const parts = [withBuilding ? l.tower : null, l.subCommunity, l.community, l.city].filter((p): p is string => !!p);
  return [...new Set(parts)].join(" · ");
}

export const communityLine = (l: Listing) => [...new Set([l.community, l.city])].join(" · ");

export function fmtDay(iso: string | null) {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return isNaN(+d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Availability as the brochure says it: a date still ahead, else "Ready to move". */
export function availableLine(l: Listing, today = new Date()) {
  if (!l.availability) return "";
  const d = new Date(`${l.availability}T00:00:00`);
  return d > today ? `From ${fmtDay(l.availability)}` : "Ready to move";
}

/** The spec rows the details page and the pop-out show, empty ones left out. */
export function specRows(l: Listing): { label: string; value: string }[] {
  const rows: [string, string | null | undefined][] = [
    [l.offering === "Rent" ? "Annual Rent" : "Price", `${money(l)}`],
    ["Property Type", l.propertyType],
    ["Offering", l.offeringName],
    ["Bedrooms", l.beds && (/studio/i.test(l.beds) ? "Studio" : l.beds)],
    ["Bathrooms", l.baths],
    [l.segment === "Commercial" ? "Size" : "Built-up Area", sqft(l.size)],
    ["Plot Size", sqft(l.plot)],
    [l.segment === "Commercial" ? "Fit-out" : "Furnishing", l.furnishing],
    ["Payment", l.offering === "Rent" ? cheques(l) : null],
    ["Parking", l.parking ? `${l.parking} ${l.parking === 1 ? "space" : "spaces"}` : null],
    ["Availability", availableLine(l)],
    ["Developer", l.developer],
    ["Reference", l.ref],
  ];
  return rows.filter(([, v]) => !!v).map(([label, value]) => ({ label, value: value as string }));
}

/* ── the multi-page tiers ─────────────────────────────────────────────────── */

/** "AED 1,082" for one sq.ft; empty without a size, and on rentals. */
export const perSqft = (l: Listing) => (l.size && l.offering === "Sale" ? `${l.currency} ${int(l.price / l.size)}` : "");
/** The tier templates write the unit closed up: "1,382 sqft". */
export const sqftShort = (n: number | null) => (n ? `${int(n)} sqft` : "");
export const bedsShort = (l: Listing) => (/studio/i.test(l.beds) ? "Studio" : l.beds);
/** The building a buyer knows it by: the tower, else the sub-community, else the community. */
export const buildingName = (l: Listing) => l.tower || l.subCommunity || l.community;
export const cityLine = (l: Listing) => [...new Set([l.community, l.city])].join(", ");
export const placeCommas = (l: Listing) => [...new Set([buildingName(l), l.community, l.city])].join(", ");
const sentence = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/** Property details, in the templates' order; empty fields are left out. */
export function detailRows(l: Listing, want: string[]): [string, string][] {
  const all: Record<string, string | null> = {
    Price: `${money(l)}${priceTerm(l).replace("per ", " / ")}`,
    "Per sqft": perSqft(l),
    "Offering Type": offeringLabel(l),
    "Property Type": l.propertyType,
    Category: l.category ? sentence(l.category) : null,
    Developer: l.developer,
    Furnishing: l.furnishing,
    Completion: l.completion,
    "Unit size": sqftShort(l.size),
    "Sub-community": l.subCommunity,
    Community: l.community,
    City: l.city,
    Reference: l.ref,
  };
  return want.map((k): [string, string] => [k, all[k] ?? ""]).filter(([, v]) => !!v);
}

/** Paragraphs up to `max` characters, cut only at the end of a sentence. */
export function clipParas(paras: string[], max: number): string[] {
  const out: string[] = [];
  let left = max;
  for (const p of paras) {
    if (p.length <= left) {
      out.push(p);
      left -= p.length;
      continue;
    }
    const cut = p.slice(0, left).match(/^[\s\S]*[.!?](?=\s|$)/)?.[0];
    if (cut && cut.length > 60) out.push(cut);
    else if (!out.length) out.push(p); // one very long sentence: <Fit> makes it smaller instead
    break;
  }
  return out;
}

/** The listing's feature lines; a short list is topped up from its fields. */
export function featureLines(l: Listing, max: number): string[] {
  const facts = [
    l.beds && (/studio/i.test(l.beds) ? "Studio" : `${l.beds} bedrooms`).replace(/^1 bedrooms/, "1 bedroom"),
    l.baths && `${l.baths} bathrooms`.replace(/^1 bathrooms/, "1 bathroom"),
    l.size && `${sqftShort(l.size)} built-up area`,
    l.furnishing,
    l.parking && `${l.parking} parking ${l.parking === 1 ? "space" : "spaces"}`,
    l.developer && `By ${l.developer}`,
  ].filter((f): f is string => !!f);
  const has = l.features.join(" ").toLowerCase();
  const known = (f: string) => has.includes(f.toLowerCase()) || (/bedroom/.test(f) && /bedroom/.test(has)) || (/bathroom/.test(f) && /bathroom/.test(has)) || (/parking/.test(f) && /parking/.test(has));
  const extra = l.features.length < 6 ? facts.filter((f) => !known(f)) : [];
  return [...l.features, ...extra].slice(0, max);
}
