"use client";
/* eslint-disable @next/next/no-img-element */

/**
 * Just Listed's photo: one of the listing's, or the user's own. A listing's photo comes without the
 * logo or as on the portal, and a small photo can be sharpened. The logo removal is done beforehand
 * and only for the demo listings; the sharpening runs in the browser (both: secondary-brochure/README.md).
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { Drawable } from "@/tools/_shared/render";
import { toDrawable } from "@/tools/_shared/use-post";
import { SMALL } from "@/tools/secondary-brochure/types";
import { sharpen } from "@/tools/secondary-brochure/upscale";
import { LISTINGS, type Listing } from "./secondary";

type Source = { kind: "listing"; listing: Listing; index: number } | { kind: "own"; url: string; width: number };

export function useListingPhoto() {
  const [source, setSource] = useState<Source | null>(null);
  const [clean, setClean] = useState(true);
  const [sharpOn, setSharpOn] = useState(false);
  /** Sharp copies by address; null when one couldn't be made. */
  const [sharp, setSharp] = useState<Record<string, string | null>>({});
  const [loaded, setLoaded] = useState<{ url: string; img: Drawable | null } | null>(null);

  const url = !source ? null : source.kind === "own" ? source.url : (clean ? source.listing.cleanPhotos : source.listing.photos)[source.index];
  const width = !source ? 0 : source.kind === "own" ? source.width : source.listing.photoWidths[source.index];
  const small = !!url && width < SMALL;
  const wantSharp = small && sharpOn;
  const shown = url && wantSharp ? (sharp[url] ?? url) : url;

  useEffect(() => {
    if (!url || !wantSharp) return;
    let gone = false;
    sharpen(url, width).then(
      (r) => !gone && setSharp((m) => ({ ...m, [url]: r.url })),
      () => !gone && setSharp((m) => ({ ...m, [url]: null })),
    );
    return () => {
      gone = true;
    };
  }, [url, width, wantSharp]);

  useEffect(() => {
    if (!shown) return;
    let gone = false;
    toDrawable(shown).then(
      (img) => !gone && setLoaded({ url: shown, img }),
      () => !gone && setLoaded({ url: shown, img: null }),
    );
    return () => {
      gone = true;
    };
  }, [shown]);

  return {
    source,
    url: shown,
    /** The last photo that loaded stays up until the next one is ready. */
    photo: source ? (loaded?.img ?? null) : null,
    loading: !!shown && loaded?.url !== shown,
    failed: !!shown && loaded?.url === shown && !loaded.img,
    sharpening: !!url && wantSharp && sharp[url] === undefined,
    sharpFailed: !!url && wantSharp && sharp[url] === null,
    small,
    trace: clean && source?.kind === "listing" && source.listing.traces.includes(source.index),
    clean,
    setClean,
    sharpOn,
    setSharpOn: (on: boolean) => {
      setSharpOn(on);
      // A failed one gets another try.
      setSharp((m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v)));
    },
    pick: (listing: Listing, index: number) => setSource({ kind: "listing", listing, index }),
    own: async (f: File) => {
      const mine = URL.createObjectURL(f);
      try {
        const img = await toDrawable(mine);
        setSource({ kind: "own", url: mine, width: (img as HTMLImageElement).naturalWidth });
      } catch {
        URL.revokeObjectURL(mine);
        throw new Error("That file could not be opened as an image.");
      }
    },
    clear: () => setSource(null),
  };
}

export type ListingPhoto = ReturnType<typeof useListingPhoto>;

