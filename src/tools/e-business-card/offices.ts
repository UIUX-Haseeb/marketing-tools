/**
 * Provident's offices, as the colleague's portal profile names them (Employment › Office, e.g.
 * "Marina Plaza Office"). The contact page and the vCard show the office's name and street address;
 * the Google Maps link sits behind Directions / Show on map and is never printed. Addresses as
 * Google Maps lists each place (checked 2026-11-30).
 */
export interface Office {
  id: string;
  /** Shown on the contact page, e.g. "Provident (Marina)". */
  name: string;
  /** Street line(s): building, office number. */
  street: string;
  /** Community, e.g. "Dubai Marina". */
  area: string;
  city: string;
  country: string;
  map: string;
  /** Words in the portal's office name that point here (lower case). */
  match: string[];
}

const DXB = { city: "Dubai", country: "United Arab Emirates" };

export const OFFICES: Office[] = [
  { id: "marina", name: "Provident (Marina)", street: "Marina Plaza, Office 1802, Al Marsa Street", area: "Dubai Marina", ...DXB, map: "https://maps.app.goo.gl/FPruKjiBAKpa8jaT9", match: ["marina"] },
  { id: "dubai-hills", name: "Provident (Dubai Hills)", street: "Business Park 4", area: "Dubai Hills Estate", ...DXB, map: "https://maps.app.goo.gl/1QVuLk7QL1QvMfi78", match: ["dubai hills", "business park", "hills"] },
  { id: "property-management", name: "Property Management", street: "Al Sufouh 2", area: "Al Sufouh", ...DXB, map: "https://maps.app.goo.gl/CA5YVeKJypacYb2w9", match: ["property management"] },
  { id: "precision-inspection", name: "Precision Inspection", street: "Al Sufouh 2", area: "Al Sufouh", ...DXB, map: "https://maps.app.goo.gl/eKfP6tQzm2XFi6KP8", match: ["precision", "inspection"] },
  { id: "business-bay", name: "Provident (Business Bay)", street: "O-14 Tower, Office 1601", area: "Business Bay", ...DXB, map: "https://maps.app.goo.gl/m2KtNjZ7joH5DZKTA", match: ["business bay", "o-14", "o14"] },
  { id: "trade-center", name: "Provident (Trade Center)", street: "Dubai World Trade Centre, Sheikh Zayed Road", area: "Trade Centre 2", ...DXB, map: "https://maps.app.goo.gl/aD3JL1rqoQYQNb8y6", match: ["trade cent", "dwtc", "world trade", "boutique"] },
  { id: "premier-finance", name: "Premier Finance", street: "Marina Plaza, Office 1802", area: "Dubai Marina", ...DXB, map: "https://maps.app.goo.gl/gvu5JP3Dex3beiry9", match: ["premier", "finance"] },
  { id: "prism", name: "Prism", street: "Business Park 4", area: "Dubai Hills Estate", ...DXB, map: "https://maps.app.goo.gl/JdoQJ5hg2A3xntxm9", match: ["prism", "conveyanc"] },
  { id: "pvh", name: "PVH", street: "Golden Mile 8, Office 18", area: "Palm Jumeirah", ...DXB, map: "https://maps.app.goo.gl/BYv1XjnDUDkqVCCP9", match: ["pvh", "vacation", "golden mile", "palm"] },
];

/** Used when a colleague's profile names no office we know. */
export const DEFAULT_OFFICE = OFFICES[1];

export const officeById = (id: string) => OFFICES.find((o) => o.id === id);

/**
 * The office for the portal's Office field ("Marina Plaza Office" → Provident (Marina)). Brand names
 * are checked before places, so "Premier Finance – Marina Plaza" lands on Premier Finance.
 */
export function officeFromPortal(label: string | null | undefined): Office | undefined {
  const l = (label ?? "").toLowerCase();
  if (!l.trim()) return undefined;
  const byId = officeById(l.trim());
  if (byId) return byId;
  const brandsFirst = [...OFFICES.filter((o) => o.id !== "marina" && o.id !== "dubai-hills"), OFFICES[0], OFFICES[1]];
  return brandsFirst.find((o) => o.match.some((m) => l.includes(m)));
}
