"use client";

/**
 * Secondary Brochure — the portal's Listing Brochure page (settings on the left, live pages on the
 * right) and its Company Listings, where ticked listings can be sent to it. See README.md.
 */
import { useState } from "react";
import { cn } from "@/lib/utils";
import { BrochureStudio } from "./brochure-studio";
import { StagePage } from "./stage-page";
import { layoutsOf, newItem, type Item, type Layout, type Listing } from "./types";

type View = "brochure" | "listings";
const VIEWS: { id: View; name: string }[] = [
  { id: "brochure", name: "Listing Brochure" },
  { id: "listings", name: "Company Listings" },
];

export default function SecondaryBrochureTool() {
  const [view, setView] = useState<View>("brochure");
  const [items, setItems] = useState<Item[]>([]);
  const [layout, setLayout] = useState<Layout>("one");
  const [leftOut, setLeftOut] = useState<string[]>([]);

  /** From Company Listings: these become the brochure, keeping the settings of any already in it.
   *  One opens in its usual design. Several are one page each, which leaves out any that only come as a
   *  multi-page brochure — unless there is nothing else, when the first of them opens. */
  const send = (listings: Listing[]) => {
    const single = listings.filter((l) => layoutsOf(l).includes("one"));
    const use = listings.length === 1 ? listings : single.length ? single : listings.slice(0, 1);
    setLeftOut(listings.filter((l) => !use.includes(l)).map((l) => l.ref));
    setItems(use.map((l) => items.find((x) => x.l.id === l.id) ?? newItem(l)));
    setLayout(use.length > 1 ? "one" : layoutsOf(use[0])[0]);
    setView("brochure");
  };

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Page" className="inline-flex rounded-xl border border-[rgba(20,28,48,0.12)] bg-white p-0.5">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)} className={cn("h-8 rounded-[10px] px-3 text-xs", view === v.id ? "bg-[#f4f1ec] font-medium" : "text-[rgba(20,28,48,0.6)]")}>
            {v.name}
          </button>
        ))}
      </div>
      {view === "brochure" ? <BrochureStudio items={items} setItems={(x) => { setItems(x); setLeftOut([]); }} leftOut={leftOut} layout={layout} setLayout={setLayout} /> : <StagePage onBrochure={send} />}
    </div>
  );
}