/** "Search by reference or title…": the portal's listing field. */
export function ListingSearch({ value, onPick, onClear }: { value: Listing | null; onPick: (l: Listing) => void; onClear: () => void }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const found = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return LISTINGS.filter((l) => [l.ref, l.title, l.tower, l.subCommunity, l.community].join(" ").toLowerCase().includes(needle));
  }, [q]);
  const show = () => {
    if (open) return;
    setQ("");
    setAt(0);
    setOpen(true);
  };
  const pick = (l: Listing) => {
    onPick(l);
    setOpen(false);
  };
  return (
    <div className="space-y-2" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Label htmlFor={id}>Listing</Label>
      <div className="relative">
        <Input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && found[at] ? `${id}-${found[at].id}` : undefined}
          autoComplete="off"
          placeholder={value ? `${value.ref} — ${value.title}` : "Search by reference or title…"}
          value={open ? q : value ? `${value.ref} — ${value.title}` : ""}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
            setOpen(true);
          }}
          onClick={show}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (!open) return show();
              const next = Math.max(0, Math.min(found.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)));
              setAt(next);
              list.current?.children[next]?.scrollIntoView({ block: "nearest" });
            } else if (e.key === "Enter" && open && found[at]) {
              e.preventDefault();
              pick(found[at]);
            }
          }}
          className={cn("truncate", value ? "pr-16" : "pr-9")}
        />
        {value && (
          <button type="button" aria-label="Clear the listing" onClick={onClear} className="absolute top-1/2 right-9 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
        )}
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
        {open && (
          <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Listings" className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border bg-card p-1 shadow-lg">
            {found.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No listings match.</li>}
            {found.map((l, i) => (
              <li
                key={l.id}
                id={`${id}-${l.id}`}
                role="option"
                aria-selected={l.id === value?.id}
                onMouseEnter={() => setAt(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(l);
                }}
                className={cn("cursor-pointer rounded-md px-3 py-2 text-sm leading-snug", i === at && "bg-secondary")}
              >
                {l.ref} — {l.title}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Optional. Fills the property details, price, photo and agent — all still editable.</p>
    </div>
  );
}

/** The listing's photos: pick the one for the post. */
export function PhotoStrip({ listing, photo, onPick }: { listing: Listing; photo: ListingPhoto; onPick: (index: number) => void }) {
  const photos = photo.clean ? listing.cleanPhotos : listing.photos;
  const current = photo.source?.kind === "listing" ? photo.source.index : -1;
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{photos.length} photos on this listing — pick the one for the post.</p>
      <div className="flex gap-1.5 overflow-x-auto pb-1.5">
        {photos.map((src, i) => {
          const tag = photo.clean && listing.traces.includes(i) ? "Trace" : listing.photoWidths[i] < SMALL ? "Small" : "";
          return (
            <button
              key={i}
              type="button"
              onClick={() => onPick(i)}
              aria-label={`Photo ${i + 1}${tag && `, ${tag}`}`}
              aria-pressed={i === current}
              className={cn("relative h-[3.25rem] w-[4.5rem] shrink-0 overflow-hidden rounded-md border-2 transition-colors", i === current ? "border-primary" : "border-transparent hover:border-navy-2/60")}
            >
              <img src={src} alt="" className="size-full object-cover" loading="lazy" />
              {tag && <span className="absolute inset-x-0 bottom-0 bg-navy/85 text-center text-[10px] leading-4 text-white">{tag}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Choice({ label, options, value, onChange }: { label: string; options: [string, string]; value: 0 | 1; onChange: (v: 0 | 1) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((name, i) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={i === value}
          onClick={() => onChange(i as 0 | 1)}
          className={cn("h-8 rounded-full border px-3 text-sm transition-colors", i === value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-navy-2/60 hover:text-foreground")}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** Logo off / as on the portal, and Original / Sharpened for a small photo. */
export function PhotoOptions({ photo }: { photo: ListingPhoto }) {
  return (
    <>
      {photo.source?.kind === "listing" && (
        <div className="space-y-2">
          <Label>Logo on the photo</Label>
          <Choice label="Logo on the photo" options={["No logo", "As on portal"]} value={photo.clean ? 0 : 1} onChange={(v) => photo.setClean(v === 0)} />
          <p className="text-xs text-muted-foreground">
            {!photo.clean
              ? "With the logo, as on the portal."
              : photo.trace
                ? "This photo still shows a trace of the logo. Pick another, or upload a clean one."
                : "The logo is taken off the photo. A trial: check it before posting."}
          </p>
        </div>
      )}
      {photo.small && (
        <div className="space-y-2">
          <Label>Small photo</Label>
          <Choice label="Small photo" options={["Original", "Sharpened"]} value={photo.sharpOn ? 1 : 0} onChange={(v) => photo.setSharpOn(v === 1)} />
          <p role="status" className="text-xs text-muted-foreground">
            {!photo.sharpOn
              ? "This may look blurry in the post. A larger original is best; if there isn’t one, use Sharpened."
              : photo.sharpening
                ? "Sharpening… About 5 seconds, 20 or more on older computers."
                : photo.sharpFailed
                  ? "It couldn’t be sharpened here and stays as it was."
                  : "Sharpened on this computer. Fine detail is estimated, so check it before posting."}
          </p>
        </div>
      )}
    </>
  );
}
