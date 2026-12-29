/**
 * A company listing → the Just Listed fields, as the portal's Just Listed fills them. The listings
 * are the Secondary Brochure's demo set (`secondary-brochure/real`), which stands in for the
 * portal's. Every field stays editable after it is filled.
 */
import { EMPLOYEES } from "@/lib/demo/employees";
import { LISTINGS, agentIndex } from "@/tools/secondary-brochure/real";
import type { Listing } from "@/tools/secondary-brochure/types";
import { LISTING_LIMITS } from "./listing";

export { LISTINGS };
export type { Listing };

const int = (n: number | null) => (n ? Math.round(n).toLocaleString("en-US") : "");
const isStudio = (l: Listing) => /studio/i.test(l.beds);

/** Studios and commercial spaces have no bedroom count; commercial ones no bathrooms either. */
export const hasBeds = (l: Listing) => !!l.beds && !isStudio(l);
export const hasBaths = (l: Listing) => !!l.baths;

export function fieldsOf(l: Listing) {
  const price = `${l.currency} ${int(l.price)}`;
  const place = l.community.replace(/\s*\(.*?\)/g, "");
  return {
    bedrooms: hasBeds(l) ? l.beds : "",
    bathrooms: l.baths,
    sqft: int(l.size),
    propertyType: isStudio(l) ? `Studio ${l.propertyType}` : l.propertyType,
    location: place.slice(0, LISTING_LIMITS.location),
    price: l.offering === "Rent" && /year/i.test(l.rentFrequency ?? "") ? `${price} /year` : price,
  };
}

/** The portal's own agents are left out of the demo data, so each listing gets a demo colleague in
 *  sales, one with a headshot (the post needs it). */
const SELLERS = EMPLOYEES.filter((e) => e.photoUrl && /property|off-plan|sales|leasing/i.test(e.designation));
export const agentOf = (l: Listing) => SELLERS[agentIndex(l) % SELLERS.length] ?? EMPLOYEES[0];
