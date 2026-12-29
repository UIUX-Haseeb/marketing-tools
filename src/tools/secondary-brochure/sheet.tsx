"use client";

/**
 * Template sheet: the brochure page by page at full size, for review and for capturing into Figma
 * (ProvToys-Templates › Secondary Brochures) as editable layers. Fonts are registered as
 * "Google Sans Flex" so Figma maps them. Each page sits in a `figure[data-design]` named as in Figma.
 * The permit QR shows a placeholder here, so its place is visible; it is never printed in a brochure.
 *
 *   /sheet/secondary                              the first listing on its own, designs A (dark) and B (light)
 *   /sheet/secondary?listing=<ref>                another listing (PR-09102610 …)
 *   /sheet/secondary?listing=<ref>,<ref>,<ref>    several listings in one brochure
 *   /sheet/secondary?listing=all&design=a         every listing in one brochure — the stress test
 *   /sheet/secondary?layout=multi&listing=…       the multi-page brochure, one row per listing, tier by price
 *   /sheet/secondary?layout=multi&together=1&listing=…   the same listings as one brochure
 */
import type { ReactNode } from "react";
import { EMPLOYEES } from "@/lib/demo/employees";
import { agentFrom } from "./agent";
import { buildingName, headline, money } from "./format";
import { buildBrochure } from "./pages";
import { LISTINGS } from "./real";
import { DESIGNS, PAGE, tierOf, newItem, withPhotos, type Listing } from "./types";

const FONTS = [300, 400, 500]
  .map((w) => `@font-face{font-family:"Google Sans Flex";font-style:normal;font-weight:${w};font-display:block;src:url(/tools/secondary-brochure/fonts/GoogleSansFlex-${w}.woff2) format("woff2");}`)
  .join("");

const QR_PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 124 124"><rect x="1" y="1" width="122" height="122" fill="none" stroke="#1a2942" stroke-width="1.5" stroke-dasharray="6 5"/><text x="62" y="58" font-family="Google Sans Flex, sans-serif" font-size="15" text-anchor="middle" fill="#1a2942">Permit QR</text><text x="62" y="77" font-family="Google Sans Flex, sans-serif" font-size="11" text-anchor="middle" fill="#6b7280">from the listing</text></svg>')}`;

function Row({ id, title, pages }: { id: string; title: string; pages: { name: string; node: ReactNode }[] }) {
  return (
    <section data-row={id} style={{ display: "flex", flexDirection: "column", gap: 40 }}>
      <h2 style={{ margin: 0, fontSize: 40, fontWeight: 400, color: "#1a2942" }}>{title}</h2>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 80 }}>
        {pages.map((p) => (
          <figure key={p.name} data-design={p.name} style={{ margin: 0, display: "flex", flexDirection: "column", gap: 20 }}>
            <figcaption style={{ fontSize: 24, fontWeight: 400, color: "#2f4960" }}>{p.name}</figcaption>
            <div style={{ width: PAGE.w, height: PAGE.h, position: "relative", flex: "none" }}>{p.node}</div>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function TemplateSheet({ listing, design, layout, together }: { listing?: string; design?: string; layout?: string; together?: string }) {
  const refs = listing === "all" ? LISTINGS.map((l) => l.ref) : (listing ?? LISTINGS[0].ref).split(",");
  const list = refs.map((r) => LISTINGS.find((l) => l.ref === r.trim())).filter((l): l is Listing => !!l);
  const items = (list.length ? list : [LISTINGS[0]]).map((l) => ({ ...withPhotos(newItem(l), true), qr: l.permitQr ?? QR_PLACEHOLDER }));
  const agent = agentFrom(EMPLOYEES[0]);
  const oneName = `${headline(items[0].l)} · ${items[0].l.ref}`;
  const rows =
    layout === "multi"
      ? (together ? [items] : items.map((x) => [x])).map((set) => {
          const title = set.length > 1 ? `Multi-page brochure — ${set.length} properties` : `Tier ${tierOf(set[0].l)} — ${buildingName(set[0].l)}, ${set[0].l.community} · ${money(set[0].l)}`;
          return { id: set.map((x) => x.l.ref).join(","), title, pages: buildBrochure("multi", "a", { items: set, agent }).pages.map((p, i) => ({ name: `${set.length > 1 ? "" : `Tier ${tierOf(set[0].l)} · `}${String(i + 1).padStart(2, "0")} · ${p.name}`, node: p.node })) };
        })
      : DESIGNS.filter((d) => !design || d.id === design).map((d) => ({
          id: d.id as string,
          title: `Brochure ${d.name} — ${items.length === 1 ? oneName : `${items.length} properties`}`,
          pages: buildBrochure("one", d.id, { items, agent }).pages.map((p) => ({ name: `Brochure ${d.name} · ${p.name}`, node: p.node })),
        }));
  return (
    <main data-sheet="secondary-brochure" style={{ ["--font-google-sans" as string]: '"Google Sans Flex"', fontFamily: '"Google Sans Flex", sans-serif', display: "flex", flexDirection: "column", gap: 160, padding: 120, background: "#e9e6e1", width: "max-content", minHeight: "100vh" }}>
      <style>{FONTS}</style>
      {rows.map((r) => (
        <Row key={r.id} {...r} />
      ))}
    </main>
  );
}
