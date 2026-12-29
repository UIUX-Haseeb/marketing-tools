"use client";
/* eslint-disable @next/next/no-img-element */

/**
 * The Listing Brochure page, built like the portal's (portal.prov.ae › Marketing › Tools › Listing
 * Brochure): one card of settings — layout, properties, agent — next to the live pages and Download PDF.
 *
 * Every field comes from the listings; this page only adds what they don't hold: the layout, the
 * template per property (automatic by price), picture picks, the permit QR and the order. The agent
 * comes from the employee record: the name can be shortened, the job title can't be changed.
 * Download PDF draws the pages at 2× into one PDF.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ArrowDown, ArrowUp, ChevronDown, Download, Heart, Loader2, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EMPLOYEES } from "@/lib/demo/employees";
import { logGeneratedPost } from "@/lib/store";
import { cn } from "@/lib/utils";
import { agentFrom } from "./agent";
import { downloadBlob, drawFrames, formatBytes, pdfOf, picturesReady, slug } from "./exporter";
import { headline, moneyShort } from "./format";
import { buildBrochure } from "./pages";
import { LISTINGS, agentIndex } from "./real";
import { Scaled } from "./scaled";
import { sharpen } from "./upscale";
import { DESIGNS, LAYOUTS, PAGE, SMALL, addPhoto, defaultSlots, layoutsOf, newItem, slotNames, tierOf, withPhotos, type Agent, type Design, type Item, type Layout, type Listing } from "./types";

const MAX = 30;
const card = "rounded-xl bg-white shadow-[0_2px_12px_rgba(20,28,48,0.08)]";
const soft = "text-[rgba(20,28,48,0.65)]";

function Pills<T extends string | number>({ options, value, onChange, label }: { options: { id: T; name: string; disabled?: boolean }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={cn("h-7 rounded-full border px-3 text-[13px] whitespace-nowrap disabled:pointer-events-none disabled:opacity-40", value === o.id ? "border-[#2f4960] bg-[#ebecee] font-medium" : "border-[rgba(20,28,48,0.35)] hover:bg-[#f7f5f1]")}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}

function Section({ title, help, children }: { title: string; help?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-[rgba(20,28,48,0.12)] py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="space-y-1">
        <h3 className={cn("text-[13px] font-medium", soft)}>{title}</h3>
        {help && <p className={cn("text-xs leading-[1.55]", soft)}>{help}</p>}
      </div>
      {children}
    </section>
  );
}

/** "Add a listing": type a reference or title, pick from the list. */
function ListingSearch({ label, blocked, taken, full, onPick }: { label: string; /** Can't join the ones already in. */ blocked: (l: Listing) => boolean; taken: Set<string>; full: boolean; onPick: (l: Listing) => void }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const found = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return LISTINGS.filter((l) => !taken.has(l.id) && [l.ref, l.title, l.tower, l.subCommunity, l.community].join(" ").toLowerCase().includes(needle));
  }, [q, taken]);
  const pick = (l: Listing) => {
    if (blocked(l)) return;
    onPick(l);
    setQ("");
    setAt(0);
    setOpen(false);
  };
  return (
    <div className="space-y-1.5" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && found[at] ? `${id}-${found[at].id}` : undefined}
          autoComplete="off"
          disabled={full}
          placeholder={full ? `Up to ${MAX} properties` : "Search by reference or title…"}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              setAt(Math.max(0, Math.min(found.length - 1, at + (e.key === "ArrowDown" ? 1 : -1))));
            } else if (e.key === "Enter" && open && found[at]) {
              e.preventDefault();
              pick(found[at]);
            }
          }}
          className="pr-9"
        />
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-[rgba(20,28,48,0.6)]" />
        {open && (
          <ul id={`${id}-list`} role="listbox" aria-label="Listings" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border border-[rgba(20,28,48,0.12)] bg-white p-1 shadow-lg">
            {found.length === 0 && <li className={cn("px-3 py-2 text-sm", soft)}>No listings match.</li>}
            {found.map((l, i) => (
              <li
                key={l.id}
                id={`${id}-${l.id}`}
                role="option"
                aria-selected={i === at}
                aria-disabled={blocked(l)}
                onMouseEnter={() => setAt(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(l);
                }}
                className={cn("cursor-pointer rounded-lg px-3 py-2 text-[13px] leading-snug", blocked(l) ? "cursor-default opacity-50" : i === at && "bg-[#f4f1ec]")}
              >
                <span className="block truncate">
                  {l.ref} — {l.title}
                </span>
                <span className={cn("block truncate text-xs", soft)}>
                  {l.tower ?? l.subCommunity ?? l.community} · {moneyShort(l)}
                  {blocked(l) && " · has its own brochure"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

const iconBtn = "inline-flex size-6 items-center justify-center rounded text-[rgba(20,28,48,0.7)] hover:bg-[#f4f1ec] disabled:opacity-30 disabled:hover:bg-transparent [&_svg]:size-3.5";

/** One property: its template, its pictures, its permit QR and its place in the brochure. */
function PropertyRow({ item, clean, layout, index, count, open, onToggle, onChange, onMove, onRemove }: {
  item: Item; clean: boolean; layout: Layout; index: number; count: number; open: boolean; onToggle: () => void;
  onChange: (i: Item) => void; onMove: (d: -1 | 1) => void; onRemove: () => void;
}) {
  const { l } = item;
  const photos = clean ? l.cleanPhotos : l.photos;
  const set = layout === "multi" ? tierOf(l) : "one";
  const slots = item.slots[set];
  const names = slotNames(l, set);
  const [picked, setSlot] = useState(0);
  const slot = Math.min(picked, names.length - 1);
  const tag = (i: number) => [clean && l.traces.includes(i) && "Trace", l.photoWidths[i] < SMALL && "Small"].filter(Boolean).join(" · ");
  const [unread, setUnread] = useState(false);
  const upload = async (f: File) => {
    const url = URL.createObjectURL(f);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      setUnread(false);
      onChange(addPhoto(item, set, slot, { url, w: img.naturalWidth, h: img.naturalHeight }));
    } catch {
      URL.revokeObjectURL(url);
      setUnread(true);
    }
  };
  const setSlots = (next: number[]) => onChange({ ...item, slots: { ...item.slots, [set]: next } });
  return (
    <div className="rounded-xl border border-[rgba(20,28,48,0.16)]">
      <div className="flex items-center gap-1 py-1.5 pr-2 pl-1.5">
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={open}>
          <img src={photos[slots[0]]} alt="" className="size-9 shrink-0 rounded-lg object-cover" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px]">
              {count > 1 && `${index + 1}. `}
              {headline(l)}
            </span>
            <span className={cn("block truncate text-xs", soft)}>
              {l.ref} · {l.community}
            </span>
          </span>
          <ChevronDown className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-180")} />
        </button>
        {count > 1 && (
          <>
            <button type="button" className={iconBtn} disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${l.ref} up`}><ArrowUp /></button>
            <button type="button" className={iconBtn} disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move ${l.ref} down`}><ArrowDown /></button>
          </>
        )}
        <button type="button" className={iconBtn} onClick={onRemove} aria-label={`Remove ${l.ref}`}><Trash2 /></button>
      </div>
      {open && (
        <div className="space-y-3 border-t border-[rgba(20,28,48,0.12)] px-3 py-3">
          <div className="flex flex-wrap gap-1">
            {names.map((name, i) => (
              <button key={name} type="button" onClick={() => setSlot(i)} aria-pressed={slot === i} className={cn("h-6 rounded-md border px-2 text-xs", slot === i ? "border-[#2f4960] bg-[#2f4960] text-white" : "border-[rgba(20,28,48,0.16)] hover:bg-[#f7f5f1]")}>
                {name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {photos.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setSlots(slots.map((v, k) => (k === slot ? i : v)))}
                aria-label={`Picture ${i + 1}${tag(i) && `, ${tag(i)}`}`}
                aria-pressed={slots[slot] === i}
                className={cn("relative aspect-[4/3] overflow-hidden rounded-md", slots[slot] === i ? "ring-2 ring-[#2f4960] ring-offset-1" : slots.includes(i) ? "" : "opacity-55 hover:opacity-100")}
              >
                <img src={src} alt="" className="size-full object-cover" loading="lazy" />
                {tag(i) && <span className="absolute inset-x-0 bottom-0 bg-[#2f4960]/85 text-center text-[10px] leading-4 text-white">{tag(i).split(" ")[0]}</span>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4 text-[13px] font-medium text-[#2f4960]">
            <label className="cursor-pointer rounded focus-within:ring-2 hover:underline">
              Add photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(f);
                  e.target.value = "";
                }}
              />
            </label>
            <button type="button" className="hover:underline" onClick={() => setSlots(defaultSlots(l, set))}>
              Reset pictures
            </button>
          </div>
          {unread && <p role="alert" className="text-xs text-destructive">That photo couldn’t be opened. Use a JPG or PNG.</p>}
          <div className="flex items-center gap-3 border-t border-[rgba(20,28,48,0.12)] pt-3 text-[13px]">
            {item.qr && <img src={item.qr} alt="Permit QR" className="size-11 rounded border bg-white object-contain p-0.5" />}
            <label className="inline-flex h-7 cursor-pointer items-center rounded-full border border-[rgba(20,28,48,0.35)] px-3 focus-within:ring-2 hover:bg-[#f7f5f1]">
              {item.qr ? "Replace permit QR" : "Add permit QR"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onChange({ ...item, qr: URL.createObjectURL(f) });
                  e.target.value = "";
                }}
              />
            </label>
            {item.qr && (
              <button type="button" className="hover:underline" onClick={() => onChange({ ...item, qr: null })}>
                Remove
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type Whose = "me" | "listing" | "colleague";
/** No sign-in here: "Me" is the first demo employee. */
const ME = EMPLOYEES[0];

export function BrochureStudio({ items, setItems, leftOut, layout, setLayout }: { /** Listings sent over that couldn't join the others. */ leftOut: string[]; items: Item[]; setItems: (x: Item[]) => void; layout: Layout; setLayout: (x: Layout) => void }) {
  const [design, setDesign] = useState<Design>("a");
  /** Pictures with the logo taken off, or as on the portal. */
  const [clean, setClean] = useState(true);
  const [whose, setWhose] = useState<Whose>("me");
  const [colleague, setColleague] = useState(EMPLOYEES[1].id);
  const [short, setShort] = useState<{ id: string; name: string } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [openId, setOpenId] = useState<string | null>(items.length === 1 ? items[0].l.id : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const out = useRef<HTMLDivElement>(null);

  const person = whose === "me" ? ME : whose === "colleague" ? EMPLOYEES.find((e) => e.id === colleague)! : items[0] ? EMPLOYEES[agentIndex(items[0].l) % EMPLOYEES.length] : ME;
  const name = short?.id === person.id ? short.name : person.fullName;
  const agent: Agent = useMemo(() => ({ ...agentFrom(person), name, zoom }), [person, name, zoom]);
  /** Small pictures enlarged: the address of the sharp copy, or null when it couldn't be made. */
  const [sharpOn, setSharpOn] = useState(false);
  const [sharp, setSharp] = useState<Record<string, string | null>>({});
  const small = useMemo(() => {
    const used = items.flatMap((x) => {
      const { photos, photoWidths } = withPhotos(x, clean).l;
      return x.slots[layout === "multi" ? tierOf(x.l) : "one"].filter((i) => photoWidths[i] < SMALL).map((i) => [photos[i], photoWidths[i]] as const);
    });
    return [...new Map(used)];
  }, [items, clean, layout]);
  const waiting = sharpOn ? small.filter(([src]) => sharp[src] === undefined).length : 0;
  const failed = sharpOn ? small.filter(([src]) => sharp[src] === null).length : 0;
  useEffect(() => {
    if (!sharpOn) return;
    let gone = false;
    for (const [src, width] of small)
      sharpen(src, width).then(
        (r) => !gone && setSharp((m) => (m[src] === r.url ? m : { ...m, [src]: r.url })),
        () => !gone && setSharp((m) => ({ ...m, [src]: null })),
      );
    return () => {
      gone = true;
    };
  }, [sharpOn, small]);

  const { pages, notes } = useMemo(() => {
    const shown = items.map((x) => {
      const y = withPhotos(x, clean);
      return sharpOn ? { ...y, l: { ...y.l, photos: y.l.photos.map((p) => sharp[p] ?? p) } } : y;
    });
    const made = buildBrochure(layout, design, { items: shown, agent });
    if (!clean) return made;
    const seen = items.flatMap(({ l, slots }) => {
      const n = new Set(slots[layout === "multi" ? tierOf(l) : "one"].filter((i) => l.traces.includes(i))).size;
      return n ? [`${l.ref}: ${n} ${n === 1 ? "picture still shows" : "pictures still show"} a trace of the logo. Pick others, or upload clean photos to the listing.`] : [];
    });
    return { ...made, notes: [...seen, ...made.notes] };
  }, [layout, design, items, agent, clean, sharpOn, sharp]);
  const taken = useMemo(() => new Set(items.map((x) => x.l.id)), [items]);

  const update = (i: number, next: Item) => setItems(items.map((x, k) => (k === i ? next : x)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setItems(next);
  };
  const add = (l: Listing) => {
    // Multi-page is one property only: a new pick takes the place of the last. The first one sets the design.
    if (layout === "multi" || !items.length) {
      setOpenId(l.id);
      setLayout(layoutsOf(l)[0]);
      setItems([newItem(l)]);
    } else setItems([...items, newItem(l)]);
  };

  async function download() {
    setBusy("Preparing…");
    setError(null);
    setDone(null);
    try {
      flushSync(() => setDrawing(true));
      const root = out.current!;
      await picturesReady(root);
      const nodes = Array.from(root.children) as HTMLElement[];
      const images = await drawFrames(
        nodes.map((node, i) => ({ node: node.firstElementChild as HTMLElement, w: PAGE.w, h: PAGE.h, name: pages[i].name })),
        2,
        (i, n) => setBusy(`Drawing page ${i} of ${n}…`),
      );
      const blob = pdfOf(images, PAGE.ptW, PAGE.ptH);
      const kind = layout === "multi" ? `tier-${tierOf(items[0].l)}` : design === "a" ? "dark" : "light";
      const file = items.length === 1 ? `${items[0].l.ref} ${headline(items[0].l)}` : `${items.length} properties ${items.map((x) => x.l.ref).join(" ")}`;
      downloadBlob(blob, `${slug(file)}-brochure${layout === "one" ? `-${kind}` : ""}.pdf`);
      logGeneratedPost({ tool: "secondary-brochure", templateId: `secondary-brochure-${kind}`, subject: items.map((x) => x.l.ref).join(", "), source: "demo", employeeId: agent.employeeId, format: "pdf", bytes: blob.size });
      setDone(`Saved · ${images.length} ${images.length === 1 ? "page" : "pages"} · ${formatBytes(blob.size)}`);
    } catch {
      setError("The brochure couldn’t be made — try again.");
    } finally {
      setDrawing(false);
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4 text-[rgba(20,28,48,0.9)]">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-[-0.02em] text-[#2f4960]">
          <Heart className="size-5 text-[rgba(20,28,48,0.5)]" /> Listing Brochure
        </h2>
        <p className={cn("text-xs", soft)}>A PDF brochure made from the listing, with the agent’s details at the end.</p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Stays in view beside the pages; taller than the window, it scrolls on its own. */}
        <aside className={cn(card, "p-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto [scrollbar-width:thin]")}>
          <Section
            title="Design"
            help={
              !items.length
                ? "Add a listing first: its price sets the design."
                : layout === "multi"
                  ? "For one property. The right template is chosen automatically."
                  : items.length > 1
                    ? "One A4 page per property, then a last page with the agent. Multi-page is for one property: remove the others to use it."
                    : "Everything on one A4 page. Add more listings for a page each."
            }
          >
            {items.length > 0 && (
              <Pills
                label="Layout"
                options={LAYOUTS.filter((o) => items.every((x) => layoutsOf(x.l).includes(o.id))).map((o) => ({ ...o, disabled: o.id === "multi" && items.length > 1 }))}
                value={layout}
                onChange={setLayout}
              />
            )}
            {items.length > 0 && layout === "one" && <Pills label="Colour" options={DESIGNS} value={design} onChange={setDesign} />}
          </Section>

          <Section title={items.length < 2 ? "Property" : `Properties · ${items.length}`} help={items.length < 2 ? undefined : `One page each, in this order. Up to ${MAX}.`}>
            <ListingSearch label={layout === "multi" && items.length ? "Change the listing" : "Add a listing"} blocked={(l) => layout === "one" && items.length > 0 && !layoutsOf(l).includes("one")} taken={taken} full={layout === "one" && items.length >= MAX} onPick={add} />
            {leftOut.length > 0 && <p role="status" className={cn("text-xs", soft)}>Left out: {leftOut.join(", ")} — each has its own multi-page brochure. Make it separately.</p>}
            {items.length > 0 && (
              <div className="space-y-2">
                {items.map((item, i) => (
                  <PropertyRow
                    key={item.l.id}
                    item={item}
                    clean={clean}
                    layout={layout}
                    index={i}
                    count={items.length}
                    open={openId === item.l.id}
                    onToggle={() => setOpenId(openId === item.l.id ? null : item.l.id)}
                    onChange={(next) => update(i, next)}
                    onMove={(d) => move(i, d)}
                    onRemove={() => setItems(items.filter((_, k) => k !== i))}
                  />
                ))}
              </div>
            )}
          </Section>

{items.length > 0 && (
            <Section title="Photos" help={clean ? "The logo is taken off the photos. A trial: check them before sending." : "With the logo, as on the portal."}>
              <Pills label="Photos" options={[{ id: "clean", name: "No logo" }, { id: "portal", name: "As on portal" }]} value={clean ? "clean" : "portal"} onChange={(v) => setClean(v === "clean")} />
              {small.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[13px]">
                    Small photos · {small.length}
                  </p>
                  <Pills
                    label="Small photos"
                    options={[{ id: "off", name: "Original" }, { id: "on", name: "Sharpened" }]}
                    value={sharpOn ? "on" : "off"}
                    onChange={(v) => {
                      setSharpOn(v === "on");
                      // Failed ones get another try.
                      setSharp((m) => Object.fromEntries(Object.entries(m).filter(([, url]) => url)));
                    }}
                  />
                  <p role="status" className={cn("text-xs leading-[1.55]", soft)}>
                    {!sharpOn
                      ? "These may look blurry in the PDF. A larger original is best; if there isn’t one, use Sharpened."
                      : waiting
                        ? `Sharpening ${small.length - waiting + 1} of ${small.length}… About 5 seconds each, 20 or more on older computers.`
                        : failed
                          ? `${failed} of ${small.length} couldn’t be sharpened here and stay as they were.`
                          : "Sharpened on this computer. Fine detail is estimated, so check the photos before sending."}
                  </p>
                </div>
              )}
            </Section>
          )}

          <Section title="Agent" help={`The contact on ${layout === "multi" || items.length > 1 ? "the last page" : "the page"}, from their record. The name can be shortened to fit; the job title cannot be changed.`}>
            <div className="space-y-1.5">
              <p className="text-[13px]">Whose card</p>
              <Pills label="Whose card" options={[{ id: "me", name: "Me" }, { id: "listing", name: "Listing’s agent" }, { id: "colleague", name: "Colleague" }]} value={whose} onChange={setWhose} />
            </div>
            {whose === "colleague" && (
              <Select aria-label="Colleague" value={colleague} onChange={(e) => setColleague(e.target.value)}>
                {EMPLOYEES.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} — {e.designation}
                  </option>
                ))}
              </Select>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="sb-name">Name</Label>
                <Input id="sb-name" value={name} onChange={(e) => setShort({ id: person.id, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sb-title">Job title</Label>
                <Input id="sb-title" value={agent.position} placeholder="None on file" disabled />
              </div>
            </div>
            <p className={cn("text-xs break-words", soft)}>
              {agent.mobile} · {agent.email}
            </p>
            <div className="flex items-center gap-3">
              <Label htmlFor="sb-zoom" className="shrink-0">Headshot size</Label>
              <input id="sb-zoom" type="range" min={1} max={2} step={0.05} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="min-w-0 flex-1 accent-[#2f4960]" />
            </div>
          </Section>

          {items.length > 0 && notes.length > 0 && (
            <Section title="Notes">
              <ul className={cn("space-y-1.5 text-xs", soft)}>
                {notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </Section>
          )}
        </aside>

        <div className={card}>
          <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-t-xl border-b border-[rgba(20,28,48,0.12)] bg-white px-5 py-3">
            <p className={cn("text-[13px]", soft)}>{items.length ? `${pages.length} ${pages.length === 1 ? "page" : "pages"} · A4 · ${PAGE.w} × ${PAGE.h}` : "Add a listing to start"}</p>
            <div className="flex items-center gap-3">
              {error && <span role="alert" className="text-xs text-destructive">{error}</span>}
              {done && !busy && <span role="status" className={cn("text-xs", soft)}>{done}</span>}
              <button
                type="button"
                onClick={download}
                disabled={!!busy || waiting > 0 || items.length === 0}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#2f4960] px-5 text-sm font-medium text-white hover:bg-[#2f4960]/90 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4"
              >
                {busy || waiting ? <Loader2 className="animate-spin" /> : <Download />} {busy ?? (waiting ? "Sharpening…" : "Download PDF")}
              </button>
            </div>
          </div>
          {items.length === 0 ? (
            <p className={cn("px-5 py-20 text-center text-sm", soft)}>
              Pick a listing on the left to see its brochure here.
            </p>
          ) : (
            <div className={"mx-auto grid max-w-[680px] gap-8 p-5"}>
              {pages.map((p, i) => (
                <figure key={p.key} className="space-y-1.5">
                  <Scaled className="rounded-md shadow-[0_1px_6px_rgba(20,28,48,0.18)]">{p.node}</Scaled>
                  <figcaption className={cn("text-xs", soft)}>
                    {String(i + 1).padStart(2, "0")} · {p.name}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full-size copies, off-screen, only while the PDF is being drawn. */}
      {drawing && (
        <div ref={out} aria-hidden style={{ position: "fixed", left: -20000, top: 0, pointerEvents: "none" }}>
          {pages.map((p) => (
            <div key={p.key} style={{ width: PAGE.w, height: PAGE.h }}>
              {p.node}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
